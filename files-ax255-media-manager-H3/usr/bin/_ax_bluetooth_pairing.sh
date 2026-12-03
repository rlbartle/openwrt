#!/bin/sh
#Script for managing bluetooth pairing and discovery
#
while [ -n "$1" ]
do
	case "$1" in
	-l)
		LOCAL_MAC_ADDR="$2"
		[ -n "$DELETE_DEVICE" -a ! -n "$PAIR_MAC_ADDR" ] && PAIR_MAC_ADDR="/"
		shift
	;;
	-m)
		PAIR_MAC_ADDR="$2"
		shift
	;;
	-a)
		ADD_DEVICE_INFO="$2"
		shift
	;;
	-d)
		DELETE_DEVICE="true"
	;;
	-p)
		PERMISSIONS_CHANGED="true"
		#chgrp -hR bluetooth /var/lib/bluetooth/
		#chmod -R g+rwx /var/lib/bluetooth/
		#setfacl -m "default:group::rwX" /var/lib/bluetooth
		#
		#Sometimes system may strip out our desired group permissions
		#for the paired devices. Therefore recursively put them as we expect
		chmod -R g+rwX /var/lib/bluetooth/
	;;
	*) echo "unknown option: $1" ;;
	esac
	shift
done

if [ -n "$LOCAL_MAC_ADDR" ] && [ -n "$PAIR_MAC_ADDR" ]; then
	if [ -n "$ADD_DEVICE_INFO" ]; then
		echo "Adding pairing for $PAIR_MAC_ADDR"
		mkdir "/var/lib/bluetooth/$LOCAL_MAC_ADDR/$PAIR_MAC_ADDR"
		chmod 0770 "$ADD_DEVICE_INFO" "/var/lib/bluetooth/$LOCAL_MAC_ADDR/$PAIR_MAC_ADDR"
		chown root:bluetooth "$ADD_DEVICE_INFO" "/var/lib/bluetooth/$LOCAL_MAC_ADDR/$PAIR_MAC_ADDR"
		mv "$ADD_DEVICE_INFO" "/var/lib/bluetooth/$LOCAL_MAC_ADDR/$PAIR_MAC_ADDR/info"
	elif [ -n "$DELETE_DEVICE" ]; then
		echo "Deleting pairing for $PAIR_MAC_ADDR"
		rm -rf "/var/lib/bluetooth/$LOCAL_MAC_ADDR/$PAIR_MAC_ADDR" "/var/lib/bluetooth/$LOCAL_MAC_ADDR/cache/$PAIR_MAC_ADDR"
	else
		echo "Missing operation"
        	exit 1
	fi
elif [ -z "$PERMISSIONS_CHANGED" ]; then
	echo "Local/Pair MAC address(es) not specified"
	exit 1
fi
