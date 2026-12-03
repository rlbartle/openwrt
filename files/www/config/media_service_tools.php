<?php
 
define('first_service_type', 0);
define('pandora_service_type', 0);
define('tunein_service_type', 1);
define('deezer_service_type', 2);
define('tidal_service_type', 3);
define('upnp_controller_service_type', 4);
define('samba_service_type', 5);
define('spotify_service_type', 6);
define('airplay_service_type', 7);
define('audiocast_service_type', 8);
define('upnp_server_service_type', 9);
define('favourites_service_type', 10);
define('custom_url_service_type', 11);
define('iheart_radio_service_type', 12);
define('bluetooth_service_type', 13);
define('tidal_connect_service_type', 14);
define('usbstorage_service_type', 15);
define('last_service_type', 15);

$guid = null;
$iv = null;

function loadSettings()
{
	$result_array = array();

	//Media Service List
	$filename = "/home/axium/projects/.media_services";
	$handle = @fopen($filename, "rb");
	if ($handle !== FALSE) {
		$filesize = filesize($filename);
		if ($filesize > 0)
			$packed = fread($handle, $filesize);
		else
			$packed = "\0";
		fclose($handle);
		for ($i = 1, $count = ord($packed[0]); $i <= $count; $i++) {
			//Type
			switch (ord($packed[$i])) {
			case pandora_service_type:
				//Pandora
				$filename = "/home/axium/projects/.pandora_settings";
				$handle = @fopen($filename, "rb");
				if ($handle !== FALSE) {
					$filesize = filesize($filename);
					if ($filesize > 0)
						$packed .= fread($handle, $filesize);
					fclose($handle);
					if ($filesize == 0)
						goto empty_settings;
				} else goto empty_settings;	
				break;
				
			case tidal_service_type:
				//Tidal
				$filename = "/home/axium/projects/.tidal_settings";
				$handle = @fopen($filename, "rb");
				if ($handle !== FALSE) {
					$filesize = filesize($filename);
					if ($filesize > 0)
						$packed .= fread($handle, $filesize);
					fclose($handle);
					if ($filesize == 0)
						goto empty_settings;
				} else goto empty_settings;	
				break;

			case samba_service_type:
				//SMB Network Shares
				$filename = "/home/axium/projects/.samba_settings";
				$handle = @fopen($filename, "rb");
				if ($handle !== FALSE) {
					$filesize = filesize($filename);
					if ($filesize > 0) {
						$data_str = fread($handle, $filesize);
						// $length = (ord($data_str[0]) << 24) | (ord($data_str[1]) << 16) |
							 // (ord($data_str[2]) << 8) | ord($data_str[3]);
	 					$version = ord($data_str[4]);
						if ($version == 1) {
							$server_count = ord($data_str[5]);
							$offset = 6;
						} else if ($version == 2) {
							// $gain_adjustment = ord($data_str[5]);
							$server_count = ord($data_str[6]);
							$offset = 7;
						}
						$packed .= substr($data_str, 0, $offset);

						for ($n = 0; $n < $server_count; $n++, $offset += 459) {
							// 264 byte path
							// 65 byte username
							// 65 byte password
							// 65 byte alias

							//Path (Convert SMB Path to UNC path)
							$packed .= convertPath_SMB_UNC(substr($data_str, $offset, 264));

							//Username + Password + Alias
							$packed .= substr($data_str, $offset+264, 195);
						}
					}
					fclose($handle);
					if ($filesize == 0)
						goto empty_settings;
				} else goto empty_settings;	
				break;
				
			case deezer_service_type:
				//Deezer
				$filename = "/home/axium/projects/.deezer_settings";
				$handle = @fopen($filename, "rb");
				if ($handle !== FALSE) {
					$filesize = filesize($filename);
					if ($filesize > 0)
						$packed .= fread($handle, $filesize);
					fclose($handle);
					if ($filesize == 0)
						goto empty_settings;
				} else goto empty_settings;	
				break;

			case usbstorage_service_type:
				//USB Storage
				$filename = "/home/axium/projects/.usbstorage_settings";
				$handle = @fopen($filename, "rb");
				if ($handle !== FALSE) {
					$filesize = filesize($filename);
					if ($filesize > 0)
						$packed .= fread($handle, $filesize);
					fclose($handle);
					if ($filesize == 0)
						goto empty_settings;
				} else goto empty_settings;	
				break;

			case airplay_service_type:
				//AirPlay
				$filename = "/home/axium/projects/.airplay_settings";
				$handle = @fopen($filename, "rb");
				if ($handle !== FALSE) {
					$filesize = filesize($filename);
					if ($filesize > 0)
						$packed .= fread($handle, $filesize);
					fclose($handle);
					if ($filesize == 0)
						goto empty_settings;
				} else goto empty_settings;
				break;
				
			case spotify_service_type:
				//Spotify Connect
				$filename = "/home/axium/projects/.spotify_settings";
				$handle = @fopen($filename, "rb");
				if ($handle !== FALSE) {
					$filesize = filesize($filename);
					if ($filesize > 0)
						$packed .= fread($handle, $filesize);
					fclose($handle);
					if ($filesize == 0)
						goto empty_settings;
				} else goto empty_settings;
				break;
				
			case tidal_connect_service_type:
				//TIDAL Connect
				$filename = "/home/axium/projects/.tidal_connect_settings";
				$handle = @fopen($filename, "rb");
				if ($handle !== FALSE) {
					$filesize = filesize($filename);
					if ($filesize > 0)
						$packed .= fread($handle, $filesize);
					fclose($handle);
					if ($filesize == 0)
						goto empty_settings;
				} else goto empty_settings;
				break;
				
			case favourites_service_type:
				//Favourites
				$filename = "/home/axium/projects/.favourites";
				$handle = @fopen($filename, "rb");
				if ($handle !== FALSE) {
					$filesize = filesize($filename);
					if ($filesize > 0)
						$packed .= fread($handle, $filesize);
					fclose($handle);
					if ($filesize == 0)
						goto empty_settings;
				} else goto empty_settings;
				break;
			
			case bluetooth_service_type:
				//Bluetooth
				$filename = "/home/axium/projects/.bluetooth_settings";
				$handle = @fopen($filename, "rb");
				if ($handle !== FALSE) {
					$filesize = filesize($filename);
					if ($filesize > 0)
						$packed .= fread($handle, $filesize);
					fclose($handle);
					if ($filesize == 0)
						goto empty_settings;
				} else goto empty_settings;
				break;
			
			case tunein_service_type:
			case upnp_server_service_type:	
			case audiocast_service_type:
				empty_settings:
				//No settings present for these.  Set the 32bit settings length to zero.
				$packed .= "\0\0\0\0";
				break;
				
			case upnp_controller_service_type:
			case custom_url_service_type:	
			default:
				//no settings.  These are either not implemented or purely hidden services.
				$packed .= "\0\0\0\0";
				break;
			}
		}
		
		header('Content-type: application/octet-stream');
		header('Content-Length: '.strlen($packed));
		
		echo $packed;
	} else {
		echo '';	
	}
}

function saveSettings($data_str = null)
{
	if (isset($data_str)) {
		//Write to appropriate files and send SIGHUP
		
		//Media Service List
		$filename = "/home/axium/projects/.media_services";
		$handle = fopen($filename, "wb");
		$is_temp_file = false;
		if ($handle === FALSE) {
			//Fallback to tmp file then overwrite.
			$handle = tmpfile();
			$is_temp_file = true;
		}
		if ($handle !== FALSE) {
			$svc_count = ord($data_str[0]);
			$offset = $svc_count + 1;
			fwrite($handle, $data_str, $offset);
			if ($is_temp_file) {
				fflush($handle);
				rename(stream_get_meta_data($handle)['uri'], $filename);
				@fclose($handle);
			} else {
				fclose($handle);
			}
			LoadProjectGUID();
			LoadProjectIV();
			for ($i = 1; $i <= $svc_count; $i++) {
				$type = ord($data_str[$i]);
				$svc_data = '';
				$is_temp_file = false;
				switch ($type) {
				case pandora_service_type:
					//Pandora
					$filename = "/home/axium/projects/.pandora_settings";
					$handle = fopen($filename, "wb");
					if ($handle === FALSE) {
						//Fallback to tmp file then overwrite.
						$handle = tmpfile();
						$is_temp_file = true;
					}
					$count = ord($data_str[$offset++]);
					for ($n = 0; $n < $count; $n++, $offset += 197) {
						// 65 byte username
						// 1 byte encrypted flag
						// 65 byte password
						// 65 byte alias
						// 1 byte premium
						if ($handle !== FALSE) {
							//Username
							$svc_data .= substr($data_str, $offset, 65);

							//Password (first byte indicates if encrypted)
							if (ord($data_str[$offset+65]) === 0) {
								//the password is not encrypted yet
								$svc_data .= encryptPassword(substr($data_str, $offset+66, 65), $type);
							} else {
								$svc_data .= substr($data_str, $offset+66, 65);
							}

							//Alias
							$svc_data .= substr($data_str, $offset+131, 65);

							//Premium account
							$svc_data .= chr(ord($data_str[$offset+196]));

							//var_error_log( $svc_data );
						}
					}
						
					if ($handle !== FALSE) {
						//Save to file
						$size = strlen($svc_data) + 2;

						//4 byte length
						fwrite($handle, pack('C*', ...array($size & 0xff, ($size >> 8) & 0xff,
											($size >> 16) & 0xff, ($size >> 24) & 0xff)), 4);
						//1 byte version
						fwrite($handle, "\x02", 1);
						//1 byte account count
						fwrite($handle, chr($count), 1);
						fwrite($handle, $svc_data, $size-2);
						if ($is_temp_file) {
							fflush($handle);
							rename(stream_get_meta_data($handle)['uri'], $filename);
							@fclose($handle);
						} else {
							fclose($handle);
						}
					}
					break;
				
				case tidal_service_type:
					//Tidal
					$filename = "/home/axium/projects/.tidal_settings";
					$handle = fopen($filename, "wb");
					if ($handle === FALSE) {
						//Fallback to tmp file then overwrite.
						$handle = tmpfile();
						$is_temp_file = true;
					}
					$format_version = ord($data_str[$offset++]);
					$count = ord($data_str[$offset++]);
					switch ($format_version) {
					case 1:
						for ($n = 0; $n < $count; $n++, $offset += 197) {
							// 65 byte username
							// 1 byte encrypted flag
							// 65 byte password
							// 65 byte alias
							// 1 byte quality
							if ($handle !== FALSE) {
								//Username
								$svc_data .= substr($data_str, $offset, 65);

								//Password (first byte indicates if encrypted)
								if (ord($data_str[$offset+65]) === 0) {
									//the password is not encrypted yet
									$svc_data .= encryptPassword(substr($data_str, $offset+66, 65), $type);
								} else {
									$svc_data .= substr($data_str, $offset+66, 65);
								}

								//Alias
								$svc_data .= substr($data_str, $offset+131, 65);

								//Streaming quality
								$svc_data .= chr(ord($data_str[$offset+196]));

								//var_error_log( $svc_data );
							}
						}
						break;
					case 2: //513 byte refresh token deprecated
					case 3:
						for ($n = 0; $n < $count; $n++, $offset += 8259) {
							// 8193 byte refresh token
							// 65 byte alias
							// 1 byte quality
							if ($handle !== FALSE) {
								//Access Token
								$svc_data .= substr($data_str, $offset, 8193);

								//Alias
								$svc_data .= substr($data_str, $offset+8193, 65);

								//Streaming quality
								$svc_data .= chr(ord($data_str[$offset+8258]));

								//var_error_log( $svc_data );
							}
						}
						break;
					default:
						break;
					}
						
					if ($handle !== FALSE) {
						//Save to file
						$size = strlen($svc_data) + 2;

						//4 byte length
						fwrite($handle, pack('C*', ...array($size & 0xff, ($size >> 8) & 0xff,
											($size >> 16) & 0xff, ($size >> 24) & 0xff)), 4);
						//1 byte version
						fwrite($handle, chr($format_version), 1);
						//1 byte account count
						fwrite($handle, chr($count), 1);
						fwrite($handle, $svc_data, $size-2);
						if ($is_temp_file) {
							fflush($handle);
							rename(stream_get_meta_data($handle)['uri'], $filename);
							@fclose($handle);
						} else {
							fclose($handle);
						}
					}
					break;

				case samba_service_type:
					//SMB Network Shares
					$filename = "/home/axium/projects/.samba_settings";
					$handle = fopen($filename, "wb");
					if ($handle === FALSE) {
						//Fallback to tmp file then overwrite.
						$handle = tmpfile();
						$is_temp_file = true;
					}
					$gain_adjustment = ord($data_str[$offset++]);
					$count = ord($data_str[$offset++]);
					for ($n = 0; $n < $count; $n++, $offset += 460) {
						// 264 byte path
						// 65 byte username
						// 1 byte encrypted flag
						// 65 byte password
						// 65 byte alias
						if ($handle !== FALSE) {
							//Path (Convert UNC path to SMB path)
							$svc_data .= convertPath_UNC_SMB(substr($data_str, $offset, 264));

							//Username
							$svc_data .= substr($data_str, $offset+264, 65);

							//Password (first byte indicates if encrypted)
							if (ord($data_str[$offset+329]) === 0) {
								//the password is not encrypted yet
								$svc_data .= encryptPassword(substr($data_str, $offset+330, 65), $type);
							} else {
								$svc_data .= substr($data_str, $offset+330, 65);
							}

							//Alias
							$svc_data .= substr($data_str, $offset+395, 65);
						}
					}
						
					if ($handle !== FALSE) {
						//Save to file
						$size = strlen($svc_data) + 3;

						//4 byte length
						fwrite($handle, pack('C*', ...array($size & 0xff, ($size >> 8) & 0xff,
											($size >> 16) & 0xff, ($size >> 24) & 0xff)), 4);
						//1 byte version
						fwrite($handle, "\x02", 1);
						//1 byte gain adjustment
						fwrite($handle, chr($gain_adjustment), 1);
						//1 byte server count
						fwrite($handle, chr($count), 1);
						fwrite($handle, $svc_data, $size-3);
						if ($is_temp_file) {
							fflush($handle);
							rename(stream_get_meta_data($handle)['uri'], $filename);
							@fclose($handle);
						} else {
							fclose($handle);
						}
					}
					break;

				case deezer_service_type:
					//Deezer
					$filename = "/home/axium/projects/.deezer_settings";
					$handle = fopen($filename, "wb");
					if ($handle === FALSE) {
						//Fallback to tmp file then overwrite.
						$handle = tmpfile();
						$is_temp_file = true;
					}
					$count = ord($data_str[$offset++]);
					for ($n = 0; $n < $count; $n++, $offset += 8258) {
						// 8193 byte access token
						// 65 byte alias
						if ($handle !== FALSE) {
							//Access Token
							$svc_data .= substr($data_str, $offset, 8193);

							//Alias
							$svc_data .= substr($data_str, $offset+8193, 65);
							
							//var_error_log( $svc_data );
						}
					}
						
					if ($handle !== FALSE) {
						//Save to file
						$size = strlen($svc_data) + 2;

						//4 byte length
						fwrite($handle, pack('C*', ...array($size & 0xff, ($size >> 8) & 0xff,
											($size >> 16) & 0xff, ($size >> 24) & 0xff)), 4);
						//1 byte version
						fwrite($handle, "\x03", 1);
						//1 byte account count
						fwrite($handle, chr($count), 1);
						fwrite($handle, $svc_data, $size-2);
						if ($is_temp_file) {
							fflush($handle);
							rename(stream_get_meta_data($handle)['uri'], $filename);
							@fclose($handle);
						} else {
							fclose($handle);
						}
					}
					break;

				case usbstorage_service_type:
					//USB Storage
					$filename = "/home/axium/projects/.usbstorage_settings";
					$handle = fopen($filename, "wb");
					if ($handle === FALSE) {
						//Fallback to tmp file then overwrite.
						$handle = tmpfile();
						$is_temp_file = true;
					}
					$gain_adjustment = ord($data_str[$offset++]);
					$count = ord($data_str[$offset++]);
					for ($n = 0; $n < $count; $n++, $offset += 363) {
						// 261 byte path
						// 65 byte alias
						// 37 byte disk uuid
						if ($handle !== FALSE) {
							//Path
							$svc_data .= substr($data_str, $offset, 261);

							//Alias
							$svc_data .= substr($data_str, $offset+261, 65);
							
							//Disk UUID
							$svc_data .= substr($data_str, $offset+326, 37);
						}
					}
						
					if ($handle !== FALSE) {
						//Save to file
						$size = strlen($svc_data) + 3;

						//4 byte length
						fwrite($handle, pack('C*', ...array($size & 0xff, ($size >> 8) & 0xff,
											($size >> 16) & 0xff, ($size >> 24) & 0xff)), 4);
						//1 byte version
						fwrite($handle, "\x02", 1);
						//1 byte gain adjustment
						fwrite($handle, chr($gain_adjustment), 1);
						//1 byte directory count
						fwrite($handle, chr($count), 1);
						fwrite($handle, $svc_data, $size-3);
						if ($is_temp_file) {
							fflush($handle);
							rename(stream_get_meta_data($handle)['uri'], $filename);
							@fclose($handle);
						} else {
							fclose($handle);
						}
					}
					break;

				case airplay_service_type:
					//AirPlay
					$filename = "/home/axium/projects/.airplay_settings";
					$handle = fopen($filename, "wb");
					if ($handle === FALSE) {
						//Fallback to tmp file then overwrite.
						$handle = tmpfile();
						$is_temp_file = true;
					}
					if ($handle !== FALSE) {
						$format_version = ord($data_str[$offset++]);
						$separately_advertise_zones = ord($data_str[$offset++]);
						$count = ord($data_str[$offset++]);
						switch ($format_version) {
						case 1:
						case 2:
							for ($n = 0; $n < $count; $n++, $offset += 80) {
								// 1 byte encrypted flag
								// 65 byte password
								// 1 byte pin mode
								// 12 bytes zone bitmap
								// 1 byte source bitmap
								//Password (first byte indicates if encrypted)
								if (ord($data_str[$offset]) === 0) {
									//the password is not encrypted yet
									$svc_data .= encryptPassword(substr($data_str, $offset+1, 65), $type);
								} else {
									$svc_data .= substr($data_str, $offset+1, 65);
								}
								
								//Pin mode + Zones + Sources
								$svc_data .= substr($data_str, $offset+66, 14);
							}
							break;
						case 3:
							$hk_data_length = 0;
							for ($n = 0; $n < $count; $n++, $offset += 125 + $hk_data_length) {
								// 1 byte id
								// 1 byte pin mode
								// 2 bytes reserved
								// 51 byte name
								// 1 byte encrypted flag
								// 65 byte password
								// 4 bytes HomeKit data length
								// n bytes HomeKit data
								
								//ID, Pin mode, Reserved + Name
								$svc_data .= substr($data_str, $offset, 55);
																
								//Password (first byte indicates if encrypted)
								if (ord($data_str[$offset+55]) === 0) {
									//the password is not encrypted yet
									$svc_data .= encryptPassword(substr($data_str, $offset+56, 65), $type);
								} else {
									$svc_data .= substr($data_str, $offset+56, 65);
								}
								
								//HomeKit data length + data
								$hk_data_length = ord($data_str[$offset+121]) | (ord($data_str[$offset+122]) << 8) |
									(ord($data_str[$offset+123]) << 16) | (ord($data_str[$offset+124]) << 24);
								$svc_data .= substr($data_str, $offset+121, $hk_data_length+4);
							}
							break;
						default:
							break;
						}
					
						//Save to file
						$size = strlen($svc_data) + 3;

						//4 byte length
						fwrite($handle, pack('C*', ...array($size & 0xff, ($size >> 8) & 0xff,
											($size >> 16) & 0xff, ($size >> 24) & 0xff)), 4);
						//1 byte each for version and advertisement behaviour
						fwrite($handle, chr($format_version), 1);
						fwrite($handle, chr($separately_advertise_zones), 1);
						//1 byte group count
						fwrite($handle, chr($count), 1);
						fwrite($handle, $svc_data, $size-3);
						if ($is_temp_file) {
							fflush($handle);
							rename(stream_get_meta_data($handle)['uri'], $filename);
							@fclose($handle);
						} else {
							fclose($handle);
						}
					}
					break;
					
				case spotify_service_type:
					//Spotify Connect
					$filename = "/home/axium/projects/.spotify_settings";
					$handle = fopen($filename, "wb");
					if ($handle === FALSE) {
						//Fallback to tmp file then overwrite.
						$handle = tmpfile();
						$is_temp_file = true;
					}
					$separately_advertise_zones = ord($data_str[$offset++]);
					$count = ord($data_str[$offset++]);
					for ($n = 0; $n < $count; $n++, $offset += 77) {
						// 12 bytes zone bitmap
						// 65 byte name
						if ($handle !== FALSE) {
							//Zones
							$svc_data .= substr($data_str, $offset, 12);
							//Name
							$svc_data .= substr($data_str, $offset+12, 65);
						}
					}
					if ($handle !== FALSE) {
						//Save to file
						$size = strlen($svc_data) + 3;

						//4 byte length
						fwrite($handle, pack('C*', ...array($size & 0xff, ($size >> 8) & 0xff,
											($size >> 16) & 0xff, ($size >> 24) & 0xff)), 4);
						//1 byte each for version and advertisement behaviour 
						fwrite($handle, "\x02", 1);
						fwrite($handle, chr($separately_advertise_zones), 1);
						//1 byte aliases count
						fwrite($handle, chr($count), 1);
						fwrite($handle, $svc_data, $size-3);
						if ($is_temp_file) {
							fflush($handle);
							rename(stream_get_meta_data($handle)['uri'], $filename);
							@fclose($handle);
						} else {
							fclose($handle);
						}
					}
					break;
					
				case tidal_connect_service_type:
					//TIDAL Connect
					$filename = "/home/axium/projects/.tidal_connect_settings";
					$handle = fopen($filename, "wb");
					if ($handle === FALSE) {
						//Fallback to tmp file then overwrite.
						$handle = tmpfile();
						$is_temp_file = true;
					}
					$separately_advertise_zones = ord($data_str[$offset++]);
					$count = ord($data_str[$offset++]);
					for ($n = 0; $n < $count; $n++, $offset += 77) {
						// 12 bytes zone bitmap
						// 65 byte name
						if ($handle !== FALSE) {
							//Zones
							$svc_data .= substr($data_str, $offset, 12);
							//Name
							$svc_data .= substr($data_str, $offset+12, 65);
						}
					}
					if ($handle !== FALSE) {
						//Save to file
						$size = strlen($svc_data) + 3;

						//4 byte length
						fwrite($handle, pack('C*', ...array($size & 0xff, ($size >> 8) & 0xff,
											($size >> 16) & 0xff, ($size >> 24) & 0xff)), 4);
						//1 byte each for version and advertisement behaviour 
						fwrite($handle, "\x02", 1);
						fwrite($handle, chr($separately_advertise_zones), 1);
						//1 byte aliases count
						fwrite($handle, chr($count), 1);
						fwrite($handle, $svc_data, $size-3);
						if ($is_temp_file) {
							fflush($handle);
							rename(stream_get_meta_data($handle)['uri'], $filename);
							@fclose($handle);
						} else {
							fclose($handle);
						}
					}
					break;
					
				case favourites_service_type:
					//Favourites
					$filename = "/home/axium/projects/.favourites";
					$handle = fopen($filename, "wb");
					if ($handle === FALSE) {
						//Fallback to tmp file then overwrite.
						$handle = tmpfile();
						$is_temp_file = true;
					}
					$count = ord($data_str[$offset++]);
					for ($n = 0; $n < $count; $n++) {
						// u_int8_t favourite_id;
						// u_int8_t data_format_version;
						// u_int8_t flags;
						// u_int8_t type;
						// u_int16_t name_length;
						// u_int16_t art_length;
						// u_int16_t reserved;
						// u_int16_t data_length;
						// char name[];
						// char art[];
						// char data[];
						
						//favourite_id
						$svc_data .= chr(ord($data_str[$offset++]));
						//data_format_version
						$svc_data .= chr(ord($data_str[$offset++]));
						//flags
						$svc_data .= chr(ord($data_str[$offset++]));
						//type
						$svc_data .= chr(ord($data_str[$offset++]));

						//name_length
						$name_length = ord($data_str[$offset]) | (ord($data_str[$offset+1]) << 8);
						$svc_data .= substr($data_str, $offset, 2);
						$offset += 2;
						//art_length
						$art_length = ord($data_str[$offset]) | (ord($data_str[$offset+1]) << 8);
						$svc_data .= substr($data_str, $offset, 2);
						$offset += 2;
						//reserved
						$svc_data .= "\0\0";
						$offset += 2;
						//data_length
						$data_length = ord($data_str[$offset]) | (ord($data_str[$offset+1]) << 8);
						$svc_data .= substr($data_str, $offset, 2);
						$offset += 2;

						//name
						$svc_data .= substr($data_str, $offset, $name_length);
						$offset += $name_length;
						//art
						$svc_data .= substr($data_str, $offset, $art_length);
						$offset += $art_length;
						//data
						$svc_data .= substr($data_str, $offset, $data_length);
						$offset += $data_length;
					}
					
					if ($handle !== FALSE) {
						//Save to file
						$size = strlen($svc_data) + 2;

						//4 byte length
						fwrite($handle, pack('C*', ...array($size & 0xff, ($size >> 8) & 0xff,
											($size >> 16) & 0xff, ($size >> 24) & 0xff)), 4);
						//1 byte version
						fwrite($handle, "\x02", 1);
						//1 byte favourite count
						fwrite($handle, chr($count), 1);
						fwrite($handle, $svc_data, $size-2);
						if ($is_temp_file) {
							fflush($handle);
							rename(stream_get_meta_data($handle)['uri'], $filename);
							@fclose($handle);
						} else {
							fclose($handle);
						}
					}
					break;	

				case bluetooth_service_type:
					//Bluetooth
					$filename = "/home/axium/projects/.bluetooth_settings";
					$handle = fopen($filename, "wb");
					if ($handle === FALSE) {
						//Fallback to tmp file then overwrite.
						$handle = tmpfile();
						$is_temp_file = true;
					}
					// char display_name[65];
					// char device_mac[18];
					// u_int8_t reserved1;
					// u_int16_t activated_action;
					// u_int16_t deactivated_action;
					// u_int16_t num_paired_devices;
					// u_int8_t reserved2;
					// u_int8_t source;
					// BITFIELD(MAX_AXIUM_ZONES, zones);  -12 bytes
					// struct bluetooth_paired_device paired_devices[];

					//display name
					$svc_data .= substr($data_str, $offset, 65);
					$offset += 65;
					//device mac
					$svc_data .= substr($data_str, $offset, 18);
					$offset += 18;
					//reserved
					$svc_data .= "\0";
					$offset ++;
					//activated action
					$svc_data .= substr($data_str, $offset, 2);
					$offset += 2;
					//deactivated action
					$svc_data .= substr($data_str, $offset, 2);
					$offset += 2;
					//number of paired devices
					$num_paired_devices = ord($data_str[$offset]) | (ord($data_str[$offset+1]) << 8);
					$svc_data .= substr($data_str, $offset, 2);
					$offset += 2;
					//reserved
					$svc_data .= "\0";
					$offset ++;
					//source
					$svc_data .= substr($data_str, $offset, 1);
					$offset ++;
					//zones
					$svc_data .= substr($data_str, $offset, 12);
					$offset += 12;

					for ($n = 0; $n < $num_paired_devices; $n++) {
						// char name[65];
						// char mac[18];
						// u_int8_t reserved1;
						// u_int32_t last_connected;
						// u_int16_t info_length;
						// u_int16_t reserved2;
						// char info[];

						//name
						$svc_data .= substr($data_str, $offset, 65);
						$offset += 65;
						//mac
						$svc_data .= substr($data_str, $offset, 18);
						$offset += 18;
						//reserved
						$svc_data .= "\0";
						$offset ++;
						//last connected timestamp
						$svc_data .= substr($data_str, $offset, 4);
						$offset += 4;
						//info length
						$info_length = ord($data_str[$offset]) | (ord($data_str[$offset+1]) << 8);
						$svc_data .= substr($data_str, $offset, 2);
						$offset += 2;
						//reserved
						$svc_data .= "\0\0";
						$offset += 2;
						//info
						$svc_data .= substr($data_str, $offset, $info_length);
						$offset += $info_length;
					}
						
					if ($handle !== FALSE) {
						//Save to file
						$size = strlen($svc_data) + 1;

						//4 byte length
						fwrite($handle, pack('C*', ...array($size & 0xff, ($size >> 8) & 0xff,
											($size >> 16) & 0xff, ($size >> 24) & 0xff)), 4);
						//1 byte version
						fwrite($handle, "\x01", 1);
						fwrite($handle, $svc_data, $size-1);
						if ($is_temp_file) {
							fflush($handle);
							rename(stream_get_meta_data($handle)['uri'], $filename);
							@fclose($handle);
						} else {
							fclose($handle);
						}
					}
					break;

				case tunein_service_type:
				case upnp_server_service_type:
				case audiocast_service_type:
					$offset += 4;
					break;
					
				case upnp_controller_service_type:
				case custom_url_service_type:	
				default:
					//no settings.  These are either not implemented or purely hidden services.
					$offset += 4;
					break;
				}
			}
			//Reload Settings.
			shell_exec("/usr/bin/sudo /usr/bin/_ax_reload_settings.sh");
		}
	}
}

function LoadProjectGUID()
{
	//	4 byte length of file
	//	12 byte reserve
	//	16 byte project guid
	global $guid;

	$file = fopen("/home/axium/projects/.project_settings", 'rb');
	if ($file !== false) {
		fseek($file, 16);
		$guid = fread($file, 16);
		fclose($file);
	}
}

function LoadProjectIV()
{
	//	Line 1 Serial number
	//	Line 2 Unique ID
	//	Line 3 Manufacture date
	//  Line 4 IV
	global $iv;

	$file = fopen("/home/axium/projects/.system_settings", 'r');
	if ($file !== false) {
		$line_number = 0;
		while (($line = fgets($file)) !== false) {
			if (++$line_number == 4) {
				//16 byte IV stored as 32 hex chars
				$iv = hex2bin(substr($line, 0, 32));
			}
		}

		fclose($file);
	}
}

function GUIDStrToGUID($guid)
{
	return unpack("h*", str_replace('-', '', $guid));
}  

function encrypt($data, $encryption_key)
{
	global $iv;
	if (isset($iv))
 		return openssl_encrypt($data, 'AES-192-CBC', $encryption_key, OPENSSL_RAW_DATA | OPENSSL_ZERO_PADDING, $iv);
 	else
 		return openssl_encrypt($data, 'AES-192-ECB', $encryption_key, OPENSSL_RAW_DATA | OPENSSL_ZERO_PADDING);
}

function decrypt($data, $encryption_key)
{
	global $iv;
	if (isset($iv))
 		return openssl_decrypt($data, 'AES-192-CBC', $encryption_key, OPENSSL_RAW_DATA | OPENSSL_ZERO_PADDING, $iv);
 	else
 		return openssl_decrypt($data, 'AES-192-ECB', $encryption_key, OPENSSL_RAW_DATA | OPENSSL_ZERO_PADDING);
}

function encryptPassword($password = null, $type = null)
{	
	global $guid;
	if (isset($password) && isset($type) && isset($guid)) {
		//if the first 16 chars are null, then assume the whole password is.
		//null passwords are not to be encrypted.
		if (strncmp($password, "\0\0\0\0\0\0\0\0\0\0\0\0\0\0\0\0", 16) == 0)
			return $password;

		switch ($type) {
		case pandora_service_type:
			return encrypt(substr($password, 0, 64), $guid . 'PANDAXR$') . "\0";
		case tidal_service_type:
			return encrypt(substr($password, 0, 64), $guid . 'TIDAAXR$') . "\0";			
		case samba_service_type:
			return encrypt(substr($password, 0, 64), $guid . 'SAMBAXR$') . "\0";
		case airplay_service_type:
			return encrypt(substr($password, 0, 64), $guid . 'ARPLAXR$') . "\0";
		}
	}
	return $password;
}

function decryptPassword($password = null, $type = null)
{	
	global $guid;
	if (isset($password) && isset($type) && isset($guid)) {
		//if the first 16 chars are null, then assume the whole password is.
		//null passwords are not to be decrypted.
		if (strncmp($password, "\0\0\0\0\0\0\0\0\0\0\0\0\0\0\0\0", 16) == 0)
			return $password;
			
		switch ($type) {
		case pandora_service_type:
			return decrypt(substr($password, 0, 64), $guid . 'PANDAXR$');
		case tidal_service_type:
			return decrypt(substr($password, 0, 64), $guid . 'TIDAAXR$');	
		case samba_service_type:
			return decrypt(substr($password, 0, 64), $guid . 'SAMBAXR$');
		case airplay_service_type:
			return decrypt(substr($password, 0, 64), $guid . 'ARPLAXR$');
		}
	}
	return $password;
}

function convertPath_UNC_SMB($path) {
	//Windows format for paths is the backslash '\', but POSIX uses forward slash '/' so replace
	//all occurrences.
	return substr('smb:' . str_replace('\\', '/', $path), 0, 263) . "\0";
}

function convertPath_SMB_UNC($path) {
	//POSIX uses forward slash '/', but Windows format for paths is the backslash '\' so replace
	//all occurrences.
	return substr(str_replace('/', '\\', $path), 4) . "\0\0\0\0";
}

function var_error_log( $object=null ){
    ob_start();                    // start buffer capture
    var_dump( $object );           // dump the values
    $contents = ob_get_contents(); // put the buffer into a variable
    ob_end_clean();                // end capture
    error_log( $contents );        // log contents of the result of var_dump( $object )
}

if (isset($_REQUEST['func'])) {
	$post_func = $_REQUEST['func'];
	if (isset($_POST["data"]))
		$post_data = $_POST['data'];
	if (isset($_POST["type"]))
		$post_type = $_POST['type'];
} else {
	$raw_post = file_get_contents("php://input");
	if ($raw_post !== false) {
		$func_pos = strpos($raw_post, "func=");
		$func_end_pos = strpos($raw_post, "&", $func_pos);
		$data_pos = strpos($raw_post, "data=");

		if ($func_pos !== false) {
			if ($func_end_pos !== false)
				$post_func = substr($raw_post, $func_pos + 5, $func_end_pos - 5);
			else
				$post_func = substr($raw_post, $func_pos + 5);
		}

		if ($data_pos !== false) {
			//data is always the last parameter so substr to end
			$post_data = substr($raw_post, $data_pos + 5);
		}
	}
}

if (isset($post_func)) {
	switch ($post_func) {
	case 'loadSettings':
		loadSettings();
		break;
	case 'saveSettings':
		saveSettings($post_data);
		break;
	case 'encryptPass':
		LoadProjectGUID();
		LoadProjectIV();
		echo encryptPassword($post_data, intval($post_type));
		break;
	case 'decryptPass':
		LoadProjectGUID();
		LoadProjectIV();
		echo decryptPassword($post_data, intval($post_type));
		break;
	}
}



?>
