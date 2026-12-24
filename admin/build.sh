#!/bin/sh
# Serve the uploaded admin design at /admin, connected to live data.
set -e
cp admin/index.html admin/classic.html
python3 -m zipfile -e "xtrend-admin (3).zip" /tmp/xa || unzip -o "xtrend-admin (3).zip" -d /tmp/xa
cp /tmp/xa/admin/index.html /tmp/xa/admin/workspaces.js /tmp/xa/admin/details.js admin/
sed -i 's|src="workspaces.js"|src="/admin/workspaces.js"|;s|src="details.js"|src="/admin/details.js"|' admin/index.html
grep -q 'src="/admin/details.js"' admin/index.html
echo '<script src="/admin/live.js"></script>' >> admin/index.html
rm "xtrend-admin (3).zip"
