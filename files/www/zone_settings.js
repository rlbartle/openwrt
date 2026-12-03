var imgList = ["active_2.png", "normal_2.png",
		"spinleft.png", "spinleft.png", "spindown.png", "spinup.png"],
	preloadImg = [];

for(var i = 0, imgSrc; imgSrc = imgList[i]; i++) {
	preloadImg[i] = new Image();
	preloadImg[i].src = "images/" + imgSrc;
};

var socket;
var current_zone;
var loudness_active;
var virtual_zone;
var power_on_vol_active;
var power_on_vol_level = 0;
var mono_available;
var mono_active;
var low_pass_filter_available;
var low_pass_filter_active;
var low_pass_filter_freq;
var max_volume = 160;	// 0xA0 - original maximum value for volume

function zone_cmd()
{
	return to_hex (encode_zone (current_zone));
}

function send_command (command, parameter, parameter2)
{
	var s_command = to_hex (command) + zone_cmd();
	if (parameter !== undefined) {
		s_command += to_hex (parameter);
		if (parameter2 !== undefined)
			s_command += to_hex (parameter2);
	}
	socket.send (s_command + "\r\n");
}

function get_amp_type()
{
	var amp_type = sessionStorage.getItem ("devType_zone" + current_zone);
	if (amp_type != null)
		return Number (amp_type);
	return null;
}

function num_sources()
{
	return getSourceCount(get_amp_type());
}

function capabilities()
{
	return get_capabilities (get_amp_type());
}

function has_eq()
{
	return capabilities().eq_bands != 0;
}

function has_combined_amp_preamp()
{
	return false;
}

function show_amp_features()
{
	var show_preamp_controls = has_combined_amp_preamp();
	document.getElementById("button_loudness").className = (loudness_active ? "buttonled2on" : "buttonled2off");
	var pov_slider = document.getElementById("power_on_vol_slider_input");
	if (power_on_vol_active) {
		if (pov_slider.value < 0)
			pov_slider.value = power_on_vol_level;
	}
	else {
		if (pov_slider.value >= 0)
			pov_slider.value = -pov_slider.step;	// one step below 0
	}
	document.getElementById("button_low_pass_enable").className = (low_pass_filter_active ? "buttonled2on" : "buttonled2off");
	document.getElementById("button_mono").className = (mono_active ? "buttonled2on" : "buttonled2off");
	document.getElementById("button_low_pass_80").className = (low_pass_filter_freq == 80 ? "buttonled2on" : "buttonled2off");
	document.getElementById("button_low_pass_120").className = (low_pass_filter_freq == 120 ? "buttonled2on" : "buttonled2off");
	document.getElementById("button_low_pass_180").className = (low_pass_filter_freq == 180 ? "buttonled2on" : "buttonled2off");
	document.getElementById("button_low_pass_240").className = (low_pass_filter_freq == 240 ? "buttonled2on" : "buttonled2off");
	document.getElementById("button_low_pass_enable").style.display = low_pass_filter_available ? "block" : "none";
	document.getElementById("button_mono").style.display = mono_available ? "block" : "none";
	document.getElementById("treble_header").style.display =
		document.getElementById("treble_slider").style.display =
		document.getElementById("treble_controls").style.display =
		document.getElementById("treble_readout_cell").style.display =
		document.getElementById("bass_header").style.display =
		document.getElementById("bass_slider").style.display =
		document.getElementById("bass_controls").style.display =
		document.getElementById("bass_readout_cell").style.display =
			!low_pass_filter_active || show_preamp_controls ? "table-cell" : "none";
	document.getElementById("button_loudness").style.display = !low_pass_filter_active || show_preamp_controls ? "block" : "none";
	document.getElementById("low_pass_header").style.display =
		document.getElementById("low_pass_controls").style.display =
			low_pass_filter_active ? "table-cell" : "none";
	document.getElementById("eq").style.display = has_eq() ? "inline" : "none";
	if (!capabilities().has_delay || virtual_zone)
		document.getElementById("delay_controls").style.display = "none";
	document.getElementById("vol_offset_header").style.display =
		document.getElementById("vol_offset_controls").style.display =
		document.getElementById("vol_offset_controls2").style.display =
		document.getElementById("vol_offset_readout_cell").style.display =
			show_preamp_controls ? "table-cell" : "none";
}

function send_amp_features()
{
	var d1 = (loudness_active ? 0x01 : 0x00);
	var d2 = 0x0A;
	if (mono_active)
		d2 |= 0x01;
	if (power_on_vol_active)
		d2 |= 0x04;
	if (low_pass_filter_available)
		d2 |= 0x20;
	if (low_pass_filter_active)
		d2 |= 0x10;
	switch (low_pass_filter_freq) {
		case 80 :
			break;
		case 120 :
			d2 |= 0x40;
			break;
		case 180 :
			d2 |= 0x80;
			break;
		case 240 :
			d2 |= 0xC0;
			break;
	}
	socket.send ("0C" + zone_cmd() + to_hex(d1) + to_hex(d2) + "\r\n");
}

function toggle_loudness()
{
	try {
		loudness_active = !loudness_active;
		show_amp_features();
		send_amp_features();
	}
	catch (err) {
		alert(err.message);
	}
}

function toggle_mono()
{
	try {
		mono_active = !mono_active;
		show_amp_features();
		send_amp_features();
	}
	catch (err) {
		alert(err.message);
	}
}

function toggle_low_pass_filter_enable()
{
	try {
		low_pass_filter_active = !low_pass_filter_active;
		show_amp_features();
		send_amp_features();
	}
	catch (err) {
		alert(err.message);
	}
}

function set_low_pass_filter_freq (freq)
{
	try {
		low_pass_filter_freq = freq;
		show_amp_features();
		send_amp_features();
	}
	catch (err) {
		alert(err.message);
	}
}

function set_low_pass_filter_80()
{
	set_low_pass_filter_freq (80);
}

function set_low_pass_filter_120()
{
	set_low_pass_filter_freq (120);
}

function set_low_pass_filter_180()
{
	set_low_pass_filter_freq (180);
}

function set_low_pass_filter_240()
{
	set_low_pass_filter_freq (240);
}

function update_element (element_name, html)
{
	var item = document.getElementById (element_name);
	item.innerHTML = html;
}

function update_bass_readout (bass)
{
	update_element ("bass_readout", ((bass > 0) ? "+" : "") + bass + " dB");
}

function update_treble_readout (treble)
{
	update_element ("treble_readout", ((treble > 0) ? "+" : "") + treble + " dB");
}

function update_maxvol_readout (maxvol)
{
	update_element ("maxvol_readout", Math.floor (maxvol * 100 / max_volume));
}

function update_power_on_vol_readout()
{
	if (power_on_vol_active)
		update_element ("power_on_vol_readout", Math.floor (power_on_vol_level * 100 / max_volume));
	else
		update_element ("power_on_vol_readout", "disabled");
}

function update_gain_readout (gain)
{
	update_element ("gain_readout", ((gain > 0) ? "+" : "") + gain + " dB");
}

function update_vol_offset_readout (vol_offset)
{
	vol_offset /= 2;	// the volume range is effectively steps in 0.5dB
	vol_offset |= 0;	// round toward 0
	update_element("vol_offset_readout", ((vol_offset > 0) ? "+" : "") + vol_offset + " dB");
}

function update_delay_readout (delay, source)
{
	update_element ("delay_readout_s" + source, delay * 5 + " ms");
}

function update_distributed_delay_readout (delay, distributed_source)
{
	update_element ("distributed_delay_readout_s" + distributed_source, delay * 5 + " ms");
}

function update_balance_readout (balance)
{
	update_element ("balance_readout",
		(balance < 0) ? -balance + " L" : ((balance > 0) ? balance + " R" : "0"));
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

function setup_ext_vol_range()
{
	var maxvol_slider = document.getElementById("maxvol_slider_input");
	var power_on_vol_slider = document.getElementById("power_on_vol_slider_input");
	max_volume = 200;
	maxvol_slider.max = max_volume;
	maxvol_slider.step = 2;
	power_on_vol_slider.max = max_volume;
	power_on_vol_slider.step = 2;
	power_on_vol_slider.min = -2;	// allow only one step below 0 for "disabled"
}

var SliderManager = function() {
	this.elem_bass;
	this.elem_treble;
	this.elem_maxvol;
	this.elem_power_on_vol;
	this.elem_gain;
	this.elem_vol_offset;
	this.elem_delay = [];
	this.elem_distributed_delay = [];
	this.elem_balance;
	this.num_distributed_sources = 0;
	var last_sent_bass;
	var last_sent_treble;
	var last_sent_maxvol;
	var last_sent_power_on_vol;
	var last_sent_gain;
	var last_sent_vol_offset;
	var current_delay = [];
	var current_distributed_delay = [];
	var last_sent_balance;
	var updating;
	var auto_repeat_timer;
	var auto_repeat_elem_id;
	var auto_repeat_direction;
	var auto_repeat_limit;

	this.adjust = function (elem, direction)
	{
		if (direction > 0)
			elem.stepUp();
		else
			elem.stepDown();
		if (elem.oninput !== undefined)
			elem.oninput();
	};

	this.send = function (value, command, last_sent)
	{
		if ((value != last_sent) || (last_sent === undefined)) {
			if (current_zone !== undefined)
				send_command (command, value);
		}
		return value;
	};

	this.sendvolext = function (vol_old, vol_ext, command, last_sent)
	{
		if ((vol_ext != last_sent) || (last_sent === undefined)) {
			if (current_zone !== undefined)
				send_command (command, vol_old, vol_ext);
		}
		return vol_ext;
	};

	this.update_bass = function()
	{
		try {
			if (elem_bass !== undefined) {
				last_sent_bass = send (elem_bass.value, 0x05, last_sent_bass);
				update_bass_readout (elem_bass.value);
			}
		}
		catch (err) {
			alert("update_bass: " + err.message);
		}
	};

	this.update_treble = function()
	{
		try {
			if (elem_treble !== undefined) {
				last_sent_treble = send (elem_treble.value, 0x06, last_sent_treble);
				update_treble_readout (elem_treble.value);
			}
		}
		catch (err) {
			alert("update_treble: " + err.message);
		}
	};

	this.update_maxvol = function()
	{
		try {
			if (elem_maxvol !== undefined) {
				if (elem_maxvol.max != 160)
					last_sent_maxvol = sendvolext(get_volume_old(elem_maxvol.value, elem_maxvol.max), elem_maxvol.value, 0x0D, last_sent_maxvol);
				else
					last_sent_maxvol = send (elem_maxvol.value, 0x0D, last_sent_maxvol);
				update_maxvol_readout (elem_maxvol.value);
			}
		}
		catch (err) {
			alert("update_maxvol: " + err.message);
		}
	};

	this.update_power_on_vol = function()
	{
		try {
			if (elem_power_on_vol !== undefined) {
				if (elem_power_on_vol.value >= 0) {
					// Power on volume enabled
					if (!power_on_vol_active) {
						power_on_vol_active = true;
						send_amp_features();
					}
					power_on_vol_level = elem_power_on_vol.value;
					if (elem_power_on_vol.max != 160)
						last_sent_power_on_vol = sendvolext(get_volume_old(elem_power_on_vol.value, elem_power_on_vol.max), elem_power_on_vol.value, 0x48, last_sent_power_on_vol);
					else
						last_sent_power_on_vol = send (elem_power_on_vol.value, 0x48, last_sent_power_on_vol);
				}
				else {
					if (power_on_vol_active) {
						power_on_vol_active = false;
						send_amp_features();
					}
				}
				update_power_on_vol_readout();
			}
		}
		catch (err) {
			alert("update_power_on_vol: " + err.message);
		}
	};

	this.update_gain = function()
	{
		try {
			if (elem_gain !== undefined) {
				last_sent_gain = send (elem_gain.value, 0x44, last_sent_gain);
				update_gain_readout (elem_gain.value);
			}
		}
		catch (err) {
			alert("update_gain: " + err.message);
		}
	};

	this.update_vol_offset = function()
	{
		try {
			if (elem_vol_offset !== undefined) {
				last_sent_vol_offset = send (elem_vol_offset.value, 0x1D, last_sent_vol_offset);
				update_vol_offset_readout (elem_vol_offset.value);
			}
		}
		catch (err) {
			alert("update_vol_offset: " + err.description);
		}
	};

	this.update_delay = function (source)
	{
		try {
			if ((elem_delay[source] !== undefined) && (current_zone !== undefined)) {
				if ((elem_delay[source].value != current_delay[source]) || (current_delay[source] === undefined)) {
					var s_command = "31" + zone_cmd();
					for (var s = 0; s < num_sources(); s++)
						s_command += to_hex (elem_delay[s].value);
					socket.send (s_command + "\r\n");
					current_delay[source] = elem_delay[source].value;
					update_delay_readout (elem_delay[source].value, source);
				}
			}
		}
		catch (err) {
			alert("update_delay: " + err.message);
		}
	};

	this.update_distributed_delay = function (distributed_source)
	{
		try {
			if ((elem_distributed_delay[distributed_source] !== undefined) && (current_zone !== undefined)) {
				if ((elem_distributed_delay[distributed_source].value != current_distributed_delay[distributed_source]) || (current_distributed_delay[distributed_source] === undefined)) {
					var distributed_sources_field = 1 << distributed_source;
					var s_command = "50" + zone_cmd()
						+ to_hex_16 ((distributed_sources_field >>> 16) & 0xFFFF) + to_hex_16 (distributed_sources_field & 0xFFFF)
						+ to_hex (elem_distributed_delay[distributed_source].value);
					socket.send (s_command + "\r\n");
					current_distributed_delay[distributed_source] = elem_distributed_delay[distributed_source].value;
					update_distributed_delay_readout (elem_distributed_delay[distributed_source].value, distributed_source);
				}
			}
		}
		catch (err) {
			alert("update_distributed_delay: " + err.message);
		}
	};

	this.update_delay_s0 = function()
	{
		update_delay (0);
	};

	this.update_delay_s1 = function()
	{
		update_delay (1);
	};

	this.update_delay_s2 = function()
	{
		update_delay (2);
	};

	this.update_delay_s3 = function()
	{
		update_delay (3);
	};

	this.update_delay_s4 = function()
	{
		update_delay (4);
	};

	this.update_delay_s5 = function()
	{
		update_delay (5);
	};

	this.update_delay_s6 = function()
	{
		update_delay (6);
	};

	this.update_delay_s7 = function()
	{
		update_delay (7);
	};

	this.update_delay_s8 = function()
	{
		update_delay (8);
	};

	this.update_delay_s9 = function()
	{
		update_delay (9);
	};

	this.update_delay_s10 = function()
	{
		update_delay (10);
	};

	this.update_delay_s11 = function()
	{
		update_delay (11);
	};

	this.update_balance = function()
	{
		try {
			if (elem_balance !== undefined) {
				last_sent_balance = send (elem_balance.value, 0x07, last_sent_balance);
				update_balance_readout (elem_balance.value);
			}
		}
		catch (err) {
			alert("update_balance: " + err.message);
		}
	};

	this.process = function (value, elem, signed)
	{
		try {
			if ((value >= 128) && signed)
				value -= 256;
			elem.value = value;
		}
		catch (err) {
			alert("SliderManager.process: " + err.message);
		}
		return value;
	};

	this.process_bass = function (bass)
	{
		if (elem_bass !== undefined) {
			last_sent_bass = process (bass, elem_bass, true);
			update_bass_readout (elem_bass.value);
		}
	};

	this.process_treble = function (treble)
	{
		if (elem_treble !== undefined) {
			last_sent_treble = process (treble, elem_treble, true);
			update_treble_readout (elem_treble.value);
		}
	};

	this.process_maxvol = function (maxvol_old, maxvol_ext)
	{
		if (elem_maxvol !== undefined) {
			if (maxvol_ext === undefined) {
				if (elem_maxvol.max != 160) {
					// Set up for extended volume but only old style volume available.
					if (get_volume_old(elem_maxvol.value, elem_maxvol.max) != maxvol_old)
						last_sent_maxvol = process (maxvol_old != 0 ? maxvol_old + (elem_maxvol.max - 160) / 2 : 0, elem_maxvol, false);
				}
				else
					last_sent_maxvol = process (maxvol_old, elem_maxvol, false);	// Not set up for extended volume and none provided: just use old style volume.
			}
			else {
				// Always use maxvol_ext and set up for extended volume range if not already.
				if (elem_maxvol.max == 160)
					setup_ext_vol_range();
				last_sent_maxvol = process (maxvol_ext, elem_maxvol, false);
			}
			update_maxvol_readout (elem_maxvol.value);
		}
	};

	this.process_power_on_vol = function (power_on_vol_old, power_on_vol_ext)
	{
		if (elem_power_on_vol !== undefined) {
			if (power_on_vol_ext === undefined) {
				if (elem_power_on_vol.max != 160) {
					if (get_volume_old(power_on_vol_level, elem_power_on_vol.max) != power_on_vol_old)
						power_on_vol_level = power_on_vol_old != 0 ? power_on_vol_old + (elem_power_on_vol.max - 160) / 2 : 0;
				}
				else
					power_on_vol_level = power_on_vol_old;
			}
			else {
				if (elem_power_on_vol.max == 160)
					setup_ext_vol_range();
				power_on_vol_level = power_on_vol_ext;
			}
			if (power_on_vol_active)
				elem_power_on_vol.value = power_on_vol_level;
			last_sent_power_on_vol = power_on_vol_level;
			update_power_on_vol_readout();
		}
	};

	this.process_gain = function (gain)
	{
		if (elem_gain !== undefined) {
			last_sent_gain = process (gain, elem_gain, true);
			update_gain_readout (elem_gain.value);
		}
	};

	this.process_vol_offset = function (vol_offset)
	{
		if (elem_vol_offset !== undefined) {
			last_sent_vol_offset = process (vol_offset, elem_vol_offset, true);
			update_vol_offset_readout (elem_vol_offset.value);
		}
	};

	this.process_delay = function (data)
	{
		for (var source = 0; source < num_sources(); source++) {
			if (elem_delay[source] !== undefined) {
				var delay = source < data.length ? data[source] : data[data.length - 1];
				current_delay[source] = process (delay, elem_delay[source], false);
				update_delay_readout (elem_delay[source].value, source);
			}
		}
	};

	this.process_distributed_delay = function (data)
	{
		if (data.length > 4) {
			var distributed_sources = (data[0] << 24) | (data[1] << 16) | (data[2] << 8) | data[3];
			var distributed_source = 0;
			for (var n = 0; n < data.length - 4; n++) {
				while (distributed_sources != 0 && (distributed_sources & 0x01) == 0) {
					distributed_sources >>>= 1;
					distributed_source++;
				}
				if (distributed_sources == 0)
					break;
				var delay = data[n + 4];
				if (elem_distributed_delay[distributed_source] === undefined) {
					// Create the table rows if necessary
					var row_id = Math.floor(num_distributed_sources / 8) + 1;
					var header_row = document.getElementById("distributed_delay_header_row" + row_id);
					var control_row = document.getElementById("distributed_delay_control_row" + row_id);
					var readout_row = document.getElementById("distributed_delay_readout_row" + row_id);
					if (header_row == null) {
						header_row = document.createElement("tr");
						header_row.id = "distributed_delay_header_row" + row_id;
						document.getElementById("delay_table").appendChild(header_row);
					}
					if (control_row == null) {
						control_row = document.createElement("tr");
						control_row.id = "distributed_delay_control_row" + row_id;
						document.getElementById("delay_table").appendChild(control_row);
					}
					if (readout_row == null) {
						readout_row = document.createElement("tr");
						readout_row.id = "distributed_delay_readout_row" + row_id;
						document.getElementById("delay_table").appendChild(readout_row);
					}
					// Create the cells with the controls for the distributed source
					var suffix = "_s" + distributed_source;
					var cell = document.createElement("th");
					cell.id = "distributed_delay_header" + suffix;
					cell.colSpan = 2;
					var source_name = sessionStorage.getItem ("z" + current_zone + "_source_name" + (0x20 + distributed_source));
					if (source_name == "" || source_name == null)
						source_name = "DS" + (distributed_source + 1);
					cell.innerHTML = html_encode (source_name);
					header_row.appendChild(cell);
					cell = document.createElement("td");
					cell.id = "distributed_delay_slider_cell" + suffix;
					cell.innerHTML = "<div id='distributed_delay_slider_wrapper" + suffix + "' class='vert_slider_wrapper'>" +
						"<input name='distributed_delay_slider" + suffix + "' id='distributed_delay_slider" + suffix + "' type='range' value='0' " +
							"min='0' max='120' step='1' oninput='SliderManager.update_distributed_delay" + suffix + "()' \/>" +
						"<\/div>";
					// Create the "update_distributed_delay_sn" function. This just calls update_distributed_delay with the appropriate distributed_source parameter.
					eval("this.update_distributed_delay" + suffix + " = function() { update_distributed_delay(" + distributed_source + "); }");
					control_row.appendChild(cell);
					cell = document.createElement("td");
					cell.id = "distributed_delay_controls" + suffix;
					cell.innerHTML = "<div class='vert'><a title='Increase delay' id='distributed_delay_up" + suffix + "' class='button4off' href='javascript:;'>" +
							"<img class='btn4icon' src='images/spinup.png' alt='Increase delay'><\/a><\/div>" +
						"<div class='vert'><a title='Decrease delay' id='distributed_delay_down" + suffix + "' class='button4off' href='javascript:;'>" +
							"<img class='btn4icon' src='images/spindown.png' alt='Decrease delay'><\/a><\/div>";
					control_row.appendChild(cell);
					cell = document.createElement("td");
					cell.colSpan = 2;
					cell.innerHTML = "<span id='distributed_delay_readout" + suffix + "' class='readout'>&nbsp;<\/span>";
					readout_row.appendChild(cell);
					elem_distributed_delay[distributed_source] = document.getElementById("distributed_delay_slider" + suffix);
					// Set up event listeners for spin buttons. Not very readable but it avoids a lot of duplicate code.
					eval("btnupdown(document.getElementById('distributed_delay_up" + suffix + "'), " +
						"function() { SliderManager.adjust(SliderManager.elem_distributed_delay[" + distributed_source + "], 1); });");
					eval("btnupdown(document.getElementById('distributed_delay_down" + suffix + "'), " +
						"function() { SliderManager.adjust(SliderManager.elem_distributed_delay[" + distributed_source + "], -1); });");
					num_distributed_sources++;
				}
				current_distributed_delay[distributed_source] = process (delay, elem_distributed_delay[distributed_source], false);
				update_distributed_delay_readout (elem_distributed_delay[distributed_source].value, distributed_source);
				distributed_sources >>>= 1;
				distributed_source++;
			}
		}
	};

	this.process_balance = function (balance)
	{
		if (elem_balance !== undefined) {
			last_sent_balance = process (balance, elem_balance, true);
			update_balance_readout (elem_balance.value);
		}
	};

	return this;
}();	// SliderManager

function command_processing_callback (command, zone, data)
{
	try {
		if ((zone == current_zone) || (zone == 0xFF)) {
			if (data.length >= 1) {
				switch (command) {
					case 0x05 :
						// bass
						SliderManager.process_bass (data[0]);
						break;
					case 0x06 :
						// treble
						SliderManager.process_treble (data[0]);
						break;
					case 0x07 :
						// balance
						SliderManager.process_balance (data[0]);
						break;
					case 0x0C :
						// amplifier features
						loudness_active = ((data[0] & 0x01) != 0);
						virtual_zone = ((data[0] & 0x02) != 0);
						if (data.length >= 2) {
							mono_available = ((data[1] & 0x02) != 0);
							if (mono_available)
								mono_active = ((data[1] & 0x01) != 0);
							if (data[1] & 0x08)
								power_on_vol_active = ((data[1] & 0x04) != 0);
							low_pass_filter_available = (((data[1] & 0x20) != 0) && capabilities().low_pass_filter);
							if (low_pass_filter_available) {
								low_pass_filter_active = ((data[1] & 0x10) != 0);
								switch (data[1] >> 6) {
									case 0x00 :
										low_pass_filter_freq = 80;
										break;
									case 0x01 :
										low_pass_filter_freq = 120;
										break;
									case 0x02 :
										low_pass_filter_freq = 180;
										break;
									case 0x03 :
										low_pass_filter_freq = 240;
										break;
								}
							}
							else
								low_pass_filter_active = false;
						}
						show_amp_features();
						update_power_on_vol_readout();
						break;
					case 0x0D :
						// max volume
						SliderManager.process_maxvol (data[0], data[1]);	// process_maxvol handles case when data[1] is undefined
						break;
					case 0x1D :
						// preamp volume offset
						SliderManager.process_vol_offset(data[0] != 0x80 ? data[0] : 0);
						break;
					case 0x21 :
						// eq
						if (data.length >= 27) {
							if ((data[1] & 0x01) != 0)
								document.getElementById("eq").className = "buttonled2on";
						}
						break;
					case 0x31 :
						// delay
						SliderManager.process_delay (data);
						break;
					case 0x44 :
						// Zone gain
						SliderManager.process_gain (data[0]);
						break;
					case 0x48 :
						// power on volume
						SliderManager.process_power_on_vol (data[0], data[1]);	// process_power_on_vol handles case when data[1] is undefined
						break;
					case 0x50 :
						// distributed source delay
						SliderManager.process_distributed_delay (data);
						break;
					case 0xB9 :
						// extended device info
						if (data.length >= 23) {
							document.getElementById("settings_div").style.display = ((data[22] & 0x01) == 0) ? "block" : "none";
						}
						break;
				}
			}
		}
	}
	catch (err) {
		alert("command_processing_callback: " + err.message);
	}
}	// command_processing_callback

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
		if (!capabilities().query_commands) {
			// Request all parameters. Specific requests are not supported on legacy products.
			socket.onopen = function(event) {
				socket.send ("09" + zone_cmd() + "\r\n");
			};
		}
		else {
			// Ask specifically for the settings. This generates much less traffic than asking for all parameters.
			var commands = "05" + zone_cmd() + "\r\n06" + zone_cmd() + "\r\n07" + zone_cmd() +
				"\r\n0C" + zone_cmd() + "\r\n0D" + zone_cmd() + "\r\n31" + zone_cmd() + "\r\n44" + zone_cmd() +
				"\r\n48" + zone_cmd() + "\r\n50" + zone_cmd() + "\r\n";
			if (has_eq())
				commands += "21" + zone_cmd() + "\r\n";
			if (has_combined_amp_preamp())
				commands += "1D" + zone_cmd() + "\r\n";
			socket.onopen = function(event) {
				socket.send (commands);
			};
		}
	}
	catch (err) {
		alert("begin_comms: " + err.message);
	}
}

function btnupdown (el, listener) {
	el.onclick = function(e) { e.preventDefault(); listener(); };
}

function load()
{
	try {
		var zone_name;
		current_zone = sessionStorage.getItem ("zone");
		if (current_zone == null) {
			alert ("No selected zone. Using zone 1.");
			current_zone = 1;
			zone_name = "Zone 1";
		}
		else {
			current_zone = Number(current_zone);
			zone_name = sessionStorage.getItem ("zone_name" + current_zone);
		}
		// Set the header: need to use a <div> and add the <h1> tags instead of just using <h1> because of poor old internet explorer
		update_element ("zone_name", "<h1>" + html_encode (zone_name) + "<\/h1>");
		setTimeout(begin_comms, 50);
		SliderManager.elem_bass   = document.getElementById("bass_slider_input");
		SliderManager.elem_treble = document.getElementById("treble_slider_input");
		SliderManager.elem_maxvol = document.getElementById("maxvol_slider_input");
		SliderManager.elem_power_on_vol = document.getElementById("power_on_vol_slider_input");
		SliderManager.elem_gain = document.getElementById("gain_slider_input");
		SliderManager.elem_vol_offset = document.getElementById("vol_offset_slider_input");
		SliderManager.elem_balance = document.getElementById("balance_slider_input");
		SliderManager.elem_delay[0] = document.getElementById("delay_slider_input_s0");
		SliderManager.elem_delay[1] = document.getElementById("delay_slider_input_s1");
		SliderManager.elem_delay[2] = document.getElementById("delay_slider_input_s2");
		SliderManager.elem_delay[3] = document.getElementById("delay_slider_input_s3");
		SliderManager.elem_delay[4] = document.getElementById("delay_slider_input_s4");
		SliderManager.elem_delay[5] = document.getElementById("delay_slider_input_s5");
		SliderManager.elem_delay[6] = document.getElementById("delay_slider_input_s6");
		SliderManager.elem_delay[7] = document.getElementById("delay_slider_input_s7");
		SliderManager.elem_delay[8] = document.getElementById("delay_slider_input_s8");
		SliderManager.elem_delay[9] = document.getElementById("delay_slider_input_s9");
		SliderManager.elem_delay[10] = document.getElementById("delay_slider_input_s10");
		SliderManager.elem_delay[11] = document.getElementById("delay_slider_input_s11");

		if (!capabilities().has_delay || virtual_zone) {
			// Audio delay not available or implemented on another zone.
			try {
				document.getElementById("delay_controls").style.display = "none";
			}
			catch (err2) {
			}
		}
		else {
			// Set up delay headers and hide controls for non-existent sources
			var visible_sources = sessionStorage.getItem ("z" + current_zone + "_visible_sources");
			visible_sources = (visible_sources !== null) ? visible_sources.split(",") : [];
			for (var source = 0; source < 12; source++) {
				if (visible_sources.indexOf(String(source)) >= 0) {
					var source_name = sessionStorage.getItem ("z" + current_zone + "_source_name" + source);
					if ((source_name != "") && (source_name != null))
						document.getElementById("delay_header_s" + source).innerHTML = html_encode (source_name);
				}
				else {
					document.getElementById("delay_header_s" + source).style.display = "none";
					document.getElementById("delay_readout_cell_s" + source).style.display = "none";
					document.getElementById("delay_slider_s" + source).style.display = "none";
					document.getElementById("delay_controls_s" + source).style.display = "none";
				}
			}
		}
		// Set up some event listeners
		btnupdown (document.getElementById("bass_up"), function() { SliderManager.adjust(SliderManager.elem_bass, 1); });
		btnupdown (document.getElementById("bass_down"), function() { SliderManager.adjust(SliderManager.elem_bass, -1); });
		btnupdown (document.getElementById("treble_up"), function() { SliderManager.adjust(SliderManager.elem_treble, 1); });
		btnupdown (document.getElementById("treble_down"), function() { SliderManager.adjust(SliderManager.elem_treble, -1); });
		btnupdown (document.getElementById("maxvol_up"), function() { SliderManager.adjust(SliderManager.elem_maxvol, 1); });
		btnupdown (document.getElementById("maxvol_down"), function() { SliderManager.adjust(SliderManager.elem_maxvol, -1); });
		btnupdown (document.getElementById("power_on_vol_up"), function() { SliderManager.adjust(SliderManager.elem_power_on_vol, 1); });
		btnupdown (document.getElementById("power_on_vol_down"), function() { SliderManager.adjust(SliderManager.elem_power_on_vol, -1); });
		btnupdown (document.getElementById("gain_up"), function() { SliderManager.adjust(SliderManager.elem_gain, 1); });
		btnupdown (document.getElementById("gain_down"), function() { SliderManager.adjust(SliderManager.elem_gain, -1); });
		btnupdown (document.getElementById("vol_offset_up"), function() { SliderManager.adjust(SliderManager.elem_vol_offset, 1); });
		btnupdown (document.getElementById("vol_offset_down"), function() { SliderManager.adjust(SliderManager.elem_vol_offset, -1); });
		btnupdown (document.getElementById("bal_left"), function() { SliderManager.adjust(SliderManager.elem_balance, -1); });
		btnupdown (document.getElementById("bal_right"), function() { SliderManager.adjust(SliderManager.elem_balance, 1); });
		btnupdown (document.getElementById("delay_up_s0"), function() { SliderManager.adjust(SliderManager.elem_delay[0], 1); });
		btnupdown (document.getElementById("delay_up_s1"), function() { SliderManager.adjust(SliderManager.elem_delay[1], 1); });
		btnupdown (document.getElementById("delay_up_s2"), function() { SliderManager.adjust(SliderManager.elem_delay[2], 1); });
		btnupdown (document.getElementById("delay_up_s3"), function() { SliderManager.adjust(SliderManager.elem_delay[3], 1); });
		btnupdown (document.getElementById("delay_up_s4"), function() { SliderManager.adjust(SliderManager.elem_delay[4], 1); });
		btnupdown (document.getElementById("delay_up_s5"), function() { SliderManager.adjust(SliderManager.elem_delay[5], 1); });
		btnupdown (document.getElementById("delay_up_s6"), function() { SliderManager.adjust(SliderManager.elem_delay[6], 1); });
		btnupdown (document.getElementById("delay_up_s7"), function() { SliderManager.adjust(SliderManager.elem_delay[7], 1); });
		btnupdown (document.getElementById("delay_up_s8"), function() { SliderManager.adjust(SliderManager.elem_delay[8], 1); });
		btnupdown (document.getElementById("delay_up_s9"), function() { SliderManager.adjust(SliderManager.elem_delay[9], 1); });
		btnupdown (document.getElementById("delay_up_s10"), function() { SliderManager.adjust(SliderManager.elem_delay[10], 1); });
		btnupdown (document.getElementById("delay_up_s11"), function() { SliderManager.adjust(SliderManager.elem_delay[11], 1); });
		btnupdown (document.getElementById("delay_down_s0"), function() { SliderManager.adjust(SliderManager.elem_delay[0], -1); });
		btnupdown (document.getElementById("delay_down_s1"), function() { SliderManager.adjust(SliderManager.elem_delay[1], -1); });
		btnupdown (document.getElementById("delay_down_s2"), function() { SliderManager.adjust(SliderManager.elem_delay[2], -1); });
		btnupdown (document.getElementById("delay_down_s3"), function() { SliderManager.adjust(SliderManager.elem_delay[3], -1); });
		btnupdown (document.getElementById("delay_down_s4"), function() { SliderManager.adjust(SliderManager.elem_delay[4], -1); });
		btnupdown (document.getElementById("delay_down_s5"), function() { SliderManager.adjust(SliderManager.elem_delay[5], -1); });
		btnupdown (document.getElementById("delay_down_s6"), function() { SliderManager.adjust(SliderManager.elem_delay[6], -1); });
		btnupdown (document.getElementById("delay_down_s7"), function() { SliderManager.adjust(SliderManager.elem_delay[7], -1); });
		btnupdown (document.getElementById("delay_down_s8"), function() { SliderManager.adjust(SliderManager.elem_delay[8], -1); });
		btnupdown (document.getElementById("delay_down_s9"), function() { SliderManager.adjust(SliderManager.elem_delay[9], -1); });
		btnupdown (document.getElementById("delay_down_s10"), function() { SliderManager.adjust(SliderManager.elem_delay[10], -1); });
		btnupdown (document.getElementById("delay_down_s11"), function() { SliderManager.adjust(SliderManager.elem_delay[11], -1); });

		var date = new Date();
		document.getElementById("copyrightYear").innerHTML = date.getFullYear();
	}
	catch (err) {
		alert("load: " + err.message);
	}
}	// load

function pageshow()
{
	if (socket == null)
		begin_comms();
}

function pagehide()
{

}
