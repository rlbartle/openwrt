#!/bin/sh
cd /home/robert/Documents/openwrt/openwrt-23.05/bin/packages/arm_cortex-a7_neon-vfpv4/customfeed/
TARGET=192.168.10.82
# TARGET=ax255-amm.local
# TARGET=192.168.100.110
scp avahi-* libavahi-* root@${TARGET}:/root
if ssh root@${TARGET} "opkg install --force-reinstall avahi-*.ipk libavahi-*.ipk; /etc/init.d/avahi-daemon stop"; then
	zenity \
		--info \
		--text="<span size=\"x-large\">avahi upload successful.</span>" \
		--title="Success" \
		--ok-label="OK"
fi

#    avahi-daemon  --no-chroot --debug -f /var/etc/avahi-daemon.conf
