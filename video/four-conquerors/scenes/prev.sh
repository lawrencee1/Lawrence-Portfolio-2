#!/bin/bash
# preview: prev.sh setX s01 [step] [names]
f=$1; s=$2; st=${3:-14}; nm=${4:-all}
cd WORKDIR/blend
TH=2 timeout 280 ../venv/bin/python -W ignore $f.py $s $nm prev $st 2>&1 | grep -E "^>>|Error|error|File \"/tmp|MISSING|^    " | grep -v "render  " | tail -12
