#!/bin/sh
# Friend linking scripts, for the website and the app. Run after test-mode.sh.
set -e
echo '<script src="friend-pairing.js"></script><script src="friends-discover.js"></script>' >> index.html
