#!/bin/sh
# Admin scripts that load after live.js and the screens it sets up.
set -e
echo '<script src="/admin/controls.js"></script><script src="/admin/feed.js"></script><script src="/admin/more.js"></script><script src="/admin/newsroom-fix.js"></script>' >> admin/index.html
# The design adds a demo-only "Access requests" tab under Staff; there is nothing behind it.
sed -i "s/if(key=='staff'&&!D\.staff\[3\]/if(false\&\&!D.staff[3]/" admin/workspaces.js
grep -q "if(false&&!D.staff" admin/workspaces.js
