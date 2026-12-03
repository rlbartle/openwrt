#!/bin/sh

function display() {
        # $1=name $2=value $3=minimal_show_limit $4=unit $5=after {
        if [ -n "$2" ] && [ ! "$2" = "0" ] && [ "${2%.*}" -ge "$3" ]; then
                printf "%-16s" "$1:"
                printf "%s%s%-16s" "$2" "$4" "$5"
                return 1
        fi
}

function get_ip_addresses() {
        for f in /sys/class/net/*; do
                local intf=$(basename $f)
                # match only interface names starting with e (Ethernet), b (bridge), w (wireless), r (some Ralink drivers use ra<number> format)
                if echo $intf | grep -Eq '^[ebwr].*'; then
                        local tmp=$(ip -4 addr show dev $intf | awk '/inet/ {print $2}' | cut -d'/' -f1)
                        [ -n "$tmp" ] && set -- "$@" "$tmp"
                fi
        done
        echo "$@"
} # get_ip_addresses

# get uptime and load in one take
UptimeString=$(uptime | tr -d ',')
time=$(echo "${UptimeString}" | awk -F" " '{print $3" "$4}')
load="$(echo "${UptimeString}" | awk -F"average: " '{print $2}')"
case ${time} in
        1:*) # 1-2 hours
                time=$(echo "${UptimeString}" | awk -F" " '{print $3" hour"}')
                ;;
        *:*) # 2-24 hours
                time=$(echo "${UptimeString}" | awk -F" " '{print $3" hours"}')
                ;;
esac

# memory
mem_info=$(LC_ALL=C free | grep "^Mem")
memory_usage=$(echo ${mem_info} | awk '{printf("%.0f",(($2-($4+$6))/$2) * 100)}')
memory_total=$(echo ${mem_info} | awk '{printf("%d",$2/1024)}')

# query various systems and send some stuff to the background for overall faster execution.
ip_address=$(get_ip_addresses &)

#storage info
RootInfo=$(df -h /)
root_usage=$(echo ${RootInfo} | awk '/\// {print $(NF-1)}' | sed 's/%//g')
root_total=$(echo ${RootInfo} | awk '/\// {print $(NF-4)}')

display "System load" "${load%% *}" "-1" "" " ${load#* }"
printf "Up time:       %s\n" "$time"
display "Memory usage" "$memory_usage" "0" " %" " of ${memory_total}MB"
printf "IP:            %s\n" "$ip_address"
display "Usage of /" "$root_usage" "1" "%" " of $root_total"
printf "\n"

#  temperature:    /sys/devices/virtual/thermal/thermal_zone0/temp
