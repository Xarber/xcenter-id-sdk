# Secure browser, sessions and account overview

## Open the secure sign-in browser

On signed iOS and Android apps, prefer the platform’s authentication browser. With Expo, use `RegisteredAppSignIn` or `authorizeNative` to open the system authentication session and use the exact registered HTTPS app return. On platforms that display “App wants to use id.xcenter.it to sign in,” keep that system prompt. Complete the handshake with Authorization Code and S256 PKCE after the browser returns. For products that cannot claim an app URL, use the [backend browser handoff](integration.md#unsigned-apps-and-clients-without-an-app-callback). Use a top-level authorization redirect for web. Keep passkeys, passwords, and verification codes on the issuer’s own pages. [OAuth for native apps](https://www.rfc-editor.org/rfc/rfc8252.html)

## Keep the user signed in

1. Discover `refresh_token` in `grant_types_supported` and `offline_access` in `scopes_supported`. Request `offline_access` by default for ordinary account sign-in. Omit it for intentionally short sessions or when secure renewal is unavailable. Use `prompt=consent` when asking the user to grant or revisit the hosted choice. X-Center ID provides the **Stay signed in** toggle, so skip any duplicate question in the product. A successful callback without a refresh token starts a short session that ends by the issuer access token’s expiry.
2. Store the issuer’s refresh token and access token on the confidential backend. For public native clients that own their exchange, use OS-backed secure storage. Scope credentials by issuer, exact client and signed-in account. A web browser should get only a separate, secure HTTP-only product session cookie.
3. Use the SDK session-token source and secure storage adapter for supported stacks. For a renewable session, issue a separate product session with a matching 14-day idle deadline. A valid issuer access token lasts 10 minutes. Refresh on foreground or before authenticated work when less than 60 seconds remain. Use one in-flight refresh per session. For a replicated backend, serialize by session in shared storage. Avoid timers that refresh while the product is idle.
4. Use the SDK refresh helper. At the protocol level it sends `grant_type=refresh_token` and `refresh_token` to the discovered token endpoint. Use the same registered client authentication as the code exchange. Atomically replace the consumed refresh token and its access token, and advance the product idle deadline by 14 days. Guard against a completed response writing over a newer account or a signed-out session. A setup that shares issuer credentials across multiple browser tabs must coordinate the request through the backend.
5. When the issuer returns `email_reauthorization_required` in the OAuth error description, retain credentials and pause protected requests. For a definitive expired or revoked grant, clear provider credentials and offer the secure browser again. Never automatically retry the same refresh token after an uncertain response. A reused consumed token can revoke the whole issuer grant. Stop refreshing when the user signs out or unlinks. Keep the product's local data accessible where supported while offline. [OAuth refresh token protection](https://www.rfc-editor.org/rfc/rfc9700.html#section-4.14)

## Build the account screen

Every supported user-facing integration must mount the official AccountOverview. Use `AccountOverview` from `@authnjs/expo/account-overview` for React Native and the [matching framework component](frameworks.md) elsewhere. It is available in this repository’s [Expo package](https://github.com/Xarber/xcenter-id-sdk/tree/main/packages/expo). Each app supplies validated profile data and controls that make sense for that product.

- Lead with one rounded, softly tinted account card. Use the X-Center ID mark, circular profile photo, name and username with a strong size hierarchy. Place personal verification and administrator badges in a distinct line. Render compact icons with accessible names wherever only an inline indicator fits.
- Populate the profile from actual SDK UserInfo validated against the session subject. Map `preferred_username` to the handle, join `given_name` and `family_name` for the full name (fall back to the provider's `name`), and fetch the protected avatar using the SDK when `picture` is present. Pass a valid platform-specific image source rather than an uncredentialed issuer URL. Account photo fallback works when absent or genuinely unavailable; retry transient errors and update the displayed profile on session restoration, foreground/profile refresh and account changes. Clear stale images and profile data on logout.
- Place **every** product-owned X-Center ID sync setting inside the AccountOverview **Manage account & data** sheet/panel using its settings content and sync controls. This includes sync toggles, data categories, conflict or status controls, manual sync and cloud backup/restore where applicable. Use the same account-scoped state that drives the backend or sync worker. Do not use the settings slot merely as a shortcut to a separate sync settings page, and do not duplicate the controls outside the overview.
- Preserve the built-in dashboard, Manage app and sign-out actions. Fetch avatars through the SDK with bearer authorization restricted to the configured issuer; use a safe local image, Blob URL or authenticated product avatar route. Revoke temporary image URLs and clear account-scoped caches on logout. See [framework mapping](frameworks.md).
- Match X-Center ID’s light and dark appearance, rounded surfaces, blue accents, restrained typography, accessible labels and quiet press feedback. Use the same hierarchy on other stacks. Keep narrative explanations for screens where a decision needs them.

## Expo component specifications

Use the current [Expo package](https://github.com/Xarber/xcenter-id-sdk/tree/main/packages/expo) and check its peer dependencies against the target app.

### RegisteredAppSignIn

Import from `@authnjs/expo/registered-signin`. Pass the activated native registration’s `clientId`, its exact verified HTTPS `redirectUri`, and `onAuthorized`. The handler receives `code`, `verifier`, `nonce`, and `redirectUri` after the secure system browser returns. Bind exchange to the original sign-in attempt and validate the ID token before saving a product session. The component handles loading, cancellation and sign-in errors.

Optional `scopes` request the app’s capabilities, `nonce` supplies a pre-created transaction nonce, and `promptConsent` reopens consent. The helper automatically requests consent when `offline_access` is present.

```tsx
<RegisteredAppSignIn
  clientId={registration.clientId}
  redirectUri={registration.redirectUri}
  nonce={signInAttempt.nonce}
  scopes={['openid', 'offline_access']}
  onAuthorized={finishVerifiedSignIn}
/>
```

### AccountOverview

**Required integration.** Mount one `AccountOverview` at the top of Settings. Reuse it for account entry and management. Pass `profile={null}` while signed out. Supply `signIn` with the registered app's HTTPS callback and `onAuthorized` code exchange handler to use the secure system browser. Use the platform-specific managed options below or supply `onSignIn` to connect an existing product-owned session adapter that uses the official SDK. The host validates, persists and clears its product session. Set the controlled profile after sign-in. The component switches from the branded sign-in banner to the profile in the same space.

**Manage account & data** opens a detail sheet with **Open dashboard**, **Manage app**, and the small red **Sign out** action. Provide `clientId` if it is absent from `signIn` and implement `onSignOut` with your session cleanup. Reuse those actions in the overview. `settings` and `syncOptions` add host-specific details in the sheet. Use the built-in detail sheet; do not use `onOpenSettings` or `onManageAccount` to move account-sync controls outside it unless the user explicitly approves the alternative.

```tsx
<AccountOverview
  profile={profile ? {
    name: [profile.given_name, profile.family_name].filter(Boolean).join(' ') || profile.name,
    username: profile.preferred_username,
    photo: authenticatedAvatarSource,
  } : null}
  signIn={{ clientId, redirectUri, onAuthorized: finishVerifiedSignIn }}
  onSignOut={clearProductSession}
  syncOptions={[
    { id: 'preferences', label: 'Sync preferences', enabled: syncEnabled, onChange: saveSyncPreference },
  ]}
/>
```


Verify the example uses the real validated UserInfo, guaranteed username/full name and a loaded image source from the signed-in account. After restoring a session, verify the same fields reappear and that all actual sync settings are reachable inside the sheet, persist after closing it, and change the real sync behavior. Test a photo-bearing account, a missing photo, sign-out and switching accounts.

#### Managed sign-in and closing the browser

- **iOS with a registered app link.** `signIn` uses Expo AuthSession, backed by Apple’s `ASWebAuthenticationSession`. Use an associated-domain HTTPS callback on iOS 17.4 or newer. The OS dismisses the sheet when it receives the matching callback. The SDK checks the exact callback and state, then invokes `onAuthorized`. Verify and persist the session before rendering the profile.
- **iOS without an app callback.** Supply `iosBackendSignIn.begin(signal)`. It returns an HTTPS `url` and `complete(signal)`. Run the proof-bound backend pickup in `complete`, validate and persist the product session, and resolve only after success. The SDK opens and dismisses `ASWebAuthenticationSession` automatically. Implement a short timeout and honor the abort signal so closing the sheet stops polling.
- **Android.** `signIn` uses the system Custom Tab via Expo AuthSession and finishes through the exact registered Android App Link. Keep PKCE and state checks.
- **Web.** Supply `webSignIn={{ startPath: '/sign-in/xcenter' }}`. The overview navigates to a same-origin HTTPS backend start route. Complete OIDC on the backend, create the product session, and redirect to Settings so the same overview shows the profile. This works when browsers block pop-ups. If your existing web implementation uses an auth pop-up, complete it from the verified same-origin callback and close it after it hands control back to the signed-in page.
- **Host sign-in adapter.** `onSignIn` overrides managed sign-in to support a product-owned transaction or backend handoff. Use the official SDK for supported operations and follow the skill exception rule for any custom protocol implementation. On iOS use `ASWebAuthenticationSession` directly or an API verified to use it, such as Expo's `openAuthSessionAsync`. Finish and dismiss automatically. Use supported system authentication surfaces throughout, keeping issuer and product credentials out of untrusted browser messages and URLs.

## Recovering a connection that needs an eligible email

Call `userClient.connectionStatus()` on each Account Overview entry and on foreground. It returns `active` or `email_reauthorization_required`. An expired or revoked session and transport errors still propagate normally. On Node.js, use `oidc.connectionStatus(accessToken, subject)` with the subject previously validated for the app's session. When credentials are behind your app backend, expose only the status through your own authenticated session endpoint. Use `getAccountIssue(error)` to recognize the same issue on UserInfo or token refresh.

Give Expo Account Overview a `checkConnection` callback or a full `accountClient`. For the web component set `checkConnection` to a callback. The component checks on entry, on foreground and once per minute while active. Set `accountIssue` directly when the app already owns the status. Swift, Kotlin and Flutter integrations call `connectionStatus()` on their data client and pass the result to Account Overview. The Reauthorize action runs the existing secure sign-in handler.

On `email_reauthorization_required`, keep the product session, last known non-sensitive profile and saved credentials. Pause protected data requests and hide the protected avatar. Resume and reload the avatar once the status is active. The app can regain access if the developer relaxes the restriction or the same address is verified again on the same account. If the user authorizes a different email, validate issuer and subject before updating the existing identity and credentials. Use the normal sign-out flow for deliberate disconnects and handle definitive grant expiration separately.
