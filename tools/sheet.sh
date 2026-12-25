#!/bin/bash
# tools/sheet.sh out.png a.png b.png ... : contact sheet, 2 columns
out=$1; shift; n=$#; in=(); for f in "$@"; do in+=(-i "$f"); done
rows=$(( (n+1)/2 )); fc=""; for ((i=0;i<n;i++)); do fc+="[$i]scale=960:-2[v$i];"; done; for ((i=0;i<n;i++)); do fc+="[v$i]"; done
lay=""; for ((i=0;i<n;i++)); do x=$(( i%2 )); y=$(( i/2 )); xs=0; [ $x = 1 ] && xs=w0; ys=0; for ((k=0;k<y;k++)); do ys="$ys+h0"; done; ys=${ys#0+}; lay+="${xs}_${ys}|"; done
if [ $n = 1 ]; then cp "$1" "$out"; else ffmpeg -v error -y "${in[@]}" -filter_complex "${fc}xstack=inputs=$n:layout=${lay%|}:fill=black" -frames:v 1 "$out"; fi
