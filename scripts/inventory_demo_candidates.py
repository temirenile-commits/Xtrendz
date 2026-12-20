#!/usr/bin/env python3
"""Read-only Supabase inventory; never mutates Auth, Storage, or database rows."""
import json
import os
import urllib.error
import urllib.parse
import urllib.request

BASE = os.environ.get("SUPABASE_URL", "").rstrip("/")
KEY = os.environ.get("SUPABASE_KEY", "")
PAGE_SIZE = 100
TABLES = (
    "profiles", "profile_settings", "user_roles", "follows", "friend_requests",
    "blocks", "posts", "post_likes", "comments", "comment_likes", "notifications",
    "conversations", "conversation_members", "messages", "message_attachments",
    "message_receipts", "message_requests", "rtc_sessions", "rtc_session_members",
    "user_media", "post_media", "post_reposts", "saved_posts", "post_reports", "stories",
)


def request_json(path, params=None, headers=None, method="GET", payload=None):
    query = urllib.parse.urlencode(params or {})
    url = f"{BASE}{path}{'?' + query if query else ''}"
    request = urllib.request.Request(
        url,
        data=(json.dumps(payload).encode() if payload is not None else None),
        method=method,
        headers={"apikey": KEY, "Authorization": f"Bearer {KEY}", **(headers or {})},
    )
    with urllib.request.urlopen(request, timeout=30) as response:
        return json.load(response), response.headers


def inspect_table(table):
    if not BASE or not KEY:
        return {"table": table, "status": "blocked", "reason": "Supabase environment is not configured"}
    records = []
    offset = 0
    try:
        while True:
            rows, _ = request_json(
                f"/rest/v1/{table}",
                {"select": "*", "limit": str(PAGE_SIZE), "offset": str(offset)},
            )
            if not isinstance(rows, list):
                raise ValueError("expected a JSON array")
            records.extend(rows)
            if len(rows) < PAGE_SIZE:
                break
            offset += PAGE_SIZE
        return {
            "table": table, "status": "read-only", "rows_observed": len(records),
            "pagination": {"page_size": PAGE_SIZE, "pages": (len(records) + PAGE_SIZE - 1) // PAGE_SIZE},
            "records": records,
            "provenance": "read-only PostgREST select; candidate classification requires human review",
            "confidence": "observed, not disposable",
        }
    except urllib.error.HTTPError as exc:
        return {"table": table, "status": "error", "http_status": exc.code,
                "detail": exc.read().decode("utf-8", "replace")[:500]}
    except Exception as exc:
        return {"table": table, "status": "error", "detail": str(exc)}


def inspect_storage():
    if not BASE or not KEY:
        return {"resource": "storage.objects", "status": "blocked", "reason": "Supabase environment is not configured"}
    try:
        buckets, _ = request_json("/storage/v1/bucket")
        if not isinstance(buckets, list):
            raise ValueError("expected a bucket array")
        result = []
        for bucket in buckets:
            bucket_id = bucket.get("id")
            if not bucket_id:
                continue
            objects = []
            offset = 0
            while True:
                rows, _ = request_json(
                    f"/storage/v1/object/list/{urllib.parse.quote(bucket_id, safe='')}",
                    headers={"Content-Type": "application/json"},
                    method="POST",
                    payload={"prefix": "", "limit": PAGE_SIZE, "offset": offset, "sortBy": {"column": "name", "order": "asc"}},
                )
                if not isinstance(rows, list):
                    raise ValueError(f"expected an object array for bucket {bucket_id}")
                objects.extend(rows)
                if len(rows) < PAGE_SIZE:
                    break
                offset += PAGE_SIZE
            result.append({
                "bucket": bucket,
                "objects_observed": len(objects),
                "pagination": {"page_size": PAGE_SIZE, "pages": (len(objects) + PAGE_SIZE - 1) // PAGE_SIZE},
                "objects": objects,
                "provenance": "read-only Storage bucket/object listing; no downloads, deletes, or URL publication",
                "confidence": "observed, not disposable",
            })
        return {"resource": "storage.objects", "status": "read-only", "buckets": result}
    except urllib.error.HTTPError as exc:
        return {"resource": "storage.objects", "status": "error", "http_status": exc.code,
                "detail": exc.read().decode("utf-8", "replace")[:500]}
    except Exception as exc:
        return {"resource": "storage.objects", "status": "error", "detail": str(exc)}


print(json.dumps({
    "mode": "READ_ONLY_NO_DELETE",
    "tables": [inspect_table(table) for table in TABLES],
    "storage": inspect_storage(),
    "auth": {
        "status": "not enumerated",
        "reason": "Auth admin APIs require a service-role credential; no privileged credential is accepted by this utility",
        "preservation": "no Auth mutation is performed",
    },
}, indent=2))
