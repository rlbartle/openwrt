var socket;
var unit_id = undefined;

function wlanConnect() {
	$('.wlanSettings').hide();
	$('.wlanPasswordSetting').hide();
	$('#btnWLANSettingsSave').hide();
	$('#lblWLANSettingsSave').show();
	$('.wlanSettingsSave').show();
	socket.send("42FF" + to_hex_16(unit_id) + "0505\r\n");
}

function saveWLANSettings() {
	$('.wlanSettings').hide();
	$('.wlanPasswordSetting').hide();
	$('#btnWLANSettingsSave').hide();
	$('#lblWLANSettingsSave').show();
	var ssid = $("#WLANAP").val();
	if (ssid) {
		socket.send("42FF" + to_hex_16(unit_id) + "0585\r\n3AFF" + to_hex_16(unit_id) + "090000" + to_hex(ssid.length) + str2hex(ssid) + str2hex($('#WLANPassword').val()) + "00\r\n");
	}
}

function toggleDisplayElements(hideObj, showObj){
	hideObj.disabled = true;
	hideObj.style.display = 'none';
	showObj.disabled = false;
	showObj.style.display = 'inline';
	showObj.focus();
}

function wlan_ap_custom(input, event) {
	// event instanceof FocusEvent
	if (event === undefined || event.keyCode === 13) {
		// previousSibling is "WLANAP"
		toggleDisplayElements(input, input.previousSibling);
		event = null;
	}
	if (!event) {
		var ssid = input.value;
		input.value = null;
		var ap_list = $("#WLANAP");
		ap_list.find('option').each(function(){
			if (this.value == ssid) {
				this.selected = true;
				ap_list.change();
				ssid = null;
				return false;
			}
		});
		
		if (ssid) {
			var option = new Option("^\xa0\xa0\xa0\xa0\xa0" + ssid, ssid, false, true);
			option.customSSID = true;
			ap_list.append(option.outerHTML);
			ap_list.change();
		}
	}
}

function wlan_country_list_changed() {
	var code = $('select#WLANCountry').val();
	jQuery.post("portal.php", { "func": "set_country", "data": code }, function(data) {
		alert("Changes to the Country may take some time to take effect for the list of scanned stations. Try refreshing the page if the expected station is not shown.");
		location.reload();
	});
}

function wlan_ap_list_changed(select) {
	var option;
	if (select.selectedIndex != -1)
		option = select.options[select.selectedIndex];
	if (option && option.value === '___________custom_ssid___________') {
		// nextSibling is "WLANAPCustom"
		var input = select.nextSibling;
		//Mobile Safari hack because it quickly closes the keyboard and blurs the input.
		//To esacpe that fate, a dummy input is used and the proper input is focused afterwards
		//without issue.
		
		// create invisible dummy input to receive the focus first
		var fakeInput = document.createElement('input');
		fakeInput.setAttribute('type', 'text');
		fakeInput.style.position = 'absolute';
		fakeInput.style.opacity = 0;
		fakeInput.style.height = 0;
		fakeInput.style.fontSize = '16px'; // disable auto zoom
		document.body.prepend(fakeInput);
		fakeInput.focus();
		setTimeout(() => {
			fakeInput.remove();
			toggleDisplayElements(select, input);
			input.click();
			input.focus();
		}, 200);
		toggleDisplayElements(select, input);
		select.selectedIndex = -1;
	}

	if (!select.ignoreChangeEvent && option && option.value && !option.defaultSelected) {
		document.getElementById('WLANPassword').placeholder = '';
		$('.wlanPasswordSetting').show();
		$('#WLANConnect').hide();
	} else {
		select.ignoreChangeEvent = undefined;
		if (option && !option.customSSID) {
			document.getElementById('WLANPassword').placeholder = '********';
			$('.wlanPasswordSetting').show();
			$('#WLANConnect').show();
			$('.wlanSettingsSave').hide();
		}
	}
}

function wlan_password_modified(input) {
	input.placeholder = '';
	if ($('.wlanSettingsSave').css('display') == 'none') {
		$('.wlanSettingsSave').show();
		$('#WLANConnect').hide();
	}
}

function get_strength_bars (status) {
	//Some fonts position bar characters at different vertical offsets. (Arial, Helvetica etc..) or don't have the unicode glyphs at all
	//Fonts that work properly include: DejaVu, FreeMono, NotoSansMono but they aren't typically installed on Windows/macOS/iOS systems.
	switch (status & 0x7) {
		case 0: return "____";
		case 1: return "▂___";
		case 2: return "▂▄__";
		case 3: return "▂▄▆_";
		case 4: return "▂▄▆█";
	}
	return "";
}

function command_processing_callback(command, zone, data)
{
	var i;
	var commands;
	//if (command != 0x53 && command != 0x55) {
	//	var fullResponse = "";
	//	fullResponse = to_hex(command);
	//	fullResponse += to_hex(decode_zone(zone));
	//	for (i in data)
	//		fullResponse += to_hex(data[i]);
	//	axium_log("RX: " + fullResponse);
	//}
	try {
		if (data.length >= 1) {
			var tempUID;
			switch (command) {
				case 0xB9:
					// extended device info
					// Check if bit 1 of the flags byte is set to guarantee that the response is from the intended amplifier.
					// This is important for unambiguously getting the unit ID of the amplifier that is serving the web page.
					if (data.length >= 23 && (data[22] & 0x02) != 0) {
						tempUID = ((data[2] << 8) & 0xFF00) | (data[3] & 0xFF);
						if (unit_id === undefined || unit_id !== tempUID) {
							unit_id = tempUID;
							commands = "3AFF" + to_hex_16(unit_id) + "8A00\r\n";
							commands += "3AFF" + to_hex_16(unit_id) + "8900\r\n";
							commands += "39FF" + to_hex_16(unit_id) + "\r\n";
							socket.send (commands);
						}
					}
					break;
				case 0x3A:
					// network settings info
					tempUID = ((data[0] << 8) & 0xFF00) | (data[1] & 0xFF);
					if (unit_id == tempUID) {
						var type = data[2];
						switch (type) {
							case 9 :	// wlan settings
							case 10 :	// wlan AP list
								if (data.length >= 4) {
									data = data.slice(4);
									var ap_list = $("#WLANAP");
									var default_opt;
									if (type == 10) {
										ap_list.empty();
										default_opt = new Option("-- select wireless access point --", "", true, true);
										default_opt.style.display = "none";
										default_opt.disabled = true;
										default_opt.hidden = true;
										default_opt.customSSID = true;
										ap_list.append(default_opt.outerHTML);
										var option = new Option("-- enter custom SSID entry --", "___________custom_ssid___________");
										option.customSSID = true;
										ap_list.append(option.outerHTML);
									} else {
										ap_list.find('option').each(function(){
											if (this.value == "") {
												default_opt = this;
												return false;
											}
										});
									}
									while (data.length > 0) {
										var status = data[0];
										var len = data[1];
										var ssid = decode_utf8_array(data, 2, len + 2);
										data = data.slice(len + 2);

										if (ssid !== "") {
											var display_text = get_strength_bars(status) + " " + ssid;
											if (status & 0x08) //is connected
												display_text = "* " + display_text;
											if (type == 9) {
												//the wlan settings command likely has an existing
												//matching option from the AP list command.
												ap_list.find('option').each(function(){
													if (this.value == ssid) {
														this.text = display_text;
														this.selected = true;
														this.defaultSelected = true;
														if (default_opt) default_opt.defaultSelected = false;
														display_text = null;
														return false;
													}
												});
											}

											if (len > 0 && display_text) {
												if ((status & 0x08) && default_opt)
													default_opt.selected = false;
												var option = new Option(display_text, ssid, false, status & 0x08);
												ap_list.append(option.outerHTML);
											}
											if (type == 9) {
												ap_list[0].ignoreChangeEvent = true;
												ap_list.val(ssid).change();
												break;
											}
										}
									}
								}
								break;
						}
					}
					break;
				case 0x40 :		// message report: just display with alert and ignore message type for now
					if (data.length > 1)
						alert (decode_utf8_array (data.slice (1)));
					break;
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
}	// command_processing_callback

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
			socket.send("39FF\r\n");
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
	$("span#copyrightYear").text(getYear());

	if (!window.console) console = { log: function () { } };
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

function load()
{
	jQuery.post("portal.php", { "func": "get_wifi_country_list" }, function(data) {
		$('#divCountryCode').html(data);
	});
}
