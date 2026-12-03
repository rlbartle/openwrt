function isAmplifier (typeID) {
	return (typeID & 0xFF00) == 0;
}

function isInternalAMM (typeID) {
	switch (typeID) {
		case 0x0411 :	// V3S ..
		case 0x0412 :	// NanoPiNeo 1250+
		case 0x0413 :	// V3S 255
		case 0x0414 :	// NanoPiNeo 255
		case 0x0415 :	// V3S 1255
			return true;
		default :
			return false;
	}
}

function isAMM (typeID) {
	return (typeID & 0xFF00) == 0x0400;
}

function isVirtualZoneHost (typeID) {
	return (typeID & 0xFF00) == 0x0500;
}

function isVirtualOnkyo (typeID) {
	switch (typeID) {
		case 0x0501 :	// Onkyo/Integra
		case 0x0502 :	// Pioneer
			return true;
		default :
			return false;
	}
}

function isVirtualYamaha (typeID) {
	return typeID == 0x0505;
}

function getAxiumModelName (typeID, full_name) {
	if (full_name) {
		switch (typeID) {
			case 0x0090 : return "AX-800 (extended firmware)";
			case 0x0091 :
			case 0x0092 : return "AX-400 (extended firmware)";
			case 0x008F : return "AX-Mini4 (generation 1)";
			case 0x0097 : return "AX-Mini4 (generation 2)";
			case 0x009C : return "AX-Mini4 (generation 3)";
			case 0x00A5 : return "AX-Mini4 (generation 4)";
			case 0x00AB : return "AX-Mini4 (generation 5)";
			case 0x008A : return "AX-1250 (generation 1)";
			case 0x00A2 : return "AX-1250 (generation 2)";
			case 0x00A9 : return "AX-1250 (generation 3)";
			case 0x009A : return "AX-255 (2021 prototype)";
			case 0x00AA : return "AX-255 (2022 prototype)";
			case 0x00AD : return "AX-255 (2023 prototype)";
			case 0x0401 :
			case 0x0402 : return "AX-AMM (generation 1)";
			case 0x0403 :
			case 0x0404 : return "AX-AMM (generation 2)";
			case 0x0405 :
			case 0x0406 : return "AX-AMM (generation 0)";
			case 0x0411 :
			case 0x0412 :
			case 0x0413 :
			case 0x0414 :
			case 0x0415 : return "AX-AMM (internal)";
		}
	}
	caps = get_capabilities(typeID)
	if (caps.model_name !== undefined)
		return caps.model_name;

	switch (typeID) {
		case 0x0501 : return "Onkyo";
		case 0x0502 : return "Pioneer";
		case 0x0505 : return "Yamaha";
		default : return isAmplifier(typeID) ? "Amp" : "Device";
	}
}

function getZoneCount (typeID)
{
	return get_capabilities(typeID).num_zones;
}

function getSourceCount (typeID)
{
	return get_capabilities(typeID).num_sources;
}

function getMediaSourceCount (typeID) {
	switch (typeID) {
		case 0x0401 :	// Media Manager gen1 (legacy kernel)
		case 0x0402 :	// Media Manager gen1 (mainline kernel)
			return 12;
		case 0x0403 :	// Media Manager gen2 (alternate)
		case 0x0404 :	// Media Manager gen2
			return 10;
		case 0x0405 :
			return 1;
		case 0x0406 :
			return 5;
		default :
			return get_capabilities(typeID).num_media_sources;
	}
}

function getAirplayOnlySourceCount (typeID) {
	switch (typeID) {
		case 0x009C :	// AX-Mini4 gen3
		case 0x00A5 :	// AX-Mini4 gen4
		case 0x00AB :	// AX-Mini4 gen5
		case 0x00A2 :	// AX-1250 gen2
		case 0x00A9 :	// AX-1250 gen3
			return 1;
		default : return 0;
	}
}

function getSourceWithGainCount (typeID)
{
	switch (typeID) {
		case 0x0084 : return 6;	// AX-800
		case 0x0090 : return 6;	// AX-800-X
		case 0x0086 : return 3;	// AX-400 gen1 (3 analogue sources)
		case 0x0089 : return 4;	// AX-400 gen2 (4 analogue sources)
		case 0x0091 : return 3;	// AX-400-X gen1 (3 analogue sources)
		case 0x0092 : return 4;	// AX-400-X gen2 (4 analogue sources)
		case 0x0401 : return 0;	// Media Manager gen1 (legacy kernel)
		case 0x0402 : return 0;	// Media Manager gen1 (mainline kernel)
		case 0x0403 : return 0;	// Media Manager gen2 (alternate)
		case 0x0404 : return 0;	// Media Manager gen2
		case 0x0405 : return 0;
		case 0x0406 : return 0;
		case 0x0411 : return 0;	// V3S ..
		case 0x0412 : return 0;	// NanoPiNeo 1250+
		case 0x0413 : return 0;	// V3S 255
		case 0x0414 : return 0;	// NanoPiNeo 255
		case 0x0415 : return 0;	// V3S 1255
		case 0x0501 : return 0;	// Onkyo virtual device
		case 0x0502 : return 0;	// Pioneer virtual device
		case 0x0505 : return 0;	// Yamaha virtual device
		default : return getSourceCount(typeID) + getMediaSourceCount(typeID);
	}
}


function getDefaultSourceName (typeID, physSource)
{
	switch (typeID) {
		case 0x0401 :	// Media Manager gen1 (legacy kernel)
		case 0x0402 :	// Media Manager gen1 (mainline kernel)
			return (physSource <= 4) ? ("Digital " + physSource) : ("Stream " + (physSource - 4));
		case 0x0404 :	// Media Manager gen2
			switch (physSource) {
				case 1: return "HDMI";
				case 2: return "Line Out";
				default :
					if (physSource > 2)
						return "Stream " + (physSource - 2);
					break;
			}
			break;
		case 0x0405 :
			return "Stream " + physSource;
		case 0x0406 :
			return (physSource == 1) ? "Line Out " : ("Stream " + (physSource - 1));
		case 0x0403 :	// Media Manager gen2 (alternate)
		default:
			break;
	}
	if (physSource <= getSourceCount(typeID))
		return "S" + physSource;
	else if (getMediaSourceCount(typeID) > 0)
		return (getMediaSourceCount(typeID) > 1 ? ("Media " + (physSource - getSourceCount(typeID))) : "Media");
	else if (getAirplayOnlySourceCount(typeID) > 0)
		return (getAirplayOnlySourceCount(typeID) > 1 ? ("Airplay " + (physSource - getSourceCount(typeID))) : "Airplay");
	return null;
}

function getDistributedSourceCount (typeID)
{
	return 32;
}

function get_capabilities (typeID)
{
	var caps = {
		model_name:"",
		query_commands:false,
		low_pass_filter:false,
		local_sources:false,
		distributed_sources:false,
		has_expansion_bus:false,
		has_bus_run:false,
		has_delay:false,
		auto_power_on_off:false,
		airplay:false,
		vantage_ethernet_bus:false,
		hdanywhere_support:false,
		zone_host:false,
		zone_disable:false,
		source_disable:false,
		independent_sources:false,
		media_source_rename:false,
		has_internal_amm:false,
		has_wifi:false,
		has_bluetooth:false,
		has_usb:false,
		preset_setup:false,
		num_zones:0,
		num_sources:0,
		num_media_sources:0,
		num_trigger_inputs:0,
		num_keypad_ports:0,
		num_ir_outputs:0,
		num_slave_zones:0,
		eq_bands:0,
		eq_separate_channels:false
	};
	switch (typeID) {
		case 0x0084 :	// AX-800
			caps.model_name = "AX-800";
			caps.query_commands = true;
			caps.low_pass_filter = true;
			caps.local_sources = true;
			caps.has_expansion_bus = true;
			caps.has_bus_run = true;
			caps.has_delay = true;
			caps.zone_host = true;
			caps.num_zones = 8;
			caps.num_keypad_ports = 8;
			caps.num_sources = 8;
			caps.num_media_sources = 1;
			caps.num_ir_outputs = 8;
			caps.num_trigger_inputs = 2;
			break;
		case 0x0090 :	// AX-800-X
			caps.model_name = "AX-800";
			caps.query_commands = true;
			caps.low_pass_filter = true;
			caps.local_sources = true;
			caps.has_bus_run = true;
			caps.has_delay = true;
			caps.zone_host = true;
			caps.num_zones = 8;
			caps.num_keypad_ports = 8;
			caps.num_sources = 8;
			caps.num_media_sources = 1;
			caps.num_ir_outputs = 8;
			caps.num_trigger_inputs = 2;
			break;
		case 0x0086 :	// AX-400 gen1 (3 analogue sources)
			caps.model_name = "AX-400";
			caps.query_commands = true;
			caps.local_sources = true;
			caps.has_expansion_bus = true;
			caps.has_bus_run = true;
			caps.zone_host = true;
			caps.num_zones = 4;
			caps.num_keypad_ports = 4;
			caps.num_sources = 6;
			caps.num_ir_outputs = 6;
			caps.num_trigger_inputs = 2;
			break;
		case 0x0089 :	// AX-400 gen2 (4 analogue sources)
			caps.model_name = "AX-400";
			caps.query_commands = true;
			caps.local_sources = true;
			caps.has_expansion_bus = true;
			caps.has_bus_run = true;
			caps.zone_host = true;
			caps.num_zones = 4;
			caps.num_keypad_ports = 4;
			caps.num_sources = 6;
			caps.num_ir_outputs = 6;
			caps.num_trigger_inputs = 2;
			break;
		case 0x0091 :	// AX-400-X gen1 (3 analogue sources)
			caps.model_name = "AX-400";
			caps.query_commands = true;
			caps.local_sources = true;
			caps.has_bus_run = true;
			caps.auto_power_on_off = true;
			caps.zone_host = true;
			caps.num_zones = 4;
			caps.num_keypad_ports = 4;
			caps.num_sources = 6;
			caps.num_ir_outputs = 6;
			caps.num_trigger_inputs = 2;
			break;
		case 0x0092 :	// AX-400-X gen2 (4 analogue sources)
			caps.model_name = "AX-400";
			caps.query_commands = true;
			caps.local_sources = true;
			caps.has_bus_run = true;
			caps.auto_power_on_off = true;
			caps.zone_host = true;
			caps.num_zones = 4;
			caps.num_keypad_ports = 4;
			caps.num_sources = 6;
			caps.num_ir_outputs = 6;
			caps.num_trigger_inputs = 2;
			break;
		case 0x008A :	// AX-1250 gen 1
			caps.model_name = "AX-1250";
			caps.query_commands = true;
			caps.low_pass_filter = true;
			caps.local_sources = true;
			caps.distributed_sources = true;
			caps.has_bus_run = true;
			caps.has_delay = true;
			caps.auto_power_on_off = true;
			caps.airplay = true;
			caps.vantage_ethernet_bus = true;
			caps.hdanywhere_support = true;
			caps.zone_host = true;
			caps.zone_disable = true;
			caps.source_disable = true;
			caps.independent_sources = true;
			caps.media_source_rename = true;
			caps.preset_setup = true;
			caps.num_zones = 8;
			caps.num_keypad_ports = 8;
			caps.num_sources = 12;
			caps.num_media_sources = 1;
			caps.num_ir_outputs = 8;
			caps.eq_bands = 7;
			caps.num_trigger_inputs = 2;
			break;
		case 0x00A2 :	// AX-1250 gen 2
			caps.model_name = "AX-1250";
			caps.query_commands = true;
			caps.low_pass_filter = true;
			caps.local_sources = true;
			caps.distributed_sources = true;
			caps.has_bus_run = true;
			caps.has_delay = true;
			caps.auto_power_on_off = true;
			caps.airplay = true;
			caps.vantage_ethernet_bus = true;
			caps.hdanywhere_support = true;
			caps.zone_host = true;
			caps.zone_disable = true;
			caps.source_disable = true;
			caps.independent_sources = true;
			caps.media_source_rename = true;
			caps.preset_setup = true;
			caps.num_zones = 8;
			caps.num_keypad_ports = 8;
			caps.num_sources = 12;
			caps.num_ir_outputs = 8;
			caps.eq_bands = 7;
			caps.num_trigger_inputs = 2;
			break;
		case 0x00A9 :	// AX-1250 gen 3
			caps.model_name = "AX-1250";
			caps.query_commands = true;
			caps.low_pass_filter = true;
			caps.local_sources = true;
			caps.distributed_sources = true;
			caps.has_bus_run = true;
			caps.has_delay = true;
			caps.auto_power_on_off = true;
			caps.airplay = true;
			caps.vantage_ethernet_bus = true;
			caps.hdanywhere_support = true;
			caps.zone_host = true;
			caps.zone_disable = true;
			caps.source_disable = true;
			caps.independent_sources = true;
			caps.media_source_rename = true;
			caps.preset_setup = true;
			caps.num_zones = 8;
			caps.num_keypad_ports = 8;
			caps.num_sources = 12;
			caps.num_ir_outputs = 8;
			caps.eq_bands = 7;
			caps.num_trigger_inputs = 2;
			break;
		case 0x00A3 :	// AX-1255 (with AMM)
			caps.has_internal_amm = true;
			// fall through
		case 0x00A6 :	// AX-1255 (no AMM)
			caps.model_name = "AX-1255";
			caps.query_commands = true;
			caps.low_pass_filter = true;
			caps.local_sources = true;
			caps.distributed_sources = true;
			caps.has_delay = true;
			caps.auto_power_on_off = true;
			caps.vantage_ethernet_bus = true;
			caps.hdanywhere_support = true;
			caps.zone_host = true;
			caps.zone_disable = true;
			caps.source_disable = true;
			caps.independent_sources = true;
			caps.media_source_rename = true;
			caps.preset_setup = true;
			caps.num_zones = 8;
			caps.num_keypad_ports = 6;
			caps.num_sources = 8;
			caps.num_media_sources = caps.has_internal_amm ? 8 : 0;
			caps.num_ir_outputs = 8;
			caps.eq_bands = 7;
			caps.eq_separate_channels = true;
			caps.num_trigger_inputs = 2;
			break;
		case 0x008F :	// AX-Mini4 gen 1
			caps.model_name = "AX-Mini4";
			caps.query_commands = true;
			caps.local_sources = true;
			caps.distributed_sources = true;
			caps.has_delay = true;
			caps.airplay = true;
			caps.hdanywhere_support = true;
			caps.zone_host = true;
			caps.zone_disable = true;
			caps.source_disable = true;
			caps.independent_sources = true;
			caps.media_source_rename = true;
			caps.preset_setup = true;
			caps.num_zones = 4;
			caps.num_keypad_ports = 2;
			caps.num_sources = 2;
			caps.num_media_sources = 2;
			caps.num_ir_outputs = 1;
			caps.eq_bands = 4;
			break;
		case 0x0097 :	// AX-Mini4 gen 2
			caps.model_name = "AX-Mini4";
			caps.query_commands = true;
			caps.local_sources = true;
			caps.distributed_sources = true;
			caps.has_delay = true;
			caps.airplay = true;
			caps.hdanywhere_support = true;
			caps.zone_host = true;
			caps.zone_disable = true;
			caps.source_disable = true;
			caps.independent_sources = true;
			caps.media_source_rename = true;
			caps.preset_setup = true;
			caps.num_zones = 4;
			caps.num_keypad_ports = 2;
			caps.num_sources = 4;	// variable number of sources between 2..4
			caps.num_media_sources = 2;
			caps.num_ir_outputs = 1;
			caps.eq_bands = 4;
			break;
		case 0x0099 :	// AX-2125
			caps.model_name = "AX-2125";
			caps.query_commands = true;
			caps.low_pass_filter = true;
			caps.local_sources = true;
			caps.distributed_sources = true;
			caps.has_bus_run = true;
			caps.has_delay = true;
			caps.auto_power_on_off = true;
			caps.hdanywhere_support = true;
			caps.zone_host = true;
			caps.zone_disable = true;
			caps.source_disable = true;
			caps.independent_sources = true;
			caps.media_source_rename = true;
			caps.has_internal_amm = true;
			caps.has_wifi = true;
			caps.preset_setup = true;
			caps.num_zones = 2;
			caps.num_sources = 4;
			caps.num_media_sources = 1;
			caps.eq_bands = 10;
			caps.eq_separate_channels = true;
			break;
		case 0x009A :	// AX-255 (2021)
		case 0x00AA :	// AX-255 (2022)
		case 0x00AD :	// AX-255 (2023)
			caps.model_name = "AX-255";
			caps.query_commands = true;
			caps.low_pass_filter = true;
			caps.local_sources = true;
			caps.distributed_sources = true;
			caps.has_bus_run = true;
			caps.has_delay = true;
			caps.auto_power_on_off = true;
			caps.hdanywhere_support = true;
			caps.zone_host = true;
			caps.zone_disable = true;
			caps.source_disable = true;
			caps.independent_sources = true;
			caps.media_source_rename = true;
			caps.has_internal_amm = true;
			caps.has_wifi = true;
			caps.preset_setup = true;
			caps.num_zones = 2;
			caps.num_sources = 4;
			caps.num_media_sources = 1;
			caps.num_trigger_inputs = 1;
			caps.eq_bands = 10;
			caps.eq_separate_channels = true;
			break;
		case 0x009C :	// AX-Mini4 gen 3
			caps.model_name = "AX-Mini4";
			caps.query_commands = true;
			caps.local_sources = true;
			caps.distributed_sources = true;
			caps.has_delay = true;
			caps.auto_power_on_off = true;
			caps.airplay = true;
			caps.hdanywhere_support = true;
			caps.zone_host = true;
			caps.zone_disable = true;
			caps.source_disable = true;
			caps.independent_sources = true;
			caps.media_source_rename = true;
			caps.preset_setup = true;
			caps.num_zones = 4;
			caps.num_keypad_ports = 2;
			caps.num_sources = 5;	// variable number of sources between 3..5
			caps.num_ir_outputs = 1;
			caps.eq_bands = 7;
			break;
		case 0x00A5 :	// AX-Mini4 gen 4
			caps.model_name = "AX-Mini4";
			caps.query_commands = true;
			caps.local_sources = true;
			caps.distributed_sources = true;
			caps.has_delay = true;
			caps.auto_power_on_off = false;
			caps.airplay = true;
			caps.hdanywhere_support = true;
			caps.zone_host = true;
			caps.zone_disable = true;
			caps.source_disable = true;
			caps.independent_sources = true;
			caps.media_source_rename = true;
			caps.preset_setup = true;
			caps.num_zones = 4;
			caps.num_keypad_ports = 2;
			caps.num_sources = 5;	// variable number of sources between 3..5
			caps.num_ir_outputs = 1;
			caps.eq_bands = 7;
			break;
		case 0x00AB :	// AX-Mini4 gen 5
			caps.model_name = "AX-Mini4";
			caps.query_commands = true;
			caps.local_sources = true;
			caps.distributed_sources = true;
			caps.has_delay = true;
			caps.auto_power_on_off = false;
			caps.airplay = true;
			caps.hdanywhere_support = true;
			caps.zone_host = true;
			caps.zone_disable = true;
			caps.source_disable = true;
			caps.independent_sources = true;
			caps.media_source_rename = true;
			caps.preset_setup = true;
			caps.num_zones = 4;
			caps.num_keypad_ports = 2;
			caps.num_sources = 4;
			caps.num_ir_outputs = 1;
			caps.eq_bands = 7;
			break;
		case 0x00A1 :	// AX-825 (with AMM)
			caps.has_internal_amm = true;
			// fall through
		case 0x00A7 :	// AX-825 (no AMM)
			caps.model_name = "AX-825";
			caps.query_commands = true;
			caps.local_sources = true;
			caps.distributed_sources = true;
			caps.has_delay = true;
			caps.auto_power_on_off = false;
			caps.hdanywhere_support = true;
			caps.zone_host = true;
			caps.zone_disable = true;
			caps.source_disable = true;
			caps.independent_sources = true;
			caps.media_source_rename = true;
			caps.preset_setup = true;
			caps.num_zones = 4;
			caps.num_sources = 5;
			caps.num_media_sources = caps.has_internal_amm ? 4 : 0;
			caps.eq_bands = 7;
			caps.eq_separate_channels = true;
			break;
		case 0x00AE :	// MG-MULT10-4S (with AMM)
			caps.has_internal_amm = true;
			// fall through
		case 0x00AF :	// MG-MULT10-4S (no AMM)
			caps.model_name = "MG-MULT10-4S";
			caps.query_commands = true;
			caps.low_pass_filter = true;
			caps.local_sources = true;
			caps.distributed_sources = true;
			caps.has_delay = true;
			caps.auto_power_on_off = true;
			caps.hdanywhere_support = false;
			caps.zone_host = true;
			caps.zone_disable = true;
			caps.source_disable = true;
			caps.independent_sources = true;
			caps.media_source_rename = true;
			caps.preset_setup = false;
			caps.num_zones = 10;
			caps.num_keypad_ports = 0;
			caps.num_sources = 8;
			caps.num_media_sources = caps.has_internal_amm ? 8 : 0;
			caps.num_ir_outputs = 0;
			caps.eq_bands = 4;
			caps.eq_separate_channels = true;
			caps.num_trigger_inputs = 0;
			caps.num_slave_zones = 2;
			break;
		case 0x0401 :	// Media Manager gen1 (legacy kernel)
		case 0x0402 :	// Media Manager gen1 (mainline kernel)
		case 0x0403 :	// Media Manager gen2 (alternate)
		case 0x0404 :	// Media Manager gen2
		case 0x0405 :
		case 0x0406 :
			caps.model_name = "AX-AMM";
			caps.query_commands = true;
			caps.low_pass_filter = false;
			caps.local_sources = false;
			caps.distributed_sources = true;
			caps.has_delay = false;
			caps.zone_host = false;
			caps.zone_disable = true;
			caps.source_disable = true;
			caps.independent_sources = true;
			caps.media_source_rename = true;
			caps.has_usb = true;
			//caps.has_bluetooth = true;
			switch (typeID) {
				case 0x0401 :	// Media Manager V1 (legacy kernel)		(no source inputs but has 8 virtual outputs + 4 SPDIF outputs)
				case 0x0402 :	// Media Manager V1 (mainline kernel)	(no source inputs but has 8 virtual outputs + 4 SPDIF outputs)
					caps.num_sources = 12;
					caps.num_zones = 4;
					break;
				case 0x0403 :	// Media Manager V2 (alternate)
					break;
				case 0x0404 :	// Media Manager V2 (no source inputs but has 8 virtual outputs + 1 HDMI output + 1 Audio jack [3.5mm])
					caps.num_sources = 10;
					caps.num_zones = 2;
					break;
				case 0x0405 :
					caps.num_sources = 1;
					break;
				case 0x0406 :
					caps.num_sources = 5;
					caps.num_zones = 1;
					break;
			}
			break;
		case 0x0411 :	// V3S ..
		case 0x0412 :	// NanoPiNeo 1250+
		case 0x0415 :	// V3S 1255
			caps.model_name = "AX-AMM";
			caps.query_commands = true;
			caps.low_pass_filter = false;
			caps.local_sources = false;
			caps.distributed_sources = true;
			caps.has_delay = false;
			caps.zone_host = false;
			caps.zone_disable = true;
			caps.source_disable = true;
			caps.independent_sources = true;
			caps.media_source_rename = true;
			//caps.has_usb = true;
			break;
		case 0x0413 :	// V3S 255
		case 0x0414 :	// NanoPiNeo 255
			caps.model_name = "AX-AMM";
			caps.query_commands = true;
			caps.low_pass_filter = false;
			caps.local_sources = false;
			caps.distributed_sources = true;
			caps.has_delay = false;
			caps.zone_host = false;
			caps.zone_disable = true;
			caps.source_disable = true;
			caps.independent_sources = true;
			caps.media_source_rename = true;
			caps.has_wifi = true;
			caps.has_bluetooth = true;
			//caps.has_usb = true;
			break;
		case 0x0501 :	// Onkyo virtual device
		case 0x0502 :	// Pioneer virtual device
		case 0x0505 :	// Yamaha virtual device
			caps.model_name = typeID == 0x0505 ? "Yamaha" : "Onkyo";
			caps.query_commands = true;
			caps.low_pass_filter = false;
			caps.local_sources = true;
			caps.distributed_sources = false;
			caps.has_delay = false;
			caps.auto_power_on_off = false;
			caps.zone_host = true;
			caps.zone_disable = true;
			caps.source_disable = true;
			caps.independent_sources = true;
			caps.media_source_rename = true;
			caps.num_sources = 16;
			break;
	}
	return caps;
}	// get_capabilities

function getKeypadPortCount (typeID)
{
	return get_capabilities(typeID).num_keypad_ports;
}

function getTriggerInputCount (typeID)
{
	return get_capabilities(typeID).num_trigger_inputs;
}

function getIRInputCount (typeID)
{
	var caps = get_capabilities(typeID)
	var num_inputs = getKeypadPortCount(typeID);
	if (caps.has_expansion_bus)
		num_inputs++;
	if (caps.has_bus_run)
		num_inputs++;
	return num_inputs;
}

function getIROutputCount (typeID)
{
	return get_capabilities(typeID).num_ir_outputs;
}

function getMediaServerAvail(typeID)
{
	return (getMediaSourceCount(typeID) != 0);
}

function getProgrammableDigitalIOCount(typeID)
{
	switch (typeID) {
		case 0x008A : return 8;	// AX-1250 gen1 (12 digital outputs in total but 8 are programmable)
		case 0x00A2 : return 8;	// AX-1250 gen2
		case 0x00A9 : return 0;	// AX-1250 gen3 (none are programmable on this generation)
		case 0x008F : return 2;	// AX-Mini4 gen1
		case 0x0097 : return 2;	// AX-Mini4 gen2
		case 0x009C : return 2;	// AX-Mini4 gen3
		case 0x00A5 : return 2;	// AX-Mini4 gen4
		case 0x00AB : return 1;	// AX-Mini4 gen5
		case 0x0099 : return 1;	// AX-2125
		case 0x009A : return 1;	// AX-255 (2021)
		case 0x00AA : return 1;	// AX-255 (2022)
		case 0x00AD : return 1;	// AX-255 (2023)
		case 0x00A1 : return 1;	// AX-825 (+AMM)
		case 0x00A7 : return 1;	// AX-825 (no AMM)
		default : return 0;
	}
}

function getProgrammableDigitalOptions(typeID)
{
	switch (typeID) {
		case 0x008A :	// AX-1250 gen1 (only outputs)
		case 0x00A2 :	// AX-1250 gen2 (only outputs)
			return [[0, "Source 1"], [1, "Source 2"], [2, "Source 3"], [3, "Source 4"], [4, "Source 5"], [5, "Source 6"], [6, "Source 7"],
				[7, "Source 8"], [8, "Source 9"], [9, "Source 10"], [10, "Source 11"], [11, "Source 12"], [12, "Media Player"],
				[16, "Amp Zone 1"], [17, "Amp Zone 2"], [18, "Amp Zone 3"], [19, "Amp Zone 4"],
				[20, "Amp Zone 5"], [21, "Amp Zone 6"], [22, "Amp Zone 7"], [23, "Amp Zone 8"],
				[24, "Amp Zone 7 + vol/tone"], [25, "Amp Zone 8 + vol/tone"]];
		case 0x008F :	// AX-Mini4 gen1 (only outputs)
			return [[0, "Digital Output Source 1"], [1, "Digital Output Source 2"], [2, "Digital Output Media 1"], [3, "Digital Output Media 2"],
				[4, "Digital Output Amp Zone 1"], [5, "Digital Output Amp Zone 2"], [6, "Digital Output Amp Zone 3"], [7, "Digital Output Amp Zone 4"]];
		case 0x0097 :	// AX-Mini4 gen2 (shared inputs and outputs)
			return [[0, "Digital Output Source 1"], [1, "Digital Output Source 2"], [2, "Digital Output Media 1"], [3, "Digital Output Media 2"],
				[4, "Digital Output Amp Zone 1"], [5, "Digital Output Amp Zone 2"], [6, "Digital Output Amp Zone 3"], [7, "Digital Output Amp Zone 4"],
				[0x80, "Digital Input"], [0xFF, "Digital I/O Disabled"]];
		case 0x009C :	// AX-Mini4 gen3 (shared inputs and outputs)
		case 0x00A5 :	// AX-Mini4 gen4 (shared inputs and outputs)
			return [[0, "Digital Output Source 1"], [1, "Digital Output Source 2"],
				[4, "Digital Output Amp Zone 1"], [5, "Digital Output Amp Zone 2"], [6, "Digital Output Amp Zone 3"], [7, "Digital Output Amp Zone 4"],
				[0x80, "Digital Input"], [0xFF, "Digital I/O Disabled"]];
		case 0x00AB :	// AX-Mini4 gen5
			return [[0, "Source 1"], [1, "Source 2"], [2, "Source 3"], [3, "Source 4"],
				[4, "Amp Zone 1"], [5, "Amp Zone 2"], [6, "Amp Zone 3"], [7, "Amp Zone 4"]];
		case 0x0099 :	// AX-2125 (one output)
			return [[0, "Source 1"], [1, "Source 2"], [2, "Source 3"], [4, "Amp Zone 1"], [5, "Amp Zone 2"]];
		case 0x009A :	// AX-255 2021 (one output)
			return [[0, "Source 1"], [1, "Source 2"], [2, "Source 3"], [3, "Media"], [4, "Amp Zone"]];
		case 0x00AA :	// AX-255 2022
			return [[0, "Analogue"], [1, "Digital (coax)"], [2, "Digital (optical)"], [3, "Digital (HDMI)"], [4, "Amp Zone"]];
		case 0x00AD :	// AX-255 2023
			return [[0, "Analogue"], [2, "Digital (coax)"], [3, "Digital (optical)"], [4, "Digital (HDMI)"],
				[1, "Amp Zone"]];
		case 0x00A1 :	// AX-825 (+AMM)
		case 0x00A7 :	// AX-825 (no AMM)
			return [[0, "Source 1"], [1, "Source 2"], [8, "Source 3"], [9, "Source 4"], [10, "Source 5"],
				[4, "Amp Zone 1"], [5, "Amp Zone 2"], [6, "Amp Zone 3"], [7, "Amp Zone 4"]];
		default :	// No options
			return [];
	}
}

// 0 = analogue, 1 = coax digital, 2 = optical digital, 3 = HDMI, 4 = analogue/coax, 5 = optical/coax
// +0x10 for remote (balun)
function getSourceTypes(typeID)
{
	switch (typeID) {
		case 0x00A3 :	// AX-1255 (with AMM)
		case 0x00A6 :	// AX-1255 (no AMM)
			return [0, 0, 0, 0, 1, 1, 2, 2];
		case 0x00A1 :	// AX-825 (+AMM)
		case 0x00A7 :	// AX-825 (no AMM)
			return [0, 0x10, 0x12, 1, 2];
		case 0x00AD :	// AX-255 2023
			return [0, 1, 2, 3];
		case 0x008F : // AX-Mini4 gen 1
			return [0, 0x10];
		case 0x0097 : // AX-Mini4 gen 2
			return [0, 0x10, 1, 1];
		case 0x009C : // AX-Mini4 gen 3
		case 0x00A5 : // AX-Mini4 gen 4
			return [0, 0x10, 0x11, 1, 1];
		case 0x00AB :	// AX-Mini4 gen5
			return [0, 0x10, 0x12, 1];
		case 0x008A :	// AX-1250 gen1
		case 0x00A2 :	// AX-1250 gen2
		case 0x00A9 :	// AX-1250 gen3
			return [4, 4, 4, 4, 4, 4, 4, 4, 5, 5, 5, 5];
		case 0x00AE :	// MG-MULT10-4S (with AMM)
		case 0x00AF :	// MG-MULT10-4S (no AMM)
			return [0x10, 0x10, 0, 0, 0x12, 0x12, 2, 2];
		case 0x0401 :	// AX-AMM gen1
		case 0x0402 :	// AX-AMM gen1
			return [1, 1, 1, 1];
		case 0x0403 :	// AX-AMM gen2
		case 0x0404 :	// AX-AMM gen2
			return [3, 0];
	}
}

// Returns bitfield of available KNX interface options.
function getKNXInterfaces(typeID)
{
	switch (typeID) {
		case 0x0084 :	// AX-800
			return 3;
		case 0x0090 :	// AX-800-X
			return 0;
		case 0x0086 :	// AX-400 gen1 (3 analogue sources)
		case 0x0089 :	// AX-400 gen2 (4 analogue sources)
		case 0x0091 :	// AX-400-X gen1 (3 analogue sources)
		case 0x0092 :	// AX-400-X gen2 (4 analogue sources)
			return 3;
		case 0x008A :	// AX-1250 gen1
		case 0x00A2 :	// AX-1250 gen2
		case 0x00A9 :	// AX-1250 gen3
			return 7;
		case 0x008F :	// AX-Mini4 gen1
		case 0x0097 :	// AX-Mini4 gen2
		case 0x009C :	// AX-Mini4 gen3
		case 0x00A5 :	// AX-Mini4 gen4
			return 7;
		case 0x00A3 :	// AX-1255 (with AMM)
		case 0x00A6 :	// AX-1255 (no AMM)
		case 0x0099 :	// AX-2125
		case 0x009A :	// AX-255 2021
		case 0x00AA :	// AX-255 2022
		case 0x00AD :	// AX-255 2023
		case 0x00AB :	// AX-Mini4 gen5
		case 0x00A1 :	// AX-825 (+AMM)
		case 0x00A7 :	// AX-825 (no AMM)
			return 4;
		default :
			return 0;
	}
}
