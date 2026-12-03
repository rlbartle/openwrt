<?php
 
// var permissions_data=[
// 0xFFFFFFFF,0xFFFFFFFF,0xFFFFFFFF,
// 0xFFFFFF,
// 0xFFFF,
// 0x03,
// 0xFFFFFFFF];


// //Default permissions
// permissions.zone[0] = 0xFFFFFFFF;
// permissions.zone[1] = 0xFFFFFFFF;
// permissions.zone[2] = 0xFFFFFFFF;
// permissions.source = 0x00FFFFFF;
// permissions.preset = 0xFFFF;
// #if (ENABLE_DISTRIBUTED_SOURCES)
// 	permissions.flags = 0x03;
// 	permissions.distributed_source = 0xFFFFFFFF;
// #else
// 	permissions.flags = 0x01;
// #endif

// "var permissions_data=[\r\n0x%8h,0x%8h,0x%8h,\r\n0x%6h,\r\n0x%4h,\r\n0x%2h,\r\n0x%8h];\r\n",

// function var_error_log( $object=null ){
//     ob_start();                    // start buffer capture
//     var_dump( $object );           // dump the values
//     $contents = ob_get_contents(); // put the buffer into a variable
//     ob_end_clean();                // end capture
//     error_log( $contents );        // log contents of the result of var_dump( $object )
// }

define('PERMISSIONS_DATA_ID', 0xFF06);

function loadObject($object_id, $handle = null) {
	$filename = null;
	if ($handle == null) {
		$filename = "/home/axium/projects/.objects";
		$handle = fopen($filename, "rb");
	}
	$object = null;
	$_len = 0;
	if ($handle !== FALSE) {
		while ($_len == 0) {
			$temp = fread($handle, 2);
			if ($temp != FALSE)
				$_len = ord($temp[0]) | (ord($temp[1]) << 8);

			if ($_len == 0)
				break;

			$temp = fread($handle, 2);
			$_id = ord($temp[0]) | (ord($temp[1]) << 8);

			fseek($handle, 1, SEEK_CUR);

			if ($_id == $object_id) {
				$object = fread($handle, $_len);
				break;
			}

			fseek($handle, $_len, SEEK_CUR);
			$_len = 0;
		}
		if ($filename != null) {
			fclose($handle);
		}	
	}
	return $object;
}

function load_permissions() {
// var permissions_data = [
// 	0xFFFFFFFF, 0xFFFFFFFF, 0xFFFFFFFF,
// 	0xFFFFFF,
// 	0xFFFF,
// 	0x03,
// 	0xFFFFFFFF
// ];

	$response = "permissions_data = [\r\n";

	$filename = "/home/axium/projects/.objects";
	$handle = fopen($filename, "rb");
	if ($handle !== FALSE) {
		$object = loadObject(PERMISSIONS_DATA_ID, $handle);
		if ($object) {
			// zone[0], zone[1], zone[2],
			// source,
			// preset,
			// flags
			// distributed_source

			$response .= 0xFFFFFFFF . "," . 0xFFFFFFFF . "," . 0xFFFFFFFF . ",";
			$response .= 0xFFFFFF . ",";
			$response .= 0xFFFF . ",";
			$response .= 0x03 . ",";
			$response .= 0xFFFFFFFF . ",";
		}

		fclose($handle);
	}

	$response .= "\r\n];";

	header("Content-Type: text/plain");
	header("Content-Length: " . strlen($response));
	echo $response;
}

if ($_SERVER['REQUEST_METHOD'] === 'POST') {
    if (isset($_REQUEST['func'])) {
		switch ($_REQUEST['func']) {
			case "load_permissions": {
				load_permissions(); 
				break;
			}
		}
	}
}

?>