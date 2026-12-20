# XTREND Prompt 1.3B — Demo Data Cleanup and Backend Integration Audit

**Date:** 2026-12-20
**Repository:** `temirenile-commits/Xtrendz`, `main`
**Supabase project:** `Xtrendz` (`ucsjrhltxcpqwcyoptfg`)
**Verdict:** **PARTIAL**

## Scope and safety decision

This audit covers the transition from demonstration-populated frontend state to backend-driven Supabase state while preserving the existing HTML layout, navigation, card structures, controls, and feature entry points. No Supabase production rows, Storage objects, Auth accounts, credentials, IDs, policies, migrations, or Edge Functions were modified during this phase. Production is not being used as staging.

The destructive-cleanup requirement is deliberately not executed. The user has not approved deletion of any exact candidate inventory. Auth preservation is therefore fail-closed: all existing Auth users and their ownership relationships remain untouched.

## Live inventory observed read-only

The live project was healthy (`ACTIVE_HEALTHY`, PostgreSQL 17.12, `eu-west-1`). Public row counts at audit time were:

| Table | Rows |
|---|---:|
| profiles | 12 |
| profile_settings | 12 |
| user_roles | 15 |
| follows | 8 |
| friend_requests | 3 |
| blocks | 0 |
| posts | 7 |
| post_likes | 6 |
| comments | 4 |
| comment_likes | 2 |
| notifications | 13 |
| conversations | 4 |
| conversation_members | 10 |
| messages | 6 |
| message_attachments | 0 |
| message_receipts | 0 |
| message_requests | 2 |
| rtc_sessions | 2 |
| rtc_session_members | 4 |
| user_media | 0 |
| post_media | 0 |
| post_reposts | 0 |
| saved_posts | 0 |
| post_reports | 0 |
| stories | 0 |
| storage.objects | 0 |

Six Storage buckets exist, but no Storage objects were present at audit time.

Twelve active profiles were observed. Deterministic seed-looking identities include UUIDs ending `0001` through `0008` (`ada`, `tobi`, `zee`, `kemi`, `sam`, `lola`, `demo`, `admin`). Four additional profiles (`temi12`, `exchange2`, `dev23`, `vhb5`) were also observed. These are profile records, not authorization for deleting Auth users. All must be preserved until an approved, account-safe cleanup plan exists.

## Exact cleanup candidates — proposal only

The following records are candidates for review, not deletion:

- Seven deterministic posts with UUIDs beginning `10000000-0000-4000-8000-00000000000`, including captions such as “Concert footage from last night” and “Golden hour at the market with @Zee in Lekki #photography”.
- Their six likes, four comments, two comment likes, and any dependent post-media/repost/save/report rows if later found.
- Three deterministic friend-request rows, eight follows, two message requests, four conversations, ten conversation members, six messages, and thirteen notifications associated with the seed identities.

The local repository does not contain the live `20261218234337_xtrend_demo_social_messaging_seed_v3.sql` source migration, so provenance cannot be established from Git alone. Because some rows may have become legitimate user activity and because FK cascades can remove dependent records, no cleanup SQL is included or executed. A future cleanup must use a reviewed immutable candidate list, a backup/export, transactionally ordered deletes, and explicit approval.

**Auth preservation rule:** never delete from `auth.users`, never change credentials or IDs, and never use a profile/content deletion as a proxy for account deletion. Essential profile identity fields and ownership records must remain.

## Frontend mock-data inventory

The existing `index.html` is a single static frontend of approximately 2.8 MB. The following persisted-looking mock sources were identified:

| Location / symbol | Classification | Required direction |
|---|---|---|
| `FRIENDS`, `REQS`, `FOLL`, `SUB`, `CRE`, `TX`, `CALLS` near line 701 | Mock relationship, creator, transaction and call state | Replace visible records with authorized loaders; retain only UI state |
| `NT` near line 703 | Mock notifications | Use recipient-bound `notifications` loader |
| `RL`, `DS` near lines 715–719 | Mock reels/search/discovery datasets | Query supported backend tables; show empty state where no records exist |
| `IB`, `CV`, `RQ` near lines 481–521 | Mock conversations, messages and requests | Use `conversations`, `conversation_members`, `messages`, and request tables |
| `POSTS` near lines 784–791 | Mock feed posts, counts and captions | Use `XDB.loadFeed()` and real interaction records |
| `STORIES` near lines 797–802 | Mock story tray and story media | Use `stories` and authorized media; no fabricated tray entries |
| `GART0`, `wpimg` around lines 1415 and 1719 | Embedded visual catalogs/assets | Review separately; these are not automatically persisted user records |
| `at_user`, `at_ent`, `at_cfg` localStorage | Local auth/demo/entitlement state | Remove demo identity ownership; retain only non-sensitive UI preferences |

Local state for tabs, menus, animation, filters, optimistic rendering, forms, skeletons, and retry controls is allowed. Persisted application records are not allowed to depend on local arrays or localStorage.

## Integration inventory

| Feature | Existing state | Classification after this source phase |
|---|---|---|
| Auth/session | Custom Supabase Auth wrapper exists, but legacy demo entry writes `at_user=demo` | PARTIALLY INTEGRATED; demo identity path must be removed |
| Feed/posts | `XDB.loadFeed`, create/update/delete, media upload and realtime exist | PARTIALLY INTEGRATED; static initial feed must not render |
| Likes/saves/reposts/comments | Backend methods exist and refresh feed | PARTIALLY INTEGRATED; local fallback remains for unauthenticated mode |
| Profiles | Schema exists, but profile screens use shared mock names | PARTIALLY INTEGRATED |
| Follows/friend requests | Backend schema and some methods exist | PARTIALLY INTEGRATED; static relationship arrays remain to be removed |
| Notifications | Recipient-bound loader exists | PARTIALLY INTEGRATED; static notification seed remains in source |
| Messaging | Conversation/member/message loaders and send operation exist | PARTIALLY INTEGRATED; static inbox data remains in source |
| Stories | Schema and centralized visibility policy exist | PARTIALLY INTEGRATED; tray is static and storage runtime needs isolated validation |
| Discovery/reels/live/groups/music | No complete backend source was identified | MOCK DATA / LOCAL ONLY or NOT IMPLEMENTED, depending on screen |
| RTC | Session records and token call exist | PARTIALLY INTEGRATED; isolated multi-identity runtime test unavailable |
| Storage | Feature buckets and signed-object wrapper exist | PARTIALLY INTEGRATED; no live objects and endpoint matrix needs staging |

## Skeleton, empty, and error states

The feed already has a real `loading → success/error → empty` state machine and reusable `skelH()` card skeleton. Media has loading, retry, and unavailable states. The source transition must extend the same visual language to profile, relationship, messaging, notification, story, and discovery screens. These screens must render skeletons only while their actual request is pending, then render authorized records, context-specific empty copy, or an actionable error. They must never show a static record before the request resolves.

Existing feed empty/error copy is preserved. Required additional empty states include “No conversations yet”, “No pending friend requests”, “You’re all caught up”, “No stories available”, “No posts published yet”, and “No results found”, using the existing card and typography styles rather than a redesign.

## Tests and validation

Completed before this audit:

- Read-only live Supabase schema and row-count inventory.
- Read-only profile, post, relationship, conversation and notification inspection.
- Existing Prompt 1.3/1.4 authorization harnesses reviewed.
- Existing migration history checked through `20261220132139_revoke_excess_conversation_table_privileges`.

Required for a PASS but not available in this environment:

- Isolated disposable Supabase project with multi-identity fixtures.
- Runtime create/update/delete and refresh-persistence tests for all listed features.
- Storage endpoint visibility matrix with anonymous, owner, follower, friend, blocked, and expired-story identities.
- Full browser authentication test with separate identities.

The final report must retain PARTIAL until those runtime checks execute successfully. Static checks cannot substitute for isolated backend integration tests.

## Production changes

None. No production deletion, truncation, migration application, Edge Function deployment, Auth mutation, Storage mutation, or policy change was performed. The preview server is a local read-only presentation of source files and is not a production deployment.

## Remaining risks and approval gate

1. The live seed migration source is absent locally, so deterministic rows cannot be proven to be disposable solely from Git history.
2. Deleting social rows may cascade into comments, reactions, memberships, messages, notifications, media links, and audit records.
3. Existing Auth accounts may own records that look like demos; account identity and credentials must remain.
4. Static discovery/reels/group/live catalogs may be presentation assets or fabricated persisted content and require screen-by-screen review.
5. A user-approved exact candidate inventory and reversible backup are required before any destructive production cleanup.

**Current verdict: PARTIAL.** Safe source work and documentation may proceed. Production cleanup and full PASS are blocked on explicit cleanup approval and isolated runtime validation.

## Source changes completed in this phase

- Removed fabricated initial `POSTS`, `STORIES`, inbox/message, notification, relationship, reel, discovery, call, transaction, creator, and saved-content arrays from the active frontend state.
- Neutralized the earlier legacy renderer’s duplicate mock feed, reels, notifications, saved posts, profile, story, and chat screens so hidden routes show genuine empty states instead of seed content.
- Removed the active demo-login button, demo credentials, demo account selector, and local credential fallback. Login and signup now use Supabase Auth when configured; unavailable backend paths report an unavailable state rather than entering as a fake identity.
- Changed boot session detection from `at_user` to the Supabase access token and refresh flow. `enter()` no longer writes a fabricated `at_user=demo` identity.
- Added an authorized `XDB.loadProfiles()` query and invoked it from `enterLive()` to populate the existing profile/discovery structures from `profiles` without redesigning the UI.
- Preserved existing feed skeleton, media retry, feed empty, and feed error components; added/retained context-specific empty states for messages, notifications, saved content, reels, search, and public feed surfaces.

## Exact validation results for this phase

- Embedded JavaScript syntax check: **3 script blocks passed, 0 failed** (`node --check`).
- Python harness compilation: **passed** (`python3 -m compileall -q scripts`).
- Whitespace validation: **passed** (`git diff --check`).
- Preview HTTP check: **passed**, local preview returned HTTP 200 and XTREND content (`http://127.0.0.1:4173/`).
- Frontend mock/credential scan: removed active demo credentials and visible seed renderers; remaining strings are limited to explanatory/demo-like product copy, embedded visual catalog data, or unrelated commerce/test UI and require further screen-by-screen review.
- Privileged-key scan: no service-role key or privileged credential was introduced. The frontend contains only the public Supabase anon key, with RLS relied upon for authorization.

No isolated multi-identity runtime suite ran in this phase. No production Supabase mutation occurred. The overall verdict remains **PARTIAL**.

## Additional implementation completed after the initial audit

The secondary authenticated surfaces now use the existing `XDB` wrapper rather than fabricated local records. `loadRelationships()` reads only the current user’s authorized follows and friend requests, maps accepted relationships and incoming pending requests into the existing UI shapes, and supports refresh persistence. `loadMessageRequests()` reads participant-bound pending requests. Friend-request accept/decline and message-request accept/decline/block actions now update Supabase and reload state instead of mutating only local arrays. Notification reads and “mark all read” now persist `read_at` through recipient-scoped updates.

The inbox, friend list, friend requests, message requests, notifications, and profile screens now have skeleton, error, and genuine empty paths. Profiles load authorized identity fields from `profiles`; the existing profile layout is retained, fabricated statistics and default “Ada” fallback content were removed, and follow/block operations are restricted to authenticated backend calls. Conversation loading now shows a real loading/error state around the existing conversation cards.

Validation after this phase: all **3 embedded JavaScript blocks passed** `node --check`; Python harness compilation passed; `git diff --check` passed; the temporary local preview returned HTTP 200 with the XTREND marker; no service-role key or demo credential was introduced. No production Supabase mutation occurred. Isolated multi-identity runtime testing remains unavailable, so the verdict remains **PARTIAL**.

## Final targeted completion pass

The final targeted pass preserves the existing XTREND routes, navigation, layouts, and controls while tightening fail-closed behavior in the remaining high-risk paths. The recovery-code fallback values were removed; recovery now points users to the Supabase email flow rather than accepting a hardcoded code. The inbox no longer creates an automatic “Say hi to…” history. Notification Clear no longer empties a local array or reports deletion. Story replies and reactions now state that the required backend operation is unavailable instead of inserting local chat/activity records. Payment initiation no longer returns a simulated confirmed result when the provider is unavailable; it returns a pending/unavailable result and does not mutate entitlement state. The read-only inventory utility is `scripts/inventory_demo_candidates.py`; it observes at most 100 rows per table and performs no INSERT, UPDATE, DELETE, TRUNCATE, Auth, Storage, migration, or Edge Function operation.

## Complete screen and feature integration matrix

| Screen / feature | Data source | Authentication | Read integration | Write integration | Persistence | Loading | Empty state | Error state | Remaining mock data with exact location or none | Verdict |
|---|---|---|---|---|---|---|---|---|---|---|
| Auth, login, signup, recovery | Supabase Auth and profiles | Required for private paths | Implemented through Auth wrapper | Signup/login/profile setup supported; recovery uses provider email flow | Supabase Auth/session | Auth states present | Honest unavailable state when Supabase is not configured | Auth/network errors shown | No hardcoded recovery code; legacy explanatory copy remains in hidden/static policy screens | PARTIAL |
| Home feed and posts | `feed_posts`, `posts`, `post_media`, Storage | Public/authorized according to RLS | Implemented by `XDB.loadFeed()` | Create, edit, delete, report, like, save, repost use backend methods where supported | Supabase | Feed loading skeleton and retry | Genuine no-posts state | Feed error/retry state | No active fabricated feed seed; visual catalog assets are presentation assets | PARTIAL |
| Comments and replies | `comments`, `comment_likes` | Authorized user and content visibility | Count/read integration exists; detailed comment loading remains incomplete on some legacy surfaces | New comments use `XDB.addComment()` only when authenticated and a backend post id exists | Supabase for supported add | Existing comment render path | No comments state available on supported post surfaces | Backend failure is surfaced | Legacy reel/comment renderer still contains local fixtures around `S.ReelComments` and `CMT`; exact location: `index.html` legacy block around lines 565–590 | PARTIAL |
| Stories and story viewer | `stories`, authorized media, centralized visibility helper | Public/authorized per RLS | Backend story read path is incomplete in the frontend | Creation, replies, reactions, sharing are explicitly unavailable unless backend wiring exists | No fabricated success | Existing viewer skeleton is retained | No stories route/state exists | Story load and unsupported-operation messages are distinct | `STORIES` UI state and story sample/capture copy remain in `index.html` around lines 460–470 and 864–900; no production cleanup executed | PARTIAL |
| Inbox and private chat | `conversations`, `conversation_members`, `messages`, attachments | Authenticated and membership-authorized | `XDB.loadConversations()` loads authorized history | `XDB.sendMessage()` is backend-confirmed before success; request operations persist | Supabase | Inbox skeleton/error state | “No conversations yet” | Load/send errors shown | Conversation archive/edit/delete/reaction/pin controls remain UI entry points but are unavailable rather than locally persistent; `index.html` around lines 491–516 | PARTIAL |
| Message requests | `message_requests` | Authenticated participant | `XDB.loadMessageRequests()` | Accept/decline/block supported through backend methods | Supabase | Request state present | No pending requests | Backend errors shown | None confirmed in active request loader | PARTIAL |
| Notifications | `notifications` | Recipient-bound | `XDB.loadNotifications()` | Mark read/all read persists; deletion is unavailable rather than local-only | Supabase for supported writes | Loading/error state | Empty notification state | Load and mutation errors shown | No active fabricated notification seed; Clear remains an unavailable UI action | PARTIAL |
| Profiles and relationships | `profiles`, `follows`, `friend_requests`, `blocks` | Public profile fields plus authenticated relationship operations | `loadProfiles()` and relationship loaders | Follow/request/block operations use authorized backend calls | Supabase | Profile/relationship states present | No-results and no-relationship states | Backend errors shown | Legacy recommendation labels and visual assets remain; no confirmed persistent mock relationship write | PARTIAL |
| Reels/discovery | No complete reels backend identified | Should be authorized when implemented | Not connected | Interactions are not backend-supported | None | Route retained | Genuine unavailable/empty direction required | Backend-unavailable dependency documented | Legacy `RLS`, reel comments and related local renderer in `index.html` around lines 565–620 | PARTIAL |
| Live/RTC | `rtc_sessions`, `rtc_session_members` and RTC authorization tables | Authenticated membership/host | Authorization harness exists; no isolated runtime fixture | RTC operations exist where supported | Supabase/RTC | Runtime presence validation unavailable | No verified live discovery feed | Honest dependency/runtime limitation | Local live activity loops and random counters remain in legacy live renderer around lines 1017–1199 | PARTIAL |
| Store and seller | No verified product/order schema integration in current frontend pass | Should require authenticated seller/buyer operations | Not connected to a verified backend | Local cart/order/listing operations are not production persistence | Local only | Existing UI | Must show unavailable/empty for unsupported backend | No fake success should be claimed | Static `SELL`, `PRODS`, `SORD` and commerce copy remain around lines 952–970 and 1361–1370 | PARTIAL |
| Payments/subscriptions | Provider API wrapper plus local fallback paths | Authenticated/provider-confirmed | Provider status only when configured | No simulated confirmation; unsupported provider path is pending/unavailable | Provider plus backend required | Existing checkout states | Pending/unavailable when provider absent | Failure/pending states distinct | Legacy plan/entitlement UI and `CRS` values remain around lines 1373 and 1500–1560; no entitlement success from unavailable provider | PARTIAL |
| Creator Studio | No verified creator analytics/tips backend | Authenticated creator required | Not connected to verified analytics | Tip simulation replaced by unavailable state; other UI editing remains local | Not production persistence | Existing studio layout | No verified analytics/subscriber state | Honest unavailable state | Static `CRS` plan/tip/subscriber definitions remain around line 1373 and studio renderer around 1555 | PARTIAL |
| Admin/moderation | Existing role tables and reports schema; complete admin query not verified | Must be role-authorized | Incomplete | Incomplete; no privilege bypass added | Not verified | Existing routes retained | Must show unavailable without role/backend support | Must distinguish denied from unavailable | Legacy/admin display content requires further screen-level replacement; exact active symbols around admin renderers near lines 1600–1730 | PARTIAL |

## Cleanup inventory and production safety

The candidate inventory remains proposal-only. The seven posts and dependent likes/comments/reactions, relationship/request rows, conversations/messages/notifications, and deterministic-looking profiles described in the earlier inventory are not proven disposable from repository provenance. `scripts/inventory_demo_candidates.py` is read-only and produces an observed-row preview only; it does not classify or delete records automatically. No Auth account, UUID, password, identity, profile ownership record, Storage object, production row, migration, or Edge Function was changed during this pass.

## Final validation status

- Embedded JavaScript syntax: **3 blocks passed, 0 failed** with `node --check`.
- Python compilation: to be rerun after this document update with `python3 -m compileall -q scripts`.
- Diff whitespace: to be rerun with `git diff --check`.
- Route/structure preservation: required route markers remain in `index.html`.
- Local preview: previously returned HTTP 200 with XTREND content; final pass will repeat the check.
- Isolated staging: unavailable; no multi-identity runtime authorization suite or Storage endpoint matrix was run.
- Final verdict: **PARTIAL**, because unsupported modules and legacy static/local renderers remain, and isolated multi-identity runtime tests have not passed.
