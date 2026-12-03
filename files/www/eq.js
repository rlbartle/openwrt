var max_bands = 10;
var f_min = 0.0004;	// minimum frequency = FN * f_min
var x_range = 0.9;	// reduce range of X so the graph doesn't go up to FN
var Fc_min = 30;
var gain_max = 12;
var gain_min = -12;
var q_min = 0.4;
var q_max = 10;
var current_zone;
var frequencies = Array(null, Array(max_bands), Array(max_bands));
var gains = Array(null, Array(max_bands).fill(0), Array(max_bands).fill(0));
var Qs = Array(null, Array(max_bands).fill(1.0), Array(max_bands).fill(1.0));
var enables = Array(null, Array(max_bands).fill(false), Array(max_bands).fill(false));
var filter_types = Array(null, Array(max_bands).fill(0), Array(max_bands).fill(0));
var a1_coeffs = Array(null, Array(max_bands), Array(max_bands));
var a2_coeffs = Array(null, Array(max_bands), Array(max_bands));
var b0_coeffs = Array(null, Array(max_bands), Array(max_bands));
var b1_coeffs = Array(null, Array(max_bands), Array(max_bands));
var b2_coeffs = Array(null, Array(max_bands), Array(max_bands));
var peak_gain = 0;
var channel_curr = 0;	// 0 = both, 1 = left, 2 = right
var socket;

function get_amp_type()
{
	var amp_type = sessionStorage.getItem ("devType_zone" + current_zone);
	if (amp_type != null)
		return Number (amp_type);
	return null;
}

function get_num_bands()
{
	return get_capabilities(get_amp_type()).eq_bands;
}

function both_eq_channels_same(band)
{
	if (get_capabilities(get_amp_type()).eq_separate_channels) {
		if (enables[1][band] && enables[2][band]) {
			// Left and right are both enabled so compare other settings
			return frequencies[1][band] == frequencies[2][band] && gains[1][band] == gains[2][band] && Qs[1][band] == Qs[2][band] && filter_types[1][band] == filter_types[2][band];
		}
		return !enables[1][band] && !enables[2][band];
	}
	return true;
}

function both_eq_channels_same_all_bands()
{
	for (var band = 0; band < get_num_bands(); band++) {
		if (!both_eq_channels_same(band))
			return false;
	}
	return true;
}

// Returns a value from one of the arrays above like frequencies, gains, enables, etc. If channel is 0 (both) then
// the left channel value is returned.
function get_value(arr, channel, band)
{
	return arr[channel ? channel : 1][band];
}

// Sets a value in one of the arrays above like frequencies, gains, enables, etc. Left and right values are set when channel is 0 (both).
function set_value(arr, channel, band, val)
{
	if (val !== undefined) {
		if (channel == 0) {
			// both: set left and right
			arr[1][band] = val;
			arr[2][band] = val;
		}
		else
			arr[channel][band] = val;
	}
}

function validate_coefficients(channel, band)
{
	var amp_type = get_amp_type();
	if (amp_type == 0x8F || amp_type == 0x97) {
		/*
			The following applies for the coefficients on the AX-Mini4 v1/v2:
				-2.0 < b0 < +2.0
				-2.0 < b1 < +2.0
				-1.0 < b2 < +1.0
				-2.0 < a1 < +2.0
				-1.0 < a2 < +1.0
		*/
		return -2.0 < get_value(b0_coeffs, channel, band) && get_value(b0_coeffs, channel, band) < 2.0 &&
			-2.0 < get_value(b1_coeffs, channel, band) && get_value(b1_coeffs, channel, band) < 2.0 &&
			-1.0 < get_value(b2_coeffs, channel, band) && get_value(b2_coeffs, channel, band) < 1.0 &&
			-2.0 < get_value(a1_coeffs, channel, band) && get_value(a1_coeffs, channel, band) < 2.0 &&
			-1.0 < get_value(a2_coeffs, channel, band) && get_value(a2_coeffs, channel, band) < 1.0;
	}
	else if (amp_type == 0x9C || amp_type == 0xA5 || amp_type == 0xAB) {
		// The following applies for all coefficients on the AX-Mini4 v3/4 and AX-Mini4+: -4.0 < coeff < +4.0
		return -4.0 < get_value(b0_coeffs, channel, band) && get_value(b0_coeffs, channel, band) < 4.0 &&
			-4.0 < get_value(b1_coeffs, channel, band) && get_value(b1_coeffs, channel, band) < 4.0 &&
			-4.0 < get_value(b2_coeffs, channel, band) && get_value(b2_coeffs, channel, band) < 4.0 &&
			-4.0 < get_value(a1_coeffs, channel, band) && get_value(a1_coeffs, channel, band) < 4.0 &&
			-4.0 < get_value(a2_coeffs, channel, band) && get_value(a2_coeffs, channel, band) < 4.0;
	}
	else
		return true;
}

function get_fs()
{
	if (get_amp_type() == 0x9C || get_amp_type() == 0xA5 || get_amp_type() == 0xAB)	// AX-Mini4 v3/4 and AX-Mini4+: biquads run at 48kHz
		return 48000;
	// Biquads on all other amplifier types (including Mini4 v2) are running at 96kHz.
	return 96000;
}

function get_fN()
{
	return get_fs() / 2;
}

function check_fc_range(fc)
{
	if (fc > get_fN())
		return get_fN();
	if (fc < Fc_min)
		return Fc_min;
	return fc;
}

function check_gain_range(gain)
{
	if (gain < gain_min)
		return gain_min;
	if (gain > gain_max)
		return gain_max;
	return gain;
}

function check_q_range(q)
{
	if (q < q_min)
		return q_min;
	if (q > q_max)
		return q_max;
	return q;
}

function GetTickPos(val) {
	return Math.log(val / (f_min * get_fN())) / (2 * Math.log(1 / f_min));
}

function GetTickVal(pos) {
	return Math.exp(Math.log(1 / f_min) * pos * 2) * f_min * get_fN();
}

function XTickFormatter(xval) {
	return GetTickVal(xval).toFixed(0);
}

function TrackFormatter(obj) {
	return GetTickVal(parseFloat(obj.x)).toFixed(0) + ' Hz, ' + parseFloat(obj.y).toFixed(1) + ' dB';
}

function plot_filter_response() {
	var len = 512;
	var eq_responses = [];
	var sum_eq_responses = [];
	var colours = [];
	var ymax = 12;
	var ymin = -12;

	// First fill sum_eq_responses with 0
	for (var x = 0; x < len; x++)
		sum_eq_responses.push([x_range * x / (len - 1) / 2, 0]);

	for (var band = 0; band < get_num_bands(); band++) {
		if (get_value(enables, channel_curr, band)) {
			var filter_type = get_value(filter_types, channel_curr, band);
			var Fc = get_value(frequencies, channel_curr, band);
			var Q = get_value(Qs, channel_curr, band);
			var gain = get_value(gains, channel_curr, band);
			var norm;
			var V = Math.pow(10, Math.abs(gain) / 20);
			var K = Math.tan(Math.PI * Fc / get_fs());
			var b0, b1, b2, a1, a2;

			// Calculate coefficients for the selected filter type. a1 and a2 are the feedback coefficients ("poles").
			// b0, b1 and b2 are not feeding back ("zeros"). See https://en.wikipedia.org/wiki/Digital_biquad_filter
			switch (filter_type) {
				case 1 :   // low pass
					norm = 1 / (1 + K / Q + K * K);
					b0 = K * K * norm;
					b1 = 2 * b0;
					b2 = b0;
					a1 = 2 * (K * K - 1) * norm;
					a2 = (1 - K / Q + K * K) * norm;
					break;
				case 2 :   // high pass
					norm = 1 / (1 + K / Q + K * K);
					b0 = 1 * norm;
					b1 = -2 * b0;
					b2 = b0;
					a1 = 2 * (K * K - 1) * norm;
					a2 = (1 - K / Q + K * K) * norm;
					break;
				case 3 :   // low shelf
					if (gain >= 0) {
						norm = 1 / (1 + Math.sqrt(2) * K + K * K);
						b0 = (1 + Math.sqrt(2*V) * K + V * K * K) * norm;
						b1 = 2 * (V * K * K - 1) * norm;
						b2 = (1 - Math.sqrt(2*V) * K + V * K * K) * norm;
						a1 = 2 * (K * K - 1) * norm;
						a2 = (1 - Math.sqrt(2) * K + K * K) * norm;
					}
					else {
						norm = 1 / (1 + Math.sqrt(2*V) * K + V * K * K);
						b0 = (1 + Math.sqrt(2) * K + K * K) * norm;
						b1 = 2 * (K * K - 1) * norm;
						b2 = (1 - Math.sqrt(2) * K + K * K) * norm;
						a1 = 2 * (V * K * K - 1) * norm;
						a2 = (1 - Math.sqrt(2*V) * K + V * K * K) * norm;
					}
					break;
				case 4 :   // high shelf
					if (gain >= 0) {
						norm = 1 / (1 + Math.sqrt(2) * K + K * K);
						b0 = (V + Math.sqrt(2*V) * K + K * K) * norm;
						b1 = 2 * (K * K - V) * norm;
						b2 = (V - Math.sqrt(2*V) * K + K * K) * norm;
						a1 = 2 * (K * K - 1) * norm;
						a2 = (1 - Math.sqrt(2) * K + K * K) * norm;
					}
					else {
						norm = 1 / (V + Math.sqrt(2*V) * K + K * K);
						b0 = (1 + Math.sqrt(2) * K + K * K) * norm;
						b1 = 2 * (K * K - 1) * norm;
						b2 = (1 - Math.sqrt(2) * K + K * K) * norm;
						a1 = 2 * (K * K - V) * norm;
						a2 = (V - Math.sqrt(2*V) * K + K * K) * norm;
					}
					break;
				default :  // peak (band)
					if (gain >= 0) {
						norm = 1 / (1 + 1/Q * K + K * K);
						b0 = (1 + V/Q * K + K * K) * norm;
						b1 = 2 * (K * K - 1) * norm;
						b2 = (1 - V/Q * K + K * K) * norm;
						a1 = b1;
						a2 = (1 - 1/Q * K + K * K) * norm;
					}
					else {
						norm = 1 / (1 + V/Q * K + K * K);
						b0 = (1 + 1/Q * K + K * K) * norm;
						b1 = 2 * (K * K - 1) * norm;
						b2 = (1 - 1/Q * K + K * K) * norm;
						a1 = b1;
						a2 = (1 - V/Q * K + K * K) * norm;
					}
					break;
			}
			set_value(b0_coeffs, channel_curr, band, b0);
			set_value(b1_coeffs, channel_curr, band, b1);
			set_value(b2_coeffs, channel_curr, band, b2);
			set_value(a1_coeffs, channel_curr, band, a1);
			set_value(a2_coeffs, channel_curr, band, a2);
			// Calculate the biquad filter response using the above coefficients using a logarithmic scale. The x scale of the
			// graph is 0 to 0.5 which is with respect to the sample rate.
			var eq_band_response = [];
			var draw = false;
			for (var x = 0; x < len; x++) {
				var w;
				w = Math.exp(Math.log(1 / f_min) * x_range * x / (len - 1)) * f_min * Math.PI;
				var phi = Math.pow(Math.sin(w / 2), 2);
				var y = Math.log(Math.pow(b0 + b1 + b2, 2) - 4
						* (b0 * b1 + 4 * b0 * b2 + b1 * b2) * phi + 16
						* b0 * b2 * phi * phi)
					- Math.log(Math.pow(1 + a1 + a2, 2) - 4 * (a1 + 4 * a2 + a1 * a2)
						* phi + 16 * a2 * phi * phi);
				y = y * 10 / Math.LN10;
				if (y == -Infinity)
					y = -200;
				if (y > 0.01 || y < -0.01)
					draw = true;
				// add to eq_band_response and adjust ranges if required
				eq_band_response.push([x_range * x / (len - 1) / 2, y]);
				ymin = Math.min(y, ymin);
				ymax = Math.max(y, ymax);
				// add to sum_eq_responses
				y += sum_eq_responses[x][1];
				sum_eq_responses[x][1] = y;
			}
			if (draw) {
				eq_responses.push(eq_band_response);
				// add colours for each band
				switch (band) {
					case 0 :
						colours.push('#F06060');
						break;
					case 1 :
						colours.push('orange');
						break;
					case 2 :
						colours.push('gold');
						break;
					case 3 :
						colours.push('#00E080');
						break;
					case 4 :
						colours.push('#00C0C0');
						break;
					case 5 :
						colours.push('#00A0F0');
						break;
					case 6 :
						colours.push('#C060F0');
						break;
					case 7 :
						colours.push('#FF1493');
						break;
					case 8 :
						colours.push('#FFA07A');
						break;
					case 9 :
						colours.push('#D2691E');
						break;
				}
			}
			// If the filter cannot be realized then show it in red.
			if (validate_coefficients(channel_curr, band)) {
				$('td#cell_sliderFc_' + band).css('background-color','inherit');
				$('td#cell_Fc_' + band).css('background-color','inherit');
				$('td#cell_sliderGain_' + band).css('background-color','inherit');
				$('td#cell_Gain_' + band).css('background-color','inherit');
				$('td#cell_sliderQ_' + band).css('background-color','inherit');
				$('td#cell_Q_' + band).css('background-color','inherit');
				$('td#cell_type_' + band).css('background-color','inherit');
			}
			else {
				$('td#cell_sliderFc_' + band).css('background-color','red');
				$('td#cell_Fc_' + band).css('background-color','red');
				$('td#cell_sliderGain_' + band).css('background-color','red');
				$('td#cell_Gain_' + band).css('background-color','red');
				$('td#cell_sliderQ_' + band).css('background-color','red');
				$('td#cell_Q_' + band).css('background-color','red');
				$('td#cell_type_' + band).css('background-color','red');
			}
			$('td#cell_sliderFc_' + band).css('opacity','1');
			$('td#cell_Fc_' + band).css('opacity','1');
			$('td#cell_sliderGain_' + band).css('opacity', (filter_type==1||filter_type==2 ? '0.4' : '1'));	// gain only relevant for band filter, not low/high pass
			$('td#cell_Gain_' + band).css('opacity', (filter_type==1||filter_type==2 ? '0.4' : '1'));
			$('td#cell_sliderQ_' + band).css('opacity','1');
			$('td#cell_Q_' + band).css('opacity','1');
			$('td#cell_type_' + band).css('opacity','1');
		}	// if band enabled
		else {
			// Reduce the opacity of the controls for disabled bands
			$('td#cell_sliderFc_' + band).css('opacity','0.4');
			$('td#cell_Fc_' + band).css('opacity','0.4');
			$('td#cell_sliderGain_' + band).css('opacity','0.4');
			$('td#cell_Gain_' + band).css('opacity','0.4');
			$('td#cell_sliderQ_' + band).css('opacity','0.4');
			$('td#cell_Q_' + band).css('opacity','0.4');
			$('td#cell_type_' + band).css('opacity','0.4');
		}
	}	// for each band
	eq_responses.push(sum_eq_responses);
	colours.push('#E0E0FF');
	// Find peak gain from the sum curve and adjust ranges if the sum exceeds current min/max
	peak_gain = -100;
	for (var x = 0; x < len; x++) {
		var y = sum_eq_responses[x][1];
		ymin = Math.min(y, ymin);
		ymax = Math.max(y, ymax);
		peak_gain = Math.max(y, peak_gain);
	}
	// Limit ymin to -20, otherwise it goes down forever with high/low pass filter types.
	if (ymin < -20)
		ymin = -20;

	// We want 10, 100, 1000, 10000 Hz ticks so work out their values. This is the inverse of what the tick formatter does.
	var xticks = [];
	xticks[0]  = GetTickPos(10);
	xticks[1]  = GetTickPos(20);
	xticks[2]  = GetTickPos(40);
	xticks[3]  = GetTickPos(100);
	xticks[4]  = GetTickPos(200);
	xticks[5]  = GetTickPos(400);
	xticks[6]  = GetTickPos(1000);
	xticks[7]  = GetTickPos(2000);
	xticks[8]  = GetTickPos(4000);
	xticks[9]  = GetTickPos(10000);
	xticks[10] = GetTickPos(20000);
	var xminorticks = [];
	xminorticks[0]  = GetTickPos(30);
	xminorticks[1]  = GetTickPos(50);
	xminorticks[2]  = GetTickPos(60);
	xminorticks[3]  = GetTickPos(70);
	xminorticks[4]  = GetTickPos(80);
	xminorticks[5]  = GetTickPos(90);
	xminorticks[6]  = GetTickPos(300);
	xminorticks[7]  = GetTickPos(500);
	xminorticks[8]  = GetTickPos(600);
	xminorticks[9]  = GetTickPos(700);
	xminorticks[10] = GetTickPos(800);
	xminorticks[11] = GetTickPos(900);
	xminorticks[12] = GetTickPos(3000);
	xminorticks[13] = GetTickPos(5000);
	xminorticks[14] = GetTickPos(6000);
	xminorticks[15] = GetTickPos(7000);
	xminorticks[16] = GetTickPos(8000);
	xminorticks[17] = GetTickPos(9000);
	var yticks = [-18, -12, -6, 0, 6, 12, 18];
	var yminorticks = [-15, -9, -3, 3, 9, 15];
	// Draw the filter responses. See http://www.humblesoftware.com/flotr2/documentation for information.
	Flotr.draw(document.getElementById('graph'), eq_responses,
		{
			colors:colours,
			grid: {minorVerticalLines: true, minorHorizontalLines: true, color: '#E0F0FF', tickColor: 'gray'},
			yaxis: {title: 'dB', max: ymax, min: ymin, ticks: yticks, minorTicks: yminorticks},
			xaxis: {title: 'Frequency (Hz)', ticks: xticks, minorTicks: xminorticks, tickFormatter: XTickFormatter},
			mouse: {track: true, relative:true, trackDecimals:4, trackFormatter:TrackFormatter}
		}
	);
}

function set_enable(channel, band, enable)
{
	set_value(enables, channel, band, enable);
	if (channel == channel_curr)
		$('input#enable_band_' + band).prop('checked', get_value(enables, channel, band));
}

function bypass_click()
{
	for (var band = 0; band < get_num_bands(); band++)
		set_enable(channel_curr, band, !($('input#bypass').prop('checked')));
	plot_filter_response();
}

function check_bypass_checkbox()
{
	// Check if any bands are enabled and if so, clear the bypass checkbox. If none are enabled then check the bypass checkbox.
	var any_enabled = false;
	for (var band = 0; band < get_num_bands(); band++)
		if (get_value(enables, channel_curr, band))
			any_enabled = true;
	$('input#bypass').prop('checked', !any_enabled);
}

function band_enable_click(band)
{
	set_value(enables, channel_curr, band, $('input#enable_band_' + band).prop('checked'));
	check_bypass_checkbox();
	plot_filter_response();
}

function set_fc_textfield(channel, band, fc)
{
	set_value(frequencies, channel, band, fc);
	if (channel_curr == channel)
		$('input#Fc_' + band).val(fc);
}

function set_fc_slider(channel, band, fc)
{
	set_value(frequencies, channel, band, fc);
	if (channel_curr == channel)
		$('input#sliderFc_' + band).val(1000 * GetTickPos(fc));
}

function set_fc(channel, band, fc)
{
	if (fc === undefined)
		fc = get_value(frequencies, channel, band);
	fc = check_fc_range(fc);
	set_fc_textfield(channel, band, fc);
	set_fc_slider(channel, band, fc);
}

function change_fc_textfield(band)
{
	set_fc_slider(channel_curr, band, check_fc_range(parseFloat($('input#Fc_' + band).val())));
	plot_filter_response();
}

function change_fc_slider(band)
{
	set_fc_textfield(channel_curr, band, check_fc_range(GetTickVal($('input#sliderFc_' + band).val() / 1000).toFixed(0)));
	plot_filter_response();
}

function set_gain_textfield(channel, band, gain)
{
	set_value(gains, channel, band, gain);
	if (channel == channel_curr)
		$('input#Gain_' + band).val(gain);
}

function set_gain_slider(channel, band, gain)
{
	set_value(gains, channel, band, gain);
	if (channel == channel_curr)
		$('input#sliderGain_' + band).val(gain);
}

function set_gain(channel, band, gain)
{
	if (gain === undefined)
		gain = get_value(gains, channel, band);
	gain = check_gain_range(gain);
	set_gain_textfield(channel, band, gain);
	set_gain_slider(channel, band, gain);
}

function change_gain_textfield(band)
{
	set_gain_slider(channel_curr, band, check_gain_range(parseFloat($('input#Gain_' + band).val())));
	plot_filter_response();
}

function change_gain_slider(band)
{
	set_gain_textfield(channel_curr, band, $('input#sliderGain_' + band).val());
	plot_filter_response();
}

function set_q_textfield(channel, band, q)
{
	set_value(Qs, channel, band, q);
	if (channel == channel_curr)
		$('input#Q_' + band).val(q);
}

function set_q_slider(channel, band, q)
{
	set_value(Qs, channel, band, q);
	if (channel == channel_curr)
		$('input#sliderQ_' + band).val(q * 1000);
}

function set_q(channel, band, q)
{
	if (q === undefined)
		q = get_value(Qs, channel, band);
	q = check_q_range(q);
	set_q_textfield(channel, band, q);
	set_q_slider(channel, band, q);
}

function change_q_textfield(band)
{
	set_q_slider(channel_curr, band, check_q_range(parseFloat($('input#Q_' + band).val())));
	plot_filter_response();
}

function change_q_slider(band)
{
	set_q_textfield(channel_curr, band, $('input#sliderQ_' + band).val() / 1000);
	plot_filter_response();
}

function set_filter_type(channel, band, ftype)
{
	set_value(filter_types, channel, band, ftype);
	$('#band'+band+'_bd').removeClass('active');
	$('#band'+band+'_lp').removeClass('active');
	$('#band'+band+'_hp').removeClass('active');
	$('#band'+band+'_ls').removeClass('active');
	$('#band'+band+'_hs').removeClass('active');
	switch (get_value(filter_types, channel, band)) {
		case 0 :
			$('#band'+band+'_bd').addClass('active');
			break;
		case 1 :
			$('#band'+band+'_lp').addClass('active');
			break;
		case 2 :
			$('#band'+band+'_hp').addClass('active');
			break;
		case 3 :
			$('#band'+band+'_ls').addClass('active');
			break;
		case 4 :
			$('#band'+band+'_hs').addClass('active');
			break;
	}
}

function filter_type_change(band, ftype)
{
	set_filter_type(channel_curr, band, ftype);
	if (ftype==1 || ftype==2) {	// low pass and high pass
		if (get_value(Qs, channel_curr, band) > 0.8) {
			if (confirm('A better filter roll-off characteristic is achieved with a Q of about 0.8. Set Q to 0.8?'))
				set_q(channel_curr, band, 0.8);
		}
	}
	plot_filter_response();
}

function channel_change()
{
	var channel_new = Number($('select#channel').val());
	if (channel_new == 0 && channel_curr != 0) {
		// Previously either "Left" or "Right" was selected and now "Both" is selected: check if the left and right settings are the
		// same and if not, ask the user what to do
		if (!both_eq_channels_same_all_bands()) {
			if (!confirm('The left and right settings are different. Selecting "Both channels" will overwrite the right channel with the left channel settings.\r\nWould you like to continue?')) {
				$('select#channel').val(channel_curr);
				return;
			}
			// Overwrite the right channel settings.
			for (var band = 0; band < get_num_bands(); band++) {
				enables[2][band]      = enables[1][band];
				filter_types[2][band] = filter_types[1][band];
				frequencies[2][band]  = frequencies[1][band];
				gains[2][band]        = gains[1][band];
				Qs[2][band]           = Qs[1][band];
				a1_coeffs[2][band]    = a1_coeffs[1][band];
				a2_coeffs[2][band]    = a2_coeffs[1][band];
				b0_coeffs[2][band]    = b0_coeffs[1][band];
				b1_coeffs[2][band]    = b1_coeffs[1][band];
				b2_coeffs[2][band]    = b2_coeffs[1][band];
			}
		}
	}
	channel_curr = channel_new;
	for (band = 0; band < get_num_bands(); band++) {
		set_enable(channel_curr, band);
		set_filter_type(channel_curr, band);
		set_fc(channel_curr, band);
		set_gain(channel_curr, band);
		set_q(channel_curr, band);
	}
	plot_filter_response();
}

function zone_cmd()
{
	return to_hex(encode_zone(current_zone));
}

function send_settings(channel, band)
{
	var a1 = get_value(a1_coeffs, channel, band);
	var a2 = get_value(a2_coeffs, channel, band);
	var b0 = get_value(b0_coeffs, channel, band);
	var b1 = get_value(b1_coeffs, channel, band);
	var b2 = get_value(b2_coeffs, channel, band);
	var s_command = "21" + zone_cmd() + to_hex((channel << 6) | band) +
		to_hex((get_value(enables, channel, band) ? 1 : 0) | (get_value(filter_types, channel, band) << 1)) +
		to_hex(Math.ceil(peak_gain)) +
		to_hex_16(Math.round(get_value(frequencies, channel, band))) +
		to_hex(Math.round(get_value(gains, channel, band) * 10)) +
		to_hex_16(Math.round(get_value(Qs, channel, band) * 1000)) +
		to_hex_32(Math.round((a1 != null ? a1 : 0) * (1<<28))) +
		to_hex_32(Math.round((a2 != null ? a2 : 0) * (1<<28))) +
		to_hex_32(Math.round((b0 != null ? b0 : 0) * (1<<28))) +
		to_hex_32(Math.round((b1 != null ? b1 : 0) * (1<<28))) +
		to_hex_32(Math.round((b2 != null ? b2 : 0) * (1<<28))) + "\r\n";
	//console.log(s_command);
	socket.send (s_command);
}

function apply_settings()
{
	for (var band = 0; band < get_num_bands(); band++) {
		if (both_eq_channels_same(band)) {
			send_settings(0, band);
		}
		else {
			send_settings(1, band);
			send_settings(2, band);
		}
	}
}

function get_int32(data)
{
	var i = (data[0] << 24) | (data[1] << 16) | (data[2] << 8) | data[3];
	return (i >= 0x80000000) ? i - 0x100000000 : i;
}

function command_processing_callback (command, zone, data)
{
	if (zone == current_zone || zone == 0xFF) {
		switch (command) {
			case 0x21 :
				if (data.length >= 28) {
					var band = data[0] & 0x0f;
					var channel = data[0] >> 6;	// 0=both, 1=left, 2=right
					if (band < get_num_bands() && channel <= (get_capabilities(get_amp_type()).eq_separate_channels ? 2 : 0)) {
						var fc = (data[3] << 8) | data[4];
						var gain = (data[5] >= 128 ? data[5] - 256 : data[5]) / 10.0;
						var q = ((data[6] << 8) | data[7]) / 1000;
						set_enable(channel, band, (data[1] & 0x01) != 0);
						set_filter_type(channel, band, (data[1] & 0x0e) >> 1);
						if (fc != 0)
							set_fc(channel, band, fc);
						if (gain != 0)
							set_gain(channel, band, gain);
						if (q != 0)
							set_q(channel, band, q);
						// Load the coefficients in case they are not re-calculated but need to be sent back.
						set_value(a1_coeffs, channel, band, get_int32(data.slice(8,12)) / (1<<28));
						set_value(a2_coeffs, channel, band, get_int32(data.slice(12,16)) / (1<<28));
						set_value(b0_coeffs, channel, band, get_int32(data.slice(16,20)) / (1<<28));
						set_value(b1_coeffs, channel, band, get_int32(data.slice(20,24)) / (1<<28));
						set_value(b2_coeffs, channel, band, get_int32(data.slice(24,28)) / (1<<28));
						if (channel == channel_curr) {
							check_bypass_checkbox();
							plot_filter_response();
						}
						if (channel_curr == 0 && channel != 0) {
							// The current channel selection is "both" but there are different settings for left and right.
							alert("Settings for left and right channels are different. Showing the left channel.");
							$('select#channel').val(1);	// show left channel
							channel_change();
						}
					}
				}
				break;
		}
	}
}	// command_processing_callback

function show_defaults()
{
	$('input#bypass').prop('checked', true);
	if (get_num_bands() == 10) {
		set_fc(channel_curr, 0, 32);
		set_fc(channel_curr, 1, 64);
		set_fc(channel_curr, 2, 125);
		set_fc(channel_curr, 3, 250);
		set_fc(channel_curr, 4, 500);
		set_fc(channel_curr, 5, 1000);
		set_fc(channel_curr, 6, 2000);
		set_fc(channel_curr, 7, 4000);
		set_fc(channel_curr, 8, 8000);
		set_fc(channel_curr, 9, 16000);
		$('p#info_10_band').show();
	}
	else if (get_num_bands() == 7) {
		set_fc(channel_curr, 0, 50);
		set_fc(channel_curr, 1, 120);
		set_fc(channel_curr, 2, 300);
		set_fc(channel_curr, 3, 700);
		set_fc(channel_curr, 4, 1600);
		set_fc(channel_curr, 5, 4000);
		set_fc(channel_curr, 6, 10000);
	}
	else if (get_num_bands() == 4) {
		set_fc(channel_curr, 0, 80);
		set_fc(channel_curr, 1, 350);
		set_fc(channel_curr, 2, 1600);
		set_fc(channel_curr, 3, 8000);
	}
	for (band = 0; band < get_num_bands(); band++) {
		set_enable(channel_curr, band, false);
		set_filter_type(channel_curr, band, 0);
		set_gain(channel_curr, band, 0);
		set_q(channel_curr, band, 1.0);
	}
	plot_filter_response();
}

jQuery(document).ready(function( $ ) {
	var n_band;

	current_zone = sessionStorage.getItem ("zone");
	if (current_zone == null) {
		alert ("No selected zone.");
		navigate_to('/zones.html');
		return;
	}
	current_zone = Number(current_zone);
	$('span#zone_name').text(sessionStorage.getItem ("zone_name" + current_zone));

	if (get_fs() == 48000) {
		f_min = 0.0008;
		x_range = 1.0;
	}
	for (n_band = get_num_bands(); n_band < max_bands; n_band++) {
		$('td#header_band_' + n_band).hide();
		$('td#cell_sliderFc_' + n_band).hide();
		$('td#cell_Fc_' + n_band).hide();
		$('td#cell_sliderGain_' + n_band).hide();
		$('td#cell_Gain_' + n_band).hide();
		$('td#cell_sliderQ_' + n_band).hide();
		$('td#cell_Q_' + n_band).hide();
		$('td#cell_type_' + n_band).hide();
	}
	if (!get_capabilities(get_amp_type()).eq_separate_channels)
		$('div#channel').hide();
	else
		$('p#info_channels').show();

	show_defaults();

	socket = new WebSocket(axium_websocket_url(), "command.axiumcontrol.com");
	socket.onmessage = function(event) {
		process_axium_command (event.data, command_processing_callback);
	};

	// Query settings
	socket.onopen = function(event) {
		socket.send("21" + zone_cmd() + "\r\n");
	};
});

function apply_default_settings()
{
	show_defaults();
	apply_settings();
}
