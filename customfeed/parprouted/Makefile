#
# Copyright (C) 2006-2012 OpenWrt.org
#
# This is free software, licensed under the GNU General Public License v2.
# See /LICENSE for more information.
#

include $(TOPDIR)/rules.mk

PKG_NAME:=parprouted
PKG_VERSION:=1.1
PKG_RELEASE:=1

PKG_SOURCE:=$(PKG_NAME).tar.gz
PKG_SOURCE_URL:=https://github.com/rlbartle/parprouted/releases/download/v$(PKG_VERSION)
PKG_HASH:=adf3eb96998cddf6e102df64e305871eef6207a806214aea3f1ca5d73116b3bb

include $(INCLUDE_DIR)/package.mk

define Package/parprouted
  SECTION:=net
  CATEGORY:=Network
  SUBMENU:=Routing and Redirection
  DEPENDS:=+libpthread
  TITLE:=Proxy ARP daemon
endef

define Package/parprouted/description
	parprouted is a daemon for transparent IP (Layer 3) proxy ARP bridging.
	This is useful for creation of transparent firewalls and bridging networks
	with different MAC protocols. Also, unlike standard bridging, proxy ARP
	bridging allows to bridge Ethernet networks behind wireless nodes without
	using WDS or layer 2 bridging.

endef

# Setting the NDEBUG option will prevent any debug or trace messages from being compiled in.
PARPROUTED_EXTRA_CFLAGS:=-Wno-missing-braces -Wno-missing-field-initializers -Wno-address-of-packed-member -DNDEBUG
define Build/Compile
	$(MAKE) -C $(PKG_BUILD_DIR) \
		CC="$(TARGET_CC)" \
		CFLAGS="$(TARGET_CFLAGS) -flto $(PARPROUTED_EXTRA_CFLAGS)" \
		LDFLAGS="$(TARGET_LDFLAGS) -s -w"
endef

define Package/parprouted/install
	$(INSTALL_DIR) $(1)/usr/sbin
	$(INSTALL_BIN) $(PKG_BUILD_DIR)/parprouted $(1)/usr/sbin/
	$(INSTALL_DIR) $(1)/etc/init.d
	$(INSTALL_BIN) ./files/parprouted.init $(1)/etc/init.d/parprouted
endef

$(eval $(call BuildPackage,parprouted))
