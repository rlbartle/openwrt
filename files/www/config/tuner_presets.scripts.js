var isIE;
var devices = new Array();		// Collection of all devices in the amp stack.
var socket;

function editPresetName(unitID, preset) {
	$('input#amp' + unitID + 'preset' + preset + 'NameEdit').keyup(function (event) {
		switch (event.keyCode) {
			case 13:
				savePresetName(unitID, preset);
				break;
			case 27:
				cancelEditPresetName(unitID, preset);
				break;
		}
	});
	$('input#amp' + unitID + 'preset' + preset + 'NameEdit').val($('td#amp' + unitID + 'preset' + preset + 'NameCell').text());
	if (!isIE) {
		$('td#amp' + unitID + 'preset' + preset + 'NameCell').fadeOut('fast', function () {
			$('td#amp' + unitID + 'preset' + preset + 'NameEditCell').fadeIn('fast', function () {
				$('input#amp' + unitID + 'preset' + preset + 'NameEdit').focus();
				$('input#amp' + unitID + 'preset' + preset + 'NameEdit').select();
			});
		});
	} else {
		$('td#amp' + unitID + 'preset' + preset + 'NameCell').hide(0, function () {
			$('td#amp' + unitID + 'preset' + preset + 'NameEditCell').show(0, function () {
				$('input#amp' + unitID + 'preset' + preset + 'NameEdit').focus();
				$('input#amp' + unitID + 'preset' + preset + 'NameEdit').select();
			});
		});
	}
}

function cancelEditPresetName(unitID, preset) {
	if (!isIE) {
		$('td#amp' + unitID + 'preset' + preset + 'NameEditCell').fadeOut('fast', function () {
			$('td#amp' + unitID + 'preset' + preset + 'NameCell').fadeIn('fast');
		});
	} else {
		$('td#amp' + unitID + 'preset' + preset + 'NameEdit').hide(0, function () {
			$('td#amp' + unitID + 'preset' + preset + 'NameCell').show(0);
		});
	}
}

function savePreset(device, presetNum, presetName) {
	var commands = "";
	if (device.is_virtual_zone_host()) {
		if (device.preset_types && (device.preset_types & 0x80) !== 0) {
			var band = Math.floor((presetNum-1) / device.max_presets);
			commands += "43FF" + to_hex_16(device.unitID) + "0904" + to_hex(presetNum) + "00" + to_hex(band) + "00" + str2hex(encode_utf8(presetName)) + "\r\n";
		} else {
			commands += "43FF" + to_hex_16(device.unitID) + "0904" + to_hex(presetNum) + str2hex(encode_utf8(presetName)) + "\r\n";
		}
	}

	socket.send(commands);
}

function savePresetName(unitID, preset) {
	var newName = $('input#amp' + unitID + 'preset' + preset + 'NameEdit').val();

	if (newName.length === 0) {
		newName = "";
	}

	if (!isIE) {
		$('td#amp' + unitID + 'preset' + preset + 'NameEditCell').fadeOut('fast', function () {
			$('span#amp' + unitID + 'preset' + preset + 'Name').text(newName.replace(/ /g, '\u00A0'));
			$('td#amp' + unitID + 'preset' + preset + 'NameCell').fadeIn('fast');
		});
	} else {
		$('td#amp' + unitID + 'preset' + preset + 'NameEditCell').hide(0, function () {
			$('span#amp' + unitID + 'preset' + preset + 'Name').text(newName.replace(/ /g, '\u00A0'));
			$('td#amp' + unitID + 'preset' + preset + 'NameCell').show(0);
		});
	}

	var device = getDeviceFromID(unitID);
	if (device !== undefined) {
		savePreset(device, preset, newName.replace(/\s/g, ' '));
	}
}

function Device(unitID, deviceKind, deviceType, deviceSpecificData) {
	this.unitID = unitID;
	this.type = (deviceKind << 8) | deviceType;
	this.max_presets = 40;
	
	this.num_bands = function() {
		if (this.preset_types && (this.preset_types & 0x80) !== 0) {
			//Separate mode presets.
			return 3; //AM, FM, DAB
		}
		return 1;
	};
	
	this.get_preset_number = function(preset, band_number) {
		if (this.preset_types && (this.preset_types & 0x80) !== 0) {
			//Separate mode presets.
			//Contiguous band presentation seems nicest.. Interleaved looks kinda bad since the numbers
			//get repeated so doesn't quite look like a numbered list.
			if (band_number === undefined)
				band_number = Math.floor((preset-1) / this.max_presets);
			var preset_offset = band_number * this.max_presets;
			return preset - preset_offset;
		}
		return preset;
	};
	
	this.get_preset_label = function(preset) {
		if (this.preset_types && (this.preset_types & 0x80) !== 0) {
			//Contiguous band presentation seems nicest.. Interleaved looks kinda bad since the numbers
			//get repeated so doesn't quite look like a numbered list.
			var band_number = Math.floor((preset-1) / this.max_presets);
			var preset_number = this.get_preset_number(preset, band_number);
			if ((this.preset_types & 0x01) !== 0) {
				if (band_number === 0) {
					return "AM Preset " + preset_number;
				}
			}
			if ((this.preset_types & 0x02) !== 0) {
				if (band_number === 1) {
					return "FM Preset " + preset_number;
				}
			}
			if ((this.preset_types & 0x04) !== 0) {
				if (band_number === 2) {
					return "DAB Preset " + preset_number;
				}
			}
		}
		return "Preset " + preset;
	}
	
	this.is_virtual_zone_host = function() {
		return isVirtualZoneHost(this.type);
	};

	this.is_onkyo_virtual_device = function() {
		return isVirtualOnkyo(this.type);
	}; 

	this.is_yamaha_virtual_device = function() {
		return isVirtualYamaha(this.type);
	};

	switch (deviceKind) {
		case 0x00:
			//amplifier
			break;
		case 0x04:
			//media server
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
					}
				}
			}
			break;
		case 0x05:
			//virtual zone host
			//These devices have an additional 4 bytes data before the zones.
			//The onkyo device type uses the first 2 bytes for the onkyo model.
			if (this.is_onkyo_virtual_device()) {
				// this.onkyo_model = (deviceSpecificData[0] << 8) | deviceSpecificData[1];
			} else if (this.is_yamaha_virtual_device()) {
				// 0x80 = separate preset type (where AM / FM / DAB can each store in the same preset number)
				// 0x01 = AM supported
				// 0x02 = FM supported
				// 0x04 = DAB supported
				// ...
				this.preset_types = deviceSpecificData[0];
				this.max_presets = deviceSpecificData[1];
			}
			deviceSpecificData = deviceSpecificData.slice(4);
			break;
		default:
			//Device not supported
			return [];
	}

	//The deviceSpecificData (if any) contains the zones enabled by the device - Remove any disabled zones
	for (var n = 0; n < deviceSpecificData.length; n++)
		if (deviceSpecificData[n] == 0xFB)
			deviceSpecificData.splice(n--, 1);	// remove the item
	this.zones = deviceSpecificData;
	this.name = undefined;
	this.ip_addr = undefined;

	this.amp_type_name = function() {
		return getAxiumModelName(this.type, false);
	};

	this.capabilities = function()
	{
		return get_capabilities (this.type);
	};

	this.zones_str = function() {
		var result = "";
		if (this.zones.length > 0) {
			var zones_sorted = this.zones.slice();	// copy the zones array and then sort it
			zones_sorted.sort(function(a, b){return a-b;});
			var lastZoneNamed = zones_sorted[0];	// always name the first zone
			var lastZoneInSeq = undefined;
			result += lastZoneNamed;
			for (var n = 1; n < zones_sorted.length; n++) {
				var zone = zones_sorted[n];
				if (zone - 1 == zones_sorted[n-1]) {
					// zone is in a sequence: just take note of the zone
					lastZoneInSeq = zone;
				}
				else {
					// zone is not in a sequence
					if (lastZoneInSeq !== undefined) {
						// there was a sequence so complete that sequence first
						result += (lastZoneInSeq - lastZoneNamed > 1) ? ".." + lastZoneInSeq : "," + lastZoneInSeq;
						lastZoneInSeq = undefined;
					}
					// now add the zone
					result += "," + zone;
					lastZoneNamed = zone;
				}
			}
			if (lastZoneInSeq !== undefined)
				result += (lastZoneInSeq - lastZoneNamed > 1) ? ".." + lastZoneInSeq : "," + lastZoneInSeq;
		}
		return result;
	};

	this.has_enabled_zones = function()
	{
		for (var n = 0; n < this.zones.length; n++)
			if (this.zones[n] != 0xFB)
				return true;
		return false;
	}

	this.toString = function() {
		return this.name +
			(this.has_enabled_zones() ? (this.zones.length == 1 ? " (zone " : " (zones ") + this.zones_str() + ")" : "");
	};

	this.update_preset = function(preset, presetName) {
		$('span#amp' + this.unitID + "preset" + preset + "Name").text(presetName);
	};

	this.show_name = function() {
		var s = this.amp_type_name();
		if (this.name !== undefined)
			s += ' "' + this.name + '"';
		if (this.ip_addr !== undefined)
			s += ' (' + this.ip_addr[0] + '.' + this.ip_addr[1] + '.' + this.ip_addr[2] + '.' + this.ip_addr[3] + ')';
		$('span#amp' + this.unitID + 'Name').text(s);
	};

	if (this.is_virtual_zone_host()) {
		// Create controls for the device
		var html = "<div class='entry'>\n" +
			"<fieldset>\n" +
				"<legend>\n" +
					"<span>Tuner presets on <span id='amp" + this.unitID + "Name'><\/span><\/span>\n" +
				"<\/legend>\n" +
				"<table width='100%' style='table-layout:fixed'>\n<thead>\n<tr>\n" +
					"<th class='column' style='text-align:left;width:6em'>Preset #<\/th>\n" +
					"<th class='column' style='width:100%'>Preset Name <span style='font-size:x-small;white-space:nowrap'>[click name to edit]<\/span><\/th>\n" +
				"<\/tr>\n<\/thead>\n<tbody>\n";

		for (var band = 0; band < this.num_bands(); band++) {
			//Skip bands that are not available.
			if ((this.preset_types & 0x01) === 0 && band === 0)
				continue;
			if ((this.preset_types & 0x02) === 0 && band === 1)
				continue;
			if ((this.preset_types & 0x04) === 0 && band === 2)
				continue;
			for (var preset_num = 1; preset_num <= this.max_presets; preset_num++) {
				var preset = preset_num + (this.max_presets * band);
				var preset_id = "amp" + this.unitID + "preset" + preset;
				var preset_params = this.unitID + "," + preset;
				var preset_label = this.get_preset_label(preset);
				html += "<tr" + ((preset % 2 == 1) ? " class='oddRow'" : "") + ">" +
					"<td><span>" + preset_label + "<\/span><\/td>" +
					"<td class='field' style='position:relative' id='" + preset_id + "NameCell'><span id='" + preset_id +
						"Name' style='position:absolute;top:0;left:0;bottom:0;min-width:max(16em,calc(100% - 6em))' onclick='editPresetName(" + preset_params + ");'><\/span><\/td>" +
					"<td id='" + preset_id + "NameEditCell' style='display:none'>" +
						"<input id='" + preset_id + "NameEdit' type='text' style='width:max(16em,calc(100% - 7em))' maxlength='256'\/>\n" +
						"<input type='button' value='OK' onclick='savePresetName(" + preset_params + ");'\/>\n" +
						"<input type='button' value='Cancel' onclick='cancelEditPresetName(" + preset_params + ");'\/>\n" +
					"<\/td><\/tr>";
			}
		}
		html += "<\/tbody><\/table><\/fieldset><\/div>";

		$('div#presetsByAmp').append(html);
	}
	//no other device types have support for tuner presets
}	// Device

function getDeviceFromID(unitID) {
	if (unitID >= 0) {
		for (var n_device = 0; n_device < devices.length; n_device++) {
			var device = devices[n_device];
			if (device.unitID == unitID)
				return device;
		}
	}
	return undefined;
}

function command_processing_callback(command, zone, data)
{
	if (command != 0x53 && command != 0x55) {
		var fullResponse = "";
		fullResponse = to_hex(command);
		fullResponse += to_hex(decode_zone(zone));
		for (var i in data)
			fullResponse += to_hex(data[i]);
		axium_log("RX: " + fullResponse);
	}
	try {
		if (data.length >= 1) {
			var device;
			var ds;
			switch (command) {
				case 0x3A: {	// network settings
					if (data.length >= 3) {
						device = getDeviceFromID((data[0] << 8) | data[1]);
						if (device !== undefined) {
							if (data[2] == 0x01) { 	// network name
								device.name = decode_utf8_array (data.slice(3));
								device.show_name();
							}
							else if (data[2] == 0x03) {	// IP address
								device.ip_addr = data.slice(4);
								device.show_name();
							}
						}
					}
					break;
				}
				case 0x43 : {	//misc device settings management
					if (data.length > 4) {
						switch (data[3]) {
							case 0x04: {
								//Set/Report parameter
								switch (data[2]) {
									case 0x09: {
										// virtual zone host preset list
										device = getDeviceFromID((data[0] << 8) | data[1]);
										if (device !== undefined && data.length >= 5 && data[4] >= 1 && data[4] <= device.max_presets) {
											if (data[5] === 0 && data.length >= 8) {
												//Extended format.
												var band = data[6];
												var preset = data[4] + (device.max_presets * band);
												device.update_preset(preset, decode_utf8_array(data.slice(8)));
											} else {
												device.update_preset(data[4], decode_utf8_array(data.slice(5)));
											}
										}
										break;
									}
								}
								break;
							}
						}
					}
					break;
				}
				case 0x94: {	// Device information response. Returned for all devices.
					// 94 01 0001 87 0001 01|02|03|04
					// data[0] is the device class (00 = amp, 04 = media server, 05 - virtual zone host)
					// data[1] is the firmware
					// data[2] is the type code
					// data[3]+data[4] is the 16 bit unit ID
					// data[5...n] are device specific data (for amplifiers - zones)
					if (data.length >= 5) {
						var unitID = (data[3] << 8) | data[4];
						if (getDeviceFromID(unitID) === undefined) {
							var commands = "";
							device = new Device(unitID, data[0], data[2], data.slice(5));
							if (!(device instanceof Device)) {
								//device is not supported.
								break;
							}

							devices[devices.length] = device;

							if (device.is_virtual_zone_host()) {
								commands += "43FF" + to_hex_16(unitID) + "0984\r\n"; // request preset list
								// Request the network name
								commands += "3AFF" + to_hex_16(unitID) + "81\r\n";	// request network name
								commands += "3AFF" + to_hex_16(unitID) + "83\r\n";	// request IP address
							}
							//No other device types support tuner presets..
							if (commands !== "") {
								axium_log("TX: " + commands);
								socket.send(commands);
							}
						}
					}
					break;
				}
			}
		}
	}
	catch (err) {
		var s_err = "command_processing_callback: " + err.message;
		try {
			s_err += ", command: " + command.toString(16) + ", data: " + data;
		}
		catch (err2) {
		}
		console.log("command_processing_callback: " + s_err);
		console.log("command_processing_callback: " + err.name);
	}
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

	if (!window.console) console = { log: function () { } };

	isIE = (navigator.appName.search("Internet Explorer") >= 0) ? true : false;

	setTimeout(begin_comms, 50);
});

function pageshow()
{
	if (socket === null)
		begin_comms();
}

function pagehide()
{

}

