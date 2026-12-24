#!/bin/bash
# usage: turn.sh <ruler> <year>   < orders.json   : submit that year's orders and wait for next year's report
# usage: turn.sh <ruler> 0        : read the first report
cd "$(dirname "$0")/table/$1" || exit 1
Y=$2; N=$((Y+1))
if [ "$Y" != 0 ]; then cat > .o.json; python3 -m json.tool .o.json >/dev/null || { echo "NOT VALID JSON, nothing sent. Fix and resend."; exit 1; }; mv .o.json orders_$Y.json; fi
for k in $(seq 1 850); do
 [ -f over.txt ] && { cat over.txt; exit 0; }
 [ -f brief_$N.txt ] && { cat brief_$N.txt; exit 0; }
 # an exile may be called back later
 ls brief_*.txt 2>/dev/null | sed 's/[^0-9]//g' | sort -n | tail -1 | { read m; [ -n "$m" ] && [ "$m" -gt "$N" ] && { cat brief_$m.txt; } ; } | grep . && exit 0
 sleep .6; done; echo "still waiting, run again with: turn.sh $1 wait"
