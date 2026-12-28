# Shared sign-in

A sign-in group remembers an account choice in the X-Center ID system browser. For example, a user who approved VRLink can choose that account in Maps, while a game plugin and a score tracker use another group. Membership is explicit even for X-Center apps. Apps from the same developer can stay independent.

## Set up the group

1. Verify the developer profile. Register, activate and upload a recognizable icon for each participating app. Each needs its own client ID and approved callback. Local unverified hosting is excluded.
2. Open **Developer Apps → Sign-in groups → New group**. Name the group, turn on its members and save. An app can belong to one group. Remove it from the old group before moving it. Each developer may have up to 30 groups of up to 30 apps, with unique names up to 60 characters.
3. Start the regular SDK sign-in for each app. Keep the system browser session available. Use ASWebAuthenticationSession on iOS, Custom Tabs on Android, and the provider redirect or supported popup on web. Request `openid profile offline_access` for normal long-lived sessions. The hosted Stay signed in switch still controls refresh eligibility.

## What users see

The first app needs its usual approval. When another group member starts sign-in in the same browser, the provider can ask **Are you @user?**. Choose **Use this account** or **Switch account**. Tap, focus or hover over another app’s icon to see its name. Private apps only appear to people who may use them. The list shows group members even when the user has not yet linked them.

Account selection alone grants nothing. Review the first link and any additional permissions separately. For an existing link, confirm sign-in without re-linking. Cancel returns the registered denial result. An expired session, private window, a missing or revoked source grant, or a different browser can require independent sign-in. Device-code approval does not remember the initiating computer as a group login.

In **Settings → Shared sign-in**, turn a group off to forget its suggestions across the account. This leaves other groups, app links and existing sessions intact. Turning it on permits future approvals to remember a new choice. Use Apps to revoke a link. Use Devices to end a browser session. Deleting a developer group stops sharing without unlinking individual apps.

## Client contract

There is no group scope, switch in the SDK, shared directory or token export. Each app must run its own state, nonce, PKCE and exact registered callback checks, validate the issuer and subject, and store its tokens privately. Never use a group label, email or username as a user key. Never send another app’s tokens, PKCE verifier or browser cookies to the client.

The optional `xcenter_sign_in_group` string in validated UserInfo describes the requesting app’s group. It exposes neither other members nor the user’s preference. A client may display it as plain text with `getSignInGroup(identity)`. Missing, invalid and legacy values yield no label. Changing a label is not an account change. With the verified result for this app:

| Client | Read the optional label |
| --- | --- |
| JavaScript, TypeScript, Expo or web | Import `getSignInGroup` from `@xcenter-id/client` and call `getSignInGroup(result.identity)` |
| Node.js | Import it from `@xcenter-id/server` and pass the subject-checked UserInfo |
| Swift | `import XCenterID` then `getSignInGroup(result.identity)` |
| Android or Kotlin server | `import it.xcenter.id.getSignInGroup` then `getSignInGroup(result.profile)` |
| Flutter or Dart server | Import the main library and use `getSignInGroup(result.identity)` |

Test with two accounts, two separate same-owner groups, an ungrouped app and a different developer. Verify opt-out, cancellation, re-linking after revocation, expired sessions, private registrations and membership changes. Use separate private token stores. No application may make authorization decisions from this claim. [Examples for each language](https://id.xcenter.it/docs/sdk/sign-in-groups).
