<?php
function load_portal_html() {
	$html = <<<_HTML_CODE_
	<!DOCTYPE html>
	<html lang="en">
		<head>
			<meta charset="utf-8">
			<meta name="viewport" content="width=device-width">
			<title>Axium Media Manager WiFi Portal</title>
			<link rel="stylesheet" type="text/css" href="/button.css">
			<link rel="stylesheet" type="text/css" href="/style.css">
			<script type="text/javascript" src="/jquery-1.7.2.min.js"></script>
			<script type="text/javascript" src="/axium_devices.js"></script>
			<script type="text/javascript" src="/axium_core.js"></script>
			<script type="text/javascript" src="portal.js"></script>
		</head>
		<body onload="load()" onpageshow="pageshow()" onpagehide="pagehide()">
			<noscript>
				<p>
					<strong>Javascript must be enabled for this application.</strong>
				</p>
			</noscript>
			<div id='wrapper'>
				<div id='page'>
					<div id='content'>
						<h1 class="title">Wireless Network Connection Setup</h1>
						<div class='entry'>
							<fieldset id='ethernet'>
								<table style='table-layout:fixed'>
									<tr class="wlanCountrySettings">
										<td class="label"><label id="lblWLANCountry">Country Code</label></td>
										<td class="field"><div id="divCountryCode" style="width: 100%;">
											<select id="WLANCountry" name="Country Code" onchange="wlan_country_list_changed()"></select></div>
										</td>
									</tr>
									<tr class="wlanSettings">
										<td class="label"><label id="lblWLANAP">Wireless Network</label></td>
										<td><select id="WLANAP" style="width:100%" onchange="wlan_ap_list_changed(this)"></select><input id="WLANAPCustom" style="width:100%;display:none" disabled onblur="wlan_ap_custom(this)" onkeypress="wlan_ap_custom(this, event)" /></td>
										<td style="text-align:right"><input type='button' id="WLANConnect" style="display:none" value='Connect' onclick='wlanConnect()' /></td>
									</tr>
									<tr class="wlanPasswordSetting" style="display:none">
										<td class="label" style="min-width:33%"><label id="lblWLANPassword">Password</label></td>
										<td style="min-width:40%"><input type="password" id="WLANPassword" style="width:100%" oninput="wlan_password_modified(this)" /></td>
									</tr>
									<tr class="wlanSettingsSave" style="display:none">
										<td class="status"><input type="button" id="btnWLANSettingsSave" value="Save" onclick="saveWLANSettings()" /></td>
										<td class="label">
											<label id="lblWLANSettingsSave" style="display:none">Now connecting to the chosen wireless network.<br>Your device will be disconnected from the amplifier's wireless network and this page will no longer be functional. Check the amplifier for the status of the new connection.</label></td>
									</tr>
								</table>
							</fieldset>
						</div>
					</div>
					<div id="sidebar" style="display:none">
						<ul>
							<li>
								<h2>Network</h2>
								<p id='wifi_settings_info' class="no_border">
									Wireless access points that are in range will be listed in the dropdown list under 'Wireless Network' along with signal strength. Once an appropriate access point has been selected, a field for entering the password will be displayed. The selected access point and password settings are then stored and activated by using the 'Save' button.
								</p>
							</li>
						</ul>
					</div>
					<p style="clear:both"></p>
				</div>
				<div id='footer'>
					<p>&copy; Copyright 2011-<span id='copyrightYear'></span> <a href='http://axiumcontrol.com' target='_parent'>Audio Engineering Ltd.</a> All rights reserved.</p>
				</div>
			</div>
		</body>
	</html>
	_HTML_CODE_;
	echo $html;
	//Send SIGHUP to process, so that the WiFi setup phase can advance. The host amplifier will play/loop audio prompts to guide the user in setup.
	shell_exec("/usr/bin/pkill -HUP AXPI");
}

const countryCodeToFullName = [
	"00" => "World",
	"AD" => "Andorra",
	"AE" => "United Arab Emirates",
	"AF" => "Afghanistan",
	"AG" => "Antigua and Barbuda",
	"AI" => "Anguilla",
	"AL" => "Albania",
	"AM" => "Armenia",
	"AN" => "Netherlands Antilles",
	"AO" => "Angola",
	"AQ" => "Antarctica",
	"AR" => "Argentina",
	"AS" => "American Samoa",
	"AT" => "Austria",
	"AU" => "Australia",
	"AW" => "Aruba",
	"AX" => "Aland Islands",
	"AZ" => "Azerbaijan",
	"BA" => "Bosnia and Herzegovina",
	"BB" => "Barbados",
	"BD" => "Bangladesh",
	"BE" => "Belgium",
	"BF" => "Burkina Faso",
	"BG" => "Bulgaria",
	"BH" => "Bahrain",
	"BI" => "Burundi",
	"BJ" => "Benin",
	"BL" => "Saint Barthelemy",
	"BM" => "Bermuda",
	"BN" => "Brunei Darussalam",
	"BO" => "Bolivia",
	"BR" => "Brazil",
	"BS" => "Bahamas",
	"BT" => "Bhutan",
	"BV" => "Bouvet Island",
	"BW" => "Botswana",
	"BY" => "Belarus",
	"BZ" => "Belize",
	"CA" => "Canada",
	"CC" => "Cocos (Keeling) Islands",
	"CD" => "Congo",
	"CF" => "Central African Republic",
	"CG" => "Congo",
	"CH" => "Switzerland",
	"CI" => "Cote d'Ivoire",
	"CK" => "Cook Islands",
	"CL" => "Chile",
	"CM" => "Cameroon",
	"CN" => "China",
	"CO" => "Colombia",
	"CR" => "Costa Rica",
	"CU" => "Cuba",
	"CV" => "Cape Verde",
	"CX" => "Christmas Island",
	"CY" => "Cyprus",
	"CZ" => "Czech Republic",
	"DE" => "Germany",
	"DJ" => "Djibouti",
	"DK" => "Denmark",
	"DM" => "Dominica",
	"DO" => "Dominican Republic",
	"DZ" => "Algeria",
	"EC" => "Ecuador",
	"EE" => "Estonia",
	"EG" => "Egypt",
	"EH" => "Western Sahara",
	"ER" => "Eritrea",
	"ES" => "Spain",
	"ET" => "Ethiopia",
	"FI" => "Finland",
	"FJ" => "Fiji",
	"FK" => "Falkland Islands",
	"FM" => "Micronesia",
	"FO" => "Faroe Islands",
	"FR" => "France",
	"GA" => "Gabon",
	"GB" => "United Kingdom",
	"GD" => "Grenada",
	"GE" => "Georgia",
	"GF" => "French Guiana",
	"GG" => "Guernsey",
	"GH" => "Ghana",
	"GI" => "Gibraltar",
	"GL" => "Greenland",
	"GM" => "Gambia",
	"GN" => "Guinea",
	"GP" => "Guadeloupe",
	"GQ" => "Equatorial Guinea",
	"GR" => "Greece",
	"GS" => "South Georgia",
	"GT" => "Guatemala",
	"GU" => "Guam",
	"GW" => "Guinea-Bissau",
	"GY" => "Guyana",
	"HK" => "Hong Kong",
	"HM" => "Heard and McDonald Islands",
	"HN" => "Honduras",
	"HR" => "Croatia",
	"HT" => "Haiti",
	"HU" => "Hungary",
	"ID" => "Indonesia",
	"IE" => "Ireland",
	"IL" => "Israel",
	"IM" => "Isle of Man",
	"IN" => "India",
	"IO" => "Chagos Islands",
	"IQ" => "Iraq",
	"IR" => "Iran",
	"IS" => "Iceland",
	"IT" => "Italy",
	"JE" => "Jersey",
	"JM" => "Jamaica",
	"JO" => "Jordan",
	"JP" => "Japan",
	"KE" => "Kenya",
	"KG" => "Kyrgyzstan",
	"KH" => "Cambodia",
	"KI" => "Kiribati",
	"KM" => "Comoros",
	"KN" => "Saint Kitts and Nevis",
	"KP" => "North Korea",
	"KR" => "South Korea",
	"KW" => "Kuwait",
	"KY" => "Cayman Islands",
	"KZ" => "Kazakhstan",
	"LA" => "Laos",
	"LB" => "Lebanon",
	"LC" => "Saint Lucia",
	"LI" => "Liechtenstein",
	"LK" => "Sri Lanka",
	"LR" => "Liberia",
	"LS" => "Lesotho",
	"LT" => "Lithuania",
	"LU" => "Luxembourg",
	"LV" => "Latvia",
	"LY" => "Libyan Arab Jamahiriya",
	"MA" => "Morocco",
	"MC" => "Monaco",
	"MD" => "Moldova",
	"ME" => "Montenegro",
	"MF" => "Saint Martin (French part)",
	"MG" => "Madagascar",
	"MH" => "Marshall Islands",
	"MK" => "Macedonia",
	"ML" => "Mali",
	"MM" => "Myanmar",
	"MN" => "Mongolia",
	"MO" => "Macao",
	"MP" => "Northern Mariana Islands",
	"MQ" => "Martinique",
	"MR" => "Mauritania",
	"MS" => "Montserrat",
	"MT" => "Malta",
	"MU" => "Mauritius",
	"MV" => "Maldives",
	"MW" => "Malawi",
	"MX" => "Mexico",
	"MY" => "Malaysia",
	"MZ" => "Mozambique",
	"NA" => "Namibia",
	"NC" => "New Caledonia",
	"NE" => "Niger",
	"NF" => "Norfolk Island",
	"NG" => "Nigeria",
	"NI" => "Nicaragua",
	"NL" => "Netherlands",
	"NO" => "Norway",
	"NP" => "Nepal",
	"NR" => "Nauru",
	"NU" => "Niue",
	"NZ" => "New Zealand",
	"OM" => "Oman",
	"PA" => "Panama",
	"PE" => "Peru",
	"PF" => "French Polynesia",
	"PG" => "Papua New Guinea",
	"PH" => "Philippines",
	"PK" => "Pakistan",
	"PL" => "Poland",
	"PM" => "Saint Pierre and Miquelon",
	"PN" => "Pitcairn",
	"PR" => "Puerto Rico",
	"PS" => "Palestinian Territory",
	"PT" => "Portugal",
	"PW" => "Palau",
	"PY" => "Paraguay",
	"QA" => "Qatar",
	"RE" => "Reunion",
	"RO" => "Romania",
	"RS" => "Serbia",
	"RU" => "Russian Federation",
	"RW" => "Rwanda",
	"SA" => "Saudi Arabia",
	"SB" => "Solomon Islands",
	"SC" => "Seychelles",
	"SD" => "Sudan",
	"SE" => "Sweden",
	"SG" => "Singapore",
	"SH" => "St. Helena and Dependencies",
	"SI" => "Slovenia",
	"SJ" => "Svalbard and Jan Mayen",
	"SK" => "Slovakia",
	"SL" => "Sierra Leone",
	"SM" => "San Marino",
	"SN" => "Senegal",
	"SO" => "Somalia",
	"SR" => "Suriname",
	"ST" => "Sao Tome and Principe",
	"SV" => "El Salvador",
	"SY" => "Syrian Arab Republic",
	"SZ" => "Swaziland",
	"TC" => "Turks and Caicos Islands",
	"TD" => "Chad",
	"TF" => "French Southern Territories",
	"TG" => "Togo",
	"TH" => "Thailand",
	"TJ" => "Tajikistan",
	"TK" => "Tokelau",
	"TL" => "Timor-Leste",
	"TM" => "Turkmenistan",
	"TN" => "Tunisia",
	"TO" => "Tonga",
	"TR" => "Turkey",
	"TT" => "Trinidad and Tobago",
	"TV" => "Tuvalu",
	"TW" => "Taiwan",
	"TZ" => "Tanzania",
	"UA" => "Ukraine",
	"UG" => "Uganda",
	"UM" => "U.S. Minor Outlying Islands",
	"US" => "United States",
	"UY" => "Uruguay",
	"UZ" => "Uzbekistan",
	"VA" => "Vatican City State",
	"VC" => "St. Vincent and Grenadines",
	"VE" => "Venezuela",
	"VG" => "Virgin Islands, British",
	"VI" => "Virgin Islands, U.S.",
	"VN" => "Viet Nam",
	"VU" => "Vanuatu",
	"WF" => "Wallis and Futuna",
	"WS" => "Samoa",
	"YE" => "Yemen",
	"YT" => "Mayotte",
	"ZA" => "South Africa",
	"ZM" => "Zambia",
	"ZW" => "Zimbabwe"
];

function get_wifi_country_list() {
	$raw_list = shell_exec("/usr/bin/iwinfo wlan0 countrylist|xargs -n1");
	//Every code is duplicated, so ignore every second line. When encountering the * character, then the next
	//code parsed is the currently selected country code.
	$separator = "\r\n";
	$line = strtok($raw_list, $separator);
	if ($line === false)
		return '';
	$selected = null;
	$duplicate = true;

	$select_options = '';
	do {
		if (strcmp($line, "*") === 0) {
			$selected = true;
			goto CONTINUE_STRTOK;
		} else if ($duplicate) {
			$duplicate = false;
			goto CONTINUE_STRTOK;
		} else {
			$duplicate = true;
		}
		
		$select_options .= '<option ';
		if ($selected) {
			$selected = false;
			$select_options .= 'selected ';
		}
		if (!isset(countryCodeToFullName[$line])) {
			$select_options .= 'value="'.$line.'">'.$line.'</option>';
		} else {
			$select_options .= 'value="'.$line.'">'.$line.' - '.countryCodeToFullName[$line].'</option>';
		}
		CONTINUE_STRTOK:
		$line = strtok($separator);
	} while ($line !== false);
	$html = '<select id="WLANCountry" name="Country Code" onchange="wlan_country_list_changed()"><option ';
	if ($selected === null) {
		$html .= 'selected ';
	}
	$html .= 'value="99">driver default</option>'.$select_options.'</select>';
	return $html;
}

function set_country($country) {
	//-a AP mode, -d Disable, -s Station/Client mode, -c Change country
	shell_exec("/usr/bin/sudo /usr/bin/_ax_wifi.sh -c".$country);
}

if (isset($_REQUEST['func'])) {
	switch ($_REQUEST['func']) {
		case "get_wifi_country_list":
			echo get_wifi_country_list();
			break;
		case "set_country":
			if (isset($_POST['data'])) {
				set_country($_POST['data']);
			}
			break;
		default:
			load_portal_html();
			break;
	}
} else {
	load_portal_html();
}
?>
