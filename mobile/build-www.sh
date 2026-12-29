#!/bin/sh
# Run from the repo root. Builds the web app like Vercel does and copies it to mobile/www.
set -e
BUILD=$(git log -1 --format=%ct)
sh test-mode.sh
sh friends-build.sh
rsync -a --prune-empty-dirs \
  --exclude='.git*' --exclude=node_modules --exclude=mobile --exclude=supabase --exclude=scripts --exclude=docs \
  --exclude=Xtrend.html --exclude=vercel.json --exclude=manus-routes.json \
  --include='*/' --include='*.html' --include='*.js' --include='*.css' --include='*.json' --include='*.webmanifest' \
  --include='*.png' --include='*.jpg' --include='*.jpeg' --include='*.svg' --include='*.webp' --include='*.gif' \
  --include='*.ico' --include='*.mp3' --include='*.woff2' --exclude='*' ./ mobile/www/
cp mobile/ota.js mobile/www/ota.js
echo "<script>window.XT_BUILD=$BUILD;window.XT_CHANNEL='$CHANNEL';window.XT_OTA='$SUPABASE_URL/storage/v1/object/public/ota'</script><script src=\"ota.js\"></script>" >> mobile/www/index.html
echo "$BUILD" > mobile/build-number
