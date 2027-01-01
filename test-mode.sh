#!/bin/sh
# Vercel-only test build. Edits the built copy of index.html, not the source.
set -e
sed -i 's/allow=f=>!CFG\.gates\[f\]||isPrem();/allow=f=>f=="goLive"||f=="appearance"||!CFG.gates[f]||isPrem();/' index.html
sed -i 's/await AGORA_CLIENT\.publish(tracks);/if(AGORA_SESSION.session_type==="live")await AGORA_CLIENT.setClientRole("host");await AGORA_CLIENT.publish(tracks);/' index.html
grep -q 'f=="goLive"' index.html
grep -q 'setClientRole("host")' index.html

# The /config and /me/entitlements routes were never built. Stop requesting them.
sed -i "s|loadConfig(){return apiLive()?http('GET','/config'):Promise.resolve(null)}|loadConfig(){return Promise.resolve(null)}|" index.html
sed -i "s|async syncEnt(){if(!apiLive())return null;|async syncEnt(){return null;|" index.html
grep -q 'loadConfig(){return Promise.resolve(null)}' index.html
grep -q 'async syncEnt(){return null;' index.html

# Calls: the database already notifies the other person, and rejects this duplicate insert.
sed -i "/await XDB\.rest('notifications','POST',{recipient_id:target\.id/d" index.html
# Add friend button on profiles (code in friends.js).
sed -i "s/<span class='sc' onclick='chatOpen(\${qid(name)})'>Message<\/span>/<span class='sc' onclick='addFriend(\${qid(name)})'>Add friend<\/span>&/" index.html
echo '<script src="friends.js"></script>' >> index.html
grep -q 'addFriend(\${qid(name)})' index.html
if grep -q "rest('notifications','POST',{recipient_id:target" index.html; then exit 1; fi
# Lists: clear the old entries before adding new ones, so chats and alerts are not repeated on each refresh.
sed -i -E 's/\b(PP|People|RQ|POSTS|NT|IB)\.splice\(0,\.\.\./\1.splice(0,\1.length,.../g' index.html
grep -q 'IB\.splice(0,IB\.length,\.\.\.next)' index.html
# Live messages, friend buttons and message requests.
echo '<script src="social.js"></script>' >> index.html
echo '<script src="extras.js"></script>' >> index.html
echo '<script src="fixes.js"></script>' >> index.html
# Profile photo upload and display.
echo '<script src="avatar.js"></script>' >> index.html
# Grouped alerts and labelled call buttons.
echo '<script src="comms.js"></script>' >> index.html

# Backblaze B2 media. It must load before media.js so the first feed can show B2 files.
sed -i "s|,'b2-media\.js'||" dm.js
echo '<script src="b2-media.js"></script>' >> index.html
# Post and Reel photos and videos upload to B2 (Supabase only if B2 fails or the file is over 25 MB).
sed -i "s|const key=it\.raw\.bucket_id|if(it.raw.object_path.startsWith('b2/')){el.src=await XDB.mediaUrl(it.raw);return}&|" media.js
sed -i "s|await send(path,file,progress);made\.paths\.push(path);|let bz=null;if(file.size<=26214400){try{const rr=await fetch(SB.url+'/functions/v1/media',{method:'POST',headers:{apikey:SB.anonKey,Authorization:'Bearer '+apiTok(),'x-feature':'post','Content-Type':file.type},body:file});if(rr.ok)bz=(await rr.json()).path}catch(e){}}if(!bz){await send(path,file,progress);made.paths.push(path)}|" media.js
sed -i "s|object_path:path,feature:'post'|object_path:bz?bz:path,feature:'post'|" media.js
grep -q "startsWith('b2/'))" media.js
grep -q "'x-feature':'post'" media.js
grep -q "object_path:bz?bz:path" media.js

# Post and Reel media, composer, Reels viewer and saved comments. Keep last.
sed -i 's|POSTS\.splice(0,POSTS\.length,\.\.\.mapped);|if(window.xtLoadFeed)return window.xtLoadFeed();&|' index.html
grep -q 'return window.xtLoadFeed();POSTS' index.html
echo '<script src="media.js"></script>' >> index.html
# Search, Trending tabs and the mention setting.
echo '<script src="discovery.js"></script>' >> index.html
echo '<script src="search-cards.js"></script>' >> index.html
echo '<script src="mention-setting.js"></script>' >> index.html
# Wallet screens and nav button.
echo '<script src="wallet.js"></script>' >> index.html
# Real group creation and list.
echo '<script src="groups.js"></script>' >> index.html
# Shrink big photos and videos before they are uploaded.
echo '<script src="compress.js"></script>' >> index.html
# Ads while watching movies and between movies in the library.
echo '<script src="movie-ads.js"></script>' >> index.html
# Video cover pictures, movie previews, news search and swipeable categories.
echo '<script src="polish.js"></script>' >> index.html
# Movies home screen.
echo '<script src="movie-hub.js"></script>' >> index.html
# News tabs and spacing, transfer recipient names and beneficiaries. Keep last.
echo '<script src="transfer-news.js"></script>' >> index.html
# Reels header: Discover matches the other tabs; Reels opens on For you.
echo '<script src="reels-tabs.js"></script>' >> index.html
# Group wallet alerts and two-person transfers on the group info screen.
echo '<script src="group-wallet.js"></script>' >> index.html
echo '<script src="group-signers.js"></script>' >> index.html
# Search start page and the Discover video grid in Reels (website and app).
echo '<script src="explore.js"></script>' >> index.html
# Sign in, create account, reset password and code screens (website and app).
# auth-login.js must stay after auth-ui.js.
echo '<script src="auth-ui.js"></script><script src="auth-login.js"></script>' >> index.html
# Poll and XDrop cards that match the message composer.
echo '<script src="chat-cards.js"></script>' >> index.html
# Settings > Legal pages.
echo '<script src="legal.js"></script>' >> index.html
# Phone Back button and swipe go to the previous page (website and app). Keep last.
echo '<script src="back-nav.js"></script>' >> index.html
