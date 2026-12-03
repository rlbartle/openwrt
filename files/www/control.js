var imgList = ["active_2.png", "normal_2.png", "normal_3.png", "active_3.png", "normal_4.png", "active_4.png",
		"STBY_ON.png", "STBY_OFF.png", "mute.png", "muted.png", "spinleft.png", "spinright.png",
		"play.png", "pause.png", "stop.png", "prev_track.png",
		"next_track.png", "repeat.png", "track.png", "disc.png", "shuffle.png",
		"thumbs_down.png", "thumbs_up.png"]; //"star_off.png", "star_on.png"
var preloadImg = [];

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

var src_ctrl_data = [];

var current_zone;
var current_source;
var control_type = 0;	// 0 - zone, 1 - source
var media_player_zone;	// this is the same as current_zone except when the media player is a distributed source
var media_player_source;// this is the same as current_source except when the media player is an extended player
var amplifier_source;   // this is the same as current_source except when the media player is an extended player
var ext_media_player;
var media_player_address; //ip of the device providing the media player
var media_player_unit_id; //unit_id of the device providing the media player
var pending_cover_art; //cached if media_player_address is not defined when metadata received
var pending_src_id; //when using pending_cover_art this is the src_id that it applies to
var muted, power_on;
var volume_determined = false;
var max_volume = 160;	// 0xA0 - original maximum value for volume
var airplay_only_src = 0x10;
var media_src_first = 0x12;
var media_src_last = 0x19;
var distributed_src_first = 0x20;
var distributed_src_last = 0x3F;
var playing_track_index = [];
var prev_selection = -1;
var source_independents = [];
var distributed_sources = new Array();	// array of DistributedSource
var favourite_id = [];
var player_available = false;
var designated_zone = 0xFF;		//used if the zone is hosted by a virtual zone host device
var designated_source = 0xFF;	//used if the zone is hosted by a virtual zone host device

var record_loading_id = -1;
var track_loading_id = -1;
var record_count = [];
var total_record_count = [];

// Returns true if the source is enabled in the permissions data. source is in {0..media_src_last, distributed_src_first..distributed_src_last}
function is_source_enabled (source)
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

function create_item_HTML(html) {
	var div = document.createElement('div');
	div.innerHTML = html;
	return div.firstElementChild;
}

function set_item_HTML (item, html, replace)
{
	if (typeof item == "string")
		item = document.getElementById(item);

	if (item) {
		if (replace) item.parentNode.replaceChild(create_item_HTML(html), item);
		else item.innerHTML = html;
		return true;
	}
	return false;
}

function set_item_class (itemId, className)
{
	document.getElementById(itemId).className = className;
}

function add_preloadImg (imageName)
{
	var i = preloadImg.length;
	preloadImg[i] = new Image();
	preloadImg[i].src = imageName;
}

function add_button (s_id, s_title, command, overlay_html)
{
	return "<td style='padding:0px;'><a title='" + s_title + "' id='" + s_id + "' class='button3off' style='display:none' " +
		"href='javascript:;' onClick='" + command + "'>" + overlay_html + "<\/a><\/td>";
}

function icon_overlay (s_icon)
{
	return "<img class='btnicon' src='images/" + s_icon + "'>";
}

function play_ctrl (parameters)
{
	send_command (ext_media_player ? 0x52 : 0x3D, parameters, media_player_zone);
}

function send_select_command (src_id, media_src, play)
{
	var selected = document.getElementById("list_" + src_id).selectedIndex;
	if ((selected < 0) && play)
		selected = 0;
	if (!play && (prev_selection == selected) && (selected > 0)) {
		// Already playing the selected track. This often happens in Chrome when the list control is scrolled and erroneously raises the Change event.
		return;
	}
	if (selected >= 0)
		play_ctrl ([media_src, play ? 0x01 : 0x07, (selected >> 8) & 0xFF, selected & 0xFF]);
}

function play_ctrl_button_enabled (button_name)
{
	return (document.getElementById(button_name).className == "button3on");
}

function send_repeat_command (src_id, media_src, disc)
{
	var repeat_mode = 0;
	if (!play_ctrl_button_enabled ("btn_repeat_" + (disc ? "disc" : "track") + "_" + src_id))
		repeat_mode = disc ? 2 : 1;
	play_ctrl ([media_src, 0x06, repeat_mode]);
}

function send_shuffle_command (src_id, media_src)
{
	play_ctrl ([media_src, 0x08, play_ctrl_button_enabled ("btn_shuffle_" + src_id) ? 0 : 1]);
}

function toggle_favourite_status (src_id, media_src)
{
	if (play_ctrl_button_enabled ("btn_favourite_" + src_id)) {
		if (confirm("Are you sure the currently playing content should no longer be included in the favourites?"))
			play_ctrl ([media_src, 0x0C, favourite_id[src_id]]);
	}
	else
		play_ctrl ([media_src, 0x0B]);
}

function is_playing (src_id)
{
	return (playing_track_index[src_id] > 0);
}

function media_src_ctrl (src_id, media_src)
{
	return "<div id='media_src_ctrl" + src_id + "'>" +
		"<div id='playing_" + src_id + "' class='left_align' style='display:none; float:left; padding-right:2em; padding-bottom:1em;'>" +
			"<h2 style='margin-top: 0px;'>Now Playing<\/h2>" +
			"<table>" +
				"<tr id='row_title_" + src_id + "' style='display:none'><td id='title_" + src_id + "'><\/td><\/tr>" +
				"<tr id='row_artist_" + src_id + "' style='display:none'><td id='artist_" + src_id + "'><\/td><\/tr>" +
				"<tr id='row_album_" + src_id + "' style='display:none'><td id='album_" + src_id + "'><\/td><\/tr>" +
				"<tr id='row_time_" + src_id + "' style='display:none'><td><div><progress max='100' id='progress_" + src_id +
					"' style='width:100%;min-width:200px;margin-top:0.6em;display:none'><\/progress>" +
					"<div id='time_" + src_id + "' style='text-align:center'><\/div>" +
					"<\/div><\/td><\/tr>" +
				"<tr id='row_buffer_" + src_id + "' style='display:none'><td>Buffering <progress max='100' id='buffer_" + src_id +
					"' style='min-width:200px'><\/progress><\/td><\/tr>" +
			"<\/table>" +
		"<\/div>" +
		"<img id='img_cover_art_" + src_id + "' alt='Cover art' style='display:none; padding-left:5px; padding-top:0.5em; max-width:9em; max-height:9em;'>" +
		"<table style='clear:left;'><tr>" +
			add_button ("btn_play_" + src_id, "Play", "send_select_command(" + src_id + "," + media_src + ",true)", icon_overlay ("play.png")) +
			add_button ("btn_pause_" + src_id, "Pause", "play_ctrl([" + media_src + ",0x02])", icon_overlay ("pause.png")) +
			add_button ("btn_stop_" + src_id, "Stop", "play_ctrl([" + media_src + ",0x03])", icon_overlay ("stop.png")) +
			add_button ("btn_prev_" + src_id, "Previous track", "play_ctrl([" + media_src + ",0x04])", icon_overlay ("prev_track.png")) +
			add_button ("btn_next_" + src_id, "Next track", "play_ctrl([" + media_src + ",0x05])", icon_overlay ("next_track.png")) +
			add_button ("btn_repeat_track_" + src_id, "Repeat Track", "send_repeat_command(" + src_id + "," + media_src + ",false)",
				"<img class='repeaticon' src='images/repeat.png'><img class='trackicon' src='images/track.png'>") +
			add_button ("btn_repeat_disc_" + src_id, "Repeat Disc", "send_repeat_command(" + src_id + "," + media_src + ",true)",
				"<img class='repeaticon' src='images/repeat.png'><img class='discicon' src='images/disc.png'>") +
			add_button ("btn_shuffle_" + src_id, "Shuffle", "send_shuffle_command(" + src_id + "," + media_src + ")", icon_overlay ("shuffle.png")) +
			add_button ("btn_rate_down_" + src_id, "Rate negatively", "play_ctrl([" + media_src + ",0x16,0x02])", icon_overlay ("thumbs_down.png")) +
			add_button ("btn_rate_up_" + src_id, "Rate positively", "play_ctrl([" + media_src + ",0x16,0x01])", icon_overlay ("thumbs_up.png")) +
			add_button ("btn_favourite_" + src_id, "Add to favourites", "toggle_favourite_status(" + src_id + "," + media_src + ")", "<span id='btn_favourite_span_" + src_id + "' class='star'\/>") +

		"<\/tr><\/table>" +
		"<div class='left_align' style='clear:left;'>" +
			"<div id='dir_" + src_id + "'><h2>&nbsp;<\/h2><\/div>" +
			"<select class='media_player' size=10 id='list_" + src_id + "' onchange='send_select_command(" + src_id + "," + media_src +
				",false)' onscroll='media_scroll(this, " + media_src + ", " + src_id + ")'><\/select>" +
		"<\/div>" +
	"<\/div>";
}

var media_player_list_scrolled = false;
function media_scroll(list, media_src, src_id) {
	//throttle event:
	if (!media_player_list_scrolled && record_count[src_id] < total_record_count[src_id]) {
		media_player_list_scrolled = true;
		setTimeout(function () {

			if (list.scrollTop + list.clientHeight == list.scrollHeight) {
				fetch_next_directory_chunk(media_src);
			}

			media_player_list_scrolled = false;
		}, 200);
	}
}

function load_src_ctrl()
{
	try {
		var media_done = false;

		for (var nPage = 0; nPage < src_ctrl_data.length; nPage++) {
			var page_data = src_ctrl_data[nPage];
			var srcIndex = page_data[0];
			var page_id = page_data[1];
			if (srcIndex != 0xFF) {
				var s_html = "";
				if ((srcIndex >= media_src_first) && (srcIndex <= media_src_last)) {
					s_html += "<div id='media_src_ctrl" + srcIndex + "'\>";
					media_done = true;
				}
				s_html += "<table><tr>";
				for (var nItem = 2; nItem < page_data.length; nItem++) {
					var item_data		= page_data[nItem];
					var icon			= item_data[0];
					var icon_width		= item_data[1];
					var icon_height		= item_data[2];
					var s_title			= html_encode (item_data[3]);
					var page_item		= item_data[4];
					var continuous		= item_data[5];
					s_html += "<td><a title='" + s_title + "' class='button3off' href='javascript:;' ";
					if (continuous) {
						// on mousedown or touchstart send continuous IR and on mouseup or touchend stop continuous IR
						if ('ontouchstart' in document.documentElement) {
							s_html +=
								"ontouchstart='exec_page_item(" + page_id + "," + page_item + ",1)' " +
								"ontouchend='exec_page_item(" + page_id + "," + page_item + ",2)'";
						}
						else {
							s_html +=
								"onmousedown='exec_page_item(" + page_id + "," + page_item + ",1)' " +
								"onmouseup='exec_page_item(" + page_id + "," + page_item + ",2)'";
						}
					}
					else
						s_html += "onClick='exec_page_item(" + page_id + "," + page_item + ",0)'";
					s_html += ">";
					if (icon != 65535) {
						s_html += "<img class='btnicon' src='src_ctrl.php?" + icon + "' style=\"" +
							"left:" + (86 - icon_width) / 2 + "px;" +		// button3 is 86 pixels wide
							"top:" + (55 - icon_height) / 2 + "px;" +		// button3 is 55 pixels high
							"width:" + icon_width + "px;" +
							"height:" + icon_height + "px;\">";
						add_preloadImg ("src_ctrl.php?" + icon);
					}
					else {
						// No icon: write the title into the button
						s_html += "<span>" + s_title + "<\/span>";
					}
					s_html += "<\/a><\/td>";
					if (page_item % 7 == 6)
						s_html += "<\/tr><tr>";
				}
				s_html += "<\/tr><\/table>";
				set_item_HTML ("s" + srcIndex + "_ctrl", s_html);
			}
		}

		// else there is no configuration loaded
		// Set up extended sources if they haven't been done yet
		if (!media_done) {
			for (var src = media_src_first; src <= media_src_last; src++)
				set_item_HTML ("s" + src + "_ctrl", "<div id='media_src_ctrl" + src + "'\>");
		}
	}
	catch (err) {
		alert("load_src_ctrl: " + err.message);
	}
}	// load_src_ctrl

function get_device_type(zone, unit_id)
{
	var dev_type;
	if (unit_id !== undefined) {
		dev_type = sessionStorage.getItem("devType_unitId" + unit_id);
	} else {
		dev_type = sessionStorage.getItem("devType_zone" + (zone !== undefined ? zone : current_zone));
	}
	if (dev_type !== null)
		return Number(dev_type);
	return null;
}

function get_device_unit_id(zone)
{
	var unit_id = sessionStorage.getItem("unitId_zone" + (zone !== undefined ? zone : current_zone));
	if (unit_id !== null)
		return Number (unit_id);
	return null;
}

function is_device_distributed_source_capable()
{
	var dev_type = get_device_type();
	if (get_capabilities(dev_type).distributed_sources) {
		return true;
	} else if (isVirtualZoneHost(dev_type)) {
		//Zones hosted by virtual zone hosts only support using distributed sources when there
		//is a designated zone and source configured.
		return designated_zone != 0xFF && designated_source != 0xFF;
	}

	return false;
}

function zone_cmd (zone)
{
	// Use zone if specified otherwise use current_zone
	return to_hex (encode_zone (zone !== undefined ? zone : current_zone));
}

// parameters is an array of values 0..255. zone is optional
function send_command (command, parameters, zone)
{
	var s_command = to_hex (command) + zone_cmd(zone);
	for (var n = 0; n < parameters.length; n++)
		s_command += to_hex (parameters[n]);
	socket.send (s_command + "\r\n");
	axium_log("TX: " + s_command);
}

function set_source_name (source, source_name)
{
	var item = document.getElementById ("s" + source);
	if (item !== null) {
		var html = (source_name !== "") ? html_encode (source_name) : "S" + (source + 1);
		if (item.innerHTML !== html) {
			item.innerHTML = html;
			// force update for Safari
			item.style.display = "none";
			item.style.display = "block";
		}
		sessionStorage.setItem ("z" + current_zone + "_source_name" + source, source_name);
	}
}

function set_source_subtext (source, source_subtext)
{
	if (source_subtext !== "") {
		//XXX: should add nicer presentation like a description header.
		var item = document.getElementById ("src_ctrl_subtext" + source);
		if (item) {
			set_item_HTML (item, html_encode(source_subtext));
		} else {
			item = document.getElementById ("s" + source + "_ctrl");
			set_item_HTML (item, item.innerHTML + "<div id='src_ctrl_subtext" + source + "'>" +
				html_encode(source_subtext) + "<\/div>");
		}
	}
}

function set_source_name_store (source)
{
	var item = document.getElementById ("s" + source);
	var source_name = sessionStorage.getItem("z" + current_zone + "_source_name" + source);
	if ((item !== null) && (source_name !== "") && (source_name !== null))
		item.innerHTML = html_encode (source_name);
}

function DistributedSource(distributed_source) {
	this.distributed_source = distributed_source;
	this.local_source = undefined;	// local source on the device sourcing the distributed source
	this.zone = undefined;				// a zone on the device sourcing the distributed source
}

function check_source_visibility (source, data)
{
	var show = false;
	var n;
	// Visible sources are stored for the zone in sessionStorage for zone_settings page.
	var visible_sources = sessionStorage.getItem ("z" + current_zone + "_visible_sources");
	visible_sources = (visible_sources !== null) ? visible_sources.split(",") : [];
	
	if (data) {
		for (n = 0; n < data.length; n++) {
			if ((decode_source(data[n]) == source) && is_source_enabled (source)) {
				show = true;
				break;
			}
		}
	} else if (is_source_enabled (source)) {
		show = true;
	}
	var e = document.getElementById("button_s" + source);
	if (e != null) {
		if (show) {
			if (source >= distributed_src_first && source <= distributed_src_last) {
				if (distributed_sources[source] === undefined)
					distributed_sources[source] = new DistributedSource(source);
				var local_source = distributed_sources[source].local_source !== undefined ? decode_source(distributed_sources[source].local_source) : null;
				if (local_source !== null && !source_independents[source] &&
						//AMM based distributed sources are always independent, so excluded
						!(distributed_sources[source].zone >= 0xF0 && distributed_sources[source].zone <= 0xF4) &&
						//And the check of the local counterpart in this zone
						!source_independents[local_source]) {
					// axium_log("Excluding DS" + (source - distributed_src_first + 1) + " (LS" + (local_source + 1) + ", Z" +
					// 		distributed_sources[source].zone + ") -- not independent");
					//Since the source is non-independent then skip this source if the associated local source is already added
					for (n = 0; n < visible_sources.length; n++) {
						if (visible_sources[n] !== undefined && visible_sources[n] == local_source) {
							show = false;
							break;
						}
					}
				}
			}
		}
		e.style.display = show ? "block" : "none";
	}
	//Update the source visibility in the sessionStorage
	n = visible_sources.indexOf(String(source));
	if (show) {
		if (n == -1) {
			visible_sources.push(source);
			sessionStorage.setItem ("z" + current_zone + "_visible_sources", visible_sources.toString());
		}
	}
	else {
		if (n != -1) {
			visible_sources.splice(n, 1);
			sessionStorage.setItem ("z" + current_zone + "_visible_sources", visible_sources.toString());
		}
	}
}

function resolve_distributed_sources()
{
	for (var s in distributed_sources) {
		if (distributed_sources[s].zone === undefined || distributed_sources[s].local_source === undefined) {
			// Found a distributed source that is not defined. Try finding out where distributed sources are sourced from.
			// This is necessary for properly supporting distributed media players.
			var last_zone = null;
			for (var zone = 0; zone < 96; zone++) {
				// Check if zone exists
				if (get_device_unit_id(zone) !== null) {
					// Ask for locally sourced distributed sources listed with the corresponding local sources from each zone.
					// First check if the zone is not the same device as the last one and is not the device hosting the current
					// zone. Don't need to send commands multiple times to the same device.
					if (!is_same_device (zone, last_zone) && !is_same_device (zone, current_zone))
						send_command (0x3C, [0x98], zone);
					last_zone = zone;
				}
			}
			//Also check AMM special zones.
			for (var zone = 0xF0; zone <= 0xF4; zone++) {
				// Check if zone exists
				if (zone !== 0xF1 && get_device_unit_id(zone) !== null) {
					send_command (0x3C, [0x98], zone);
				}
			}
			break;
		}
	}
}

function resolve_distributed_sources_response (zone, data)
{
	// Make sure the response contains the information that we asked for
	if (data.length > 1 && data[0] == 0x98) {
		for (var n = 1; n < data.length - 1; n++) {
			var distributed_source = data[n];
			var local_source = data[n + 1];
			if (distributed_source >= distributed_src_first && distributed_source <= distributed_src_last && local_source < distributed_src_first) {
				if (distributed_sources[distributed_source] === undefined)
					distributed_sources[distributed_source] = new DistributedSource(distributed_source);
				distributed_sources[distributed_source].zone = zone;
				distributed_sources[distributed_source].local_source = local_source;
				if (distributed_source == current_source)
					show_source (current_source, undefined, current_zone);
				//Recheck source visibility when non-independent in case the associated local source is available.
				if (!source_independents[decode_source(local_source)])
					check_source_visibility (distributed_source);
			}
		}
	}
}

function load_directory (media_src, start, num_items)
{
	var end = start + num_items - 1;
	if (ext_media_player)
		socket.send ("54" + zone_cmd(media_player_zone) + to_hex(media_src) + "000010" + to_hex_16(start) + to_hex_16(end) + "\r\n");
	else
		socket.send ("3F" + zone_cmd(media_player_zone) + to_hex(media_src) + "10" + to_hex_16(start) + to_hex_16(end) + "\r\n");
	return start + num_items;
}

function fetch_next_directory_chunk (media_src)
{
	if (ext_media_player) {
		socket.send ("52" + zone_cmd(media_player_zone) + to_hex(media_src) + "18\r\n");
	}
}

var load_directory_next = [];
var load_directory_count = [];
var load_directory_timer = [];
var check_directory_timeout = [];

function clear_pending_directory_operations (src_id)
{
	if (load_directory_timer[src_id] !== undefined) {
		clearInterval (load_directory_timer[src_id]);
		load_directory_timer[src_id] = undefined;
	}
	if (check_directory_timeout[src_id] !== undefined) {
		clearTimeout (check_directory_timeout[src_id]);
		check_directory_timeout[src_id] = undefined;
	}
}

function load_directory_timed (src_id, media_src)
{
	if (load_directory_timer[src_id] !== undefined) {
		if (src_id == amplifier_source && load_directory_next[src_id] < load_directory_count[src_id])
			load_directory_next[src_id] = load_directory (media_src, load_directory_next[src_id], 16);
		else {
			clear_pending_directory_operations (src_id);
			// Check if loading the directory was successful after waiting long enough for commands to be sent and responded to.
			check_directory_timeout[src_id] = setTimeout (function () { check_directory(src_id, media_src); }, 5000);
		}
	}
}

function check_directory (src_id, media_src)
{
	if (src_id == amplifier_source) {
		// Check if the directory is complete and that there are no holes in it.
		var options = document.getElementById("list_" + src_id).options;
		var load_directory_timed_func = function () { load_directory_timed(src_id, media_src); };
		for (var n = 0; n < load_directory_count[src_id]; n++) {
			// If a hole is found just restart loading the list from that point
			if (options[n] === undefined || options[n].disabled) {
				load_directory_next[src_id] = n;
				load_directory_timer[src_id] = setInterval (load_directory_timed_func, 200);
				break;
			}
		}
	}
}

function clear_playback_data (src_id)
{
	document.getElementById("row_buffer_" + src_id).style.display = "none";
	document.getElementById("row_title_" + src_id).style.display = "none";
	document.getElementById("row_artist_" + src_id).style.display = "none";
	document.getElementById("row_album_" + src_id).style.display = "none";
	document.getElementById("row_time_" + src_id).style.display = "none";
	document.getElementById("img_cover_art_" + src_id).src = "";
	document.getElementById("img_cover_art_" + src_id).style.display = "none";
	var e = document.getElementById("progress_" + src_id);
	if (e !== undefined) {
		e.value = 0;
		e.max = 100;
		e.style.display = "none";	// hide until we've been given a track length
	}
	document.getElementById("time_" + src_id).innerHTML = "";
}

function handle_play_status_notification (src_id, media_src, parameter, data)
{
	var options;
	var track_index;
	var e;
	switch (parameter) {
		case 0 :
			if (data.length >= 1) {
				// Flags
				set_item_class ("btn_play_" + src_id, (data[0] & 0x04 ? "button3on" : "button3off"));
				set_item_class ("btn_pause_" + src_id, (data[0] & 0x08 ? "button3on" : "button3off"));
				set_item_class ("btn_repeat_track_" + src_id, (data[0] & 0x20 ? "button3on" : "button3off"));
				set_item_class ("btn_repeat_disc_" + src_id, (data[0] & 0x40 ? "button3on" : "button3off"));
				set_item_class ("btn_shuffle_" + src_id, (data[0] & 0x80 ? "button3on" : "button3off"));
				if (player_available && (data[0] & 0x01) === 0) {
					// query directory length and name when player becomes unavailable
					if (ext_media_player)
						send_command (0x54, [media_src, 0x00, 0x00, 0x0A], media_player_zone);
					else
						send_command (0x3F, [media_src, 0x0A], media_player_zone);
					clear_playback_data (src_id);
				}
				player_available = (data[0] & 0x01) !== 0;
				e = document.getElementById("playing_" + src_id);
				if ((data[0] & 0x0C) === 0) {
					e.style.display = "none";
					playing_track_index[src_id] = 0;
				}
				else {
					// Calling clear_playback_data here clears UPnP metadata when loading the page. Can't see why it
					// would be required.
					/*if (e.style.display == "none") {
						// clear these fields when first displaying the "currently playing" block
						clear_playback_data (src_id);
					}*/
					e.style.display = "block";
				}
			}
			break;
		case 1 :
			if (data.length >= 7) {
				// Directory length: fill listbox with dummy items
				var num_directories = (data[0] << 8) | data[1];
				var num_files = (data[2] << 8) | data[3];
				var directory_colour = (data[6] & 0x01) ? "rgb(255,212,170)" : "inherit"; //root page has regular colours

				var previous_record_count = record_count[src_id];
				record_count[src_id] = num_directories + num_files;

				var load_index = 0;
				if ((data[6] & 0x02) && data.length >= 10) {
					//loading_id byte is present, and total count provided.
					if (record_loading_id != data[7]) {
						//New loading id.  Full refresh
						record_loading_id = data[7];
						previous_record_count = 0;
					} else {
						//Existing loading id.  Only update what is new.
						load_index = previous_record_count;
					}
					total_record_count[src_id] = (data[8] << 8) | data[9];
				} else {
					//simulate distinct directories manually..
					record_loading_id++;
					previous_record_count = 0;
					total_record_count[src_id] = record_count[src_id];
				}

				// Only add or remove options as necessary to avoid unnecessary display refreshing.
				var list = document.getElementById("list_" + src_id);

				if (load_index == 0) {
					//full update
					while (list.length > record_count[src_id])
						list.removeChild (list.firstChild);

					//If there is no back entry, then it must be the root page and the folder colour should be
					//set to normal instead.
					//if (options[0].text != "\u{21BA} back") {
					//	options[track_index].style.color = "inherit";
					//}

					load_directory_next[src_id] = 0;
				} else {
					//incremental update.
					if (previous_record_count >= record_count[src_id]) {
						//no change!

						//Is there a valid reason for an existing directory to shrink?
						//If so support that..
						break;
					} else if (load_directory_next[src_id] >= previous_record_count) {
						//the previous request has fully loaded each item's info.
						load_directory_next[src_id] = load_index;
					}
				}

				for (var n = load_index; n < list.length; n++) {
					list.options[n].selected = false;
					if (n < num_directories) {
						list.options[n].style.color = directory_colour;
					} else {//if (n < record_count[src_id]) {
						list.options[n].style.color = "inherit";
					}
					list.options[n].disabled = true;
				}
				while (list.length < num_directories) {
					var option = document.createElement ("option");
					option.disabled = true;
					option.style.color = directory_colour;
					list.appendChild (option);
				}
				while (list.length < record_count[src_id]) {
					var option = document.createElement ("option");
					option.disabled = true;
					option.style.color = "inherit";
					list.appendChild (option);
				}

				if (load_directory_next[src_id] == 0)
					prev_selection = -1;
				// Start filling the list with the actual text
				clear_pending_directory_operations (src_id);	// cancel any previous loading
				load_directory_next[src_id] = load_directory (media_src, load_directory_next[src_id], 16);
				load_directory_count[src_id] = record_count[src_id];
				load_directory_timer[src_id] = setInterval (function () { load_directory_timed(src_id, media_src); }, 200);
			}
			break;
		case 2 :
			// Playing track index - always sent after directory length
			if (data.length >= 2) {
				options = document.getElementById("list_" + src_id).options;
				track_index = (data[0] << 8) | data[1];
				if (track_index > 0) {
					playing_track_index[src_id] = track_index;
					if (track_index < options.length) {
						// Make sure we have the text
						if (options[track_index].disabled) {
							load_directory (media_src, track_index, 1);
							options[track_index].disabled = false;
						}
						options[track_index].selected = true;
						prev_selection = track_index;
					}
				} else if (prev_selection > 0 && prev_selection < options.length) {
					options[prev_selection].selected = false;
					prev_selection = -1;
				}

				if (data.length >= 3) {
					if (data[2] != track_loading_id) {
						track_loading_id = data[2];
					} else {
						//no change - don't clear the playback views!
						break;
					}
				}
				clear_playback_data (src_id);
			}
			break;
		case 3 :
			// Directory name
			set_item_HTML ("dir_" + src_id, "<h2 style=\"margin-top: 0.5em\">" + html_encode (decode_utf8_array (data)) + "<\/h2>");
			break;
		case 4 :
			// Directory item name
			if (data.length >= 2) {
				options = document.getElementById("list_" + src_id).options;
				track_index = (data[0] << 8) | data[1];
				var is_folder = false;
				if (track_index < options.length) {
					var s_name = decode_utf8_array (data.slice(2));
					if (s_name == "..\\") {
						s_name = "\u{21BA} back";
						is_folder = !ext_media_player;
					}
					else if (s_name.lastIndexOf("\\") == (s_name.length - 1)) {
						s_name = s_name.substring (0, s_name.length - 1);	// remove appended backslashes
						is_folder = !ext_media_player;
					}
					options[track_index].disabled = false;
					options[track_index].text = s_name;
					if (!ext_media_player)
						options[track_index].style.color = is_folder ? "rgb(255,212,170)" : "inherit";
				}
			}
			break;
		case 5 :
			document.getElementById("artist_" + src_id).innerHTML = html_encode (decode_utf8_array (data));
			document.getElementById("row_artist_" + src_id).style.display = "table-row";
			break;
		case 6 :
			document.getElementById("album_" + src_id).innerHTML = html_encode (decode_utf8_array (data));
			document.getElementById("row_album_" + src_id).style.display = "table-row";
			break;
		case 7 :
			document.getElementById("title_" + src_id).innerHTML = html_encode (decode_utf8_array (data));
			document.getElementById("row_title_" + src_id).style.display = "table-row";
			break;
		case 8 : {
			var url = decode_utf8_array (data);
			pending_cover_art = undefined;
			if (url.length !== 0) {
				if (url.indexOf("://") == -1) {
					// if no host is specified get the image from device hosting the media player
					if (media_player_address)
						url = "http://" + media_player_address + "/artwork" + url;
					else {
						pending_cover_art = url;
						pending_src_id = src_id;
						url = null;
					}
				}

				if (url) {
					document.getElementById("img_cover_art_" + src_id).src = url;
					document.getElementById("img_cover_art_" + src_id).style.display = "inline";
				}
			}
			else
				document.getElementById("img_cover_art_" + src_id).style.display = "none";
			break;
		}
		case 9 :
			if (data.length >= 2) {
				var position = (data[0] << 8) | data[1];
				e = document.getElementById("progress_" + src_id);
				if (e !== undefined)
					e.value = position;
				var hour = 0;
				var minute = Math.floor(position / 60);
				var second = position % 60;
				if (minute >= 60) {
					// Show hour component when minute 60 or more. Cannot do more than 18 hours because of 16 bit second count.
					hour = Math.floor(minute / 60);
					minute = minute % 60;
				}
				var s_time = minute + ":" + ((second < 10) ? "0" + second : second);
				if (hour !== 0) {
					if (minute < 10)
						s_time = "0" + s_time;
					s_time = hour + ":" + s_time;
				}
				document.getElementById("time_" + src_id).innerHTML = s_time;
				document.getElementById("row_time_" + src_id).style.display = "table-row";
			}
			break;
		case 10 :
			if (data.length >= 2) {
				var len = (data[0] << 8) | data[1];
				if (len > 0) {
					e = document.getElementById("progress_" + src_id);
					if (e !== undefined) {
						e.max = len;
						e.style.display = "inline";
					}
				}
			}
			break;
		case 11 :
			if (data.length >= 1) {
				if (data[0] != 0xFF) {
					e = document.getElementById("buffer_" + src_id);
					if (e !== undefined)
						e.value = data[0];
					document.getElementById("row_buffer_" + src_id).style.display = "table-row";
				}
				else
					document.getElementById("row_buffer_" + src_id).style.display = "none";
			}
			break;
		case 12 :
			if (data.length >= 1) {
				document.getElementById("btn_play_" + src_id).style.display = ((data[0] & 0x01) !== 0) ? "inline" : "none";
				document.getElementById("btn_pause_" + src_id).style.display = ((data[0] & 0x02) !== 0) ? "inline" : "none";
				document.getElementById("btn_stop_" + src_id).style.display = ((data[0] & 0x04) !== 0) ? "inline" : "none";
				document.getElementById("btn_prev_" + src_id).style.display = ((data[0] & 0x08) !== 0) ? "inline" : "none";
				document.getElementById("btn_next_" + src_id).style.display = ((data[0] & 0x10) !== 0) ? "inline" : "none";
				document.getElementById("btn_repeat_track_" + src_id).style.display = ((data[0] & 0x20) !== 0) ? "inline" : "none";
				document.getElementById("btn_repeat_disc_" + src_id).style.display = ((data[0] & 0x40) !== 0) ? "inline" : "none";
				document.getElementById("btn_shuffle_" + src_id).style.display = ((data[0] & 0x80) !== 0) ? "inline" : "none";
				if (data.length >= 2) {
					document.getElementById("btn_favourite_" + src_id).style.display = ((data[1] & 0x01) !== 0 ? "inline" : "none");
					document.getElementById("btn_rate_down_" + src_id).style.display = ((data[1] & 0x02) !== 0) ? "inline" : "none";
					document.getElementById("btn_rate_up_" + src_id).style.display = ((data[1] & 0x02) !== 0) ? "inline" : "none";
				} else {
					document.getElementById("btn_favourite_" + src_id).style.display = "none";
					document.getElementById("btn_rate_down_" + src_id).style.display = "none";
					document.getElementById("btn_rate_up_" + src_id).style.display = "none";
				}
			}
			break;
		case 13 :
			if (data.length >= 1) {
				favourite_id[src_id] = (data[0] != 0xFF) ? data[0] : -1;
				set_item_class ("btn_favourite_" + src_id, (favourite_id[src_id] != -1 ? "button3on" : "button3off"));
				set_item_class ("btn_favourite_span_" + src_id, (favourite_id[src_id] != -1 ? "starred" : "star"));
				document.getElementById("btn_favourite_" + src_id).title = (favourite_id[src_id] != -1 ? "Remove from favourites" : "Add to favourites");
			}
			break;
		case 20 :
			if (data.length >= 1) {
				set_item_class ("btn_rate_down_" + src_id, (data[0] == 2 ? "button3on" : "button3off"));
				set_item_class ("btn_rate_up_" + src_id, (data[0] == 1 ? "button3on" : "button3off"));
			}
			break;
	}
}	// handle_play_status_notification

var ZoneGroups = new Array();				// indexed by zone to get group
var ZoneGroupOptions = new Array();		// indexed by group to get group options

function process_zone_linking (data)
{
	if (data.length >= 2) {
		var zone;
		var n;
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
			}
		}
	}
}	// process_zone_linking

function zone_match (command, zone)
{
	if ((zone == current_zone) || (zone == 0xFF))
		return true;
	// Check zone linking
	if ((zone < ZoneGroups.length) && (current_zone < ZoneGroups.length)) {
		var group = ZoneGroups[zone];
		if ((group !== null) && (ZoneGroups[current_zone] == group)) {
			// The current zone belongs to the same group as the zone in the command. Check if the command applies.
			if (((ZoneGroupOptions[group] & 0x01) && (command == 0x03))			// source linking and source select command
					|| ((ZoneGroupOptions[group] & 0x02) && (command == 0x02))	// volume linking and mute command
					|| ((ZoneGroupOptions[group] & 0x02) && (command == 0x04))	// volume linking and volume command
					|| ((ZoneGroupOptions[group] & 0x04) && (command == 0x01)))	// standby linking and standby command
			{
				return true;
			}
		}
	}
	// Check media player commands which are not sent to current_zone when using a distributed media source
	if (zone === media_player_zone && (command == 0x3E || command == 0x53 || command == 0x40))
		return true;

	return false;
}	// zone_match

function process_register (zone, data)
{
	if ((data[1] & 0x80) !== 0) {
		//Response / From server
		if ((data[1] & 0x40) !== 0) {
			//Deregister. Not bothered with here since the source selection handling simply always sends register
			//requests again anyway.
		} else {
			var unit_id = null;
			if ((data[1] & 0x20) !== 0) {
				//includes unit_id
				unit_id = ((data[3] << 8) & 0xFF00) | (data[4] & 0xFF);
			}

			var service_id = null;
			switch (control_type) {
				case 0: //zone
					// If service_id is valid and the source matches then the registration was successful
					if (data[2] != 0xFF && decode_source(data[0]) == current_source) {
						service_id = data[2];
						//console.log("register success " + service_id + " s" + current_source);
						var command = setup_media_source(current_source, service_id, current_zone, unit_id);
						if (command !== "") socket.send (command);
					} //else console.log("register failed " + data[2] + " s" + decode_source(data[0]) + " cs" + current_source);
					break;
				case 1: //source
					if (zone == current_zone) {
						// The source control type expects the literal source registration mode response
						if (data[2] == current_source && (data[1] & 0x02) != 0 && decode_source(data[0]) == current_source) {
							service_id = data[2];
							var command = setup_media_source(current_source, service_id, current_zone, unit_id);
							if (command !== "") socket.send (command);
						}
					}
					break;
				default:
					break;
			}
			if (service_id != null) {
				//For some reason seems array constructor [] with a variable
				//parameter makes the array type incompatible with the TypedArray
				//constructor..
				//socket.send(Uint8Array.from([0x00, service_id]));
				var array = new Uint8Array(2);
				array[0] = 0x00;
				array[1] = service_id;
				socket.send(array);
			}
		}
	}
}	// process_register

function command_processing_callback (command, zone, data)
{
// 	if (command != 0x53 && command != 0x55) {
// 		var fullResponse = "";
// 		fullResponse = to_hex(command);
// 		fullResponse += to_hex(zone);
// 		for (var i in data)
// 			fullResponse += to_hex(data[i]);
// 		axium_log("RX: " + fullResponse);
// 	}

	try {
		if (data.length >= 1) {
			if ((command == 0x03) && ((data[0] & 0x80) !== 0)) {
				// ON + source selection command: handle as two separate commands. This is necessary to ensure that
				// zone linking rules are correctly handled.
				command_processing_callback (0x01, zone, [0x01]);
				command_processing_callback (0x03, zone, [data[0] & 0x3F]);
			}
			else if (zone_match (command, zone)) {
				var src;
				switch (command) {
					case 0x01 :		// standby
						if ((data[0] === 0) || (data[0] == 1) || (data[0] == 6) || (data[0] == 7))
							show_stby ((data[0] == 1) || (data[0] == 7));
						break;
					case 0x02 :		// mute
						show_mute (data[0] === 0);
						break;
					case 0x03 :		// source
						show_source (decode_source(data[0] & 0x3F), (data.length > 1 ? decode_source(data[1]) : undefined), zone);
						break;
					case 0x04 :		// volume
						volume_update (data[0], data[1]);	// volume_update handles case when data[1] is undefined
						break;
					case 0x0D :		// maximum volume
						max_volume_update (data[0], data[1]);
						break;
					case 0x29 :		// source name
						if (data.length >= 4) {
							var source = decode_source (data[0]);
							var independent = (data[1] === 0) && ((data[3] & 0x01) !== 0);
							var has_metadata = (data[1] === 0) && ((data[3] & 0x40) !== 0);
							if (source_independents[source] === undefined)
								source_independents[source] = independent;
							if (source_independents[source] == independent)
								set_source_name (source, decode_utf8_array (data.slice(4)));
							if (has_metadata)
								send_command (0x47, [data[0], 0x00], zone);
						}
						break;
					case 0x43 : {	//misc device settings management
						if (data.length > 4 && data[3] == 0x04) {
							switch (data[2]) {
								case 0x05: {
									designated_zone = data[4];
									break;
								}
								case 0x06: {
									designated_source = data[4];
									break;
								}
							}
						}
						break;
					}
					case 0x46: {	// source specific metadata
						if (data.length >= 2) {
							var source = decode_source (data[0]);
							if (data[1] === 0) {
								set_source_subtext (source, decode_utf8_array (data.slice(2)));
							}
						}
						break;
					}
					case 0x30 :		// link zones
						process_zone_linking (data);
						break;
					case 0x34 :		// clipping notification
						if ((data[0] == 0x01 || data[0] == 0x02) && data.length >= 2) {
							src = decode_source (data[1]);
							if (src < 8)
								document.getElementById("button_s" + src).style.backgroundColor = ((data[0] == 0x01) ? "red" : "inherit");
						}
						break;
					case 0x3A :		// network settings
						// data[0]+data[1] is the 16 bit unit ID
						// data[2] is the request type
						if (data[2] === 0x03) {
							// assign ip address
							// data[3] is a flag
							// data[4]..data[7] is the ip address
							var unit_id = ((data[0] << 8) & 0xFF00) | (data[1] & 0xFF);
							if (unit_id == media_player_unit_id) {
								media_player_address = "";
								for (i = 4; i <= 7; i++) {
									if (i != 4)
										media_player_address += "." + data[i];
									else
										media_player_address = data[i];
								}
								if (isInternalAMM(get_device_type(undefined, media_player_unit_id))) {
									media_player_address += ":8080";
								}
								if (pending_cover_art) {
									document.getElementById("img_cover_art_" + pending_src_id).src = "http://" + media_player_address + "/artwork" + pending_cover_art;
									document.getElementById("img_cover_art_" + pending_src_id).style.display = "inline";
									pending_cover_art = undefined;
									pending_src_id = undefined;
								}
							}
						}
						break;
					case 0x3C :	{	// available sources: check visibility of all sources
						if (data.length == 0 || (data.length == 1 && (data[0] & 0x80) != 0))
							break;	// this is a query
						// Only show or hide sources if the flags specify all local sources and all distributed sources from other
						// devices (since these are the sources shown for selection).
						var flags = (data[0] & 0x80) !== 0 ? data[0] : 0x07;
						if ((flags & 0x20) === 0) {		// include disabled sources option must be off
							if ((flags & 0x03) === 0x03) {	// list non-independent and independent local sources
								for (var src = 0; src <= media_src_last; src++)
									check_source_visibility (src, data);	// all local sources including media players
							}
							if ((flags & 0x1F) === 0x18) {
								// Listing distributed sources hosted by the device with local sources.
								resolve_distributed_sources_response (zone, data);
								break;	// Must break here to ensure that resolve_distributed_sources() is not called otherwise "feedback" may result.
							}
							if ((flags & 0x04) === 0x04) {	// list sources hosted by other devices
								for (var src = distributed_src_first; src <= distributed_src_last; src++)
									check_source_visibility (src, data);	// distributed sources
							}
							resolve_distributed_sources();
						}
						break;
					}
					case 0x3E :		// play status notification
					case 0x53 :		// ext play status notification
						if (((zone == media_player_zone) || (zone == 0xFF)) && data.length >= 2 && data[0] === media_player_source)
							handle_play_status_notification (amplifier_source, data[0], data[1], data.slice(2));
						break;
					case 0x40 :		// message report: just display with alert and ignore message type for now
						if (data.length > 1) {
							// Display alert for message types Information or Error. Other message types might be defined in future that
							// have more parameters before the message string.
							if (data[0] == 0 || data[0] == 1)
								alert (decode_utf8_array (data.slice (1)));
						}
						break;
					case 0x51 :		// ext player registration
						process_register (zone, data);
						break;
					case 0x37 :		// zone offline/online status
						if (data.length > 1 && (data[0] & 0x01) == 0) {
							//online - check for current zone and resend any media registration.
							for (var i = 1; i < data.length; i++) {
								if (current_zone == data[i]) {
									show_source (current_source, undefined, current_zone);
									break;
								}
							}
						}
						break;
				}
			}	// if zone_match
			else {
				// Zone does not match
				if (command == 0x3C && is_device_distributed_source_capable())
					resolve_distributed_sources_response (zone, data);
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
		alert(s_err);
	}
}	// command_processing_callback

function set_source_button_state (source, active)
{
	set_item_class ("button_s" + source, (active ? "buttonled2on" : "buttonled2off"));
}

function active_source_controls (source, active)
{
	document.getElementById("s" + source + "_ctrl").style.display = (active ? "inline" : "none");
}

// Returns true if the two zones are the same device. This uses the unit ID/zone information set up by zones.js.
function is_same_device (zone1, zone2)
{
	if (zone1 >= 0 && zone2 >= 0) {
		if (zone1 == zone2)
			return true;
		var u1 = get_device_unit_id(zone1);
		var u2 = get_device_unit_id(zone2);
		return (u1 === u2 && u1 !== null);
	}
	return false;
}

function setup_media_source (source, media_source, zone, unit_id)
{
	//Only the extended media registration calls with the unit_id
	var is_extended_player = unit_id !== undefined;
	var command = "";
	if (media_player_source !== media_source || amplifier_source !== source || !is_same_device(media_player_zone, zone)) {
		//console.log("setup_media_source z" + zone + " mps" + media_player_source +
		//	" ms" + media_source + " as" + amplifier_source + " s" + source);

		if (media_source !== undefined) {
			var new_media_controls = media_src_ctrl(source, media_source);
			//First try replacing any existing media controls, if that fails then it must
			//be the first time setup for an AMM media source which is not managed by load_src_ctrl()
			if (!set_item_HTML ("media_src_ctrl" + source, new_media_controls, true))
				set_item_HTML ("s" + source + "_ctrl", new_media_controls);

			if (is_extended_player)
				command += "54" + zone_cmd(zone) + to_hex(media_source) + "0035EF\r\n";
			else
				command += "3F" + zone_cmd(zone) + to_hex(media_source) + "35EF\r\n";
		}

		if (ext_media_player)
			active_source_controls (amplifier_source, false);
		else if (media_player_source >= media_src_first && media_player_source <= media_src_last)
			active_source_controls (media_player_source, false);

		if (is_extended_player) {
			if (source !== undefined)
				active_source_controls (source, true);
		} else if (media_source >= media_src_first && media_source <= media_src_last)
			active_source_controls (media_source, true);

		//get the ip address of the device providing the media player.
		if (unit_id === null || unit_id === undefined) {
			//standard amplifier media player or old AMM register response without unit_id.
			unit_id = get_device_unit_id(!is_extended_player || (zone >= 0xF0 && zone <= 0xF4) ? zone : 0xF0);
		}
		media_player_address = undefined;
		media_player_unit_id = unit_id;
		command += "3AFF" + to_hex_16(media_player_unit_id) + "83\r\n";
		//
		media_player_source = media_source;
		amplifier_source = source;
		media_player_zone = zone;
		record_loading_id = -1;
		track_loading_id = -1;
	}
	ext_media_player = is_extended_player;
	return command;
}

function show_source (source, source_alt, zone, return_command)
{
	var local_device = is_same_device (current_zone, zone);
	var do_register = !ext_media_player || amplifier_source != source;
	var command = "";
	if (source >= media_src_first && source <= media_src_last) {
		// This handles local media source selections and distributed media source selections if the zone of the device
		// sourcing the distributed media player is linked. This is because the zone linking causes the remote device to
		// send a source selection command its linked zone containing the local media source and the distributed source.
		// devices with internal amms have an extended media player which is activated after registration.
		if (!get_capabilities(get_device_type(zone)).has_internal_amm)
			command += setup_media_source(source, source, local_device ? current_zone : zone);
	}
	else if (source >= distributed_src_first && source <= distributed_src_last && source_alt === undefined) {
		// Distributed source selection and source_alt is not available. Refer to distributed_sources to see if the source
		// selected is a media source.
		var ds = distributed_sources[source];
		if (ds !== undefined && ds.zone !== undefined && ds.local_source >= media_src_first && ds.local_source <= media_src_last) {
			if (!get_capabilities(get_device_type(ds.zone)).has_internal_amm)
				command += setup_media_source(ds.local_source, ds.local_source, ds.zone);
		} else if (amplifier_source != source)
			command += setup_media_source();
	}
	else if (amplifier_source != source)
		command += setup_media_source();
	if (source_alt !== undefined) {
		// An alternative source has been provided
		if (local_device) {
			// The source selection was either directed at the current zone or was directed at another zone on
			// the same device that is hosting the current zone. If source is a distributed source then source_alt
			// contains a local source specific to "our" device, so use that.
			if (source >= distributed_src_first && source <= distributed_src_last && source_alt < distributed_src_first)
				source = source_alt;
		}
		else {
			// The source selection was directed at another device than the one hosting the current zone.
			// If source is a local source then it is specific to the other device so use the alternative source.
			if (source_alt >= distributed_src_first && source_alt <= distributed_src_last && source < distributed_src_first)
				source = source_alt;
		}
	}

	switch (control_type) {
		case 0: //zone
			current_source = source;
			var n, sources_count = getSourceCount(get_device_type());
			for (n = 0; n < sources_count; n++) {
				set_source_button_state (n, source == n);
				active_source_controls (n, source == n);
			}
			set_source_button_state (airplay_only_src, source == airplay_only_src);
			for (n = media_src_first; n <= media_src_last; n++) {
				set_source_button_state (n, source == n);
			}
			for (n = distributed_src_first; n <= distributed_src_last; n++) {
				set_source_button_state (n, source == n);
				active_source_controls (n, source == n);
			}

			if (do_register) {
				// Send an ext_media_player registration request for the source in case this zone-source combination has
				// a media player available to it.
				command += "51" + zone_cmd(zone) + to_hex(encode_source (source)) + "04\r\n";
			}
			break;
		case 1: //source
			active_source_controls (source, true);
			if (do_register) {
				// Literal source control mode, register for it with the AMM zone.
				//ax_register_player 23 0
				command += "51" + zone_cmd(zone) + to_hex(encode_source (source)) + "06\r\n";
			}
			break;
		default:
			break;
	}
	if (!return_command) {
		if (command !== "") socket.send (command);
		if (ext_media_player === false) socket.send(Uint8Array.from([0x00, 0xFF]));
	} else {
		return command;
	}
}	// show_source

// used by onClick of source buttons
function send_source (source)
{
	send_command (0x03, [encode_source (source)]);
	show_source (source, undefined, current_zone);
}

function show_stby (on, fromUser)
{
	if (on && !power_on && muted && fromUser)
		show_mute (false);	// turning on implies no mute
	power_on = on;
	set_item_class ("button_standby", (on ? "buttonled2on" : "buttonled2off"));
	set_item_class ("button_standby_span", (on ? "power_on" : "stby"));
}

function show_mute (mute)
{
	muted = mute;
	set_item_class ("button_mute", (muted ? "buttonled2on" : "buttonled2off"));
	set_item_class ("button_mute_span", (muted ? "muted" : "mute"));
}

function toggle_stby()
{
	try {
		send_command (0x01, [(power_on ? 0 : 1)]);
		show_stby (!power_on, true);
	}
	catch (err) {
		alert(err.message);
	}
}

function toggle_mute()
{
	try {
		send_command (0x02, [(muted ? 1 : 0)]);
		show_mute (!muted);
	}
	catch (err) {
		alert(err.message);
	}
}

function get_vol_slider()
{
	return document.getElementById("vol_slider");
}

function volume_to_percent (volume)
{
	return Math.round (volume * 100 / get_vol_slider().max);
}

function get_volume_old(vol, maxvol)
{
	vol = Number(vol);
	maxvol = Number(maxvol);
	if (maxvol == 200) {
		// The original 80 dB range has been extended to 100 dB. This makes the assumption that the extended parts of the volume
		// range are 10 dB at the bottom and top ends of the range and returns the minimum and maximum values of the original range
		// respectively. The middle 80 dB range uses 2 dB volume steps as originally.
		return vol < 20 ? 0 : (vol > maxvol-20 ? 0xA0 : ((vol - 20) >> 2) << 2);
	}
	return vol;
}

function update_vol_readout (volume)
{
	var item = document.getElementById("vol_reading");
	item.innerHTML = volume_to_percent(volume);
}

function setup_ext_vol_range()
{
	var vol_slider = get_vol_slider();
	max_volume = 200;
	vol_slider.max = max_volume;
	vol_slider.step = 2;
}

function volume_update(volume_old, volume_ext)
{
	var vol_slider = get_vol_slider();
	if (volume_ext === undefined) {
		if (vol_slider.max != 160) {
			// Only old style volume available. This has lower precision than the new extended volume commands so check if the current volume
			// setting when converted to an old style volume is the same and ignore it if it is. This avoids something like 04zz50 reducing
			// the volume to 50 if it is set to 51 (since volumes 50 and 51 can be represented by 04zz50).
			// Like get_volume_old, this assumes the extended range is realized by adding equally sized extensions to either wide of the original 80 dB range.
			if (get_volume_old(vol_slider.value, vol_slider.max) != volume_old)
				vol_slider.value = volume_old != 0 ? volume_old + (vol_slider.max - 160) / 2 : 0;
		}
		else
			vol_slider.value = volume_old;	// Not set up for extended volume and none provided: just use old style volume.
	}
	else {
		// Always use volume_ext and set up for extended volume range if not already.
		if (vol_slider.max == 160)
			setup_ext_vol_range();
		vol_slider.value = volume_ext;
	}
	update_vol_readout (Number(vol_slider.value));
	volume_determined = true;
}

function max_volume_update(max_volume_old, max_volume_ext)
{
	var vmax = get_vol_slider().max;
	if (max_volume_ext === undefined) {
		if (vmax != 160) {
			if (get_volume_old(max_volume, vmax) != max_volume_old)
				max_volume = max_volume_old != 0 ? max_volume_old + 20 : 0;
		}
		else
			max_volume = max_volume_old;
	}
	else {
		// Always use max_volume_ext and set up for extended volume range if not already.
		if (vmax == 160) {
			setup_ext_vol_range();
			if (volume_determined)
				volume_update(get_vol_slider().value);	// convert existing volume to extended range
		}
		max_volume = max_volume_ext;
	}
}

function volume_change()
{
	if (volume_determined) {
		var vol_slider = get_vol_slider();
		if (vol_slider.value > max_volume)
			vol_slider.value = max_volume;
		if (current_zone !== undefined) {
			if (vol_slider.max != 160)
				send_command (0x04, [get_volume_old(vol_slider.value, vol_slider.max), vol_slider.value]);
			else
				send_command (0x04, [vol_slider.value]);
		}
		update_vol_readout (vol_slider.value);
	}
}

function vol_step_up()
{
	get_vol_slider().stepUp();
	volume_change();
}

function vol_step_down()
{
	get_vol_slider().stepDown();
	volume_change();
}

function build_cmd (Command, sData)
{
	return to_hex(Command) + zone_cmd() + (sData === undefined ? "" : sData) + "\r\n";
}

function exec_page_item (page_id, page_item, event_type)
{
	try {
		var unit_id = get_device_unit_id();
		socket.send (build_cmd (0x68, to_hex_16(unit_id) + to_hex_16(page_id) + to_hex(page_item) + to_hex(event_type)));
	}
	catch (err) {
		alert('exec_ir: ' + err.message);
	}
}	// exec_page_item

function begin_comms()
{
	var capabilities = get_capabilities(get_device_type());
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
		if (!capabilities.query_commands) {
			// Request all parameters. Specific requests are not supported on legacy products.
			socket.onopen = function(event) {
				socket.send(build_cmd(0x09));
			};
		}
		else {
			// Ask specifically for the settings. This generates much less traffic than asking for all parameters.
			// If amp is distributed source capable then specify the classes of sources for the list source request, this
			// also stops the amp from sending these commands everywhere.
			var commands = "";
			switch (control_type) {
				case 0: { //zone
					commands = build_cmd(0x30) + build_cmd(0x01) + build_cmd(0x02) + build_cmd(0x03) +
						build_cmd(0x04) + build_cmd(0x29) + build_cmd(0x0D);

					if (isVirtualZoneHost(get_device_type())) {
						//Request the designated zone/source to determine whether distributed sources
						//will be available or not.
						var unit_id = get_device_unit_id();
						commands += "43FF" + to_hex_16(unit_id) + "0584\r\n"; // request designated_zone
						commands += "43FF" + to_hex_16(unit_id) + "0684\r\n"; // request designated_source
					}

					commands += (!capabilities.local_sources ? build_cmd(0x3C, "8F") : build_cmd(0x3C));
					break;
				}
				case 1: //source
					commands += show_source (current_source, undefined, current_zone, true);
					break;
				default:
					break;
			}
			socket.onopen = function(event) {
				socket.send(commands === "" ? "\r\n" : commands);
			};
		}
	}
	catch (err) {
		alert("begin_comms: " + err.message);
	}
}

function load_zone(name) {
	// Set the header: need to use a <div> and add the <h1> tags instead of just using <h1> because of poor old internet explorer
	set_item_HTML ("control_name", "<h1>" + html_encode (name) + "<\/h1>");
	try {
		window.parent.document.title = name;
	}
	catch (err2) {
	}
	document.getElementById("button_standby").style.display = "block";
	var capabilities = get_capabilities(get_device_type());
	var n, sources_count = capabilities.local_sources ? capabilities.num_sources : 0;
	for (n = 0; n < sources_count; n++)
		set_source_name_store(n);
	for (n = 0; n < 12; n++) {
		var e = document.getElementById("button_s" + n);
		if (n < sources_count && is_source_enabled (n)) {
			e.style.display = "block";
		}
		else
			e.style.display = "none";
	}
	document.getElementById("btnSettings").style.display = ((permissions_data[5] & 0x01) != 0) ? "block" : "none";

	//experimental AMM local zones do not support volume control.
	if (!isAMM(get_device_type())) {
		// Set up some event listeners
		document.getElementById("button_voldown").onclick = vol_step_down;
		document.getElementById("button_volup").onclick = vol_step_up;
	} else {
		document.getElementById("div_volume").style.display = "none";
		document.getElementById("button_mute").style.display = "none";
	}
}

function load_source(name) {
	// Set the header: need to use a <div> and add the <h1> tags instead of just using <h1> because of poor old internet explorer
	set_item_HTML ("control_name", "<h1>" + html_encode (name) + "<\/h1>");
	try {
		window.parent.document.title = name;
	}
	catch (err2) {
	}
	document.getElementById("div_volume").style.display = "none";
	document.getElementById("button_mute").style.display = "none";
}

// Called when the page body is loaded
function load()
{
// 	jQuery.post("permissions.php", { "func": "load_permissions" }, function(data) {
// 		eval(data);
// 	});

	jQuery.post("src_ctrl.php", { "func": "load_src_ctrl" }, function(data) {
		eval(data);

		try {
			var type = get_querystring_parameter("type");
			if (type !== undefined)
				control_type = Number(type);

			var name;
			switch (control_type) {
				case 0: { //zone
					current_zone = sessionStorage.getItem("zone");
					if (current_zone === null) {
						navigate_to("main.html", "type", undefined);
						return;
					}
					else {
						current_zone = Number(current_zone);
						load_zone(sessionStorage.getItem("zone_name" + current_zone));
					}
					break;
				}
				case 1: { //source
					var amm_zone = get_querystring_parameter("amm_zone");
					if (amm_zone !== undefined)
						current_zone = Number(amm_zone);
					current_source = sessionStorage.getItem("source");
					if (current_source === null) {
						navigate_to("main.html", "type", undefined, "amm_zone", undefined);
						return;
					}
					else {
						current_source = Number(current_source);
						load_source(sessionStorage.getItem("z" + current_zone + "_source_name" + current_source));
					}
					break;
				}
				default:
					break;
			}
			load_src_ctrl();

			setTimeout(begin_comms, 50);
		}
		catch (err) {
			alert("load: " + err.message);
		}
	});

	var date = new Date();
	document.getElementById("copyrightYear").innerHTML = date.getFullYear();
}	// load

function pageshow()
{
	if (socket === null)
		begin_comms();
}

function pagehide()
{

}
