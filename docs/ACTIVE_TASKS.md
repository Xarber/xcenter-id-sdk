# Active SDK tasks

## Complete X-Center ID SDK

The request is to extend the existing SDK for every framework with an Account Overview implementation. Cover supported requests and writes in addition to sign-in and account UI. Include plain JavaScript for browsers, plain Node.js independent of React and Next.js, and clearly separated server clients for backend services. Preserve existing component and sign-in exports.

| ID | State | Work and acceptance criteria |
| --- | --- | --- |
| SDK-001 | Verified | Build an endpoint-and-scope coverage matrix against the live provider source and existing packages. Record schemas, pagination, binary transfer, OAuth and backend credentials, supported CORS, and dashboard-only boundaries. Mark legacy interfaces separately. Use the matrix as the testable definition of completeness. |
| SDK-002 | Verified | Extend browser JavaScript/HTML and Expo with delegated operations. Extend the existing Node.js package with distinct user, public, and service clients and complete OIDC lifecycle helpers. Keep Next.js/Vercel as a sample adapter. Check credential isolation, refresh serialization, error mapping, revision preconditions and abortable uploads. |
| SDK-003 | Verified | Implement the equivalent allowed surfaces in Swift, Kotlin and Dart, using platform-appropriate transport and OIDC integrations. Keep backend secrets out of mobile targets and avoid duplicating existing managed sign-in flows. Check supported toolchains before committing to verification. |
| SDK-004 | Verified | Add runnable quickstarts and method references, update the integration skill in both repositories, and verify all advertised operations against isolated provider fixtures. Record browser, Node and native verification separately. Prepare version metadata and integrate through the SDK's established branches. |

Start with identity discovery, authorization, token exchange and renewal, revocation and device approval; UserInfo, avatar and friends; public profiles; application data CRUD, collection pagination, revision conflicts, recipient sharing and consented cross-app reads; and delegated account files, folders and incoming shares. Confirm exact routes from the current provider before implementing. Cover service-owned storage with verified-app backend keys. Link to the hosted management flows for app registration, verification, consent, account management, mailbox and administration where the provider requires first-party authentication. A service key or relying-party token must never act as an account dashboard session.

### 24 November 2026 usage checkpoint

The local public SDK checkout and its `testing` branch were verified. Existing packages cover HTML/Web Components, Expo, Swift, Kotlin, Flutter, and a Node OIDC adapter with a Next.js example. No SDK implementation, build or release began. The weekly window had 23% remaining, below the 35% threshold, and no reset credits. The reset is 30 November at 11:09:58 CET. The five-hour window had 91% remaining and resets 25 November at 01:22:16 CET. The previous override covered the provider's 0.16.0 batch. Recheck usage before resuming. The weekly threshold drops to 20% on 25 November at 11:09:58 CET.

Exact next action: complete SDK-001 against the current checkout of the X-Center ID provider, starting with `services/api/account-web.mjs`, `oidc.mjs`, `application-data.mjs` and `account-files.mjs`, and compare their route contracts with the existing SDK's web, server and native entry points.


### 25 November implementation

The [endpoint and scope matrix](DATA_CLIENTS.md) was validated against the provider and its public discovery document. The JavaScript, Expo, Node.js, Swift, Kotlin and Dart clients are implemented. Node tests cover credential isolation, mutation preconditions, binary downloads and refresh serialization. The plain Node.js quickstart reached the live discovery endpoint. Swift data-client source type-checks locally. The local Xcode app is incomplete and cannot supply the simulator build. Kotlin and Flutter require their remote toolchains. Browser file and public-profile CORS changes are present in the provider source and need a provider deployment before a third-party browser can rely on them directly.

Node and Chromium tests passed, including a plain browser record write and the unchanged Account Overview flow. Source package dry runs for client, server, Web Components and Expo passed. The next check is the SDK GitHub quality workflow on the same source, then any fixes identified by platform tests.

The [SDK quality run](https://github.com/Xarber/xcenter-id-sdk/actions/runs/45635778866) passed web, Swift, Android and Flutter for source commit `688866b`. TypeScript declarations and the Expo re-export passed a strict local check. Local Swift data source type-checking passed. The local full build lacked the SwiftUI macro plug-in in Command Line Tools, and the complete macOS/iOS build passed with Xcode on CI. Provider-side isolated tests and Chromium passed callback approval and credential claiming. Installed-device execution and provider deployment are outside this source verification.


### Full platform parity follow-up

| ID | State | Work |
| --- | --- | --- |
| SDK-005 | Verified | Re-audited the production provider and all SDK entry points. [API coverage](API_COVERAGE.md) records the differences, and the JavaScript request test covers all the available operations. |
| SDK-006 | Verified | Add standalone server packages for Swift, JVM Kotlin and Dart. Cover confidential auth, token rotation, device authorization, service records and legacy migration while keeping server credentials out of native and web bundles. |
| SDK-007 | Implemented | Add native public-client OAuth exchange and renewal where supported, and verify authenticated data methods with a shared synthetic provider fixture on each target. Keep the existing product-backend handoff available. |
| SDK-008 | Verified | Configuration accepts explicit options, environment mappings and public or private `xid.json` according to the runtime. Tests cover precedence, rejection of secrets in public settings and a missing explicit file. |

The [SDK quality run](https://github.com/Xarber/xcenter-id-sdk/actions/runs/45645817756) passed all four jobs for `61f2d07`. It covers Chromium and Node, SwiftPM and the iOS Simulator compile, Android and JVM builds, and Flutter and standalone Dart analysis and tests. The earlier run identified a Dart language-level regression in the shared file client. The correction preserves the package's supported language floor, and the replacement run passed.

Strict Expo and JavaScript declarations, installed Node source packages, and locally signed Swift and Kotlin callback and refresh fixtures passed. CI verified the UADS manifest. Physical-device browser return and live authenticated native API writes remain open under SDK-007. The source release uses the existing production issuer. Live discovery and cross-origin token preflight passed, and the provider requires no rollout for the SDK changes.

- **SDK-ACCOUNT-RECOVERY — Implemented.** Detect and display recoverable provider email restrictions in Account Overview. Keep the existing host session, recheck status on foreground, and document the recoverable error for all SDKs. Nineteen Node.js tests passed, including the Chrome Account Overview warning and recovery. The local Swift toolchain could parse the changed files, but its SwiftUI macro plugin was unavailable for a full build. Remote Swift, Android and Flutter checks remain pending.

### 23 December 2026 · Permission parity with the provider

AUTHN-362 · Implemented on testing. The sign-in clients now recognize all 12 library-management scopes and the 4 Calendar and Contacts scopes alongside the 5 existing tracked item scopes. The Node and Expo clients use the browser client's list. Incoming and outgoing item access is managed in Permissions. SDK methods are unchanged. Dependency-free source comparison covers Swift, Kotlin and Dart alongside the JavaScript declarations. The 23 SDK tests passed with installed Node 24, Chrome, Playwright and OpenID Client. Swift syntax passed. No device OAuth result or package publication is implied.

AUTHN-363 · 23 December 2026. Documented the complete DAV document contract including contact labels, photos, extended event metadata and custom fields. Raw resource operations stay compatible across SDKs. The JavaScript replacement regression test and all 24 SDK tests passed. Real iOS contact and calendar synchronization remains unverified.

### 26 December 2026 · Reminders in Calendar

AUTHN-367 · Implemented on testing. The delegated collection response optionally advertises VEVENT, VTODO or VCARD. Use the existing raw document SDK methods in every language and require a separate grant for tasks. The [guide](DAV.md#reminders), TypeScript declaration and integration instructions include the new field. All 22 non-browser Node data, mail, OAuth and URL tests passed in a disposable copy using existing OpenID Client 6.9.0. The provider's synthetic Foundation client also exchanged VTODO resources with its dashboard. Real iPhone task round trips require the provider update.

### 26 December 2026 · Provider 1.15.0 source release

SDK-015 / AUTHN-341 · In Progress. Reconcile source versions and versioned client references with the changes since `9b7af00`. Local Node 24 and Chrome on macOS passed all 25 cases including three browser exercises with the dependency versions from the lockfile. The SDK [beta review](https://github.com/Xarber/xcenter-id-sdk/pull/1) requires a passing platform matrix and the matching 1.15.0 issuer. Verify the served API and guides before promoting reviewed source to beta and main. No new package registry or mobile distribution is involved. Real mobile sign-in and calendar-account round trips require installed client access.

### 26 December 2026 · Return from app authorization

AUTHN-371 · Implemented on testing. The public browser client distinguishes a verified denial from a broken callback. Expo returns null, and the managed account entry and standalone button offer an optional onCancel. See [the return contract](CONFIGURATION.md#canceling-sign-in). All 23 Node tests passed with the installed openid-client 6.9.0 in an isolated copy. The affected Expo entry points passed strict TypeScript against the dashboard dependencies. Physical authentication sheets and published app integrations remain unverified.

### 28 December 2026 · Developer-defined shared sign-in

AUTHN-379 · Implemented. Pair with the provider's sign-in groups. Support its registered client and per-account settings contracts across maintained SDKs. Keep choices, group disclosure and first-link consent in trusted X-Center ID UI. Preserve per-client tokens and existing grants. Document separate groups for one developer, group membership changes, opt-out, cancellation, reauthentication and ordinary independent sign-in in SDK guides and the integration skill. Test cross-group isolation and unchanged ungrouped clients. See [sign-in groups](SIGN_IN_GROUPS.md). SDK tests and Swift compilation passed. Physical authentication still requires participating apps and a device.

**Usage checkpoint · 28 December 2026, 19:36 UTC.** At intake 18% weekly usage remained, with zero reset credits and a reset at 4 January 2027, 00:05:22 UTC. UADS §0 specifies a 55% floor in this window. Five-hour usage and reset unavailable. Queue changes only. On resumption, first trace issuer session selection and registered client ownership for AUTHN-379. Implementation, functional testing and the paired release remain pending.

### AUTHN-382 · Implemented · 28 December 2026

Show an eligible same-group account inside the signed-out Account Overview on a sibling app’s first launch. Reuse trusted device or browser state without sharing OAuth credentials. Require separate first links and permission changes. Keep ordinary sign-in if eligibility or protected sharing is unavailable. Test real component rendering and issuer handoff with synthetic identities, document setup in the SDK and integration guide and present screenshots for review before push.

**AUTHN-383 · Implemented.** Apply unchanged linked accounts directly in the current screen. Use **Link app** for first links. Test client-specific proof and profile handoff without navigation. Preserve explicit permission review.

28 December verification for AUTHN-382 and AUTHN-383. The user approved the pre-sign-in design. Chrome exercised linked and unlinked cards, switching, stale authorization and an in-place profile update. Node 24 passed all 32 tests, including the session-bound avatar route. The runtime dependency audit found no advisories. A separate local issuer exercise verified public and confidential code exchanges, a new product cookie, no redirect, rejected replay and protected app scope. Swift and the JVM server compiled, Expo types and plugin introspection passed. See [integration instructions](SIGN_IN_GROUPS.md) and [the trust boundary](SECURITY.md). Verify signed-device discovery with two actual participating apps after the developer chooses memberships. Keep native runtime and OS-level sharing evidence separate from compilation.
