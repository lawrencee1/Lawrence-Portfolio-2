#!/bin/sh
# Parse every script as a real ES module. (Plain "node --check file.js" lets broken module files through.)
cd "$(dirname "$0")/.." || exit 2; bad=0
for f in $(find src -name '*.js'); do node --input-type=module --check < "$f" 2>/tmp/keliling-check.txt || { echo "BROKEN $f"; head -6 /tmp/keliling-check.txt | cut -c1-200; bad=1; }; done
[ $bad = 0 ] && echo "all scripts parse"; exit $bad
