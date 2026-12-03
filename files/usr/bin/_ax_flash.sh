#!/bin/sh
#SD card script that will program the SPI-NAND with the system.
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

! grep "^ubi0:rootfs" /proc/mounts >/dev/null && {
	MANUFACTURE_DATE=${2:-$(date +"%d%m%y")}
	#Generate a partially random 32 bit unique id {first 16 bits is the serial number}
	unique_id=$(($(($(od -N 2 -t uL -An /dev/urandom | tr -d " ") << 16)) | $serial ^ 0xFFFF))

	#Generate a random 128 bit project IV
	project_iv=$(od -N 16 -t x2 -An /dev/urandom | tr -d " ")
} || {
	echo "Already using the NAND flash"
	exit 0
}

echo "Flashing boot image.."
#mtd erase /dev/mtd0; gzip -dck /home/axium/projects/openwrt-sunxi-cortexa7-*-ubifs-boot.img.gz | mtd write - /dev/mtd0
gzip -dck /home/axium/projects/openwrt-sunxi-cortexa7-*-ubifs-boot.img.gz | mtd -e /dev/mtd0 write - /dev/mtd0

update_progress 15

echo "Flashing system image.."
progress=15
while [ $progress -lt 75 ]; do
	sleep 1
	progress=$(($progress + 3))
	update_progress $progress
done &
PROGRESS_TASK=$!

#Normally ubiformat doesn't require erasure of the NAND, but if the current NAND data is not an existing ubi image then it could fail.
mtd erase /dev/mtd1
gzip -dck /home/axium/projects/openwrt-sunxi-cortexa7-*-ubifs-sys.img.gz | ubiformat /dev/mtd1 -q -f - -O 2048 -s 2048 -S $(gzip -dck /home/axium/projects/openwrt-sunxi-cortexa7-*-ubifs-sys.img.gz|wc -c)

kill $PROGRESS_TASK 2>/dev/null

update_progress 80

echo "Mounting system image.."
ubiattach /dev/ubi_ctrl -m 1
[ $? -eq 0 ] || exit 1
sleep 1
mount -t ubifs ubi0:rootfs /mnt
[ $? -eq 0 ] || {
	ubidetach /dev/ubi_ctrl -d 0
	exit 1
}

update_progress 90

echo "Saving system settings.."
#Write serial, unique id, manufacture date, and project IV to system settings file
echo -e "$serial\n$unique_id\n$MANUFACTURE_DATE\n$project_iv\n" > /mnt/home/axium/projects/.system_settings
chown axium:axium /mnt/home/axium/projects/.system_settings

update_progress 95

sync
#umount /mnt
#ubidetach /dev/ubi_ctrl -d 0

update_progress 100

echo "Flashing procedure completed."
(sleep 5; halt) &
exit 0
