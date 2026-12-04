#!/bin/bash
# ab.sh ARM DIR PORT TRACK SEED
mkdir -p /tmp/ab; node ~/f1test/run.js $2 $3 $4 $5 10 > /tmp/ab/$1-$4-$5.json 2>/tmp/ab/$1-$4-$5.err
