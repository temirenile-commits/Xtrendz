#!/bin/sh
# Friend linking and account verification, for the website and the app. Run after test-mode.sh.
set -e
echo '<script src="friend-pairing.js"></script><script src="friends-discover.js"></script><script src="account.js"></script>' >> index.html
# For you feed mix, Not interested and private account switch.
echo '<script src="fyp.js"></script>' >> index.html
# Settings > Subscription Management, Transactions, Help and support, and Report or appeal.
echo '<script src="subscriptions.js"></script><script src="transactions.js"></script><script src="help-support.js"></script><script src="report-appeal.js"></script>' >> index.html
# News source links: outlined and opening outside the app.
echo '<script src="news-links.js"></script>' >> index.html
# AI Guardian account notices and appeals.
echo '<script src="guardian.js"></script>' >> index.html
