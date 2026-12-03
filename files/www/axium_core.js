
// Truncate to length - adapted from http://stackoverflow.com/questions/1199352/smart-way-to-shorten-long-strings-with-javascript
String.prototype.truncate = function (lngth) {
	var needsTrunc = this.length > lngth;
	var str = needsTrunc ? this.substr(0, lngth - 1) : this;
	str = needsTrunc ? str.substr(0, str.lastIndexOf(',')) : str;
	return needsTrunc ? str + '...' : str;
};

function remove(arr, target) {
	var index = arr.indexOf(target);
	if (index != -1) arr.splice(index, 1);
	return arr;
}

function removeAtIndex(arr, index) {
	//var index = arr.indexOf(target);
	if (index != -1) arr.splice(index, 1);
	return arr;
}

function to_hex(val)
{
	val = Number(val);
	if (val < 0)
		val += 0x100;		// negatives are 0x80..0xFF
	val = val.toString(16).toUpperCase();
	if (val.length == 1)
		return "0" + val;
	return val;
}

function to_hex_16(val)
{
	val = Number(val);
	if (val < 0)
		val += 0x10000;		// negatives are 0x8000..0xFFFF
	val = val.toString(16).toUpperCase();
	while (val.length < 4)
		val = "0" + val;
	return val;
}

function to_hex_32(val)
{
	val = Number(val);
	if (val < 0)
		val += 0x100000000;	// negatives are 0x80000000..0xFFFFFFFF
	val = val.toString(16).toUpperCase();
	while (val.length < 8)
		val = "0" + val;
	return val;
}

function str2hex(str) {
	var hex_val = "";
	for (var i = 0; i < str.length; i++)
		hex_val += d2h(atoi(str[i]));
	return hex_val.toUpperCase();
}

function hex2str(hex) {
	var str_val = "";
	for (var i = 0; i < hex.length; i += 2) {
		var byte = "" + hex[i] + "" + hex[i + 1];
		var byteAsNum = Number(byte);
		str_val += itoa(byteAsNum);
	}
	return str_val;
}

function hexPad(str) {
	if (str.length % 2 !== 0)
		return "0" + str;
	else
		return str;
}

function IP2H(ipStr) {
	var ipAsHex = "";
	var ipStrArr = ipStr.split('.');
	for (var i = 0; i < ipStrArr.length; i++)
		ipAsHex += to_hex(Number(ipStrArr[i]));
	return ipAsHex;
}

//http://ecmanaut.blogspot.com/2006/07/encoding-decoding-utf8-in-javascript.html
function encode_utf8(s) {
	return unescape(encodeURIComponent(s));
}

function decode_utf8(s) {
	//console.log(decodeURIComponent(escape(s)));
	return decodeURIComponent(escape(s));
}

// http://javascript.about.com/library/blh2d.htm
function d2h(d) {
	return d.toString(16).toUpperCase();
}

function h2d(h) {
	return parseInt(h, 16);
}

// http://omnicode.blogspot.com/2008/05/convert-integer-to-ascii-character-in_09.html
// Converts an integer (unicode value) to a char
function itoa(i) {
	return String.fromCharCode(i);
}

// Converts a char into to an integer (unicode value)
function atoi(a) {
	return a.charCodeAt();
}

function bytePad(str) {
	if (str.length % 2 === 1)
		return "0" + str;
	else
		return str;
}

function intPad(num, digits, base) {
	var s = "000000000" + Number(num).toString(base);
	return s.substr(s.length-digits);
}

function decode_zone (zone)
{
	if (zone < 0xF0) {
		zone &= ~0x20;		// mask out preset bit
		if ((zone & 0xC0) == 0x80)
			zone = 32 + (zone & 0x1F);		// Extended zones 32..63
		else if ((zone & 0xC0) == 0xC0)
			zone = 64 + (zone & 0x1F);		// Extended zones 64..95
		else if ((zone & 0xC0) == 0x40)
			return null;		// preamp zone: not supported
	}
	return zone;
}

function encode_zone (zone)
{
	if (zone < 0xF0) {
		if (zone >= 64)
			zone = 0xC0 + (zone - 64);
		else if (zone >= 32)
			zone = 0x80 + (zone - 32);
	}
	return zone;
}

function decode_source (source)
{
	switch (Number(source)) {
		case 0 : return 4;
		case 1 : return 5;
		case 2 : return 6;
		case 3 : return 3;
		case 4 : return 7;
		case 5 : return 0;
		case 6 : return 1;
		case 7 : return 2;
		default : return source;
	}
	return null;
}

function encode_source (source)
{
	if (source != null) {
		switch (Number(source)) {
			case 4 : return 0;
			case 5 : return 1;
			case 6 : return 2;
			case 3 : return 3;
			case 7 : return 4;
			case 0 : return 5;
			case 1 : return 6;
			case 2 : return 7;
			default : return source;
		}
	}
	return 0xFF;
}

function get_hex_byte(s_hex, start)
{
	return parseInt (s_hex.substr (start, 2), 16);
}

function showNotificationBanner(colour, boldText, contentText, extraText, referenceId) {
	var banner = $('div#notificationBanner');
	if (!banner.is(":visible")) {
		//colour:
		//RGBY (0..3)
		switch (colour) {
			case 0:
				banner.removeClass("colour-green colour-blue colour-yellow");
				banner.addClass("colour-red");
				break;
			case 1:
				banner.removeClass("colour-red colour-blue colour-yellow");
				banner.addClass("colour-green");
				break;
			case 2:
				banner.removeClass("colour-red colour-green colour-yellow");
				banner.addClass("colour-blue");
				break;
			case 3:
				banner.removeClass("colour-red colour-green colour-blue");
				banner.addClass("colour-yellow");
				break;
		}

		//Child nodes of banner:
		//0=text (newline)
		//1=strong
		//2=main content text
		//3=line break
		//4=secondary content text
		//5=notification button
		//6=text (newline)
		var bannerDIV = banner.get(0);
		bannerDIV.childNodes[1].childNodes[0].nodeValue = boldText
		bannerDIV.childNodes[2].nodeValue = contentText;
		bannerDIV.childNodes[4].nodeValue = extraText;

		if (referenceId) {
			banner.on('click', function(e) {
				if (e.target === this) {
					var rect = $(referenceId).get(0).getBoundingClientRect();
					if (rect.top < 0 || rect.bottom > window.innerHeight) {
						var wrapper = $('div#wrapper');
						wrapper.animate({scrollTop:rect.top + wrapper.scrollTop()}, 500);
					}
				}
			});
			banner.addClass("focus-reference");
		}

		banner.show();
		$('div#notificationBannerPlaceholder').show();
	}
}

function hideNotificationBanner() {
	$('div#notificationBanner').hide();
	$('div#notificationBannerPlaceholder').hide();
}

function isCrossOriginFrame() {
	try {
		return (document.location.hostname !== window.parent.location.hostname);
	} catch (e) {
		return true;
	}
}

function axium_log (data)
{
//	console.log (data);
}

function update_querystring(key, value, url) {
	//If value undefined then key is removed.
	//If value is null, then key is added/replaced with just the key
	//If value is not null, then is added/replaced with the key+value pair

	if (!url) url = window.location.href;
	var re = new RegExp("([?&])" + key + "=.*?(&|#|$)(.*)", "gi");
	var hash;

	if (re.test(url)) {
		if (value === null) {
			//replace existing key (and possible value) without value
			url = url.replace(re, '$1' + key + '$2$3');
		} else if (value !== undefined) {
			//replace existing key (and possible value) with the key+value pair
			url = url.replace(re, '$1' + key + "=" + value + '$2$3');
		} else {
			//remove key (and possible value) from query
			hash = url.split('#');
			url = hash[0].replace(re, '$1$3').replace(/(&|\?)$/, '');
		}
	} else if (value !== undefined) {
		var separator = url.indexOf('?') !== -1 ? '&' : '?';
		hash = url.split('#');
		if (value === null) {
			//add key without value
			url = hash[0] + separator + key;
		} else {
			//add key and value
			url = hash[0] + separator + key + '=' + value;
		}
	}
	if (hash !== undefined && typeof hash[1] !== 'undefined' && hash[1] !== null)
		url += '#' + hash[1];
	return url;
}

function get_querystring_parameter(key, url) {
	if (!url) url = window.location.href;
	key = key.replace(/[\[\]]/g, "\\$&");
	var regex = new RegExp("[?&]" + key + "(=([^&#]*)|&|#|$)", "gi"),
		results = regex.exec(url);
	if (!results) return null;
	if (!results[2]) return '';
	return decodeURIComponent(results[2].replace(/\+/g, " "));
}

function axium_comms_url(final_path) {
	final_path = final_path + window.location.search;
	var extra_args = arguments;
	var n_args;
	if (extra_args.length == 2) {
		//If single extra argument is passed, then it is an array of key+value
		//pairs to be iterated.
		 extra_args = extra_args[1];
		 n_args = 0;
	} else n_args = 1;

	if (extra_args !== undefined) {
		//key+value pair additional arguments.
		for (; n_args < extra_args.length; n_args += 2) {
			final_path = update_querystring(extra_args[n_args], extra_args[n_args+1], final_path);
		}
	}
	return window.location.protocol + "//" + window.location.hostname + ":17030/cgi-bin/" + final_path;
}

function axium_websocket_url()
{
	return "ws://" + window.location.hostname + ":17030/";
}

function get_ip6_addr_type(hostname)
{
	if (hostname === undefined)
		hostname = window.location.hostname;

	// Check for an IPv6 literal. The following expression doesn't check for every possibility but it makes sure hostname
	// starts with an opening square bracket, then a hexadecimal number of 1-4 digits that is followed by a colon. Following
	// that there must be only hexadecimal digits and colons before ending with a closing square bracket.
	// Example: "[2401:7000:6216:8c00:1207:23ff:fe40:fa6]"
	if (hostname.search(/^\[[0-9a-f]{1,4}:[0-9a-f:]*\]$/i) == 0) {
		var a = parseInt(hostname.substr(1, hostname.indexOf(':') - 1), 16);
		if ((a & 0xe000) == 0x2000)
			return "GUA"; // GUA (2000::/3)
		if ((a & 0xfe00) == 0xfc00)
			return "ULA"; // ULA (fc00::/7)
		if ((a & 0xffc0) == 0xfe80)
			return "LLA"; // LLA (fe80::/10)
		return ""; // possibly an IPv6 address
	}
	return null;
}

function is_ip6_addr(hostname)
{
	return get_ip6_addr_type(hostname) != null;
}

function get_ip6_addr_str(data, ind, url_format)
{
	var ip_addr_str = "";
	var seq = 0;
	for (var i = ind; i < ind + 16; i+=2) {
		// Check for sequences of multiple 0 words.
		var v = (data[i] << 8) | data[i + 1];
		if (v != 0	// if non-zero word
				|| (i < ind + 14 && (data[i + 2] | data[i + 3]) != 0 && seq == 0)	// or if next word is non-zero and not yet started a sequence
				|| seq == 2	// or if already done a sequence
			)
		{
			if (i != ind)
				ip_addr_str += ":";
			ip_addr_str += v.toString(16);
			if (seq == 1)
				seq = 2;	// sequence done
		}
		else if (seq == 0 || i == 14) {	// if not in sequence or doing last word
			ip_addr_str += ":";
			seq = 1;	// in sequence of zero words
		}
	}
	if (url_format)
		return '[' + ip_addr_str + ']';
	return ip_addr_str;
}

function get_ip4_addr_str(data, ind)
{
	return data[ind + 0] + "." + data[ind + 1] + "." + data[ind + 2] + "." + data[ind + 3];
}

function get_connection()
{
	if (window.XMLHttpRequest) {
		// code for IE7+, Firefox, Chrome, Opera, Safari
		if (window.XDomainRequest) {
			//Specialty case for crappy IE versions 8 and 9 which cannot do
			//cross domain requests with the regular XMLHttpRequest.
			return new window.XDomainRequest();
		}  else {
			return new XMLHttpRequest();
		}
	}
	else {
		// code for IE6, IE5
		return new ActiveXObject("Microsoft.XMLHTTP");
		//return ActiveXObject("Msxml2.XMLHTTP");	//newer versions of IE5+
	}
}

function process_axium_command (command, process_command_callback)
{
	//console.log(command.replace(/\r\n/g, " "));

	if ((command !== "") && (process_command_callback)) {
		// Process the command in all objects that may be interested in it.
		while (command !== "") {
			var cmd_len = command.indexOf ("\n");
			if (cmd_len == -1) {
				// Shouldn't happen otherwise data are lost.
				//console.log("Dropping command fragment: " + command);
				break;
			}
			if (cmd_len > 4) {
				var num_data_bytes = ((command.charAt(cmd_len - 1) == '\r' ? cmd_len - 1 : cmd_len) >> 1) - 2;
				var cmd_number = get_hex_byte (command, 0);
				var zone = decode_zone (get_hex_byte (command, 2));
				var data_bytes = new Array(num_data_bytes);
				var n;
				for (n = 0; n < num_data_bytes; n++)
					data_bytes[n] = get_hex_byte (command, 4 + n * 2);
				if (zone !== null)
					process_command_callback (cmd_number, zone, data_bytes);
			}
			command = command.substr(cmd_len + 1);		// get next command
		}
	}
}

// used by decode_utf8_array
function add_6_bits(utf8data, c, i, len)
{
	while (i < utf8data.length && len-- > 0) {
		if ((utf8data[i] & 0xC0) != 0x80)
			break;
		c = (c << 6) | (utf8data[i++] & 0x3F);
	}
	return c;
}

// Returns a string from a byte array of UTF-8 codes. Javascript is UTF-16 which can only
// handle 20 bit numbers so this therefore only handles a subset of the full range of UTF-8.
function decode_utf8_array(utf8data, start, end) {

	if (start !== undefined) {
		if (!!(utf8data.buffer instanceof ArrayBuffer && utf8data.BYTES_PER_ELEMENT))
			utf8data = utf8data.subarray(start, end);
		else
			utf8data = utf8data.slice(start, end);
	}

	var result = "";
	var i = 0;
	while (i < utf8data.length) {
		var c = utf8data[i++];
		if (c == 0)
			break;
		if (c < 0x80) {
			// U-00000000 - U-0000007F: 0ccccccc (standard ASCII)
			result += String.fromCharCode(c);
		}
		else if ((c & 0xE0) == 0xC0) {
			// U-00000080 - U-000007FF: 110ccccc 10cccccc
			result += String.fromCharCode(add_6_bits(utf8data, c & 0x1F, i, 1));
			i += 1;
		}
		else if ((c & 0xF0) == 0xE0) {
			// U-00000800 - U-0000FFFF: 1110cccc 10cccccc 10cccccc
			result += String.fromCharCode(add_6_bits(utf8data, c & 0x0F, i, 2));
			i += 2;
		}
		else if ((c & 0xF8) == 0xF0) {
			// U-00010000 - U-001FFFFF: 11110ccc 10cccccc 10cccccc 10cccccc
			c = add_6_bits(utf8data, c & 0x07, i, 3);
			i += 3;
			if (c < 0x110000) {	// upper limit of UTF-16
				// Convert c to the two surrogate values and add to the string.
				c -= 0x10000;
				result += String.fromCharCode(((c >> 10) & 0x03FF) + 0xD800, (c & 0x03FF) + 0xDC00);
			}
		}
	}
	return result;
}	// decode_utf8_array

function insert_utf8_into_array(str, buf, o, lim) {
	var i, i2, strLen = str.length;
	for (i = 0, i2 = 0; i < strLen; i++) {
		var charcode = str.charCodeAt(i);
		if (charcode < 0x80) {
			if (lim !== undefined && i2 >= lim)
				break;
			buf[o+i2++] = charcode;
		}
		else if (charcode < 0x800) {
			if (lim !== undefined && i2+1 >= lim)
				break;
			buf[o+i2++] = 0xc0 | (charcode >> 6);
			buf[o+i2++] = 0x80 | (charcode & 0x3f);
		}
		else if (charcode < 0xd800 || charcode >= 0xe000) {
			if (lim !== undefined && i2+2 >= lim)
				break;
			buf[o+i2++] = 0xe0 | (charcode >> 12);
			buf[o+i2++] = 0x80 | ((charcode >> 6) & 0x3f);
			buf[o+i2++] = 0x80 | (charcode & 0x3f);
		}
		else {
			if (lim !== undefined && i2+3 >= lim)
				break;
			// UTF-16 encodes 0x10000-0x10FFFF by subtracting 0x10000 and splitting the
			// 20 bits of 0x0-0xFFFFF into two halves
			charcode = 0x10000 + (((charcode & 0x3ff) << 10) | (str.charCodeAt(++i) & 0x3ff));
			buf[o+i2++] = 0xf0 | (charcode >> 18);
			buf[o+i2++] = 0xe0 | ((charcode >> 12) & 0x3f);
			buf[o+i2++] = 0x80 | ((charcode >> 6) & 0x3f);
			buf[o+i2++] = 0x80 | (charcode & 0x3f);
		}
	}

	if (lim !== undefined) {
		for (; i2 < lim; i2++) {
			buf[o+i2] = 0;
		}
	}

	return o+i2;
}	// insert_utf8_string_into_array

function to_utf8_array(str) {
	var utf8 = [];
	for (var i=0; i < str.length; i++) {
		var charcode = str.charCodeAt(i);
		if (charcode < 0x80) {
			utf8.push(charcode);
		}
		else if (charcode < 0x800) {
			utf8.push(0xc0 | (charcode >> 6),
					  0x80 | (charcode & 0x3f));
		}
		else if (charcode < 0xd800 || charcode >= 0xe000) {
			utf8.push(0xe0 | (charcode >> 12),
					  0x80 | ((charcode >> 6) & 0x3f),
					  0x80 | (charcode & 0x3f));
		}
		else {
			// UTF-16 encodes 0x10000-0x10FFFF by subtracting 0x10000 and splitting the
			// 20 bits of 0x0-0xFFFFF into two halves
			charcode = 0x10000 + (((charcode & 0x3ff) << 10) | (str.charCodeAt(++i) & 0x3ff));
			utf8.push(0xf0 | (charcode >> 18),
					  0x80 | ((charcode >> 12) & 0x3f),
					  0x80 | ((charcode >> 6) & 0x3f),
					  0x80 | (charcode & 0x3f));
		}
	}
	return utf8;
}	// to_utf8_array

function utf8_byte_count(str) {
	var count = 1; //null terminator
	for (var i=0; i < str.length; i++) {
		var charcode = str.charCodeAt(i);
		if (charcode < 0x80) {
			count+=1;
		}
		else if (charcode < 0x800) {
			count+=2;
		}
		else if (charcode < 0xd800 || charcode >= 0xe000) {
			count+=3;
		}
		else {
			// UTF-16 encodes 0x10000-0x10FFFF by subtracting 0x10000 and splitting the
			// 20 bits of 0x0-0xFFFFF into two halves
			++i;
			count+=4;
		}
	}
	return count;
}

// HTML encodes a string in str so it can be used with the innerHTML property.
function html_encode(str)
{
	if (typeof str == "string")
		return str.replace(/&/g,"&amp;").replace(/"/g,"&quot;").replace(/</g,"&lt;").replace(/>/g,"&gt;");
	return str;
}

function navigate_to(page)
{
	var location = page + window.location.search;
	for (var args = 1; args < arguments.length; args += 2) {
		location = update_querystring(arguments[args], arguments[args+1], location);
	}
	window.location = location;
}