#!/bin/bash
# put new narration into the video. usage: ./swap.sh folder_with_n01.wav_to_n17.wav out.mp4 [scene]
# with a scene (s05) only that scene is made, as a quick sample
set -e; cd "$(dirname "$0")"; F=$(realpath "$1"); O=$(realpath -m "$2"); export NARR=local
python3 fit.py "$F"; python3 text.py; python3 mix.py
if [ -n "$3" ]; then python3 join.py --part "$3" "$O"; else python3 join.py "$O"; fi
unset NARR; python3 text.py >/dev/null
