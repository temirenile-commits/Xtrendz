#!/bin/sh
# Run from the repo root after build-www.sh. Uploads the web bundle and its manifest.
set -e
BUILD=$(cat mobile/build-number)
NATIVE=$(cat mobile/native-version)
(cd mobile/www && zip -qr ../bundle.zip .)
SHA=$(sha256sum mobile/bundle.zip | cut -d' ' -f1)
upload(){
  curl --fail-with-body -sS -X POST "$SUPABASE_URL/storage/v1/object/ota/$CHANNEL/$2" \
    -H "Authorization: Bearer $SUPABASE_SERVICE_ROLE_KEY" -H "apikey: $SUPABASE_SERVICE_ROLE_KEY" \
    -H 'x-upsert: true' -H "Content-Type: $3" -H 'cache-control: max-age=0' --data-binary @"$1"
}
upload mobile/bundle.zip "bundle-$BUILD.zip" application/zip
printf '{"build":%s,"native":"%s","sha256":"%s","url":"%s"}' "$BUILD" "$NATIVE" "$SHA" \
  "$SUPABASE_URL/storage/v1/object/public/ota/$CHANNEL/bundle-$BUILD.zip" > mobile/manifest.json
upload mobile/manifest.json manifest.json application/json
echo "Published build $BUILD to $CHANNEL"
