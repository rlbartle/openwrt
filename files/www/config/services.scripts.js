//when selecting something else, if the unsaved_changes var is true then display the banner.
//try and prevent page leaving is possible to warn about it!
var unsaved_changes_ignored = false;
var socket;
var unitID;
var Structures = new Array();

$(window).on('beforeunload', function() {
	if (!unsaved_changes_ignored && unsaved_changes) {
		return 'Unsaved changes';
	}
});

function saveSettings() {
	var req = get_connection();
	req.open('POST', '/config/media_service_tools.php', true);
	req.responseType = 'arraybuffer';
	req.onreadystatechange = function() {
		if (req.readyState == 4) {
			if (req.status == 200) {
				setTimeout(function() {
					location.reload();
				}, 500);
			}
		}
	}
	req.overrideMimeType('text/plain; charset=x-user-defined');
	req.setRequestHeader("Content-Type", "application/octet-stream");

	var i = 0, n;
	var postData = [];

	//Fill in the service settings - first construct the .media_services file.
	//First byte is number of services, then that number of service types will follow.

	var services_list = document.getElementById('services_list');
	var services_count = services_list.children.length;
	postData[i++] = services_count;
	for (n = 0; n < services_count; n++) {
		postData[i++] = services_list.children[n].value;
	}

	//For each service type in order of the media services defined.
	for (n = 0; n < services_count; n++) {
		switch (services_list.children[n].value) {
		case 0:
			i = pandora_export_data(postData, i);
			break;
		case 2:
			i = deezer_export_data(postData, i);
			break;
		case 3:
			i = tidal_export_data(postData, i);
			break;
		case 5:
			i = smb_export_data(postData, i);
			break;
		case 6:
			i = spotify_connect_export_data(postData, i);
			break;
		case 7:
			i = airplay_export_data(postData, i);
			break;
		case 10:
			i = favourite_export_data(postData, i);
			break;
		case 13:
			i = bluetooth_export_data(postData, i);
			break;
		case 14:
			i = tidal_connect_export_data(postData, i);
			break;
		case 15:
			i = usbstorage_export_data(postData, i);
			break;
		default:
			postData[i++] = 0;
			postData[i++] = 0;
			postData[i++] = 0;
			postData[i++] = 0;
			break;
		}
	}

	var cmd = 'func=saveSettings&data=';
	var length;
	var finalPostData = new Uint8Array(new ArrayBuffer(cmd.length + postData.length));
	for (i = 0,
	length = cmd.length; i < length; i++)
		finalPostData[i] = cmd.charCodeAt(i);
	for (n = 0,
	length = postData.length; n < length; i++,
	n++)
		finalPostData[i] = postData[n];

	unsaved_changes = false;
	req.send(finalPostData);

	alert("Changes to a media service's settings may not take effect until any running instances are exited.");
}

function cancelSettings() {
	unsaved_changes = false;
	location.reload();
}

function decrypt(data, decrypt_callback) {
	var req = get_connection();
	req.open('POST', '/config/media_service_tools.php', true);
	req.responseType = 'arraybuffer';
	req.onreadystatechange = function() {
		if (req.readyState == 4) {
			if (req.status == 200) {
				if (decrypt_callback)
					decrypt_callback(new Uint8Array(req.response));
			}
		}
	}
	req.overrideMimeType('text/plain; charset=x-user-defined');
	req.setRequestHeader("Content-Type", "application/octet-stream");
	req.send(data);
}

function handle_pandora_settings(data) {
	var version = data[0];
	var num_accounts = data[1];
	//..Account data
	switch (version) {
	case 1:
		// 			const size = 65 + 65 + 1;
		// 			struct pandora_service_account {
		// 				char username[65];
		// 				char password[65];
		// 				bool is_premium;
		// 			};

		for (var i = 0; i < num_accounts; i++) {
			var offset = 131 * i;
			pandora_accounts[i] = new pandora_account(decode_utf8_array(data, 2 + offset, 67 + offset),true,decode_utf8_array(data, 67 + offset, 132 + offset),"",data[132 + offset] > 0);
		}
		break;
	case 2:
		// 			const size = 65 + 65 + 65 + 1;
		// 			struct pandora_service_account {
		// 				char username[65];
		// 				char password[65];
		//				char alias[65];
		// 				bool is_premium;
		// 			};

		for (var i = 0; i < num_accounts; i++) {
			var offset = 196 * i;
			pandora_accounts[i] = new pandora_account(decode_utf8_array(data, 2 + offset, 67 + offset),true,decode_utf8_array(data, 67 + offset, 132 + offset),decode_utf8_array(data, 132 + offset, 197 + offset),data[197 + offset] > 0);
		}
		break;
	default:
		num_accounts = 0;
		break;
	}

	var user_list = document.getElementById("pandora_user_list");
	if (user_list && num_accounts > 0) {
		user_list.options[0].selected = true;
		pandora_user_list_select();
	}
}

function handle_tidal_settings(data) {
	tidal_format_version = data[0];
	var num_accounts = data[1];
	//..Account data
	switch (tidal_format_version) {
	case 1:
		// 			const size = 65 + 65 + 65 + 1;
		// 			struct tidal_service_account_v1 {
		// 				char username[65];
		// 				char password[65];
		//				char alias[65];
		// 				u_int8_t quality;
		// 			};
		for (var i = 0; i < num_accounts; i++) {
			var offset = 196 * i;
			tidal_accounts[i] = new tidal_account_v1(decode_utf8_array(data, 2 + offset, 67 + offset),true,decode_utf8_array(data, 67 + offset, 132 + offset),decode_utf8_array(data, 132 + offset, 197 + offset),data[197 + offset]);
		}
		break;
	case 2:
		// 			const size = 513 + 65 + 1;
		// 			struct tidal_service_account_v2 {
		// 				char refresh_token[513];
		//				char alias[65];
		// 				u_int8_t quality;
		// 			};
		for (var i = 0; i < num_accounts; i++) {
			var offset = 579 * i;
			tidal_accounts[i] = new tidal_account(decode_utf8_array(data, 2 + offset, 515 + offset),decode_utf8_array(data, 515 + offset, 580 + offset),data[580 + offset]);
		}
		//v2 is upgraded to v3 when saved.
		tidal_format_version = 3;
		break;
	case 3:
		// 			const size = 8193 + 65 + 1;
		// 			struct tidal_service_account {
		// 				char refresh_token[8193];
		//				char alias[65];
		// 				u_int8_t quality;
		// 			};
		for (var i = 0; i < num_accounts; i++) {
			var offset = 8259 * i;
			tidal_accounts[i] = new tidal_account(decode_utf8_array(data, 2 + offset, 8195 + offset),decode_utf8_array(data, 8195 + offset, 8260 + offset),data[8260 + offset]);
		}
		break;

	default:
		num_accounts = 0;
		tidal_format_version = 3;
		break;
	}

	var user_list = document.getElementById("tidal_user_list");
	if (user_list && num_accounts > 0) {
		user_list.options[0].selected = true;
		tidal_user_list_select();
	}
}

function handle_samba_settings(data) {
	var version = data[0];
	var offset;
	const process_v1 = function(num_servers) {
			// const size = 264 + 65 + 65 + 65;
			// struct samba_media_server {
				// char smb_path[264]; //standard windows path length limit is 260.  Replacing '\\' with 'smb://' is plus 4
				// char username[65];
				// char password[65];
				// char alias[65];
			// };
		for (var i = 0; i < num_servers; i++) {
			offset += 459 * i;
			smb_servers[i] = new smb_server(decode_utf8_array(data, offset, 264 + offset),
					decode_utf8_array(data, 264 + offset, 329 + offset), true,
					decode_utf8_array(data, 329 + offset, 394 + offset),
					decode_utf8_array(data, 394 + offset, 459 + offset));
		}

		var server_list = document.getElementById("smb_server_list");
		if (server_list && num_servers > 0) {
			server_list.options[0].selected = true;
			smb_server_list_select();
		}
	};

	switch (version) {
	case 1:
		offset = 2;
		process_v1(data[1]);
		break;
	case 2:
		smb_gain_adjustment = (data[1] << 24) >> 24;
		offset = 3;
		process_v1(data[2]);
		break;
	default:
		break;
	}
}

function handle_deezer_settings(data) {
	var version = data[0];
	var num_accounts = data[1];
	//..Account data
	switch (version) {
	case 1:
		// 			const size = 65 + 65;
		// 			struct deezer_service_account_v1 {
		// 				char access_token[65];
		// 				char alias[65];
		// 			};

		for (var i = 0; i < num_accounts; i++) {
			var offset = 130 * i;
			deezer_accounts[i] = new deezer_account(decode_utf8_array(data, 2 + offset, 67 + offset),decode_utf8_array(data, 67 + offset, 132 + offset));
		}
		break;
	case 2:
		// 			const size = 513 + 65;
		// 			struct deezer_service_account_v2 {
		// 				char access_token[513];
		// 				char alias[65];
		// 			};
		for (var i = 0; i < num_accounts; i++) {
			var offset = 578 * i;
			deezer_accounts[i] = new deezer_account(decode_utf8_array(data, 2 + offset, 515 + offset),decode_utf8_array(data, 515 + offset, 580 + offset));
		}
		break;
	case 3:
		// 			const size = 8193 + 65;
		// 			struct deezer_service_account {
		// 				char access_token[8193];
		// 				char alias[65];
		// 			};
		for (var i = 0; i < num_accounts; i++) {
			var offset = 8258 * i;
			deezer_accounts[i] = new deezer_account(decode_utf8_array(data, 2 + offset, 8195 + offset),decode_utf8_array(data, 8195 + offset, 8260 + offset));
		}
		break;
	default:
		num_accounts = 0;
		break;
	}

	var user_list = document.getElementById("deezer_user_list");
	if (user_list && num_accounts > 0) {
		user_list.options[0].selected = true;
		deezer_user_list_select();
	}
}

function handle_usbstorage_settings(data) {
	var version = data[0];
	var offset;
	const process_v1 = function(num_dirs) {
		// const size = 261 + 65 + 37;
		// struct usbstorage_directory {
			// char path[261]; //standard windows path length limit is 260.
			// char alias[65];
			// char disk_uuid[37]; //UUID strings are 36 characters in length
		// };

		for (var i = 0; i < num_dirs; i++) {
			offset += 363 * i;
			usbstorage_dirs[i] = new usbstorage_dir(decode_utf8_array(data, offset, 261 + offset),
					decode_utf8_array(data, 261 + offset, 326 + offset),
					decode_utf8_array(data, 326 + offset, 363 + offset));
		}

		var dir_list = document.getElementById("usbstorage_dir_list");
		if (dir_list && num_dirs > 0) {
			dir_list.options[0].selected = true;
			usbstorage_dir_list_select();
		}
	};

	switch (version) {
	case 1:
		offset = 2;
		process_v1(data[1]);
		break;
	case 2:
		usbstorage_gain_adjustment = (data[1] << 24) >> 24;
		offset = 3;
		process_v1(data[2]);
		break;
	default:
		break;
	}
}

function handle_spotify_connect_settings(data) {
	var version = data[0];
	spotify_separately_advertise_zones = true;
	switch (version) {
	case 2:
		// 			const size = 12 + 65;
		// 			struct zoned_service_alias {
		// 				BITFIELD(96, zones); -12 bytes
		// 				char name[65];
		// 			};
		spotify_separately_advertise_zones = data[1];
		var num_aliases = data[2];
		
		for (var i = 0; i < num_aliases; i++) {
			var offset = 77 * i;
			spotify_connect_aliases[i] = new spotify_connect_alias(decode_utf8_array(data, 15 + offset, 80 + offset), data.subarray(3 + offset, 15 + offset));
		}

		var alias_list = document.getElementById("spotify_connect_alias_list");
		if (alias_list && num_aliases > 0) {
			alias_list.options[0].selected = true;
			spotify_connect_alias_list_select();
		}
		break;
	default:
		break;
	}
}

function handle_tidal_connect_settings(data) {
	var version = data[0];
	tidal_connect_separately_advertise_zones = true;
	switch (version) {
	case 2:
		// 			const size = 12 + 65;
		// 			struct zoned_service_alias {
		// 				BITFIELD(96, zones); -12 bytes
		// 				char name[65];
		// 			};
		tidal_connect_separately_advertise_zones = data[1];
		var num_aliases = data[2];
		
		for (var i = 0; i < num_aliases; i++) {
			var offset = 77 * i;
			tidal_connect_aliases[i] = new tidal_connect_alias(decode_utf8_array(data, 15 + offset, 80 + offset), data.subarray(3 + offset, 15 + offset));
		}

		var alias_list = document.getElementById("tidal_connect_alias_list");
		if (alias_list && num_aliases > 0) {
			alias_list.options[0].selected = true;
			tidal_connect_alias_list_select();
		}
		break;
	default:
		break;
	}
}

function handle_airplay_settings(data) {
	var version = data[0];
	var num_groups;
	airplay_separately_advertise_zones = true;
	switch (version) {
	case 1:
		// 			const size = 65 + 1 + 12 + 1;
		// 			struct airplay_passwords {
		// 				char password[65];
		// 				bool pin_mode;
		// 				BITFIELD(96, zones); -12 bytes
		// 				u_int8_t sources;
		// 			};

		airplay_format_version = 1;
		num_groups = data[1];
		for (var i = 0; i < num_groups; i++) {
			var offset = 79 * i;
			airplay_groups[i] = new airplay_group(true,decode_utf8_array(data, 2 + offset, 67 + offset),data[67 + offset] > 0,data.subarray(68 + offset, 80 + offset),data[80 + offset]);
		}

		var server_list = document.getElementById("airplay_server_list");
		if (server_list && num_groups > 0) {
			server_list.options[0].selected = true;
			airplay_server_list_select();
		}
		break;
	case 2:
		airplay_format_version = 2;
		airplay_separately_advertise_zones = data[1];
		num_groups = data[2];
		for (var i = 0; i < num_groups; i++) {
			var offset = 79 * i;
			airplay_groups[i] = new airplay_group(true,decode_utf8_array(data, 3 + offset, 68 + offset),data[68 + offset] > 0,data.subarray(69 + offset, 81 + offset),data[81 + offset]);
		}

		var server_list = document.getElementById("airplay_server_list");
		if (server_list && num_groups > 0) {
			server_list.options[0].selected = true;
			airplay_server_list_select();
		}
	case 3:
		airplay_format_version = 3;
		airplay_separately_advertise_zones = data[1];
		num_groups = data[2];
		var offset = 3;
		for (var i = 0; i < num_groups; i++) {
			var hk_data_length = data[120 + offset] | (data[121 + offset] << 8) | (data[122 + offset] << 16) | (data[123 + offset] << 24);
			airplay_groups[i] = new airplay_group_hk(data[offset], data[1 + offset] > 0, decode_utf8_array(data, 4 + offset, 55 + offset),
					true, decode_utf8_array(data, 55 + offset, 120 + offset),
					hk_data_length, data.subarray(124 + offset, 124 + offset + hk_data_length));
			offset += 124 + hk_data_length;
		}

		var server_list = document.getElementById("airplay_server_list");
		if (server_list && num_groups > 0) {
			server_list.options[0].selected = true;
			airplay_server_list_select();
		}
	default:
		break;
	}
}

function handle_favourites_settings(data) {
	var version = data[0];
	var num_favourites = data[1];
	var favourite_list;
	switch (version) {
	case 1:
		// 			u_int8_t favourite_id;
		// 			u_int8_t type;
		// 			char data[1024]; //service specific data which tells the service what to do in order to play/open
		// 			char name[65];
		// 			bool has_saved_art; //set to true if the favourite item needs to save the album art to a persistent file
		// 			char art[257];
		favourite_list = document.getElementById("favourite_list");

		for (var i = 0; i < num_favourites; i++) {
			var offset = 1349 * i;
			favourite_items[i] = new favourite_item(data[2 + offset],1,data[1093 + offset],data[3 + offset]);
			favourite_items[i].favourite_set_name(decode_utf8_array(data, 1028 + offset, 1093 + offset));
			favourite_items[i].favourite_set_art_path(decode_utf8_array(data, 1094 + offset, 1351 + offset));
			favourite_items[i].favourite_set_service_data(data.subarray(4 + offset, 1028 + offset), 1024);

			if (favourite_list) {
				set_favourite_option_name(i);
			}
		}

		if (favourite_list && num_favourites > 0) {
			favourite_list.options[0].selected = true;
			favourite_list_select();
		}
		break;
	case 2:
		// 			u_int8_t favourite_id;
		// 			u_int8_t data_format_version; //service specific data format version
		// 			u_int8_t flags; //bit 0 set if the favourite item needs to save the album art to a persistent file
		// 			u_int8_t type;
		// 			u_int16_t name_length;
		// 			u_int16_t art_length;
		// 			u_int16_t reserved;
		// 			u_int16_t data_length;
		// 			char name[];
		// 			char art[];
		// 			char data[];

		favourite_list = document.getElementById("favourite_list");
		var offset = 2;
		for (var i = 0; i < num_favourites; i++) {
			favourite_items[i] = new favourite_item(data[offset++],data[offset++],data[offset++],data[offset++]);

			var name_length = data[offset++] | (data[offset++] << 8);
			var art_length = data[offset++] | (data[offset++] << 8);
			offset += 2;
			//reserved			
			var data_length = data[offset++] | (data[offset++] << 8);

			favourite_items[i].favourite_set_name(decode_utf8_array(data, offset, offset + name_length));
			offset += name_length;
			favourite_items[i].favourite_set_art_path(decode_utf8_array(data, offset, offset + art_length));
			offset += art_length;
			favourite_items[i].favourite_set_service_data(data.subarray(offset, offset + data_length), data_length);
			offset += data_length;

			if (favourite_list) {
				set_favourite_option_name(i);
			}
		}

		if (favourite_list && num_favourites > 0) {
			favourite_list.options[0].selected = true;
			favourite_list_select();
		}
		break;
	default:
		break;
	}
}

function handle_bluetooth_settings(data) {
	var version = data[0];
	switch (version) {
	case 1:
		// 			char display_name[65];
		// 			char device_mac[18];
		// 			u_int8_t reserved1;
		// 			u_int16_t activated_action;
		// 			u_int16_t deactivated_action;
		// 			u_int16_t num_paired_devices;
		// 			u_int8_t reserved2;
		// 			u_int8_t source;
		// 			BITFIELD(MAX_AXIUM_ZONES, zones);  -12 bytes
		// 			struct bluetooth_paired_device paired_devices[];

		// 				char name[65];
		// 				char mac[18];
		// 				u_int8_t reserved1;
		// 				u_int32_t last_connected;
		// 				u_int16_t info_length;
		// 				u_int16_t reserved2;
		// 				char info[];

		var bluetooth_pairing_list = document.getElementById("bluetooth_pairing_list");
		var offset = 1;
		bluetooth_settings.device_name = decode_utf8_array(data, offset, offset + 65).replace(/\0/g, '');
		offset += 65;
		bluetooth_settings.device_mac = decode_utf8_array(data, offset, offset + 18).replace(/\0/g, '');
		offset += 18;
		offset++;
		//bluetooth_settings.reserved1 = data[offset++];
		bluetooth_settings.activated_action = data[offset++] | (data[offset++] << 8);
		bluetooth_settings.deactivated_action = data[offset++] | (data[offset++] << 8);
		bluetooth_settings.num_paired_devices = data[offset++] | (data[offset++] << 8);
		offset++;
		//bluetooth_settings.reserved2 = data[offset++];
		bluetooth_settings.source = decode_source(data[offset++]);
		bluetooth_settings.zones = data.subarray(offset, offset + 12),
		offset += 12
		bluetooth_settings.pairings = [];

		for (var i = 0; i < bluetooth_settings.num_paired_devices; i++) {
			bluetooth_settings.pairings[i] = new bluetooth_pairing();
			bluetooth_settings.pairings[i].name = decode_utf8_array(data, offset, offset + 65).replace(/\0/g, '');
			offset += 65;
			bluetooth_settings.pairings[i].mac = decode_utf8_array(data, offset, offset + 18).replace(/\0/g, '');
			offset += 18;
			offset++;
			//bluetooth_settings.pairings[i].reserved1 = data[offset++];
			bluetooth_settings.pairings[i].last_connected = data[offset++] | (data[offset++] << 8) | (data[offset++] << 16) | (data[offset++] << 24);
			bluetooth_settings.pairings[i].info_length = data[offset++] | (data[offset++] << 8);
			offset += 2;
			//bluetooth_settings.pairings[i].reserved2 = data[offset++] | (data[offset++] << 8);

			bluetooth_settings.pairings[i].info = decode_utf8_array(data, offset, offset + bluetooth_settings.pairings[i].info_length).replace(/\0/g, '');
			offset += bluetooth_settings.pairings[i].info_length;

			if (bluetooth_pairing_list) {
				bluetooth_pairing_list.options[i].innerHTML = bluetooth_settings.pairings[i].name;
			}
		}

		if (bluetooth_pairing_list && bluetooth_settings.num_paired_devices > 0) {
			bluetooth_pairing_list.options[0].selected = true;
			bluetooth_pairing_list_select();
		}
		break;
	default:
		break;
	}
}

function command_processing_callback(command, zone, data) {
	var i;
	if (command != 0x53 && command != 0x55) {
		var fullResponse = "";
		fullResponse = to_hex(command);
		fullResponse += to_hex(decode_zone(zone));
		for (i in data)
			fullResponse += to_hex(data[i]);
		axium_log("RX: " + fullResponse);
	}
	try {
		if (data.length >= 1) {
			switch (command) {
			case 0x43:
				//misc device settings management
				if (data.length > 4 && unitID == ((data[0] << 8) | data[1])) {
					if (data[3] == 0x04) {
						//Set/Report parameter
						switch (data[2]) {
						case 0x11:
							{
								//Structure name
								if (data.length >= 5) {
									var structureIndex = data[4];
									if (Structures[structureIndex] == null) {
										Structures[structureIndex] = new Structure(null,null);
									} else {
										var guiObj = $('#structure' + structureIndex);
										if (guiObj)
											guiObj.remove();
									}
									Structures[structureIndex].name = decode_utf8_array(data.slice(5));
									generateStructure(structureIndex);
								}
								break;
							}
						case 0x12:
							{
								//Structure zones
								if (data.length >= 5) {
									var structureIndex = data[4];
									if (Structures[structureIndex] == null) {
										Structures[structureIndex] = new Structure(null,Uint8Array.from([0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0]));
									} else {
										var guiObj = $('#structure' + structureIndex);
										if (guiObj)
											guiObj.remove();
										Structures[structureIndex].zones = Uint8Array.from([0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0]);
									}
									for (var i = 5; i < data.length; i++)
										BITFIELD_SET(Structures[structureIndex].zones, Number(data[i]));
									if (data.length > 5)
										generateStructure(structureIndex);
									else if ($("tbody tr[id^='structure']").length == 0) {
										$('#structuresHeader').hide();
									}
								}
								break;
							}
						case 0x13 : 
							{
								//Voice services options
								if (data.length >= 5) {
									$('input#voice_services_enabled').prop('checked', (data[4] & 0x01) !== 0);
									//$('input#voice_state_reports_disabled').prop('checked', (data[4] & 0x02) !== 0);
								}
								break;
							}
						}
					}
				}
				break;

			case 0xB9:
				// Check if bit 1 of the flags byte is set to guarantee that the response is from the intended device.
				// This is important for unambiguously getting the unit ID of the device that is serving the web page.
				if (unitID === undefined && data.length >= 23 && (data[22] & 0x02) != 0) {	
					unitID = ((data[2] << 8) & 0xFF00) | (data[3] & 0xFF);
					var commands = "43FF" + to_hex_16(unitID) + "1184FF\r\n" +
						"43FF" + to_hex_16(unitID) + "1284FF\r\n" +
						"43FF" + to_hex_16(unitID) + "1384FF\r\n" +
						"14FF06\r\n";
					socket.send (commands);
				}
				break;
			case 0x94:
				// 94 FF cc vv tt uuuu [zz[..]]
				// cc: device class (00 = amp, 04 = media server, 05 - virtual zone host)
				// vv: major fw version
				// tt: device type code
				// uuuu: 16 bit unit ID
				// zz: zones (if device class = 0)
				if (data.length >= 5) {
					var devType = Number((data[0] << 8) + data[2]);
					var tempUID = ((data[3] << 8) & 0xFF00) | (data[4] & 0xFF);
					//console.log(tempUID + " | " + unitID);
					if (tempUID === unitID) {
						// Host device
						if (get_capabilities(devType).has_bluetooth) {
							hidden_services[13] = false;
						}
						if (get_capabilities(devType).has_usb) {
							hidden_services[15] = false;
						}
					}
				}
				break;

			case 0x66:
				//Token for Thing
				if (data.length >= 2 && (data[0] & 0x80)) {
					document.getElementById('numVoiceServiceLinkedAccounts').innerHTML = data[1];
					if (data[1] > 0) {
						document.getElementById('unregister_users_button').style.display = 'inline-block';
					}

					//If response has thing token
					if (data[0] & 0x01) {
						var token = decode_utf8_array(data.slice(2));
						var iframe = document.getElementById('login_iframe');
						if (!iframe) {
							iframe = document.createElement('iframe');
							iframe.id = 'login_iframe';
							iframe.style.display = 'inline-block';
							iframe.style.width = '100%';
							iframe.style.height = '100%';
							iframe.style.border = 'none';
							iframe.frameborder = 0;
							iframe.scrolling = 'no';
							 //can't set dynamically because the document origin is different from this, and so browsers deny access
							iframe.title = 'Login Providers';
							iframe.allowtransparency = true;
							iframe.allow = "identity-credentials-get";
							//iframe.sandbox = "allow-same-origin allow-forms allow-scripts allow-popups allow-top-navigation";
							iframe.onload = function() {
								//Simple method of allowing the iframe source page to close itself by triggering
								//a new location load.  This is used when the login and server task is complete.
								if (!window.should_close) {
									//!!cross domain restrictions prevent this working
									//iframe.height = iframe.contentWindow.document.body.scrollHeight + "px";
									window.should_close = 1;
								} else {
									iframe.parentNode.removeChild(iframe);
									window.should_close = 0;
									get_thing_token();
								}
							};
						} else {
							iframe.parentNode.removeChild(iframe);
							window.should_close = 0;
						}
						iframe.src = "https://adpprojects.axiumcontrol.com/logins.html?align=center&allowed_services=amazon,google&thing_token=" + token;
						document.getElementById('logins_container').appendChild(iframe);
					}
				}
				break;

			case 0x42:
				//settings management
				if (data.length >= 4 && unitID == ((data[0] << 8) | data[1])) {
					if (data[2] == 0x05) {
						//WiFi AP/Bluetooth mode
						switch (data[3]) {
						case 0x90:
							// exited Bluetooth Pairable mode
							bluetooth_exit_pairing_mode();
							break;
						case 0x91:
							// entered Bluetooth Pairable mode
							bluetooth_enter_pairing_mode();
							break;
						case 0x92:
							// started the pairing process with a Bluetooth device
							if (data.length >= 14) {
								var code = data[7] | (data[6] << 8) | (data[5] << 16) | (data[4] << 24);
								var mac_address = to_hex(data[8]) + ":" + to_hex(data[9]) + ":" + to_hex(data[10]) + ":" + to_hex(data[11]) + ":" + to_hex(data[12]) + ":" + to_hex(data[13]);
								var name = decode_utf8_array(data.slice(14));
								bluetooth_add_pairing(mac_address, name, code);
							}
							break;
						case 0x93:
							// successfully paired a Bluetooth device
							if (data.length >= 10) {
								var mac_address = to_hex(data[4]) + ":" + to_hex(data[5]) + ":" + to_hex(data[6]) + ":" + to_hex(data[7]) + ":" + to_hex(data[8]) + ":" + to_hex(data[9]);
								var name = decode_utf8_array(data.slice(10));
								bluetooth_remove_pairing(false, bluetooth_pairing_index(mac_address));
								bluetooth_add_pairing(mac_address, name);
							}
							break;
							
						case 0x94:
							// canceled/aborted the pairing for a Bluetooth device

							//The device pairings list should have the entry removed.
							//Pending changes are not to be affected by this.
							//Ideally this would be done per-pending device, but the bluez dbus api doesn't provide
							//that in the cancel method. So instead this will remove all pending entries.
							bluetooth_remove_pairing();
							break;
						}
					}
				}
				break;
			}
		}
	} catch (err) {
		var s_err = "command_processing_callback: " + err.message;
		try {
			s_err += ", command: " + command.toString(16) + ", data: " + data;
		} catch (err2) {}
		console.log("command_processing_callback: " + s_err);
		console.log("command_processing_callback: " + err.name);
	}
}
// command_processing_callback

function get_thing_token() {
	socket.send("66FF01\r\n");
}

function unregister_users() {
	var msg = 'This will unregister all users associated with this device.\n' + 'Note that you must also \'forget\'/remove the devices discovered by the voice service.  They will ' + 'remain until they have been manually removed by the account holder in the voice providers app.\n\n' + 'Proceed?';
	if (confirm(msg)) {
		socket.send("66FF02\r\n");
	}
}

function begin_comms() {
	try {
		var dev_type = sessionStorage.getItem("device_type");
		if (dev_type) dev_type = parseInt(dev_type);
		if (dev_type !== undefined) {
			if (get_capabilities(dev_type).has_bluetooth) {
				hidden_services[13] = false;
			}
			if (get_capabilities(dev_type).has_usb) {
				hidden_services[15] = false;
			}
		}
					
		socket = new WebSocket(axium_websocket_url(), "command.axiumcontrol.com");
		socket.onmessage = function(event) {
			process_axium_command (event.data, command_processing_callback);
		};
		socket.onclose = function(event) {
			socket = null;
			setTimeout (begin_comms, 3000);
		};
		var commands = "66FF01\r\n";
		var sUnitID = sessionStorage.getItem("unit_id");
		if (sUnitID)
			unitID = parseInt(sUnitID);
		if (unitID !== undefined) {
			commands += "43FF" + to_hex_16(unitID) + "1184FF\r\n";
			commands += "43FF" + to_hex_16(unitID) + "1284FF\r\n";
			commands += "43FF" + to_hex_16(unitID) + "1384FF\r\n";
		} else if (!isCrossOriginFrame()) {
			//Only change the page location if this page is not being hosted by an iframe from a different domain.
			window.location = "/config";
		} else {
			//It's a pain to have the amp config cache the unit id of its internal AMM, so instead
			//in this case the AMM will generate additional requests in order to get them.
			//The unit id is needed for the Structure (voice services) commands.
			commands += "39FF\r\n";
		}
		socket.onopen = function(event) {
			socket.send(commands);
		};

		var req = get_connection();
		req.open('GET', '/config/media_service_tools.php?func=loadSettings&timestamp=' + new Date().getTime(), true);
		req.responseType = 'arraybuffer';
		req.onreadystatechange = function() {
			if (req.readyState == 4) {
				if (req.status == 200) {
					var i, length, settings, total_length = 0;
					var data = new Uint8Array(req.response);
					var services_data = data.subarray(1 + data[0]);

					for (i = 0; i < used_services.length; i++)
						used_services[i] = null;

					var services_list = document.getElementById('services_list');
					services_list.innerHTML = "";

					for (i = 1; i <= data[0]; i++) {
						length = services_data[total_length] | (services_data[1 + total_length] << 8) | (services_data[2 + total_length] << 16) | (services_data[3 + total_length] << 24);
						settings = services_data.subarray(4 + total_length, 4 + total_length + length);
						total_length += length + 4;
						
						if (available_service_names[data[i]] === null)
							continue;

						var el = document.createElement('li');
						el.value = data[i];

						var svc_settings = "";
						if (services_with_settings[data[i]])
							svc_settings = '<span class="svc_settings">⚒<\/span>';

						el.innerHTML = '<span>' + available_service_names[data[i]] + '<\/span>' + svc_settings + '<b class="svc_remove">✗<\/b>';
						services_list.appendChild(el);

						used_services[data[i]] = true;

						switch (data[i]) {
						case 0:
							handle_pandora_settings(settings);
							break;
						case 2:
							handle_deezer_settings(settings);
							break;
						case 3:
							handle_tidal_settings(settings);
							break;
						case 5:
							handle_samba_settings(settings);
							break;
						case 6:
							handle_spotify_connect_settings(settings);
							break;
						case 7:
							handle_airplay_settings(settings);
							break;
						case 10:
							handle_favourites_settings(settings);
							break;
						case 13:
							handle_bluetooth_settings(settings);
							break;
						case 14:
							handle_tidal_connect_settings(settings);
							break;
						case 15:
							handle_usbstorage_settings(settings);
							break;
						default:
							//just show a simple enable/disable service
							break;
						}
					}
					update_service_list();
				}
			}
		}
		req.overrideMimeType('text/plain; charset=x-user-defined');
		req.send();
	} catch (err) {
		console.log("begin_comms: " + err.message);
	}
}

function getYear() {
	var date = new Date();

	return date.getFullYear();
}

$(document).ready(function() {
	if (get_querystring_parameter("hide_menu") != null)
		document.getElementById("menu").style.display = "none";

	$("span#copyrightYear").text(getYear());

	if (!window.console)
		console = {
			log: function() {}
		};
});

function update_service_list() {
	//Sort the list, ie. alternate applying the oddRow class attribute
	var services_list = document.getElementById('services_list');

	for (var i = 0; i < services_list.children.length; i++) {
		if ((i & 1) === 0) {
			services_list.children[i].className = 'oddRow';
		} else {
			services_list.children[i].className = '';
		}
	}
}

function update_sidebar_list(index) {
	var li = document.getElementById("media_service_sidebar_info");
	li.innerHTML = "<h2>" + available_service_names[index] + "<\/h2>";

	var p = document.createElement("p");
	switch (index) {
	case 0:
		//Pandora
		p.innerHTML = 'These are the user accounts that can be used. The alias is an optional human ' + 'readable name for the account. The Pandora username is in the email address format. ';
		break;
	case 2:
		//Deezer
		p.innerHTML = 'These are the user accounts that can be used. Sign in with Deezer to authorise ' + 'an account. Access may be revoked from the user account settings using the Deezer website.' + '\r\n\r\nThe Deezer service is in an experimental state with known issues.';
		break;
	case 3:
		//TIDAL
		p.innerHTML = 'These are the user accounts that can be used. Sign in with TIDAL to authorise ' + 'an account. Access may be revoked from the user account settings using the TIDAL website.';
		break;
	case 5:
		//SMB Network Shares
		p.innerHTML = 'This is a list of network shares where music files are sourced from. ' + 'The UNC path is in the form "\\\\server\\share". The alias is an optional human ' + 'readable name for the network share. The username is generally required and ' + 'is usually set to "guest" for shares that are configured without a user. ' + 'If a domain is required then the username is entered in the form "DOMAIN\\user". ' + 'The Password field is used when the user account requires a password.\r\n\r\n' + 'In the event that the AMM is unable to connect to the server, ensure that the ' + 'user account settings are correct and that the account is not disabled. ' + 'If connecting to a Windows PC, network discovery needs to be turned on. ' + 'Also ensure that the Windows firewall settings are not preventing the AMM ' + 'from establishing a connection.';
		break;
	case 6:
		//Spotify Connect
		p.innerHTML = 'This is a list of custom zone configuration aliases. ' + 'This may be useful when the user only uses the Spotify app but still desires some multizone control.';
		break;
	case 7:
		//AirPlay
		if (airplay_format_version <= 2) {	
			p.innerHTML = 'This is a list of passwords for restricting access to defined groups. ' + 'The sources checkboxes are used when one of the AMM local outputs is used without and zone connection defined.';
		} else {
			p.innerHTML = 'This is a list of the service outputs which may have a custom name and/or be protected with a password/pin.';
		}
		break;
	case 10:
		//Favourites
		p.innerHTML = 'Users can add favourites to streams on the various supported ' + 'services by marking them as favourites in the media player or by manually ' + 'entering a url. This can also be useful for playing an audio stream from any ' + 'station not listed on TuneIn.';
		break;
	case 13:
		//Bluetooth
		p.innerHTML = 'The Bluetooth service is more limited and unique compared to other services. ' + 'The system only supports advertising a single bluetooth device, so this means the user must ' + 'device what it does. This requires binding the service to a particular source on the AMM and ' + 'any zones that are intended to be activated. The list of currently paired devices is shown and ' + 'the pairings may be deleted here to unpair. To add a new pairing select the \'Pairing mode\' ' + 'button and use the audio source bluetooth device (eg. mobile phone), to discover and connect. ' + 'Then press the confirm button to accept. Note that bluetooth settings cannot be transferred to ' + 'other AMM devices by use of the backup/restore function because they are tied to the MAC address.';
		break;
	case 14:
		//TIDAL Connect
		p.innerHTML = 'This is a list of custom zone configuration aliases. ' + 'This may be useful when the user only uses the TIDAL app but still desires some multizone control.';
		break;
	case 15:
		//USB Storage
		p.innerHTML = 'This is a list of directories where music files are sourced from. ' + 'The drive prefix or mount location is to be omitted. An example path is "dir\\subdir". ' + 'The alias is an optional human readable name for the directory. ' + 'The Disk UUID is optional and is used to identify a specific device for which the directory listing applies to. ' + 'If a device has no matching directory listings, then the root directory of the device will be presented instead.';
		break;
	default:
		return;
	}
	li.appendChild(p);
}

function updateChangesUI() {
	if (!unsaved_changes_ignored && unsaved_changes) {
		showNotificationBanner(2, 'Unsaved changes', ' to media services', 'To save changes press the \'Save Changes\' button');
	}
}

function load_media_sources(with_wizard) {
	// Editable media services list
	var editableList = Sortable.create(document.getElementById('services_list'), {
		animation: 150,
		filter: '.svc_remove, .svc_settings',
		onFilter: function(evt) {
			var target = evt.target || evt.srcElement;
			if (target.className == 'svc_remove') {
				evt.item.parentNode.removeChild(evt.item);
				update_service_list();
				used_services[evt.item.value] = null;

				switch (evt.item.value) {
				case 0:
					pandora_clear_settings();
					break;
				case 2:
					deezer_clear_settings();
					break;
				case 3:
					tidal_clear_settings();
					break;
				case 5:
					smb_clear_settings();
					break;
				case 6:
					spotify_connect_clear_settings();
					break;
				case 7:
					airplay_clear_settings();
					break;
				case 10:
					favourite_clear_settings();
					break;
				case 13:
					bluetooth_clear_settings();
					break;
				case 14:
					tidal_connect_clear_settings();
					break;
				case 15:
					usbstorage_clear_settings();
					break;
				default:
					//just show a simple enable/disable service
					break;
				}
				unsaved_changes = true;
				updateChangesUI();
			} else if (target.className == 'svc_settings') {
				var service_settings = document.getElementById('service_settings');
				service_settings.style.display = "block";
				update_sidebar_list(target.parentElement.value);

				switch (target.parentElement.value) {
				case 0:
					service_settings.innerHTML = pandora_settings_html();
					pandora_populate_options();
					break;
				case 2:
					service_settings.innerHTML = deezer_settings_html();
					deezer_populate_options();
					break;
				case 3:
					service_settings.innerHTML = tidal_settings_html();
					tidal_populate_options();
					break;
				case 5:
					service_settings.innerHTML = smb_settings_html();
					smb_populate_options();
					break;
				case 6:
					service_settings.innerHTML = spotify_connect_settings_html();
					spotify_connect_populate_options();
					break;
				case 7:
					service_settings.innerHTML = airplay_settings_html();
					airplay_populate_options();
					break;
				case 10:
					service_settings.innerHTML = favourite_settings_html();
					favourite_populate_options();
					break;
				case 13:
					service_settings.innerHTML = bluetooth_settings_html();
					bluetooth_populate_options();
					break;
				case 14:
					service_settings.innerHTML = tidal_connect_settings_html();
					tidal_connect_populate_options();
					break;
				case 15:
					service_settings.innerHTML = usbstorage_settings_html();
					usbstorage_populate_options();
					break;
				default:
					service_settings.innerHTML = "";
					break;
				}
				updateChangesUI();
			}
		},

		setData: function(dataTransfer, dragEl) {
			dataTransfer.setData('Text', dragEl.textContent);
		},

		// dragging started
		onStart: function(evt) {
			evt.oldIndex;
			// element index within parent
		},

		// dragging ended
		onEnd: function(evt) {
			evt.oldIndex;
			// element's old index within parent
			evt.newIndex;
			// element's new index within parent
		},

		// Element is dropped into the list from another list
		onAdd: function(evt) {
			var itemEl = evt.item;
			// dragged HTMLElement
			evt.from;
			// previous list
			// + indexes from onEnd
		},

		// Changed sorting within list
		onUpdate: function(evt) {
			var itemEl = evt.item;
			// dragged HTMLElement
			// + indexes from onEnd
		},

		// Element is removed from the list into another list
		onRemove: function(evt) {},

		// Called when items are rearranged
		onSort: function(evt) {
			update_service_list(evt);
			unsaved_changes = true;
			updateChangesUI();
		},

		// Event when you move an item in the list or between lists
		onMove: function(evt) {
			// Example: http://jsbin.com/tuyafe/1/edit?js,output
			evt.dragged;
			// dragged HTMLElement
			evt.draggedRect;
			// TextRectangle {left, top, right и bottom}
			evt.related;
			// HTMLElement on which have guided
			evt.relatedRect;
			// TextRectangle
			// return false; — for cancel
		}
	});

	document.getElementById('add_service_btn').onclick = function() {
		//Show whatever remaining services are available to be added

		var ply = new Ply({
			el: '<b>Available services:<\/b>' + '<ul id="available_services_list">' + '<\/ul>',
			// HTML-content

			effect: "fade",
			// or ["open-effect:duration", "close-effect:duration"]

			layer: {},
			// default css

			overlay: {
				// default css
				opacity: 0.6,
				backgroundColor: "#000"
			},

			flags: {
				// defaults
				closeBtn: true,
				// presents close button "✖"
				bodyScroll: false,
				// disable scrollbar at body
				closeByEsc: true,
				// close by press on `Esc` key
				closeByOverlay: true,
				// close by click on the overlay
				hideLayerInStack: true,
				// hide the layer if it is not the first in the stack
				visibleOverlayInStack: false // visibility overlay, if the layer is not the first in the stack
			},

			// Callback
			oninit: function(ply) {},
			onopen: function(ply) {
				var ul = ply.el.children[1];
				var el;
				for (var i = 0; i < available_service_names.length; i++) {
					if (available_service_names[i] !== null && !hidden_services[i]) {
						if (!used_services[i]) {
							el = document.createElement('li');
							if ((ul.children.length & 1) === 0)
								el.className = 'oddRow';

							el.value = i;
							el.innerHTML = '<span onclick="addServiceSelect(event);">' + available_service_names[i] + '<\/span>';
							ul.appendChild(el);
						}
					}
				}
			},
			onclose: function(ply) {},
			ondestroy: function(ply) {},
			onaction: function(ui) {},
		});

		ply.open().always(function() {});
	};

	if (!with_wizard) {
		setTimeout(begin_comms, 50);
	}
}

function addServiceSelect(e) {
	e = e || window.event;
	var target = e.target || e.srcElement;
	if (target.nodeType == 3)
		target = targ.parentNode;

	var type = target.parentElement.value;
	var el = document.createElement('li');
	el.value = type;

	var svc_settings = "";
	if (services_with_settings[type])
		svc_settings = '<span class="svc_settings">⚒<\/span>';

	el.innerHTML = '<span>' + target.innerHTML + '<\/span>' + svc_settings + '<b class="svc_remove">✗<\/b>';
	document.getElementById('services_list').appendChild(el);

	target.remove();
	used_services[type] = true;
	update_service_list();
	unsaved_changes = true;
	updateChangesUI();
}

function pageshow() {}

function pagehide() {}

function voice_services_enabled_on_click() {
	var voice_services_enabled_checked = $('input#voice_services_enabled').prop('checked') != false;
	// var voice_state_reports_disabled = $('input#voice_state_reports_disabled').prop('checked') != false;
	var opts = 0;
	if (voice_services_enabled_checked)
		opts |= 0x01;
	// if (voice_state_reports_disabled)
		// opts |= 0x02;

	var command = "43FF" + to_hex_16(unitID) + "1304" + to_hex(opts) + "\r\n";
	socket.send(command);
}

function BITFIELD_SET(bitfield, idx) {
	if (bitfield[(idx / 8) >> 0] !== undefined)
		bitfield[(idx / 8) >> 0] |= 1 << (idx % 8);
}

function BITFIELD_CLR(bitfield, idx) {
	if (bitfield[(idx / 8) >> 0] !== undefined)
		bitfield[(idx / 8) >> 0] &= ~(1 << (idx % 8));
}

function BITFIELD_ISSET(bitfield, idx) {
	return bitfield && bitfield[(idx / 8) >> 0] !== undefined && (bitfield[(idx / 8) >> 0] & (1 << (idx % 8)));
}

function BITFIELD_ISEQUAL(bitfield1, bitfield2) {
	if (bitfield1 === bitfield2) {
		return true;
	}

	if (bitfield1.byteLength !== bitfield2.byteLength) {
		return false;
	}

	for (var i = bitfield1.byteLength - 1; i >= 0; --i) {
		if (bitfield1[i] !== bitfield2[i]) {
			return false;
		}
	}

	return true;
}

function buildOutputMapPopUp(name, outputMap, assignFunc, includeLocal) {

	var radioButtons = typeof outputMap === 'number';
	var output = outputMap;
	
	var html = "<div id='popUpContainer'><div id='popUpBackground'>&nbsp;<br><\/div>" + 
		"<div id='popUp'><fieldset><h1 class='title'>" + $('<div\/>').text(name).html();
	if (includeLocal)
		html += " output selection<\/h1><h3>Outputs<\/h3>";
	else
		html += " zone selection<\/h1><h3>Zones<\/h3>";
	html += "<div class='zoneGroupZoneSelectionList'>";
	if (!radioButtons)
		html += "<input id='select-all' type='checkbox'\/><label for='select-all'>Select all/none<\/label><br>";
	html += "<table id='zoneSelectionOptions' width='100%' table-layout='fixed'><tr>";
	
	if (includeLocal) {
		var dev_type = sessionStorage.getItem("device_type");
		if (dev_type) dev_type = parseInt(dev_type);
		if (dev_type !== undefined) {
			var count = get_capabilities(dev_type).num_zones;
			if (count) {
				html += "<\/tr><tr><td><label><b>Sources:</b><\/label><\/td><\/tr><tr>";
				for (var i = 0; i < count; i++) {
					//
					if (i % 3 === 0)
						html += "<\/tr><tr>";
					if (radioButtons)
						html += "<td><input name='radioOutputs' id='optSource_" + i + "' type='radio' value='" + (i | 0x80) + "' " + (output === (i | 0x80) ? 
								"checked\/>" : "\/>") + "<label for='optSource_" + i + "'>Source " + (i+1) + "<\/label><\/td>";
					else
						html += "<td><input id='optSource_" + i + "' type='checkbox' " + (BITFIELD_ISSET(outputMap, i | 0x80) ? 
								"checked\/>" : "\/>") + "<label for='optSource_" + i + "'>Source " + (i+1) + "<\/label><\/td>";
				}
				html += "<\/tr><tr><td><label><b>Zones:</b><\/label><\/td><\/tr><tr>";
			}
		}
	}
	
	for (var zne = 1; zne <= 96; zne++) {
		var zInd = zne == 96 ? 0 : zne;
		if (zInd % 3 === 1)
			html += "<\/tr><tr>";
		if (radioButtons)
			html += "<td><input name='radioOutputs' id='optZone_" + zInd + "' type='radio' value='" + zInd + "' " + (output === zInd ? 
					"checked\/>" : "\/>") + "<label for='optZone_" + zInd + "'>Zone " + zne + "<\/label><\/td>";
		else
			html += "<td><input id='optZone_" + zInd + "' type='checkbox' " + (BITFIELD_ISSET(outputMap, zInd) ? 
					"checked\/>" : "\/>") + "<label for='optZone_" + zInd + "'>Zone " + zne + "<\/label><\/td>";
	}
	html += "<\/tr><\/table><\/div><button value='OK' id='optZoneEditSave'>OK<\/button>" + "<button value='Cancel' id='optZoneEditCancel'>Cancel<\/button>" + "<\/fieldset><\/div><\/div>";
	//Add the popup to the body directly instead of to the page element which is a child
	//of the div#wrapper ekement which has a transform applied which breaks fixed positioning.
	//$('div#page')
	$("body").append(html);

	if (!radioButtons) {
		$('input#select-all').change(function() {
			$('#zoneSelectionOptions input[type="checkbox"]').prop('checked', this.checked);
		});
		$('#zoneSelectionOptions input[type="checkbox"]').change(function() {
			$('input#select-all').prop('checked', $('#zoneSelectionOptions input[type="checkbox"]:checked').length == $('#zoneSelectionOptions input[type="checkbox"]').length);
		});
		$('input#select-all').prop('checked', $('#zoneSelectionOptions input[type="checkbox"]').not(':checked').length === 0);
	}
	$('#optZoneEditSave').on('click', function() {
		if (outputMap === undefined || outputMap === null) // extra space in case local sources are included ( | 0x80 )
			outputMap = Uint8Array.from([0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0]);
		output = null;
		$("[id^='optZone_']").each(function() {
			if (this.checked) {
				if (!radioButtons) {
					BITFIELD_SET(outputMap, $(this).prop("id").split("_")[1]);
				} else {
					output = $(this).prop("id").split("_")[1];
				}
			} else if (!radioButtons) {
				BITFIELD_CLR(outputMap, $(this).prop("id").split("_")[1]);
			}
		});
		$("[id^='optSource_']").each(function() {
			if (this.checked) {
				if (!radioButtons) {
					BITFIELD_SET(outputMap, $(this).prop("id").split("_")[1] | 0x80);
				} else {
					output = $(this).prop("id").split("_")[1] | 0x80;
				}
			} else if (!radioButtons) {
				BITFIELD_CLR(outputMap, $(this).prop("id").split("_")[1] | 0x80);
			}
		});

		$('div#popUp').fadeOut('fast', function() {
			$('div#popUpBackground').fadeOut('fast');
			$('div#popUpContainer').remove();
		});

		if (!radioButtons) {
			// Write the new zone map
			assignFunc(outputMap);
		} else if (output !== null) {
			assignFunc(output);
		}
	});

	$('#optZoneEditCancel').on('click', function() {
		$('div#popUp').fadeOut('fast', function() {
			$('div#popUpBackground').fadeOut('fast');
			$('div#popUpContainer').remove();
		});
	});

	$('div#popUpBackground').fadeIn('fast', function() {
		$('div#popUp').fadeIn('fast');
	});
}

function Structure(name, zones) {
	this.name = name;
	this.zones = zones;
	this.new = false;
}

function addNewStructure() {
	var outputMap = Uint8Array.from([0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0]);
	buildOutputMapPopUp("New Structure", outputMap, function(outputMap) {
		var structure = new Structure("<new structure>",outputMap);
		structure.new = true;
		var index = Structures.length;
		Structures[index] = structure;
		generateStructure(index);
		editStructureName(index);
	});
}

function editStructureName(structureIndex) {
	$('input#structure' + structureIndex + 'NameEdit').keyup(function(event) {
		switch (event.keyCode) {
		case 13:
			saveStructureName(structureIndex);
			break;
		case 27:
			cancelEditStructureName(structureIndex);
			break;
		}
	});

	$('span#structure' + structureIndex).hide(0, function() {
		$('input#structure' + structureIndex + 'NameEdit').val($(this).text().replace(/\u00A0/g, ' '));
		$('span#structure' + structureIndex + 'NameEditSpan').show(0, function() {
			$('input#structure' + structureIndex + 'NameEdit').focus();
			$('input#structure' + structureIndex + 'NameEdit').select();
		});
	});
}

function cancelEditStructureName(structureIndex) {
	if (Structures[structureIndex].new) {
		// Send the command to delete the structure. This is done by setting no zones
		Structures[structureIndex].zones = null;
		writeStructureZones(structureIndex);
	} else {
		$('span#structure' + structureIndex + 'NameEditSpan').hide(0, function() {
			$('span#structure' + structureIndex).show(0);
		});
	}
}

function friendlyZoneList(bitfield) {
	var result = "";
	var prev_zone = null;
	var last_zone_named;
	for (var zone = 0; zone < 96; zone++) {
		if (BITFIELD_ISSET(bitfield, zone)) {
			if (prev_zone != null && prev_zone == zone - 1) {
				// Sequence of 2 or more zones
				if (zone == 96 || !BITFIELD_ISSET(bitfield, zone + 1)) {
					// Next zone not in sequence: show end of sequence. If only two zones in sequence then
					// separate both with a comma, e.g. display '1,2' instead of '1..2'
					result += (last_zone_named == prev_zone ? "," : "..") + zone;
				}
			} else {
				result += (prev_zone != null ? "," : "") + zone;
				last_zone_named = zone;
			}
			prev_zone = zone;
		}
	}
	return result;
}

function generateStructure(structureIndex) {
	var structure = Structures[structureIndex];
	if ($('tr#structure' + structureIndex).length > 0) {} else {
		var rowClass = (structureIndex % 2 === 0) ? "" : "oddRow";
		var html = "<tr id='structure" + structureIndex + "' class='" + rowClass + "'>";
		html += "<td><span id='structure" + structureIndex + "Zones'>" + friendlyZoneList(structure.zones) +
			"<\/span><\/td>" + "<td class='field' style='position:relative'><span id='structure" + structureIndex + 
			"' class='whenEmptyKeepLineHeight' style='position:absolute;top:50%;left:0;min-width::max(11em,calc(100% - 7em));transform:translateY(-50%);'" +
			"onclick='editStructureName(" + structureIndex + ");'>" + $('<div\/>').text(structure.name.replace(/ /g, '\u00A0')).html() + 
			"<\/span>" + "<span style='display:none' id='structure" + structureIndex + "NameEditSpan'>" +
			"<input id='structure" + structureIndex + "NameEdit' type='text' style='width:max(11em,calc(100% - 8.5em))' maxlength='64'\/>\n" + 
			"<input type='button' value='OK' id='structure" + structureIndex + "NameEditSave' onclick='saveStructureName(" + structureIndex + ");'\/>\n" +
			"<input type='button' value='Cancel' id='structure" + structureIndex + "NameEditCancel' onclick='cancelEditStructureName(" + structureIndex + ");'\/>\n" +
			"<\/span><\/td><td style='text-align:right'>" + 
			"<a href='javascript:;' title='Edit'><img class='zonegrpicon' id='structure" + structureIndex + "Edit' src='/images/icon_edit.png'\/><\/a>" + 
			"<a href='javascript:;' title='Delete'><img class='zonegrpicon' id='structure" + structureIndex + "Delete' src='/images/icon_delete.png'\/><\/a>" + 
			"<\/td><\/tr>";
		$('#voice_services_table > tbody:last').append(html);

		$('#structure' + structureIndex + 'Delete').on('click', function() {
			var structureIndex = $(this).prop("id").replace(/structure/g, '').replace(/Delete/g, '');
			// Send the command to delete the structure. This is done by setting no zones
			Structures[structureIndex].zones = null;
			writeStructureZones(structureIndex);
		});

		$('#structure' + structureIndex + 'Edit').on('click', function() {
			var structureIndex = $(this).prop("id").replace(/structure/g, '').replace(/Edit/g, '');
			buildOutputMapPopUp(Structures[structureIndex].name, Structures[structureIndex].zones, function(outputMap) {
				$('#structure' + structureIndex + 'Zones').text(friendlyZoneList(Structures[structureIndex].zones));
				writeStructureZones(structureIndex);
			});
		});

		$('div#startBump').append("&nbsp;<br>");
		$('#structuresHeader').show();
	}
}

function saveStructureName(structureIndex) {
	var structure = Structures[structureIndex];
	structure.name = $('input#structure' + structureIndex + 'NameEdit').val();
	$('span#structure' + structureIndex).text(structure.name.replace(/ /g, '\u00A0'));
	if (structure.name.length === 0) {//A no-name structure is acceptable. If no structure is desired, but they
	//want to limit zone exposure is voice control services.
	}

	if (structure.new) {
		structure.new = false;
		writeStructureZones(structureIndex);
	}

	var command = "43FF" + to_hex_16(unitID) + "1104" + to_hex(structureIndex) + str2hex(encode_utf8(structure.name.replace(/\s/g, ' '))) + "\r\n";
	socket.send(command);

	$('span#structure' + structureIndex + 'NameEditSpan').hide(0, function() {
		$('span#structure' + structureIndex).show(0);
	});
}

function writeStructureZones(structureIndex) {
	var structure = Structures[structureIndex];
	var command = "43FF" + to_hex_16(unitID) + "1204" + to_hex(structureIndex);
	var remove = true;
	for (var zone = 0; zone < 96; zone++) {
		if (BITFIELD_ISSET(structure.zones, zone)) {
			command += to_hex(zone);
			remove = false;
		}
	}
	command += "\r\n";
	socket.send(command);

	if (remove) {
		// Remove the group from the internal data structures and the user controls.
		if (structureIndex >= 0) {
			Structures.splice(structureIndex, 1);
			$("tbody tr[id^='structure']").remove();
			$('#structuresHeader').hide();
			for (var n = 0; n < Structures.length; n++)
				generateStructure(n);
		}
	}
}
