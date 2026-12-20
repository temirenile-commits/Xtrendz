# Xtrendz conversation authorization status

Updated 2026-12-20.

The conversation membership hardening migration `20261219214904_harden_conversation_membership_authorization` was applied to Supabase project `ucsjrhltxcpqwcyoptfg` and is recorded in the project migration history.

The follow-up migration `20261220124819_move_membership_helper_private` was also applied successfully. It moved the internal caller-bound membership helper into the non-exposed `private` schema, rewired all dependent RLS policies, and removed the old public helper that accepted an arbitrary user ID.

The privilege-cleanup migration `20261220132139_revoke_excess_conversation_table_privileges.sql` was applied successfully. Before the correction, both `anon` and `authenticated` had effective `TRUNCATE`, `REFERENCES`, and `TRIGGER` privileges on `conversations` and `conversation_members`. After the correction, both roles retain effective `SELECT` only: `INSERT`, `UPDATE`, `DELETE`, `TRUNCATE`, `REFERENCES`, and `TRIGGER` are all false for both tables. No inherited role memberships were found for either role.

The live database checks confirmed that RLS remains enabled for `conversations` and `conversation_members`, active-member RLS policies are present, direct membership table DML privileges are revoked from `anon` and `authenticated`, and existing conversation records were preserved. The private caller-bound helper and old public-helper removal remain in place.

The repository test harness now validates UUID format, distinct owner/member/nonmember identities, token-to-user binding through Auth, creator and active-membership fixture state, authorized reads, private-helper exposure, creator/type immutability, and owner-visible before/after state for every unauthorized mutation. The isolated staging branch was not created because its estimated recurring cost was declined; therefore the authenticated multi-identity regression suite remains unexecuted and the overall verification classification is **PARTIAL** until it is run against disposable staging data. No test counts or pass claims are made.

No production conversations, memberships, or messages were used for destructive regression tests.
