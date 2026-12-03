///
//Common
///

var unsaved_changes = false;

var available_service_names = [ 
	"Pandora", 
	"TuneIn Radio", 
	"Deezer (experimental)",
	"TIDAL (defunct)",
	null, // upnp_controller_service_type = 4
	"Windows Network Shares (SMB/CIFS)",
	"Spotify Connect", 
	"AirPlay", 
	"Chromecast (experimental)",
	"UPnP / DLNA Server", 
	"Favourites",
	null, // custom_url_service_type = 11
	null, // iheart_radio_service_type = 12
	"Bluetooth", // bluetooth_service_type = 13
	"TIDAL Connect", // tidal_connect_service_type = 14
	"USB Storage", // usbstorage_service_type = 15
];

var services_with_settings = [ 
	true,	//Pandora
	false,	//TuneIn
	true,	//Deezer
	true,	//TIDAL
	null,	//upnp_controller_service_type
	true, 	//SMB
	true,	//Spotify
	true,	//AirPlay
	false,	//Google AudioCast
	false,	//UPnP/DLNA server
	true,	//Favourites
	false,	//CustomUrl
	false,	//iHeartRadio
	true,	//Bluetooth
	true,	//TIDAL Connect
	true,	//USB Storage
];

var hidden_services = [ 
	false,	//Pandora
	false,	//TuneIn
	false,	//Deezer
	true,	//TIDAL (now defunct)
	false,	//upnp_controller_service_type
	false, 	//SMB
	false,	//Spotify
	false,	//AirPlay
	true,	//Google AudioCast
	false,	//UPnP/DLNA server
	false,	//Favourites
	false,	//CustomUrl
	true,	//iHeartRadio
	true,	//Bluetooth
	false,	//TIDAL Connect
	true,	//USB Storage
];

var used_services = [];

function service_settings_close() {
	var service_settings = document.getElementById("service_settings");
	service_settings.style.display = "none";
	service_settings.innerHTML = "";
	service_settings = document.getElementById("media_service_sidebar_info");
	service_settings.innerHTML = "";
}

function service_add_new_option_to_list(name, list, before_option) {
	var option = document.createElement("option");
	option.text = name;
	list.add(option, before_option);
	//list.appendChild(option);
	return option;
}

///
//Pandora
///

var pandora_accounts = [];
var pandora_current_index = -1;

function pandora_account(username, encrypted, password, alias, premium) {
	this.username = username.replace(/\0/g, '');
	this.encrypted = encrypted;
	this.password = password;
	this.alias = alias.replace(/\0/g, '');
	this.premium = premium;
}

function pandora_user_list_select() {
	pandora_current_index = document.getElementById("pandora_user_list").selectedIndex;
	if (pandora_current_index >= 0) {
		document.getElementById("pandora_premium").checked = pandora_accounts[pandora_current_index].premium;
		document.getElementById("pandora_alias").value = pandora_accounts[pandora_current_index].alias;
		document.getElementById("pandora_username").value = pandora_accounts[pandora_current_index].username;

		if (pandora_accounts[pandora_current_index].password.length === 0) {
			document.getElementById("pandora_password").value = "";	
		} else {
			//dummy filler password for obscurity and to cover for any extra long 64 byte
			//encrypted passwords which aren't friendly to show.
			document.getElementById("pandora_password").value = "********";
		}
	}
	else {
		document.getElementById("pandora_premium").checked = false;
		document.getElementById("pandora_alias").value = "";
		document.getElementById("pandora_username").value = "";
		document.getElementById("pandora_password").value = "";
	}
}

function pandora_settings_edit(field) {
	var user_list = document.getElementById("pandora_user_list");
	if (pandora_current_index >= 0) {
		unsaved_changes = true;
		updateChangesUI();
		switch (field) {
			case 0:
				pandora_accounts[pandora_current_index].premium = document.getElementById("pandora_premium").checked;
				break;
			case 1:
				pandora_accounts[pandora_current_index].username = document.getElementById("pandora_username").value;
				if (pandora_accounts[pandora_current_index].alias === "")
					user_list.options[pandora_current_index].text = pandora_accounts[pandora_current_index].username;
				break;
			case 2:
				pandora_accounts[pandora_current_index].encrypted = false;
				pandora_accounts[pandora_current_index].password = document.getElementById("pandora_password").value;
				break;
			case 3:
				pandora_accounts[pandora_current_index].alias = document.getElementById("pandora_alias").value;
				if (pandora_accounts[pandora_current_index].alias !== "")
					user_list.options[pandora_current_index].text = pandora_accounts[pandora_current_index].alias;
				else
					user_list.options[pandora_current_index].text = pandora_accounts[pandora_current_index].username;
				break;
		}
	}
}

function pandora_clear_settings() {
	var user_list = document.getElementById("pandora_user_list");
	while (user_list && user_list.options.length > 0)
		user_list.remove(0);
	pandora_accounts = [];
	pandora_current_index = -1;
}

function pandora_add_user() {
	var user_list = document.getElementById("pandora_user_list");
	var index = user_list.length;
	pandora_accounts[index] = new pandora_account("username@example.com", false, "", "A user account", false);
	var option = service_add_new_option_to_list(pandora_accounts[index].alias, user_list);
	option.selected = true;
	pandora_user_list_select();
}

function pandora_remove_user() {
	var user_list = document.getElementById("pandora_user_list");
	var index = user_list.selectedIndex;
	if (index >= 0) {
		user_list.options.remove(index);
		pandora_accounts.splice(index, 1);
		if (index < user_list.length)
			user_list.options[index].selected = true;
		else if (user_list.length != 0)
			user_list.options[user_list.length-1].selected = true;
		pandora_user_list_select();
	}
}

function pandora_populate_options() {
	var list = document.getElementById("pandora_user_list");
	for (var index = 0; index < pandora_accounts.length; index++) {
		var name = pandora_accounts[index].alias;
		if (name === "")
			name = pandora_accounts[index].username;
		service_add_new_option_to_list(name, list);
	}
	if (list.options.length > 0) {
		list.options[0].selected = true;
		pandora_user_list_select();
	}
}

function pandora_export_data(array, i) {
	var n, n2;
	array[i++] = pandora_accounts.length;
	for (n = 0; n < pandora_accounts.length; n++) {
		i = insert_utf8_into_array(pandora_accounts[n].username, array, i, 65);
		array[i++] = pandora_accounts[n].encrypted;
		i = insert_utf8_into_array(pandora_accounts[n].password, array, i, 65);
		i = insert_utf8_into_array(pandora_accounts[n].alias, array, i, 65);
		array[i++] = pandora_accounts[n].premium;	
	}
	return i;
}

function pandora_settings_html() {
	return '<a class="svc_close" href="javascript:;" onclick="service_settings_close()">✓<\/a>' +
	'<h1 class="title">Pandora Settings<\/h1>' +
	'<div class="entry">' +
		'<fieldset>' +
			'<legend>Accounts<\/legend>' +
			'<select id="pandora_user_list" size="4" style="width:100%" onchange="pandora_user_list_select()"><\/select> ' +
			'<p style="margin-top:8px; margin-bottom:0px">' +
				'<input type="button" value="Add" onclick="pandora_add_user()" \/>' +
				'<input type="button" value="Remove" onclick="pandora_remove_user()" \/>' +
			'<\/p>' +
		'<\/fieldset>' +
		'<fieldset>' +
			'<table width="100%">' +
				'<tr class="oddRow">' +
					'<td class="label">' +
						'<label>Alias<\/label>' +
					'<\/td>' +
					'<td class="field">' +
						'<input type="text" id="pandora_alias" style="width:50%" onchange="pandora_settings_edit(3)" \/>' +
					'<\/td>' +
				'<\/tr>' +
				'<tr>' +
					'<td class="label">' +
						'<label>Username<\/label>' +
					'<\/td>' +
					'<td class="field">' +
						'<input type="text" id="pandora_username" style="width:50%" onchange="pandora_settings_edit(1)" \/>' +
					'<\/td>' +
				'<\/tr>' +
				'<tr class="oddRow">' +
					'<td class="label">' +
						'<label>Password<\/label>' +
					'<\/td>' +
					'<td class="field">' +
						'<input type="password" id="pandora_password" autocomplete="new-password" style="width:50%" onchange="pandora_settings_edit(2)" \/>' +
					'<\/td>' +
				'<\/tr>' +
				'<tr>' +
					'<td class="label" style="width:20">' +
						'<label>Premium Account<\/label>' +
					'<\/td>' +
					'<td class="field" style="width:80%">' +
						'<input type="checkbox" id="pandora_premium" onchange="pandora_settings_edit(0)" \/>' +
					'<\/td>' +
				'<\/tr>' +
			'<\/table>' +
		'<\/fieldset>' +
	'<\/div>';
}

///
//SMB Windows Network Shares
///

var smb_servers = [];
var smb_current_index = -1;
var smb_gain_adjustment = -6;

function smb_server(path, username, encrypted, password, alias) {
	this.path = path.replace(/\0/g, '');
	this.username = username.replace(/\0/g, '');
	this.encrypted = encrypted;
	this.password = password;
	this.alias = alias.replace(/\0/g, '');
}

function smb_server_list_select() {
	smb_current_index = document.getElementById("smb_server_list").selectedIndex;
	if (smb_current_index >= 0) {
		document.getElementById("smb_path").value = smb_servers[smb_current_index].path;
		document.getElementById("smb_username").value = smb_servers[smb_current_index].username;
		if (smb_servers[smb_current_index].password.length === 0) {
			document.getElementById("smb_password").value = "";	
		} else {
			//dummy filler password for obscurity and to cover for any extra long 64 byte
			//encrypted passwords which aren't friendly to show.
			document.getElementById("smb_password").value = "********";
		}
		document.getElementById("smb_alias").value = smb_servers[smb_current_index].alias;
	}
	else {
		document.getElementById("smb_path").value = "";
		document.getElementById("smb_username").value = "";
		document.getElementById("smb_password").value = "";
		document.getElementById("smb_alias").value = "";
	}
}

function smb_settings_edit(field) {
	var server_list = document.getElementById("smb_server_list");
	switch (field) {
		case 0:
			if (smb_gain_adjustment > -16) {
				unsaved_changes = true;
				updateChangesUI();
				$('span#smb_gain_adjustment').text((--smb_gain_adjustment) + "dB");
			}
			break;
		case 1:
			if (smb_gain_adjustment < 15) {
				unsaved_changes = true;
				updateChangesUI();
				$('span#smb_gain_adjustment').text((++smb_gain_adjustment) + "dB");
			}
			break;
		case 2:
			if (smb_current_index >= 0) {
				unsaved_changes = true;
				updateChangesUI();
				smb_servers[smb_current_index].path = document.getElementById("smb_path").value;
				server_list.options[smb_current_index].text = smb_servers[smb_current_index].path;
			}
			break;
		case 3:
			if (smb_current_index >= 0) {
				unsaved_changes = true;
				updateChangesUI();
				smb_servers[smb_current_index].username = document.getElementById("smb_username").value;
			}
			break;
		case 4:
			if (smb_current_index >= 0) {
				unsaved_changes = true;
				updateChangesUI();
				smb_servers[smb_current_index].encrypted = false;
				smb_servers[smb_current_index].password = document.getElementById("smb_password").value;
			}
			break;
		case 5:
			if (smb_current_index >= 0) {
				unsaved_changes = true;
				updateChangesUI();
				smb_servers[smb_current_index].alias = document.getElementById("smb_alias").value;
			}
			break;
	}
}

function smb_clear_settings() {
	var server_list = document.getElementById("smb_server_list");
	while (server_list && server_list.options.length > 0)
		server_list.remove(0);
	smb_servers = [];
	smb_current_index = -1;
	smb_gain_adjustment = -6;
	$('span#smb_gain_adjustment').text(smb_gain_adjustment + "dB");
}

function smb_add_server() {
	var server_list = document.getElementById("smb_server_list");
	var index = server_list.length;
	smb_servers[index] = new smb_server("\\\\server\\share", "guest", false, "", "Share");
	var option = service_add_new_option_to_list(smb_servers[index].path, server_list);
	option.selected = true;
	smb_server_list_select();
}

function smb_remove_server() {
	var server_list = document.getElementById("smb_server_list");
	var index = server_list.selectedIndex;
	if (index >= 0) {
		server_list.options.remove(index);
		smb_servers.splice(index, 1);
		if (index < server_list.length)
			server_list.options[index].selected = true;
		else if (server_list.length != 0)
			server_list.options[server_list.length-1].selected = true;
		smb_server_list_select();
	}
}

function smb_populate_options() {
	var list = document.getElementById("smb_server_list");
	for (var index = 0; index < smb_servers.length; index++) {
		service_add_new_option_to_list(smb_servers[index].path, list);
	}
	if (list.options.length > 0) {
		list.options[0].selected = true;
		smb_server_list_select();
	}
}

function smb_export_data(array, i) {
	var n;
	array[i++] = smb_gain_adjustment;
	array[i++] = smb_servers.length;
	for (n = 0; n < smb_servers.length; n++) {
		i = insert_utf8_into_array(smb_servers[n].path, array, i, 264);
		i = insert_utf8_into_array(smb_servers[n].username, array, i, 65);
		array[i++] = smb_servers[n].encrypted;	
		i = insert_utf8_into_array(smb_servers[n].password, array, i, 65);
		i = insert_utf8_into_array(smb_servers[n].alias, array, i, 65);
	}
	return i;
}

function smb_settings_html() {
	return '<a class="svc_close" href="javascript:;" onclick="service_settings_close()">✓<\/a>' +
	'<h1 class="title">SMB Network Shares Settings<\/h1>' +
	'<div class="entry">' +
		'<table width="100%">' +
			'<tr class="oddRow">' +
				'<td class="label">' +
					'<label>Gain adjustment<\/label>' +
				'<\/td>' +
				'<td class="field" style="text-align:right">' +
					'<img class="sourceGainDown" src="/images/s_gain_down.png" onmousedown="smb_settings_edit(0)" \/>' +
						'<span id="smb_gain_adjustment">' + smb_gain_adjustment + 'dB<\/span> ' +
					'<img class="sourceGainUp" src="/images/s_gain_up.png" onmousedown="smb_settings_edit(1)" \/>' +
				'<\/td>' +
			'<\/tr>' +
		'<\/table>' +
		'<fieldset>' +
			'<legend>Servers<\/legend>' +
			'<select id="smb_server_list" size="4" style="width:100%" onchange="smb_server_list_select()"><\/select> ' +
			'<p style="margin-top:8px; margin-bottom:0px">' +
				'<input type="button" value="Add" onclick="smb_add_server()" \/>' +
				'<input type="button" value="Remove" onclick="smb_remove_server()" \/>' +
			'<\/p>' +
		'<\/fieldset>' +
		'<fieldset>' +
			'<table width="100%">' +
				'<tr class="oddRow">' +
					'<td class="label">' +
						'<label>Path<\/label>' +
					'<\/td>' +
					'<td class="field">' +
						'<input type="text" id="smb_path" style="width:50%" onchange="smb_settings_edit(2)" \/>' +
					'<\/td>' +
				'<\/tr>' +
				'<tr">' +
					'<td class="label">' +
						'<label>Username<\/label>' +
					'<\/td>' +
					'<td class="field">' +
						'<input type="text" id="smb_username" style="width:50%" onchange="smb_settings_edit(3)" \/>' +
					'<\/td>' +
				'<\/tr>' +
				'<tr class="oddRow">' +
					'<td class="label">' +
						'<label>Password<\/label>' +
					'<\/td>' +
					'<td class="field">' +
						'<input type="password" id="smb_password" autocomplete="new-password" style="width:50%" onchange="smb_settings_edit(4)" \/>' +
					'<\/td>' +
				'<\/tr>' +
				'<tr>' +
					'<td class="label">' +
						'<label>Alias<\/label>' +
					'<\/td>' +
					'<td class="field">' +
						'<input type="text" id="smb_alias" style="width:50%" onchange="smb_settings_edit(5)" \/>' +
					'<\/td>' +
				'<\/tr>' +
			'<\/table>' +
		'<\/fieldset>' +
	'<\/div>';
}

///
//TIDAL
///

var tidal_accounts = [];
var tidal_format_version = 1;
var tidal_current_index = -1;

function tidal_account_v1(username, encrypted, password, alias, quality) {
	this.username = username.replace(/\0/g, '');
	this.encrypted = encrypted;
	this.password = password;
	this.alias = alias.replace(/\0/g, '');
	this.quality = quality;
	this.refresh_token = "";
}

function tidal_account(refresh_token, alias, quality) {
	this.refresh_token = refresh_token.replace(/\0/g, '');
	this.alias = alias.replace(/\0/g, '');
	this.quality = quality;
}

function tidal_user_list_select() {
	tidal_current_index = document.getElementById("tidal_user_list").selectedIndex;
	var quals = document.getElementsByName("tidal_quality");
	if (tidal_current_index >= 0) {
		if (tidal_accounts[tidal_current_index].alias !== "")
			document.getElementById("tidal_alias").value = tidal_accounts[tidal_current_index].alias;
		else if (tidal_format_version <= 1)
			document.getElementById("tidal_alias").value = tidal_accounts[tidal_current_index].username;
		else
			document.getElementById("tidal_alias").value = "";
		if (tidal_format_version <= 1) {
			//Not checked or unchecked, but to indicate that it is something..
			document.getElementById("tidal_has_auth").indeterminate = tidal_accounts[tidal_current_index].password !== "";
		} else {
			document.getElementById("tidal_has_auth").indeterminate = false;
			document.getElementById("tidal_has_auth").checked = tidal_accounts[tidal_current_index].refresh_token !== "";
		}
		for (i = 0; i < quals.length; i++)
			quals[i].checked = parseInt(quals[i].value) == tidal_accounts[tidal_current_index].quality;
	}
	else {
		document.getElementById("tidal_alias").value = "";
		document.getElementById("tidal_has_auth").indeterminate = false;
		document.getElementById("tidal_has_auth").checked = false;
		for (i = 0; i < quals.length; i++)
			quals[i].checked = false;
	}
}

// function tidal_user_list_select_v1() {
// 	tidal_current_index = document.getElementById("tidal_user_list").selectedIndex;
// 	var quals = document.getElementsByName("tidal_quality");
// 	var i;
// 	if (tidal_current_index >= 0) {
// 		document.getElementById("tidal_alias").value = tidal_accounts[tidal_current_index].alias;
// 		document.getElementById("tidal_username").value = tidal_accounts[tidal_current_index].username;

// 		if (tidal_accounts[tidal_current_index].password.length === 0) {
// 			document.getElementById("tidal_password").value = "";	
// 		} else {
// 			//dummy filler password for obscurity and to cover for any extra long 64 byte
// 			//encrypted passwords which aren't friendly to show.
// 			document.getElementById("tidal_password").value = "********";
// 		}
		
// 		for (i = 0; i < quals.length; i++)
// 			quals[i].checked = parseInt(quals[i].value) == tidal_accounts[tidal_current_index].quality;
// 	}
// 	else {
// 		document.getElementById("tidal_alias").value = "";
// 		document.getElementById("tidal_username").value = "";
// 		document.getElementById("tidal_password").value = "";
// 		for (i = 0; i < quals.length; i++)
// 			quals[i].checked = false;
// 	}
// }

function tidal_settings_edit(field) {
	var user_list = document.getElementById("tidal_user_list");
	if (tidal_current_index >= 0) {
		unsaved_changes = true;
		updateChangesUI();
		switch (field) {
			case 0:
				var quals = document.getElementsByName("tidal_quality");
				for (var i = 0; i < quals.length; i++) {
					if (quals[i].checked)
						tidal_accounts[tidal_current_index].quality = parseInt(quals[i].value);
				}
				break;
			case 1:
				tidal_accounts[tidal_current_index].alias = document.getElementById("tidal_alias").value;
				user_list.options[tidal_current_index].text = tidal_accounts[tidal_current_index].alias;
				break;
		}
	}
}

// function tidal_settings_edit_v1(field) {
// 	var user_list = document.getElementById("tidal_user_list");
// 	if (tidal_current_index >= 0) {
// 		unsaved_changes = true;
// 		updateChangesUI();
// 		switch (field) {
// 			case 0:
// 				var quals = document.getElementsByName("tidal_quality");
// 				for (var i = 0; i < quals.length; i++) {
// 					if (quals[i].checked)
// 						tidal_accounts[tidal_current_index].quality = parseInt(quals[i].value);
// 				}
// 				break;
// 			case 1:
// 				tidal_accounts[tidal_current_index].username = document.getElementById("tidal_username").value;
// 				if (tidal_accounts[tidal_current_index].alias === "")
// 					user_list.options[tidal_current_index].text = tidal_accounts[tidal_current_index].username;
// 				break;
// 			case 2:
// 				tidal_accounts[tidal_current_index].encrypted = false;
// 				tidal_accounts[tidal_current_index].password = document.getElementById("tidal_password").value;
// 				break;
// 			case 3:
// 				tidal_accounts[tidal_current_index].alias = document.getElementById("tidal_alias").value;
// 				if (tidal_accounts[tidal_current_index].alias !== "")
// 					user_list.options[tidal_current_index].text = tidal_accounts[tidal_current_index].alias;
// 				else
// 					user_list.options[tidal_current_index].text = tidal_accounts[tidal_current_index].username;
// 				break;
// 		}
// 	}
// }

function tidal_clear_settings() {
	var user_list = document.getElementById("tidal_user_list");
	while (user_list && user_list.options.length > 0)
		user_list.remove(0);
	tidal_accounts = [];
	tidal_current_index = -1;
}

function tidal_add_user() {
	var user_list = document.getElementById("tidal_user_list");
	var index = user_list.length;
	if (tidal_format_version <= 1)
		tidal_format_version = 3;
	tidal_accounts[index] = new tidal_account("", "A user account", 0);
	var option = service_add_new_option_to_list(tidal_accounts[index].alias, user_list);
	option.selected = true;
	tidal_user_list_select();
}

// function tidal_add_user_v1() {
// 	var user_list = document.getElementById("tidal_user_list");
// 	var index = user_list.length;
// 	tidal_accounts[index] = new tidal_account_v1("username", false, "", "A user account", false);
// 	var option = document.createElement("option");
// 	option.text = tidal_accounts[index].alias;
// 	user_list.appendChild(option);
// 	option.selected = true;
// 	tidal_user_list_select();
// }

function tidal_remove_user() {
	var user_list = document.getElementById("tidal_user_list");
	var index = user_list.selectedIndex;
	if (index >= 0) {
		user_list.options.remove(index);
		tidal_accounts.splice(index, 1);
		if (index < user_list.length)
			user_list.options[index].selected = true;
		else if (user_list.length != 0)
			user_list.options[user_list.length-1].selected = true;
		tidal_user_list_select();
	}
}

function tidal_populate_options() {
	var list = document.getElementById("tidal_user_list");
	for (var index = 0; index < tidal_accounts.length; index++) {
		var name = tidal_accounts[index].alias;
		if (tidal_format_version <= 1 && name === "")
			name = tidal_accounts[index].username;
		service_add_new_option_to_list(name, list);
	}
	if (list.options.length > 0) {
		list.options[0].selected = true;
		tidal_user_list_select();
	}
}

function tidal_export_data(array, i) {
	var n, n2;
	array[i++] = tidal_format_version;
	switch (tidal_format_version) {
		case 1:
			array[i++] = tidal_accounts.length;
			for (n = 0; n < tidal_accounts.length; n++) {
				i = insert_utf8_into_array(tidal_accounts[n].username, array, i, 65);
				array[i++] = tidal_accounts[n].encrypted;
				i = insert_utf8_into_array(tidal_accounts[n].password, array, i, 65);
				i = insert_utf8_into_array(tidal_accounts[n].alias, array, i, 65);
				array[i++] = tidal_accounts[n].quality;	
			}
			break;		
		case 2: //small refresh token version 
		case 3:
			array[i++] = tidal_accounts.length;
			for (n = 0; n < tidal_accounts.length; n++) {
				i = insert_utf8_into_array(tidal_accounts[n].refresh_token, array, i, 8193);
				i = insert_utf8_into_array(tidal_accounts[n].alias, array, i, 65);
				array[i++] = tidal_accounts[n].quality;	
			}
			break;
		default:
			array[i++] = 0;
			break;
	}
	return i;
}

function tidal_authenticate() {
	var user_list = document.getElementById("tidal_user_list");
	var index = user_list.selectedIndex;
	if (index >= 0) {
		if (tidal_format_version <= 1)
			tidal_format_version = 3;
		//This will handle user TIDAL account authorisation. The server script will exchange the code for the access token.  Grab that token and stick it in the tidal_account.
		var authWindow;
		window.addEventListener('message', function(e) {
			if (e.origin != 'https://adpprojects.axiumcontrol.com') {
				// something from an unknown domain, let's ignore it
				return;
			}
			tidal_accounts[index].refresh_token = e.data;
			tidal_user_list_select();
			authWindow.close();
			window.removeEventListener('message',arguments.callee,false);
		}, false);
		
		authWindow = window.open('https://adpprojects.axiumcontrol.com/tidal.php?func=popup_window&logout_after=true', '_blank', 'toolbar=no,location=no,status=no, menubar=no,scrollbars=yes,resizable=yes,width=512,height=640');
		authWindow.focus();
	}
}

function tidal_settings_html() {
	return '<a class="svc_close" href="javascript:;" onclick="service_settings_close()">✓<\/a>' +
	'<h1 class="title">TIDAL Settings<\/h1>' +
	'<div class="entry">' +
		'<fieldset>' +
			'<legend>Accounts<\/legend>' +
			'<select id="tidal_user_list" size="4" style="width:100%" onchange="tidal_user_list_select()"><\/select> ' +
			'<p style="margin-top:8px; margin-bottom:0px">' +
				'<input type="button" value="Add" onclick="tidal_add_user()" \/>' +
				'<input type="button" value="Remove" onclick="tidal_remove_user()" \/>' +
			'<\/p>' +
		'<\/fieldset>' +
		'<fieldset>' +
			'<table width="100%">' +
				'<tr class="oddRow">' +
					'<td class="label">' +
						'<label>Display name<\/label>' +
					'<\/td>' +
					'<td class="field">' +
						'<input type="text" id="tidal_alias" style="width:50%" onchange="tidal_settings_edit(1)" \/>' +
					'<\/td>' +
				'<\/tr>' +
				'<tr>' +
					'<td class="label" style="width:20%">' +
						'<label>Streaming Quality<\/label>' +
					'<\/td>' +
					'<td class="field" style="width:80%">' +
						'<input type="radio" id="tidal_quality_high" name="tidal_quality" value="0" onchange="tidal_settings_edit(0)" \/>' +
						'<label for="tidal_quality_high">High<\/label>' +
						'<input type="radio" id="tidal_quality_low" name="tidal_quality" value="1" onchange="tidal_settings_edit(0)" \/>' +
						'<label for="tidal_quality_high">Low<\/label>' +
						'<input type="radio" id="tidal_quality_lossless" name="tidal_quality" value="2" onchange="tidal_settings_edit(0)" \/>' +
						'<label for="tidal_quality_lossless">Lossless<\/label>' +
						'<input type="radio" id="tidal_quality_hires" name="tidal_quality" value="3" onchange="tidal_settings_edit(0)" \/>' +
						'<label for="tidal_quality_hires">Hi-Res<\/label>' +
					'<\/td>' +
				'<\/tr>' +
				'<tr class="oddRow">' +
					'<td class="label" style="width:30%">' +
						'<label>Authorised<\/label>' +
						'<input type="checkbox" id="tidal_has_auth" disabled\/>' +
					'<\/td>' +
					'<td class="field" style="width:70%">' +
						'<input type="button" style="width:50%" value="Authenticate" onclick="tidal_authenticate()" \/>' +
					'<\/td>' +
				'<\/tr>' +
			'<\/table>' +
		'<\/fieldset>' +
	'<\/div>';
}

///
//Deezer
///

var deezer_accounts = [];
var deezer_current_index = -1;

function deezer_account(access_token, alias) {
	this.access_token = access_token.replace(/\0/g, '');
	this.alias = alias.replace(/\0/g, '');
}

function deezer_user_list_select() {
	deezer_current_index = document.getElementById("deezer_user_list").selectedIndex;
	if (deezer_current_index >= 0) {
		document.getElementById("deezer_alias").value = deezer_accounts[deezer_current_index].alias;
		document.getElementById("deezer_has_auth").checked = deezer_accounts[deezer_current_index].access_token !== "";
	}
	else {
		document.getElementById("deezer_alias").value = "";
		document.getElementById("deezer_has_auth").checked = false;
	}
}

function deezer_settings_edit(field) {
	var user_list = document.getElementById("deezer_user_list");
	if (deezer_current_index >= 0) {
		unsaved_changes = true;
		updateChangesUI();
		switch (field) {
			case 0:
				deezer_accounts[deezer_current_index].alias = document.getElementById("deezer_alias").value;
				user_list.options[deezer_current_index].text = deezer_accounts[deezer_current_index].alias;
				break;
		}
	}
}

function deezer_clear_settings() {
	var user_list = document.getElementById("deezer_user_list");
	while (user_list && user_list.options.length > 0)
		user_list.remove(0);
	deezer_accounts = [];
	deezer_current_index = -1;
}

function deezer_add_user() {
	var user_list = document.getElementById("deezer_user_list");
	var index = user_list.length;
	deezer_accounts[index] = new deezer_account("", "A user account");
	var option = service_add_new_option_to_list(deezer_accounts[index].alias, user_list);
	option.selected = true;
	deezer_user_list_select();
}

function deezer_remove_user() {
	var user_list = document.getElementById("deezer_user_list");
	var index = user_list.selectedIndex;
	if (index >= 0) {
		user_list.options.remove(index);
		deezer_accounts.splice(index, 1);
		if (index < user_list.length)
			user_list.options[index].selected = true;
		else if (user_list.length != 0)
			user_list.options[user_list.length-1].selected = true;
		deezer_user_list_select();
	}
}

function deezer_populate_options() {
	var list = document.getElementById("deezer_user_list");
	for (var index = 0; index < deezer_accounts.length; index++) {
		service_add_new_option_to_list(deezer_accounts[index].alias, list);
	}
	if (list.options.length > 0) {
		list.options[0].selected = true;
		deezer_user_list_select();
	}
}

function deezer_export_data(array, i) {
	var n;
	array[i++] = deezer_accounts.length;
	for (n = 0; n < deezer_accounts.length; n++) {
		i = insert_utf8_into_array(deezer_accounts[n].access_token, array, i, 8193);
		i = insert_utf8_into_array(deezer_accounts[n].alias, array, i, 65);
	}
	return i;
}
	
function deezer_authenticate() {
	var user_list = document.getElementById("deezer_user_list");
	var index = user_list.selectedIndex;
	if (index >= 0) {
		//This will handle user deezer account authorisation. The server script will exchange the code for the access token.  Grab that token and stick it in the deezer_account.
		var authWindow;
		window.addEventListener('message', function(e) {
			if (e.origin != 'https://adpprojects.axiumcontrol.com') {
				// something from an unknown domain, let's ignore it
				return;
			}
			deezer_accounts[index].access_token = e.data;
			deezer_user_list_select();
			authWindow.close();
			window.removeEventListener('message',arguments.callee,false);
		}, false);
		
		authWindow = window.open('https://adpprojects.axiumcontrol.com/deezer.php?func=popup_window&logout_after=true', '_blank', 'toolbar=no,location=no,status=no, menubar=no,scrollbars=yes,resizable=yes,width=512,height=640');
		authWindow.focus();
	}
}

function deezer_settings_html() {
	return '<a class="svc_close" href="javascript:;" onclick="service_settings_close()">✓<\/a>' +
	'<h1 class="title">Deezer Settings<\/h1>' +
	'<div class="entry">' +
		'<fieldset>' +
			'<legend>Accounts<\/legend>' +
			'<select id="deezer_user_list" size="4" style="width:100%" onchange="deezer_user_list_select()"><\/select> ' +
			'<p style="margin-top:8px; margin-bottom:0px">' +
				'<input type="button" value="Add" onclick="deezer_add_user()" \/>' +
				'<input type="button" value="Remove" onclick="deezer_remove_user()" \/>' +
			'<\/p>' +
		'<\/fieldset>' +
		'<fieldset>' +
			'<table width="100%">' +
				'<tr class="oddRow">' +
					'<td class="label">' +
						'<label>Display name<\/label>' +
					'<\/td>' +
					'<td class="field">' +
						'<input type="text" id="deezer_alias" style="width:50%" onchange="deezer_settings_edit(0)" \/>' +
					'<\/td>' +
				'<\/tr>' +
				'<tr>' +
					'<td class="label" style="width:30%">' +
						'<label>Authorised<\/label>' +
						'<input type="checkbox" id="deezer_has_auth" disabled\/>' +
					'<\/td>' +
					'<td class="field" style="width:70%">' +
						'<input type="button" style="width:50%" value="Authenticate" onclick="deezer_authenticate()" \/>' +
					'<\/td>' +
				'<\/tr>' +
			'<\/table>' +
		'<\/fieldset>' +
	'<\/div>';
}

///
//USB Storage
///

var usbstorage_dirs = [];
var usbstorage_current_index = -1;
var usbstorage_gain_adjustment = -6;

function usbstorage_dir(path, alias, disk_uuid) {
	this.path = path.replace(/\0/g, '');
	this.alias = alias.replace(/\0/g, '');
	this.disk_uuid = disk_uuid.replace(/\0/g, '');
}

function usbstorage_dir_list_select() {
	usbstorage_current_index = document.getElementById("usbstorage_dir_list").selectedIndex;
	if (usbstorage_current_index >= 0) {
		document.getElementById("usbstorage_path").value = usbstorage_dirs[usbstorage_current_index].path;
		document.getElementById("usbstorage_alias").value = usbstorage_dirs[usbstorage_current_index].alias;
		document.getElementById("usbstorage_disk_uuid").value = usbstorage_dirs[usbstorage_current_index].disk_uuid;
	}
	else {
		document.getElementById("usbstorage_path").value = "";
		document.getElementById("usbstorage_alias").value = "";
		document.getElementById("usbstorage_disk_uuid").value = "";
	}
}

function usbstorage_settings_edit(field) {
	var dir_list = document.getElementById("usbstorage_dir_list");
	switch (field) {
		case 0:
			if (usbstorage_gain_adjustment > -16) {
				unsaved_changes = true;
				updateChangesUI();
				$('span#usbstorage_gain_adjustment').text((--usbstorage_gain_adjustment) + "dB");
			}
			break;
		case 1:
			if (usbstorage_gain_adjustment < 15) {
				unsaved_changes = true;
				updateChangesUI();
				$('span#usbstorage_gain_adjustment').text((++usbstorage_gain_adjustment) + "dB");
			}
			break;
		case 2:
			if (usbstorage_current_index >= 0) {
				unsaved_changes = true;
				updateChangesUI();
				usbstorage_dirs[usbstorage_current_index].path = document.getElementById("usbstorage_path").value;
				dir_list.options[usbstorage_current_index].text = usbstorage_dirs[usbstorage_current_index].path;
			}
			break;
		case 3:
			if (usbstorage_current_index >= 0) {
				unsaved_changes = true;
				updateChangesUI();
				usbstorage_dirs[usbstorage_current_index].alias = document.getElementById("usbstorage_alias").value;
			}
			break;
		case 4:
			if (usbstorage_current_index >= 0) {
				unsaved_changes = true;
				updateChangesUI();
				usbstorage_dirs[usbstorage_current_index].disk_uuid = document.getElementById("usbstorage_disk_uuid").value;
			}
			break;
	}
}

function usbstorage_clear_settings() {
	var dir_list = document.getElementById("usbstorage_dir_list");
	while (dir_list && dir_list.options.length > 0)
		dir_list.remove(0);
	usbstorage_dirs = [];
	usbstorage_current_index = -1;
	usbstorage_gain_adjustment = -6;
	$('span#usbstorage_gain_adjustment').text(usbstorage_gain_adjustment + "dB");
}

function usbstorage_add_dir() {
	var dir_list = document.getElementById("usbstorage_dir_list");
	var index = dir_list.length;
	usbstorage_dirs[index] = new usbstorage_dir("example\\directory", "Music", "");
	var option = service_add_new_option_to_list(usbstorage_dirs[index].path, dir_list);
	option.selected = true;
	usbstorage_dir_list_select();
}

function usbstorage_remove_dir() {
	var dir_list = document.getElementById("usbstorage_dir_list");
	var index = dir_list.selectedIndex;
	if (index >= 0) {
		dir_list.options.remove(index);
		usbstorage_dirs.splice(index, 1);
		if (index < dir_list.length)
			dir_list.options[index].selected = true;
		else if (dir_list.length != 0)
			dir_list.options[dir_list.length-1].selected = true;
		usbstorage_dir_list_select();
	}
}

function usbstorage_populate_options() {
	var list = document.getElementById("usbstorage_dir_list");
	for (var index = 0; index < usbstorage_dirs.length; index++) {
		service_add_new_option_to_list(usbstorage_dirs[index].path, list);
	}
	if (list.options.length > 0) {
		list.options[0].selected = true;
		usbstorage_dir_list_select();
	}
}

function usbstorage_export_data(array, i) {
	var n;
	array[i++] = usbstorage_gain_adjustment;
	array[i++] = usbstorage_dirs.length;
	for (n = 0; n < usbstorage_dirs.length; n++) {
		i = insert_utf8_into_array(usbstorage_dirs[n].path, array, i, 261);
		i = insert_utf8_into_array(usbstorage_dirs[n].alias, array, i, 65);
		i = insert_utf8_into_array(usbstorage_dirs[n].disk_uuid, array, i, 37);
	}
	return i;
}

function usbstorage_settings_html() {
	return '<a class="svc_close" href="javascript:;" onclick="service_settings_close()">✓<\/a>' +
	'<h1 class="title">USB Storage Settings<\/h1>' +
	'<div class="entry">' +
		'<table width="100%">' +
			'<tr class="oddRow">' +
				'<td class="label">' +
					'<label>Gain adjustment<\/label>' +
				'<\/td>' +
				'<td class="field" style="text-align:right">' +
					'<img class="sourceGainDown" src="/images/s_gain_down.png" onmousedown="usbstorage_settings_edit(0)" \/>' +
						'<span id="usbstorage_gain_adjustment">' + usbstorage_gain_adjustment + 'dB<\/span> ' +
					'<img class="sourceGainUp" src="/images/s_gain_up.png" onmousedown="usbstorage_settings_edit(1)" \/>' +
				'<\/td>' +
			'<\/tr>' +
		'<\/table>' +
		'<fieldset>' +
			'<legend>Directory Links<\/legend>' +
			'<select id="usbstorage_dir_list" size="4" style="width:100%" onchange="usbstorage_dir_list_select()"><\/select> ' +
			'<p style="margin-top:8px; margin-bottom:0px">' +
				'<input type="button" value="Add" onclick="usbstorage_add_dir()" \/>' +
				'<input type="button" value="Remove" onclick="usbstorage_remove_dir()" \/>' +
			'<\/p>' +
		'<\/fieldset>' +
		'<fieldset>' +
			'<table width="100%">' +
				'<tr class="oddRow">' +
					'<td class="label">' +
						'<label>Path<\/label>' +
					'<\/td>' +
					'<td class="field">' +
						'<input type="text" id="usbstorage_path" style="width:75%" onchange="usbstorage_settings_edit(2)" \/>' +
					'<\/td>' +
				'<\/tr>' +
				'<tr>' +
					'<td class="label">' +
						'<label>Alias<\/label>' +
					'<\/td>' +
					'<td class="field">' +
						'<input type="text" id="usbstorage_alias" style="width:75%" onchange="usbstorage_settings_edit(3)" \/>' +
					'<\/td>' +
				'<\/tr>' +
				'<tr class="oddRow">' +
					'<td class="label">' +
						'<label>Disk UUID<\/label>' +
					'<\/td>' +
					'<td class="field">' +
						'<input type="text" id="usbstorage_disk_uuid" style="width:75%" onchange="usbstorage_settings_edit(4)" \/>' +
					'<\/td>' +
				'<\/tr>' +
			'<\/table>' +
		'<\/fieldset>' +
	'<\/div>';
}

///
//AirPlay
///

var airplay_groups = [];
var airplay_current_index = -1;
var airplay_separately_advertise_zones = true;

//any incoming v1 will be saved in v2 format.
//any incoming v3 will switch settings presentation accordingly.
//in the future when AirPlay2/HomeKit support is enabled, then this
//would be changed to 3 by default.
var airplay_format_version = 2;

function airplay_group(encrypted, password, pin, zones, sources) {
	this.encrypted = encrypted;
	this.password = password;
	this.pin = pin;

	//v1/v2 only
	this.zones = zones;
	this.sources = sources;

	//v3 only
	this.id = 0xFF;
	this.name = "";
	this.hk_data = null;
	this.hk_data_length = 0;
}

function airplay_group_hk(id, pin, name, encrypted, password, hk_data_length, hk_data) {
	this.encrypted = encrypted;
	this.password = password;
	this.pin = pin;

	//v1/v2 only
	this.zones = null;
	this.sources = null;

	//v3 only
	this.id = id; // | 0x80 if source
	this.name = name;
	this.hk_data = hk_data;
	this.hk_data_length = hk_data_length;
}

function airplay_server_list_select() {
	airplay_current_index = document.getElementById("airplay_server_list").selectedIndex;
	if (airplay_current_index >= 0) {
		//Common settings
		if (airplay_groups[airplay_current_index].password.length === 0) {
			document.getElementById("airplay_password").value = "";	
		} else {
			//dummy filler password for obscurity and to cover for any extra long 64 byte
			//encrypted passwords which aren't friendly to show.
			document.getElementById("airplay_password").value = "********";
		}
		document.getElementById("airplay_pin").checked = airplay_groups[airplay_current_index].pin;
		
		if (airplay_format_version >= 3) {
			if (airplay_groups[airplay_current_index].id & 0x80) {
				document.getElementById("airplay_id").value = 'Source ' + (airplay_groups[airplay_current_index].id+1 & ~0x80);
			} else {
				var z = airplay_groups[airplay_current_index].id;
				if (z == 0)
					z = 96;
				document.getElementById("airplay_id").value = 'Zone ' + z;
			}
			
			document.getElementById("airplay_name").value = airplay_groups[airplay_current_index].name;	
		}
	} else {
		document.getElementById("airplay_password").value = "";
		document.getElementById("airplay_pin").checked = false;
		if (airplay_format_version >= 3)
			document.getElementById("airplay_name").value = "";
	}
}

function airplay_settings_edit(field) {
	if (airplay_current_index >= 0 || field == 0) {
		unsaved_changes = true;
		updateChangesUI();
		switch (field) {
			case 0:
				airplay_separately_advertise_zones = $('input#airplay_separately_advertise_zones').prop('checked');
				break;
			case 1:
				airplay_groups[airplay_current_index].encrypted = false;
				airplay_groups[airplay_current_index].password = document.getElementById("airplay_password").value;
				break;
			case 2:
				airplay_groups[airplay_current_index].pin = document.getElementById("airplay_pin").checked;
				break;
			case 3:
				//V3 only
				airplay_groups[airplay_current_index].name = document.getElementById("airplay_name").value;
				break;
		}
	}
}

function airplay_clear_settings() {
	var server_list = document.getElementById("airplay_server_list");
	while (server_list && server_list.options.length > 0)
		server_list.remove(0);
	airplay_groups = [];
	airplay_current_index = -1;
	airplay_separately_advertise_zones = true;
	$('input#airplay_separately_advertise_zones').prop('checked', airplay_separately_advertise_zones);
	airplay_server_list_select();
}

function airplay_add_group() {
	var server_list = document.getElementById("airplay_server_list");
	var index = server_list.length;
	airplay_groups[index] = new airplay_group(false, "", false, new Array(12).fill(0), 0);
	var option;
	if (airplay_format_version <= 2)
		option = service_add_new_option_to_list("Group " + (index+1), server_list);
	else
		option = service_add_new_option_to_list("Service output " + (index+1), server_list);
	option.selected = true;
	airplay_server_list_select();
}

function airplay_remove_group() {
	var server_list = document.getElementById("airplay_server_list");
	var index = server_list.selectedIndex;
	if (index >= 0) {
		server_list.options.remove(index);
		airplay_groups.splice(index, 1);
		if (index < server_list.length)
			server_list.options[index].selected = true;
		else if (server_list.length != 0)
			server_list.options[server_list.length-1].selected = true;
		airplay_server_list_select();
	}
}

function airplay_populate_options() {
	var list = document.getElementById("airplay_server_list");
	for (var index = 0; index < airplay_groups.length; index++) {
		if (airplay_format_version <= 2)
			service_add_new_option_to_list("Group " + (index+1), list);
		else
			service_add_new_option_to_list("Service output " + (index+1), list);
	}
	if (list.options.length > 0) {
		list.options[0].selected = true;
		airplay_server_list_select();
	}
	$('input#airplay_separately_advertise_zones').prop('checked', airplay_separately_advertise_zones);
}

function airplay_export_data(array, i) {
	var n, n2;
	array[i++] = airplay_format_version;
	array[i++] = airplay_separately_advertise_zones ? 1 : 0;
	array[i++] = airplay_groups.length;
	if (airplay_format_version <= 2) {
		for (n = 0; n < airplay_groups.length; n++) {
			array[i++] = airplay_groups[n].encrypted;
			i = insert_utf8_into_array(airplay_groups[n].password, array, i, 65);
			array[i++] = airplay_groups[n].pin;
			for (n2 = 0; n2 < 12; n2++)
				array[i++] = airplay_groups[n].zones[n2];
			array[i++] = airplay_groups[n].sources;
		}
	} else {
		//V3
		for (n = 0; n < airplay_groups.length; n++) {
			array[i++] = airplay_groups[n].id;
			array[i++] = airplay_groups[n].pin;
			array[i++] = 0; //reserved
			array[i++] = 0; //reserved
			i = insert_utf8_into_array(airplay_groups[n].name, array, i, 51);
			array[i++] = airplay_groups[n].encrypted;
			i = insert_utf8_into_array(airplay_groups[n].password, array, i, 65);

			array[i++] = airplay_groups[n].hk_data_length & 0xFF;
			array[i++] = (airplay_groups[n].hk_data_length >> 8) & 0xFF;
			array[i++] = (airplay_groups[n].hk_data_length >> 16) & 0xFF;
			array[i++] = (airplay_groups[n].hk_data_length >> 24) & 0xFF;
			for (n2 = 0; n2 < airplay_groups[n].hk_data_length; n2++)
				array[i++] = airplay_groups[n].hk_data[n2];
		}
	}
	return i;
}

function airplay_assign_output(outputs) {
	if (airplay_format_version <= 2) {
		airplay_groups[airplay_current_index].zones = outputs;
		//There are a max possible of 8 local sources..
		for (var i = 0x80; i < 0x88; i++) {
			if (outputs[i] && BITFIELD_ISSET(outputs, i))
				BITFIELD_SET(airplay_groups[airplay_current_index].sources, i & ~0x80);
			else
				BITFIELD_CLR(airplay_groups[airplay_current_index].sources, i & ~0x80);
		}
	} else {
		//V3
		airplay_groups[airplay_current_index].id = Number(outputs);
		airplay_server_list_select();
	}
}

function airplay_build_outputs() {
	var index = document.getElementById("airplay_server_list").selectedIndex;
	if (index >= 0) {
		var outputs;
		if (airplay_format_version <= 2) {
			outputs = new Uint8Array(12 + 8);
			outputs.set(airplay_groups[index].zones);
			for (var i = 0; i < 8; i++) {
				if (BITFIELD_ISSET(airplay_groups[airplay_current_index].sources, i))
					BITFIELD_SET(outputs, i | 0x80);
			}
		} else {
			outputs = airplay_groups[index].id;
		}
		buildOutputMapPopUp("AirPlay", outputs, airplay_assign_output, true);
	}
}

function airplay_settings_html() {
	if (airplay_format_version <= 2) {
		return '<a class="svc_close" href="javascript:;" onclick="service_settings_close()">✓<\/a>' +
		'<h1 class="title">AirPlay Settings<\/h1>' +
		'<div class="entry">' +
			'<table width="100%">' +
				'<tr class="oddRow">' +
					'<td class="label">' +
						'<label>Separately advertise zones<\/label>' +
					'<\/td>' +
					'<td class="field">' +
						'<input type="checkbox" id="airplay_separately_advertise_zones" onclick="airplay_settings_edit(0)" title="When selected, zones advertised for AirPlay will always be shown separately (unless they are linked) even when zones are actively using the same media source." \/>' +
					'<\/td>' +
				'<\/tr>' +
			'<\/table>' +
			'<fieldset>' +
				'<legend>Restricted Groups<\/legend>' +
				'<select id="airplay_server_list" size="4" style="width:100%" onchange="airplay_server_list_select()"><\/select> ' +
				'<p style="margin-top:8px; margin-bottom:0px">' +
					'<input type="button" value="Add" onclick="airplay_add_group()" \/>' +
					'<input type="button" value="Remove" onclick="airplay_remove_group()" \/>' +
				'<\/p>' +
			'<\/fieldset>' +
			'<fieldset>' +
				'<table width="100%">' +
					'<tr class="oddRow">' +
						'<td class="label">' +
							'<label>Password<\/label>' +
						'<\/td>' +
						'<td class="field">' +
							'<input type="password" id="airplay_password" autocomplete="new-password" style="width:50%" onchange="airplay_settings_edit(1)" \/>' +
						'<\/td>' +
					'<\/tr>' +
					'<tr>' +
						'<td class="label" style="width:20%">' +
							'<label>Pin<\/label>' +
						'<\/td>' +
						'<td class="field" style="width:80%">' +
							'<input type="checkbox" id="airplay_pin" onchange="airplay_settings_edit(2)" \/>' +
						'<\/td>' +
					'<\/tr>' +
					'<tr class="oddRow">' +
						'<td class="label" style="width:20%">' +
							'<label>Outputs<\/label>' +
						'<\/td>' +
						'<td class="field" style="width:80%">' +
							'<input type="button" id="airplay_outputs_select" style="width:25%" value="Set Outputs" onclick="airplay_build_outputs()" \/>' +
						'<\/td>' +
					'<\/tr>' +
				'<\/table>' +
			'<\/fieldset>' +
		'<\/div>';
	} else {
		//V3
		return '<a class="svc_close" href="javascript:;" onclick="service_settings_close()">✓<\/a>' +
		'<h1 class="title">AirPlay Settings<\/h1>' +
		'<div class="entry">' +
			'<table width="100%">' +
				'<tr class="oddRow">' +
					'<td class="label">' +
						'<label>Separately advertise zones<\/label>' +
					'<\/td>' +
					'<td class="field">' +
						'<input type="checkbox" id="airplay_separately_advertise_zones" onclick="airplay_settings_edit(0)" title="When selected, zones advertised for AirPlay will always be shown separately (unless they are linked) even when zones are actively using the same media source." \/>' +
					'<\/td>' +
				'<\/tr>' +
			'<\/table>' +
			'<fieldset>' +
				'<legend>Service Outputs<\/legend>' +
				'<select id="airplay_server_list" size="4" style="width:100%" onchange="airplay_server_list_select()"><\/select> ' +
				'<p style="margin-top:8px; margin-bottom:0px">' +
					'<input type="button" value="Add" onclick="airplay_add_group()" \/>' +
					'<input type="button" value="Remove" onclick="airplay_remove_group()" \/>' +
				'<\/p>' +
			'<\/fieldset>' +
			'<fieldset>' +
				'<table width="100%">' +
					'<tr class="oddRow">' +
						'<td class="label">' +
							'<label>Custom Name<\/label>' +
						'<\/td>' +
						'<td class="field">' +
							'<input type="text" id="airplay_name" style="width:50%" onchange="airplay_settings_edit(3)" \/>' +
						'<\/td>' +
					'<\/tr>' +
					'<tr>' +
						'<td class="label">' +
							'<label>Password<\/label>' +
						'<\/td>' +
						'<td class="field">' +
							'<input type="password" id="airplay_password" autocomplete="new-password" style="width:50%" onchange="airplay_settings_edit(1)" \/>' +
						'<\/td>' +
					'<\/tr>' +
					'<tr class="oddRow">' +
						'<td class="label" style="width:20%">' +
							'<label>Pin<\/label>' +
						'<\/td>' +
						'<td class="field" style="width:80%">' +
							'<input type="checkbox" id="airplay_pin" onchange="airplay_settings_edit(2)" \/>' +
						'<\/td>' +
					'<\/tr>' +
					'<tr>' +
						'<td class="label" style="width:20%">' +
							'<label>Output<\/label>' +
						'<\/td>' +
						'<td class="field" style="width:80%">' +
							'<input type="button" id="airplay_id" style="width:25%" value="Set Output" onclick="airplay_build_outputs()" \/>' +
						'<\/td>' +
					'<\/tr>' +
				'<\/table>' +
			'<\/fieldset>' +
		'<\/div>';
	}
}

///
//SpotifyConnect
///

var spotify_connect_aliases = [];
var spotify_connect_current_index = -1;
var spotify_separately_advertise_zones = true;

function spotify_connect_alias(name, zones) {
	this.name = name;
	this.zones = zones;
}

function spotify_connect_alias_list_select() {
	spotify_connect_current_index = document.getElementById("spotify_connect_alias_list").selectedIndex;
	if (spotify_connect_current_index >= 0) {
		document.getElementById("spotify_connect_alias_name").value = spotify_connect_aliases[spotify_connect_current_index].name;
	} else {
		document.getElementById("spotify_connect_alias_name").value = "";
	}
}

function spotify_connect_settings_edit(field, param) {
	if (spotify_connect_current_index >= 0 || field == 0) {
		unsaved_changes = true;
		updateChangesUI();
		switch (field) {
			case 0:
				spotify_separately_advertise_zones = $('input#spotify_separately_advertise_zones').prop('checked');
				break;
			case 1:
				spotify_connect_aliases[spotify_connect_current_index].name = document.getElementById("spotify_connect_alias_name").value;
				document.getElementById("spotify_connect_alias_list").options[spotify_connect_current_index].text = spotify_connect_aliases[spotify_connect_current_index].name;
				break;
			case 2:
				spotify_connect_aliases[spotify_connect_current_index].zones = param;
				break;
		}
	}
}

function spotify_connect_clear_settings() {
	var alias_list = document.getElementById("spotify_connect_alias_list");
	while (alias_list && alias_list.options.length > 0)
		alias_list.remove(0);
	spotify_connect_aliases = [];
	spotify_connect_current_index = -1;
	spotify_separately_advertise_zones = true;
	$('input#spotify_separately_advertise_zones').prop('checked', spotify_separately_advertise_zones);
}

function spotify_connect_add_group() {
	var alias_list = document.getElementById("spotify_connect_alias_list");
	var index = alias_list.length;
	spotify_connect_aliases[index] = new spotify_connect_alias("", new Array(12).fill(0));
	var option = service_add_new_option_to_list("Zone combination #" + (index+1), alias_list);
	option.selected = true;
	spotify_connect_alias_list_select();
}

function spotify_connect_remove_group() {
	var alias_list = document.getElementById("spotify_connect_alias_list");
	var index = alias_list.selectedIndex;
	if (index >= 0) {
		alias_list.options.remove(index);
		spotify_connect_aliases.splice(index, 1);
		if (index < alias_list.length)
			alias_list.options[index].selected = true;
		else if (alias_list.length != 0)
			alias_list.options[alias_list.length-1].selected = true;
		spotify_connect_alias_list_select();
	}
}

function spotify_connect_populate_options() {
	var list = document.getElementById("spotify_connect_alias_list");
	for (var index = 0; index < spotify_connect_aliases.length; index++) {
		service_add_new_option_to_list(spotify_connect_aliases[index].name, list);
	}
	if (list.options.length > 0) {
		list.options[0].selected = true;
		spotify_connect_alias_list_select();
	}
	$('input#spotify_separately_advertise_zones').prop('checked', spotify_separately_advertise_zones);
}

function spotify_connect_export_data(array, i) {
	var n, n2;
	array[i++] = spotify_separately_advertise_zones ? 1 : 0;
	array[i++] = spotify_connect_aliases.length;
	for (n = 0; n < spotify_connect_aliases.length; n++) {
		for (n2 = 0; n2 < 12; n2++)
			array[i++] = spotify_connect_aliases[n].zones[n2];
		i = insert_utf8_into_array(spotify_connect_aliases[n].name, array, i, 65);
	}
	return i;
}

function spotify_connect_assign_zone_map(zoneMap) {
	spotify_connect_settings_edit(2, zoneMap);
}

function spotify_connect_build_zone_map() {
	var index = document.getElementById("spotify_connect_alias_list").selectedIndex;
	if (index >= 0) {
		buildOutputMapPopUp("Spotify Connect", spotify_connect_aliases[index].zones, spotify_connect_assign_zone_map);
	}
}

function spotify_connect_settings_html() {
	return '<a class="svc_close" href="javascript:;" onclick="service_settings_close()">✓<\/a>' +
	'<h1 class="title">Spotify Connect Settings<\/h1>' +
	'<div class="entry">' +
		'<table width="100%">' +
			'<tr class="oddRow">' +
				'<td class="label">' +
					'<label>Separately advertise zones<\/label>' +
				'<\/td>' +
				'<td class="field">' +
					'<input type="checkbox" id="spotify_separately_advertise_zones" onclick="spotify_connect_settings_edit(0)" title="When selected, zones advertised for Spotify Connect will always be shown separately (unless they are linked) even when zones are actively using the same media source." \/>' +
				'<\/td>' +
			'<\/tr>' +
		'<\/table>' +
		'<fieldset>' +
			'<legend>Custom zone combinations<\/legend>' +
			'<select id="spotify_connect_alias_list" size="4" style="width:100%" onchange="spotify_connect_alias_list_select()"><\/select> ' +
			'<p style="margin-top:8px; margin-bottom:0px">' +
				'<input type="button" value="Add" onclick="spotify_connect_add_group()" \/>' +
				'<input type="button" value="Remove" onclick="spotify_connect_remove_group()" \/>' +
			'<\/p>' +
		'<\/fieldset>' +
		'<fieldset>' +
			'<table width="100%">' +
				'<tr class="oddRow">' +
					'<td class="label">' +
						'<label>Name<\/label>' +
					'<\/td>' +
					'<td class="field">' +
						'<input type="text" id="spotify_connect_alias_name" style="width:50%" onchange="spotify_connect_settings_edit(1)" \/>' +
					'<\/td>' +
				'<\/tr>' +
				'<tr>' +
					'<td class="label" style="width:20%">' +
						'<label>Zones<\/label>' +
					'<\/td>' +
					'<td class="field" style="width:80%">' +
						'<input type="button" id="spotify_connect_zones_select" style="width:25%" value="Set Zones" onclick="spotify_connect_build_zone_map()" \/>' +
					'<\/td>' +
				'<\/tr>' +
			'<\/table>' +
		'<\/fieldset>' +
	'<\/div>';
}

///
//Favourites
///

var favourite_items = [];
var favourite_current_index = -1;

function favourite_item(id, version, flags, type) {
	this.id = id;
	this.version = version;
	this.flags = flags;
	this.type = type;
	this.data_length = 0;
	this.name = "";
	this.art = "";
	this.data = "";

	//TuneIn/CustomUrl specific data.
	this.url = "";
	this.description = "";
	this.not_a_stream = false;

	this.favourite_set_name = function(name) {
		this.name = name.replace(/\0/g, '');
	};

	this.favourite_set_art_path = function(art) {
		this.art = art.replace(/\0/g, '');
	};	

	this.favourite_set_service_data_url_description = function() {
		var url_length = utf8_byte_count(this.url);
		var description_length = utf8_byte_count(this.description);
		var i = 0;
		this.data_length = 8 + url_length + description_length;
		this.data = new Array(this.data_length);
		if (this.version === 3) {
			//For now save into the compatible version 2 format when
			//not_a_stream is false. This is so that any project download
			//will be using compatible settings for the ADP version loaded into.
			//ADP 6.1 does not have the V3 format knowledge.
			if (this.not_a_stream) {
				this.data[i++] = (this.not_a_stream ? 0x01 : 0);
				this.data[i++] = 0;
				this.data[i++] = 0;
				this.data[i++] = 0;
			} else {
				this.version = 2;
				this.data_length -= 4
			}
		} else {
			this.data_length -= 4
		}
		this.data[i++] = url_length & 0xFF;
		this.data[i++] = (url_length >> 8) & 0xFF;
		this.data[i++] = description_length & 0xFF;
		this.data[i++] = (description_length >> 8) & 0xFF;
		i = insert_utf8_into_array(this.url, this.data, i, url_length);
		i = insert_utf8_into_array(this.description, this.data, i, description_length);
	}

	this.favourite_set_service_data = function(data, data_length) {
		switch (this.type) {
			case 1:
			case 11: {
				switch (this.version) {
					case 1: {
						//Loading an old TuneIn/CustomUrl favourite upgrades the format to version 2.
						this.version = 2;
						this.url = decode_utf8_array(data, 0, 959).replace(/\0/g, '');
						this.description = decode_utf8_array(data, 959, 1024).replace(/\0/g, '');
						this.favourite_set_service_data_url_description();
						break;
					}
					case 2: {
						var url_length = data[0] | (data[1] << 8);				
						var description_length = data[2] | (data[3] << 8);	
						this.url = decode_utf8_array(data, 4, url_length+4).replace(/\0/g, '');
						this.description = decode_utf8_array(data, url_length+4, description_length+url_length+4).replace(/\0/g, '');
						this.favourite_set_service_data_url_description();
						break;
					}
					case 3: {
						var flags = data[0] | (data[1] << 8) | (data[2] << 16) | (data[3] << 24);		
						this.not_a_stream = flags & 0x01;
						var url_length = data[4] | (data[5] << 8);				
						var description_length = data[6] | (data[7] << 8);	
						this.url = decode_utf8_array(data, 8, url_length+8).replace(/\0/g, '');
						this.description = decode_utf8_array(data, url_length+8, description_length+url_length+8).replace(/\0/g, '');
						this.favourite_set_service_data_url_description();
						break;
					}
				}
				break;
			}
			default: {
				this.data = data;
				this.data_length = data_length;
				break;
			}
		}

	};
}

function favourite_list_select() {
	var favourite_list = document.getElementById("favourite_list");
	favourite_current_index = favourite_list.selectedIndex;
	var favourite_art = document.getElementById("favourite_art");
	if (favourite_current_index >= 0) {
		favourite_art.src = favourite_items[favourite_current_index].art;
		favourite_art.style.display = "inline";
		$('input#favName').val(favourite_items[favourite_current_index].name);
		$('input#favImage').val(favourite_items[favourite_current_index].art);

		switch (favourite_items[favourite_current_index].type) {
			case 1:
			case 11:
				$('input#favURL').val(favourite_items[favourite_current_index].url);
				$('input#favDesc').val(favourite_items[favourite_current_index].description);
				$('input#favNotAStream').prop("checked", favourite_items[favourite_current_index].not_a_stream);
				break;
			default:
				$('input#favURL').val('');
				$('input#favDesc').val('');
				$('input#favNotAStream').prop("checked", false);
				break;
		}
	} else {
		favourite_art.style.display = "none";
		$('input#favName').val('');
		$('input#favURL').val('');
		$('input#favImage').val('');
		$('input#favDesc').val('');
		$('input#favNotAStream').prop("checked", false);
	}
	$('input#favName').prop('readonly', favourite_current_index < 0);
	if (favourite_current_index >= 0) {
		switch (favourite_items[favourite_current_index].type) {
			case 1:
			case 11:
				$('tr#favURLRow').show();
				$('tr#favDescRow').show();
				if (favourite_items[favourite_current_index].type == 11) //TuneIn not needing for now..
					$('tr#favOptionsRow').show();
				else
					$('tr#favOptionsRow').hide();
				break;
			default:
				$('tr#favURLRow').hide();
				$('tr#favDescRow').hide();
				$('tr#favOptionsRow').hide();
				break;
		}
	}
}

function favourite_clear_settings() {
	var favourite_list = document.getElementById("favourite_list");
	while (favourite_list && favourite_list.options.length > 0)
		favourite_list.remove(0);
	favourite_items = [];
	favourite_current_index = -1;
}

function favourite_edit(field) {
	var favourite_list = document.getElementById("favourite_list");
	if (favourite_current_index >= 0) {
		unsaved_changes = true;
		updateChangesUI();
		switch (field) {
			case 0: {
				favourite_items[favourite_current_index].name = document.getElementById("favName").value;
				set_favourite_option_name(favourite_current_index);
				break;
			}
			case 1: {
				switch (favourite_items[favourite_current_index].type) {
					case 1:
						//Changing the TuneIn URL mutates the favourite into a custom url type instead..
						favourite_items[favourite_current_index].type = 11;
						//fall-through
					case 11:
						favourite_items[favourite_current_index].url = document.getElementById("favURL").value;
						favourite_items[favourite_current_index].favourite_set_service_data_url_description();
						break;
					default:
						break;
				}
				break;
			}
			case 2: {
				favourite_items[favourite_current_index].art = document.getElementById("favImage").value;
				break;
			}
			case 3: {
				switch (favourite_items[favourite_current_index].type) {
					case 1:
					case 11:
						favourite_items[favourite_current_index].description = document.getElementById("favDesc").value;
						favourite_items[favourite_current_index].favourite_set_service_data_url_description();
						break;
					default:
						break;
				}
				break;
			}
			case 4: {
				favourite_items[favourite_current_index].not_a_stream = document.getElementById("favNotAStream").checked;
				if (favourite_items[favourite_current_index].not_a_stream)
					favourite_items[favourite_current_index].version = 3;
				favourite_items[favourite_current_index].favourite_set_service_data_url_description();
				break;
			}
		}
	}
}

function set_favourite_option_name(i) {
	var option = favourite_list.options[i];
	if (i < 9)
		option.innerHTML = (i + 1) + "&nbsp;&nbsp;" + favourite_items[i].name;
	else
		option.innerHTML = (i + 1) + "&nbsp;" + favourite_items[i].name;
}

function favourite_add()
{
	var favourite_list = document.getElementById("favourite_list");
	var index = favourite_list.length;

	var data = [];
	favourite_items[index] = new favourite_item(index, 2, 0, 11);
	favourite_items[index].name = "Favourite";
	favourite_items[index].url = "http://";
	favourite_items[index].favourite_set_service_data_url_description();

	var option = service_add_new_option_to_list("", favourite_list);
	option.selected = true;
	set_favourite_option_name(index);	
	favourite_list_select();
}

function arraymove(arr, fromIndex, toIndex) {
	var element = arr[fromIndex];
	arr.splice(fromIndex, 1);
	arr.splice(toIndex, 0, element);
}

function favourite_move(direction)
{
	var favourite_list = document.getElementById("favourite_list");
	var index = favourite_list.selectedIndex;
	var newIndex = index + direction;
	if (index >= 0 && newIndex >= 0 && newIndex < favourite_list.length) {
		arraymove(favourite_items, index, newIndex);

		for (var n = 0; n < favourite_list.length; n++) {
			set_favourite_option_name(n);
			favourite_list.options[n].selected = n == newIndex;
		}
		favourite_list_select();
	}
}

function favourite_remove() {
	var favourite_list = document.getElementById("favourite_list");
	var index = favourite_list.selectedIndex;
	if (index >= 0) {
		favourite_list.options.remove(index);
		favourite_items.splice(index, 1);
		if (index < favourite_list.length)
			favourite_list.options[index].selected = true;
		else if (favourite_list.length != 0)
			favourite_list.options[favourite_list.length-1].selected = true;
		favourite_list_select();
	}
}

function favourite_populate_options() {
	var favourite_list = document.getElementById("favourite_list");
	var option
	for (var index = 0; index < favourite_items.length; index++) {
		var option = service_add_new_option_to_list("", favourite_list);
		if (index < 9)
			option.innerHTML = (index + 1) + "&nbsp;&nbsp;" + favourite_items[index].name;
		else
			option.innerHTML = (index + 1) + "&nbsp;" + favourite_items[index].name;
	}
	if (favourite_list.options.length > 0) {
		favourite_list.options[0].selected = true;
		favourite_list_select();
	}
}

function favourite_export_data(array, i) {
	var n, n2;
	array[i++] = favourite_items.length;
	for (n = 0; n < favourite_items.length; n++) {
		array[i++] = favourite_items[n].id;
		array[i++] = favourite_items[n].version;
		array[i++] = favourite_items[n].flags;
		array[i++] = favourite_items[n].type;
		var name_length = utf8_byte_count(favourite_items[n].name);
		array[i++] = name_length & 0xFF; 
		array[i++] = (name_length >> 8) & 0xFF;
		var art_length = utf8_byte_count(favourite_items[n].art);
		array[i++] = art_length & 0xFF;
		array[i++] = (art_length >> 8) & 0xFF;
		array[i++] = 0; //reserved
		array[i++] = 0; //reserved
		array[i++] = favourite_items[n].data_length & 0xFF;
		array[i++] = (favourite_items[n].data_length >> 8) & 0xFF;

		i = insert_utf8_into_array(favourite_items[n].name, array, i, name_length);
		i = insert_utf8_into_array(favourite_items[n].art, array, i, art_length);
		for (n2 = 0; n2 < favourite_items[n].data_length; n2++)
			array[i++] = favourite_items[n].data[n2];
	}
	return i;
}

function favourite_settings_html() {
	return '<a class="svc_close" href="javascript:;" onclick="service_settings_close()">✓<\/a>' +
	'<h1 class="title">Favourites<\/h1>' +
	'<div class="entry">' +
		'<fieldset id="favourites">' +
			'<legend>Favourites<\/legend>' +
			'<select id="favourite_list" size="8" style="width:70%" onchange="favourite_list_select()"><\/select> ' +
			'<img id="favourite_art" style="display:none; padding-left:5px; max-width:8em; max-height:8em" \/>' +
			'<p style="margin-top:8px; margin-bottom:0px">' +
				'<input type="button" value="Add" onclick="favourite_add()" \/> ' +
				'<input type="button" value="Move up" onclick="favourite_move(-1)" \/> ' +
				'<input type="button" value="Move down" onclick="favourite_move(1)" \/> ' +
				'<input type="button" value="Remove" onclick="favourite_remove()" \/>' +
			'<\/p>' +
		'<\/fieldset>' +
		'<fieldset>' +
			'<table width="100%">' +
				'<tr class="oddRow">' +
					'<td class="label" style="width:20%">' +
						'<label>Name<\/label>' +
					'<\/td>' +
					'<td class="field" style="width:80%">' +
						'<input type="text" id="favName" style="width:100%" onchange="favourite_edit(0)"' +
							'title="The name displayed in the favourites list." \/>' +
					'<\/td>' +
				'<\/tr>' +
				'<tr>' +
					'<td class="label" style="width:20%">' +
						'<label>Image URL<\/label>' +
					'<\/td>' +
					'<td class="field" style="width:80%">' +
						'<input type="text" id="favImage" style="width:100%" onchange="favourite_edit(2)"' +
							'title="The URL of the artwork to use. Can be left blank." \/>' +
					'<\/td>' +
				'<\/tr>' +
				'<tr id="favURLRow" class="oddRow" style="display:none">' +
					'<td class="label" style="width:20%">' +
						'<label>Stream URL<\/label>' +
					'<\/td>' +
					'<td class="field" style="width:80%">' +
						'<input type="text" id="favURL" style="width:100%" onchange="favourite_edit(1)"' +
							'title="The URL of the station/stream." \/>' +
					'<\/td>' +
				'<\/tr>' +
				'<tr id="favDescRow" style="display:none">' +
					'<td class="label" style="width:20%">' +
						'<label>Stream Desc<\/label>' +
					'<\/td>' +
					'<td class="field" style="width:80%">' +
						'<input type="text" id="favDesc" style="width:100%" onchange="favourite_edit(3)"' +
							'title="The description of the station/stream. Can be left blank." \/>' +
					'<\/td>' +
				'<\/tr>' +
				'<tr id="favOptionsRow" class="oddRow" style="display:none">' +
					'<td class="label" style="width:20%">' +
						'<label>Options<\/label>' +
					'<\/td>' +
					'<td class="field" style="width:80%">' +
						'<label>Not a stream<\/label>' +
						'<input type="checkbox" id="favNotAStream" onchange="favourite_edit(4)"' +
							'title="Check if this custom url is NOT a stream (ie. is instead a fixed length track/playlist)." \/>&nbsp;&nbsp;' +
					'<\/td>' +
				'<\/tr>' +
			'<\/table>' +
		'<\/fieldset>' +
	'<\/div>';
}


///
//Bluetooth
///

function BluetoothSettings() {
	this.device_name = "";
	this.device_mac = "00:00:00:00:00:00";
	this.activated_action = 0xFFFF;
	this.deactivated_action = 0xFFFF;
	this.source = 0xFF;
	this.zones = [ 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0 ];
	this.pairings = [];
	this.pairings_in_progress = [];
	this.current_index = -1;
}

var bluetooth_settings = new BluetoothSettings();

function bluetooth_pairing() {
	this.name = "";
	this.mac = "00:00:00:00:00:00";
	this.last_connected = 0;
	this.info_length = 0;
	this.info = "";
	this.pairing_code = undefined; //for in progress pairings (not stored)
}

function bluetooth_pairing_list_select() {
	bluetooth_settings.current_index = document.getElementById("bluetooth_pairing_list").selectedIndex;
	if (bluetooth_settings.current_index >= 0) {
		var bluetooth_pairing = null;
		if (bluetooth_settings.current_index < bluetooth_settings.pairings.length) {
			bluetooth_pairing = bluetooth_settings.pairings[bluetooth_settings.current_index];
			$('tr#bluetooth_pairing_code_row').hide();
		} else if (bluetooth_settings.current_index < bluetooth_settings.pairings.length + bluetooth_settings.pairings_in_progress.length) {
			bluetooth_pairing = bluetooth_settings.pairings_in_progress[bluetooth_settings.current_index-bluetooth_settings.pairings.length];
			$("span#bluetooth_pairing_code").text(bluetooth_pairing.pairing_code);
			$('tr#bluetooth_pairing_code_row').show();
		}
		document.getElementById("bluetooth_pairing_name").value = bluetooth_pairing.name;
		$("span#bluetooth_pairing_mac").text(bluetooth_pairing.mac);
		document.getElementById("bluetooth_pairing_settings").style.display = "";
		document.getElementById("bluetooth_remove_pairing_btn").style.display = "";
	} else {
		document.getElementById("bluetooth_pairing_name").value = "";
		$("span#bluetooth_pairing_mac").text("");
		document.getElementById("bluetooth_pairing_settings").style.display = "none";
		document.getElementById("bluetooth_remove_pairing_btn").style.display = "none";
		$('tr#bluetooth_pairing_code_row').hide();
	}
}

function bluetooth_settings_edit(field, param) {
	var pairing_list = document.getElementById("bluetooth_pairing_list");
	var changed = false;
	switch (field) {
		case 0:
			param = document.getElementById("bluetooth_device_name").value;
			changed = bluetooth_settings.device_name != param; 
			bluetooth_settings.device_name = param; 
			//bluetooth_settings.device_mac = $("span#bluetooth_device_mac").text();
			break;
		case 1:
			if (bluetooth_settings.current_index >= 0) {
				var bluetooth_pairing = null;
				var new_name = document.getElementById("bluetooth_pairing_name").value;
				if (bluetooth_settings.current_index < bluetooth_settings.pairings.length) {
					bluetooth_pairing = bluetooth_settings.pairings[bluetooth_settings.current_index];
					changed = bluetooth_pairing.name != new_name;
				} else if (bluetooth_settings.current_index < bluetooth_settings.pairings.length + bluetooth_settings.pairings_in_progress.length) {
					bluetooth_pairing = bluetooth_settings.pairings_in_progress[bluetooth_settings.current_index-bluetooth_settings.pairings.length];
				}
				bluetooth_pairing.name = new_name;
				//bluetooth_pairing.mac = document.getElementById("bluetooth_pairing_mac").value;
				if (bluetooth_pairing.name == "")
					pairing_list.options[bluetooth_settings.current_index].text = bluetooth_pairing.name;
				else
					pairing_list.options[bluetooth_settings.current_index].text = bluetooth_pairing.mac;
			}
			break;
		case 2:
			param = h2d(document.getElementById("bluetooth_bound_source").value);
			if (param < 0 || param > 0xFF)
				param = 0xFF;
			changed = bluetooth_settings.source != param; 
			bluetooth_settings.source = param;
			break;
		case 3:
			changed = BITFIELD_ISEQUAL(bluetooth_settings.zones, param); 
			bluetooth_settings.zones = param;
			break;
	}
	if (!unsaved_changes && changed) {
		unsaved_changes = true;
		updateChangesUI();
	}
}

function bluetooth_clear_settings() {
	var pairing_list = document.getElementById("bluetooth_pairing_list");
	while (pairing_list && pairing_list.options.length > 0)
		pairing_list.remove(0);
	bluetooth_settings = new BluetoothSettings();
}

function bluetooth_enter_pairing_mode(fromUser) {
	if (fromUser) {
		//enter Bluetooth Pairable mode
		socket.send("42FF" + to_hex_16(unitID) + "0511\r\n");
	} else {
		document.getElementById("bluetooth_start_pairing_btn").style.display = "none";
		document.getElementById("bluetooth_cancel_pairing_btn").style.display = "";
	}
}

function bluetooth_exit_pairing_mode(fromUser) {
	if (fromUser) {
		//exit/abort Bluetooth Pairable mode
		socket.send("42FF" + to_hex_16(unitID) + "0510\r\n");
	} else {
		document.getElementById("bluetooth_start_pairing_btn").style.display = "";
		document.getElementById("bluetooth_cancel_pairing_btn").style.display = "none";
		$('tr#bluetooth_pairing_code_row').hide();
	}
}

function bluetooth_add_pairing(mac, name, display_code) {
	var pairing_list = document.getElementById("bluetooth_pairing_list");
	var before_option = undefined;
	var index;
	var new_pairing = new bluetooth_pairing();
	new_pairing.name = name;
	new_pairing.mac = mac;
	if (new_pairing.name == "")
		new_pairing.name = new_pairing.mac;

	if (display_code === undefined) {
		index = bluetooth_settings.pairings.length;
		bluetooth_settings.pairings[index] = new_pairing;
		if (bluetooth_settings.pairings_in_progress.length > 0) {
			before_option = pairing_list.options[index+1];
		}
		unsaved_changes = true;
		updateChangesUI();
	} else {
		new_pairing.pairing_code = intPad(display_code, 6);
		index = bluetooth_settings.pairings_in_progress.length;
		bluetooth_settings.pairings_in_progress[index] = new_pairing;
		index += bluetooth_settings.pairings.length;
	}

	service_add_new_option_to_list(new_pairing.name, pairing_list, before_option);
	if (pairing_list.length > 0)
		pairing_list.options[index].selected = true;
	pairing_list.options[index].name = new_pairing.name;
	bluetooth_pairing_list_select();
}

function bluetooth_pairing_index(mac) {
	//var pairing_list = document.getElementById("bluetooth_pairing_list");
	var index;
	for (index = 0; index < bluetooth_settings.pairings.length; index++) {
		if (bluetooth_settings.pairings[index].mac == mac) {
			return index;
		}
	}
	for (index = 0; index < bluetooth_settings.pairings_in_progress.length; index++) {
		if (bluetooth_settings.pairings_in_progress[index].mac == mac) {
			return index + bluetooth_settings.pairings.length;
		}
	}
	return -1;
}

function bluetooth_remove_pairing(fromUser, index) {
	var pairing_list = document.getElementById("bluetooth_pairing_list");
	if (fromUser) {
		index = pairing_list.selectedIndex;
	} else if (index === undefined || index === -1) {
		//Not from user, so this must be an in progress entry being removed. This occurs
		//in both cases of the pairing process - abort and for completion. In the completion case,
		//the complete command will follow which will re-add the pairing but with permanency.
		index = -1;
		//Get index of pairing being canceled.
		//For now all are handled. In the vast majority of cases there will only be one anyway.
		//Need the pairing removed command to be extended to specify which device it is so we can search for
		//it..
		for (var i = 0; i < bluetooth_settings.pairings_in_progress.length; i++) {
			//if (true) {
				bluetooth_remove_pairing(false, i + bluetooth_settings.pairings.length);
				//index = i;
				//break;
			//}
		}
		return;
		//if (index != -1)
		//	index += bluetooth_settings.pairings.length;
	}
	if (index >= 0) {
		pairing_list.options.remove(index);
		if (index < bluetooth_settings.pairings.length) {
			bluetooth_settings.pairings.splice(index, 1);
			unsaved_changes = true;
			updateChangesUI();
		} else if (index < bluetooth_settings.pairings.length + bluetooth_settings.pairings_in_progress.length) {
			bluetooth_settings.pairings_in_progress.splice(index - bluetooth_settings.pairings.length, 1);
		}

		if (index < pairing_list.length)
			pairing_list.options[index].selected = true;
		else if (pairing_list.length != 0)
			pairing_list.options[pairing_list.length-1].selected = true;
		bluetooth_pairing_list_select();
	}
}

function bluetooth_populate_options() {

	function getLocalOutputCount() {
		var devType = parseInt (sessionStorage.getItem ("device_type"));
		//Not exactly zones but is essentially the same.
		return getZoneCount(devType);
	}

	//Not using axium_devices.js::getSourceCount() because for the purpose of media service handling
	//we include the internal AMM media players which are not included normally since they are presented
	//as being sources of the host amplifier, but to the media service it is contrary to that.
	function getSourceCount()
	{
		var devType = parseInt (sessionStorage.getItem ("device_type"));
		switch (devType) {
			case 0x0401 : return 12;	// Media Manager V1 (legacy kernel)		(no source inputs but has 8 virtual outputs + 4 SPDIF outputs)
			case 0x0402 : return 12;	// Media Manager V1 (mainline kernel)	(no source inputs but has 8 virtual outputs + 4 SPDIF outputs)
			case 0x0403 : return 0;		// Media Manager V2 (alternate)
			case 0x0404 : return 10;	// Media Manager V2	(no source inputs but has 8 virtual outputs + 1 HDMI output + 1 Audio jack [3.5mm])
			case 0x0405 : return 1;
			case 0x0406 : return 5;
			//case 0x0411 : return 4; 	// V3S ..
			case 0x0412 : return 8; 	// NanoPiNeo 1250+
			case 0x0413 : return 1; 	// V3S 255
			case 0x0414 : return 1; 	// NanoPiNeo 255
			case 0x0415 : return 4; 	// V3S 1255
			default:
				return 0;
		}
		return 8;
	}

	function getSourceName(source) {
		var devType = parseInt (sessionStorage.getItem ("device_type"));
		switch (devType) {
			case 0x0401 :
			case 0x0402 : {
				if (source <= getLocalOutputCount()) 
					return "Output " + source;
				else //if (source <= getSourceCount()) 
					return "Stream " + (source - getLocalOutputCount());
			}
			case 0x0404 : {
				if (source <= getLocalOutputCount()) 
					return source == 1 ? "HDMI" : "Line Out";
				else //if (source <= getSourceCount()) 
					return "Stream " + (source - getLocalOutputCount());
			}
			case 0x0405 :
				return "Stream " + (source - getLocalOutputCount());
			case 0x0406 : {
				if (source <= getLocalOutputCount()) 
					return "Line Out";
				else //if (source <= getSourceCount()) 
					return "Stream " + (source - getLocalOutputCount());
			}
			//case 0x0411 :
			case 0x0412 :
			case 0x0415 :
				return "Media " + source;
			case 0x0413 :
			case 0x0414 : 
				return "Media";
			case 0x0403 :
			default :
			break;
		}
		return "";
	}

	document.getElementById("bluetooth_device_name").value = bluetooth_settings.device_name;
	$("span#bluetooth_device_mac").text(bluetooth_settings.device_mac);

	var bound_source = document.getElementById("bluetooth_bound_source");
	bound_source.innerHTML = "";
	var option = service_add_new_option_to_list("Any", bound_source);
	option.value = 0xFF;
	for (var local_output = 0; local_output < getSourceCount(); local_output++) {
		option = service_add_new_option_to_list(getSourceName(local_output + 1), bound_source);
		option.value = local_output;
	}
	bound_source.value = bluetooth_settings.source;
		
	var list = document.getElementById("bluetooth_pairing_list");
	for (var index = 0; index < bluetooth_settings.pairings.length; index++) {
		var name = bluetooth_settings.pairings[index].name;
		service_add_new_option_to_list(name, list);
	}
	if (list.options.length > 0) {
		list.options[0].selected = true;
		bluetooth_pairing_list_select();
	}
}

function bluetooth_export_data(array, i) {
	var n;
	i = insert_utf8_into_array(bluetooth_settings.device_name, array, i, 65);
	i = insert_utf8_into_array(bluetooth_settings.device_mac, array, i, 18);
	array[i++] = 0; //reserved
	array[i++] = bluetooth_settings.activated_action & 0xFF;
	array[i++] = (bluetooth_settings.activated_action >> 8) & 0xFF;
	array[i++] = bluetooth_settings.deactivated_action & 0xFF;
	array[i++] = (bluetooth_settings.deactivated_action >> 8) & 0xFF;
	array[i++] = bluetooth_settings.pairings.length & 0xFF;
	array[i++] = (bluetooth_settings.pairings.length >> 8) & 0xFF;
	array[i++] = 0; //reserved
	array[i++] = encode_source(bluetooth_settings.source);
	for (n = 0; n < 12; n++)
		array[i++] = bluetooth_settings.zones[n];

	for (n = 0; n < bluetooth_settings.pairings.length; n++) {
		i = insert_utf8_into_array(bluetooth_settings.pairings[n].name, array, i, 65);
		i = insert_utf8_into_array(bluetooth_settings.pairings[n].mac, array, i, 18);
		array[i++] = 0; //reserved
		array[i++] = bluetooth_settings.pairings[n].last_connected & 0xFF;
		array[i++] = (bluetooth_settings.pairings[n].last_connected >> 8) & 0xFF;
		array[i++] = (bluetooth_settings.pairings[n].last_connected >> 16) & 0xFF;
		array[i++] = (bluetooth_settings.pairings[n].last_connected >> 24) & 0xFF;
		array[i++] = bluetooth_settings.pairings[n].info_length & 0xFF;
		array[i++] = (bluetooth_settings.pairings[n].info_length >> 8) & 0xFF;
		array[i++] = 0; //reserved
		array[i++] = 0; //reserved
		i = insert_utf8_into_array(bluetooth_settings.pairings[n].info, array, i, bluetooth_settings.pairings[n].info_length);
	}
	return i;
}

function bluetooth_assign_zone_map(zoneMap) {
	bluetooth_settings_edit(3, zoneMap);
}

function bluetooth_build_zone_map() {
	buildOutputMapPopUp("Bluetooth", bluetooth_settings.zones, bluetooth_assign_zone_map);
}

function bluetooth_settings_html() {
	return '<a class="svc_close" href="javascript:;" onclick="service_settings_close()">✓<\/a>' +
	'<h1 class="title">Bluetooth Settings<\/h1>' +
	'<div class="entry">' +
		'<fieldset>' +
			'<table width="100%">' +
				'<tr class="oddRow">' +
					'<td class="label" style="width:20%">' +
						'<label>Device Name<\/label>' +
					'<\/td>' +
					'<td class="field" style="width:80%">' +
						'<input type="text" id="bluetooth_device_name" style="width:95%" onchange="bluetooth_settings_edit(0)" \/>' +
					'<\/td>' +
				'<\/tr>' +
				'<tr>' +
					'<td class="label" style="width:20%"><label>Device MAC<\/label><\/td>' +
					'<td class="field" style="width:80%"><span id="bluetooth_device_mac"><\/span><\/td>' +
				'<\/tr>' +
				'<tr class="oddRow">' +
					'<td class="label" style="width:20%">' +
						'<label>Source<\/label>' +
					'<\/td>' +
					'<td class="field" style="width:80%">' +
						'<select id="bluetooth_bound_source" style="width:50%" onchange="bluetooth_settings_edit(2)"><\/select>' +
					'<\/td>' +
				'<\/tr>' +
				'<tr>' +
					'<td class="label" style="width:20%">' +
						'<label>Zones<\/label>' +
					'<\/td>' +
					'<td class="field" style="width:80%">' +
						'<input type="button" id="bluetooth_zones_select" style="width:25%" value="Set Zones" onclick="bluetooth_build_zone_map()" \/>' +
					'<\/td>' +
				'<\/tr>' +
			'<\/table>' +
		'<\/fieldset>' +
		'<fieldset>' +
			'<legend>Pairings<\/legend>' +
			'<select id="bluetooth_pairing_list" size="4" style="width:100%" onchange="bluetooth_pairing_list_select()"><\/select> ' +
			'<p style="margin-top:8px; margin-bottom:0px">' +
				'<input type="button" id="bluetooth_start_pairing_btn" value="Pairing mode" onclick="bluetooth_enter_pairing_mode(true)" \/>' +
				'<input type="button" id="bluetooth_cancel_pairing_btn" value="Cancel pairing" onclick="bluetooth_exit_pairing_mode(true)" style="display:none" \/>' +
				'<input type="button" id="bluetooth_remove_pairing_btn" value="Remove pairing" onclick="bluetooth_remove_pairing(true)" style="display:none" \/>' +
			'<\/p>' +
		'<\/fieldset>' +
		'<fieldset id="bluetooth_pairing_settings" style="display:none">' +
			'<table width="100%">' + 
				'<tr class="oddRow">' +
					'<td class="label" style="width:20%">' +
						'<label>Name<\/label>' +
					'<\/td>' +
					'<td class="field" style="width:80%">' +
						'<input type="text" id="bluetooth_pairing_name" style="width:50%" onchange="bluetooth_settings_edit(1)" \/>' +
					'<\/td>' +
				'<\/tr>' +
				'<tr>' +
					'<td class="label" style="width:20%"><label>MAC<\/label><\/td>' +
					'<td class="field" style="width:80%"><span id="bluetooth_pairing_mac"><\/span><\/td>' +
				'<\/tr>' +
				'<tr id="bluetooth_pairing_code_row" class="oddRow" style="display:none" >' +
					'<td class="label" style="width:20%"><label>Pairing code<\/label><\/td>' +
					'<td class="field" style="width:80%"><span id="bluetooth_pairing_code"><\/span><\/td>' +
				'<\/tr>' +
			'<\/table>' +
		'<\/fieldset>' +
	'<\/div>';
}

///
//TIDALConnect
///

var tidal_connect_aliases = [];
var tidal_connect_current_index = -1;
var tidal_connect_separately_advertise_zones = true;

function tidal_connect_alias(name, zones) {
	this.name = name;
	this.zones = zones;
}

function tidal_connect_alias_list_select() {
	tidal_connect_current_index = document.getElementById("tidal_connect_alias_list").selectedIndex;
	if (tidal_connect_current_index >= 0) {
		document.getElementById("tidal_connect_alias_name").value = tidal_connect_aliases[tidal_connect_current_index].name;
	} else {
		document.getElementById("tidal_connect_alias_name").value = "";
	}
}

function tidal_connect_settings_edit(field, param) {
	if (tidal_connect_current_index >= 0 || field == 0) {
		unsaved_changes = true;
		updateChangesUI();
		switch (field) {
			case 0:
				tidal_connect_separately_advertise_zones = $('input#tidal_connect_separately_advertise_zones').prop('checked');
				break;
			case 1:
				tidal_connect_aliases[tidal_connect_current_index].name = document.getElementById("tidal_connect_alias_name").value;
				document.getElementById("tidal_connect_alias_list").options[tidal_connect_current_index].text = tidal_connect_aliases[tidal_connect_current_index].name;
				break;
			case 2:
				tidal_connect_aliases[tidal_connect_current_index].zones = param;
				break;
		}
	}
}

function tidal_connect_clear_settings() {
	var alias_list = document.getElementById("tidal_connect_alias_list");
	while (alias_list && alias_list.options.length > 0)
		alias_list.remove(0);
	tidal_connect_aliases = [];
	tidal_connect_current_index = -1;
	tidal_connect_separately_advertise_zones = true;
	$('input#tidal_connect_separately_advertise_zones').prop('checked', tidal_connect_separately_advertise_zones);
}

function tidal_connect_add_group() {
	var alias_list = document.getElementById("tidal_connect_alias_list");
	var index = alias_list.length;
	tidal_connect_aliases[index] = new tidal_connect_alias("", new Array(12).fill(0));
	var option = service_add_new_option_to_list("Zone combination #" + (index+1), alias_list);
	option.selected = true;
	tidal_connect_alias_list_select();
}

function tidal_connect_remove_group() {
	var alias_list = document.getElementById("tidal_connect_alias_list");
	var index = alias_list.selectedIndex;
	if (index >= 0) {
		alias_list.options.remove(index);
		tidal_connect_aliases.splice(index, 1);
		if (index < alias_list.length)
			alias_list.options[index].selected = true;
		else if (alias_list.length != 0)
			alias_list.options[alias_list.length-1].selected = true;
		tidal_connect_alias_list_select();
	}
}

function tidal_connect_populate_options() {
	var list = document.getElementById("tidal_connect_alias_list");
	for (var index = 0; index < tidal_connect_aliases.length; index++) {
		service_add_new_option_to_list(tidal_connect_aliases[index].name, list);
	}
	if (list.options.length > 0) {
		list.options[0].selected = true;
		tidal_connect_alias_list_select();
	}
	$('input#tidal_connect_separately_advertise_zones').prop('checked', tidal_connect_separately_advertise_zones);
}

function tidal_connect_export_data(array, i) {
	var n, n2;
	array[i++] = tidal_connect_separately_advertise_zones ? 1 : 0;
	array[i++] = tidal_connect_aliases.length;
	for (n = 0; n < tidal_connect_aliases.length; n++) {
		for (n2 = 0; n2 < 12; n2++)
			array[i++] = tidal_connect_aliases[n].zones[n2];
		i = insert_utf8_into_array(tidal_connect_aliases[n].name, array, i, 65);
	}
	return i;
}

function tidal_connect_assign_zone_map(zoneMap) {
	tidal_connect_settings_edit(2, zoneMap);
}

function tidal_connect_build_zone_map() {
	var index = document.getElementById("tidal_connect_alias_list").selectedIndex;
	if (index >= 0) {
		buildOutputMapPopUp("TIDAL Connect", tidal_connect_aliases[index].zones, tidal_connect_assign_zone_map);
	}
}

function tidal_connect_settings_html() {
	return '<a class="svc_close" href="javascript:;" onclick="service_settings_close()">✓<\/a>' +
	'<h1 class="title">TIDAL Connect Settings<\/h1>' +
	'<div class="entry">' +
		'<table width="100%">' +
			'<tr class="oddRow">' +
				'<td class="label">' +
					'<label>Separately advertise zones<\/label>' +
				'<\/td>' +
				'<td class="field">' +
					'<input type="checkbox" id="tidal_connect_separately_advertise_zones" onclick="tidal_connect_settings_edit(0)" title="When selected, zones advertised for TIDAL Connect will always be shown separately (unless they are linked) even when zones are actively using the same media source." \/>' +
				'<\/td>' +
			'<\/tr>' +
		'<\/table>' +
		'<fieldset>' +
			'<legend>Custom zone combinations<\/legend>' +
			'<select id="tidal_connect_alias_list" size="4" style="width:100%" onchange="tidal_connect_alias_list_select()"><\/select> ' +
			'<p style="margin-top:8px; margin-bottom:0px">' +
				'<input type="button" value="Add" onclick="tidal_connect_add_group()" \/>' +
				'<input type="button" value="Remove" onclick="tidal_connect_remove_group()" \/>' +
			'<\/p>' +
		'<\/fieldset>' +
		'<fieldset>' +
			'<table width="100%">' +
				'<tr class="oddRow">' +
					'<td class="label">' +
						'<label>Name<\/label>' +
					'<\/td>' +
					'<td class="field">' +
						'<input type="text" id="tidal_connect_alias_name" style="width:50%" onchange="tidal_connect_settings_edit(1)" \/>' +
					'<\/td>' +
				'<\/tr>' +
				'<tr>' +
					'<td class="label" style="width:20%">' +
						'<label>Zones<\/label>' +
					'<\/td>' +
					'<td class="field" style="width:80%">' +
						'<input type="button" id="tidal_connect_zones_select" style="width:25%" value="Set Zones" onclick="tidal_connect_build_zone_map()" \/>' +
					'<\/td>' +
				'<\/tr>' +
			'<\/table>' +
		'<\/fieldset>' +
	'<\/div>';
}

