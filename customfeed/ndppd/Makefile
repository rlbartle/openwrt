#
# Copyright (C) 2007-2011 OpenWrt.org
#
# This is free software, licensed under the GNU General Public License v2.
# See /LICENSE for more information.
#

include $(TOPDIR)/rules.mk

PKG_NAME:=ndppd
PKG_VERSION:=1.0
PKG_RELEASE:=2

PKG_SOURCE:=$(PKG_NAME).tar.gz
PKG_SOURCE_URL:=https://github.com/rlbartle/ndppd/releases/download/v$(PKG_VERSION)
PKG_HASH:=e89b1465d05fc4dc0d690c32a0d3cde86230a148c37f532f42b53403b08125c0
PKG_LICENSE:=GPL-3.0+
PKG_LICENSE_FILES:=LICENSE

include $(INCLUDE_DIR)/package.mk

define Package/ndppd
  SECTION:=net
  CATEGORY:=Network
  SUBMENU:=Routing and Redirection
  TITLE:=NDP Proxy Daemon
  DEPENDS:=@IPV6 $(CXX_DEPENDS)
endef

define Package/ndppd/description
 ndppd, or NDP Proxy Daemon, is a daemon that proxies neighbor discovery messages.
 It listens for neighbor solicitations on a specified interface and responds with
 neighbor advertisements - as described in RFC 4861 (section 7.2).

 The ndp_proxy provided by Linux doesn't support listing proxies, and only hosts
 are supported.  No subnets.  ndppd solves this by listening for Neighbor
 Solicitation messages on an interface, then query the internal interfaces for
 that target IP before finally sending a Neighbor Advertisement message.
endef

define Package/ndppd/conffiles
/etc/ndppd.conf
endef

# Setting the NDEBUG option will prevent any debug or trace messages from being compiled in.
NDPPD_EXTRA_CFLAGS:=-Wno-missing-braces -Wno-missing-field-initializers -Wno-address-of-packed-member -DNDEBUG
define Build/Compile
	$(MAKE) -C $(PKG_BUILD_DIR) \
		CC="$(TARGET_CC)" \
		CFLAGS="$(TARGET_CFLAGS) -flto $(NDPPD_EXTRA_CFLAGS)" \
		LDFLAGS="$(TARGET_LDFLAGS) -s -w"
endef

define Package/ndppd/install
	$(INSTALL_DIR) $(1)/usr/sbin
	$(INSTALL_BIN) $(PKG_BUILD_DIR)/ndppd $(1)/usr/sbin/
	$(INSTALL_DIR) $(1)/etc/init.d
	$(INSTALL_BIN) ./files/ndppd.init $(1)/etc/init.d/ndppd
	$(INSTALL_CONF) $(PKG_BUILD_DIR)/ndppd.conf-dist $(1)/etc/ndppd.conf
endef

$(eval $(call BuildPackage,ndppd))
