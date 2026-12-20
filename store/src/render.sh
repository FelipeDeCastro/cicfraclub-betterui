#!/usr/bin/env bash
# Renders the icon and store images from store/src with headless Chrome. Run from the repo root:
#   bash store/src/render.sh
set -euo pipefail
CHROME="${CHROME:-/Applications/Google Chrome.app/Contents/MacOS/Google Chrome}"
root="$(pwd)"
tmp="$(mktemp -d)"
shot() { # <html file> <width> <height> <out png>
  "$CHROME" --headless=new --disable-gpu --hide-scrollbars --force-device-scale-factor=1 \
    --default-background-color=00000000 --window-size="$2,$3" --screenshot="$4" "file://$1" >/dev/null 2>&1
}
for size in 16 32 48 128; do
  svg="icon.svg"; [ "$size" -le 32 ] && svg="icon-small.svg"
  printf '<html><body style="margin:0"><img src="%s/store/src/%s" width="%s" height="%s" style="display:block"></body></html>' "$root" "$svg" "$size" "$size" > "$tmp/icon-$size.html"
  shot "$tmp/icon-$size.html" "$size" "$size" "$root/extension/icons/icon-$size.png"
done
shot "$root/store/src/promo-small.html" 440 280 "$root/store/promo-small-440x280.png"
for f in "$root"/store/src/screenshot-*.html; do
  [ -e "$f" ] || continue
  name="$(basename "$f" .html)"
  shot "$f" 1280 800 "$root/store/$name.png"
done
node "$root/store/src/webp.mjs" "$root/store/src/whats-new-spotify.html" 1200 672 "$root/extension/whats-new/spotify.webp"
rm -rf "$tmp"
echo "Rendered icons into extension/icons and images into store/."
