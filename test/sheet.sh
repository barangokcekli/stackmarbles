#!/bin/sh
# Puts the frames from check.mjs on two sheets, to look at them together.
cd "$(dirname "$0")/../shots" || exit 1
ffmpeg -v error -y -i queue-open.png -i queue-down.png -i cache-open.png -i cache-down.png -i balancer-open.png -i balancer-down.png -i kafka-open.png -i kafka-down.png -filter_complex "[0][1]hstack[a];[2][3]hstack[b];[4][5]hstack[c];[6][7]hstack[d];[a][b][c][d]vstack=4,scale=1920:-1" all.png
ffmpeg -v error -y -i queue-phone.png -i cache-phone.png -i balancer-phone.png -i kafka-phone.png -filter_complex hstack=4 phones.png
