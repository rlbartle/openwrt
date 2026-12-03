#!/usr/bin/env bash
#
# Copyright (C) 2013 OpenWrt.org
#               2019 Benedikt-Alexander Mokroß (iCOGNIZE GmbH)
#
# This is free software, licensed under the GNU General Public License v2.
# See /LICENSE for more information.
#

set -ex
[ $# -eq 4 ] || {
    echo "SYNTAX: $0 <kernel> <dtb image> <page size> <block size>"
    echo "Given: $@"
    exit 1
}

KERNEL="$1"
# DTB="$2"
PAGESIZE="$3"
BLOCKSIZE="$4"

LEBSIZE=$((BLOCKSIZE - ((PAGESIZE / 1024) * 2)))
KERNSIZE=$(stat -c %s "$KERNEL")
# DTBSIZE=$(stat -c %s "$DTB")
DTBSIZE=0
#Reserve space for an extra kernel to assist in safe upgrade operations (copy then rename)
TOTALSIZE=$((KERNSIZE * 2 + DTBSIZE))
#Extra ~3MiB of space (25 LEB) for head room
LEBS=$(((TOTALSIZE / (LEBSIZE * 1024)) + 25))
JOURNAL_SIZE=$(((LEBS - 25) / 10 * LEBSIZE))

WORKDIR=$(mktemp -d)

cp "$KERNEL" "$WORKDIR/uImage"
## preserve the input files
# cp "$KERNEL" ~/uImage

# MKUBIFS=mkfs.ubifs
MKUBIFS=$STAGING_DIR_HOST/bin/mkfs.ubifs

# printf "%s -o %s -F -m %u -e %uKiB -c %u -j %uKiB -x none -U -v -r <WORKDIR>\n" "$MKUBIFS" "$KERNEL.new" $PAGESIZE $LEBSIZE $LEBS $JOURNAL_SIZE >> ~/debug.out

$MKUBIFS -o "$KERNEL.new" -F -m $PAGESIZE -e ${LEBSIZE}KiB -c $LEBS -j ${JOURNAL_SIZE}KiB -x none -U -v -r $WORKDIR

rm "$KERNEL"
mv "$KERNEL.new" "$KERNEL"
rm -rf $WORKDIR
