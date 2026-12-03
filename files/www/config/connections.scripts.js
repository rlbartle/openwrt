var socket;
var deviceMap = new Array();
var deviceUIMap = new Array();
var zoneNames = new Array();
var uiModifyAllowed = true;
var unsaved_changes = false;
var unsaved_changes_ignored = false;
var initial_load = true;

$(window).on('beforeunload', function () {
	if (!unsaved_changes_ignored && unsaved_changes) {
		return 'Unsaved changes';
	}
});

function getAmpTypeName(typeID) {
	return getAxiumModelName(typeID);
}

function local_output_source() {
	this.index = -1;
	this.enabled = true;
	this.is_zone = false;
	this.zones = undefined;

	this.containsZone = function(zone) {
		for (var i = 0; this.zones !== undefined && i < this.zones.length; i++) {
			if (this.zones[i] == zone) {
				return true;
			}
		}
		return false;
	};
}

function Device(deviceID, deviceKind, deviceType, deviceSpecificData) {
	this.deviceID = deviceID;
	this.deviceType = (deviceKind << 8) | deviceType;
	this.amm_zone = 0xFB; //0xF0=master, could be 0xF1 - 0xF4 as slaves

	this.getLocalOutputCount = function() {
		//Not exactly zones but is essentially the same.
		return getZoneCount(this.deviceType);
	};
	this.local_output_sources = new Array(this.getLocalOutputCount());

	this.is_amm = function() {
		return isAMM(this.deviceType);
	};

	this.is_onkyo_virtual_device = function() {
		return isVirtualZoneHost(this.deviceType);
	};

	switch (deviceKind) {
		case 0x00:
			//amplifier
			break;
		case 0x04:
			//media server
			for (var local_output = 0; local_output < this.getLocalOutputCount(); local_output++) {
				this.local_output_sources[local_output] = new local_output_source();
				add_local_output(local_output, this.deviceID);
			}

			if (deviceSpecificData.length > 0) {
				var amm_flags = deviceSpecificData[0];
				if ((amm_flags & 0xC0) == 0xC0) {
					deviceSpecificData = deviceSpecificData.slice(1);
					if (amm_flags & 0x01) {
						//host unit id follows
						this.hostDeviceID = (deviceSpecificData[0] << 8) | deviceSpecificData[1];
						deviceSpecificData = deviceSpecificData.slice(2);
					}
					if ((amm_flags & 0x02) == 0) {
						//Zones are NOT following..
						deviceSpecificData.length = 0;
					} else {
						for (var i = 0; i < deviceSpecificData.length; i++) {
							if (deviceSpecificData[i] != 0xFB) {
								//AMM has a zone active.  Make note of that for the output.
								this.local_output_sources[i].is_zone = true;
							}
						}
					}
				}
			}
			break;
		case 0x05:
			//virtual zone host
			//These devices have an additional 4 bytes data before the zones.
			//The onkyo device type uses the first 2 bytes for the onkyo model.
			if (this.is_onkyo_virtual_device()) {
				//Onkyo device specific properties.
				this.designated_zone = 0xFF;
				this.designated_source = 0xFF;
				this.onkyo_sources = null;
				this.onkyo_model = (deviceSpecificData[0] << 8) | deviceSpecificData[1];
			}
			deviceSpecificData = deviceSpecificData.slice(4);
			break;
		default:
			//Device not supported
			return [];
	}

	//The deviceSpecificData contains the zones available to the device
	this.zones = deviceSpecificData;
	this.lowestLogicalZone = 96;
	this.highestLogicalZone = -1;
	for (var i = 0; i < this.zones.length; i++) {
		if (this.zones[i] == 0xFB) {
			this.zones.splice(i--, 1);	// remove the item
		} else {
			if (this.zones[i] < this.lowestLogicalZone)
				this.lowestLogicalZone = this.zones[i];
			if (this.zones[i] > this.highestLogicalZone)
				this.highestLogicalZone = this.zones[i];
		}
	}

	this.ordered = false;
	this.building = false;
	this.built = false;
	this.uiProcTimeout = -1;
	this.name = '';
}

function add_input(value, name)
{
	var amplifier_input_list = document.getElementById("amplifier_inputs");
	var option = document.createElement ("option");
	amplifier_input_list.appendChild (option);
	option.text = name;// set up the option after adding it to the list for IE8 and earlier
	option.value = value;
}

function add_local_output(value, deviceID)
{
	var option = document.createElement ("option");
	option.setAttribute("deviceID", deviceID);
	document.getElementById("local_outputs").appendChild (option);
	option.text = "Output " + (value + 1);// set up the option after adding it to the list for IE8 and earlier
	option.value = value;
	return option;
}

function get_checkbox_id(deviceID, zoneID)
{
	return "opt_zone" + deviceID + "_zone" + zoneID;
}

function get_friendly_zone(z) {
	return (z == 0 ? 96 : z);
}

function get_zone_default_name(zone) {
	return (zone >= 0 && zone <= 95) ? "Zone " + get_friendly_zone(zone) : "";
}

function buildZone(zne, zoneName) {
	if (zoneName.length == 0)
		zoneName = get_zone_default_name(zne);
	zoneNames[zne] = zoneName;
	$('span[id$="LogicalName' + zne + '"]').text(zoneName.replace(/ /g, '\u00A0'));
	$('input[id$="LogicalName' + zne + 'Edit"]').val(zoneName);
}

function processAmpArrayForUI(deviceID) {
// 	axium_log("PAFUI - " + deviceID);
	clearTimeout(deviceMap[deviceID].uiProcTimeout);
	if (uiModifyAllowed) {
// 		axium_log("PAFUI - modify allowed - " + deviceID);
		generateAmpGroup(deviceID);
// 		axium_log("PAFUI - processed - " + deviceID);
	} else {
// 		axium_log("PAFUI - must wait - " + deviceID);
		deviceMap[deviceID].uiProcTimeout = setTimeout(processAmpArrayForUI(deviceID), 500);
	}
}

// determines position to insert fieldset for deviceID
// returns id of the device to insert after
function getInsertTarget(deviceID) {
	var curTargetLowest = -1;
	var curTargetAmpID = -1;
	var deviceLowest = deviceMap[deviceID].lowestLogicalZone;
	for (var dev in deviceUIMap) {
		if (deviceUIMap[dev].lowestLogicalZone < deviceLowest && deviceUIMap[dev].lowestLogicalZone > curTargetLowest) {
			curTargetLowest = deviceUIMap[dev].lowestLogicalZone;
			curTargetAmpID = dev;
		}
	}
// 	axium_log("GIT - FIN - deviceID: " + deviceID + " - target deviceID: " + curTargetAmpID);
	return curTargetAmpID;
}

function generateAmpGroup(deviceID) {
	uiModifyAllowed = false;
	try {
		var bumpCount = 3;
		if ($('div#zonesByAmp fieldset#device' + deviceID + 'Zones').length > 0) {
			axium_log("Fieldset for " + deviceID + " exists already, something strange happened.");
		} else {
// 			axium_log("Fieldset for " + deviceID + " does not exist, creating");
			deviceMap[deviceID].building = true;

			var deviceDetailsRequest = "3AFF" + to_hex_16(deviceID) + "81\r\n"; // to get network name of a given amp
			var html = "<div id='device" + deviceID + "ZonesDiv'>\n" +
				"<fieldset id='device" + deviceID + "Zones'>\n" +
					"<legend>\n" +
						"<span>Amp (<span id='device" + deviceID + "Name'><\/span>)<\/span>\n" +
					"<\/legend>\n" +
					"<table width='100%' id='device" + deviceID + "Zones' style='table-layout:fixed'>\n" +
						"<thead>\n<tr>\n" +
							"<th class='column' style='text-align:left;width:15%'>Amp Zone<\/th>\n" +
							"<th class='column' style='text-align:left;width:15%'>System Zone<\/th>\n" +
							"<th class='column' style='text-align:left;width:60%'>Zone Name<\/th>\n" +
							"<th class='column' style='text-align:left;width:10%'><input type='button' id='allzone_" + deviceID + "' value='None' onclick='allzone_click(" + deviceID + ")' style='width:50px;' \/><\/th>\n" +
						"<\/tr>\n<\/thead>\n" +
						"<tbody>\n";
			for (var i in deviceMap[deviceID].zones) {
				var zone = deviceMap[deviceID].zones[i];
				if (typeof zone === 'number') {
					var physZone = Number(i) + 1;
					var rowClass = (i % 2 === 0) ? "oddRow" : "";
					 
					var logiZoneName = "";
					if (zoneNames[zone] !== undefined)
						logiZoneName = zoneNames[zone];
					if (logiZoneName === "")
						logiZoneName = get_zone_default_name(zone);
					deviceDetailsRequest += "38" + to_hex(encode_zone(zone)) + "\r\n";
					html += "<tr id='device" + deviceID + "Zone" + i + "Row' class='" + rowClass + "'>\n" +
						"<td>Zone " + physZone + "<\/td>\n" +
						"<td>" + get_zone_default_name(zone) + "<\/td>\n" +
						"<td id='device" + deviceID + "Zone" + i + "Name'>" + logiZoneName + "<\/td>\n" +
						"<td class='field'><input type='checkbox' id='" + get_checkbox_id(deviceID, i) + "' onchange='zone_select(" + deviceID + "," + zone + ")' \/><\/td>\n" +
						"<\/tr>\n";
					bumpCount++;
				}
			}

			html += "<\/tbody>\n<\/table>\n<\/fieldset>\n<\/div>\n";
			var insertTarget = getInsertTarget(deviceID);
// 			axium_log("ZFO - insertTarget is " + insertTarget);
			if ($('fieldset[id^="device"]').length === 0) {
// 				axium_log("Inserting " + deviceID + " at 0");
				$('div#zonesByAmp').append(html);
			} else if (insertTarget === -1) {
// 				axium_log("Inserting " + deviceID + " at 0, before div " + $('div#[id^=device]').eq(0).prop('id'));
				$('div[id^=device]').eq(0).before(html);
			} else {
// 				axium_log("Inserting " + deviceID + " at " + insertTarget + ", after div " + $('div#device' + insertTarget + 'ZonesDiv').prop('id'));
				$('div#device' + insertTarget + 'ZonesDiv').after(html);
			}
			deviceMap[deviceID].built = true;
			deviceUIMap[deviceID] = deviceMap[deviceID];
// 			axium_log("Fieldset for " + deviceID + " created");
			socket.send(deviceDetailsRequest);
		}
	} finally {
		uiModifyAllowed = true;
	}
}


function command_processing_callback(command, zone, data) {
// 	axium_log("RX: " + command + "|" + zone + "|" + data);
// 	var fullResponse = "";
// 	fullResponse = to_hex(command);
// 	fullResponse += to_hex(zone);
// 	for (var i in data) {
// 		fullResponse += to_hex(data[i]);
// 	}
// 	axium_log("RX: " + fullResponse);
	
	try {
		switch (command) {
			case 0x94:
				if (data.length >= 5) {
					var unitID = (data[3] << 8) + data[4];
					var device = deviceMap[unitID];
					if (device === undefined) {
						device = new Device(unitID, data[0], data[2], data.slice(5));
						if (!(device instanceof Device)) {
							//device is not supported.
							break;
						} 
						deviceMap[unitID] = device;

						if (get_capabilities(device.deviceType).zone_host) {
							processAmpArrayForUI(unitID);
						}

						if (device.is_amm()) {
							if (zone != 0xFF && zone >= 0xF0)
								device.amm_zone = zone;

							if (initial_load) {
								initial_load = false;
								local_output_select(device);
							}

							if (zone != 0xFF)
								socket.send ("29" + to_hex (encode_zone (zone)) + "\r\n");
							var timer;
							(function process() {
								var deferred = $.Deferred();

								timer = setInterval(function() {
									deferred.notify();
								}, 1000);

								setTimeout(function() {
									clearInterval(timer);
									deferred.resolve();
								}, 1000);

								return deferred.promise();
							})().then(function() { 
								timer = null;
								socket.send ("56FF" + to_hex_16 (device.deviceID) + "FF\r\n");
							}, null, null);
						}
					} else if (device.is_amm() && zone != 0xFF && zone >= 0xF0) {
						device.amm_zone = zone;
					}
				}
				break;
			case 0x1C:
				if (zone >= 0 && zone <= 95) {
					var zoneName = decode_utf8_array(data);
					buildZone(zone, zoneName);
					IterateAmps:for (var deviceID in deviceMap) {
						for (var z in deviceMap[deviceID].zones) {
							if (deviceMap[deviceID].zones[z] == zone) {
								var zoneRow = document.getElementById("device" + deviceID + "Zone" + z + "Name");
								zoneRow.innerHTML = zoneName;
								break IterateAmps;
							}
						}
					}
				}
				break;
			case 0x29:	// Source name
				var device = null;
				for (var deviceID in deviceMap) {
					device = deviceMap[deviceID];
					if (device.is_amm() && device.amm_zone == zone) {
						break;
					}
					device = null;
				}
				 
				if (device !== null) {
					var source = decode_source(data[0]);
					if (source < device.getLocalOutputCount()) {
						var name;
						if (data.length >= 4) {
							name = decode_utf8_array (data.slice(4));
							device.local_output_sources[source].enabled = (data[1] === 0 && (data[3] & 0x04) !== 0);
						} else name = "Output " + source;

						var local_output_list = document.getElementById("local_outputs");
						if (source < local_output_list.length) {
							for (var i = 0; i < local_output_list.options.length; i++) {
								var option = local_output_list.options[i];
								var deviceID = option.getAttribute('deviceID');
								if (deviceID && Number(deviceID) == device.deviceID && option.value == source) {
									option.text = name;
									if (device.local_output_sources[source].is_zone)
										option.text += " (zone)";
									if (device.local_output_sources[source].enabled)
										option.text += " (disabled)";
				 					break;
								}
							}
						}
					}
				}
				break;
			case 0x3A:	// network settings (network name)
				if (data.length >= 3) {
					var deviceID = ((data[0] << 8) & 0xFF00) | (data[1] & 0xFF);
					if (deviceMap[deviceID] !== undefined && data[2] == 0x01) {	// network name
						deviceMap[deviceID].name = decode_utf8_array (data.slice(3));
						$('span#device' + deviceID + 'Name').text(getAmpTypeName(deviceMap[deviceID].deviceType) + ' "' + deviceMap[deviceID].name + '"');
					}
				}
				break;
			case 0x56:
				//First 2 bytes is the unit id.
				//Third byte is the local output. May be 0xFF in requests for all output mappings.
				//Fourth byte is the source encoded amplifier input.  0xFF for n/a
				//Remaining bytes are the zones that are part of the mapping.
				//Sent to all zones

				//Enable the interface only after this has initially been processed..

				if (data.length >= 4) {
					var cmdID = (data[0] << 8) + data[1];
					var output_index = data[2];

					var device = deviceMap[cmdID];
					if (device != null && output_index < 4) {
						//Matching unitID and output is valid.
						var amplifier_input_list = document.getElementById("amplifier_inputs");
						var amp_input = decode_source(data[3]);
						if (amp_input == 0xFF)
							device.local_output_sources[output_index].index = -1;
						else
							device.local_output_sources[output_index].index = amp_input;
						device.local_output_sources[output_index].zones = data.slice(4);

						if (output_index == get_selected_local_output() && 
								device == get_selected_local_output_device()) {
							for (var i = 0; i < amplifier_input_list.options.length; i++) {
								if (parseInt(amplifier_input_list.options[i].value) == device.local_output_sources[output_index].index) {
									amplifier_input_list.options[i].selected = true;
									break;
								}
							}
							amplifier_input_select(false, device);
						}
						
						amplifier_input_list.disabled = false;
						document.getElementById("local_outputs").disabled = false;
					}
				}

				break;
		}
	}
	catch (err) {
		var s_err = "command_processing_callback: " + err.message
		try {
			s_err += ", command: " + command.toString(16) + ", data: " + data
		}
		catch (err2) {
		}
		console.log("command_processing_callback: " + s_err);
		console.log("command_processing_callback: " + err.name);
	}
}	// command_processing_callback

function set_amp_visibility (show)
{
	document.getElementById("zonesByAmp").style.display = (show ? "initial" : "none");
}

function updateChangesUI() {
	if (!unsaved_changes_ignored && unsaved_changes) {
		showNotificationBanner(2, 'Unsaved changes', ' to settings', 'To save changes press the \'Save Changes\' button at the bottom of the page');
	}
}

function get_selected_local_output()
{
	var local_output_list = document.getElementById("local_outputs");
	if (local_output_list.selectedIndex >= 0)
		return parseInt(local_output_list.options[local_output_list.selectedIndex].value);
	return -1;
}

function get_selected_local_output_device()
{
	var local_output_list = document.getElementById("local_outputs");
	if (local_output_list.selectedIndex >= 0) {
		var deviceID = local_output_list.options[local_output_list.selectedIndex].getAttribute('deviceID');
		if (deviceID) {
			return deviceMap[Number(deviceID)];
		}
	}
	return null;
}

function local_output_select(device)
{
	var local_output = get_selected_local_output();
	if (local_output >= 0) {
		if (!device) {
			device = get_selected_local_output_device();
			if (!device)
				return;
		}
		
		var amplifier_input_list = document.getElementById("amplifier_inputs");
		for (var i = 0; i < amplifier_input_list.options.length; i++) {
			if (parseInt(amplifier_input_list.options[i].value) == device.local_output_sources[local_output].index) {
				amplifier_input_list.options[i].selected = true;
				break;
			}
		}
		
		// Update checkboxes for the selected zones
		for (var deviceID in deviceMap) {
			for (var i in deviceMap[deviceID].zones) {
				var checkBox = document.getElementById(get_checkbox_id(deviceID, i));
				if (checkBox)
					checkBox.checked = device.local_output_sources[local_output].containsZone(deviceMap[deviceID].zones[i]);
			}
			update_allzone_button(deviceID);
		}
		amplifier_input_select(false, device);
	}
}	// local_output_select

function get_selected_amplifier_input()
{
	var amplifier_input_list = document.getElementById("amplifier_inputs");
	if (amplifier_input_list.selectedIndex >= 0)
		return parseInt(amplifier_input_list.options[amplifier_input_list.selectedIndex].value);
	return -1;
}

function amplifier_input_select(from_input_selector, device)
{
	var local_output = get_selected_local_output();
	if (local_output >= 0) {
		if (!device) {
			device = get_selected_local_output_device();
			if (!device)
				return;
		}

		var amplifier_input = get_selected_amplifier_input();
		if (device.local_output_sources[local_output].index !== amplifier_input || !from_input_selector) {
			device.local_output_sources[local_output].index = amplifier_input;

			// Update checkboxes for the selected zones
			for (var deviceID in deviceMap) {
				var div = $('div#device' + deviceID + "ZonesDiv");
				if (div !== undefined) {
					if (getSourceCount(deviceMap[deviceID].deviceType) > device.local_output_sources[local_output].index) {
						div.css("display", "initial");
					} else {
						//amplifier doesn't have this input, so hide and remove all selected zones from mapping
						div.css("display", "none");
						device.local_output_sources[local_output].zones = $(device.local_output_sources[local_output].zones).not(deviceMap[deviceID].zones).get();
					}
				}

				for (var i in deviceMap[deviceID].zones) {
					var checkBox = document.getElementById(get_checkbox_id(deviceID, i));
					if (checkBox)
						checkBox.checked = device.local_output_sources[local_output].containsZone(deviceMap[deviceID].zones[i]);
				}
				update_allzone_button(deviceID);
			}

			if (from_input_selector) {
				unsaved_changes = true;
				updateChangesUI();
			}
		}
		set_amp_visibility (device.local_output_sources[local_output].index >= 0);
	}
}	// amplifier_input_select

function update_allzone_button(deviceID)
{
	if (deviceMap[deviceID].built) {
		var local_output = get_selected_local_output();
		if (local_output >= 0) {
			var device = get_selected_local_output_device();
			if (device && device.local_output_sources[local_output].index >= 0) {
				var btn = document.getElementById("allzone_" + deviceID);
				btn.value = "None";

				for (var i in deviceMap[deviceID].zones) {
					if (!device.local_output_sources[local_output].containsZone(deviceMap[deviceID].zones[i])) {
						btn.value = "All";
						break;
					}
				}
			}
		}
	}
}	// update_allzone_button

function zone_select(deviceID, zone)
{	
	var local_output = get_selected_local_output();
	if (local_output >= 0) {
		var device = get_selected_local_output_device();
		if (device && device.local_output_sources[local_output].index >= 0) {
			var checkBox = document.getElementById(get_checkbox_id(deviceID, $.inArray(zone, deviceMap[deviceID].zones)));
			if (checkBox && checkBox.checked) {
				$.merge(device.local_output_sources[local_output].zones, [zone]);
			} else {
				device.local_output_sources[local_output].zones = $(device.local_output_sources[local_output].zones).not([zone]).get();
			}
			update_allzone_button(deviceID);
			unsaved_changes = true;
			updateChangesUI();
		}
	}
}

function allzone_click(deviceID)
{
	var local_output = get_selected_local_output();
	if (local_output >= 0) {
		var device = get_selected_local_output_device();
		if (device && device.local_output_sources[local_output].index >= 0) {
			var btn = document.getElementById("allzone_" + deviceID);
			var check = (btn.value != "None");

			if (check) {
				$.merge(device.local_output_sources[local_output].zones, deviceMap[deviceID].zones);
			} else {
				device.local_output_sources[local_output].zones = $(device.local_output_sources[local_output].zones).not(deviceMap[deviceID].zones).get();
			}

			for (var i in deviceMap[deviceID].zones) {
				var checkBox = document.getElementById(get_checkbox_id(deviceID, i));
				if (checkBox)
					checkBox.checked = check;
			}
			update_allzone_button(deviceID);
			unsaved_changes = true;
			updateChangesUI();
		}
	}
}

function cancelSettings()
{
	unsaved_changes = false;
	location.reload();
}

function saveSettings()
{
	//First 2 bytes is the unit id.
	//Third byte is the local output.  May be 0xFF in requests for all output mappings.
	//Fourth byte is the source encoded amplifier input.  0xFF for n/a
	//Remaining bytes are the zones that are part of the mapping.
	//Sent to all zones.

	var commands = "";
	var source;

	for (var deviceID in deviceMap) {
		device = deviceMap[deviceID];
		if (device.is_amm()) {
			for (var local_output = 0; local_output < device.getLocalOutputCount(); local_output++) {
				if (device.local_output_sources[local_output].index != -1)
					source = device.local_output_sources[local_output].index;
				else 
					source = 0xFF;

				commands += "56FF" + to_hex_16(device.deviceID) + to_hex(local_output) + 
					to_hex(encode_source(source));

				if (source != 0xFF) {
					for (var i in device.local_output_sources[local_output].zones) {
						commands += to_hex(device.local_output_sources[local_output].zones[i]);
					}
				}
				commands += "\r\n";
			}
		}
	}

	unsaved_changes = false;
	socket.send(commands);

	setTimeout(function () { location.reload(); }, 500);
}

function begin_comms() {
	try {
		socket = new WebSocket(axium_websocket_url(), "command.axiumcontrol.com");
		socket.onmessage = function(event) {
			process_axium_command (event.data, command_processing_callback);
		};
		socket.onclose = function(event) {
			socket = null;
			setTimeout (begin_comms, 3000);
		};
		socket.onopen = function(event) {
			socket.send("14FF06\r\n");
		};
	}
	catch (err) {
		console.log("begin_comms: " + err.message);
	}
}

function getYear(){
	var date = new Date();

	return date.getFullYear();
}

$(document).ready(function() {
	if (get_querystring_parameter("hide_menu") != null)
		document.getElementById("menu").style.display = "none";

	$("span#copyrightYear").text(getYear());
		
	for (var source = 0; source < 16; source++) {
		add_input(source, "Source " + (source+1));
	}
	add_input(-1, "n/a");

	if (!window.console) console = { log: function () { } };
	setTimeout(begin_comms, 50);
});

function pageshow()
{
	if (socket == null)
		begin_comms();
}

function pagehide()
{

}
