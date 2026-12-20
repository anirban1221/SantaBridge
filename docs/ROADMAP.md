# Development Roadmap

This roadmap reflects the repository and deployment state as of 20 December
2026. “In progress” means the main feature exists, but a named integration,
security, or verification task remains.

## Status at a glance

| Phase | Status | Delivered | Still to do |
|---|---|---|---|
| 1. Core matching engine | **Completed** | Hard constraints, perfect matching, independent validation, impossible-draw errors | No blocking work; benchmark only if scale requirements call for it |
| 2. Preference-aware matching | **Completed** | Preference scoring and Hungarian maximum-weight matching | Preferences use equal binary weights; revisit only if product priorities change |
| 3. Dropout recovery | **Completed** | Before-draw, pre-reveal rematching, and post-reveal minimum-change recovery | Notification delivery is a later feature |
| 4. Backend development | **In progress** | Event, membership, invitation, wishlist, settings, draw, reveal, assignment, profile, address, and privacy APIs are implemented and deployed | Resolve the AWS Organizations permission blocker; finish authenticated live API checks and security/error review |
| 5. Database and persistence | **In progress** | SantaBridgeCore and SantaBridgePrivate exist in `ap-south-1`; repository adapters cover the implemented domains | Unblock conditional transactions, test live transaction flows, set retention/backup/cleanup policy, and add concurrency/failure coverage |
| 6. Authentication and security | **In progress** | Cognito email/password, email confirmation and recovery, OAuth PKCE, and FastAPI JWT validation are integrated | Finish full browser-to-API tests; remove legacy identity fields; complete security, privacy, and consent audit work |
| 7. Frontend integration | **In progress** | React screens are connected to Cognito and backend APIs and deployed through Amplify | Complete end-to-end, responsive, and accessibility checks; product catalog selection remains unavailable without eligible Amazon API access |
| 8. Testing and deployment | **In progress** | Backend and frontend are deployed; local suites/build and SAM validation/container build pass | Complete authenticated production E2E, security/operations review, and the remaining AWS transaction verification |

## Phase details

### Phase 1 — Core matching engine — Completed

`backend/app/matching/` contains constraint validation, eligible-edge graph
construction, perfect matching, and independent assignment validation. The
engine rejects impossible matchings and does not allow soft preferences to
override hard restrictions.

**Remaining:** none required for the current product. Add performance benchmarks
if expected event sizes make them useful.

### Phase 2 — Preference-aware matching — Completed

Preferences map receiver IDs to preferred giver IDs. The matcher uses the
Hungarian algorithm to maximize total preference score while preserving a
perfect valid matching. Seeded behavior is tested.

**Limitation:** preferences have equal binary weight. Randomized input order
does not guarantee uniform selection among optimal solutions.

### Phase 3 — Dropout recovery — Completed

The recovery engine handles withdrawals before a draw, after an unrevealed draw,
and after a revealed draw. Revealed recovery prioritizes preserving valid old
assignments, validates the replacement independently, and reports affected
participant IDs without exposing the assignment mapping.

The API and repository layer persist new versions and keep prior draw history.
Previously revealed information cannot be made secret again. Notification
delivery is not implemented.

### Phase 4 — Backend development — In progress

**Implemented:** FastAPI routes and services cover events, My Events, expiring
and revocable invitations, participants, wishlists, preferences/restrictions,
draws, reveal, own-assignment retrieval, withdrawal/recovery, profiles, saved
addresses, event privacy, member contact, and current-giver delivery addresses.
Protected routes derive identity from the verified Cognito `sub`. The backend
runs locally and is deployed behind API Gateway and Lambda.

**Still to do:**

- Have the AWS Organizations administrator resolve the service-control-policy
  denial described in Phase 5, then verify invitation joining, organizer
  self-join, and private consent transactions through the live API.
- Complete a live Cognito-authenticated browser-to-API journey.
- Finish production error-path, authorization, and security review.

### Phase 5 — Database and persistence — In progress

**Implemented:** SantaBridgeCore stores events, memberships, invitations,
wishlists, settings, draws, assignments, and recovery metadata. SantaBridgePrivate
stores profiles, saved addresses, and event privacy consent. Repositories have
in-memory adapters for tests and DynamoDB adapters for persistence. Draw
versions use staging and conditional publication; previous versions remain in
history. Both AWS tables exist in `ap-south-1`.

The Lambda role now allows `dynamodb:ConditionCheckItem` only on those two
tables. However, an AWS Organizations service control policy explicitly denies
the action. The organization policy takes precedence, so live transactions
using `ConditionCheck` can still fail. This affects invitation-based joins and
some privacy writes. The deployment profile cannot inspect or change that
organization policy; an organization administrator must handle it.

**Still to do:**

- After the policy blocker is resolved, test live join, organizer self-join,
  revocation/expiry, and privacy transactions using authenticated API requests.
- Add more fault-injection and multi-process concurrency tests, including
  partial staging and recovery retries.
- Decide on retention/deletion, consent audit history, backups/point-in-time
  recovery, alarms, and staging-record cleanup. These settings are not all
  verified or implemented.
- Define limits and handling for large matching snapshots (DynamoDB items have
  a 400 KB size limit); current recovery idempotency is participant-keyed.

### Phase 6 — Authentication, security, and notifications — In progress

**Implemented:** the existing Cognito pool uses password authentication,
email-only verification, and email-based recovery. The SPA has branded
registration, sign-in, email verification/resend, and password recovery flows,
plus the OAuth authorization-code + PKCE path. Pending verification details
survive reload; resend has a cooldown and rate-limit feedback. FastAPI validates
access JWTs and uses the verified `sub`. Passwords and OTPs are not sent to the
SantaBridge API. These frontend changes are pushed to `main` and present in the
live Amplify assets.

**Still to do:**

- Run live registration, resend, confirmation, password reset, token refresh,
  logout, and protected-API checks with a dedicated test inbox/account. Unit
  tests do not verify real email delivery.
- Remove transitional optional `user_id` schema fields where safe and finish a
  security review of the API, browser session handling, IAM, and privacy rules.
- Decide and implement consent audit/retention requirements.
- Notifications are not implemented; recovery currently returns notification
  candidate IDs only. Design and implement delivery separately, without
  including recipient names in notice content.

**Cognito limitation:** the existing pool keeps phone as an immutable username
attribute. Phone OTP is disabled and the custom UI uses email/password, but the
pool may still accept a phone identifier for password sign-in. Changing that
pool attribute would require a separately planned migration.

### Phase 7 — Frontend integration — In progress

**Implemented:** React/Vite screens cover authentication, first-time
name/mobile onboarding, saved addresses, event-specific sharing choices,
events and invitations, wishlists, matching/reveal, member contact, and the
current giver’s authorized delivery address. The live site is served by
Amplify. Wishlist entry supports title-only items, optional details/prices, and
Amazon.in search/product links; it does not invent catalog data.

**Still to do:**

- Exercise the full user journey against live Cognito, API Gateway, and DynamoDB
  after the AWS policy blocker is resolved.
- Check responsive layout, keyboard use, screen-reader labels, and error/loading
  states across desktop and mobile.
- Automatic Amazon product selection depends on eligible Amazon Creators API
  access; until then, manual details and budget-filtered search links remain.

### Phase 8 — Testing and deployment — In progress

**Verified:** the FastAPI backend is deployed with CloudFormation stack status
`UPDATE_COMPLETE`; the Lambda role policy contains the two table-scoped
`ConditionCheckItem` grants. The API health endpoint returned 200 and an
unauthenticated protected request returned 401. The Amplify site is live and
serves the pushed verification-recovery code. SAM validation and a
Lambda-compatible container build succeeded.

Latest local results: **184 backend tests passed** and **28 frontend tests
passed**; the Vite production build succeeded. Its large 3D landing-page chunk
still triggers a bundle-size warning. These results do not replace live
authenticated E2E or production security checks.

**Still to do:** resolve the organization policy denial, verify real authenticated
flows and persistence, complete security/operations review, check backup and
monitoring posture, and run final browser QA. No claim of production readiness
is made until those checks are complete.

## Immediate next priorities

1. Ask the AWS Organizations administrator to review the `ConditionCheckItem`
   service-control-policy denial for the existing API Lambda role and the two
   named DynamoDB tables. Do not broaden the role beyond those table-scoped
   grants.
2. After the policy is resolved, run authenticated live tests for invitation
   join, organizer self-join, duplicate/expired/revoked invitations, privacy
   transactions, own-assignment access, and withdrawal/recovery.
3. Complete live Cognito tests for registration, email code resend/confirmation,
   password recovery, sign-in/out, and token expiry/refresh.
4. Review account/PII retention, consent audit, DynamoDB backup/restore, alarms,
   draw staging cleanup, and concurrency/failure behavior.
5. Finish responsive and accessibility QA of the deployed frontend.

## Known limitations

- The AWS Organizations policy blocks DynamoDB `ConditionCheckItem` despite the
  Lambda role’s scoped allow. The deployment identity cannot update or inspect
  the organization policy.
- Live browser-to-API tests with authenticated users and real email delivery
  have not all been completed.
- Older development event records keyed by manually entered IDs are not
  automatically mapped to Cognito subjects.
- Mobile numbers are unverified contact data. Consent audit history,
  notifications, and confirmed PII retention/deletion policy are not complete.
- DynamoDB Local, multi-process fault injection, and full backup/restore checks
  remain to be done.
- Amazon product catalog data is not fetched. Product details shown by the app
  are user-entered or from a user-provided product URL/search.
- The 3D landing page produces a large JavaScript chunk in the production build.

For API contracts see [API_DESIGN.md](../backend/API_DESIGN.md); for component
boundaries and request flows see [SYSTEM_ARCHITECTURE.md](SYSTEM_ARCHITECTURE.md).
