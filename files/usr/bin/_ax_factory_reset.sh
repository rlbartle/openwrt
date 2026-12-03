#!/bin/sh
#Factory Reset script for the OpenWRT based AMM
#
set +e
cd /home/axium/projects

#Load serial number
read -r serial < .system_settings

#Delete any user settings
rm -f .airplay_settings .bluetooth_settings .deezer_settings .pandora_settings .samba_settings .spotify_settings .tidal_connect_settings .usbstorage_settings .favourites .object_mappings .objects .project_settings
#Regenerate the default media services
echo -n -e \\x05\\x0a\\x01\\x09\\x07\\x06\\x0e > .media_services

which uhttpd >/dev/null && {
	HTTPSERVER=uhttpd
} || {
	HTTPSERVER=lighttpd
}

#Set the default hostname - TODO host amp prefix. Just as with factory setup/flash procedure, need to know host amp details
#Set the default network configuration
new_hostname="amm$serial"
uci batch<<EOI
	set system.@system[0].hostname="${new_hostname}"
	delete system.@system[0].zonename
	commit system
	set network.public_vlan.disabled=0
	set network.public_vlan_slave.disabled=1
	set network.public_vlan_ap.disabled=1
	set network.wlan.disabled=1
	set network.wlan_ap.disabled=1
	set network.public_vlan4.proto='dhcp'
	delete network.public_vlan4.ipaddr
	delete network.public_vlan4.netmask
	delete network.public_vlan4.gateway
	delete network.public_vlan4.dns
	set network.wlan.proto='dhcp'
	delete network.wlan.ipaddr
	delete network.wlan.netmask
	delete network.wlan.gateway
	delete network.wlan.dns
	commit network
	set wireless.default_radio0.ssid2=''
	delete wireless.default_radio0.key
	set wireless.radio0.disabled=1
	set wireless.access_point_radio0.disabled=1
	set wireless.default_radio0.disabled=1
	commit wireless
	set avahi.@avahi[0].reflector_enabled='no'
	commit avahi
	delete $HTTPSERVER.main.error_page
	set $HTTPSERVER.main.home='/www'
	commit $HTTPSERVER
	set dhcp.@dnsmasq[0].disabled=1
	commit dhcp
EOI

#Done
reboot

