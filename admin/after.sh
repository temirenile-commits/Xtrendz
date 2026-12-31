#!/bin/sh
# Admin scripts that load after live.js and the screens it sets up.
set -e
echo '<script src="/admin/controls.js"></script><script src="/admin/feed.js"></script>' >> admin/index.html
