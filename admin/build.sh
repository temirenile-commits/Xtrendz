#!/bin/sh
# Serve the uploaded admin design at /admin, connected to live data.
set -e
cp admin/index.html admin/classic.html
# The older dashboard must not remember the sign-in either.
sed -i "s/let tok=sessionStorage\.xtadm||''/let tok=''/" admin/classic.html
grep -q "let tok=''" admin/classic.html
# Never store the sign-in: every visit to /admin asks for the password again.
sed -i "s/^let tok=sessionStorage\.xtadm||'',/delete sessionStorage.xtadm;let tok='',/" admin/live.js
sed -i 's/sessionStorage\.xtadm=tok;await start();/await start();/' admin/live.js
# A page brought back by the browser's Back button must ask again too.
sed -i "s/^tok?start()\.catch.*:render();\$/addEventListener('pageshow',e=>{if(e.persisted\&\&tok)out()});render();/" admin/live.js
grep -q "let tok=''," admin/live.js
grep -q "addEventListener('pageshow'" admin/live.js
if grep -q "sessionStorage.xtadm=tok" admin/live.js; then exit 1; fi
python3 -m zipfile -e "xtrend-admin (3).zip" /tmp/xa || unzip -o "xtrend-admin (3).zip" -d /tmp/xa
cp /tmp/xa/admin/index.html /tmp/xa/admin/workspaces.js /tmp/xa/admin/details.js admin/
sed -i 's|src="workspaces.js"|src="/admin/workspaces.js"|;s|src="details.js"|src="/admin/details.js"|' admin/index.html
grep -q 'src="/admin/details.js"' admin/index.html
# Labelled, self-refreshing Overview charts (admin/charts.js), shown above the list.
sed -i "s/^\( *\)extra='<div class=\"two\">'.*\$/\1extra=xtCharts(series,rpc);/" admin/live.js
sed -i 's/+layout(recs\.map(x=>x\.r))+extra+/+extra+layout(recs.map(x=>x.r))+/' admin/live.js
grep -q 'extra=xtCharts(series,rpc);' admin/live.js
grep -q '+extra+layout(' admin/live.js
echo '<script src="/admin/charts.js"></script>' >> admin/index.html
echo '<script src="/admin/live.js"></script>' >> admin/index.html
# Marketplace screens and price controls (admin/market.js). It uses the signed-in connection from live.js.
sed -i "s/^const rpc=.*/&window.xtApi=api;window.xtMe=()=>level;/" admin/live.js
grep -q 'window.xtApi=api' admin/live.js
echo '<script src="/admin/market.js"></script>' >> admin/index.html
echo '<script src="/admin/wallet-reports.js"></script>' >> admin/index.html
# Legal section: edit, publish and delete the legal documents.
echo '<script src="/admin/legal.js"></script>' >> admin/index.html
# AI News Approval Room: review stories written by free AI models before they reach News.
echo '<script src="/admin/newsroom.js"></script>' >> admin/index.html
rm "xtrend-admin (3).zip"
# Share posts and reels as picture cards.
echo '<script src="share-card.js"></script>' >> index.html
# Hashtag suggestions and the 6-tag limit on videos.
echo '<script src="hashtags.js"></script>' >> index.html
# The app's Admin button opens /admin (runs after test-mode.sh, so this script loads last).
echo '<script src="admin-link.js"></script>' >> index.html
