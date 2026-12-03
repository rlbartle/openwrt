#!/bin/sh
#
set +e

cd /home/axium/projects
chown axium:axium .media_services .favourites .pandora_settings .deezer_settings .samba_settings .airplay_settings .bluetooth_settings .usbstorage_settings .spotify_settings .tidal_connect_settings 2>/dev/null
chmod 666 .media_services .favourites .pandora_settings .deezer_settings .samba_settings .airplay_settings .bluetooth_settings .usbstorage_settings .spotify_settings .tidal_connect_settings 2>/dev/null

/usr/bin/pkill -HUP AXPI
