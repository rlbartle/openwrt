var socket;
var unit_id;
var dev_type;
var devNetName = "";
var more_devices = new Array();
var num_devices_shown = 0;
var timer = null;

function saveTimezone() {
	var timezone = $('select#stbSysTimezone').val();
	jQuery.post("timezone.php", { "func": "set_timezone", "data": timezone }, function(data) {
		//alert(data);
	});
}

function is_dhcp()
{
	var selObj = $('#ethernetDhcp')[0];
	if (selObj === null)
		return;

	var selIndex = selObj.selectedIndex;
	var selValue = selObj.options[selIndex].value;

	return (selValue == "true");
}

function networkConnectionTypeChanged(e) {
	if (is_dhcp()) {
		// DHCP selected
		$('.StaticIp').hide();
	}
	else {
		if (e !== null) {
			// User has selected "Static"
			var msg = 'The use of static IP addresses is discouraged.\n\n' +
				'Incorrect settings may result in loss of control of the device on the network and via this application. Possible problems include:\n\n' +
				'1. Address conflicts with other devices using static IP addresses.\n\n' +
				'2. Address conflict with the DHCP address pool. This means that a device may at some future time be assigned an address, which conflicts with the static IP address.\n\n' +
				'3. Incorrect address subnet. In this case it may be impossible for any other device on the network to communicate with the device using the static IP address.\n\n' +
				'Such problems can occur even after installation if the network router is replaced or its settings are changed. ' +
				'If fixed IP addresses are required, it is preferable to assign fixed addresses in the network router using address reservation.\n\n' +
				'Are you sure a static IP address is required?';
			if (confirm(msg)) {
				// User really wants to use static
				$('.StaticIp').fadeIn();
			}
			else {
				// Change back to DHCP. Using $('select#ethernetDhcp').val("false") doesn't seem to work.
				document.getElementById('DHCPSelectStatic').selected = false;
				document.getElementById('DHCPSelectDHCP').selected = true;
				$('.StaticIp').hide();
			}
		}
		else {
			// "Static" is currently selected.
			$('.StaticIp').show();
		}
	}
}

function devNameValidate(str) {
	var nameValidate = /[^a-z0-9(-_)]/;
	return (!nameValidate.test($('input#devInfoNameField').val()) && $('input#devInfoNameField').val().length > 0) ? true : false;
}

function get_save_cancel_buttons(func) {
	return "&nbsp;<input type='button' value='OK' onclick='save" + func + "();' \/> <input type='button' value='Cancel' onclick='cancelEdit" + func + "();' \/>";
}

function saveNetworkName() {
	devNetName = $('input#devInfoNameField').val();
	socket.send("3AFF" + to_hex_16(unit_id) + "01" + str2hex(devNetName) + "\r\n");
	$('#devInfoNameStatus').html('');
}

function cancelEditNetworkName() {
	$('input#devInfoNameField').val(devNetName);
	$('#devInfoNameStatus').html('');
}

function cancelEditWLANSettings() {
	var WLANPassword = $('#WLANPassword');
	WLANPassword.val('');
	var ap_list = $("#WLANAP");
	var results = ap_list.find(':selected');
	if (results.length === 0 || !results[0].defaultSelected) {
		$('.wlanPasswordSetting').hide();
		ap_list.find('option').each(function(){
			if (this.defaultSelected) {
				this.selected = true;
				ap_list[0].ignoreChangeEvent = true;
				ap_list.change();
				return false;
			}
		});
	} else {
		WLANPassword[0].placeholder = '********';
	}
	$('#WLANSettingsConfirm').html('');
	socket.send("3AFF" + to_hex_16(unit_id) + "8900\r\n");
}

function saveWLANSettings() {
	var WLANPassword = $('#WLANPassword');
	var ssid = $("#WLANAP").val();
	if (ssid)
		socket.send("3AFF" + to_hex_16(unit_id) + "090000" + to_hex(ssid.length) + str2hex(ssid) + str2hex(WLANPassword.val()) + "00\r\n");
	WLANPassword.val('');
	$('.wlanPasswordSetting').hide();
	$('#WLANSettingsConfirm').html('');
}

function toggleDisplayElements(hideObj, showObj){
	hideObj.disabled = true;
	hideObj.style.display = 'none';
	showObj.disabled = false;
	showObj.style.display = 'inline';
	showObj.focus();
}

function wlan_ap_custom(input, event) {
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
		$('#WLANSettingsConfirm').html(get_save_cancel_buttons('WLANSettings'));
	} else {
		select.ignoreChangeEvent = undefined;
		if (option && !option.customSSID) {
			document.getElementById('WLANPassword').placeholder = '********';
			$('.wlanPasswordSetting').show();
			$('#WLANSettingsConfirm').html('');
		}
	}
}

function wlan_password_modified(input) {
	var wlanSettingsConfirm = $('#WLANSettingsConfirm');
	input.placeholder = '';
	if (wlanSettingsConfirm.children().length == 0) {
		wlanSettingsConfirm.html(get_save_cancel_buttons('WLANSettings'));
	}
}

function clearIPSettingsStatus() {
	$('#IPSettingsStatus').html('');
	$('#tbIpStatus').html('');
	$('#tbGatewayStatus').html('');
	$('#tbDns1Status').html('');
}

function saveIPSettings() {
	var dhcp = ($('select#ethernetDhcp').val() === "true");
	var flags = dhcp ? 0x02 : 0x03;
	var tbIp = $('input#tbIp').val();
	var tbSubnet = $('select#netSubnet').val();
	var tbGateway = $('input#tbGateway').val();
	var tbDns1 = $('input#tbDns1').val();
	socket.send("3AFF" + to_hex_16(unit_id) + "03" + to_hex(flags) + IP2H(tbIp) + IP2H(tbSubnet) +
		IP2H(tbDns1) + IP2H(tbGateway) + "\r\n");
	clearIPSettingsStatus();
	if (!is_ip6_addr(window.top.location.hostname)) {	// Check for literal IPv6 address.
		// Not using a literal IPv6 address. (If an IPv6 connection is used then the IPv4 settings do not require any redirection/reloading.)
		if (!dhcp) {
			// Navigate to the new static IP address because this page isn't going to work anymore.
			var hostAddress = tbIp;
			if (isInternalAMM(dev_type)) {
				hostAddress += ":8080";
			}
			setTimeout(function(){window.top.location.href = "http://" + hostAddress + "/config"},2000);
		}
		else {
			// If changing from a static IP address back to DHCP then it would be nice to navigate to the new DHCP assigned IP
			// address but this is not possible because we don't know what it will be. The amp's network name could be used
			// instead but this is problematic as (1), it doesn't work in Android and only works in iOS if '.local' is appended
			// and (2), the name might be cached with a static IP address that is now invalid.
		}
	}
}

function cancelEditIPSettings() {
	// Re-fetch the settings from the device
	socket.send("3AFF" + to_hex_16(unit_id) + "83\r\n");
	clearIPSettingsStatus();
}

function ipValidate(ipStr) {
	var ipValidRegex = /^(([0-9]|[1-9][0-9]|1[0-9]{2}|2[0-4][0-9]|25[0-5])\.){3}([0-9]|[1-9][0-9]|1[0-9]{2}|2[0-4][0-9]|25[0-4])$/;
	if (ipValidRegex.test(ipStr)) {
		// 0.0.0.0 is not valid
		return (ipStr != "0.0.0.0");
	}
	return false;
}

function editIPSetting(ipStr, statusField, sItem) {
	if (ipValidate(ipStr)) {
		$('#' + statusField).html('Valid ' + sItem);
		$('#IPSettingsStatus').html(get_save_cancel_buttons('IPSettings'));
	}
	else
		$('#' + statusField).html('Invalid ' + sItem);
}

function netSubnetChange()
{
	$('#IPSettingsStatus').html(get_save_cancel_buttons('IPSettings'));
}

function hasZoneHostSupport(kindID) {
	switch (kindID) {
		case 0x00 : return true;	// amplifier device
		case 0x01 : return false;	// keypad device
		case 0x02 : return false;	// remote control device
		case 0x03 : return false;	// video matrix device
		case 0x04 : return false;	// media server device (zones support disabled for now)
		case 0x05 : return true;	// virtual zone host device
		default : return false;
	}
}

function update_element(element_name, html) {
	var item = document.getElementById(element_name);
	item.innerHTML = html;
}

function OtherDevice(device_id, device_type)
{
	this.device_id = device_id;
	this.device_type = device_type;
	this.name = null;
	this.ip_addr = null;
	this.ip6_addr = null;
	this.shown = false;

	this.type_name = function() {
		return getAxiumModelName(this.device_type);
	};

	this.show_ip6 = function() {
		// Show the IPv6 address of the device if there is one and it looks like this page was loaded using an IPv6 address.
		return is_ip6_addr(window.location.hostname) && this.ip6_addr != null;
	};

	this.ip_addr_string = function(url_format) {
		return this.show_ip6() ? get_ip6_addr_str(this.ip6_addr, 0, url_format) : get_ip4_addr_str(this.ip_addr, 0);
	};

	this.show = function() {
		if (this.name != null && this.ip_addr != null && !this.shown) {
			//virtual zone hosts are not standalone - so don't show configure option
			var no_configure = isVirtualZoneHost(this.device_type);
			var html = "<tr " + ((++num_devices_shown % 2 == 1) ? "class='oddRow'" : "") + ">";
			html += "<td class='label' style='width: 33%;'><label>" + this.type_name() + "<\/label><\/td>";
			html += "<td class='field' style='word-wrap:break-word;";
			if (this.show_ip6())
				html += "letter-spacing:-0.8px;";
			html += "'>" + this.ip_addr_string(false) + "<\/td>";
			html += "<td class='field'" + (no_configure ? " colspan='2'" : "") + ">&quot;" + this.name + "&quot;<\/td>";
			if (!no_configure) {
				html += "<td class='field' style='width:80px;'><input type='button' value='Configure' onclick='open_device(" + this.device_id + ");' \/><\/td>";
			}
			html += "<\/tr>";
			$('table#table_more_devices').append(html);
			this.shown = true;
			$('fieldset#more_devices').show();
		}
	};
}

function get_device(device_id)
{
	for (var i = 0; i < more_devices.length; i++) {
		var device = more_devices[i];
		if (device.device_id == device_id)
			return device;
	}
}

function open_device(device_id)
{
	var device = get_device(device_id);
	if (device !== undefined) {
		// Navigate to the device in the parent window. Note window.parent is the same as window if there is no parent.
		var hostAddress = device.ip_addr_string(true);
		if (isInternalAMM(device.device_type)) {
			hostAddress += ":8080";
		}
		var url = "http://" + hostAddress + "/config";
		if (!window.parent.open(url, "_blank"))
			window.parent.location = url;	// backup method in case popups are blocked
	}
}

function get_strength_bars (status) {
	switch (status & 0x7) {
		case 0: return "____";
		case 1: return "▂___";
		case 2: return "▂▄__";
		case 3: return "▂▄▆_";
		case 4: return "▂▄▆█";
	}
	return "";
}

function get_comparable_version (major_version, minor_version, micro_version, beta_version)
{
	var ver = (major_version << 24) | (minor_version << 16) | (micro_version << 8);
	if (beta_version != 0) {
		// Non-zero beta value. This is a pre-release version which must be considered less than the release
		// version where the beta value is zero.
		ver -= 0x100;	// Make this version seem like a newer version of the previous release version
		ver |= beta_version;
	}
	return ver;
}

var firmware_update_url;

function start_firmware_update()
{
	if (confirm("Updating the firmware. Are you sure?")) {
		socket.send("15FF" + to_hex_16(unit_id) + "80" + firmware_update_url + "\r\n");
		document.getElementById("firmwareUpdateBtn").style.display = "none";
		document.getElementById("firmwareUpdateInfo").style.display = "inline";
		update_element("firmwareUpdateInfo", "Loading: 0% complete...");
		document.getElementById("firmwareUpdateInfo").style.color = "white";
	}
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
				case 0x15 :
					// Firmware update info
					if (data.length >= 3) {
						tempUID = ((data[0] << 8) & 0xFF00) | (data[1] & 0xFF);
						if (unit_id == tempUID) {
							switch (data[2]) {
								case 0x00 :
									// downloading
									if (data.length >= 4)
										update_element("firmwareUpdateInfo", "Loading: " + data[3] + "% complete...");
									break;
								case 0x01 :
									// success
									update_element("firmwareUpdateInfo", "Update successful, rebooting...");
									document.getElementById("firmwareUpdateInfo").style.color = "greenyellow";
									setTimeout(function(){location.reload();},35000);
									break;
								case 0x02 :
									// failure
									update_element("firmwareUpdateInfo", decode_utf8_array(data.slice(3)));
									document.getElementById("firmwareUpdateInfo").style.color = "orange";
									break;
								case 0x03 :
									// firmware update info
									if (data.length >= 11) {
										firmware_update_url = "";
										if (get_comparable_version (data[3], data[4], data[5], data[6]) >
												get_comparable_version (data[7], data[8], data[9], data[10]))
										{
											for (i = 11; i < data.length; i++)
												firmware_update_url += to_hex(data[i]);
											var s_update_version = data[3] + "." + data[4] + "." + data[5];
											if (data[6] != 0)	// beta
												s_update_version += " beta " + data[6];
											var e = document.getElementById("firmwareUpdateBtn");
											e.value = "Firmware update (" + s_update_version + ")";
											e.style.display = "inline";
										}
									}
									break;
							}
						}
					}
					break;
				case 0xB9:
					// extended device info
					// Check if bit 1 of the flags byte is set to guarantee that the response is from the intended amplifier.
					// This is important for unambiguously getting the unit ID of the amplifier that is serving the web page.
					if (data.length >= 23 && (data[22] & 0x02) != 0) {
						tempUID = ((data[2] << 8) & 0xFF00) | (data[3] & 0xFF);
						if (unit_id === undefined || unit_id !== tempUID) {
							unit_id = tempUID;
							sessionStorage.setItem ("unit_id", unit_id);
							update_element("devInfoIDField", ((data[0] << 24) | (data[1] << 16) | (data[2] << 8) | data[3]) >>> 0);
							commands = "3AFF" + to_hex_16(unit_id) + "81\r\n";
							//commands += "3AFF" + to_hex_16(unit_id) + "82\r\n";
							commands += "3AFF" + to_hex_16(unit_id) + "83\r\n";
							//commands += "3AFF" + to_hex_16(unit_id) + "84\r\n";
							commands += "39FF" + to_hex_16(unit_id) + "\r\n";
							commands += "41FF00\r\n";
							commands += "14FF06\r\n";	// Get all devices in system
							if (firmware_update_url === undefined)	// only check once per page load
								commands += "15FF" + to_hex_16(unit_id) + "83\r\n";
							socket.send (commands);
							setTimeout(poll_temperature, 30000);
						}
						var version = data[4] + "." + data[5];
						if (data.length >= 24)
							version += "." + data[23];
						if (data[6] !== 0)
							version += " beta " + data[6];
						update_element("devInfoFWField", version);
						if (data[7] > 127)
							data[7] -= 256;
						if (data[8] > 127)
							data[8] -= 256;
						$("span#devInfoTempField").html(data[7] + "&deg;C (peak " + data[8] + "&deg;C)");
						$("span#devInfoTempField").prop("class", (data[7] >= 80 ? "hot_temp" : "normal_temp"));
						if (data[21] != 255)
							update_element ("devInfoManufactureDateField", data[21] + "/" + data[20] + "/" + (data[19] + 2000));
						update_element("devInfoMACField", to_hex(data[13]) + ":" + to_hex(data[14]) + ":" + to_hex(data[15]) + ":" +
							to_hex(data[16]) + ":" + to_hex(data[17]) + ":" + to_hex(data[18]));
						//document.getElementById("log_hyperlink").style.display = (data[9] + data[10] + data[11] + data[12] != 0) ? "inline" : "none";
					}
					break;
				case 0x3A:
					// network settings info
					tempUID = ((data[0] << 8) & 0xFF00) | (data[1] & 0xFF);
					if (unit_id == tempUID) {
						var type = data[2];
						switch (type) {
							case 1:
								devNetName = "";
								for (i = 3; i < data.length; i++)
									devNetName += itoa(data[i]);
								$('input#devInfoNameField').val(devNetName);
								devNameValidate();
								break;
							case 3:
								var flags = d2h(data[3]);
								var DHCP = flags & 1;
								if (DHCP === 0)
									DHCP = 0;
								else
									DHCP = 1;
								(DHCP === 1) ? $('select#ethernetDhcp').val("false") : $('select#ethernetDhcp').val("true");
								networkConnectionTypeChanged(null);
								var timeSrvrEnabled = flags & 2;
								if (timeSrvrEnabled === 0)
									timeSrvrEnabled = 0;
								else
									timeSrvrEnabled = 1;
								var ipAddress = "";
								var subNet = "";
								var DNS = "";
								var router = "";
								ipAddress = get_ip4_addr_str(data, 4);
								subNet = get_ip4_addr_str(data, 8);
								DNS = get_ip4_addr_str(data, 12);
								router = get_ip4_addr_str(data, 16);
								var ipAddressInfo = ipAddress;
								i = 0;	// get cidr block from subnet data
								while (i < 32 && (data[8+(i>>3)]&(0x80>>(i&7))) != 0)
									i++;
								ipAddressInfo += "/" + i;
								data = data.slice(20);
								while (data.length >= 17) {
									ipAddressInfo += "<br>";
									ipAddressInfo += get_ip6_addr_str(data, 0);
									ipAddressInfo += "/" + data[16];
									data = data.slice(17);
								}
								$('span#devInfoIPAddressField').html(ipAddressInfo);
								$('span#ethernetDhcpLegendIP').html(" - " + ipAddress);
								$('input#tbIp').val(ipAddress);
								$('select#netSubnet').val(subNet);
								$('input#tbGateway').val(router);
								$('input#tbDns1').val(DNS);
								break;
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
					else {
						// Other devices
						var device = get_device(tempUID);
						if (device !== undefined) {
							if (data[2] == 0x01) { 	// network name
								device.name = decode_utf8_array(data.slice(3));
								device.show();
							}
							else if (data[2] == 0x03) {	// IP address
								device.ip_addr = data.slice(4, 8);
								if (data.length >= 36)
									device.ip6_addr = data.slice(20, 36);
								device.show();
							}
						}
					}
					break;
				case 0xC1: {
					if (!timer) {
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
							if (socket)
								socket.send("41FF00\r\n");
						}, null, null);
					}

					//socket.send("41FF01\r\n");
					var hours = Number(data[0]);
					var minutes = Number(data[1]);
					var seconds = Number(data[2]);

					var utc_time = (data[3] & 0x10) !== 0;
					var monthAsNum = Number(data[5]) - 1;
					var day = Number(data[4]);
					var year = 2000 + Number(data[6]);

					var date = new Date(year, monthAsNum, day, hours, minutes, seconds);
					if (utc_time) {
						//Show in local timezone..
						date.setHours(date.getHours() - (date.getTimezoneOffset() / 60));
						date.setMinutes(date.getMinutes() - (date.getTimezoneOffset() % 60));
					}
					update_element("timeString", date.toLocaleString('en-GB'));// British English uses day-month-year order and 24-hour time without AM/PM (Chrome defaults otherwise to en-US)
					break;
				}
				case 0x94:
					// 94 FF cc vv tt uuuu [zz[..]]
					// cc: device class (00 = amp, 04 = media server, 05 - virtual zone host)
					// vv: major fw version
					// tt: device type code
					// uuuu: 16 bit unit ID
					// zz: zones (if device class = 0)
					if (data.length < 5)
						break;
					commands = "";
					var devType = Number((data[0] << 8) + data[2]);
					tempUID = ((data[3] << 8) & 0xFF00) | (data[4] & 0xFF);
					//console.log(tempUID + " | " + unit_id);
					if (tempUID === unit_id) {
						// Host device: only do the following if the device type has not already been set so that queries are not sent unnecessarily.
						if (dev_type === undefined || dev_type != devType) {
							dev_type = devType;
							sessionStorage.setItem ("device_type", dev_type);
							var capabilities = get_capabilities(dev_type);
							if (zone != 0xFF && zone >= 0xF0)
								sessionStorage.setItem ("device_amm_zone", zone);
							if (capabilities.has_wifi) {
								$('.wlanSettings').show();
								$('p#wifi_settings_info').css('display','block');
								commands += "3AFF" + to_hex_16(unit_id) + "8A00\r\n";
								commands += "3AFF" + to_hex_16(unit_id) + "8900\r\n";
							}
							else {
								$('.wlanSettings').hide();
								$('p#wifi_settings_info').css('display','none');
							}
							commands += "43FF" + to_hex_16(unit_id) + "0F84\r\n";	// scheduled reboot
							commands += "43FF" + to_hex_16(unit_id) + "1084\r\n";	// operation mode
							commands += "43FF" + to_hex_16(unit_id) + "1484\r\n";	// Axium comms protocol mode
							if (isInternalAMM(dev_type)) {
								$('#operation_mode_slave1').remove();
								$('#operation_mode_slave2').remove();
								$('#operation_mode_slave3').remove();
							} else {
								$('#operation_mode_internal').remove();
							}
							/*if (getFeatureUnlockAvail(dev_type))
								$('#FeatureUnlockRow').show();
								commands += "64FF\r\n";
							}*/
							$('span#devInfoTypeField').text(getAxiumModelName(dev_type, true));
						}
					}
					else {
						// Other devices
						if (hasZoneHostSupport(data[0]) || (zone >= 0xF0 && zone <= 0xF4 && !isInternalAMM(devType))) {
							if (get_device(tempUID) === undefined) {
								more_devices.push(new OtherDevice(tempUID, devType));
								// Request network name and IP address of the device
								commands += "3AFF" + to_hex_16(tempUID) + "81\r\n3AFF" + to_hex_16(tempUID) + "83\r\n";
							}
						}
					}
					if (commands != "")
						socket.send (commands);
					break;
				case 0x64 :
					if (data.length >= 2) {
						var code = (data[0] << 8) | data[1];
						$('input#devFeatureUnlockCodeField').val(code !== 0 ? code : "");
						document.getElementById("devFeatureUnlockCodeField").style.fontStyle = "inherit";
						document.getElementById("devFeatureUnlockCodeField").style.color = "inherit";
					}
					break;
				case 0x40 :	// message report: just display with alert and ignore message type for now
					if (data.length > 1)
						alert (decode_utf8_array (data.slice (1)));
					break;
				case 0x43 :
					if (data.length > 4 && unit_id == ((data[0] << 8) & 0xFF00) | (data[1] & 0xFF)) {
						if (data[3] == 0x04) {	// set parameter command
							if (data[2] == 0x0F) {
								// scheduled reboot
								$('input#scheduled_reboot').prop('checked', (data[4] & 0x01) !== 0);
							} else if (data[2] == 0x10) {
								// operation mode
								$('select#operation_mode').val((data[4] | 0x80).toString());
								$('input#operation_mode_auto').prop('checked', (data[4] & 0x80) === 0);
							} else if (data[2] == 0x14) {
								// Axium comms protocol mode
								$('select#axium_comms_protocol').val((data[4]).toString());
							}
						}
					}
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

function operation_mode_changed(select) {
	var option;
	if (select.selectedIndex != -1)
		option = select.options[select.selectedIndex];
	if (option) {
		var value = parseInt(option.value);
		if ($('input#operation_mode_auto').prop('checked'))
			value &= 0x7F;
		socket.send("43FF" + to_hex_16(unit_id) + "1004" + to_hex(value) + "\r\n");
	}
}

function operation_mode_auto_click()
{
	var value = parseInt($('select#operation_mode').val());
	if ($('input#operation_mode_auto').prop('checked'))
		value &= 0x7F;
	socket.send("43FF" + to_hex_16(unit_id) + "1004" + to_hex(value) + "\r\n");
}

function axium_comms_protocol_changed(select) {
	var option;
	if (select.selectedIndex != -1)
		option = select.options[select.selectedIndex];
	if (option) {
		socket.send("43FF" + to_hex_16(unit_id) + "1404" + to_hex(parseInt(option.value)) + "\r\n");
	}
}

function scheduled_reboot_click()
{
	socket.send("43FF" + to_hex_16(unit_id) + "0F04" + to_hex($('input#scheduled_reboot').prop('checked') ? 1 : 0) + "\r\n");
}

function unlock_code_apply()
{
	var code = $('input#devFeatureUnlockCodeField').val();
	socket.send("64FF" + to_hex_16(code) + "\r\n");
}

function unlock_code_edit()
{
	document.getElementById("devFeatureUnlockCodeField").style.fontStyle = "italic";
	document.getElementById("devFeatureUnlockCodeField").style.color = "orange";
}

function poll_temperature() {
	if (socket) socket.send("39FF" + to_hex_16(unit_id) + "\r\n");
	setTimeout(poll_temperature, 30000);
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
			unit_id = undefined;
			socket.send("39FE\r\n");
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
	$('#ethernetDhcp').bind('change', networkConnectionTypeChanged);
	networkConnectionTypeChanged(null);
	//$('input#devInfoNameField').change(devNameValidate());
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
	if (get_querystring_parameter("hide_menu") != null)
		document.getElementById("menu").style.display = "none";

	jQuery.post("timezone.php", { "func": "load_timezone_data" }, function(data) {
		$('#divTimezone').html(data);
	});
// 	.fail(function() {
// 		//alert("error");
// 	}).always(function() {
// 		//alert("finished");
// 	});
}
