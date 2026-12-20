#!/usr/bin/env python3
"""Read-only Supabase cleanup inventory; never mutates Auth, Storage, or database rows."""
import json
import os
import urllib.error
import urllib.parse
import urllib.request

BASE = os.environ.get("SUPABASE_URL", "").rstrip("/")
KEY = os.environ.get("SUPABASE_KEY", "")
TABLES = (
    "profiles", "profile_settings", "user_roles", "follows", "friend_requests",
    "blocks", "posts", "post_likes", "comments", "comment_likes", "notifications",
    "conversations", "conversation_members", "messages", "message_attachments",
    "message_receipts", "message_requests", "rtc_sessions", "rtc_session_members",
    "user_media", "post_media", "post_reposts", "saved_posts", "post_reports", "stories",
)

def inspect_table(table):
    if not BASE or not KEY:
        return {"table": table, "status": "blocked", "reason": "Supabase environment is not configured"}
    query = urllib.parse.urlencode({"select": "*", "limit": "100", "offset": "0"})
    request = urllib.request.Request(
        f"{BASE}/rest/v1/{table}?{query}",
        headers={"apikey": KEY, "Authorization": f"Bearer {KEY}"},
    )
    try:
        with urllib.request.urlopen(request, timeout=20) as response:
            rows = json.load(response)
        return {"table": table, "status": "read-only", "rows_observed": len(rows), "records": rows}
    except urllib.error.HTTPError as exc:
        return {"table": table, "status": "error", "http_status": exc.code,
                "detail": exc.read().decode("utf-8", "replace")[:500]}
    except Exception as exc:
        return {"table": table, "status": "error", "detail": str(exc)}

print(json.dumps({"mode": "READ_ONLY_NO_DELETE", "tables": [inspect_table(t) for t in TABLES]}, indent=2))
