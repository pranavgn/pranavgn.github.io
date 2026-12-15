#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/.."
src=${1:-assets-src/loop.mp4}
out=${2:-public/video}
[[ -f "$src" ]] || { echo "Missing loop source: $src" >&2; exit 1; }
tmp=$(mktemp -d)
trap 'rm -rf "$tmp"' EXIT
duration=$(ffprobe -v error -show_entries format=duration -of csv=p=0 "$src")
# Leave room for the container and VBV burst. Never publish a truncated clip.
rate=$(awk -v seconds="$duration" 'BEGIN { if (seconds<=0) exit 1; print int(10500/seconds) }')
input=(-hide_banner -loglevel error -i "$src" -map 0:v:0 -an -vf 'scale=-2:720,setsar=1,format=yuv420p')
ffmpeg "${input[@]}" -c:v libx264 -crf 28 -maxrate "${rate}k" -bufsize 600k -movflags +faststart "$tmp/loop-720.mp4"
if (( $(wc -c < "$tmp/loop-720.mp4") >= 1500000 )); then
  echo 'MP4 exceeds 1.5 MB. Shorten the source clip.' >&2
  exit 1
fi
ffmpeg "${input[@]}" -c:v libvpx-vp9 -crf 33 -b:v "${rate}k" -row-mt 1 "$tmp/loop-720.webm"
ffmpeg "${input[@]}" -frames:v 1 -c:v libwebp -quality 76 "$tmp/loop-poster.webp"
mkdir -p "$out"
mv "$tmp"/loop-* "$out/"
