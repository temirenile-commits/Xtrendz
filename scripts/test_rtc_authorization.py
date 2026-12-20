#!/usr/bin/env python3
"""Staging-only RTC authorization regression suite.

Required environment variables identify disposable staging fixtures:
  XTREND_SUPABASE_URL, XTREND_SUPABASE_ANON_KEY
  XTREND_RTC_OWNER_TOKEN, XTREND_RTC_OWNER_ID
  XTREND_RTC_PARTICIPANT_TOKEN, XTREND_RTC_PARTICIPANT_ID
  XTREND_RTC_NONPARTICIPANT_TOKEN, XTREND_RTC_NONPARTICIPANT_ID
  XTREND_RTC_PRIVATE_SESSION_ID, XTREND_RTC_PUBLIC_SESSION_ID
  XTREND_RTC_ENDED_SESSION_ID
  XTREND_RTC_REMOVED_SESSION_ID, XTREND_RTC_REMOVED_TOKEN

This suite never provisions or mutates production fixtures. Unauthorized writes
are verified with owner-visible before/after snapshots, not status codes alone.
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
IDS = {k: os.environ.get(f"XTREND_RTC_{k.upper()}_ID", "") for k in ("owner", "participant", "nonparticipant")}
TOKENS = {k: os.environ.get(f"XTREND_RTC_{k.upper()}_TOKEN", "") for k in ("owner", "participant", "nonparticipant")}
PRIVATE_ID = os.environ.get("XTREND_RTC_PRIVATE_SESSION_ID", "")
PUBLIC_ID = os.environ.get("XTREND_RTC_PUBLIC_SESSION_ID", "")
ENDED_ID = os.environ.get("XTREND_RTC_ENDED_SESSION_ID", "")
REMOVED_ID = os.environ.get("XTREND_RTC_REMOVED_SESSION_ID", "")
REMOVED_TOKEN = os.environ.get("XTREND_RTC_REMOVED_TOKEN", "")
passed = failed = skipped = 0


def request(role: str, method: str, path: str, body=None, token=None):
    data = None if body is None else json.dumps(body).encode()
    req = urllib.request.Request(URL + path, data=data, method=method)
    req.add_header("apikey", KEY)
    bearer = token if token is not None else TOKENS.get(role, "")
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
    if ok: passed += 1; print(f"PASS {name}")
    else: failed += 1; print(f"FAIL {name}: {detail}")


def skip(name, reason):
    global skipped
    skipped += 1
    print(f"SKIP {name}: {reason}")


def rows(role, path):
    status, payload = request(role, "GET", path)
    return status, payload if isinstance(payload, list) else []


def state(role, path):
    status, payload = rows(role, path)
    return status, json.dumps(payload, sort_keys=True, separators=(",", ":"))


def unchanged(name, before, after):
    check(name, before == after, f"before={before}, after={after}")


def token_test(name, role, session_id, requested_role, expected_status, token=None):
    status, payload = request(role, "POST", "/functions/v1/agora-token", {"sessionId": session_id, "role": requested_role}, token=token)
    check(name, status == expected_status, f"HTTP {status}, response keys={list(payload) if isinstance(payload, dict) else payload!r}")


def main():
    required = [URL, KEY, PRIVATE_ID, PUBLIC_ID, ENDED_ID, REMOVED_ID, REMOVED_TOKEN, *IDS.values(), *TOKENS.values()]
    if not all(required):
        print("Missing required staging RTC variables; suite not executed.", file=sys.stderr)
        return 2
    try:
        for value in [PRIVATE_ID, PUBLIC_ID, ENDED_ID, REMOVED_ID, *IDS.values()]: uuid.UUID(value)
    except ValueError:
        print("RTC fixture and identity values must be UUIDs; suite not executed.", file=sys.stderr)
        return 2
    if len(set(IDS.values())) != 3:
        print("RTC owner, participant, and nonparticipant IDs must be distinct; suite not executed.", file=sys.stderr)
        return 2

    for role in ("owner", "participant", "nonparticipant"):
        status, payload = request(role, "GET", "/auth/v1/user")
        actual = payload.get("id") if isinstance(payload, dict) else None
        check(f"{role} token identity matches fixture", status == 200 and actual == IDS[role], f"HTTP {status}, id={actual!r}")
    if failed:
        print("Identity validation failed; RTC tests not executed.", file=sys.stderr)
        return 1

    private_members = f"/rest/v1/rtc_session_members?session_id=eq.{PRIVATE_ID}&select=session_id,user_id,role,left_at"
    private_session = f"/rest/v1/rtc_sessions?id=eq.{PRIVATE_ID}&select=id,owner_id,channel_name,session_type,status,ended_at,audience_count"
    public_members = f"/rest/v1/rtc_session_members?session_id=eq.{PUBLIC_ID}&select=session_id,user_id,role,left_at"

    for path, body, name in (
        (f"/rest/v1/rtc_session_members", {"session_id": PRIVATE_ID, "user_id": IDS["nonparticipant"], "role": "audience"}, "anonymous cannot insert RTC membership"),
        (f"/rest/v1/rtc_sessions", {"owner_id": IDS["nonparticipant"], "channel_name": "anonymous-channel", "session_type": "live", "status": "active"}, "anonymous cannot insert RTC session"),
    ):
        before = state("owner", private_members if "membership" in name else private_session)
        request("anonymous", "POST", path, body, token="")
        unchanged(name, before, state("owner", private_members if "membership" in name else private_session))

    for path, body, state_path, name in (
        (f"/rest/v1/rtc_session_members?session_id=eq.{PRIVATE_ID}&user_id=eq.{IDS['participant']}", {"role": "publisher"}, private_members, "anonymous cannot update RTC membership"),
        (f"/rest/v1/rtc_sessions?id=eq.{PRIVATE_ID}", {"status": "ended"}, private_session, "anonymous cannot update RTC session"),
    ):
        before = state("owner", state_path)
        request("anonymous", "PATCH", path, body, token="")
        unchanged(name, before, state("owner", state_path))

    for path, state_path, name in (
        (f"/rest/v1/rtc_session_members?session_id=eq.{PRIVATE_ID}&user_id=eq.{IDS['participant']}", private_members, "anonymous cannot delete RTC membership"),
        (f"/rest/v1/rtc_sessions?id=eq.{PRIVATE_ID}", private_session, "anonymous cannot delete RTC session"),
    ):
        before = state("owner", state_path)
        request("anonymous", "DELETE", path, token="")
        unchanged(name, before, state("owner", state_path))

    before = state("owner", private_members)
    request("participant", "POST", "/rest/v1/rtc_session_members", {"session_id": PRIVATE_ID, "user_id": IDS["participant"], "role": "publisher"})
    unchanged("participant cannot insert self as publisher", before, state("owner", private_members))

    before = state("owner", private_members)
    request("participant", "PATCH", f"/rest/v1/rtc_session_members?session_id=eq.{PRIVATE_ID}&user_id=eq.{IDS['participant']}", {"role": "publisher"})
    unchanged("participant cannot update own role to publisher", before, state("owner", private_members))

    before = state("owner", private_members)
    request("participant", "PATCH", f"/rest/v1/rtc_session_members?session_id=eq.{PRIVATE_ID}&user_id=eq.{IDS['owner']}", {"role": "publisher"})
    unchanged("participant cannot update another user's role", before, state("owner", private_members))

    for field, value in (("owner_id", IDS["participant"]), ("channel_name", "attacker-channel"), ("status", "ended"), ("audience_count", 999)):
        before = state("owner", private_session)
        request("participant", "PATCH", f"/rest/v1/rtc_sessions?id=eq.{PRIVATE_ID}", {field: value})
        unchanged(f"participant cannot modify session {field}", before, state("owner", private_session))

    status, _ = request("participant", "POST", "/rest/v1/rpc/join_rtc_session", {"p_session_id": PUBLIC_ID})
    check("participant can join public live session as audience", status == 200, f"HTTP {status}")
    public_after_status, public_after = rows("owner", public_members)
    check("public join creates audience membership", public_after_status == 200 and any(r.get("user_id") == IDS["participant"] and r.get("role") == "audience" and r.get("left_at") is None for r in public_after), f"records={public_after!r}")

    status, _ = request("nonparticipant", "POST", "/rest/v1/rpc/join_rtc_session", {"p_session_id": PRIVATE_ID})
    check("nonparticipant cannot join private session", status in {400, 401, 403, 404, 409, 422}, f"HTTP {status}")

    status, _ = request("participant", "POST", "/rest/v1/rpc/leave_rtc_session", {"p_session_id": PRIVATE_ID})
    check("participant can leave private session", status == 200, f"HTTP {status}")
    before_rejoin = state("owner", private_members)
    status, _ = request("participant", "POST", "/rest/v1/rpc/join_rtc_session", {"p_session_id": PRIVATE_ID})
    check("departed private member cannot rejoin without owner authorization", status in {400, 401, 403, 404, 409, 422}, f"HTTP {status}")
    unchanged("departed private rejoin does not change membership state", before_rejoin, state("owner", private_members))
    status, _ = request("participant", "POST", "/rest/v1/rpc/authorize_rtc_member", {"p_session_id": PRIVATE_ID, "p_user_id": IDS["nonparticipant"]})
    check("non-owner cannot authorize a private member", status in {400, 401, 403, 404, 409, 422}, f"HTTP {status}")
    status, _ = request("owner", "POST", "/rest/v1/rpc/authorize_rtc_member", {"p_session_id": PRIVATE_ID, "p_user_id": IDS["participant"]})
    check("owner can explicitly reauthorize departed private member", status == 200, f"HTTP {status}")
    status, _ = request("participant", "POST", "/rest/v1/rpc/join_rtc_session", {"p_session_id": PRIVATE_ID})
    check("explicitly reauthorized private member can rejoin", status == 200, f"HTTP {status}")

    token_test("owner can obtain publisher token", "owner", PRIVATE_ID, "publisher", 200)
    token_test("participant cannot obtain publisher token", "participant", PRIVATE_ID, "publisher", 403)
    token_test("participant can obtain audience token", "participant", PRIVATE_ID, "audience", 200)
    status, _ = request("owner", "POST", "/rest/v1/rpc/grant_rtc_publisher", {"p_session_id": PRIVATE_ID, "p_user_id": IDS["participant"]})
    check("owner can authorize participant publisher role", status == 200, f"HTTP {status}")
    token_test("authorized participant can obtain publisher token", "participant", PRIVATE_ID, "publisher", 200)
    token_test("nonparticipant cannot obtain private-session token", "nonparticipant", PRIVATE_ID, "audience", 403)
    token_test("participant can obtain public audience token", "participant", PUBLIC_ID, "audience", 200)
    token_test("ended session cannot issue token", "participant", ENDED_ID, "audience", 404)

    token_test("removed participant cannot obtain fresh token", "removed", REMOVED_ID, "audience", 403, token=REMOVED_TOKEN)

    print(f"\nRESULT total={passed + failed + skipped} passed={passed} failed={failed} skipped={skipped}")
    return 0 if failed == 0 and skipped == 0 else 1


if __name__ == "__main__":
    raise SystemExit(main())
