#!/usr/bin/env python3
"""Staging-only Prompt 1.4 relationship and request security regression suite.

This suite never creates or cleans production data. It requires disposable,
isolated staging fixtures and fails before execution when any fixture is absent.
Required variables include three identities/tokens, friend-request fixtures,
message-request fixtures, a notification fixture, and a disposable conversation
fixture. Use a fresh fixture set for each run because accepted/declined/
cancelled transitions are intentionally persistent.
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
TOKENS = {
    "sender": os.environ.get("XTREND_SENDER_TOKEN", ""),
    "recipient": os.environ.get("XTREND_RECIPIENT_TOKEN", ""),
    "unrelated": os.environ.get("XTREND_UNRELATED_TOKEN", ""),
    "anon": "",
}
IDS = {
    "sender": os.environ.get("XTREND_SENDER_ID", ""),
    "recipient": os.environ.get("XTREND_RECIPIENT_ID", ""),
    "unrelated": os.environ.get("XTREND_UNRELATED_ID", ""),
    "blocked_sender": os.environ.get("XTREND_BLOCKED_SENDER_ID", ""),
    "blocked_recipient": os.environ.get("XTREND_BLOCKED_RECIPIENT_ID", ""),
}
FIXTURES = {
    "friend_response": os.environ.get("XTREND_FRIEND_REQUEST_ID", ""),
    "friend_cancel": os.environ.get("XTREND_FRIEND_CANCEL_REQUEST_ID", ""),
    "blocked_friend": os.environ.get("XTREND_BLOCKED_FRIEND_REQUEST_ID", ""),
    "message_accept": os.environ.get("XTREND_MESSAGE_REQUEST_ID", ""),
    "message_cancel": os.environ.get("XTREND_MESSAGE_CANCEL_REQUEST_ID", ""),
    "notification": os.environ.get("XTREND_NOTIFICATION_ID", ""),
    "conversation": os.environ.get("XTREND_CONVERSATION_ID", ""),
}

passed = failed = skipped = 0
DENIAL = {400, 401, 403, 404, 405, 409, 422}


def request(role: str, method: str, path: str, body=None):
    data = None if body is None else json.dumps(body).encode()
    req = urllib.request.Request(URL + path, data=data, method=method)
    req.add_header("apikey", KEY)
    if TOKENS[role]:
        req.add_header("Authorization", "Bearer " + TOKENS[role])
    req.add_header("Content-Type", "application/json")
    req.add_header("Prefer", "return=representation")
    try:
        with urllib.request.urlopen(req, timeout=20) as response:
            raw = response.read().decode()
            try:
                payload = json.loads(raw) if raw else None
            except json.JSONDecodeError:
                payload = raw
            return response.status, payload
    except urllib.error.HTTPError as exc:
        raw = exc.read().decode()
        try:
            payload = json.loads(raw) if raw else None
        except json.JSONDecodeError:
            payload = raw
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
        print(f"FAIL {name}: {detail}" if detail else f"FAIL {name}")


def rows(role, path):
    status, payload = request(role, "GET", path)
    return status, payload if isinstance(payload, list) else []


def snapshot(role, path):
    status, payload = rows(role, path)
    return status, json.dumps(payload, sort_keys=True, separators=(",", ":"))


def auth_identity(role):
    status, payload = request(role, "GET", "/auth/v1/user")
    actual = payload.get("id") if isinstance(payload, dict) else None
    check(f"{role} token matches declared identity", status == 200 and actual == IDS[role], f"HTTP {status}, id={actual!r}")


def assert_denied_unchanged(name, actor, method, path, body, owner, state_path):
    before = snapshot(owner, state_path)
    status, payload = request(actor, method, path, body)
    after = snapshot(owner, state_path)
    # A transport error or 5xx is never an authorization denial. A successful
    # empty result is valid only when the owner-visible state is unchanged.
    ok = status in DENIAL and before[0] == after[0] == 200 and before[1] == after[1]
    check(name, ok, f"mutation HTTP {status}, response={payload!r}, before={before}, after={after}")


def assert_read_denied(name, role, path):
    status, payload = request(role, "GET", path)
    ok = status in {401, 403} or (status == 200 and payload == [])
    check(name, ok, f"HTTP {status}, response={payload!r}")


def main() -> int:
    required = [URL, KEY, *TOKENS.values(), *IDS.values(), *FIXTURES.values()]
    if not all(required):
        print("Missing required isolated-staging variables; suite failed without execution.", file=sys.stderr)
        return 2
    if os.environ.get("XTREND_STAGING") != "1":
        print("XTREND_STAGING=1 is required; refusing non-explicit execution.", file=sys.stderr)
        return 2
    if "ucsjrhltxcpqwcyoptfg" in URL or "production" in URL.lower():
        print("Refusing the known production Supabase project.", file=sys.stderr)
        return 2
    distinct = set(IDS.values())
    if len(distinct) != len(IDS):
        print("All declared identity fixtures must be distinct.", file=sys.stderr)
        return 2
    try:
        for value in [*IDS.values(), *FIXTURES.values()]:
            uuid.UUID(value)
    except ValueError as exc:
        print(f"Invalid UUID fixture; suite failed without execution: {exc}", file=sys.stderr)
        return 2

    for role in ("sender", "recipient", "unrelated"):
        auth_identity(role)
    if failed:
        print("Identity validation failed; fixture tests not executed.", file=sys.stderr)
        return 1

    friend = FIXTURES["friend_response"]
    friend_cancel = FIXTURES["friend_cancel"]
    blocked_friend = FIXTURES["blocked_friend"]
    message = FIXTURES["message_accept"]
    message_cancel = FIXTURES["message_cancel"]
    notification = FIXTURES["notification"]
    conversation = FIXTURES["conversation"]
    friend_path = f"/rest/v1/friend_requests?id=eq.{friend}&select=id,sender_id,recipient_id,status,responded_at"
    cancel_friend_path = f"/rest/v1/friend_requests?id=eq.{friend_cancel}&select=id,sender_id,recipient_id,status,responded_at"
    blocked_friend_path = f"/rest/v1/friend_requests?id=eq.{blocked_friend}&select=id,sender_id,recipient_id,status"
    message_path = f"/rest/v1/message_requests?id=eq.{message}&select=id,sender_id,recipient_id,status,conversation_id,responded_at"
    cancel_message_path = f"/rest/v1/message_requests?id=eq.{message_cancel}&select=id,sender_id,recipient_id,status,conversation_id,responded_at"
    notification_path = f"/rest/v1/notifications?id=eq.{notification}&select=id,recipient_id,actor_id,notification_type,entity_type,entity_id"
    conversation_members_path = f"/rest/v1/conversation_members?conversation_id=eq.{conversation}&left_at=is.null&select=conversation_id,user_id,member_role,left_at"

    status, own = rows("recipient", friend_path)
    check("recipient can read their friend request", status == 200 and len(own) == 1 and own[0].get("recipient_id") == IDS["recipient"], f"HTTP {status}, rows={own!r}")
    assert_read_denied("unrelated user cannot read friend-request metadata", "unrelated", friend_path)
    assert_denied_unchanged("sender cannot accept or decline a friend request", "sender", "PATCH", friend_path, {"status": "accepted", "responded_at": "2026-12-20T00:00:00Z"}, "recipient", friend_path)
    assert_denied_unchanged("unrelated user cannot mutate a friend request", "unrelated", "PATCH", friend_path, {"status": "declined", "responded_at": "2026-12-20T00:00:00Z"}, "recipient", friend_path)
    status, payload = request("recipient", "PATCH", friend_path, {"status": "accepted", "responded_at": "2026-12-20T00:00:00Z"})
    check("recipient can accept a pending friend request", status in {200, 204}, f"HTTP {status}, response={payload!r}")

    assert_denied_unchanged("recipient cannot cancel a friend request", "recipient", "PATCH", cancel_friend_path, {"status": "cancelled", "responded_at": "2026-12-20T00:00:00Z"}, "recipient", cancel_friend_path)
    status, payload = request("sender", "PATCH", cancel_friend_path, {"status": "cancelled", "responded_at": "2026-12-20T00:00:00Z"})
    check("original sender can cancel a pending friend request", status in {200, 204}, f"HTTP {status}, response={payload!r}")

    assert_denied_unchanged("unrelated user cannot read blocked friend-request metadata", "unrelated", "PATCH", blocked_friend_path, {"status": "accepted"}, "sender", blocked_friend_path)

    assert_read_denied("unrelated user cannot read message-request metadata", "unrelated", message_path)
    assert_denied_unchanged("sender cannot accept a message request", "sender", "POST", "/rest/v1/rpc/accept_message_request", {"p_request_id": message}, "recipient", message_path)
    assert_denied_unchanged("unrelated user cannot decline a message request", "unrelated", "POST", "/rest/v1/rpc/decline_message_request", {"p_request_id": message}, "recipient", message_path)
    status, payload = request("recipient", "POST", "/rest/v1/rpc/accept_message_request", {"p_request_id": message})
    accepted_conversation = payload if isinstance(payload, str) else None
    check("recipient can accept a pending message request", status == 200 and accepted_conversation and accepted_conversation != conversation, f"HTTP {status}, response={payload!r}")
    if status == 200 and accepted_conversation:
        generated_members = f"/rest/v1/conversation_members?conversation_id=eq.{accepted_conversation}&select=conversation_id,user_id,member_role,left_at"
        member_status, member_rows = rows("recipient", generated_members)
        ids = {row.get("user_id") for row in member_rows if row.get("left_at") is None}
        check("accepted message request creates exactly two authorized members", member_status == 200 and len(member_rows) == 2 and ids == {IDS["sender"], IDS["recipient"]}, f"HTTP {member_status}, rows={member_rows!r}")

    assert_denied_unchanged("recipient cannot cancel a message request", "recipient", "POST", "/rest/v1/rpc/cancel_message_request", {"p_request_id": message_cancel}, "recipient", cancel_message_path)
    status, payload = request("sender", "POST", "/rest/v1/rpc/cancel_message_request", {"p_request_id": message_cancel})
    check("original sender can cancel a pending message request", status == 200 and payload is True, f"HTTP {status}, response={payload!r}")

    status, payload = rows("recipient", notification_path)
    check("notification recipient can read the fixture notification", status == 200 and len(payload) == 1 and payload[0].get("recipient_id") == IDS["recipient"], f"HTTP {status}, rows={payload!r}")
    assert_read_denied("unrelated user cannot read notification metadata", "unrelated", notification_path)

    # Read-only checks for the disposable conversation supplied with the fixture set.
    status, members = rows("recipient", conversation_members_path)
    check("recipient can read the supplied authorized conversation membership", status == 200 and any(r.get("user_id") == IDS["recipient"] for r in members), f"HTTP {status}, rows={members!r}")
    assert_read_denied("unrelated user cannot read supplied conversation membership", "unrelated", conversation_members_path)

    print(f"\nRESULT total={passed + failed + skipped} passed={passed} failed={failed} skipped={skipped}")
    return 0 if failed == 0 and skipped == 0 else 1


if __name__ == "__main__":
    raise SystemExit(main())
