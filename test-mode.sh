#!/bin/sh
# Vercel-only test build. Edits the built copy of index.html, not the source.
set -e
sed -i 's/allow=f=>!CFG\.gates\[f\]||isPrem();/allow=f=>f=="goLive"||f=="appearance"||!CFG.gates[f]||isPrem();/' index.html
sed -i 's/await AGORA_CLIENT\.publish(tracks);/if(AGORA_SESSION.session_type==="live")await AGORA_CLIENT.setClientRole("host");await AGORA_CLIENT.publish(tracks);/' index.html
grep -q 'f=="goLive"' index.html
grep -q 'setClientRole("host")' index.html
