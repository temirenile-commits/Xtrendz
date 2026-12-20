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

The suite validates token identity and fixture state before testing. For every
unauthorized mutation it compares an owner-visible before/after snapshot; an
HTTP 200 with zero affected rows is treated as a successful denial only when
state remains unchanged.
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
        print(f"FAIL {name}" + (f": {detail}" if detail else ""))


def skip(name, reason):
    global skipped
    skipped += 1
    print(f"SKIP {name}: {reason}")


def records(role, path):
    status, payload = request(role, "GET", path)
    return status, payload if isinstance(payload, list) else []


def snapshot(role, path):
    status, rows = records(role, path)
    return status, json.dumps(rows, sort_keys=True, separators=(",", ":"))


def assert_unchanged(name, before, after):
    before_status, before_state = before
    after_status, after_state = after
    check(
        name,
        before_status == 200 and after_status == 200 and before_state == after_state,
        f"before=({before_status},{before_state}), after=({after_status},{after_state})",
    )


def auth_user_id(role):
    status, payload = request(role, "GET", "/auth/v1/user")
    actual = payload.get("id") if isinstance(payload, dict) else None
    check(f"{role} token belongs to declared identity", status == 200 and actual == IDS[role], f"HTTP {status}, id={actual!r}")
    return actual


def main() -> int:
    required = [URL, KEY, CONVERSATION_ID, *IDS.values(), TOKENS["owner"], TOKENS["member"], TOKENS["nonmember"]]
    if not all(required):
        print("Missing required staging variables; suite not executed.", file=sys.stderr)
        return 2

    if len(set(IDS.values())) != 3:
        print("Owner, member, and nonmember IDs must be distinct; suite not executed.", file=sys.stderr)
        return 2

    try:
        for value in [CONVERSATION_ID, *IDS.values()]:
            uuid.UUID(value)
    except ValueError:
        print("Conversation and identity IDs must be valid UUIDs; suite not executed.", file=sys.stderr)
        return 2

    for role in ("owner", "member", "nonmember"):
        auth_user_id(role)
    if failed:
        print("Identity validation failed; fixture tests not executed.", file=sys.stderr)
        return 1

    cid = CONVERSATION_ID
    convo_path = f"/rest/v1/conversations?id=eq.{cid}&select=id,created_by,conversation_type"
    members_path = f"/rest/v1/conversation_members?conversation_id=eq.{cid}&select=conversation_id,user_id,member_role,left_at"
    active_members_path = f"/rest/v1/conversation_members?conversation_id=eq.{cid}&left_at=is.null&select=conversation_id,user_id,member_role,left_at"

    owner_status, owner_convos = records("owner", convo_path)
    check("owner is the conversation creator", owner_status == 200 and len(owner_convos) == 1 and owner_convos[0].get("created_by") == IDS["owner"], f"HTTP {owner_status}, records={owner_convos!r}")
    fixture_status, fixture_members = records("owner", active_members_path)
    member_rows = {row.get("user_id"): row for row in fixture_members}
    check("ordinary member is active in the conversation", fixture_status == 200 and IDS["member"] in member_rows and member_rows[IDS["member"]].get("left_at") is None, f"HTTP {fixture_status}, records={fixture_members!r}")
    check("nonmember has no active membership", fixture_status == 200 and IDS["nonmember"] not in member_rows, f"records={fixture_members!r}")

    read_status, owner_rows = records("owner", convo_path)
    check("owner can read the conversation", read_status == 200 and len(owner_rows) == 1, f"HTTP {read_status}, records={owner_rows!r}")
    read_status, member_rows_visible = records("member", convo_path)
    check("active member can read the conversation", read_status == 200 and len(member_rows_visible) == 1, f"HTTP {read_status}, records={member_rows_visible!r}")
    non_status, non_rows = records("nonmember", convo_path)
    check("nonmember cannot retrieve private conversation", non_status in {401, 403} or (non_status == 200 and non_rows == []), f"HTTP {non_status}, records={non_rows!r}")

    read_status, owner_members = records("owner", members_path)
    check("owner can read permitted membership records", read_status == 200 and any(r.get("user_id") == IDS["owner"] for r in owner_members), f"HTTP {read_status}, records={owner_members!r}")
    read_status, member_members = records("member", members_path)
    check("active member can read permitted membership records", read_status == 200 and any(r.get("user_id") == IDS["member"] for r in member_members), f"HTTP {read_status}, records={member_members!r}")
    non_status, non_members = records("nonmember", members_path)
    check("nonmember cannot retrieve private membership records", non_status in {401, 403} or (non_status == 200 and non_members == []), f"HTTP {non_status}, records={non_members!r}")

    before = snapshot("owner", members_path)
    request("member", "POST", "/rest/v1/conversation_members", {"conversation_id": cid, "user_id": IDS["nonmember"], "member_role": "member"})
    assert_unchanged("ordinary member cannot insert membership", before, snapshot("owner", members_path))

    before = snapshot("owner", members_path)
    request("member", "PATCH", f"/rest/v1/conversation_members?conversation_id=eq.{cid}&user_id=eq.{IDS['member']}", {"member_role": "admin"})
    assert_unchanged("ordinary member cannot modify membership role", before, snapshot("owner", members_path))

    before = snapshot("owner", members_path)
    request("member", "DELETE", f"/rest/v1/conversation_members?conversation_id=eq.{cid}&user_id=eq.{IDS['owner']}")
    assert_unchanged("ordinary member cannot delete another member", before, snapshot("owner", members_path))

    before = snapshot("owner", members_path)
    request("nonmember", "POST", "/rest/v1/conversation_members", {"conversation_id": cid, "user_id": IDS["nonmember"], "member_role": "member"})
    assert_unchanged("nonmember cannot insert membership", before, snapshot("owner", members_path))

    before = snapshot("owner", members_path)
    request("nonmember", "PATCH", f"/rest/v1/conversation_members?conversation_id=eq.{cid}", {"member_role": "admin"})
    assert_unchanged("nonmember cannot modify membership", before, snapshot("owner", members_path))

    before = snapshot("owner", members_path)
    request("nonmember", "DELETE", f"/rest/v1/conversation_members?conversation_id=eq.{cid}")
    assert_unchanged("nonmember cannot delete membership", before, snapshot("owner", members_path))

    before = snapshot("owner", convo_path)
    request("member", "PATCH", f"/rest/v1/conversations?id=eq.{cid}", {"created_by": IDS["member"]})
    assert_unchanged("conversation creator cannot be changed by a member", before, snapshot("owner", convo_path))

    before = snapshot("owner", convo_path)
    request("member", "PATCH", f"/rest/v1/conversations?id=eq.{cid}", {"conversation_type": "group"})
    assert_unchanged("conversation type cannot be changed by a member", before, snapshot("owner", convo_path))

    for name, path, body in [
        ("anonymous cannot call direct conversation creation RPC", "/rest/v1/rpc/create_direct_conversation", {"p_target_user_id": IDS["nonmember"]}),
        ("anonymous cannot call group membership RPC", "/rest/v1/rpc/add_group_member", {"p_conversation_id": cid, "p_user_id": IDS["nonmember"]}),
        ("anonymous cannot call membership update RPC", "/rest/v1/rpc/update_my_conversation_membership", {"p_conversation_id": cid}),
        ("anonymous cannot call leave RPC", "/rest/v1/rpc/leave_conversation", {"p_conversation_id": cid}),
    ]:
        status, payload = request("anon", "POST", path, body)
        check(name, status in {400, 401, 403, 404, 405, 409, 422}, f"HTTP {status}, response={payload!r}")

    old_helper_status, old_helper_payload = request("member", "POST", "/rest/v1/rpc/is_conversation_member", {"p_conversation_id": cid, "p_user_id": IDS["nonmember"]})
    check("public arbitrary-user membership helper is unavailable", old_helper_status != 200, f"HTTP {old_helper_status}, response={old_helper_payload!r}")
    private_rpc_status, private_rpc_payload = request("member", "POST", "/rest/v1/rpc/private.is_conversation_member", {"p_conversation_id": cid})
    check("private membership helper is not exposed through REST RPC", private_rpc_status != 200, f"HTTP {private_rpc_status}, response={private_rpc_payload!r}")
    anon_private_status, anon_private_payload = request("anon", "POST", "/rest/v1/rpc/private.is_conversation_member", {"p_conversation_id": cid})
    check("anonymous cannot execute private membership helper", anon_private_status != 200, f"HTTP {anon_private_status}, response={anon_private_payload!r}")

    if GROUP_ID and GROUP_TARGET_ID:
        group_members_path = f"/rest/v1/conversation_members?conversation_id=eq.{GROUP_ID}&select=conversation_id,user_id,member_role,left_at"
        before = snapshot("owner", group_members_path)
        request("member", "POST", "/rest/v1/rpc/add_group_member", {"p_conversation_id": GROUP_ID, "p_user_id": GROUP_TARGET_ID})
        assert_unchanged("ordinary member cannot add group member", before, snapshot("owner", group_members_path))
        before = snapshot("owner", group_members_path)
        request("nonmember", "POST", "/rest/v1/rpc/add_group_member", {"p_conversation_id": GROUP_ID, "p_user_id": GROUP_TARGET_ID})
        assert_unchanged("nonmember cannot add group member", before, snapshot("owner", group_members_path))
        before = snapshot("owner", group_members_path)
        request("member", "POST", "/rest/v1/rpc/update_group_member_role", {"p_conversation_id": GROUP_ID, "p_user_id": IDS["member"], "p_role": "admin"})
        assert_unchanged("ordinary member cannot change member role", before, snapshot("owner", group_members_path))
        before = snapshot("owner", group_members_path)
        request("member", "POST", "/rest/v1/rpc/remove_group_member", {"p_conversation_id": GROUP_ID, "p_user_id": IDS["owner"]})
        assert_unchanged("ordinary member cannot remove member", before, snapshot("owner", group_members_path))
        target_before = snapshot("owner", f"/rest/v1/conversation_members?conversation_id=eq.{GROUP_ID}&user_id=eq.{GROUP_TARGET_ID}&select=conversation_id,user_id,member_role,left_at")
        owner_status, owner_payload = request("owner", "POST", "/rest/v1/rpc/add_group_member", {"p_conversation_id": GROUP_ID, "p_user_id": GROUP_TARGET_ID})
        target_after_status, target_after = records("owner", f"/rest/v1/conversation_members?conversation_id=eq.{GROUP_ID}&user_id=eq.{GROUP_TARGET_ID}&select=conversation_id,user_id,member_role,left_at")
        check("owner can add an authorized group member", owner_status == 200 and target_after_status == 200 and len(target_after) == 1 and target_before[1] != json.dumps(target_after, sort_keys=True, separators=(",", ":")), f"HTTP {owner_status}, response={owner_payload!r}, after={target_after!r}")
    else:
        for name in ["ordinary member cannot add group member", "nonmember cannot add group member", "ordinary member cannot change member role", "ordinary member cannot remove member", "owner can add an authorized group member"]:
            skip(name, "XTREND_GROUP_CONVERSATION_ID and XTREND_GROUP_TARGET_ID were not supplied")

    print(f"\nRESULT total={passed + failed + skipped} passed={passed} failed={failed} skipped={skipped}")
    return 0 if failed == 0 and skipped == 0 else 1


if __name__ == "__main__":
    raise SystemExit(main())
