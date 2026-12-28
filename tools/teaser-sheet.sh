# contact sheet of the stills in teaser-output/check: sh tools/teaser-sheet.sh out.png
n=0; a=""; for f in tools/teaser-output/check/*.png; do n=$((n+1)); cp "$f" tools/teaser-output/s_$(printf %03d $n).png; done
ffmpeg -v error -y -framerate 1 -i tools/teaser-output/s_%03d.png -vf "scale=330:-1,tile=6x$(((n+5)/6)):padding=6" -frames:v 1 -update 1 "$1"; rm tools/teaser-output/s_*.png
