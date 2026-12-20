#!/usr/bin/env python3
"""Staging-only Prompt 1.3 content visibility regression suite.

Required environment variables identify disposable staging fixtures:
  XTREND_SUPABASE_URL, XTREND_SUPABASE_ANON_KEY
  XTREND_CONTENT_OWNER_TOKEN, XTREND_CONTENT_OWNER_ID
  XTREND_CONTENT_VIEWER_TOKEN, XTREND_CONTENT_VIEWER_ID
  XTREND_CONTENT_UNAUTHORIZED_TOKEN, XTREND_CONTENT_UNAUTHORIZED_ID
  XTREND_CONTENT_FOLLOWER_TOKEN, XTREND_CONTENT_FOLLOWER_ID
  XTREND_CONTENT_FRIEND_TOKEN, XTREND_CONTENT_FRIEND_ID
  XTREND_CONTENT_NONFRIEND_TOKEN, XTREND_CONTENT_NONFRIEND_ID
  XTREND_CONTENT_PUBLIC_POST_ID, XTREND_CONTENT_PRIVATE_POST_ID
  XTREND_CONTENT_FOLLOWERS_POST_ID, XTREND_CONTENT_FRIENDS_POST_ID
  XTREND_CONTENT_PRIVATE_COMMENT_ID, XTREND_CONTENT_PRIVATE_REPLY_ID
  XTREND_CONTENT_PRIVATE_MEDIA_PATH

All fixtures must be disposable staging data. This suite never writes production.
"""
from __future__ import annotations

import json
import os
import sys
import urllib.error
import urllib.request
import uuid

URL = os.environ.get("XTREND_SUPABASE_URL", "").rstrip("/")
KEY = os.environ.get("XTREND_SUPABASE_ANON_KEY", "")
IDS = {k: os.environ.get(f"XTREND_CONTENT_{k.upper()}_ID", "") for k in (
    "owner", "viewer", "unauthorized", "follower", "friend", "nonfriend")}
TOKENS = {k: os.environ.get(f"XTREND_CONTENT_{k.upper()}_TOKEN", "") for k in IDS}
POSTS = {k: os.environ.get(f"XTREND_CONTENT_{k.upper()}_POST_ID", "") for k in (
    "public", "private", "followers", "friends")}
PRIVATE_COMMENT_ID = os.environ.get("XTREND_CONTENT_PRIVATE_COMMENT_ID", "")
PRIVATE_REPLY_ID = os.environ.get("XTREND_CONTENT_PRIVATE_REPLY_ID", "")
PRIVATE_MEDIA_PATH = os.environ.get("XTREND_CONTENT_PRIVATE_MEDIA_PATH", "")
passed = failed = 0


def request(role: str, method: str, path: str, body=None, token=None):
    data = None if body is None else json.dumps(body).encode()
    req = urllib.request.Request(URL + path, data=data, method=method)
    req.add_header("apikey", KEY)
    bearer = TOKENS.get(role, "") if token is None else token
    if bearer:
        req.add_header("Authorization", "Bearer " + bearer)
    req.add_header("Content-Type", "application/json")
    req.add_header("Prefer", "return=representation")
    try:
        with urllib.request.urlopen(req, timeout=20) as response:
            raw = response.read().decode()
            try: payload = json.loads(raw) if raw else None
            except json.JSONDecodeError: payload = raw
            return response.status, payload
    except urllib.error.HTTPError as exc:
        raw = exc.read().decode()
        try: payload = json.loads(raw) if raw else None
        except json.JSONDecodeError: payload = raw
        return exc.code, payload
    except (urllib.error.URLError, TimeoutError) as exc:
        return 0, str(exc)


def check(name, ok, detail=""):
    global passed, failed
    if ok:
        passed += 1
        print(f"PASS {name}")
    else:
        failed += 1
        print(f"FAIL {name}: {detail}")


def snapshot(role, path):
    status, payload = request(role, "GET", path)
    return status, json.dumps(payload, sort_keys=True, separators=(",", ":"))


def unchanged(name, before, after):
    check(name, before == after, f"before={before}, after={after}")


def allowed(status):
    return status in {200, 201, 204}


def denied(status):
    return status in {401, 403, 404, 406, 409, 422}


def main():
    required = [URL, KEY, PRIVATE_COMMENT_ID, PRIVATE_REPLY_ID, PRIVATE_MEDIA_PATH,
                *IDS.values(), *TOKENS.values(), *POSTS.values()]
    if not all(required):
        print("Missing required disposable staging content variables; suite not executed.", file=sys.stderr)
        return 2
    try:
        for value in [*IDS.values(), *POSTS.values(), PRIVATE_COMMENT_ID, PRIVATE_REPLY_ID]:
            uuid.UUID(value)
    except ValueError:
        print("Content fixture identity and post/comment values must be UUIDs; suite not executed.", file=sys.stderr)
        return 2
    if len(set(IDS.values())) != len(IDS):
        print("Content test identities must be distinct; suite not executed.", file=sys.stderr)
        return 2

    for role, expected_id in IDS.items():
        status, payload = request(role, "GET", "/auth/v1/user")
        actual = payload.get("id") if isinstance(payload, dict) else None
        check(f"{role} token identity matches fixture", status == 200 and actual == expected_id,
              f"HTTP {status}, id={actual!r}")
    if failed:
        print("Identity validation failed; content tests not executed.", file=sys.stderr)
        return 1

    post_select = "id,author_id,body,audience,status,created_at"
    for role in ("viewer", "unauthorized", "follower", "friend", "nonfriend"):
        status, _ = request(role, "GET", f"/rest/v1/posts?id=eq.{POSTS['public']}&select={post_select}")
        check(f"{role} can read public post", allowed(status), f"HTTP {status}")
    status, _ = request("owner", "GET", f"/rest/v1/posts?id=eq.{POSTS['private']}&select={post_select}")
    check("owner can read private post", allowed(status), f"HTTP {status}")
    for role in ("viewer", "unauthorized", "follower", "friend", "nonfriend"):
        status, payload = request(role, "GET", f"/rest/v1/posts?id=eq.{POSTS['private']}&select={post_select}")
        check(f"{role} cannot read private post", denied(status) or payload == [], f"HTTP {status}, rows={payload!r}")

    status, _ = request("follower", "GET", f"/rest/v1/posts?id=eq.{POSTS['followers']}&select={post_select}")
    check("follower can read followers-only post", allowed(status), f"HTTP {status}")
    status, payload = request("nonfriend", "GET", f"/rest/v1/posts?id=eq.{POSTS['followers']}&select={post_select}")
    check("non-follower cannot read followers-only post", denied(status) or payload == [], f"HTTP {status}, rows={payload!r}")
    status, _ = request("friend", "GET", f"/rest/v1/posts?id=eq.{POSTS['friends']}&select={post_select}")
    check("friend can read friends-only post", allowed(status), f"HTTP {status}")
    status, payload = request("nonfriend", "GET", f"/rest/v1/posts?id=eq.{POSTS['friends']}&select={post_select}")
    check("non-friend cannot read friends-only post", denied(status) or payload == [], f"HTTP {status}, rows={payload!r}")

    for role in ("unauthorized", "nonfriend"):
        status, payload = request(role, "GET", f"/rest/v1/feed_posts?id=eq.{POSTS['private']}&select=id,body,audience,media")
        check(f"{role} cannot retrieve private post through feed view", denied(status) or payload == [], f"HTTP {status}, rows={payload!r}")

    comments_path = f"/rest/v1/comments?id=eq.{PRIVATE_COMMENT_ID}&select=id,post_id,author_id,parent_comment_id,body,status"
    reply_path = f"/rest/v1/comments?id=eq.{PRIVATE_REPLY_ID}&select=id,post_id,author_id,parent_comment_id,body,status"
    for role in ("unauthorized", "nonfriend"):
        for label, path in (("private comment", comments_path), ("private reply", reply_path)):
            status, payload = request(role, "GET", path)
            check(f"{role} cannot retrieve {label}", denied(status) or payload == [], f"HTTP {status}, rows={payload!r}")
    status, _ = request("owner", "GET", comments_path)
    check("owner can retrieve private comment", allowed(status), f"HTTP {status}")

    before_comments = snapshot("owner", comments_path)
    status, _ = request("unauthorized", "POST", "/rest/v1/comments", {
        "post_id": POSTS["private"], "author_id": IDS["owner"], "body": "impersonated", "status": "published"})
    check("unauthorized user cannot impersonate comment author", denied(status), f"HTTP {status}")
    unchanged("impersonated comment leaves state unchanged", before_comments, snapshot("owner", comments_path))

    for label, path, body in (
        ("comment", comments_path, {"body": "unauthorized edit"}),
        ("reply", reply_path, {"body": "unauthorized edit"}),
    ):
        before = snapshot("owner", path)
        status, _ = request("unauthorized", "PATCH", path, body)
        check(f"unauthorized user cannot edit {label}", denied(status), f"HTTP {status}")
        unchanged(f"unauthorized {label} edit leaves state unchanged", before, snapshot("owner", path))
        status, _ = request("unauthorized", "DELETE", path)
        check(f"unauthorized user cannot delete {label}", denied(status), f"HTTP {status}")
        unchanged(f"unauthorized {label} delete leaves state unchanged", before, snapshot("owner", path))

    for label, path, body in (
        ("post visibility", f"/rest/v1/posts?id=eq.{POSTS['private']}", {"audience": "public"}),
        ("post ownership", f"/rest/v1/posts?id=eq.{POSTS['private']}", {"author_id": IDS["unauthorized"]}),
    ):
        before = snapshot("owner", path)
        status, _ = request("unauthorized", "PATCH", path, body)
        check(f"unauthorized user cannot modify {label}", denied(status), f"HTTP {status}")
        unchanged(f"unauthorized {label} mutation leaves state unchanged", before, snapshot("owner", path))

    status, _ = request("unauthorized", "GET", f"/storage/v1/object/authenticated/post-media/{PRIVATE_MEDIA_PATH}")
    check("unauthorized user cannot retrieve private post media", denied(status), f"HTTP {status}")

    print(f"\nRESULT total={passed + failed} passed={passed} failed={failed} skipped=0")
    return 0 if failed == 0 else 1


if __name__ == "__main__":
    raise SystemExit(main())
