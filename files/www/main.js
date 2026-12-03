var imgList = ["active_1.png", "normal_1.png"],
	preloadImg = [];

for(var i = 0, imgSrc; imgSrc = imgList[i]; i++) {
	preloadImg[i] = new Image();
	preloadImg[i].src = "images/" + imgSrc;
}

var socket;
var permissions_data = [
	0xFFFFFFFF, 0xFFFFFFFF, 0xFFFFFFFF,
	0x3FFFFFF,
	0xFFFF,
	0x03,
	0xFFFFFFFF
];

var zones = new Array();
var hidden_zones = new Array();
var AMMInfo = [];                          // indexed by unit_id to get amm info (zone, sources)
var ZoneGroups = new Array();              // indexed by zone to get group
var ZoneGroupOptions = new Array();        // indexed by group to get group options
var ZonePowerStates = [];
var media_src_first = 0x12;
var media_src_last = 0x19;
var distributed_src_first = 0x20;
var distributed_src_last = 0x3F;

// If the zone belongs to a merged zone group, this returns the first zone of the group. Otherwise zone is returned.
function get_group_base_zone (zone)
{
	if (zone < ZoneGroups.length) {
		var group = ZoneGroups[zone];
		if (group != null && (ZoneGroupOptions[group] & 0x08))
			for (var zone2 = 0; zone2 < ZoneGroups.length; zone2++)
				if (ZoneGroups[zone2] == group)
					return zone2;
	}
	return zone;
}

function get_zone_index (zone, add)
{
	var n;
	if (zone !== null) {
		for (n = 0; n < hidden_zones.length; n++)
			if (hidden_zones[n] == zone)
				return null;
		zone = get_group_base_zone (zone);
		for (n = 0; n < zones.length; n++)
			if (zones[n] == zone)
				return n;
	}
	if (add) {
		// new zone: if the zone is enabled, add it to the list and get its name
		zones[zones.length] = zone;
		zones.sort (sortNumber);	// sort the zones
		sessionStorage.setItem ("zones", zones.toString());
		// Redo the labels and states of all the buttons because sorting the zones array changes their order.
		for (n = 0; n < zones.length; n++) {
			set_zone_name (zones[n], sessionStorage.getItem ("zone_name" + zones[n]));
			var item = get_zone_button(n, false)
			if (item !== null)
				item.className = (ZonePowerStates[zones[n]] ? "buttonled1on" : "buttonled1off");
		}
		return get_zone_index(zone, false);
	}
	return null;
}

// Returns true if the zone is enabled in the permissions data. zone is 0..95
function is_zone_permitted (zone)
{
	if (zone >= 0 && zone <= 95) {
		// permissions_data[0] covers zones 64..95
		// permissions_data[1] covers zones 32..63
		// permissions_data[2] covers zones 0..31
		var n = (zone < 32) ? 2 : ((zone < 64) ? 1 : 0);
		return ((permissions_data[n] & (1 << (zone & 0x1F))) != 0);
	}
	return false;
}

// Returns true if the source is enabled in the permissions data. source is in {0..media_src_last, distributed_src_first..distributed_src_last}
function is_source_permitted (source)
{
	if (source <= media_src_last) {
		// permissions_data[3] bits 0..25 cover S1..S16, 16 Airplay, 17 reserved, Media 1..Media 8
		return ((permissions_data[3] & (1 << source)) != 0);
	}
	if (source >= distributed_src_first && source <= distributed_src_last) {
		// permissions_data[6] bits 0..31 cover distributed sources 1..32
		if (permissions_data.length >= 7)
			return ((permissions_data[6] & (1 << (source - distributed_src_first))) != 0);
	}
	return false;
}

// Returns true if the preset is enabled in the permissions data. preset is 1..14
function is_preset_permitted (preset)
{
	// permissions_data[4] bits 0..13 cover presets B..O
	if (preset == 0)
		return true;	// always allow preset A
	return ((permissions_data[4] & (1 << (preset - 1))) != 0);
}

// Returns the HTML for a zone button with the given index
function zone_button (zone_index)
{
	return '<a id="buttonz' + zone_index + '" class="buttonled1off" href="javascript:;" onClick="select_zone(' +
		zone_index + ')"><span id="z' + zone_index + '"><\/span><\/a>';
}

// Returns the zone button with the given index. The button is created if it does not exist.
function get_zone_button (zone_index, get_label)
{
	try {
		var item_id = (get_label ? "z" : "buttonz") + zone_index;	// If get_label is true then get the button label otherwise get the button itself.
		var item = document.getElementById(item_id);
		if (item === null) {
			document.getElementById("zone_header").style.display = "block";
			document.getElementById("zone_grid").innerHTML += zone_button (zone_index);
			return document.getElementById(item_id);
		}
		return item;
	}
	catch (err) {
		alert("get_zone_button: " + err.message);
	}
	return null;
}	// get_zone_button

function delete_zone_button (zone_index)
{
	var item = document.getElementById ("buttonz" + zone_index);
	if (item != null)
		item.parentNode.removeChild (item);
}

function set_zone_name (zone, zone_name)
{
	var zone_index = get_zone_index(zone, true);
	if (zone_index !== null) {
		var item = get_zone_button (zone_index, true);
		if (item !== null) {
			if ((zone_name === "") || (zone_name === null)) {
				zone_name = "Zone " + (zone != 0 ? zone : 96);
			}
			var html = html_encode (zone_name);
			if (item.innerHTML != html) {
				item.innerHTML = html;
				// force update for Safari
				item.style.display = "none";
				item.style.display = "block";
			}
			sessionStorage.setItem ("zone_name" + zone, zone_name);
		}
	}
}	// set_zone_name

// Returns the HTML for a source button with the given source
function source_button (zone, source)
{
	return '<a id="buttons' + source + '" class="button1off" href="javascript:;" onClick="select_source(' +
		zone + ',' + source + ')"><span id="z' + zone + 's' + source + '"><\/span><\/a>';
}

// Returns the source button with the given source number. The button is created if it does not exist.
function get_source_button (zone, source)
{
	try {
		if (is_source_permitted (source)) {
			var item = document.getElementById ("z" + zone + "s" + source);
			if (item === null) {
				document.getElementById("source_header").style.display = "block";
				document.getElementById("source_grid").innerHTML += source_button (zone, source);
				return document.getElementById ("z" + zone + "s" + source);
			}
			return item;
		}
	}
	catch (err) {
		alert("get_source_button: " + err.message);
	}
}	// get_source_button

function set_source_name (zone, source, source_name)
{
	var item = get_source_button (zone, source);
	if (item !== undefined) {
		var html = (source_name !== "") ? html_encode (source_name) : "S" + (source + 1);
		if (item.innerHTML != html) {
			item.innerHTML = html;
			// force update for Safari
			item.style.display = "none";
			item.style.display = "block";
		}
		sessionStorage.setItem ("z" + zone + "_source_name" + source, source_name);
	}
}	// set_source_name

// Returns the HTML for a preset button with the given preset
function preset_button (preset)
{
	return '<a id="buttonp' + preset + '" class="button1off" href="javascript:;" onClick="select_preset(' +
		preset + ')"><span id="p' + preset + '"><\/span><\/a>';
}

// Returns the preset button with the given preset number. The button is created if it does not exist.
function get_preset_button (preset)
{
	try {
		if (is_preset_permitted (preset)) {
			var item = document.getElementById ("p" + preset);
			if (item === null) {
				document.getElementById("preset_header").style.display = "block";
				document.getElementById("preset_grid").innerHTML += preset_button(preset);
				return document.getElementById ("p" + preset);
			}
			return item;
		}
	}
	catch (err) {
		alert("get_preset_button: " + err.message);
	}
}	// get_preset_button

function set_preset_name (preset, preset_name)
{
	var item = get_preset_button (preset);
	if (item !== undefined) {
		if ((preset_name === "") || (preset_name === null)) {
			preset_name = "Preset " + preset;
		}
		var html = html_encode (preset_name);
		if (item.innerHTML != html) {
			item.innerHTML = html;
			// force update for Safari
			item.style.display = "none";
			item.style.display = "block";
		}
	}
}	// set_preset_name

function set_zone_dev_type (zone, dev_type, unit_id)
{
	// Check if a type is already set. This can happen if multiple devices share the same zone.
	var prev_dev_type = sessionStorage.getItem ("devType_zone" + zone);
	if (prev_dev_type !== null) {
		prev_dev_type = Number(prev_dev_type);
		if (!get_capabilities(prev_dev_type).query_commands)
			dev_type = prev_dev_type;	// any legacy products need special treatment so do not overwrite
		if (getSourceCount(prev_dev_type) > getSourceCount(dev_type))
			dev_type = prev_dev_type;	// amplifiers with the most sources have priority
	}
	sessionStorage.setItem ("devType_zone" + zone, dev_type);
	sessionStorage.setItem ("unitId_zone" + zone, unit_id);
}

function sortNumber(a,b)
{
	return (a==0 ? 96 : a) - (b==0 ? 96 : b);
}

function process_zone_linking (data)
{
	if (data.length >= 2) {
    	var n;
    	var zone;
		var preamble = (data[0] & 0x80) ? 5 : 1;
		var num_zones = data.length - preamble;
		// For each zone in the command, remove it from ZoneGroups
		for (n = 0; n < num_zones; n++) {
			zone = data[n + preamble];
			if (zone < ZoneGroups.length)
				ZoneGroups[zone] = null;
		}
		// Remove any groups of only one zone and find the first spare group
		var spare_group = null;
		for (var group = 0; group < 48; group++) {	// theoretical maximum of 48 zone groups
			var count = 0;
			var lone_zone = null;
			for (zone = 0; zone < ZoneGroups.length; zone++) {
				if (ZoneGroups[zone] == group) {
					count++;
					lone_zone = zone;
				}
			}
			if (count == 1) {
				// found a group of one zone: remove the zone from the group
				ZoneGroups[lone_zone] = null;
			}
			if (count <= 1) {
				if (spare_group === null)
					spare_group = group;		// found a spare group which we can use for the new group
			}
		}
		// Now that the zones in the command have been unlinked from any previous group(s),
		// we can create the new group.
		if ((spare_group !== null) && (num_zones > 1)) {		// must be at least two zones in the group
			ZoneGroupOptions[spare_group] = data[0];
			for (n = 0; n < num_zones; n++) {
				zone = data[n + preamble];
				if (zone < 96)
					ZoneGroups[zone] = spare_group;
				if ((ZoneGroupOptions[spare_group] & 0x08) != 0) {
					// Zone merging, only allow the first zone in the zones array all others are removed
					if (n > 0) {
						var i = zones.indexOf(zone);
						if (i >= 0) {
							// Remove the zone from zones and delete the last button
							zones.splice (i, 1);
							delete_zone_button (zones.length);
						}
					}
				}
			}
		}
	}
	// Redo the labels on all the buttons in case zones have been merged.
	for (var n = 0; n < zones.length; n++)
		set_zone_name (zones[n], sessionStorage.getItem ("zone_name" + zones[n]));
}	// process_zone_linking

function process_standby (zone, data, add)
{
	if (is_zone_permitted (zone) && (data.length > 0)) {
		if ((data[0] === 0) || (data[0] == 1) || (data[0] == 6) || (data[0] == 7)) {
			var power_on = (data[0] == 1) || (data[0] == 7);
			var zone_index = get_zone_index(zone, add);
			if (zone_index !== null) {
				var item = get_zone_button(zone_index, false)
				if (item !== null)
					item.className = (power_on ? "buttonled1on" : "buttonled1off");
			}
			ZonePowerStates[zone] = power_on;
		}
	}
}	// process_standby

function handle_amp_info (zone, dev_type, unit_id)
{
	if (is_zone_permitted (zone)) {
		set_zone_dev_type (zone, dev_type, unit_id);
		if (ZonePowerStates[zone] === undefined) {
			if (!get_capabilities(dev_type).query_commands) {
				// need to get all parameters to get zone name and standby state
				socket.send ("09" + to_hex (encode_zone (zone)) + "\r\n");
			}
			else {
				// Request standby status. Done individually per zone in case there are legacy amps.
				socket.send ("01" + to_hex (encode_zone (zone)) + "\r\n");
			}
		}
		get_zone_index(zone, true);	// add the zone and button if necessary
	}
}	// handle_amp_info

function command_processing_callback (command, zone, data)
{
	var i;

	try {
		switch (command) {
			case 0x94 :	// device information response
				if (data.length >= 5) {
					// data[0] is the device kind (00 = amp, 04 = media manager, 05 = virtual zone host)
					// data[1] is the firmware code
					// data[2] type code
					// data[3]+data[4] is the 16 bit unit ID
					switch (data[0]) {
						case 0x00:
							//amplifier
							// data[5]..data[n] are the zones on the unit
							if (data.length > 5) {
								for (var n = 5; n < data.length; n++) {
									handle_amp_info (data[n], (data[0] << 8) | data[2], (data[3] << 8) | data[4]);
								}
							} else {
								handle_amp_info (zone, (data[0] << 8) | data[2], (data[3] << 8) | data[4]);
							}
							break;
						case 0x04:
							//media manager
							var dev_type = (data[0] << 8) | data[2];
							var dev_id = (data[3] << 8) | data[4];
							//var host_dev_id;
							if (data.length > 5) {
								if ((data[5] & 0xC0) == 0xC0) {
									var n = 6;
									if (data[5] & 0x01) {
										//host unit id follows
										//host_dev_id = (data[n] << 8) | data[n+1];
										n += 2;
									}
									if (data[5] & 0x02) {
										//zones follow
										for (; n < data.length; n++) {
											handle_amp_info (data[n], dev_type, dev_id);
										}
									}
								}
							}

							if (zone != 0xFF && zone >= 0xF0) {
								if (AMMInfo[dev_id] === undefined) {
									AMMInfo[dev_id] = {amm_zone:zone, sources:[]};
									//Internal AMM devices don't have any local sources worth querying and
									//the zone can be shared with multiple devices so associating the unit_id
									//and dev_type with the zone is futile.
									if (zone !== 0xF1) {
										set_zone_dev_type (zone, dev_type, dev_id);
										//get the sources list of the AMM
										socket.send ("3C" + to_hex (encode_zone (zone)) + "82\r\n");
									}
									if (isInternalAMM(dev_type)) {
										sessionStorage.setItem ("devType_unitId" + dev_id, dev_type);
									}
								}
							}
							break;
						case 0x05:
							//virtual zone host
							//These devices have an additional 4 bytes data before the zones.
							//As of now they are unused, but the could be useful for future compatibility
							var dev_id = (data[3] << 8) | data[4];
							if (data.length > 9) {
								for (var n = 9; n < data.length; n++) {
									handle_amp_info (data[n], (data[0] << 8) | data[2], dev_id);
								}
							} else {
								handle_amp_info (zone, (data[0] << 8) | data[2], dev_id);
							}
							//get the designated zone
							socket.send ("43FF" + to_hex_16(dev_id) + "0584\r\n");
							break;
						default:
							//Device not supported
							return [];
					}
				}
				break;
			case 0x01 :	// standby
				if (zone == 0xFF) {
					for (var n_zone = 0; n_zone < zones.length; n_zone++)
						process_standby (zones[n_zone], data);
				}
				else {
					process_standby (zone, data, true);
					// Handle any linked zones
					if (zone < ZoneGroups.length) {
						var group = ZoneGroups[zone];
						if ((group !== null) && (ZoneGroupOptions[group] & 0x04)) {
							for (var zone2 = 0; zone2 < ZoneGroups.length; zone2++)
								if ((zone != zone2) && (ZoneGroups[zone2] == group))
									process_standby (zone2, data);
						}
					}
				}
				break;
			case 0x03 :	// source
				if (data.length >= 1) {
					if ((data[0] & 0x80) !== 0)
						command_processing_callback (0x01, zone, [0x01]);
				}
				break;
			case 0x30 :	// zone linking
				process_zone_linking (data);
				break;
			case 0x1C :	// zone name
				if (is_zone_permitted (zone))
					set_zone_name (zone, decode_utf8_array (data));
				break;
			case 0x29 :	// source name
				if (data.length >= 4) {
					for (var key in AMMInfo) {
						if (AMMInfo[key].amm_zone == zone) {
							var source = decode_source (data[0]);
							var active = (data[1] !== 0 || (data[3] & 0x04) === 0);
							var distributable = (data[1] !== 0 || (data[3] & 0x08) === 0);
							if (active && !distributable)
								set_source_name (zone, source, decode_utf8_array (data.slice(4)));
							break;
						}
					}
				}
				break;
			case 0x2A :	// preset name
				var preset = data.shift() - 1;
				if (data.length > 0)
					set_preset_name (preset, decode_utf8_array (data));
				break;
			case 0x3C :
				if (data.length === 0 || (data.length == 1 && (data[0] & 0x80) !== 0))
					break;	// this is a query

				for (var key in AMMInfo) {
					if (AMMInfo[key].amm_zone == zone) {
						var commands = "";
						for (var n = ((data[0] & 0x80) ? 1 : 0); n < data.length; n++) {
							var source = decode_source (data[n]);
							if (AMMInfo[key].sources.indexOf(source) == -1) {
								AMMInfo[key].sources.push(source);
								if ((source < 4) && is_source_permitted (source)) {
									commands += "29" + to_hex (encode_zone (zone)) + to_hex (data[n]) + "\r\n";
								}
							}
						}
						if (commands !== "") {
							try {
								socket.send (commands);
							}
							catch (err) {
								alert(err.message);
							}
						}
						break;
					}
				}
				break;
			case 0x43 : {	//misc device settings management
				if (data.length > 5 && data[3] == 0x04 && data[2] == 0x05) {
					//Set/Report parameter - virtual device designated zone
					// Simplistic implementation without storing the designated zone(s).
					// If the designated zone is changed elsewhere, then it would remain set
					// within hidden_zones until the page is reloaded.
					if (data[4] != 0xFF && (data[5] & 0x01)) {
						var n;
						for (n = 0; n < hidden_zones.length; n++)
							if (hidden_zones[n] == data[4])
								break;
						if (n == hidden_zones.length)
							hidden_zones[hidden_zones.length] = data[4];
					}
				}
				break;
			}
		}
	}
	catch (err) {
		alert("command_processing_callback: " + err.message);
	}
}	// command_processing_callback

function select_zone (zone_index)
{
	try {
		sessionStorage.setItem("zone", zones[zone_index]);
		navigate_to("/control.html", "type", undefined, "amm_zone", undefined);
	}
	catch (err) {
		alert(err.message);
	}
}

function select_source (zone_number, source_number)
{
	try {
		sessionStorage.setItem("source", source_number);
		navigate_to("/control.html", "type", 1, "amm_zone", zone_number);
	}
	catch (err) {
		alert(err.message);
	}
}

function select_preset (preset)
{
	try {
		socket.send("1EFF" + to_hex (0x80 | (preset + 1)) + "\r\n");
	}
	catch (err) {
		alert(err.message);
	}
}

function begin_comms()
{
	try {
		socket = new WebSocket(axium_websocket_url(), "command.axiumcontrol.com");
		socket.onmessage = function(event) {
			process_axium_command (event.data, command_processing_callback);
		};
		socket.onclose = function(event) {
			socket = null;
			setTimeout (begin_comms, 3000);
		};

		// Query settings

		// Get all zone power states, devices on all zones, all zone linking groups, all preset names and all zone names.
		var commands = "01FF\r\n14FF06\r\n30FF20\r\n";
		for (var preset = 1; preset <= 15; preset++)
			commands += "2BFF" + to_hex(preset) + "\r\n";
		commands += "38FF\r\n";
		socket.onopen = function(event) {
			socket.send(commands);
		};
	}
	catch (err) {
		alert("begin_comms: " + err.message);
	}
}

function load()
{
	try {
		sessionStorage.setItem ("sessionStorage_Test", 0);
	}
	catch (err) {
		// -- notice -- ignore chrome warning about deprecation of userAgent. In future versions userAgent will show
		// limited and inaccurate data due to privacy concerns. The replacement is navigator.userAgentData, but that
		// is only available in secure contexts making it pretty much useless for basic web apps on local networks.
		// Safari as the major browser on iOS, doesn't have a roadmap for implementation so hopefully this will keep
		// working for some time yet. --03/02/2022
		if (navigator.userAgent.match(/ipad|ipod|iphone/i))
			document.getElementById("sessionStorage_warning_ios").style.display = "block";
		else
			document.getElementById("sessionStorage_warning_generic").style.display = "block";
		return;
	}

// 	jQuery.post("permissions.php", { "func": "load_permissions" }, function(data) {
// 		eval(data);
// 	});

	try {
		var zones_store = sessionStorage.getItem("zones");
		if (zones_store !== null) {
			zones_store = zones_store.split(",");
			var n_zone = 0;
			for (var n = 0; n < zones_store.length; n++) {
				var zone = Number(zones_store[n]);
				if (is_zone_permitted (zone)) {
					zones[n_zone++] = zone;
					set_zone_name (zone, sessionStorage.getItem ("zone_name" + zone));
				}
			}
			zones.sort (sortNumber);	// sort the zones
		}
		setTimeout(begin_comms, 50);
		var date = new Date();
		document.getElementById("copyrightYear").innerHTML = date.getFullYear();
	}
	catch (err) {
		alert("load: " + err.message);
	}
}	// load

function pageshow()
{
	if (socket === null)
		begin_comms();
}

function pagehide()
{

}
