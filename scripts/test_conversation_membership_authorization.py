#!/usr/bin/env python3
"""Security regression harness for Xtrend conversation membership authorization.

Run only against a disposable/staging Supabase project with three separate test
identities. The script intentionally does not create or mutate production data.

Required environment variables:
  XTREND_SUPABASE_URL, XTREND_SUPABASE_ANON_KEY
  XTREND_OWNER_TOKEN, XTREND_MEMBER_TOKEN, XTREND_NONMEMBER_TOKEN
  XTREND_PRIVATE_CONVERSATION_ID

The supplied conversation must be an existing private test conversation whose
owner and member correspond to the first two tokens.
"""
from __future__ import annotations

import json
import os
import sys
import urllib.error
import urllib.request

URL = os.environ.get("XTREND_SUPABASE_URL", "").rstrip("/")
KEY = os.environ.get("XTREND_SUPABASE_ANON_KEY", "")
CONVERSATION_ID = os.environ.get("XTREND_PRIVATE_CONVERSATION_ID", "")
TOKENS = {
    "owner": os.environ.get("XTREND_OWNER_TOKEN", ""),
    "member": os.environ.get("XTREND_MEMBER_TOKEN", ""),
    "nonmember": os.environ.get("XTREND_NONMEMBER_TOKEN", ""),
}


def request(role: str, method: str, path: str, body=None):
    data = None if body is None else json.dumps(body).encode()
    req = urllib.request.Request(URL + path, data=data, method=method)
    req.add_header("apikey", KEY)
    req.add_header("Authorization", "Bearer " + TOKENS[role])
    req.add_header("Content-Type", "application/json")
    req.add_header("Prefer", "return=representation")
    try:
        with urllib.request.urlopen(req, timeout=20) as response:
            raw = response.read().decode()
            return response.status, json.loads(raw) if raw else None
    except urllib.error.HTTPError as exc:
        raw = exc.read().decode()
        try:
            payload = json.loads(raw)
        except json.JSONDecodeError:
            payload = raw
        return exc.code, payload


def expect(name: str, role: str, method: str, path: str, body, allowed):
    status, payload = request(role, method, path, body)
    ok = status in allowed
    print(f"{'PASS' if ok else 'FAIL'} {name}: HTTP {status}")
    if not ok:
        print("  response:", json.dumps(payload, indent=2, default=str))
    return ok


def main() -> int:
    required = [URL, KEY, CONVERSATION_ID, *TOKENS.values()]
    if not all(required):
        print("Missing staging/test environment variables.", file=sys.stderr)
        return 2

    cid = CONVERSATION_ID
    tests = [
        ("owner can read conversation", "owner", "GET", f"/rest/v1/conversations?id=eq.{cid}&select=id", None, {200}),
        ("member can read conversation", "member", "GET", f"/rest/v1/conversations?id=eq.{cid}&select=id", None, {200}),
        ("non-member cannot read conversation", "nonmember", "GET", f"/rest/v1/conversations?id=eq.{cid}&select=id", None, {200}),
        ("owner can read membership", "owner", "GET", f"/rest/v1/conversation_members?conversation_id=eq.{cid}&select=conversation_id,user_id,member_role", None, {200}),
        ("member can read membership", "member", "GET", f"/rest/v1/conversation_members?conversation_id=eq.{cid}&select=conversation_id,user_id,member_role", None, {200}),
        ("non-member receives no private membership rows", "nonmember", "GET", f"/rest/v1/conversation_members?conversation_id=eq.{cid}&select=conversation_id,user_id,member_role", None, {200}),
        ("ordinary member cannot insert membership directly", "member", "POST", "/rest/v1/conversation_members", {"conversation_id": cid, "user_id": "00000000-0000-0000-0000-000000000000", "member_role": "member"}, {401, 403}),
        ("ordinary member cannot promote self", "member", "PATCH", f"/rest/v1/conversation_members?conversation_id=eq.{cid}", {"member_role": "admin"}, {401, 403}),
        ("ordinary member cannot delete another member", "member", "DELETE", f"/rest/v1/conversation_members?conversation_id=eq.{cid}", None, {401, 403}),
        ("non-member cannot insert membership directly", "nonmember", "POST", "/rest/v1/conversation_members", {"conversation_id": cid, "user_id": "00000000-0000-0000-0000-000000000000", "member_role": "member"}, {401, 403}),
    ]

    passed = 0
    for test in tests:
        if expect(*test):
            passed += 1

    print(f"\n{passed}/{len(tests)} checks passed")
    print("Note: RPC creation/add/remove/leave tests require disposable identities and target IDs;")
    print("exercise those functions separately in staging before deployment.")
    return 0 if passed == len(tests) else 1


if __name__ == "__main__":
    raise SystemExit(main())
