<?php

$sys_timezone = null;
$utc_timezone = new DateTimeZone('UTC');

function sortTimezone($a, $b) {
	global $utc_timezone;
	$now = new DateTime('now', $utc_timezone);
	if ($a->getOffset($now) == $b->getOffset($now)) {
		return strcmp($a->getName(), $b->getName());
	}
	return ($a->getOffset($now) < $b->getOffset($now)) ? -1 : 1;
}

function Timezones($country, $continent) {
	global $utc_timezone;
	$result = array();
	if (is_array($timezones = DateTimeZone::listIdentifiers()) === true) {
		if ((strlen($country) == 2) && (defined('DateTimeZone::PER_COUNTRY') === true)) {
			$timezones = DateTimeZone::listIdentifiers(DateTimeZone::PER_COUNTRY, $country);
		}
		foreach (preg_grep('~' . preg_quote($continent, '~') . '/~i', $timezones) as $id) {
			$result[] = new DateTimeZone($id);
		}
		if (array_search($utc_timezone, $result) === false)
			$result[] = $utc_timezone;
		$timezones = $result;
		$result = array();
		usort($timezones, 'sortTimezone');
		foreach ($timezones as $timezone) {
			$dt = new DateTime('now', $timezone);
			$key = $timezone->getName();
			$result[$key] = sprintf('(%s) %s', $dt->format('\G\M\T P'), ltrim(strstr($key, '/'), '/'));
		}
	}

	return str_replace(array('GMT +00:00', '_', '/'), array('UTC', ' ', ' - '), $result);
}

function create_timezone_selector($country = null, $continent = null) {
	global $sys_timezone;
	$result = Timezones($country, $continent);
	$html = '<select id="stbSysTimezone" style="width:100%" onchange="saveTimezone()">';
	foreach ($result as $key => $value) {
		$html .= '<option ';
		if (strcmp($key, $sys_timezone) === 0)
			$html .= 'selected ';
		$html .= 'value="'.$key.'">'.$value.'</option>';
	}
	$html .= '</select>';
	echo $html;
}

function get_timezone() {
	global $sys_timezone;
	if ($sys_timezone === null) {
		//$sys_timezone = shell_exec("/usr/bin/sudo /usr/bin/_ax_timezone.sh -g");
		exec("/usr/bin/sudo /usr/bin/_ax_timezone.sh -g", $output);
		$sys_timezone = isset($output[0]) ? $output[0] : "";
		if (strlen($sys_timezone) == 0)
			$sys_timezone = 'UTC';
	}
	return $sys_timezone;
}

function load_timezone_data() {
	date_default_timezone_set(get_timezone());
	create_timezone_selector(isset($_POST['country']) ? $_POST['country'] : null, isset($_POST['continent']) ? $_POST['continent'] : null);
}

function set_timezone($timezone) {
	shell_exec("/usr/bin/sudo /usr/bin/_ax_timezone.sh -s ".$timezone);
}

if ($_SERVER['REQUEST_METHOD'] == "OPTIONS") {
	header("Access-Control-Allow-Origin: *");
	if (isset($_SERVER['HTTP_ACCESS_CONTROL_REQUEST_METHOD']))
		header("Access-Control-Allow-Methods: GET, POST, OPTIONS");
	if (isset($_SERVER['HTTP_ACCESS_CONTROL_REQUEST_HEADERS']))
		header("Access-Control-Allow-Headers: Authorization, Content-Type, Origin, Accept, X-Requested-With");
	header("Access-Control-Max-Age: 86400");
	exit(0);
} else if (isset($_REQUEST['func'])) {
	header("Access-Control-Allow-Origin: *");
	header("Access-Control-Max-Age: 86400");
	switch ($_REQUEST['func']) {
		case "get_timezone":
			echo get_timezone();
			break;
		case "set_timezone":
			if (isset($_POST['data'])) {
				set_timezone($_POST['data']);
			}
			break;
		case "load_timezone_data":
			load_timezone_data();
			break;
	}
}

?>
