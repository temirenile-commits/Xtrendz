#!/bin/sh
# Friend linking and account verification, for the website and the app. Run after test-mode.sh.
set -e
echo '<script src="friend-pairing.js"></script><script src="friends-discover.js"></script><script src="account.js"></script>' >> index.html
# For you feed mix, Not interested and private account switch.
echo '<script src="fyp.js"></script>' >> index.html
# Settings > Subscription Management, Transactions, and Help and support.
echo '<script src="subscriptions.js"></script><script src="transactions.js"></script><script src="help-support.js"></script>' >> index.html
