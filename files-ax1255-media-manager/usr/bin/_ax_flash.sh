#!/bin/sh
#SD card script that will flash the eMMC with the system.
set +e

while getopts "ls:" Option; do
	case $Option in
	l) # redirect output to the system log
		#Redirect all output to a logging pipe
		LOGPIPE=/tmp/axium_update_logpipe
		mkfifo $LOGPIPE 2>/dev/null
		logger -t axium-flash -p local1.info <$LOGPIPE &
		exec &> $LOGPIPE
		rm $LOGPIPE
	;;
	s) # the serial number to flash
		serial=${OPTARG}
	;;
	*)
		echo "failed to parse script input parameters: (error code $E_OPTERROR)"
		exit $E_OPTERROR
	;;
	esac
	OPRIND=${OPTIND}
done

update_progress () {
	#update the progress
	#Arguments:
	#-	$1: progress
	new_progress=$1
	[ $new_progress -lt 100 ] || new_progress=100
	/home/axium/projects/AXPAService $new_progress
}

[ -z "$serial" ] && {
	echo "Error - serial not set"
	exit 1
}

ROOT_DEVICE=$(lsblk -oMOUNTPOINT,PKNAME -rn | awk '$1 ~ /^\/$/ { print $2 }')
[ "mmcblk0" = ${ROOT_DEVICE} ] && {
	MANUFACTURE_DATE=${2:-$(date +"%d%m%y")}
	#Generate a partially random 32 bit unique id {first 16 bits is the serial number}
	unique_id=$(($(($(od -N 2 -t uL -An /dev/urandom | tr -d " ") << 16)) | $serial ^ 0xFFFF))

	#Generate a random 128 bit project IV
	project_iv=$(od -N 16 -t x2 -An /dev/urandom | tr -d " ")
} || {
	echo "Already using the NAND flash"
	exit 0
}

echo "Flashing system image.."
progress=0
while [ $progress -lt 75 ]; do
	sleep 1
	progress=$(($progress + 3))
	update_progress $progress
done &
PROGRESS_TASK=$!

#Hopefully it is always true that /dev/mmcblk0 is the SDCard reader, and /dev/mmcblk1 is the eMMC
gzip -dck /home/axium/projects/openwrt-sunxi-cortexa7-*-ext4-sdcard.img.gz | dd of=/dev/mmcblk1 conv=fsync,notrunc bs=1M

kill $PROGRESS_TASK 2>/dev/null

update_progress 80

[ $serial -eq 0 ] && {
	# No serial number given - skip system settings setup..
	sleep 1
} || {
	echo "Mounting system image.."
	partx -u /dev/mmcblk1
	sleep 1
	mount -t ext4 /dev/mmcblk1p2 /mnt

	update_progress 90

	echo "Saving system settings.."
	#Write serial, unique id, manufacture date, and project IV to system settings file
	echo -e "$serial\n$unique_id\n$MANUFACTURE_DATE\n$project_iv\n" > /mnt/home/axium/projects/.system_settings
	chown axium:axium /mnt/home/axium/projects/.system_settings

	update_progress 95

	sync
}

update_progress 100

echo "Flashing procedure completed."
(sleep 5; halt) &
exit 0
