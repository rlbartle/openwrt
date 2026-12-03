# SPDX-License-Identifier: GPL-2.0-only
#
# Copyright (C) 2013-2016 OpenWrt.org
# Copyright (C) 2016 Yousong Zhou

include $(TOPDIR)/rules.mk
include $(INCLUDE_DIR)/image.mk

FAT32_BLOCK_SIZE=1024
FAT32_BLOCKS=$(shell echo $$(($(CONFIG_SUNXI_SD_BOOT_PARTSIZE)*1024*1024/$(FAT32_BLOCK_SIZE))))

DEVICE_VARS := SUNXI_DTS SUNXI_DTS_DIR

define Build/sunxi-sdcard
	rm -f $@.boot
	mkfs.fat $@.boot -C $(FAT32_BLOCKS)

#
#	dir: /home/robert/Documents/openwrt/openwrt-25.12/build_dir/target-arm_cortex-a7+neon-vfpv4_glibc_eabi/linux-sunxi_cortexa7/tmp/openwrt-sunxi-cortexa7-friendlyarm_nanopi-neo-air-ext4-sdcard.img.gz.boot
#	linux image: /home/robert/Documents/openwrt/openwrt-25.12/build_dir/target-arm_cortex-a7+neon-vfpv4_glibc_eabi/linux-sunxi_cortexa7/friendlyarm_nanopi-neo-air-kernel.bin
# 	$(shell echo "dir: $@.boot linux image: $(IMAGE_KERNEL)" >> ~/debug.out)

	mcopy -i $@.boot $(STAGING_DIR_IMAGE)/$(DEVICE_NAME)-boot.scr ::boot.scr
	mcopy -i $@.boot $(IMAGE_KERNEL) ::uImage
	./gen_sunxi_sdcard_img.sh $@ \
		$@.boot \
		$(IMAGE_ROOTFS) \
		$(CONFIG_SUNXI_SD_BOOT_PARTSIZE) \
		$(CONFIG_TARGET_ROOTFS_PARTSIZE) \
		$(STAGING_DIR_IMAGE)/$(DEVICE_NAME)-u-boot-with-spl.bin
	rm -f $@.boot
endef

define Build/sunxi-spinandboot
	./gen_sunxi_spinand_onlyboot_img.sh $@ \
		$(STAGING_DIR_IMAGE)/$(DEVICE_NAME)-u-boot-with-spl.bin \
		$(CONFIG_SUNXI_SPINAND_PAGESIZE) \
		$(CONFIG_SUNXI_SPINAND_BLOCKSIZE) \
		$(CONFIG_SUN8I_V3S_SPINAND_DUPLICATE_BOOT_SPL) \
		$(CONFIG_SUN8I_V3S_SPINAND_DUPLICATE_BOOT_UBOOT)
endef

define Build/sunxi-kernelubifs
	./gen_sunxi_kernel_ubifs.sh $@ \
		$(DTS_DIR)/$(SUNXI_DTS).dtb \
		$(CONFIG_SUNXI_SPINAND_PAGESIZE) \
		$(CONFIG_SUNXI_SPINAND_BLOCKSIZE)
endef

# why \x00\x00\x00\x00 for zImage-initramfs
define Device/Default
  PROFILES := Default
  KERNEL_NAME := zImage
  KERNEL := kernel-bin | uImage none
  IMAGES := sdcard.img.gz
  IMAGE/sdcard.img.gz := sunxi-sdcard | append-metadata | gzip
  SUNXI_DTS_DIR := allwinner/
  SUNXI_DTS = $$(SUNXI_DTS_DIR)$$(SOC)-$(lastword $(subst _, ,$(1)))
endef

define Device/FitImageLzma
  KERNEL = kernel-bin | lzma | fit lzma $$(DTS_DIR)/$$(SUNXI_DTS).dtb
endef

define Device/FitImageGzip
  KERNEL = kernel-bin | gzip | fit gzip $$(DTS_DIR)/$$(SUNXI_DTS).dtb
endef

define Device/FitImageNone
  KERNEL = kernel-bin | fit none $$(DTS_DIR)/$$(SUNXI_DTS).dtb
endef

include $(SUBTARGET).mk

$(eval $(call BuildImage))
