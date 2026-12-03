#!/bin/bash
pushd "$(dirname "$0")/../.."
if make -j4 package/avahi/{clean,compile}; then
# if make -j1 V=sc package/avahi/{clean,compile}; then
	zenity \
		--info \
		--text="<span size=\"x-large\">avahi build completed at $(date +%Hh%M).</span>" \
		--title="Success" \
		--ok-label="OK"
else
	zenity \
		--info \
		--text="<span size=\"x-large\">avahi build failed at $(date +%Hh%M).</span>" \
		--title="Failed" \
		--ok-label="OK"
fi
popd 
