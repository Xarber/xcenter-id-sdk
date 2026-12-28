# Shared sign-in

A sign-in group remembers an eligible account across selected apps. Account Overview can show the choice before a sign-in tap. For example, a user who approved VRLink can choose that account in Maps, while a game plugin and a score tracker use another group. Membership is explicit even for X-Center apps. Apps from the same developer can stay independent.

## Set up the group

1. Verify the developer profile. Register, activate and upload a recognizable icon for each participating app. Each needs its own client ID and approved callback. Local unverified hosting is excluded.
2. Open **Developer Apps → Sign-in groups → New group**. Name the group, turn on its members and save. An app can belong to one group. Remove it from the old group before moving it. Each developer may have up to 30 groups of up to 30 apps, with unique names up to 60 characters.
3. Start the regular SDK sign-in for each app. Keep the system browser session available. Use ASWebAuthenticationSession on iOS, Custom Tabs on Android, and the provider redirect or supported popup on web. Request `openid profile offline_access` for normal long-lived sessions. The hosted Stay signed in switch still controls refresh eligibility.

## Account Overview before sign-in

Render the official Account Overview on the first screen where the user can sign in. Restore this app’s own session first. If it has none, keep the ordinary sign-in button available while the component looks for a recent account choice. On eligible devices it offers **Are you @user?** and **Switch account** before opening any browser.

| Action | Result |
| --- | --- |
| **Link app** | The suggested account has no link to this client. Open X-Center ID for the first consent, group disclosure, permissions and registered return. Start sync only after validating the result. |
| **Use this account** | A link already exists. Exchange the tap in the background. Store this app’s own verified session, refresh the profile in the current card and enable permitted operations. Keep the current screen open throughout. |
| **Switch account** | Open the trusted account chooser. Preserve the existing account until a different account succeeds. |
| **Review access** | The tap expired, the installation has no private proof, access changed, or additional consent is needed. A separate tap opens the normal sign-in flow. Never automatically open a browser after a failed resume. |

The browser fallback can also suggest the account at sign-in. Private app icons appear only to eligible accounts. Tap, focus or hover to see a member’s name. The user must still link each app individually. An app-only QR approval does not remember the initiating computer.

In **Settings → Shared sign-in**, turn off a group to forget suggestions without disconnecting the apps. Re-enabling requires a new approval before the next suggestion. In **Apps**, revoke individual links. In **Devices**, end browser sessions. A membership change or deleting a group invalidates remembered choices.

## Integrating the card

### Websites, PWAs and Node.js

Use the HTML component with `client-id` and a same-origin `start-path`. Allow `frame-src https://id.xcenter.it` in the site’s Content Security Policy. The issuer draws the private suggestion in a restricted frame. The parent must be an HTTPS sibling site whose exact origin is present in the client’s registered callbacks. A different site, missing browser session, or blocked cookies leaves the ordinary sign-in entry point available. Never proxy cookies or create an iframe for credential entry.

See the [Next.js routes and component](../examples/nextjs/README.md). Bind both verbs at the start path. GET calls `oauth.begin({accountChoice})` with the one-time `xid_choice` or `switch`, then follows the usual first-link flow. POST validates the exact origin, JSON content type and `X-XCenter-Action: use-account` header, calls `await oauth.useAccount(selection)`, stores the verified result in the product session and responds with `{profile}` and a fresh HttpOnly session cookie. Keep the receipt and session credentials out of URLs and logs. Listen for `xcenter-account-applied` to refresh product state and start authorized sync. An application using its own sign-in adapter can assign `card.useAccount = async selection => profile` after implementing that same exchange. Never synthesize a profile from a suggestion.

Swift and Kotlin server clients accept `begin(accountChoice, requestAccountHint)` using their language’s named arguments and configured scopes. Use `try await server.useAccount(choice: choice, receipt: receipt)` in Swift or `server.useAccount(choice, receipt)` on a Kotlin worker. Standalone Dart uses `await oauth.useAccount(choice: choice, receipt: receipt, scopes: scopes)`. Restrict this handler to an explicit action from your own site or a bound native client. Do not return or log OAuth credentials in a web response.

### Expo and React Native

Use the managed Account Overview with the normal client ID and sign-in configuration. For the native hint store, add this plugin entry to the Expo app’s `plugins` array in every participating binary. Replace the sample names with your own. Either platform can be omitted.

```json
["@authnjs/expo/app.plugin.cjs", {
  "appleGroup": "com.example.studio.sharedlogin",
  "androidPackages": ["com.example.studio.maps", "com.example.studio.vr"]
}]
```

Rebuild and sign each app with the approved entitlements or signer. Expo Go and JavaScript-only updates cannot add this native capability. The handler `onAuthorized` must consume the code, verify and store the product session, then return the full overview profile or update the controlled profile. Use `onAccountApplied` to resume sync in place. Custom adapters implement `onUseAccount`. For an unsigned app with backend pickup, implement `backend.useAccount(selection, signal)` on its protected backend and return the validated profile. If sharing is unavailable, the ordinary secure sign-in entry point remains. Set `sharedSignIn={false}` to disable discovery in this component.

### SwiftUI, Android and Flutter

Pass `selectAccount` to Account Overview alongside the existing `signIn`. Forward the complete selection to the platform adapter. Persist the returned session privately and update the controlled profile on success. A cancellation leaves the old state intact.

| Platform | Adapter from the selection handler |
| --- | --- |
| SwiftUI | `try await browser.signIn(using: client, scopes: scopes, selection: item)` |
| Android Compose | `browser.signIn(client, scopes, selection)` |
| Flutter on iOS, macOS or Android | `await oauth.signIn(scopes: scopes, selection: item)` |

For Apple platforms, configure Keychain Sharing in the signed targets. Keep the private group `$(AppIdentifierPrefix)$(PRODUCT_BUNDLE_IDENTIFIER)` first and append a dedicated group such as `$(AppIdentifierPrefix)com.example.studio.sharedlogin`. Set `XCenterIDPrivateAccessGroup` and `XCenterIDHintAccessGroup` in Info.plist to those respective expanded values. Each portal group needs its own sharing group. A first link still uses ASWebAuthenticationSession on iOS.

For Android, all members must share a signing identity. In each manifest declare the other packages in `<queries>`, and inside `<application>` add the provider and complete package allowlist. Include your own package. Each app checks the other’s identity. Use Custom Tabs for interactive sign-in.

```xml
<meta-data android:name="it.xcenter.id.HINT_PEERS"
    android:value="com.example.studio.maps,com.example.studio.vr" />
<provider android:name="it.xcenter.id.hints.AccountHintProvider"
    android:authorities="${applicationId}.xcenter.account"
    android:exported="true" android:grantUriPermissions="false" />
```

### Data boundaries and failure handling

Only an opaque, expiring suggestion reference crosses the approved native boundary. It can reveal a username within the group. Treat it as private. Keep each client’s installation proof, access and refresh tokens, cookies, PKCE verifier and product session isolated. Never use a shared directory or copy a sibling’s credentials. Native hints require a successful group sign-in with a compatible build. A fresh public-client installation must first prove its own callback. A server client authenticates at the token endpoint. No new permission is required.

The server checks the current browser session, both apps, the group and the original grants again at exchange. Expiry, disabled sharing or revocation fails closed. Request new or sensitive permissions through explicit review. Never retry a receipt or enable sync from a name, group label or unverified hint. Map accounts by verified issuer and subject.

## Client contract

The optional `xcenter_sign_in_group` string in validated UserInfo describes the requesting app’s group. It exposes neither other members nor the user’s preference. A client may display it as plain text with `getSignInGroup(identity)`. Missing, invalid and legacy values yield no label. Changing a label is not an account change. With the verified result for this app:

| Client | Read the optional label |
| --- | --- |
| JavaScript, TypeScript, Expo or web | Import `getSignInGroup` from `@xcenter-id/client` and call `getSignInGroup(result.identity)` |
| Node.js | Import it from `@xcenter-id/server` and pass the subject-checked UserInfo |
| Swift | `import XCenterID` then `getSignInGroup(result.identity)` |
| Android or Kotlin server | `import it.xcenter.id.getSignInGroup` then `getSignInGroup(result.profile)` |
| Flutter or Dart server | Import the main library and use `getSignInGroup(result.identity)` |

Test with two accounts, two separate same-owner groups, an ungrouped app and a different developer. Verify opt-out, cancellation, re-linking after revocation, expired sessions, private registrations and membership changes. Use separate private token stores. No application may make authorization decisions from this claim. [Examples for each language](https://id.xcenter.it/docs/sdk/sign-in-groups).
