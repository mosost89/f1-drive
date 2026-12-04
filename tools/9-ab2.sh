#!/bin/bash
# ab2.sh ARM DIR PORT TRACK SEED  (bot player, rivals)
RIV=HAM,ANT,NOR,RUS,LEC,PIA BOT=1 node ~/f1test/run.js $2 $3 $4 $5 10 > /tmp/ab2/$1-$4-$5.json 2>/tmp/ab2/$1-$4-$5.err
