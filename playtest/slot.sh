#!/bin/bash
# usage: bash slot.sh browser|cpu <timeoutSeconds> <command...>   Waits for a free slot, then runs the command.
kind=$1; limit=$2; shift 2
case $kind in browser) max=1;; cpu) max=2;; *) echo "browser|cpu"; exit 2;; esac
base="${SLOT_DIR:-$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)/slots}"; mkdir -p "$base"
waited=0
while :; do
  for n in $(seq 1 $max); do
    d="$base/$kind-$n"
    if mkdir "$d" 2>/dev/null; then
      echo $(( $(date +%s) + limit + 60 )) > "$d/expires"
      trap 'rm -f "$d/expires"; rmdir "$d" 2>/dev/null' EXIT
      timeout -k 5 "$limit" "$@"; exit $?
    fi
    # A holder that died before writing its expiry only keeps the slot for 60 s.
    exp=$(cat "$d/expires" 2>/dev/null); [ -z "$exp" ] && exp=$(( $(stat -c %Y "$d" 2>/dev/null || date +%s) + 60 ))
    [ "$(date +%s)" -gt "$exp" ] && { rm -f "$d/expires"; rmdir "$d" 2>/dev/null; }
  done
  sleep 3; waited=$((waited+3)); [ $waited -gt 900 ] && { echo "no $kind slot after 15 min"; exit 75; }
done
