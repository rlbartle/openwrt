<?php

define('FIRST_PAGE_ID', 0xFE00);
define('MAX_SOURCES', 12); //XXX depends on model, so better to pass num sources as parameter..

// function var_error_log( $object=null ){
//     ob_start();                    // start buffer capture
//     var_dump( $object );           // dump the values
//     $contents = ob_get_contents(); // put the buffer into a variable
//     ob_end_clean();                // end capture
//     error_log( $contents );        // log contents of the result of var_dump( $object )
// }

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
			header("Content-Type: image/png");
			header("Content-Length: " . $_len);
		}	
	}
	return $object;
}

function load_src_ctrl() {
// 	var src_ctrl_data=[
// 		[0,0xFE00,
// 			[19,57,54,"Fav1",0,0]
// 		]
// 	];

	$response = "src_ctrl_data = [\r\n";

	$filename = "/home/axium/projects/.objects";
	$handle = @fopen($filename, "rb");
	$first = TRUE;
	if ($handle !== FALSE) {
		for ($i = 0; $i < MAX_SOURCES; $i++) {
			$object = loadObject($i + FIRST_PAGE_ID, $handle);
			if ($object) {
				if ($first) $first = FALSE;
				else $response .= ",\r\n";

				$response .= "\t[" . $i . "," . ($i + FIRST_PAGE_ID);

	// 			u_int8_t source_id;
	// 			u_int8_t item_count;
	// 			u_int8_t reserve[14];
	// 			struct ax_page_item page_items[];

				//$source_id = ord($object[0]);
				$item_count = ord($object[1]);
				//14 bytes of reserve..

// 					u_int16_t command_id;
// 					u_int16_t icon_id;
// 					u_int16_t icon_width;
// 					u_int16_t icon_height;
// 					bool execute_simple;
// 					u_int8_t event_source;
// 					u_int8_t event_output;
// 					u_int8_t reserve1;
// 					u_int16_t reserve2;
// 					char name[32];

				for ($i2 = 0; $i2 < $item_count; $i2++) {
					$offset = 15 + (46 * $i2);
					//$command_id = ord($object[$offset]) | (ord($object[$offset + 1]) << 8);
					$icon_id = (ord($object[$offset + 2]) << 8) | ord($object[$offset + 3]);
					$icon_width = (ord($object[$offset + 4]) << 8) | ord($object[$offset + 5]);
					$icon_height = (ord($object[$offset + 6]) << 8) | ord($object[$offset + 7]);
					$simple_exec = ord($object[$offset + 8]);
					$name = chop(substr($object, $offset + 15, 32));

					$response .= ",\r\n\t\t[" . $icon_id . "," . $icon_width . "," . $icon_height . "," . '"' . $name . '"' . "," . $i2 . "," . $simple_exec . "]";
				}

				$response .= "\r\n\t]";
			}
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
			case "load_src_ctrl": {
				load_src_ctrl(); 
				break;
			}
		}
	}
} else {
	//If a query string is given, then treat it as an image id to request from the objects list..
	echo loadObject($_SERVER['QUERY_STRING']);
}

?>
