var deviceMap = new Array();
var deviceUIMap = new Array();
var zoneMap = new Array();
var zoneGroupMap = new Array();
var zoneGroupIDMap = new Array();
var zonesInGroup = new Array();
var isIE;
var zoneCounter = 0;
var openPrompt = false;
var uiModifyAllowed = true;
var socket;

function zone(friendlyName) {
	this.friendlyName = friendlyName;
	this.dirty = 0;
}

function Device(deviceID, deviceKind, deviceType, deviceSpecificData) {
	this.deviceID = deviceID;
	this.deviceType = (deviceKind << 8) | deviceType;
	//this.amm_zone = 0xFB; //0xF0=master, could be 0xF1 - 0xF4 as slaves

	this.is_onkyo_virtual_device = function() {
		return isVirtualZoneHost(this.deviceType);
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
	this.zoneMap = deviceSpecificData;
	this.lowestFriendlyZone = 255;
	for (var n = 0; n < this.zoneMap.length; n++)
		if (get_friendly_zone(this.zoneMap[n]) < this.lowestFriendlyZone)
			this.lowestFriendlyZone = get_friendly_zone(this.zoneMap[n]);

	this.name = "";
	this.dirty = 0;
	this.ordered = false;
	this.building = false;
	this.built = false;
	this.uiProcTimeout = -1;
	this.keypad_routing_data = new Array();

	this.keypad_port_count = function() {
		return getKeypadPortCount (this.deviceType);
	};

	this.capabilities = function()
	{
		return get_capabilities (this.deviceType);
	};

	this.device_type_name = function() {
		return getAxiumModelName (this.deviceType);
	};

	this.show_name = function() {
		var s = this.device_type_name();
		if (this.name != "")
			s += ' "' + this.name + '"';
		if (this.ip_addr !== undefined)
			s += ' (' + this.ip_addr[0] + '.' + this.ip_addr[1] + '.' + this.ip_addr[2] + '.' + this.ip_addr[3] + ')';
		$('span#device' + this.deviceID + 'Name').text(s);
	};
}

function zoneGroup(srcLnk, vlmLnk, stbyLnk, merge, grpZones) {
	this.srcLnk = true;
	this.vlmLnk = vlmLnk;
	this.stbyLnk = stbyLnk;
	this.merge = merge;
	this.grpZones = grpZones;
}

function getZoneName(deviceID, zoneIndex) {
	return $('span#device' + deviceID + 'Zone' + zoneIndex + 'Name').text().replace(/\u00A0/g, ' ');
}

function editZoneName(deviceID, zoneIndex) {
	var zoneVal = deviceMap[deviceID].zoneMap[zoneIndex];

	$('input#device' + deviceID + 'Zone' + zoneIndex + 'NameEdit').keyup(function (event) {
		switch (event.keyCode) {
			case 13:
				saveZoneName(deviceID, zoneIndex);
				break;
			case 27:
				cancelEditZoneName(deviceID, zoneIndex);
				break;
		}
	});

	if (zoneMap[zoneVal] !== undefined) {
		if (zoneMap[zoneVal].friendlyName === "") {
			$('input#device' + deviceID + 'Zone' + zoneIndex + 'NameEdit').val(getZoneName(deviceID, zoneIndex));
		} else {
			$('input#device' + deviceID + 'Zone' + zoneIndex + 'NameEdit').val(zoneMap[zoneVal].friendlyName);
		}
	} else {
		$('input#device' + deviceID + 'Zone' + zoneIndex + 'NameEdit').val(getZoneName(deviceID, zoneIndex));
	}
	if (!isIE) {
		$('td#device' + deviceID + 'Zone' + zoneIndex + 'NameCell').fadeOut('fast', function () {
			$('td#device' + deviceID + 'Zone' + zoneIndex + 'NameEditCell').fadeIn('fast', function () {
				$('input#device' + deviceID + 'Zone' + zoneIndex + 'NameEdit').focus();
				$('input#device' + deviceID + 'Zone' + zoneIndex + 'NameEdit').select();
			});
		});
	} else {
		$('td#device' + deviceID + 'Zone' + zoneIndex + 'NameCell').hide(0, function () {
			$('td#device' + deviceID + 'Zone' + zoneIndex + 'NameEditCell').show(0, function () {
				$('input#device' + deviceID + 'Zone' + zoneIndex + 'NameEdit').focus();
				$('input#device' + deviceID + 'Zone' + zoneIndex + 'NameEdit').select();
			});
		});
	}
}

function cancelEditZoneName(deviceID, zoneIndex) {
	var zoneVal = deviceMap[deviceID].zoneMap[zoneIndex];
	if (!isIE) {
		$('td#device' + deviceID + 'Zone' + zoneIndex + 'NameEditCell').fadeOut('fast', function () {
			$('td#device' + deviceID + 'Zone' + zoneIndex + 'NameCell').fadeIn('fast');
		});
	} else {
		$('td#device' + deviceID + 'Zone' + zoneIndex + 'NameEditCell').hide(0, function () {
			$('td#device' + deviceID + 'Zone' + zoneIndex + 'NameCell').show(0);
		});
	}
}

function get_friendly_zone(z) {
	return (z == 0 ? 96 : z);
}

function get_zone_default_name(zone) {
	return (zone >= 0 && zone <= 95) ? "Zone " + get_friendly_zone(zone) : "";
}

function update_linked_zone_names(zone)
{
	for (var j = 0; j < zoneGroupMap.length; j++) {
		if ($.inArray(zone, zoneGroupMap[j].grpZones) != -1 && zoneGroupMap[j].merge) {
			for (var n = 0; n < zoneGroupMap[j].grpZones.length; n++) {
				var linked_zone = zoneGroupMap[j].grpZones[n];
				if (linked_zone != zone && zoneMap[linked_zone] !== undefined) {
					zoneMap[linked_zone].friendlyName = zoneMap[zone].friendlyName;
					update_zone_name_gui(linked_zone);
				}
			}
		}
	}
}

function saveZoneName(deviceID, zoneIndex) {
	var zoneVal = deviceMap[deviceID].zoneMap[zoneIndex];
	var newZoneName = $('input#device' + deviceID + 'Zone' + zoneIndex + 'NameEdit').val();
	var newZoneNameUI = newZoneName;
	if (newZoneName.length === 0)
		newZoneNameUI = get_zone_default_name(zoneVal);

	zoneMap[zoneVal] = new zone(newZoneName);
	socket.send("1C" + to_hex(encode_zone(zoneVal)) + str2hex(encode_utf8(newZoneName.replace(/\s/g, ' '))) + "\r\n");
	update_zone_name_gui(zoneVal);
	update_linked_zone_names(zoneVal);

	if (!isIE) {
		$('td#device' + deviceID + 'Zone' + zoneIndex + 'NameEditCell').fadeOut('fast', function () {
			$('td#device' + deviceID + 'Zone' + zoneIndex + 'NameCell').fadeIn('fast');
		});
	} else {
		$('td#device' + deviceID + 'Zone' + zoneIndex + 'NameEditCell').hide(0, function () {
			$('td#device' + deviceID + 'Zone' + zoneIndex + 'NameCell').show(0);
		});
	}

	/* Don't know what this is for
	for (var i = 0; i < $('select[id$="LogiSelector"]').length ; i++) {
		var curSelector = $('select[id$="LogiSelector"]').eq(i);
		var curId = curSelector.prop("id");
		var curValue = curSelector.prop("value");
		var zoneAddressBuilder = curId.replace("device", "").replace("physZone", ",").replace("LogiSelector", "");
		var zoneAddressArr = zoneAddressBuilder.split(",");
		var deviceID = zoneAddressArr[0], physZone = zoneAddressArr[1];
		var targSpanLabelID = 'device' + deviceID + 'Zone' + physZone + 'Name';
		if (curValue == zoneVal)
			$('span#' + targSpanLabelID).text(newZoneNameUI.replace(/ /g, '\u00A0'));
	}*/
}

function changeKeypadZone(deviceID, n_key) {
	var device = deviceMap[deviceID];
	var newZone = Number($('select#device' + deviceID + 'Keypad' + n_key + 'Zone').val());
	var commands = "";
	if (device.keypad_routing_data[n_key] !== undefined) {
		commands += "35FF" + to_hex_16(deviceID) + to_hex(n_key) + to_hex(newZone);
		for (var n = 0; n < device.keypad_routing_data[n_key].length; n++)
			commands += to_hex (device.keypad_routing_data[n_key][n]);
	}
	commands += "\r\n";
	socket.send(commands);
}

function changeLogiZone(deviceID, physZone) {
	var newLogiZone = Number($('select#device' + deviceID + 'physZone' + physZone + 'LogiSelector').val());
	var device = deviceMap[deviceID];
	var prev_zone = device.zoneMap[physZone];
	//replaceZoneInZoneGroup(device.zoneMap[physZone], newLogiZone);
	captureZone(device.zoneMap[physZone]);
	refreshAllZoneGroups();
	device.zoneMap[physZone] = newLogiZone;
	// Send zone assignment to device
	var any_zones_enabled = false;
	var commands = "2EFF" + to_hex_16(deviceID);
	for (var output in device.zoneMap) {
		var zone = device.zoneMap[output];
		any_zones_enabled |= (zone < 96);
		commands += to_hex(zone);	// zone list is not encoded
	}
	commands += "\r\n";
	if (!any_zones_enabled) {
		if (!confirm('All zones have been disabled, effectively disabling the ' + device.device_type_name() + ' "' + device.name + '".\r\nWould you like to continue?')) {
			$('select#device' + deviceID + 'physZone' + physZone + 'LogiSelector').val(prev_zone);
			device.zoneMap[physZone] = prev_zone;
			return;
		}
	}
	if (newLogiZone < 96) {
		commands += "38" + to_hex(encode_zone(newLogiZone)) + "\r\n";
		// Check the corresponding keypad port zone selection. Apply the new zone selection if the keypad port's zone matches the previous zone selection.
		if (physZone < device.keypad_port_count()) {
			var select_name = 'select#device' + deviceID + 'Keypad' + physZone + 'Zone';
			if (prev_zone == $(select_name).val()) {
				// The keypad port had the same previous zone so apply the new zone selection to the keypad port too.
				$(select_name).val(newLogiZone);
				changeKeypadZone(deviceID, physZone);
			}
		}
	}
	socket.send(commands);
}

function focusLogiZone(deviceID, physZone) {
	// Whenever a zone selector control is focused, check which zones are in used and enable/disable the options accordingly.
	var option_name = "#device" + deviceID + "physZone" + physZone + "LogiSelectorOption";
	var used;
	for (var zone = 0; zone < 96; zone++) {
		used = false;
		for (var dev in deviceMap) {
			for (var i in deviceMap[dev].zoneMap) {
				if (deviceMap[dev].zoneMap[i] == zone && !(dev == deviceID && i == physZone)) {
					// zone is in use and it is not the current selection
					used = true;
					break;
				}
			}
			if (used)
				break;
		}
		if (used)
			$(option_name + zone).attr('disabled', true);
		else
			$(option_name + zone).removeAttr('disabled');
	}
}

function generateLogicalZoneSelector(deviceID, physZone, curLogiZone) {
	var selector = "<select id='device" + deviceID + "physZone" + physZone + "LogiSelector' onfocus='focusLogiZone(" + deviceID + ", " + physZone + ");' onchange='changeLogiZone(" + deviceID + ", " + physZone + ");'>\n";
	var options = "";
	var selected;
	if (deviceMap[deviceID].capabilities().zone_disable) {
		selected = (curLogiZone == 0xFB) ? "selected='true'" : "";
		options += "<option " + selected + " value=" + 0xFB + " id='device" + deviceID + "physZone" + physZone + "LogiSelectorOption" + 0xFB + "'>Disabled<\/option>\n";
	}
	for (var i = 1; i <= 95; i++) {
		selected = (curLogiZone === i) ? "selected='true'" : "";
		options += "<option " + selected + " value=" + i + " id='device" + deviceID + "physZone" + physZone + "LogiSelectorOption" + i + "'>" + i + "<\/option>\n";
	}
	selected = (curLogiZone === 0) ? "selected='true'" : "";
	options += "<option " + selected + " value=0 id='device" + deviceID + "physZone" + physZone + "LogiSelectorOption0'>96<\/option>\n";
	selector += options + "\n<\/select>\n";
	return selector;
}

function update_zone_name_gui(zne)
{
	for (var dev in deviceMap) {
		var zone_index = deviceMap[dev].zoneMap.indexOf(zne);
		if (zone_index != -1) {
			$('span#device' + dev + 'Zone' + zone_index + 'Name').text(zoneMap[zne].friendlyName.replace(/ /g, '\u00A0'));
			$('input#device' + dev + 'Zone' + zone_index + 'NameEdit').val(zoneMap[zne].friendlyName);
		}
	}
}

function buildZone(zne, zoneName) {
	if (zoneName.length == 0)
		zoneName = get_zone_default_name(zne);
	zoneMap[zne] = new zone(zoneName);
	update_zone_name_gui(zne);
}

function processAmpArrayForUI(deviceID) {
	clearTimeout(deviceMap[deviceID].uiProcTimeout);
	if (uiModifyAllowed) {
		generateAmpGroup(deviceID);
	} else {
		deviceMap[deviceID].uiProcTimeout = setTimeout(processAmpArrayForUI(deviceID), 500);
	}
}

// determines position to insert fieldset for deviceID
// returns id of the device to insert after
function getInsertTarget(deviceID) {
	var curTargetLowest = -1;
	var curTargetDeviceID = -1;
	var deviceLowest = deviceMap[deviceID].lowestFriendlyZone;
	for (var dev in deviceUIMap) {
		if (deviceUIMap[dev].lowestFriendlyZone < deviceLowest && deviceUIMap[dev].lowestFriendlyZone > curTargetLowest) {
			curTargetLowest = deviceUIMap[dev].lowestFriendlyZone;
			curTargetDeviceID = dev;
		}
	}
	return curTargetDeviceID;
}

function generateAmpGroup(deviceID) {
	uiModifyAllowed = false;
	var bumpCount = 3;
	var device = deviceMap[deviceID];
	if ($('div#zonesByAmp fieldset#device' + deviceID + 'Zones').length > 0) {
		//shouldn't happen
	}
	else if (device !== undefined) {
		device.building = true;

		var deviceDetailsRequest = "3AFF" + to_hex_16(deviceID) + "81\r\n3AFF" + to_hex_16(deviceID) + "83\r\n"; // get network name and IP address
		var html = "<div id='device" + deviceID + "ZonesDiv'>\n" +
			"<fieldset id='device" + deviceID + "Zones'>\n" +
				"<legend>\n" +
					"<span id='device" + deviceID + "Name'><\/span>\n" +
				"<\/legend>\n" +
				"<div><table width='100%' id='device" + deviceID + "Zones' style='table-layout:fixed'>\n" +
					"<thead>\n" +
						"<tr>\n" +
							"<th class='column' style='text-align:left;width:6em'>Amp Zone<\/th>\n" +
							"<th class='column' style='text-align:left;width:6em'>System Zone<\/th>\n" +
							"<th class='column' style='width:100%'>Zone Name <span style='font-size:x-small;white-space:nowrap'>[click name to edit]<\/span><\/th>\n" +
						"<\/tr>\n" +
					"<\/thead>\n" +
					"<tbody>\n";
		for (var i in device.zoneMap) {
			var zone = device.zoneMap[i];
			if (typeof zone === 'number') {
				if (zone < 96)
					deviceDetailsRequest += "38" + to_hex(encode_zone(zone)) + "\r\n";
				var physZone = Number(i) + 1;
				var rowClass = (i % 2 === 0) ? "oddRow" : "";
				html += "<tr class='" + rowClass + "'>\n" +
					"<td>Zone " + physZone + "<\/td>\n" +
					"<td><span>" + generateLogicalZoneSelector(deviceID, i, zone) + "<\/span>\n<\/td>\n" +
					"<td class='field' style='position:relative' id='device" + deviceID + "Zone" + i + "NameCell'><span id='device" + deviceID + "Zone" + i +
						"Name' style='position:absolute;top:0;left:0;bottom:0;min-width:max(11em,calc(100% - 7em))' onclick='editZoneName(" + deviceID + ", " + i + ");'>" +
						get_zone_default_name(zone) + "<\/span><\/td>\n" +
					"<td id='device" + deviceID + "Zone" + i + "NameEditCell' style='display:none'>" +
						"<input id='device" + deviceID + "Zone" + i + "NameEdit' type='text' style='width:max(11em,calc(100% - 8.5em))' maxlength='64'\/>\n" +
						"<input type='button' value='OK' id='device" + deviceID + "Zone" + i + "NameEditSave' onclick='saveZoneName(" + deviceID + ", " + i + ");'\/>\n" +
						"<input type='button' value='Cancel' id='device" + deviceID + "Zone" + i + "NameEditCancel' onclick='cancelEditZoneName(" + deviceID + ", " + i + ");'\/>\n" +
					"<\/td>\n<\/tr>\n";
				bumpCount++;
			}
		}

		if (device.keypad_port_count() > 0) {
			html +=
				"<\/tbody>\n<\/table><\/div>\n<div style='margin-top:1em;'><table width='100%' id='device" + deviceID + "Keypads' style='table-layout:fixed'>\n" +
				"<thead>\n" +
					"<tr>\n" +
						"<th class='column' style='text-align:left;width:6em'>Keypad Port<\/th>\n" +
						"<th class='column' style='text-align:left;width:100%'>System Zone<\/th>\n" +
					"<\/tr>\n" +
				"<\/thead>\n" +
				"<tbody>\n";
		}

		for (var n_key = 0; n_key < device.keypad_port_count(); n_key++) {
			html += "<tr class='" + ((n_key % 2 === 0) ? "oddRow" : "") +
				"'><td>Port " + (n_key + 1) + "<\/td>\n";
			html += "<td><select id='device" + deviceID + "Keypad" + n_key + "Zone' onchange='changeKeypadZone(" + deviceID + ", " + n_key + ");'>\n";
			html += "<option selected='true' value=-1>(none)<\/option>\n";
			for (var zone = 1; zone <= 96; zone++)
				html += "<option value=" + (zone < 96 ? zone : 0) + ">" + zone + "<\/option>\n";
			html += "<\/select>\n<\/td><\/tr>";
		}
		html += "<\/tbody>\n<\/table><\/div>\n<\/fieldset>\n<\/div>\n";
		var insertTarget = getInsertTarget(deviceID);
		if ($('fieldset[id^="device"]').length === 0) {
			$('div#zonesByAmp').append(html);
		} else if (insertTarget === -1) {
			$('div[id^=device]').eq(0).before(html);
		} else {
			$('div#device' + insertTarget + 'ZonesDiv').after(html);
		}
		device.built = true;
		deviceUIMap[deviceID] = device;
		socket.send(deviceDetailsRequest);
		uiModifyAllowed = true;
	}
}

function generateZoneGroup(zoneGroupIndex) {
	$('#zoneGroupsTableHeaderEmpty').hide();
	$('#zoneGroupsTableHeader').show();
	var groupID = zoneGroupMap[zoneGroupIndex].grpZones.toString().replace(/,/g, '_');
	if ($('tr#zoneGroup' + groupID).length > 0) {
	}
	else {
		var rowClass = (zoneGroupIndex % 2 === 0) ? "oddRow" : "";
		var html = "<tr id='zoneGroup" + groupID + "' class='" + rowClass + "'>\n";
		html += "<td id='zoneGroup" + groupID + "ID'>" + Number(zoneGroupIndex + 1) + "<\/td>\n";
		html += "<td class='field' id='zoneGroup" + groupID + "ZoneList'>" + friendlyZoneList(zoneGroupMap[zoneGroupIndex].grpZones) + "<\/td>\n";
		html += "<td id='zoneGroup" + groupID + "EnSet'>\n" +
			"<a href='javascript:;' title='Link standby'><img class='zonegrpicon' id='zoneGroup" + groupID + "LinkStbyState' src='";
		html += (zoneGroupMap[zoneGroupIndex].stbyLnk) ? "/images/icon_power_active.png'" : "/images/icon_power_inactive.png'";
		html += "><\/a><a href='javascript:;' title='Link volume'><img class='zonegrpicon' id='zoneGroup" + groupID + "LinkVlmState' src='";
		html += (zoneGroupMap[zoneGroupIndex].vlmLnk) ? "/images/icon_sound_active.png'" : "/images/icon_sound_inactive.png'";
		html += "><\/a><\/td>\n";
		html += "<td>" +
			"<a href='javascript:;' title='Edit'><img class='zonegrpicon' id='zoneGroup" + groupID + "GroupEdit' src='/images/icon_edit.png' \/><\/a>" +
			"<a href='javascript:;' title='Delete'><img class='zonegrpicon' id='zoneGroup" + groupID + "GroupDelete' src='/images/icon_delete.png' \/><\/a>" +
			"<\/td>\n<\/tr>";
		$('#zoneGroupsTable > tbody:last').append(html);

		$('#zoneGroup' + groupID + 'LinkStbyState').on('click', function () {
			var targGroupID = $(this).prop("id").replace(/zoneGroup/g, '').replace(/LinkStbyState/g, '');
			var targGroupZones = targGroupID.split('_');
			var targIndex = $.inArray(targGroupID, zoneGroupIDMap);
			if (targIndex != -1) {
				if (zoneGroupMap[targIndex].stbyLnk) {
					zoneGroupMap[targIndex].stbyLnk = false;
					$(this).prop("src", "/images/icon_power_inactive.png");
				} else {
					zoneGroupMap[targIndex].stbyLnk = true;
					$(this).prop("src", "/images/icon_power_active.png");
				}
			}
			writeGroup(targIndex);	// update zone group
		});

		$('#zoneGroup' + groupID + 'LinkVlmState').on('click', function () {
			var targGroupID = $(this).prop("id").replace(/zoneGroup/g, '').replace(/LinkVlmState/g, '');
			var targGroupZones = targGroupID.split('_');
			var targIndex = $.inArray(targGroupID, zoneGroupIDMap);
			if (targIndex != -1) {
				if (zoneGroupMap[targIndex].vlmLnk) {
					zoneGroupMap[targIndex].vlmLnk = false;
					$(this).prop("src", "/images/icon_sound_inactive.png");
				} else {
					zoneGroupMap[targIndex].vlmLnk = true;
					$(this).prop("src", "/images/icon_sound_active.png");
				}
			}
			writeGroup(targIndex);	// update zone group
		});

		$('#zoneGroup' + groupID + 'GroupDelete').on('click', function () {
			clearGroup(groupID);
		});

		$('#zoneGroup' + groupID + 'GroupEdit').on('click', function () {
			buildZoneEditPopUp($(this).prop("id").replace(/zoneGroup/g, '').replace(/GroupEdit/g, ''));
		});

		$('div#startBump').append("&nbsp;<br>");
	}
}

function clearGroup(originID) {
	var originGroupZones = originID.replace("zoneGroup", "").split("_");
	// Send the command to delete the group
	var commands = "";
	for (var zne = 0; zne < originGroupZones.length; zne++)
		commands += "30FF00" + to_hex(originGroupZones[zne]) + "\r\n";
	(commands.length > 0) ? socket.send(commands) : false;
	// Remove the group from the internal data structures and the user controls.
	var groupID = $.inArray(originID, zoneGroupIDMap);
	if (groupID >= 0) {
		zoneGroupMap.splice(groupID, 1);
		zoneGroupIDMap.splice(groupID, 1);
		if (zoneGroupMap.length === 0) {
			$('#zoneGroupsTableHeader').hide();
			$('#zoneGroupsTableHeaderEmpty').show();
		}
		$("tbody tr[id^='zoneGroup']").remove();
		for (var n_group = 0; n_group < zoneGroupMap.length; n_group++)
			generateZoneGroup(n_group);
		refreshAllZoneGroups();
	}
}

function writeGroup(groupIndex) {
	var group = zoneGroupMap[groupIndex];
	var srcLnkMsk = 1;
	var vlmLnkMsk = 2;
	var stbyLnkMsk = 4;
	var mergeMsk = 8;
	var commands = "30FF";
	var options = 0x00;
	options |= (group.srcLnk) ? srcLnkMsk : 0;
	options |= (group.vlmLnk) ? vlmLnkMsk : 0;
	options |= (group.stbyLnk) ? stbyLnkMsk : 0;
	options |= (group.merge) ? mergeMsk : 0;
	commands += to_hex(options);
	for (var j = 0; j < group.grpZones.length; j++)
		commands += to_hex(group.grpZones[j]);
	commands += "\r\n";
	if (group.merge)
		commands += "38" + to_hex(encode_zone(group.grpZones[0])) + "\r\n";
	socket.send(commands);
}

function buildZoneEditPopUp(originID) {
	var targGroupIndex;
	var vlmLnk = true;
	var stbyLnk = true;
	var merge = false;
	var isNew = false;
	if (originID === "new") {
		targGroupIndex = zoneGroupMap.length;
		isNew = true;
	} else {
		targGroupIndex = $.inArray(originID, zoneGroupIDMap);
		vlmLnk = zoneGroupMap[targGroupIndex].vlmLnk;
		stbyLnk = zoneGroupMap[targGroupIndex].stbyLnk;
		merge = zoneGroupMap[targGroupIndex].merge;
	}
	var zoneCount = 0;
	for (var i = 0; i < $('div#zonesByAmp fieldset[id^="device"]').length; i++) {
		var curDeviceID = $('div#zonesByAmp fieldset[id^="device"]').eq(i).prop("id").replace(/device/g, '').replace(/Zones/g, '');
		zoneCount += $('tr[id^="device' + curDeviceID + '"]').length;
	}
	var orderedZones = allConfLogiZonesOrdered();
	var html = "<div id='popUpContainer'>\n";
	html += "<div id='popUpBackground'>\n";
	html += "&nbsp;<br>\n";
	html += "<\/div>\n";
	html += "<div id='popUp' class='zonelink-popup'>\n";
	html += "<fieldset>\n";
	html += "<h1 class='title'>Group ";
	html += Number(targGroupIndex + 1);
	html += " Settings<\/h1>\n";
	html += "<table width='100%'>\n";
	html += "<tr>\n";
	html += "<td>\n";
	html += "<input id='zoneGroup" + originID + "VolEdit' type='checkbox' ";
	html += (vlmLnk) ? "checked" : "";
	html += "\/>Link Volume<\/td>\n";
	html += "<td>\n";
	html += "<input id='zoneGroup" + originID + "StbyEdit' type='checkbox' ";
	html += (stbyLnk) ? "checked" : "";
	html += "\/>Link Power<\/td>\n";
	html += "<td>\n";
	html += "<input id='zoneGroup" + originID + "NameEdit' type='checkbox' ";
	html += (merge) ? "checked" : "";
	html += "\/>Merge Zones<\/td>\n";
	html += "<\/tr>\n";
	html += "<\/table>\n";
	html += "<h3>Linked Zones<\/h3>\n";
	html += "<div id='zoneGroup" + originID + "ZoneSelection' class='zoneGroupZoneSelectionGrid'>\n";
	for (var f = 1; f <= 96; f++) {
		var f2 = f == 96 ? 0 : f;
		var groupIndex = (originID != "new") ? $.inArray(f2, zoneGroupMap[targGroupIndex].grpZones) : -1;
		var orderedZonesIndex = $.inArray(f2, orderedZones);
		var inGroup = (groupIndex != -1) ? true : false;
		var onAmp = (orderedZonesIndex != -1) ? true : false;
		var logiZoneVal = -1;
		if (inGroup) {
			logiZoneVal = zoneGroupMap[targGroupIndex].grpZones[groupIndex];
		} else if (onAmp) {
			logiZoneVal = orderedZones[orderedZonesIndex];
		}
		if (inGroup || onAmp) {
			html += "<div><input id='zoneGroup" + originID + "Zone" + logiZoneVal + "' type='checkbox' ";
			html += (originID != "new" && inGroup) ? "checked" : "";
			html += "\/><label for='zoneGroup" + originID + "Zone" + logiZoneVal + "'>";
			html += get_friendly_zone(logiZoneVal);
			html += " - ";
			if (zoneMap[logiZoneVal] !== undefined) {
				if (zoneMap[logiZoneVal].friendlyName === "") {
					html += get_zone_default_name(logiZoneVal);
				} else {
					html += html_encode(zoneMap[logiZoneVal].friendlyName);
				}
			} else {
				html += get_zone_default_name(logiZoneVal);
			}
			html += "<\/label></div>\n";
		}
	}
	html += "<\/div>\n";
	html += "<button value='OK' id='zoneGroup" + originID + "EditSave'>OK<\/button>\n";
	html += "<button value='Cancel' id='zoneGroup" + originID + "EditCancel'>Cancel<\/button>\n";
	html += "<\/fieldset>\n";
	html += "<\/div>\n";
	html += "<\/div>\n";
	//Add the popup to the body directly instead of to the page element which is a child
	//of the div#wrapper ekement which has a transform applied which breaks fixed positioning.
	//$('div#page')
	$("body").append(html);

	$('#zoneGroup' + originID + 'EditSave').on('click', function () {
		var originID = $(this).prop("id").replace(/zoneGroup/g, '').replace(/EditSave/g, '');
		if ($('input[id^="zoneGroup' + originID + 'Zone"]:checked').length < 2) {
			alert("You must select at least 2 zones.");
			return;
		}
		var targGroupIndex;
		if (originID === "new") {
			targGroupIndex = zoneGroupMap.length;
		} else {
			targGroupIndex = $.inArray(originID, zoneGroupIDMap);
		}
		var rplcVlmLink = $('#zoneGroup' + originID + 'VolEdit').is(":checked");
		var rplcStbyLink = $('#zoneGroup' + originID + 'StbyEdit').is(":checked");
		var rplcMerge = $('#zoneGroup' + originID + 'NameEdit').is(":checked");
		var rplcGrpZones = new Array();
		for (var zne = 0; zne < $('input[id^="zoneGroup' + originID + 'Zone"]').length; zne++) {
			if ($('input[id^="zoneGroup' + originID + 'Zone"]').eq(zne).is(":checked")) {
				var targZone = Number($('input[id^="zoneGroup' + originID + 'Zone"]').eq(zne).prop("id").replace(/zoneGroup/g, '').replace(originID, '').replace(/Zone/g, ''));
				rplcGrpZones.push(targZone);
				captureZone(targZone);
			}
		}
		var rplcZoneGroup = new zoneGroup(true, rplcVlmLink, rplcStbyLink, rplcMerge, rplcGrpZones);
		zoneGroupMap[targGroupIndex] = rplcZoneGroup;
		if (originID === "new") {
			zoneGroupIDMap[targGroupIndex] = rplcGrpZones.toString().replace(/,/g, '_');
			generateZoneGroup(targGroupIndex);
		}
		// update all zone groups for removed and added zones
		refreshAllZoneGroups();

		$('div#popUp').fadeOut('fast', function () {
			$('div#popUpBackground').fadeOut('fast');
			$('div#popUpContainer').remove();
		});

		// Write the new (or replacement) zone group to the system
		writeGroup(targGroupIndex);

	});

	$('#zoneGroup' + originID + 'EditCancel').on('click', function () {
		$('div#popUp').fadeOut('fast', function () {
			$('div#popUpBackground').fadeOut('fast');
			$('div#popUpContainer').remove();
		});
	});

	$('div#popUpBackground').fadeIn('fast', function () {
		$('div#popUp').fadeIn('fast');
	});
}

function captureZone(zoneToCapture) {
	for (var j = 0; j < zoneGroupMap.length; j++) {
		if ($.inArray(zoneToCapture, zoneGroupMap[j].grpZones) != -1) {
			zoneGroupMap[j].grpZones = remove(zoneGroupMap[j].grpZones, Number(zoneToCapture));
		}
	}
}

function refreshAllZoneGroups() {
	for (var j = 0; j < zoneGroupMap.length; j++) {
		if (zoneGroupMap[j].grpZones.length < 2) {
			$('tr#zoneGroup' + zoneGroupIDMap[j]).html("<td>" + Number(j + 1) + "<\/td><td colspan=3>You've just used all zones from this group<\/td>");
			zoneGroupMap[j] = null;
			zoneGroupIDMap[j] = null;
		} else {
			$('td#zoneGroup' + zoneGroupIDMap[j] + 'ZoneList').text(friendlyZoneList(zoneGroupMap[j].grpZones));
			$('img#zoneGroup' + zoneGroupIDMap[j] + 'LinkVlmState').prop("src", (zoneGroupMap[j].vlmLnk) ? "/images/icon_sound_active.png" : "/images/icon_sound_inactive.png");
			$('img#zoneGroup' + zoneGroupIDMap[j] + 'LinkStbyState').prop("src", (zoneGroupMap[j].stbyLnk) ? "/images/icon_power_active.png" : "/images/icon_power_inactive.png");
		}
	}
	zoneGroupMap = clearEmptyArrayElements(zoneGroupMap);
	zoneGroupIDMap = clearEmptyArrayElements(zoneGroupIDMap);
	if (zoneGroupMap.length === 0) {
		$('#zoneGroupsTableHeader').hide();
		$('#zoneGroupsTableHeaderEmpty').show();
	}
}

function replaceZoneInZoneGroup(targZone, rplcZone) {
	for (var j = 0; j < zoneGroupMap.length; j++) {
		var zoneArrLoc = $.inArray(targZone, zoneGroupMap[j].grpZones);
		if (zoneArrLoc != -1) {
			zoneGroupMap[j].grpZones.push(rplcZone);
			captureZone(targZone);
			refreshAllZoneGroups();
		}
	}
	//captureZone(targZone);
	//refreshAllZoneGroups();
}

function allConfLogiZonesOrdered() {
	var orderedZones = new Array();
	for (var dev in deviceMap) {
		for (var zne in deviceMap[dev].zoneMap) {
			if ($.inArray(deviceMap[dev].zoneMap[zne], orderedZones) === -1) {
				orderedZones.push(deviceMap[dev].zoneMap[zne]);
			}
		}
	}
	return orderedZones.sort(zoneSortFunction);
}

function zoneSortFunction(a, b) {
	return get_friendly_zone(a) - get_friendly_zone(b);
}

function clearEmptyArrayElements(arr) {
	for (var i = 0; i < arr.length; i++) {
		if (arr[i] == null) {
			arr = clearEmptyArrayElements(removeAtIndex(arr, i));
			break;
		}
	}
	return arr;
}

function friendlyZoneList(arr) {
	var result;
	var prev_zone = null;
	var last_zone_named;

	arr.sort(zoneSortFunction);
	for (var i = 0; i < arr.length; i++) {
		var zone = get_friendly_zone(arr[i]);
		if (prev_zone != null && prev_zone == zone - 1) {
			// Sequence of 2 or more zones
			if (zone == 96 || arr.indexOf(zone+1) == -1) {
				// Next zone not in sequence: show end of sequence. If only two zones in sequence then
				// separate both with a comma, e.g. display '1,2' instead of '1..2'
				result = result + (last_zone_named == prev_zone ? "," : "..") + zone;
			}
		}
		else {
			result = (prev_zone != null ? result + "," : "") + zone;
			last_zone_named = zone;
		}
		prev_zone = zone;
	}
	return result;
}

function generateLinkLabel(logiZone) {
	var firstGroup = 0;
	for (var i in zoneGroupMap) {
		if ($.inArray(logiZone, zoneGroupMap[i].logiZones) != -1) {
			firstGroup = i;
			break;
		}
	}
	if (firstGroup != 0) {
		var linkedZoneList = "";
		for (var i in zoneGroupMap[firstGroup].logiZones)
			linkedZoneList += zoneGroupMap[firstGroup].logiZones[i];
		return linkedZoneList;
	} else {
		return "null";
	}
}

function getArrDiff(arr1, arr2) {
	// arr1 is super set of arr2
	var diff = new Array();
	for (var i in arr1) {
		var found = false;
		for (var j in arr2) {
			if (arr1[i] === arr2[j]) {
				found = true;
				break;
			}
			// if we get to this point, arr1[i] is not a member of arr2
			if (!found) {
				diff[diff.length] = arr1[i];
			}
		}
	}
	return diff;
}

function isSubSet(arr1, arr2) {
	// is arr1 super set of arr2 (is arr2 a subset of arr1)?
	for (var i in arr2) {
		var found = false;
		for (var j in arr1) {
			if (arr1[j] === arr2[i]) {
				found = true;
				//break;
			}
			// if we get to this point, arr1[i] is not a member of arr2
			if (!found) {
				return false;
			}
		}
	}
	// true because all members of arr2 are in arr1
	return true;
}

function update_element(element_name, html) {
	var item = document.getElementById(element_name);
	item.innerHTML = html;
}

function command_processing_callback(command, zone, data) {
	//console.log("RX: " + to_hex(command) + "|" + zone + "|" + data);
	var fullResponse = "";
	fullResponse = to_hex(command);
	fullResponse += to_hex(zone);
	for (var i in data) {
		fullResponse += to_hex(data[i]);
	}
	//console.log("RX: " + fullResponse);
	try {
		if (data.length >= 1 || command == 0x1C) {
			switch (command) {
				case 0x1C:
					buildZone(zone, decode_utf8_array(data));
					update_linked_zone_names(zone);	// update names of linked zones (if any known)
					break;
				case 0x30:
					var srcLnkMsk = 1;
					var vlmLnkMsk = 2;
					var stbyLnkMsk = 4;
					var mergeMsk = 8;
					var tagMsk = 0x80;
					var isSrcLnk = ((data[0] & srcLnkMsk) != 0);
					var isVlmLnk = ((data[0] & vlmLnkMsk) != 0);
					var isStbyLnk = ((data[0] & stbyLnkMsk) != 0);
					var isMerge = ((data[0] & mergeMsk) != 0);
					var isTagged = ((data[0] & 0x80) != 0);
					var grpZones = new Array();
					for (var i = isTagged ? 5 : 1; i < data.length; i++)
						grpZones[grpZones.length] = Number(data[i]);
					if (grpZones.length > 1) {
						if ($.inArray(grpZones.toString().replace(/,/g, '_'), zoneGroupIDMap) === -1) {
							// insert code to protect against errors caused by multiple
							// configurations occuring simultaneously.
							for (var zne in grpZones) {
								if ($.inArray(grpZones[zne], zonesInGroup) === -1) {
									zonesInGroup[zonesInGroup.length] = grpZones[zne];
								}
							}
							zoneGroupMap[zoneGroupMap.length] = new zoneGroup(isSrcLnk, isVlmLnk, isStbyLnk, isMerge, grpZones);
							zoneGroupIDMap[zoneGroupIDMap.length] = grpZones.toString().replace(/,/g, '_');
							generateZoneGroup(zoneGroupMap.length - 1);
						}
					}
					break;
				case 0x35:
					// IR routing provides the zone/keypad assignments
					// data[0] + data[1] is unit ID
					// data[2] is IR input
					// data[3] is associated zone (0..95 or 0xFF)
					// data[4..n] IR routing settings
					if (data.length >= 6) {
						var deviceID = ((data[0] << 8) & 0xFF00) | (data[1] & 0xFF);
						if (deviceMap[deviceID] !== undefined) {
							if (data[2] < deviceMap[deviceID].keypad_port_count()) {
								deviceMap[deviceID].keypad_routing_data[data[2]] = data.slice(4);
								$('select#device' + deviceID + 'Keypad' + data[2] + 'Zone').val(data[3] != 0xFF ? data[3] : -1);
							}
						}
					}
					break;
				case 0x3A:	// network settings (network name)
					if (data.length >= 3) {
						var deviceID = ((data[0] << 8) & 0xFF00) | (data[1] & 0xFF);
						var device = deviceMap[deviceID];
						if (device !== undefined) {
							if (data[2] == 0x01) {	// network name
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
				case 0x94:
					// 94 01 0001 87 0001 ...
					// data[0] is the device kind (00 = amp, 04 = media manager, 05 = virtual zone host)
					// data[1] is the amp firmware
					// data[2] is the device type code
					// data[3]+data[4] is the 16 bit unit ID
					// data[5...n] is logical zones in physical order
					if (data.length >= 6) {
						var devType = Number((data[0] << 8) + data[2]);
						if (get_capabilities(devType).zone_host) {
							var deviceID = ((data[3] << 8) & 0xFF00) | (data[4] & 0xFF);
							if (deviceMap[deviceID] === undefined) {
								var device = new Device(deviceID, data[0], data[2], data.slice(5));
								if (device instanceof Device) {
									deviceMap[deviceID] = device;
									processAmpArrayForUI(deviceID);
								}
							}
							if (deviceMap[deviceID].keypad_routing_data.length < deviceMap[deviceID].keypad_port_count()) {
								// Ask for IR routing assignments because this gives us the keypad/zone assignments
								for (var n_input = 0; n_input < deviceMap[deviceID].keypad_port_count(); n_input++)
									socket.send ("35FF" + to_hex_16(deviceID) + to_hex(n_input) + "\r\n");
							}
						}
					}
					break;
			}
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

		// Ask specifically for settings. This generates much less traffic than asking for all parameters.
		zoneCounter = 0;

		var commands = "30FF20\r\n14FF06\r\n";

		//console.log(commands);
		socket.onopen = function(event) {
			socket.send(commands);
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

	$('input#addZoneGroup').click(function () {
		buildZoneEditPopUp("new");
	});

	$('#zoneGroupsTableHeader').hide();
	$('#zoneGroupsTableHeaderEmpty').show();

	// Call begin_comms using a timer. This is necessary so some browsers do not show the
	// loading symbol while long polling is active.
	setTimeout(begin_comms, 250);
});

function pageshow()
{
	if (socket === null)
		begin_comms();
}

function pagehide()
{

}
