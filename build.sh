#!/bin/sh
# Vercel build steps. They live here because vercel.json limits buildCommand to 256 characters.
set -e
sh test-mode.sh
sh friends-build.sh
sh admin/build.sh
sed -i 's#s.ok=!!(s.role||s.ends)#s.ok=!!s.ends#' seller.js
grep -q 's.ok=!!s.ends;' seller.js
sh admin/after.sh
echo '<script src="newyear.js"></script><script src="accessibility.js"></script><script src="storage.js"></script>' >> index.html
