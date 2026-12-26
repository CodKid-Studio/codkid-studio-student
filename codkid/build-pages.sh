#!/usr/bin/env bash
# Builds the student app for static hosting (Cloudflare Pages) into build-pages/. See docs/deploy.md.
#
#   CODKID_API_URL=https://api.example.com bash codkid/build-pages.sh
#
# Run "npm ci" first. Only the student app is copied, not the other upstream example pages.
set -euo pipefail

: "${CODKID_API_URL:?Set CODKID_API_URL to the https URL of the Student API}"
case "$CODKID_API_URL" in
  https://*) ;;
  *) echo "CODKID_API_URL must start with https:// (an https page can not call http)." >&2; exit 1 ;;
esac

cd "$(dirname "$0")/.."
OUT=build-pages
GUI=packages/scratch-gui

export NODE_ENV=production CI=true
for package in scratch-svg-renderer scratch-render scratch-vm; do
  npm run build -w "@scratch/$package"
done
(cd "$GUI" && npx rimraf build && BUILD_TYPE=dev npx webpack)

npx rimraf "$OUT"
mkdir "$OUT"
cp -R "$GUI/build/index.html" "$GUI/build/gui.js" "$GUI/build/static" "$GUI/build/chunks" "$OUT/"
cp "$GUI"/build/extension-worker.js "$GUI"/build/*.hex "$OUT/"
find "$OUT" -name '*.map' -delete
cp LICENSE "$OUT/LICENSE.txt"
cp codkid/pages-headers "$OUT/_headers"

# Cloudflare Pages refuses files above 25 MiB.
too_big="$(find "$OUT" -type f -size +25600k)"
if [ -n "$too_big" ]; then
  echo "Too big for Cloudflare Pages (25 MiB): $too_big" >&2
  exit 1
fi
grep -qF "$CODKID_API_URL" "$OUT/gui.js" || { echo "The API URL is not in the build." >&2; exit 1; }
echo "Ready: $OUT ($(find "$OUT" -type f | wc -l) files, $(du -sh "$OUT" | cut -f1))"
