#!/bin/sh
set +e

while [ -n "$1" ]; do
	case "$1" in
	-s) # set the timezone
		NEW_TIMEZONE="$2"
		shift
	;;
	-g) # get the timezone
		OLD_TIMEZONE=$(/sbin/uci -q get system.@system[0].zonename)
	;;
	-n) # do not send SIGHUP to AXPI
		NO_SIGNAL="true"
	;;
	*)
		echo "unknown option: $1"
		exit 1
	;;
	esac
	shift
done

if [ ! -z ${NEW_TIMEZONE-} ]; then
	if [ "$NEW_TIMEZONE" == "UTC" ]; then
		/sbin/uci batch << EOI
		delete system.@system[0].zonename
		commit system
EOI
	else
		/sbin/uci batch << EOI
		set system.@system[0].zonename=$NEW_TIMEZONE
		commit system
EOI
	fi
	/sbin/reload_config

	#Refresh the timezone info in the main process.
	[ -z $NO_SIGNAL ] && {
		sleep 5
		pkill -HUP AXPI
	}
fi

echo "$OLD_TIMEZONE"
exit 0
