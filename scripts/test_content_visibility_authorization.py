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
  XTREND_CONTENT_PRIVATE_MEDIA_PATH, XTREND_CONTENT_PUBLIC_MEDIA_PATH
  XTREND_CONTENT_DRAFT_POST_ID, XTREND_CONTENT_HIDDEN_POST_ID
  XTREND_CONTENT_BLOCKER_TOKEN, XTREND_CONTENT_BLOCKER_ID
  XTREND_CONTENT_BLOCKED_TOKEN, XTREND_CONTENT_BLOCKED_ID
  XTREND_CONTENT_BLOCKER_POST_ID, XTREND_CONTENT_BLOCKED_OWNER_POST_ID
  XTREND_CONTENT_PUBLIC_STORY_ID, XTREND_CONTENT_FOLLOWER_STORY_ID
  XTREND_CONTENT_FRIEND_STORY_ID, XTREND_CONTENT_PRIVATE_STORY_ID
  XTREND_CONTENT_EXPIRED_STORY_ID, XTREND_CONTENT_BLOCKER_STORY_ID
  XTREND_CONTENT_BLOCKED_OWNER_STORY_ID
  XTREND_CONTENT_PUBLIC_STORY_MEDIA_PATH, XTREND_CONTENT_FOLLOWER_STORY_MEDIA_PATH
  XTREND_CONTENT_FRIEND_STORY_MEDIA_PATH, XTREND_CONTENT_PRIVATE_STORY_MEDIA_PATH
  XTREND_CONTENT_EXPIRED_STORY_MEDIA_PATH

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
PUBLIC_MEDIA_PATH = os.environ.get("XTREND_CONTENT_PUBLIC_MEDIA_PATH", "")
DRAFT_POST_ID = os.environ.get("XTREND_CONTENT_DRAFT_POST_ID", "")
HIDDEN_POST_ID = os.environ.get("XTREND_CONTENT_HIDDEN_POST_ID", "")
BLOCKER_ID = os.environ.get("XTREND_CONTENT_BLOCKER_ID", "")
BLOCKER_TOKEN = os.environ.get("XTREND_CONTENT_BLOCKER_TOKEN", "")
BLOCKED_ID = os.environ.get("XTREND_CONTENT_BLOCKED_ID", "")
BLOCKED_TOKEN = os.environ.get("XTREND_CONTENT_BLOCKED_TOKEN", "")
BLOCKER_POST_ID = os.environ.get("XTREND_CONTENT_BLOCKER_POST_ID", "")
BLOCKED_OWNER_POST_ID = os.environ.get("XTREND_CONTENT_BLOCKED_OWNER_POST_ID", "")
BLOCKER_STORY_ID = os.environ.get("XTREND_CONTENT_BLOCKER_STORY_ID", "")
BLOCKED_OWNER_STORY_ID = os.environ.get("XTREND_CONTENT_BLOCKED_OWNER_STORY_ID", "")
STORIES = {k: os.environ.get(f"XTREND_CONTENT_{k.upper()}_STORY_ID", "") for k in (
    "public", "follower", "friend", "private", "expired")}
STORY_MEDIA_PATHS = {k: os.environ.get(f"XTREND_CONTENT_{k.upper()}_STORY_MEDIA_PATH", "") for k in (
    "public", "follower", "friend", "private", "expired")}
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
    return status, payload


def unchanged(name, before, after):
    before_status, before_payload = before
    after_status, after_payload = after
    check(name, before_status == after_status == 200 and before_payload == after_payload,
          f"before={before}, after={after}")


def allowed(status):
    return status in {200, 201, 204}


def denied(status):
    return status in {401, 403, 404, 406, 409, 422}


def check_read_access(label, status, payload, expected):
    if status == 0 or status >= 500:
        check(label, False, f"{mutation_detail(status, payload)}; authorization result unverified")
    elif expected:
        check(label, allowed(status) and bool(payload), f"HTTP {status}, rows={payload!r}")
    else:
        check(label, denied(status) or payload == [], f"HTTP {status}, rows={payload!r}")


def mutation_denied(status, payload):
    """Accept an RLS denial or an empty successful filtered response, never transport errors."""
    if status == 0 or status >= 500:
        return False
    return denied(status) or (status in {200, 204} and payload in (None, [], ""))


def mutation_detail(status, payload):
    if status == 0:
        return "network failure"
    if status >= 500:
        return f"server error HTTP {status}"
    return f"HTTP {status}, payload={payload!r}"


def verify_unauthorized_mutation(label, path, method, body=None):
    before = snapshot("owner", path)
    before_status, before_payload = before
    if before_status != 200 or not before_payload:
        check(f"{label} precondition record readable", False, f"before={before}")
        return

    status, payload = request("unauthorized", method, path, body)
    check(f"unauthorized user cannot {method.lower()} {label}",
          mutation_denied(status, payload), mutation_detail(status, payload))

    after = snapshot("owner", path)
    after_status, after_payload = after
    check(f"{label} target remains present after unauthorized {method.lower()}",
          after_status == 200 and bool(after_payload), f"after={after}")
    unchanged(f"unauthorized {label} {method.lower()} leaves state unchanged", before, after)


def main():
    required = [URL, KEY, PRIVATE_COMMENT_ID, PRIVATE_REPLY_ID, PRIVATE_MEDIA_PATH,
                PUBLIC_MEDIA_PATH, DRAFT_POST_ID, HIDDEN_POST_ID, BLOCKER_ID,
                BLOCKER_TOKEN, BLOCKED_ID, BLOCKED_TOKEN, BLOCKER_POST_ID,
                BLOCKED_OWNER_POST_ID, BLOCKER_STORY_ID, BLOCKED_OWNER_STORY_ID,
                *STORY_MEDIA_PATHS.values(), *STORIES.values(),
                *IDS.values(), *TOKENS.values(), *POSTS.values()]
    if not all(required):
        print("Missing required disposable staging content variables; suite not executed.", file=sys.stderr)
        return 2
    try:
        for value in [*IDS.values(), *POSTS.values(), *STORIES.values(),
                      PRIVATE_COMMENT_ID, PRIVATE_REPLY_ID, DRAFT_POST_ID,
                      HIDDEN_POST_ID, BLOCKER_ID, BLOCKED_ID, BLOCKER_POST_ID,
                      BLOCKED_OWNER_POST_ID, BLOCKER_STORY_ID, BLOCKED_OWNER_STORY_ID]:
            uuid.UUID(value)
    except ValueError:
        print("Content fixture identity and post/comment values must be UUIDs; suite not executed.", file=sys.stderr)
        return 2
    if len(set([*IDS.values(), BLOCKER_ID, BLOCKED_ID])) != len(IDS) + 2 or BLOCKER_ID == BLOCKED_ID:
        print("Content test identities must be distinct; suite not executed.", file=sys.stderr)
        return 2

    for role, expected_id in IDS.items():
        status, payload = request(role, "GET", "/auth/v1/user")
        actual = payload.get("id") if isinstance(payload, dict) else None
        check(f"{role} token identity matches fixture", status == 200 and actual == expected_id,
              f"HTTP {status}, id={actual!r}")
    for role, expected_id, token in (("blocker", BLOCKER_ID, BLOCKER_TOKEN), ("blocked", BLOCKED_ID, BLOCKED_TOKEN)):
        status, payload = request(role, "GET", "/auth/v1/user", token=token)
        actual = payload.get("id") if isinstance(payload, dict) else None
        check(f"{role} token identity matches fixture", status == 200 and actual == expected_id,
              f"HTTP {status}, id={actual!r}")
    if failed:
        print("Identity validation failed; content tests not executed.", file=sys.stderr)
        return 1

    post_select = "id,author_id,body,audience,status,created_at"
    for label, post_id, expected in (
        ("anonymous public post", POSTS["public"], True),
        ("anonymous private post", POSTS["private"], False),
    ):
        status, payload = request("anonymous", "GET", f"/rest/v1/posts?id=eq.{post_id}&select={post_select}", token="")
        check(f"{label} access", (allowed(status) and bool(payload)) == expected,
              f"HTTP {status}, rows={payload!r}")

    for role, expected in (("owner", True), ("unauthorized", False)):
        for label, post_id in (("draft post", DRAFT_POST_ID), ("hidden post", HIDDEN_POST_ID)):
            status, payload = request(role, "GET", f"/rest/v1/posts?id=eq.{post_id}&select={post_select}")
            check(f"{role} {label} access", (allowed(status) and bool(payload)) == expected,
                  f"HTTP {status}, rows={payload!r}")

    for label, role, token, post_id in (
        ("blocked user cannot read blocker post", "blocked", BLOCKED_TOKEN, BLOCKER_POST_ID),
        ("blocker cannot read blocked owner's post", "blocker", BLOCKER_TOKEN, BLOCKED_OWNER_POST_ID),
    ):
        status, payload = request(role, "GET", f"/rest/v1/posts?id=eq.{post_id}&select={post_select}", token=token)
        check(label, denied(status) or payload == [], f"HTTP {status}, rows={payload!r}")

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

    for label, role, post_id in (
        ("private post likes", "unauthorized", POSTS["private"]),
        ("private post reposts", "unauthorized", POSTS["private"]),
    ):
        table = "post_likes" if "likes" in label else "post_reposts"
        status, payload = request(role, "GET", f"/rest/v1/{table}?post_id=eq.{post_id}&select=post_id,user_id")
        check(f"{role} cannot read {label} metadata", denied(status) or payload == [], f"HTTP {status}, rows={payload!r}")
    status, payload = request("unauthorized", "GET", f"/rest/v1/comment_likes?comment_id=eq.{PRIVATE_COMMENT_ID}&select=comment_id,user_id")
    check("unauthorized cannot read private comment-like metadata", denied(status) or payload == [], f"HTTP {status}, rows={payload!r}")

    story_path = "/rest/v1/stories?select=id,owner_id,media_id,audience,status,expires_at&id=eq."
    for label, role, story_id, expected in (
        ("owner can read eligible private story", "owner", STORIES["private"], True),
        ("public story", "anonymous", STORIES["public"], True),
        ("follower-only story for follower", "follower", STORIES["follower"], True),
        ("follower-only story for non-follower", "nonfriend", STORIES["follower"], False),
        ("friends-only story for friend", "friend", STORIES["friend"], True),
        ("friends-only story for non-friend", "nonfriend", STORIES["friend"], False),
        ("private story for unauthorized user", "unauthorized", STORIES["private"], False),
        ("expired story", "viewer", STORIES["expired"], False),
        ("blocked user cannot read blocker's story", "blocked", BLOCKER_STORY_ID, False),
        ("blocker cannot read blocked user's story", "blocker", BLOCKED_OWNER_STORY_ID, False),
    ):
        token = "" if role == "anonymous" else None
        status, payload = request(role, "GET", story_path + story_id, token=token)
        check_read_access(f"{label} access", status, payload, expected)

    before_comments = snapshot("owner", comments_path)
    status, _ = request("unauthorized", "POST", "/rest/v1/comments", {
        "post_id": POSTS["private"], "author_id": IDS["owner"], "body": "impersonated", "status": "published"})
    check("unauthorized user cannot impersonate comment author", denied(status), f"HTTP {status}")
    unchanged("impersonated comment leaves state unchanged", before_comments, snapshot("owner", comments_path))

    for label, path in (("comment", comments_path), ("reply", reply_path)):
        verify_unauthorized_mutation(label, path, "PATCH", {"body": "unauthorized edit"})
        verify_unauthorized_mutation(label, path, "DELETE")

    for label, path, body in (
        ("post visibility", f"/rest/v1/posts?id=eq.{POSTS['private']}", {"audience": "public"}),
        ("post ownership", f"/rest/v1/posts?id=eq.{POSTS['private']}", {"author_id": IDS["unauthorized"]}),
    ):
        verify_unauthorized_mutation(label, path, "PATCH", body)

    def check_storage(label, role, path, expected, token=None):
        status, payload = request(role, "GET", path, token=token)
        if status == 0 or status >= 500:
            check(label, False, f"{mutation_detail(status, payload)}; endpoint behavior unverified")
        else:
            check(label, (allowed(status) if expected else denied(status)),
                  f"HTTP {status}, payload={payload!r}")

    check_storage("owner can retrieve private post media", "owner",
                  f"/storage/v1/object/authenticated/post-media/{PRIVATE_MEDIA_PATH}", True)
    check_storage("unauthorized user cannot retrieve private post media", "unauthorized",
                  f"/storage/v1/object/authenticated/post-media/{PRIVATE_MEDIA_PATH}", False)
    check_storage("anonymous user can retrieve public post media", "anonymous",
                  f"/storage/v1/object/authenticated/post-media/{PUBLIC_MEDIA_PATH}", True, token="")
    for label, role, key, expected in (
        ("anonymous public story media", "anonymous", "public", True),
        ("follower story media", "follower", "follower", True),
        ("friend story media", "friend", "friend", True),
        ("owner private story media", "owner", "private", True),
        ("unauthorized private story media", "unauthorized", "private", False),
        ("expired story media", "viewer", "expired", False),
    ):
        token = "" if role == "anonymous" else None
        check_storage(f"{label} access", role,
                      f"/storage/v1/object/authenticated/story-media/{STORY_MEDIA_PATHS[key]}",
                      expected, token=token)

    print(f"\nRESULT total={passed + failed} passed={passed} failed={failed} skipped=0")
    return 0 if failed == 0 else 1


if __name__ == "__main__":
    raise SystemExit(main())
