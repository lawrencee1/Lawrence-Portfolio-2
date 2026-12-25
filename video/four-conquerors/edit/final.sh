#!/bin/bash
# wait for the last shots, then build both final videos
cd "$(dirname "$0")"; O=../out/video; mkdir -p $O
for i in $(seq 200); do grep -q "ALL DONE" finisher.log && [ shots/s05_count.ok -nt ../out/anim/s05_count/f0062.png ] && break; pgrep -f "python3 finisher.py" >/dev/null || { echo "finisher stopped"; tail -n 3 finisher.log; break; }; sleep 6; done
tail -n 2 finisher.log; date +%H:%M
python3 text.py && python3 join.py $O/four_conquerors.mp4 ${1:-20} || exit 1
ffmpeg -v error -y -i $O/four_conquerors.mp4 -i mix_none.wav -map 0:v -map 1:a -c:v copy -c:a aac -b:a 192k -shortest -movflags +faststart $O/four_conquerors_no_narrator.mp4
ls -la $O; date +%H:%M
