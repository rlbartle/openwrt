var socket;
var socket_log = null;
var unitID = null;

var getShortDateFormat = (function()
{
	// It would be better if the Date object would have a function for converting to the short
	// date format specific to the user's locale. toLocaleDateString only uses the long format
	// and Chrome only supports American regardless of user settings.
	var pattern = "dd/MM/yy hh:mm:ss";

	// main getShortDateFormat function
	return function (date) {
		var month, day, year, hour, minute, second;
		return pattern.replace('yyyy', year=''+date.getFullYear())
			.replace('yy', year.substring(2))
			.replace('MM', zeroPad(month=date.getMonth()+1))	// month is 0..11
			.replace('M', month)
			.replace('dd', zeroPad(day=date.getDate()))
			.replace('d', day)
			.replace('hh', zeroPad(hour=date.getHours()))
			.replace('h', hour)
			.replace('mm', zeroPad(minute=date.getMinutes()))
			.replace('m', minute)
			.replace('ss', zeroPad(second=date.getSeconds()))
			.replace('s', second);
	};

	// zero-pad up to 2 digits
	function zeroPad (n) { return (+n < 10 ? '0' : '') + n; }

})();

function get_str_param (event_parameter)
{
	var s = "";
	if (event_parameter !== null) {
		while (event_parameter & 0xFF) {
			s = s + String.fromCharCode(event_parameter & 0xFF);
			event_parameter >>>= 8;
		}
	}
	return s;
}

function in_range(v, low, high) {
	return v >= low && v <= high;
}

function command_processing_callback (command, zone, data)
{
	try {
		switch (command) {
			case 0x40 :		// message report: just display with alert and ignore message type for now
				if (data.length > 1)
					alert (decode_utf8_array (data.slice (1)));
				break;
		}
	}
	catch (err) {
		alert("command_processing_callback: " + err.message);
	}
}	// command_processing_callback

function begin_comms()
{
	try {
		if (socket) {
			socket.onclose = null;
			socket.close;
		}
		socket = new WebSocket(axium_websocket_url(), "command.axiumcontrol.com");
		socket.onmessage = function(event) {
			process_axium_command (event.data, command_processing_callback);
		};
		socket.onclose = function(event) {
			socket = null;
			setTimeout (begin_comms, 3000);
		};
		unitID = sessionStorage.getItem ("unit_id");
		if (!unitID) window.location = "/config";
		else unitID = parseInt(unitID);
	}
	catch (err) {
		alert("begin_comms: " + err.message);
	}
}

function begin_log()
{
	if (socket_log === null) {
		socket_log = new WebSocket(axium_websocket_url(), "log.axiumcontrol.com");
		socket_log.onmessage = function(event) {
			var s = event.data;
			if (s !== "") {
				s.replace(/\r\n/g, "\n");
				s.replace(/\n/g, "\r\n");
				var textarea = document.getElementById("log_window");
				textarea.value += s;
				textarea.scrollTop = textarea.scrollHeight;
			}
		};
		socket_log.onclose = function(event) {
			socket_log = null;
			setTimeout (begin_log, 3000);
		};
	}
}

function load()
{
	if (get_querystring_parameter("hide_menu") != null)
		document.getElementById("menu").style.display = "none";

	if (!window.console) console = { log: function () { } };
	try {
		setTimeout(function() {
			begin_comms();
			begin_log();
		}, 50);
		var date = new Date();
		document.getElementById("copyrightYear").innerHTML = date.getFullYear();
	}
	catch (err) {
		alert("load: " + err.message);
	}
}	// load

function DateIncDays(date, value) {
	return new Date(date.getFullYear(),date.getMonth(),date.getDate() + ("string" == typeof value ? parseInt(value, 10) : value))
}

function DateSetTime(date, hours, minutes) {
	//new Date(year, monthIndex [, day [, hours [, minutes [, seconds [, milliseconds]]]]])
	return new Date(date.getFullYear(),date.getMonth(),date.getDate(),("string" == typeof hours ? parseInt(hours, 10) : hours),("string" == typeof minutes ? parseInt(minutes, 10) : minutes));
}

function pageshow()
{
	if (socket === null)
		begin_comms();
	begin_log();

//	 var startOfDay = DateSetTime(new Date(), 0, 0);
//	 var endOfDay = DateSetTime(startOfDay, 23, 59);

// 	var calendar_from = flatpickr(document.getElementById("calendar_from"), {
// 		enableTime: true,
// 		time_24hr: true,
// 		dateFormat: "Y-m-d H:i",
// 		defaultDate: startOfDay,
// 		maxDate: endOfDay,
// 		minDate: DateIncDays(startOfDay, -365) // 1 year in the past
// 	});

// 	var calendar_until = flatpickr(document.getElementById("calendar_until"), {
// 		enableTime: true,
// 		time_24hr: true,
// 		dateFormat: "Y-m-d H:i",
// 		defaultDate: endOfDay,
// 		maxDate: endOfDay,
// 		minDate: DateIncDays(startOfDay, -365) // 1 year in the past
// 	});
}

function pagehide()
{
	if (socket_log) {
		socket_log.onclose = null;
		socket_log.close();
		socket_log = null;
	}
}

function clear_log()
{
	document.getElementById("log_window").value = "";
	// undocumented command to clear entire strored log. unlike the amplifier, the amm
	// does not delete the stored logs as soon as they are sent. rather when the system logging
	// management has rotated logs either from age or log file size.
	socket.send ("65FF" + to_hex_16 (unitID) + "05\r\n");
}

function copy_element(el)
{
	// -- notice -- ignore chrome warning about deprecation of userAgent. In future versions userAgent will show
	// limited and inaccurate data due to privacy concerns. The replacement is navigator.userAgentData, but that
	// is only available in secure contexts making it pretty much useless for basic web apps on local networks.
	// Safari as the major browser on iOS, doesn't have a roadmap for implementation so hopefully this will keep
	// working for some time yet. --03/02/2022
	if (navigator.userAgent.match(/ipad|ipod|iphone/i)) {
		// from https://stackoverflow.com/questions/34045777/copy-to-clipboard-using-javascript-in-ios
		el.contentEditable = true;
		el.readOnly = false;
		var range = document.createRange();
		range.selectNodeContents(el);
		var sel = window.getSelection();
		sel.removeAllRanges();
		sel.addRange(range);
		el.setSelectionRange(0, 999999);
		document.execCommand("copy");
		el.contentEditable = false;
		el.readOnly = true;
	}
	else {
		// from https://www.w3schools.com/howto/howto_js_copy_clipboard.asp
		el.select();
		document.execCommand("copy");
	}
	el.blur();
}

function copy_log()
{
	copy_element (document.getElementById("log_window"));
	alert("The log has been copied to the clipboard so it can be pasted into the appropriate application, e.g. email.");
}

function download_file(filename)
{
	var conn = get_connection();
	conn.open ("GET", axium_comms_url(filename), true);
	conn.withCredentials = true;
	conn.responseType = "blob";
	conn.onload = function(e) {
		if (this.status == 200 && this.response.size > 0) {
			var blob = new Blob([this.response], {type: 'application/octet-stream'});
			var link = document.createElement('a');
			link.style = "display: none";
			//document.body.appendChild(a);
			link.href = window.URL.createObjectURL(blob);
			link.download=filename;
			link.click();
			window.URL.revokeObjectURL(link.href);
			//document.body.removeChild(link);
		}
	};
	conn.send(null);
}

function log_resources()
{
	// undocumented command to log resource usage
	socket.send ("65FF" + to_hex_16 (unitID) + "00\r\n");
}

function restore_defaults()
{
	if (window.confirm("This will permanently delete the current settings. Are you sure?")) {
		socket.send ("42FF" + to_hex_16 (unitID) + "0355AA\r\n");
		window.alert("Default settings restored.");
	}
}

function reboot()
{
	if (window.confirm("Reboot the media manager. Are you sure?")) {
		if (socket_log) {
			socket_log.close();
			socket_log = null;
		}
		socket.send ("42FF" + to_hex_16 (unitID) + "0455AA\r\n");
		socket.onclose = null;
		socket.close();
		socket = null;
		setTimeout(function() {
			begin_comms();
			begin_log();
			document.getElementById("reboot_status").style.display="none";
		}, 30000);
		document.getElementById("reboot_status").style.display="inline";
	}
}

function upload_settings()
{
	var e = document.getElementById("restore_file");
	if (e.value != "") {
		var conn = get_connection();
		conn.open ("POST", axium_comms_url("axium_amm_settings.bin"), true);
		conn.withCredentials = true;
		conn.onload = function(e) {
			if (this.status == 200) {
				setTimeout(function(){navigate_to('machine.html')},8000);
			}
		};
		conn.send (e.files[0]);
	}
	else
		window.alert("Please select a file first.");
}

function file_select()
{
	var e = document.getElementById("restore_file");
	if (e.value != "" && e.files[0] instanceof File) {	// e.value contains the filename but also the silly fakename path
		document.getElementById("restore_button").innerText = 'Restore ' + e.files[0].name;
		document.getElementById("restore_button_div").style.display = 'block';
	}
	else
		document.getElementById("restore_button_div").style.display = 'none';
}