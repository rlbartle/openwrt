var isIE;
var hostUnitID;
var devices = new Array();		// Collection of all devices in the amp stack. Needed for distributed sources.
var hostDevice;					// One of the items in devices that is hosting the web application.
var distributed_sources = new Array();	// 1 based array of distributed sources
var socket;

function Source(logicalSource, physSource, device) {
	this.logicalSource = logicalSource;
	this.physSource = physSource;
	this.device = device;
	this.gain = 0;
	this.independent = false;
	this.system_wide_sync = false;
	this.independency_locked = false; //some sources can be fixed to a certain independency by locking changes (ie. onkyo non-physical sources)
	this.available = true;
	this.enabled = true;
	this.streamable = false;
	this.deviceSpecificData = 0;

	if (this.device.is_amm() || (this.physSource > this.device.num_sources() && (this.device.num_media_sources() > 0 || this.device.num_airplay_only_sources() > 0))) {
		//AMM sources, amplifier media player sources, and airplay sources are always independent so the user cannot change it.
		this.independency_always_locked = true;
	}

	this.can_configure_independency = function() {
		return !this.independency_always_locked && !this.independency_locked && device.capabilities().independent_sources;
	};

	this.default_name = function() {
		return getDefaultSourceName(this.device.type, this.physSource);
	}

	this.name = this.default_name();
}

function editSourceName(unitID, source) {
	$('input#amp' + unitID + 'source' + source + 'NameEdit').keyup(function (event) {
		switch (event.keyCode) {
			case 13:
				saveSourceName(unitID, source);
				break;
			case 27:
				cancelEditSourceName(unitID, source);
				break;
		}
	});
	$('input#amp' + unitID + 'source' + source + 'NameEdit').val($('td#amp' + unitID + 'source' + source + 'NameCell').text());
	if (!isIE) {
		$('td#amp' + unitID + 'source' + source + 'NameCell').fadeOut('fast', function () {
			$('td#amp' + unitID + 'source' + source + 'NameEditCell').fadeIn('fast', function () {
				$('input#amp' + unitID + 'source' + source + 'NameEdit').focus();
				$('input#amp' + unitID + 'source' + source + 'NameEdit').select();
			});
		});
	} else {
		$('td#amp' + unitID + 'source' + source + 'NameCell').hide(0, function () {
			$('td#amp' + unitID + 'source' + source + 'NameEditCell').show(0, function () {
				$('input#amp' + unitID + 'source' + source + 'NameEdit').focus();
				$('input#amp' + unitID + 'source' + source + 'NameEdit').select();
			});
		});
	}
}

function cancelEditSourceName(unitID, source) {
	if (!isIE) {
		$('td#amp' + unitID + 'source' + source + 'NameEditCell').fadeOut('fast', function () {
			$('td#amp' + unitID + 'source' + source + 'NameCell').fadeIn('fast');
		});
	} else {
		$('td#amp' + unitID + 'source' + source + 'NameEditCell').hide(0, function () {
			$('td#amp' + unitID + 'source' + source + 'NameCell').show(0);
		});
	}
}

function saveSource(device, source) {
	// Send non-independent source names to all zones since all zones must have the same source names in this case.
	// If independent source names are supported and the name is independent, send names to a zone on the device.
	var commands = "";
	var independent = false;
	var flags = 0;
	var flags2 = 0;
	if (!source.enabled)
		flags |= 0x04;	// disabled flag
	if (device.is_virtual_device())
		flags |= 0x20;	// the device specific data uses all bits set to indicate an undefined value
	if (device.is_amplifier()) {
		if (source.system_wide_sync)
			flags2 |= 0x01;
	}
	if (device.capabilities().independent_sources) {
		// Independent source support: send both independent and non-independent source names to a local zone with the
		// override option so the name and independent option is enforced on the host device but also send non-independent
		// source names to all zones without override.
		independent = source.independent;
		flags |= 0x02;
		if (independent)
			flags |= 0x01;
		commands += "29" +
			device.get_a_command_zone() +
			to_hex(source.logicalSource) +
			"00" + to_hex(device.is_amplifier() ? flags2 : source.deviceSpecificData) + to_hex(flags) +
			str2hex(encode_utf8(source.name)) + "\r\n";
	}
	if (!independent) {
		// Non-independent source: send to all zones without override option. This is required so all zones use the same source
		// names. The override option must not be set otherwise independent source names on all devices will be overwritten.
		flags &= 0xDC;	// clear override and independent flags in addition to device specific interpretation flag
		commands += "29FF" + to_hex(source.logicalSource) + "00" + to_hex(flags2) + to_hex(flags) + str2hex(encode_utf8(source.name)) + "\r\n";
	}
	// If the source is found in the distributed sources table then make sure the distributed source is renamed as well.
	for (var ds = 1; ds <= 32; ds++) {
		var distributed_source = distributed_sources[ds];
		if (distributed_source !== undefined && distributed_source.get_device() == device && distributed_source.getPhysSource() == source.physSource)
			commands += write_distributed_source(distributed_source);
	}
	socket.send(commands);

	// Propagate the change to other devices if the source is not independent. Also propagate name changes to the distributed
	// source controls.
	if (!independent) {
		for (var n_device = 0; n_device < devices.length; n_device++) {
			var other_device = devices[n_device];
			if (other_device !== device) {
				var other_source = other_device.sourceMap[source.physSource];
				if (other_source !== undefined && !other_source.independent) {
					other_source.name = source.name;
					other_source.enabled = source.enabled;
					updateSourceControls(other_device, other_source.physSource);
					updateDistributedSourceTableSources(other_device, other_source);
				}
			}
		}
	}
	updateDistributedSourceTableSources(device, source);
}

function saveSourceName(unitID, src) {
	var newName = $('input#amp' + unitID + 'source' + src + 'NameEdit').val();

	if (newName.length === 0) {
		newName = "";
	}

	if (!isIE) {
		$('td#amp' + unitID + 'source' + src + 'NameEditCell').fadeOut('fast', function () {
			$('span#amp' + unitID + 'source' + src + 'Name').text((newName.length === 0) ? "S" + src : newName.replace(/ /g, '\u00A0'));
			$('td#amp' + unitID + 'source' + src + 'NameCell').fadeIn('fast');
		});
	} else {
		$('td#amp' + unitID + 'source' + src + 'NameEditCell').hide(0, function () {
			$('span#amp' + unitID + 'source' + src + 'Name').text((newName.length === 0) ? "S" + src : newName.replace(/ /g, '\u00A0'));
			$('td#amp' + unitID + 'source' + src + 'NameCell').show(0);
		});
	}

	var device = getDeviceFromID(unitID);
	if (device !== undefined) {
		var source = device.sourceMap[src];
		if (source !== undefined) {
			source.name = newName.replace(/\s/g, ' ');
			saveSource(device, source);
		}
	}
}

function setSourceEnable(unitID, src) {
	var device = getDeviceFromID(unitID);
	if (device !== undefined) {
		var source = device.sourceMap[src];
		if (source !== undefined) {
			var enabled = $('input#amp' + device.unitID + 'source' + src + 'Enable').prop('checked') != false;
			if (source.enabled != enabled) {
				source.enabled = enabled;
				if (!source.enabled) {
					// Check if there are any sources enabled for the amplifier
					var any_sources_enabled = false;
					for (var j in device.sourceMap)
						any_sources_enabled |= device.sourceMap[j] !== undefined && device.sourceMap[j].enabled;
					if (device.capabilities().distributed_sources) {
						for (var n_ds in distributed_sources)
							if (distributed_sources[n_ds].is_defined() && distributed_sources[n_ds].get_device() != device)
								any_sources_enabled |= true;
					}
					if (!any_sources_enabled) {
						if (!confirm('All sources have been disabled, effectively disabling the ' + device.amp_type_name() + ' "' + device.name + '".\r\nWould you like to continue?')) {
							$('input#amp' + device.unitID + 'source' + src + 'Enable').prop('checked',true);
							source.enabled = true;
							return;
						}
					}
				}
				saveSource(device, source);
			}
		}
	}
}

function setSourceIndependent(unitID, src) {
	var device = getDeviceFromID(unitID);
	if (device !== undefined) {
		var source = device.sourceMap[src];
		if (source !== undefined) {
			var independent = $('input#amp' + device.unitID + 'source' + src + 'Independent').prop('checked') != false;
			if (source.independent != independent) {
				source.independent = independent;
				saveSource(device, source);
			}
		}
	}
}

function setSourceSync(unitID, src) {
	var device = getDeviceFromID(unitID);
	if (device !== undefined) {
		var source = device.sourceMap[src];
		if (source !== undefined) {
			var sync = $('select#amp' + device.unitID + 'source' + src + 'Sync').val() != 0;
			if (source.system_wide_sync != sync) {
				source.system_wide_sync = sync;
				saveSource(device, source);
			}
		}
	}
}

function updateSourceControls(device, phys) {
	var source = device.sourceMap[phys];
	if (source !== undefined) {
		$('span#amp' + device.unitID + 'source' + phys + 'Name').text(source.name.replace(/ /g, '\u00A0'));
		if (device.is_onkyo_virtual_device()) {
			if (!source.enabled && source.deviceSpecificData != onkyo_source_enum.source_unknown.value) {
				source.deviceSpecificData = onkyo_source_enum.source_unknown.value;
			} else if (source.enabled && source.deviceSpecificData == onkyo_source_enum.source_unknown.value) {
				//set any available onkyo source..
				for (var i = 0; i < onkyo_physical_sources.length; ++i) {
					if (is_source_available_for_onkyo_model(onkyo_physical_sources[i], device.onkyo_model)) {
						source.deviceSpecificData = onkyo_physical_sources[i].value;
						for (var j in device.sourceMap) {
							if (source.deviceSpecificData == device.sourceMap[j].deviceSpecificData) {
								source.deviceSpecificData = onkyo_source_enum.source_unknown.value;
								break;
							}
						}

						if (source.deviceSpecificData != onkyo_source_enum.source_unknown.value) {
							//Found an available onkyo source that is not used by any of the axium sources..
							source.independency_locked = false;
							break;
						}
					}
				}

				if (source.deviceSpecificData == onkyo_source_enum.source_unknown.value) {
					//No available physical source found - try an internal source..
					for (var i = 0; i < onkyo_internal_sources.length; ++i) {
						if (is_source_available_for_onkyo_model(onkyo_internal_sources[i], device.onkyo_model)) {
							source.deviceSpecificData = onkyo_internal_sources[i].value;
							for (var j in device.sourceMap) {
								if (source.deviceSpecificData == device.sourceMap[j].deviceSpecificData) {
									source.deviceSpecificData = onkyo_source_enum.source_unknown.value;
									break;
								}
							}

							if (source.deviceSpecificData != onkyo_source_enum.source_unknown.value) {
								//Found an available onkyo source that is not used by any of the axium sources..
								source.independent = true;
								source.independency_locked = true;
								break;
							}
						}
					}
				}
			}
			$('input#amp' + device.unitID + 'source' + phys + 'ExtSourceSel').value = source.deviceSpecificData;
		}
		else if (device.is_yamaha_virtual_device()) {
			if (!source.enabled && source.deviceSpecificData != yamaha_source_enum.none.value) {
				source.deviceSpecificData = yamaha_source_enum.none.value;
			} else if (device.ext_sources && source.enabled && source.deviceSpecificData == yamaha_source_enum.none.value) {
				//set any available yamaha source..
				for (var i = 0; i < device.ext_sources.length; ++i) {
					var ys_source = get_yamaha_source(device.ext_sources[i], true);
					if (ys_source) {
						source.deviceSpecificData = ys_source.value;
						for (var j in device.sourceMap) {
							if (source.deviceSpecificData == device.sourceMap[j].deviceSpecificData) {
								source.deviceSpecificData = yamaha_source_enum.none.value;
								break;
							}
						}

						if (source.deviceSpecificData != yamaha_source_enum.none.value) {
							//Found an available yamaha source that is not used by any of the axium sources..
							source.independency_locked = false;
							break;
						}
					}
				}

				if (source.deviceSpecificData == yamaha_source_enum.none.value) {
					//No available physical source found - try an internal source..
					for (var i = 0; i < device.ext_sources.length; ++i) {
						var result = { };
						var ys_source = get_yamaha_source(device.ext_sources[i], false, result);
						if (result.is_internal) {
							source.deviceSpecificData = ys_source.value;
							for (var j in device.sourceMap) {
								if (source.deviceSpecificData == device.sourceMap[j].deviceSpecificData) {
									source.deviceSpecificData = yamaha_source_enum.none.value;
									break;
								}
							}

							if (source.deviceSpecificData != yamaha_source_enum.none.value) {
								//Found an available yamaha source that is not used by any of the axium sources..
								source.independent = true;
								source.independency_locked = true;
								break;
							}
						}
					}
				}
			}
			$('input#amp' + device.unitID + 'source' + phys + 'ExtSourceSel').value = source.deviceSpecificData;
		}
		else {
			$('input#amp' + device.unitID + 'source' + phys + 'Enable').prop('checked', source.enabled);
			if (!device.capabilities().source_disable)
				$('input#amp' + device.unitID + 'source' + phys + 'Enable').prop('disabled', true);
		}
		$('input#amp' + device.unitID + 'source' + phys + 'Independent').prop('checked', source.independent);
		if (!source.can_configure_independency())
			$('input#amp' + device.unitID + 'source' + phys + 'Independent').prop('disabled', true);
		if (device.is_amplifier())
			$('select#amp' + device.unitID + 'source' + phys + 'Sync').val(source.system_wide_sync ? 1 : 0);
		if (source.available) {
			if (device.is_source_odd(phys)) {
				// Table row background colour is used for colouring the source types so colour the table cells instead. The colour
				// applied only increases the brightness of the base colour and does not add any colour component.
				$('tr#amp' + device.unitID + 'source' + phys + 'Row').find('td').each(function() {
					$(this).addClass('oddRow');
				});
			}
			$('tr#amp' + device.unitID + 'source' + phys + 'Row').show();
		}
	}
}

function showSourceGain(unitID, physSource, gainValue) {
	$('span#amp' + unitID + 'source' + physSource + 'GainValue').text(gainValue + "dB");
}

function sourceGainChange(unitID, physSource, direction) {
	var device = getDeviceFromID(unitID);
	if (device !== undefined) {
		var commands = "";
		var source = device.sourceMap[physSource];
		if (source !== undefined) {
			var curGain = source.gain;
			if (device.zones.length > 0) {
				switch (direction) {
					case 0: // down
						if (curGain >= 2) {
							commands += "32" + device.get_a_command_zone() + to_hex(source.logicalSource) + "" + to_hex(curGain - 2) + "\r\n";
							source.gain -= 2;
						}
						break;
					case 1: // up
						if (curGain <= 16) {
							commands += "32" + device.get_a_command_zone() + to_hex(source.logicalSource) + "" + to_hex(curGain + 2) + "\r\n";
							source.gain += 2;
						}
						break;
					default: break;
				}
				commands += "32" + device.get_a_command_zone() + to_hex(source.logicalSource) + "\r\n";
				socket.send(commands);
				showSourceGain(unitID, physSource, source.gain);
			}
		}
	}
}

function is_guid_defined(guid) {
	if (guid !== undefined) {
		if (guid.length == 16)
			for (var n = 0; n < 16; n++)
				if (guid[n] !== 0)
					return true;
	}
	return false;
}

// Returns the HTML (and human readable) class name for the given source type.
function source_type_to_class(source_type)
{
	var cls = (source_type & 0x10) != 0 ? "remote " : "";
	switch (source_type & 0x0F) {
		case 0 :
			cls += "analogue";
			break;
		case 1 :
			cls += "coax";
			break;
		case 2 :
			cls += "optical";
			break;
		case 3 :
			cls += "HDMI";
			break;
		case 4 :
			cls += "analogue_coax";
			break;
		case 5 :
			cls += "optical_coax";
			break;
	}
	return cls;
}

function Device(unitID, deviceKind, deviceType, deviceSpecificData) {
	this.unitID = unitID;
	this.hostDeviceID = undefined;
	this.type = (deviceKind << 8) | deviceType;
	this.amm_zone = 0xFB; //0xF0=master, could be 0xF1 - 0xF4 as slaves

	this.is_amplifier = function() {
		return isAmplifier(this.type);
	};

	this.is_amm = function() {
		return isAMM(this.type);
	};

	this.is_internal_amm = function() {
		return isInternalAMM(this.type);
	};

	this.is_virtual_device = function() {
		return isVirtualZoneHost(this.type);
	};
	
	this.is_onkyo_virtual_device = function() {
		return isVirtualOnkyo(this.type);
	};

	this.is_yamaha_virtual_device = function() {
		return isVirtualYamaha(this.type);
	};

	switch (deviceKind) {
		case 0x00:
			//amplifier
			break;
		case 0x04:
			//media server
			if (deviceSpecificData.length > 0) {
				var amm_flags = deviceSpecificData[0];
				if ((amm_flags & 0xC0) == 0xC0) {
					deviceSpecificData = deviceSpecificData.slice(1);
					if (amm_flags & 0x01) {
						//host unit id follows
						this.hostDeviceID = (deviceSpecificData[0] << 8) | deviceSpecificData[1];
						deviceSpecificData = deviceSpecificData.slice(2);
					}
					if ((amm_flags & 0x02) == 0) {
						//Zones are NOT following..
						deviceSpecificData.length = 0;
					}
				}
			}
			break;
		case 0x05:
			//virtual zone host
			//These devices have an additional 4 bytes data before the zones.
			//The onkyo device type uses the first 2 bytes for the onkyo model.
			if (this.is_onkyo_virtual_device()) {
				//Onkyo device specific properties.
				this.designated_zone = 0xFF;
				this.designated_source = 0xFF;
				this.ext_sources = null;
				this.onkyo_model = (deviceSpecificData[0] << 8) | deviceSpecificData[1];
			} else if (this.is_yamaha_virtual_device()) {
				this.designated_zone = 0xFF;
				this.designated_source = 0xFF;
				this.ext_sources = null;
			}
			deviceSpecificData = deviceSpecificData.slice(4);
			break;
		default:
			//Device not supported
			return [];
	}

	//The deviceSpecificData (if any) contains the zones enabled by the device - Remove any disabled zones
	for (var n = 0; n < deviceSpecificData.length; n++)
		if (deviceSpecificData[n] == 0xFB)
			deviceSpecificData.splice(n--, 1);	// remove the item
	this.zones = deviceSpecificData;
	this.name = undefined;
	this.ip_addr = undefined;
	this.guid = undefined;
	this.guid_generated = false;
	this.loaded = false;
	this.sourceMap = new Array(); // this is a 1-based array for congruency with physical index on back of amp
	this.distributed_source_conflicts = new Array();	// 1 based array of distributed source conflicts
	this.adsa_conflict = false;
	this.conflicts_checked = false;

	this.check_conflicts = function() {
		if (!this.conflicts_checked) {
			this.conflicts_checked = true;
			var self = this;
			//Delay the actual execution to help ensure the target device has handled all of the responses for conflict checks
			setTimeout(function () {
				var has_conflict = false;
				$('div').remove('conflictsDevice' + self.unitID);
				var html = $('li#distributed_source_conflict_info').html() +
					"<div id='conflictsDevice" + self.unitID + "'>" +
					"<p class='no_border'><b>" + self.get_display_name() + ":<\/b><\/p>";

				if (self.adsa_conflict) {
					has_conflict = true;
					html += "<p class='no_border bullet'>Automatic assignments behaviour differs<\/p>";
				}

				for (var ds = 1; ds <= 32; ds++) {
					switch (self.distributed_source_conflicts[ds]) {
						case 0:
							//no conflict
							break;
						case 1:
							//device doesn't define the distributed source
							has_conflict = true;
							html += "<p class='no_border bullet'>Distributed source: " + ds + " is not defined<\/p>";
							break;
						case 2:
							//device defines the distributed source, but the host doesn't
							has_conflict = true;
							html += "<p class='no_border bullet'>Distributed source: " + ds + " is defined<\/p>";
							break;
						case 3:
							//the device differs from the host definition
							has_conflict = true;
							html += "<p class='no_border bullet'>Distributed source: " + ds + " is for a different device<\/p>";
							break;
						case 4:
							//source conflict
							has_conflict = true;
							html += "<p class='no_border bullet'>Distributed source: " + ds + " is for a different source<\/p>";
							break;
						case 5:
							//naming conflict
							has_conflict = true;
							html += "<p class='no_border bullet'>Distributed source: " + ds + " has a different name<\/p>";
							break;
					}
				}

				if (has_conflict) {
					html += "<\/div>";
					$('li#distributed_source_conflict_info').html(html);

					$('li#distributed_source_conflict_info').show();
					$('div#distributed_sources_conflicts').show();

					//Show warning message banner..
					showNotificationBanner(3, 'Settings conflict', ' with distributed source settings', 'Click here to highlight', 'div#distributed_sources');
				}
			}, 500);
		}
	}

	// Returns a 1-based physical source number from a source ID. Returns undefined if the source is not available.
	this.getPhysSource = function(id) {
		// Add the media sources to the end of the list of physical sources if they can be renamed
		if (id >= 0x12 && id - 0x12 < this.num_media_sources() && this.capabilities().media_source_rename)
			return this.num_sources() + id - 0x12 + 1;
		// Likewise if there is an Airplay only media source.
		if (id == 0x10 && id - 0x10 < this.num_airplay_only_sources() && this.capabilities().media_source_rename)
			return this.num_sources() + id - 0x10 + 1;

		var source;
		switch (id) {
			case 0x00:
				source = 5;
				break;
			case 0x01:
				source = 6;
				break;
			case 0x02:
				source = 7;
				break;
			case 0x03:
				source = 4;
				break;
			case 0x04:
				source = 8;
				break;
			case 0x05:
				source = 1;
				break;
			case 0x06:
				source = 2;
				break;
			case 0x07:
				source = 3;
				break;
			default:
				source = id + 1;
				break;
		}
		if (source <= this.num_sources())
			return source;
		return undefined;
	};

	this.num_sources = function() {
		return getSourceCount(this.type);
	};

	this.num_sources_with_gain = function() {
		return getSourceWithGainCount(this.type);
	};

	this.num_media_sources = function() {
		return getMediaSourceCount(this.type);
	};

	this.num_physical_sources = function() {
		if (this.is_amm()) {
			//Not exactly zones but is essentially the same. The outputs are sources to others..
			return getZoneCount(this.type);
		}
		return this.num_sources();
	};

	this.num_airplay_only_sources = function() {
		return getAirplayOnlySourceCount(this.type);
	};

	this.num_local_sources = function() {
		return this.num_sources() + this.num_media_sources() + this.num_airplay_only_sources();
	};

	this.amp_type_name = function() {
		return getAxiumModelName(this.type, false);
	};

	this.capabilities = function()
	{
		return get_capabilities (this.type);
	};

	this.internal_to_physical_source = function(internal_source) {
		// internal_source is a 0 based ID which is amplifier type specific.
		if (this.is_internal_amm()) {
			//internal amm devices always link to the standard media player sources
			//which are listed after the local sources
			for (var n_device = 0; n_device < devices.length; n_device++) {
				if (devices[n_device].unitID == this.hostDeviceID) {
					return devices[n_device].num_sources() + 1 + internal_source;
				}
			}
		} else {
			// Loop through the available sources (on the Mini4 internal source
			// IDs 2 and 3 could mean S3/S4 or Media 1/Media 2).
			for (var n = 1; n <= this.num_local_sources(); n++) {
				var source = this.sourceMap[n];
				if (source !== undefined && source.available) {
					if (internal_source == 0) {
						return source.physSource;
					}
					internal_source--;
				}
			}
		}
		return -1;	// shouldn't happen
	};

	this.physical_to_internal_source = function(physical_source) {
		if (this.is_internal_amm()) {
			//internal amm devices always link to the standard media player sources
			//which are listed after the local sources
			for (var n_device = 0; n_device < devices.length; n_device++) {
				if (devices[n_device].unitID == this.hostDeviceID) {
					return physical_source - devices[n_device].num_sources() - 1;
				}
			}
		} else {
			var internal_source = 0;
			for (var n = 1; n <= this.num_local_sources(); n++) {
				var source = this.sourceMap[n];
				if (source !== undefined) {
					if (source.physSource == physical_source)
						return internal_source;
					if (source.available)
						internal_source++;
				}
			}
		}
		return -1;	// shouldn't happen
	};

	this.zones_str = function() {
		var result = "";
		if (this.zones.length > 0) {
			var zones_sorted = this.zones.slice();	// copy the zones array and then sort it
			var n = zones_sorted.indexOf(0);
			if (n >= 0)
				zones_sorted[n] = 96;
			zones_sorted.sort(function(a, b){return a-b;});
			var lastZoneNamed = zones_sorted[0];	// always name the first zone
			var lastZoneInSeq = undefined;
			result += lastZoneNamed;
			for (n = 1; n < zones_sorted.length; n++) {
				var zone = zones_sorted[n];
				if (zone - 1 == zones_sorted[n-1]) {
					// zone is in a sequence: just take note of the zone
					lastZoneInSeq = zone;
				}
				else {
					// zone is not in a sequence
					if (lastZoneInSeq !== undefined) {
						// there was a sequence so complete that sequence first
						result += (lastZoneInSeq - lastZoneNamed > 1) ? ".." + lastZoneInSeq : "," + lastZoneInSeq;
						lastZoneInSeq = undefined;
					}
					// now add the zone
					result += "," + zone;
					lastZoneNamed = zone;
				}
			}
			if (lastZoneInSeq !== undefined)
				result += (lastZoneInSeq - lastZoneNamed > 1) ? ".." + lastZoneInSeq : "," + lastZoneInSeq;
		}
		return result;
	};

	this.is_zone_relevant = function(zone)
	{
		// Return true if zone is "all zones" and the device has zones (i.e. not a media server)
		if (zone == 0xFF && this.zones.length > 0)
			return true;
		if (this.is_amm() && zone == this.amm_zone)
			return true;
		// Return true if zone is one of the device's zones.
		for (var n = 0; n < this.zones.length; n++)
			if (this.zones[n] == zone)
				return true;
		return false;
	};

	this.has_enabled_zones = function()
	{
		for (var n = 0; n < this.zones.length; n++)
			if (this.zones[n] != 0xFB)
				return true;
		return false;
	};

	this.toString = function() {
		return this.name +
			(this.has_enabled_zones() ? (this.zones.length == 1 ? " (zone " : " (zones ") + this.zones_str() + ")" : "");
	};

	this.is_guid_equal = function(guid) {
		if (is_guid_defined(guid) && is_guid_defined(this.guid)) {
			for (var n = 0; n < 16; n++)
				if (guid[n] != this.guid[n])
					return false;
			return true;
		}
		return false;
	};

	this.set_guid = function(guid) {
		if (is_guid_defined(guid)) {
			this.guid = guid;
			this.guid_generated = false;
		}
		else {
			this.guid = new Uint8Array(16);
			this.guid_generated = true;	// the GUID will need to be written to the device if the device is used in the distributed sources table
			if (typeof(window.crypto) != 'undefined' && typeof(window.crypto.getRandomValues) != 'undefined') {
				window.crypto.getRandomValues(this.guid);
			}
			else {
				for (var n = 0; n < this.guid.length; n++)
					this.guid[n] = (Math.random() * 16) | 0;
			}
		}
	};

	function populateDesignatedZoneSelector(selector, curDesignatedZone) {
		var selected = (curDesignatedZone == 0xFF) ? "selected='true'" : "";
		var options = "<option " + selected + " value=" + 0xFF + "'>Disabled<\/option>\n";
		//XXX: would be nice to only show existing zones
		for (var i = 1; i <= 95; i++) {
			selected = (curDesignatedZone === i) ? "selected='true'" : "";
			options += "<option " + selected + " value=" + i + "'>" + i + "<\/option>\n";
		}
		selected = (curDesignatedZone === 0) ? "selected='true'" : "";
		options += "<option " + selected + " value=0'>96<\/option>\n";
		selector.innerHTML = options;
	}

	function populateSourceSelector(device, selector, curSource, physical_sources_only) {
		if (device.ext_sources) {
			var selected = (curSource == 0xFF) ? "selected='true'" : "";
			var options = "<option " + selected + " value=" + 0xFF + "'>Disabled<\/option>\n";

			if (device.is_onkyo_virtual_device()) {
				for (var i = 0; i < device.ext_sources.length; ++i) {
					var onkyo_source = get_onkyo_source(device.ext_sources[i], physical_sources_only);
					if (onkyo_source && is_source_available_for_onkyo_model(onkyo_source, device.onkyo_model)) {
						selected = (curSource === onkyo_source.value) ? "selected='true'" : "";
						options += "<option " + selected + " value=" + onkyo_source.value + "'>" + onkyo_source.name + "<\/option>\n";
					}
				}
			} else if (device.is_yamaha_virtual_device()) {
				for (var i = 0; i < device.ext_sources.length; ++i) {
					var ys_source = get_yamaha_source(device.ext_sources[i], physical_sources_only);
					if (ys_source) {
						selected = (curSource === ys_source.value) ? "selected='true'" : "";
						options += "<option " + selected + " value=" + ys_source.value + "'>" + ys_source.name + "<\/option>\n";
					}
				}
			}
			
			selector.innerHTML = options;
		}
	}

	this.check_loaded = function() {
		if (!this.loaded && (this.name !== undefined || this.is_internal_amm()) && this.guid !== undefined) {
			// Finished loading. Can add it to the select fields in the distributed source table now.
			// Only add devices that support distributed sources. Also add the host device since all devices must be in the table.
			this.loaded = true;
			var self = this;
			//Delay the actual execution to help ensure the host device has had all responses to the distributed source table handled.
			setTimeout(function () {
				if (self.capabilities().distributed_sources) {
					if (self !== hostDevice) {
						//Check for ADSA state conflict
						socket.send("43FF" + to_hex_16(self.unitID) + "0185" +
							($('input#adsa_enable').prop('checked') != false ? "01" : "00") + "\r\n");
					}

					var ds_device = self;
					if (ds_device.is_internal_amm()) {
						if (ds_device.hostDeviceID !== undefined) {
							//The media streams are distributed by the internal amm, but is done so transparently from the user perspective.
							//Therefore the user interface will show the host device of the internal amm as the host of the media players.
							for (var n_device = 0; n_device < devices.length; n_device++) {
								if (devices[n_device].unitID == ds_device.hostDeviceID) {
									ds_device = devices[n_device];
									break;
								}
							}
						}
						if (ds_device == self) {
							//Internal AMM devices NEED the host device to be valid in order to set up the distributed media sources.
							console.log("internal amm device not fully resolved : " + ds_device);
							ds_device = null;
						}
					}

					if (ds_device) {
						for (var ds = 1; ds <= 32; ds++) {	// always loop 1..32 so the device select controls are all updated

							if ($('select#distributedSource' + ds + 'DeviceSel option')
									.filter(function (i, o) { return o.value == ds_device.unitID; }).length === 0) {
								$('select#distributedSource' + ds + 'DeviceSel').append("<option value=" + ds_device.unitID + ">" + ds_device + "<\/option>");
							}
							if (distributed_sources[ds] !== undefined &&
									(ds_device.is_guid_equal(distributed_sources[ds].guid) ||
									(ds_device != self && self.is_guid_equal(distributed_sources[ds].guid)))) {
								// the device has just been added to the DeviceSel dropdown control so force an update
								distributed_sources[ds].gui_updated = false;
								distributed_sources[ds].check_gui_updated();
							}

							if (self !== hostDevice) {
								//Have the device check for any conflicts with distributed sources that the host device has.
								//Use another timed function to stagger out the requests since there are a lot of them. A closure is used for handing over the ds parameter.
								(function(ds) {
									setTimeout(function() {
										var command = "43FF" + to_hex_16(self.unitID) + "0285" + to_hex(ds - 1);
										if (distributed_sources[ds] !== undefined && distributed_sources[ds].is_defined()) {
											for (var n = 0; n < 16; n++)
												command += to_hex(distributed_sources[ds].guid[n]);
											command += to_hex(distributed_sources[ds].local_source) + str2hex(encode_utf8(distributed_sources[ds].get_source_name())) + "\r\n";
										}
										else
											command += "00\r\n";
										socket.send(command);
									}, 50 * ds);
								})(ds);
							}
						}
					}
				}

				if (self.is_virtual_device()) {
					//Fill zones list
					populateDesignatedZoneSelector($('select#designated_zone_' + self.unitID).get(0), self.designated_zone);
					$('input#hide_designated_zone_' + self.unitID).prop('checked', self.hide_designated_zone);
					//Fill sources list
					populateSourceSelector(self, $('select#designated_source_' + self.unitID).get(0), self.designated_source, true);
					for (var src = 1; src <= self.num_local_sources(); src++) {
						var source = self.sourceMap[src];
						if (source !== undefined) {
							populateSourceSelector(self, $('select#amp' + self.unitID + 'source' + src + 'ExtSourceSel').get(0), source.deviceSpecificData);
						}
					}
				}
			}, 500);
		}
	};

	// Returns a zone string that can be used to control the device.
	this.get_a_command_zone = function() {
		if (this.zones.length > 0) {
			// Look for an amp zone that is in use. This will usually be this.zones[0] but not necessarily.
			for (var n = 0; n < this.zones.length; n++)
				if (this.zones[n] != 0xFB)
					return to_hex(encode_zone(this.zones[n]));
		}
		if (this.is_amm()) {
			return to_hex(this.amm_zone);
		}
		return "FB";	// no defined zones
	};

	this.get_display_name = function() {
		var s = this.amp_type_name();
		if (this.name !== undefined)
			s += ' "' + this.name + '"';
		if (this.ip_addr !== undefined)
			s += ' (' + this.ip_addr[0] + '.' + this.ip_addr[1] + '.' + this.ip_addr[2] + '.' + this.ip_addr[3] + ')';
		return s;
	};

	this.show_name = function() {
		$('span#amp' + this.unitID + 'Name').text(this.get_display_name());
	};

	this.is_source_odd = function(physSource) {
		var odd = false;
		for (var n = 1; n < physSource; n++)
			if (this.sourceMap[n] !== undefined && this.sourceMap[n].available)
				odd = !odd;
		return !odd;
	};

	// Create sources for the device
	for (var sourceID = 0; sourceID < 0x20; sourceID++) {
		var physSource = this.getPhysSource(sourceID);
		if (physSource !== undefined) {
			this.sourceMap[physSource] = new Source(sourceID, physSource, this);
		}
	}

	if (this.num_local_sources() > 0) {
		// Create controls for the device
		var html = "<div class='entry'>\n" +
			"<fieldset>\n" +
				"<legend>\n" +
					"<span>Sources on <span id='amp" + this.unitID + "Name'><\/span><\/span>\n" +
				"<\/legend>\n";
		if (this.is_virtual_device()) {
			html += "<div style='float:left'>" +
				"<label for='designated_zone_" + this.unitID + "' style='padding-right:1em'>Designated zone<\/label>" +
				"<select id='designated_zone_" + this.unitID + "' onchange='designatedZoneSelect(this, " + this.unitID + ")'><option value='-1'>(disabled)<\/option><\/select>" +
				"<input type='checkbox' id='hide_designated_zone_" + this.unitID + "' onclick='designatedZoneSelect(this, " + this.unitID + ");'\/>" +
				"<label for='hide_designated_zone_" + this.unitID + "'>Hide<\/label>" +
			"<\/div><div style='float:right'>" +
				"<label for='designated_source_" + this.unitID + "' style='padding-right:1em'>Designated source<\/label>" +
				"<select id='designated_source_" + this.unitID + "' onchange='designatedSourceSelect(this, " + this.unitID + ")'><option value='-1'>(disabled)<\/option><\/select>" +
			"<\/div><input type='button' style='float:right;clear:both;margin-top:0.3em' value='Tuner Presets' onClick='navigate_to(\"tuner_presets.html\")' title='Customise tuner presets'\/>"
		}
		html += "<table width='100%' style='table-layout:fixed'>\n<thead>\n<tr>\n";
		if (this.is_amplifier()) {
			html +=
				"<th class='column' style='text-align:left;width:5em'>Physical Source<\/th>" +
				"<th class='column' style='text-align:left;width:100%'>Name<br><span style='font-size:x-small;white-space:nowrap'>[click name to edit]<\/span><\/th>" +
				"<th class='column' style='width:5em'>Enabled<\/th>" +
				"<th class='column' style='width:6em'>Independent<\/th>" +
				"<th class='column' style='width:7.5em'>Audio synchronisation<\/th>";
		} else if (this.is_amm()) {
			html +=
				"<th class='column' style='text-align:left;width:9em'>Media Source<br><\/th>" +
				"<th class='column' style='text-align:left;width:100%'>Name<br><span style='font-size:x-small;white-space:nowrap'>[click name to edit]<\/span><\/th>" +
				"<th class='column' style='width:5em'>Enabled<\/th>";
		} else { //if (this.is_virtual_device())
			//Virtual zone host
			html +=
				"<th class='column' style='text-align:left;width:5em'>Axium Source<\/th>" +
				"<th class='column' style='text-align:left;width:100%'>Name<br><span style='font-size:x-small;white-space:nowrap'>[click name to edit]<\/span><\/th>" +
				"<th class='column' style='width:7.5em'>" + this.amp_type_name() + " Source<\/th>" +
				"<th class='column' style='width:6em'>Independent<\/th>";
		}
		if (this.num_sources_with_gain() > 0)
			html += "<th class='column' style='width:5em'>Gain<\/th>";
		html += "<\/tr><\/thead><tbody>";
		var source_types = getSourceTypes(this.type);
		var source_types_used = 0;
		for (var src = 1; src <= this.num_local_sources(); src++) {
			var aSource = this.sourceMap[src];
			if (aSource !== undefined) {
				var s_id = "amp" + this.unitID + "source" + src;
				var s_params = this.unitID + "," + src;
				var s_label;
				var source_type;
				if (!this.is_virtual_device() && source_types !== undefined)
					source_type = source_types[src - 1];
				if (this.is_amm())
					s_label = (src <= this.num_physical_sources()) ? ("Physical Source " + src) : ("Network Source " + (src - this.num_physical_sources()));
				else if (aSource.logicalSource >= 0x12 && aSource.logicalSource - 0x12 < this.num_media_sources())
					s_label = ((this.num_media_sources() > 1) ? ("Media " + (aSource.logicalSource - 0x12 + 1)) : "Media");
				else if (aSource.logicalSource == 0x10)
					s_label = "Airplay";
				else
					s_label = ("Source " + src);
				html += "<tr id='" + s_id + "Row' style='display:none;'";
				if (source_type != undefined) {
					html += " class='" + source_type_to_class(source_type) + "'";
					source_types_used |= 1 << source_type;
				}
				html += ">" +
					"<td><span>" + s_label + "<\/span><\/td>" +
					"<td class='field' style='position:relative' id='" + s_id + "NameCell'><span id='" + s_id +
						"Name' style='position:absolute;top:0;left:0;bottom:0;min-width:max(6.25em,calc(100% - 6em))' onclick='editSourceName(" + s_params + ");'>" +
						aSource.name.replace(/ /g, '\u00A0') + "<\/span><\/td>" +
					"<td id='" + s_id + "NameEditCell' style='display:none'>" +
						"<input id='" + s_id + "NameEdit' type='text' style='width:max(6.25em,calc(100% - 7em))' maxlength='32'\/>\n" +
						"<input type='button' value='OK' onclick='saveSourceName(" + s_params + ");'\/>\n" +
						"<input type='button' value='Cancel' onclick='cancelEditSourceName(" + s_params + ");'\/>\n" +
					"<\/td>";
				if (this.is_virtual_device())
					html += "<td class='field' style='text-align:center'><select id='" + s_id + "ExtSourceSel' onchange='extSourceSelect(this, " + s_params + ")'><option value='-1'>(disabled)<\/option><\/select><\/td>";
				else
					html += "<td class='field' style='text-align:center'><input type='checkbox' id='" + s_id + "Enable' onclick='setSourceEnable(" + s_params + ");'\/><\/td>";
				if (!this.is_amm())
					html += "<td class='field' style='text-align:center'><input type='checkbox' id='" + s_id + "Independent' onclick='setSourceIndependent(" + s_params + ");'\/><\/td>";
				if (this.is_amplifier()) {
					if (aSource.logicalSource < 0x10)
						html += "<td class='field' style='text-align:center'><select id='" + s_id + "Sync' onclick='setSourceSync(" + s_params + ");'>" +
							"<option value='0'>real-time<\/option><option value='1'>system-wide<\/option><\/select><\/td>";
					else
						html += "<td class='field'\/>";
				}
				if (this.num_sources_with_gain() > 0) {
					html += "<td class='field' id='" + s_id + "Gain' style='text-align:center'>";
					if (src <= this.num_sources_with_gain()) {
						html += "<img class='sourceGainDown' src='/images/s_gain_down.png' onmousedown='sourceGainChange(" + s_params + ", 0);'\/>" +
							" <span id='" + s_id + "GainValue'>0dB<\/span> " +
							"<img class='sourceGainUp' src='/images/s_gain_up.png' onmousedown='sourceGainChange(" + s_params + ", 1);'\/>";
					}
					html += "<\/td>";
				}
				html += "<\/tr>";
			}
		}
		html += "<\/tbody><\/table>";
		if (source_types_used != 0) {
			// Source type legend
			html += "<div style='margin-top:8px;'>"
			for (var source_type = 0; source_type < 32; source_type++) {
				if ((source_types_used & (1 << source_type)) != 0) {
					html += "<span style='display:inline-block;min-width:30px;' class='" + source_type_to_class(source_type) + "'>&nbsp;</span>" +
						"<span style='margin-right:20px;' class='more_info'> - " + source_type_to_class(source_type).replace("_", "/") + "</span>&nbsp;";
				}
			}
			html += "</div>"
		}
		html += "<\/fieldset><\/div>";
		$('div#sourcesByAmp').append(html);
	}
}	// Device

function getDeviceFromID(unitID) {
	if (unitID >= 0) {
		for (var n_device = 0; n_device < devices.length; n_device++) {
			var device = devices[n_device];
			if (device.unitID == unitID)
				return device;
		}
	}
	return undefined;
}

function getDeviceFromGUID(guid) {
	for (var n_device = 0; n_device < devices.length; n_device++) {
		var device = devices[n_device];
		if (device.is_guid_equal(guid))
			return device;
	}
	return undefined;
}

function DistributedSource(index, guid, local_source, name) {
	this.index = index;	// 1..32
	this.guid = guid;
	this.local_source = local_source;	// Device specific ID for the source. It is not the same as the index used to access sourceMap.
	this.gui_updated = false;
	this.added_unknown_option = false;
	this.name = name;

	// Undefined distributed sources are indicated by empty or undefined GUIDs.
	this.is_defined = function() {
		return is_guid_defined(this.guid);
	};

	this.is_duplicate = function(n_other) {
		if (n_other != this.index && this.is_defined()) {
			var ds_other = distributed_sources[n_other];
			if (ds_other.is_defined()) {
				for (var n = 0; n < 16; n++)
					if (ds_other.guid[n] != this.guid[n])
						return false;
				return ds_other.local_source == this.local_source;
			}
		}
		return false;
	};

	this.get_device = function() {
		var device = undefined;
		if (this.is_defined())
			device = getDeviceFromGUID(this.guid);

		if (device && device.is_internal_amm()) {
			//The media streams are distributed by the internal amm, but is done so transparently from the user perspective.
			//Therefore the user interface will show the host device of the internal amm as the host of the media players.
			if (device.hostDeviceID !== undefined) {
				for (var n_device = 0; n_device < devices.length; n_device++) {
					if (devices[n_device].unitID == device.hostDeviceID) {
						device = devices[n_device];
						break;
					}
				}
			} else {
				console.log("internal amm not resolved..");
				device = null; //invalid since host is needed
			}
		}
		return device;
	};

	this.get_source_name = function() {
		// The source names reported by the device referenced by the distributed source have precedence. If this is not possible
		// because the device is offline, return the name from the distributed source definition.
		var device = this.get_device();
		if (device !== undefined) {
			var source = device.sourceMap[this.getPhysSource()];
			if (source !== undefined)
				return source.name;
		}
		return this.name;
	};

	// Returns the source on the device that is compatible with Device.getPhysSource and can be used to access sourceMap.
	this.getPhysSource = function() {
		var device = undefined;
		if (this.is_defined())
			device = getDeviceFromGUID(this.guid);
		if (device !== undefined)
			return device.internal_to_physical_source(this.local_source);
		return undefined;
	};

	this.setPhysSource = function(physSource) {
		var device = this.get_device();
		if (device !== undefined) {
			if (device.capabilities().has_internal_amm) {
				//Devices with internal AMMs can have shared source distribution roles, so check whether
				//the source change also caused a change in the device actually distributing.
				var source = device.sourceMap[physSource];
				if (source.logicalSource >= 0x12 && source.logicalSource - 0x12 < device.num_media_sources()) {
					//The media streams are distributed by the internal amm so use that device instead.
					for (var n_device = 0; n_device < devices.length; n_device++) {
						if (devices[n_device].hostDeviceID == device.unitID) {
							this.local_source = devices[n_device].physical_to_internal_source(physSource);
							this.guid = devices[n_device].guid;
							if (this.guid === undefined)
								alert("Error: AMM GUID is undefined")
							break;
						}
					}
				} else {
					this.local_source = device.physical_to_internal_source(physSource);
					this.guid = device.guid;
				}
			} else {
				this.local_source = device.physical_to_internal_source(physSource);
			}
		}
	};

	this.check_gui_updated = function() {
		if (!this.gui_updated) {
			if (this.is_defined()) {
				var device = this.get_device();
				if (device !== undefined) {
					if (device.loaded) {
						$('select#distributedSource' + this.index + 'DeviceSel').val(device.unitID);
						populateSources(this.index, device, true);
						this.gui_updated = true;
					}
					if (this.added_unknown_option) {
						// The "unknown device" option was previously added so now remove it.
						$('option#ds' + this.index + '_unknown_device').remove();
						this.added_unknown_option = false;
					}
				}
				else {
					// The device is unknown. This might happen because it might not be fully loaded yet or because
					// the device is no longer available.
					if (!this.added_unknown_option) {
						$('select#distributedSource' + this.index + 'DeviceSel').append("<option id='ds" + this.index +
							"_unknown_device' value='-2'>(unknown device)<\/option>");
						$('select#distributedSource' + this.index + 'DeviceSel').val(-2);
						$('select#distributedSource' + this.index + 'SourceSel').empty();
						$('select#distributedSource' + this.index + 'SourceSel').append("<option value='-2'>(unknown source)<\/option>");
						this.added_unknown_option = true;
					}
				}
			}
			else {
				// Clear any existing selections
				$('select#distributedSource' + this.index + 'DeviceSel').val(-1);
				populateSources(this.index, undefined, false);
				this.gui_updated = true;
			}
		}
	};
}	// DistributedSource

function populateSources(ds, device, do_selection)
{
	if (device !== undefined) {
		// Populate the source select field with the sources on the selected device. The values used by the distributedSourceXSourceSel
		// controls are the physical source values (see getPhysSource).
		$('select#distributedSource' + ds + 'SourceSel').empty();
		for (var n in device.sourceMap) {
			var source = device.sourceMap[n];
			if (source !== undefined && source.available && source.enabled && source.streamable)
				$('select#distributedSource' + ds + 'SourceSel').append("<option value='" + n + "'>" + source.name + "<\/option>");
		}
		$('select#distributedSource' + ds + 'SourceSel').prop('disabled', false);
		if (do_selection) {
			var distributed_source = distributed_sources[ds];
			var source = device.sourceMap[distributed_source.getPhysSource()];
			if (source !== undefined && source.enabled)
				$('select#distributedSource' + ds + 'SourceSel').val(distributed_source.getPhysSource());
			else {
				$('select#distributedSource' + ds + 'SourceSel').append("<option value='-3'>(disabled source)<\/option>");
				$('select#distributedSource' + ds + 'SourceSel').val(-3);
			}
		}
	}
	else {
		$('select#distributedSource' + ds + 'SourceSel').empty();
		$('select#distributedSource' + ds + 'SourceSel').prop('disabled', true);
	}
}

// Updates any distributed source entries that might be showing the specified source.
function updateDistributedSourceTableSources(device, source) {
	for (var ds in distributed_sources)
		if (device.loaded && device == getDeviceFromGUID(distributed_sources[ds].guid))
			populateSources(ds, device, true);
}

function write_distributed_source(distributed_source) {
	var commands = "4FFF" + to_hex(distributed_source.index - 1);
	if (distributed_source.is_defined()) {
		for (var n = 0; n < 16; n++)
			commands += to_hex(distributed_source.guid[n]);
		commands += to_hex(distributed_source.local_source) + str2hex(encode_utf8(distributed_source.get_source_name())) + "\r\n";
	}
	else
		commands += "00\r\n";
	return commands;
}

function get_unassigned_physsource(device, ignore_ds)
{
	for (var physSource = 1; physSource <= device.num_local_sources(); physSource++) {
		var source = device.sourceMap[physSource];
		if (source !== undefined && source.available && source.enabled && source.streamable) {
			var used = false;
			for (var ds = 1; ds <= 32; ds++)
				if (ds != ignore_ds && distributed_sources[ds] !== undefined && distributed_sources[ds].get_device() == device && distributed_sources[ds].getPhysSource() == physSource)
					used = true;
			// Return physSource if it is unused or if it is the last source on the device
			if (!used || physSource == device.num_local_sources())
				return physSource;
		}
	}
	return 0;
}

// Called when a device is selected in the distributed source table. ds is 1..32
function deviceSelect(element, ds)
{
	var device_id = Number(element.value);	// -1 for no device, -2 for unknown device, otherwise device ID
	if (device_id !== -2) {
		var commands = "";
		var device = getDeviceFromID(device_id);
		if (device !== undefined) {
			// Add or overwrite the distributed source. Select the device's first distributed source by default.
			var physSource = get_unassigned_physsource(device, ds);

			var ds_device = device;
			if (ds_device.capabilities().has_internal_amm) {
				var source = ds_device.sourceMap[physSource];
				if (source.logicalSource >= 0x12 && source.logicalSource - 0x12 < ds_device.num_media_sources()) {
					//The media streams are distributed by the internal amm so use that device instead.
					ds_device = null;
					for (var n_device = 0; n_device < devices.length; n_device++) {
						if (devices[n_device].hostDeviceID == device.unitID) {
							ds_device = devices[n_device];
							break;
						}
					}
				}
			}

			if (ds_device) {
				distributed_sources[ds] = new DistributedSource(ds, ds_device.guid, ds_device.physical_to_internal_source(physSource));
				populateSources(ds, device, true);
				if (ds_device.guid_generated && is_guid_defined(ds_device.guid)) {
					// The GUID of the device has been generated so write it to the device.
					commands += "3AFF" + to_hex_16(ds_device.unitID) + "05";
					for (var n = 0; n < ds_device.guid.length; n++)
						commands += to_hex(ds_device.guid[n]);
					commands += "\r\n";
				}
			}
			// Make sure this is not a duplicate of another definition. If so, clear the other one.
			for (var n = 1; n <= 32; n++) {
				if (distributed_sources[ds].is_duplicate(n)) {
					distributed_sources[n] = new DistributedSource(n, undefined, 0);
					commands += write_distributed_source(distributed_sources[n]);
					distributed_sources[n].check_gui_updated();
				}
			}
		}
		else {
			distributed_sources[ds] = new DistributedSource(ds, undefined, 0);
			populateSources(ds, device, false);
		}
		commands += write_distributed_source(distributed_sources[ds]);
		if (commands != "")
			socket.send(commands);
	}
	else {
		// "Unknown device" selected. This can only happen if the device was originally unknown and the user has decided not to change the entry.
		$('select#distributedSource' + rs + 'SourceSel').empty();
		$('select#distributedSource' + rs + 'SourceSel').append("<option value='-2'>(unknown source)<\/option>");
	}
}

function extSourceSelect(element, unitID, src)
{
	var device = getDeviceFromID(unitID);
	var source = device ? device.sourceMap[src] : null;
	if (source) {
		var get_ext_source_func;
		var invalid_source;
		if (device.is_onkyo_virtual_device()) {
			get_ext_source_func = get_onkyo_source;
			invalid_source = onkyo_source_enum.source_unknown.value;
		} else if (device.is_yamaha_virtual_device()) {
			get_ext_source_func = get_yamaha_source;
			invalid_source = yamaha_source_enum.none.value;
		} else {
			return;
		}

		var previous_ext_source = source.deviceSpecificData;
		source.enabled = Number(element.value) != invalid_source;
		if (!source.enabled) {
			// Check if there are any sources enabled for the amplifier
			var any_sources_enabled = false;
			for (var j in device.sourceMap)
				any_sources_enabled |= device.sourceMap[j] !== undefined && device.sourceMap[j].enabled;
			if (!any_sources_enabled) {
				if (!confirm('All sources have been disabled, effectively disabling the ' + device.amp_type_name() + ' "' + device.name + '".\r\nWould you like to continue?')) {
					element.value = previous_ext_source;
					source.enabled = true;
					return;
				}
			}
			source.deviceSpecificData = invalid_source;
			source.independency_locked = false;
		} else {
			source.deviceSpecificData = Number(element.value);
			var result = { };
			if (!get_ext_source_func(source.deviceSpecificData, false, result) || result.is_internal) {
				source.independent = true;
				source.independency_locked = true;
			} else {
				source.independency_locked = false;
			}
		}
		if (source.independent) {
			//If source is using the default name (ie. S# or ext source name), then change it to the default name of the newly selected ext source.
			var os = get_ext_source_func(previous_ext_source);
			if ((os && os.name == source.name) || source.default_name() == source.name) {
				os = get_ext_source_func(source.deviceSpecificData);
				source.name = os ? os.name : source.default_name();
			}
		}
		saveSource(device, source);
		updateSourceControls(device, src);
	}
}

function designatedZoneSelect(element, unitID)
{
	var device = getDeviceFromID(unitID);
	if (device !== undefined) {
		if (element instanceof HTMLInputElement) {
			device.hide_designated_zone = element.checked;
		} else if (element instanceof HTMLSelectElement) {
			device.designated_zone = Number(element.value);
		} else return;
		socket.send("43FF" + to_hex_16(unitID) + "0504" + to_hex(device.designated_zone) + (device.hide_designated_zone ? "01" : "00") + "\r\n");
	}
}

function designatedSourceSelect(element, unitID)
{
	var device = getDeviceFromID(unitID);
	if (device !== undefined) {
		device.designated_source = Number(element.value);
		socket.send("43FF" + to_hex_16(unitID) + "0604" + to_hex(device.designated_source) + "\r\n");
	}
}

function phySourceSelect(element, ds)
{
	if (distributed_sources[ds] !== undefined) {
		var distributed_source = distributed_sources[ds];
		distributed_source.setPhysSource(Number(element.value));
		var commands = write_distributed_source(distributed_source);
		// Make sure this is not a duplicate of another definition. If so, clear the other one.
		for (var n = 1; n <= 32; n++) {
			if (distributed_source.is_duplicate(n)) {
				distributed_sources[n] = new DistributedSource(n, undefined, 0);
				commands += write_distributed_source(distributed_sources[n]);
				distributed_sources[n].check_gui_updated();
			}
		}
		socket.send(commands);
	}
}

function dist_sources_sync_all(from_this_device)
{
	//distributed_sources_conflicts
	//PROBLEM: this doesn't work for resolving name conflicts since the host device may have names that conflict with
	//the actual names shown in the sources part of the page. Worse, the host device may not have names which means
	//its distributed source definitions sent out will have blank names and so the device that hosts the source may
	//revert to its default name while other devices do not.
	if (from_this_device) {
		var zone = hostDevice.get_a_command_zone();
		for (var ds = 0; ds < 32; ds++) {
			socket.send("4F" + zone + to_hex(ds) + "\r\n");
		}

		//Also perform the adsa_enable setting to ensure the status is synced for all devices too.
		adsa_enable_click();
	} else {
		//Sync from other devices. This option is made available when there is a determined conflict between the devices.
		//The assumptions is that there is only a single device conflict (ie. all other devices should not be in conflict).
		//If there are multiple device conflcts then an arbitrary device will be chosen as the valid distributed sources state.

		for (var n_device = 0; n_device < devices.length; n_device++) {
			var device = devices[n_device];
			if (device != hostDevice && device.capabilities().distributed_sources) {
				var zone = device.get_a_command_zone();
				for (var ds = 0; ds < 32; ds++) {
					socket.send("4F" + zone + to_hex(ds) + "\r\n");
				}

				if (device.adsa_conflict) {
					//The chosen device has ADSA state conflict. Since there are only two states, that
					//means the inverse of the host device is used.
					$('input#adsa_enable').prop('checked', !$('input#adsa_enable').prop('checked'));
					adsa_enable_click();
				}
				break;
			}
		}
	}

	//After a sync all conflicts should be resolved..
	$('li#distributed_source_conflict_info').hide();
	$('div#distributed_sources_conflicts').hide();
	hideNotificationBanner();
}

function adsa_enable_click()
{
	if ($('input#adsa_enable').prop('checked') != false)
		socket.send("43FF0000030401\r\n");
	else
		socket.send("43FF0000030400\r\n");
}

function command_processing_callback(command, zone, data)
{
	if (command != 0x53 && command != 0x55) {
		var fullResponse = "";
		fullResponse = to_hex(command);
		fullResponse += to_hex(decode_zone(zone));
		for (var i in data)
			fullResponse += to_hex(data[i]);
		axium_log("RX: " + fullResponse);
	}
	try {
		if (data.length >= 1) {
			var device;
			var ds;
			switch (command) {
				case 0x29: {	// Source name
					// Non-independent source names may be sent to all zones. Independent source names are always sent
					// to specific zones. Source names are loaded for all devices.
					for (var n_device = 0; n_device < devices.length; n_device++) {
						device = devices[n_device];
						if (device.is_zone_relevant(zone)) {
							var name = "";
							var independent = false;
							var independency_locked = false;
							var override = false;
							var disabled = false;
							var system_wide_sync = false;
							var streamable = device.capabilities().distributed_sources;
							var deviceSpecificData = 0;
							if (data.length >= 4) {
								name = decode_utf8_array(data.slice(4));
								independent = (data[1] === 0 && (data[3] & 0x01) !== 0);
								independency_locked = (data[1] === 0 && (data[3] & 0x10) !== 0);
								override = (data[1] === 0 && (data[3] & 0x02) !== 0);
								disabled = (data[1] === 0 && (data[3] & 0x04) !== 0);
								streamable &= (data[1] !== 0 || (data[3] & 0x08) === 0);
								if (device.is_amplifier())
									system_wide_sync = (data[1] === 0 && (data[2] & 0x01) !== 0);
								else
									deviceSpecificData = data[2];
							}
							var physSource = device.getPhysSource(data[0]);
							if (physSource !== undefined) {
								var source = device.sourceMap[physSource];
								if (source !== undefined) {
									// Do not overwrite independent source names with non-independent ones (unless override is true).
									// The same independent vs non-independent rules apply to the enabled status.
									if (independent || !source.independent || override) {
										source.name = name != "" ? name : source.default_name();
										source.independent = independent;
										source.independency_locked = independency_locked;
										source.enabled = !disabled;
										source.system_wide_sync = system_wide_sync;
										source.streamable = streamable;
										source.deviceSpecificData = deviceSpecificData;
									}
									updateSourceControls(device, physSource);
									updateDistributedSourceTableSources(device, source);
								}
							}
						}
					}
					break;
				}
				case 0x3C: {	// Available sources
					if (data[0] == 0xA3 && data.length > 1) {
						// List of available local sources.
						for (var n_device = 0; n_device < devices.length; n_device++) {
							var device = devices[n_device];
							if (device.is_zone_relevant(zone)) {
								for (var physSource = 1; physSource <= device.num_local_sources(); physSource++) {
									var source = device.sourceMap[physSource];
									if (source !== undefined)
										source.available = (data.indexOf(source.logicalSource) >= 0);
								}
							}
						}
					}
					break;
				}
				case 0x32: {	// Source Gain
					for (var n_device = 0; n_device < devices.length; n_device++) {
						var device = devices[n_device];
						if (device.is_zone_relevant(zone) && data.length >= 2) {
							if (data[0] == 0xFF) {
								for (var physSource = 1; physSource < data.length; physSource++) {
									if (device.sourceMap[physSource] !== undefined) {
										device.sourceMap[physSource].gain = data[physSource];
										showSourceGain(device.unitID, physSource, device.sourceMap[physSource].gain);
									}
								}
							}
							else {
								var physSource = device.getPhysSource(data[0]);
								if (physSource !== undefined && device.sourceMap[physSource] !== undefined) {
									device.sourceMap[physSource].gain = data[1];
									showSourceGain(device.unitID, physSource, device.sourceMap[physSource].gain);
								}
							}
						}
					}
					break;
				}
				case 0x34: {	// Clipping notification
					for (var n_device = 0; n_device < devices.length; n_device++) {
						var device = devices[n_device];
						if (device.is_zone_relevant(zone)) {
							if ((data[0] == 0x01 || data[0] == 0x02) && data.length >= 2) {
								var src = decode_source (data[1]) + 1;
								if (src <= device.num_sources_with_gain())
									document.getElementById("amp" + device.unitID + "source" + src + "Gain").style.backgroundColor = ((data[0] == 0x01) ? "red" : "inherit");
							}
						}
					}
					break;
				}
				case 0x3A: {	// network settings
					if (data.length >= 3) {
						device = getDeviceFromID((data[0] << 8) | data[1]);
						if (device !== undefined) {
							if (data[2] == 0x01) { 	// network name
								device.name = decode_utf8_array (data.slice(3));
								device.show_name();
							}
							else if (data[2] == 0x03) {	// IP address
								device.ip_addr = data.slice(4);
								device.show_name();
							}
							else if (data[2] == 0x05 && data.length >= 3+16) // device GUID
								device.set_guid (data.slice(3, 3+16));
							device.check_loaded();
						}
					}
					break;
				}
				case 0x43 : {	//misc device settings management
					if (data.length > 4) {
						switch (data[3]) {
							case 0x04: {
								//Set/Report parameter
								switch (data[2]) {
									case 0x03: {
										//ADSA enable state
										// don't check the unit ID since the command applies system wide
										$('input#adsa_enable').prop('checked', (data[4] & 0x01) != 0);
										break;
									}
									case 0x05: {
										// virtual device designated zone
										device = getDeviceFromID((data[0] << 8) | data[1]);
										if (device !== undefined && device.is_virtual_device()) {
											device.designated_zone = data[4];
											if (data.length > 5) {
												device.hide_designated_zone = data[5] & 0x01;
											}
										}
										break;
									}
									case 0x06: {
										// virtual device designated source
										device = getDeviceFromID((data[0] << 8) | data[1]);
										if (device !== undefined && device.is_virtual_device()) {
											device.designated_source = data[4];
										}
										break;
									}
									case 0x08: {
										// virtual device available sources
										device = getDeviceFromID((data[0] << 8) | data[1]);
										if (device !== undefined && device.is_virtual_device()) {
											device.ext_sources = new Array();
											for (var i = 4; i < data.length; i++) {
												device.ext_sources[i - 4] = data[i];
											}
										}
										break;
									}
								}
								break;
							}
							case 0x05: {
								//Check settings conflict
								switch (data[2]) {
									case 0x01: {
										//ADSA
										device = getDeviceFromID((data[0] << 8) | data[1]);
										if (device !== undefined) {
											device.adsa_conflict = data[4] == 1;
											device.check_conflicts();
										}
										break;
									}
									case 0x02: {
										//Distributed source entries
										device = getDeviceFromID((data[0] << 8) | data[1]);
										if (device !== undefined && data.length > 5) {
											ds = data[4];
											if (ds++ < 32) {
												device.distributed_source_conflicts[ds] = data[5];
											}
											device.check_conflicts();
										}
										break;
									}
								}
								break;
							}
						}
					}
					break;
				}
				case 0x4F : {
					if (data.length >= 2 && zone == 0xFF) {
						// Responses should be returned for all 32 distributed source entries.
						ds = data[0];
						if (ds++ < 32) {
							if (data.length >= 18) {
								distributed_sources[ds] = new DistributedSource(ds, data.slice(1, 17), data[17], decode_utf8_array(data.slice(18)));
							}
							else
								distributed_sources[ds] = new DistributedSource(ds, undefined, 0);
							distributed_sources[ds].check_gui_updated();
						}
					}
					break;
				}
				case 0x94: {	// Device information response. Returned for all devices.
					// 94 01 0001 87 0001 01|02|03|04
					// data[0] is the device class (00 = amp, 04 = media server, 05 - virtual zone host)
					// data[1] is the firmware
					// data[2] is the type code
					// data[3]+data[4] is the 16 bit unit ID
					// data[5...n] are device specific data (for amplifiers - zones)
					if (data.length >= 5) {
						var commands = "";
						var unitID = (data[3] << 8) | data[4];
						if ((device = getDeviceFromID(unitID)) === undefined) {
							device = new Device(unitID, data[0], data[2], data.slice(5));
							if (!(device instanceof Device)) {
								//device is not supported.
								break;
							}

							devices[devices.length] = device;
							if (device.is_amm() && zone != 0xFF && zone >= 0xF0)
								device.amm_zone = zone;
							if (device.zones.length > 0 || device.amm_zone == zone)
								commands += "3C" + device.get_a_command_zone() + "A3\r\n";	// Request local sources without hiding disabled sources
							commands += "29" + device.get_a_command_zone() + "\r\n";		// Request source names
							if (device.zones.length > 0)
								commands += "32" + device.get_a_command_zone() + "\r\n";	// Request source gains
							if (unitID == hostUnitID && hostDevice === undefined) {
								hostDevice = device;
								if (hostDevice.num_sources_with_gain() < hostDevice.num_sources()) {
									$('p#analogue_source_gain_info').css('display','block');
									$('p#digital_source_gain_info').css('display','none');
								}
								else {
									$('p#analogue_source_gain_info').css('display','none');
									$('p#digital_source_gain_info').css('display','block');
								}
								if (hostDevice.capabilities().distributed_sources) {
									$('div#distributed_sources').show();
									$('li#distributed_source_info').show();
									commands += "4FFF\r\n";
									commands += "43FF" + to_hex_16(unitID) + "0384\r\n";	// request ADSA enable state
								}
							}

							if (device.is_virtual_device()) {
								commands += "43FF" + to_hex_16(unitID) + "0584\r\n"; // request designated_zone
								commands += "43FF" + to_hex_16(unitID) + "0684\r\n"; // request designated_source
								commands += "43FF" + to_hex_16(unitID) + "0884\r\n"; // request available sources
								$('li#designated_zone_source_info').show();
							}
							// Request the network name and GUID (if any).
							commands += "3AFF" + to_hex_16(unitID) + "81\r\n";	// request network name
							commands += "3AFF" + to_hex_16(unitID) + "83\r\n";	// request IP address
							commands += "3AFF" + to_hex_16(unitID) + "85\r\n";	// request device GUID
						} else if (device.is_amm() && zone != 0xFF && zone >= 0xF0) {
							device.amm_zone = zone;
						}
						socket.send(commands);
					}
					break;
				}
			}
		}
	}
	catch (err) {
		var s_err = "command_processing_callback: " + err.message;
		try {
			s_err += ", command: " + command.toString(16) + ", data: " + data;
		}
		catch (err2) {
		}
		console.log("command_processing_callback: " + s_err);
		console.log("command_processing_callback: " + err.name);
	}
}

function begin_comms() {
	try {
		socket = new WebSocket(axium_websocket_url(), "command.axiumcontrol.com");
		socket.onmessage = function(event) {
			process_axium_command (event.data, command_processing_callback);
		};
		socket.onclose = function(event) {
			socket = null;
			setTimeout (begin_comms, 3000);
		};
		hostUnitID = sessionStorage.getItem ("unit_id");
		if (!hostUnitID) window.location = "/config";
		else hostUnitID = parseInt(hostUnitID);
		socket.onopen = function(event) {
			socket.send("14FF06\r\n");
		};
	}
	catch (err) {
		console.log("begin_comms: " + err.message);
	}
}

function getYear(){
	var date = new Date();

	return date.getFullYear();
}

$(document).ready(function() {
	if (get_querystring_parameter("hide_menu") != null)
		document.getElementById("menu").style.display = "none";

	$("span#copyrightYear").text(getYear());

	if (!window.console) console = { log: function () { } };

	$('li#designated_zone_source_info').hide();
	$('div#distributed_sources').hide();
	$('li#distributed_source_info').hide();
	for (var ds = 1; ds <= 32; ds++) {
		$('table#distributed_sources').append("<tr" + ((ds % 2 == 1) ? " class='oddRow'" : "") + ">" +
			"<td>" + ((ds < 10) ? "&nbsp;" + ds : ds) + "<\/td>" +
			"<td class='field'>" +
			"<select id='distributedSource" + ds + "DeviceSel' onchange='deviceSelect(this, " + ds + ")'>" +
				"<option value='-1'>(no device)<\/option><\/select><\/td>" +
			"<td class='field'>" +
			"<select id='distributedSource" + ds + "SourceSel' disabled onchange='phySourceSelect(this, " + ds + ")'\/><\/td><\/tr>");
	}

	isIE = (navigator.appName.search("Internet Explorer") >= 0) ? true : false;

	setTimeout(begin_comms, 50);
});

function pageshow()
{
	if (socket === null)
		begin_comms();
}

function pagehide()
{

}

