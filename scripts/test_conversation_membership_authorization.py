#!/usr/bin/env python3
"""Staging-only regression suite for Xtrend conversation authorization.

This suite never targets production by design. It requires three distinct
authenticated staging identities and a disposable private conversation. Set:
  XTREND_SUPABASE_URL, XTREND_SUPABASE_ANON_KEY
  XTREND_OWNER_TOKEN, XTREND_MEMBER_TOKEN, XTREND_NONMEMBER_TOKEN
  XTREND_OWNER_ID, XTREND_MEMBER_ID, XTREND_NONMEMBER_ID
  XTREND_PRIVATE_CONVERSATION_ID

Optional group-operation coverage:
  XTREND_GROUP_CONVERSATION_ID
  XTREND_GROUP_TARGET_ID

The optional group tests are skipped with an explicit reason when their
staging fixtures are not supplied. No test is reported as passed merely because
an HTTP request returned 200; private reads must contain the expected records
for authorized users and no records for non-members.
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
IDS = {
    "owner": os.environ.get("XTREND_OWNER_ID", ""),
    "member": os.environ.get("XTREND_MEMBER_ID", ""),
    "nonmember": os.environ.get("XTREND_NONMEMBER_ID", ""),
}
TOKENS = {
    "owner": os.environ.get("XTREND_OWNER_TOKEN", ""),
    "member": os.environ.get("XTREND_MEMBER_TOKEN", ""),
    "nonmember": os.environ.get("XTREND_NONMEMBER_TOKEN", ""),
    "anon": "",
}
GROUP_ID = os.environ.get("XTREND_GROUP_CONVERSATION_ID", "")
GROUP_TARGET_ID = os.environ.get("XTREND_GROUP_TARGET_ID", "")

passed = failed = skipped = 0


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
            payload = json.loads(raw)
        except json.JSONDecodeError:
            payload = raw
        return exc.code, payload


def check(name, ok, detail=""):
    global passed, failed
    if ok:
        passed += 1
        print(f"PASS {name}")
    else:
        failed += 1
        print(f"FAIL {name}" + (f": {detail}" if detail else ""))


def skip(name, reason):
    global skipped
    skipped += 1
    print(f"SKIP {name}: {reason}")


def read_records(name, role, path, expected_ids, key="id"):
    status, payload = request(role, "GET", path)
    records = payload if isinstance(payload, list) else []
    check(name, status == 200 and all(any(r.get(key) == value for r in records) for value in expected_ids), f"HTTP {status}, records={payload!r}")
    return records


def denied(name, role, method, path, body=None):
    status, payload = request(role, method, path, body)
    check(name, status in {400, 401, 403, 404, 405, 409, 422}, f"HTTP {status}, response={payload!r}")


def main() -> int:
    required = [URL, KEY, CONVERSATION_ID, *IDS.values(), TOKENS["owner"], TOKENS["member"], TOKENS["nonmember"]]
    if not all(required):
        print("Missing required staging variables; suite not executed.", file=sys.stderr)
        return 2

    cid = CONVERSATION_ID
    convo_path = f"/rest/v1/conversations?id=eq.{cid}&select=id"
    members_path = f"/rest/v1/conversation_members?conversation_id=eq.{cid}&select=conversation_id,user_id,member_role"

    owner_rows = read_records("owner can access conversation", "owner", convo_path, [cid])
    member_rows = read_records("active member can access conversation", "member", convo_path, [cid])
    nonmember_status, nonmember_payload = request("nonmember", "GET", convo_path)
    check("non-member cannot retrieve private conversation", nonmember_status in {401, 403} or (nonmember_status == 200 and nonmember_payload == []), f"HTTP {nonmember_status}, records={nonmember_payload!r}")

    read_records("owner can access membership records", "owner", members_path, [cid], key="conversation_id")
    read_records("active member can access membership records", "member", members_path, [cid], key="conversation_id")
    nonmember_status, nonmember_payload = request("nonmember", "GET", members_path)
    check("non-member cannot retrieve private membership records", nonmember_status in {401, 403} or (nonmember_status == 200 and nonmember_payload == []), f"HTTP {nonmember_status}, records={nonmember_payload!r}")

    fake_member = IDS["nonmember"]
    denied("ordinary member cannot insert membership directly", "member", "POST", "/rest/v1/conversation_members", {"conversation_id": cid, "user_id": fake_member, "member_role": "member"})
    denied("ordinary member cannot promote self", "member", "PATCH", f"/rest/v1/conversation_members?conversation_id=eq.{cid}&user_id=eq.{IDS['member']}", {"member_role": "admin"})
    denied("ordinary member cannot delete another member", "member", "DELETE", f"/rest/v1/conversation_members?conversation_id=eq.{cid}&user_id=eq.{IDS['owner']}" )
    denied("non-member cannot insert membership", "nonmember", "POST", "/rest/v1/conversation_members", {"conversation_id": cid, "user_id": fake_member, "member_role": "member"})
    denied("non-member cannot update membership", "nonmember", "PATCH", f"/rest/v1/conversation_members?conversation_id=eq.{cid}", {"member_role": "admin"})
    denied("non-member cannot delete membership", "nonmember", "DELETE", f"/rest/v1/conversation_members?conversation_id=eq.{cid}")

    denied("anonymous cannot call direct conversation creation RPC", "anon", "POST", "/rest/v1/rpc/create_direct_conversation", {"p_target_user_id": IDS["nonmember"]})
    denied("anonymous cannot call group membership RPC", "anon", "POST", "/rest/v1/rpc/add_group_member", {"p_conversation_id": cid, "p_user_id": IDS["nonmember"]})
    denied("anonymous cannot call membership update RPC", "anon", "POST", "/rest/v1/rpc/update_my_conversation_membership", {"p_conversation_id": cid})
    denied("anonymous cannot call leave RPC", "anon", "POST", "/rest/v1/rpc/leave_conversation", {"p_conversation_id": cid})

    if GROUP_ID and GROUP_TARGET_ID:
        denied("ordinary member cannot add group member", "member", "POST", "/rest/v1/rpc/add_group_member", {"p_conversation_id": GROUP_ID, "p_user_id": GROUP_TARGET_ID})
        denied("non-member cannot add group member", "nonmember", "POST", "/rest/v1/rpc/add_group_member", {"p_conversation_id": GROUP_ID, "p_user_id": GROUP_TARGET_ID})
        denied("ordinary member cannot change member role", "member", "POST", "/rest/v1/rpc/update_group_member_role", {"p_conversation_id": GROUP_ID, "p_user_id": IDS["member"], "p_role": "admin"})
        denied("ordinary member cannot remove member", "member", "POST", "/rest/v1/rpc/remove_group_member", {"p_conversation_id": GROUP_ID, "p_user_id": IDS["owner"]})
        status, payload = request("owner", "POST", "/rest/v1/rpc/add_group_member", {"p_conversation_id": GROUP_ID, "p_user_id": GROUP_TARGET_ID})
        check("owner can add an authorized group member", status == 200, f"HTTP {status}, response={payload!r}")
    else:
        for name in ["ordinary member cannot add group member", "non-member cannot add group member", "ordinary member cannot change member role", "ordinary member cannot remove member", "owner can add an authorized group member"]:
            skip(name, "XTREND_GROUP_CONVERSATION_ID and XTREND_GROUP_TARGET_ID were not supplied")

    print(f"\nRESULT total={passed + failed + skipped} passed={passed} failed={failed} skipped={skipped}")
    return 0 if failed == 0 and skipped == 0 else 1


if __name__ == "__main__":
    raise SystemExit(main())
