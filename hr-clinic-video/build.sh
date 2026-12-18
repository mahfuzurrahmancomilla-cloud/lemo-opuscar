#!/usr/bin/env bash
# Mix the voiceover, render the 3D video to its timing, and mux the final MP4.
set -euo pipefail
cd "$(dirname "$0")"
python3 voice.py mix
node render.mjs
ffmpeg -loglevel error -y -i build/video.mp4 -i audio/voice.wav -map 0:v -map 1:a -c:v copy -c:a aac -b:a 192k -shortest -movflags +faststart hr-clinic-bd-ep02.mp4
ffprobe -v error -show_entries format=duration,size -of compact hr-clinic-bd-ep02.mp4
