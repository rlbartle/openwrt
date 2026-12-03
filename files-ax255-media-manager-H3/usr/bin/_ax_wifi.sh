#!/bin/sh
set +e

which uhttpd >/dev/null && {
	HTTPSERVER=uhttpd
} || {
	HTTPSERVER=lighttpd
}

while getopts "sdac:" Option; do
	case $Option in
	s) # activate wifi in station mode
		STATION_MODE=1
		if [ ! -z ${AP_MODE-}${DEACTIVATE-} ]; then
			echo "invalid directive combination: $Option"
			exit 2
		fi
	;;
	d) # deactivate wifi
		DEACTIVATE=1
		if [ ! -z ${STATION_MODE-}${AP_MODE-} ]; then
			echo "invalid directive combination: $Option"
			exit 2
		fi
	;;
	a) # activate wifi in access point mode
		AP_MODE=1
		if [ ! -z ${STATION_MODE-}${DEACTIVATE-} ]; then
			echo "invalid directive combination: $Option"
			exit 2
		fi
	;;
	c) # change the country code
		COUNTRY_CODE=1
		if [ "$OPTARG" != "99" ]; then
			/usr/sbin/iw reg set ${OPTARG}
			/sbin/uci batch << EOI
				set wireless.radio0.country=${OPTARG}
				commit wireless
EOI
		else
			/sbin/uci batch << EOI
				delete wireless.radio0.country
				commit wireless
EOI
		fi
	;;
	*)
		echo "failed to parse script input parameters: (error code $E_OPTERROR)"
		exit $E_OPTERROR
	;;
	esac
	OPRIND=${OPTIND}
done

if [ ! -z ${STATION_MODE-} ]; then
	logger -t axium-wifi -p local1.notice "Activate Wi-Fi in station mode"
	/sbin/uci batch << EOI
		set network.public_vlan.disabled=1
		set network.public_vlan_slave.disabled=0
		set network.public_vlan_ap.disabled=1
		set network.wlan_ap.disabled=1
		set network.wlan.disabled=0
		set wireless.radio0.disabled=0
		set wireless.access_point_radio0.disabled=1
		set wireless.default_radio0.disabled=0
		delete $HTTPSERVER.main.error_page
		set $HTTPSERVER.main.home='/www'
		set dhcp.@dnsmasq[0].disabled=1
		set avahi.@avahi[0].reflector_enabled='yes'
		commit network
		commit wireless
		commit $HTTPSERVER
		commit dhcp
		commit avahi
EOI
	/bin/ubus call network.interface.public_vlan4 down 2>/dev/null
	/bin/ubus call network.interface.public_vlan_ap down 2>/dev/null
	/bin/ubus call network.interface.wlan_ap down 2>/dev/null
	/sbin/reload_config
	# The network reload has probably activated already, but for clarity and certainty do explicitly anyway.
	/bin/ubus call network.interface.wlan up 2>/dev/null
	/bin/ubus call network.interface.public_vlan_slave up 2>/dev/null
	logger -t axium-wifi -p local1.notice "Activated Wi-Fi station mode"
	exit 0
elif [ ! -z ${AP_MODE-} ]; then
	logger -t axium-wifi -p local1.notice "Activate Wi-Fi in AP mode"
	/sbin/uci batch << EOI
		set network.public_vlan.disabled=1
		set network.public_vlan_slave.disabled=1
		set network.public_vlan_ap.disabled=0
		set network.wlan_ap.disabled=0
		set network.wlan.disabled=1
		set wireless.radio0.disabled=0
		set wireless.access_point_radio0.disabled=0
		set wireless.default_radio0.disabled=1
		set $HTTPSERVER.main.error_page='/portal.php'
		set $HTTPSERVER.main.home='/www-ap'
		delete dhcp.@dnsmasq[0].disabled
		set avahi.@avahi[0].reflector_enabled='no'
		commit network
		commit wireless
		commit $HTTPSERVER
		commit dhcp
		commit avahi
EOI
	/bin/ubus call network.interface.public_vlan4 down 2>/dev/null
	/bin/ubus call network.interface.public_vlan_slave down 2>/dev/null
	/bin/ubus call network.interface.wlan down 2>/dev/null
	/sbin/reload_config
	# The network reload has probably activated already, but for clarity and certainty do explicitly anyway.
	/bin/ubus call network.interface.wlan_ap up 2>/dev/null
	/bin/ubus call network.interface.public_vlan_ap up 2>/dev/null
	logger -t axium-wifi -p local1.notice "Activated Wi-Fi AP mode"
	exit 0
elif [ ! -z ${DEACTIVATE-} ]; then
	logger -t axium-wifi -p local1.notice "Deactivate Wi-Fi"
	/sbin/uci batch << EOI
		set network.public_vlan.disabled=0
		set network.public_vlan_slave.disabled=1
		set network.public_vlan_ap.disabled=1
		set network.wlan_ap.disabled=1
		set network.wlan.disabled=1
		set wireless.radio0.disabled=1
		set wireless.access_point_radio0.disabled=1
		set wireless.default_radio0.disabled=1
		delete $HTTPSERVER.main.error_page
		set $HTTPSERVER.main.home='/www'
		set dhcp.@dnsmasq[0].disabled=1
		set avahi.@avahi[0].reflector_enabled='no'
		commit network
		commit wireless
		commit $HTTPSERVER
		commit dhcp
		commit avahi
EOI
	/bin/ubus call network.interface.public_vlan_slave down 2>/dev/null
	/bin/ubus call network.interface.wlan down 2>/dev/null
	/bin/ubus call network.interface.wlan_ap down 2>/dev/null
	/sbin/reload_config
	# The network reload has probably activated already, but for clarity and certainty do explicitly anyway.
	/bin/ubus call network.interface.public_vlan4 up 2>/dev/null
	logger -t axium-wifi -p local1.notice "Deactivated Wi-Fi"
	exit 0
elif [ ! -z ${COUNTRY_CODE-} ]; then
	/sbin/reload_config
	exit 0
fi
exit 1
