# Choose an account component

Use the [standalone public SDK](https://github.com/Xarber/xcenter-id-sdk). Pin the tested source revision in the product. Verify the framework and package versions already used by the product. Keep the existing route and settings behavior. The official SDK and AccountOverview are mandatory for supported user-facing apps. Mount one signed-in/signed-out account entry at the top of Settings. See the exception rule in [the skill](../SKILL.md).

| Existing stack | Source and adapter |
| --- | --- |
| Expo / React Native | [Expo](https://github.com/Xarber/xcenter-id-sdk/tree/main/packages/expo). Use the managed AccountOverview and optional sync controls. For signed iOS use the verified HTTPS ASWebAuthenticationSession flow. For unsigned iOS use the proof-bound backend adapter and close the browser only after saving the validated product session. |
| Native Apple | [SwiftUI](https://github.com/Xarber/xcenter-id-sdk/tree/main/packages/swift). Add the Swift package product XCenterID and mount AccountOverview. Use BrowserSignIn with exact HTTPS callback on supported OS versions, or use its ASWebAuthenticationSession pickup adapter with the product backend for unsigned clients. |
| Native Android | [Kotlin and Compose](https://github.com/Xarber/xcenter-id-sdk/tree/main/packages/android). Mount AccountOverview and use the Auth Tab adapter and a verified Android App Link. Supply a system-browser backend pickup adapter if the app cannot claim a link. |
| Flutter | [Flutter package](https://github.com/Xarber/xcenter-id-sdk/tree/main/packages/flutter). Add the Git/path dependency, mount AccountOverview, and bind its browser adapter on supported native platforms. Use the host's same-origin backend flow on web or a platform adapter for callback-free native builds. |
| Plain HTML, Vue, Angular, Svelte or Lit | [Web Component](https://github.com/Xarber/xcenter-id-sdk/tree/main/packages/web). Use the `xcenter-account-overview` element, DOM properties and settings slot. Bind a same-origin HTTPS backend sign-in start path. |
| React / Next.js, including Vercel | [Client account card and App Router routes](https://github.com/Xarber/xcenter-id-sdk/tree/main/examples/nextjs). Use the supplied AccountCard or official Web Component and the Node server SDK. Keep the client secret, token exchange, durable browser transaction store and refresh backend-only. Register the canonical deployment origin and exact callback. |
| Node.js services (including Next.js backends) | [Server SDK](https://github.com/Xarber/xcenter-id-sdk/tree/main/packages/server) and [client SDK](https://github.com/Xarber/xcenter-id-sdk/tree/main/packages/client) for delegated user data. Use the server SDK for confidential OAuth and verified service storage. |
| Swift, Kotlin/JVM and Dart services | Use the server products in [Swift](https://github.com/Xarber/xcenter-id-sdk/tree/main/packages/swift), [Kotlin](https://github.com/Xarber/xcenter-id-sdk/tree/main/packages/kotlin-server) or [Dart](https://github.com/Xarber/xcenter-id-sdk/tree/main/packages/dart-server). Configure them from the [SDK guide](https://github.com/Xarber/xcenter-id-sdk/blob/main/docs/CONFIGURATION.md). |
| Unsupported backends and frameworks | Only for documented SDK gaps, use the [OpenID Connect guide](https://github.com/Xarber/xcenter-id-sdk/blob/main/docs/integration.md) using a version-compatible OIDC library and the provider's supported endpoints. |

After validating UserInfo against the signed-in subject, map `preferred_username` to `username`, combine `given_name` and `family_name` into the component's `name` (using the provider's full `name` if separate claims are unavailable), and fetch the real avatar whenever `picture` is present using the SDK's authenticated avatar operation. Use the platform image adapter below. Keep bearer tokens out of URLs.

| Component | Profile picture and settings integration |
| --- | --- |
| Expo | `profile.photo` is an ImageSourcePropType; use the SDK avatar bytes as a safe image source or an authenticated request scoped to the issuer. Use `syncOptions` and `settings` inside the detail sheet. |
| SwiftUI | Pass the provider's full name and handle to `OverviewProfile` and a securely retrieved, account-scoped image URL to `picture`. Render all account-sync controls in the trailing settings ViewBuilder. |
| Kotlin / Compose | Pass the full name and handle and a securely retrieved account-scoped Uri to `OverviewProfile.picture`. Put all account-sync controls in the trailing settings composable. |
| Flutter | Pass the full name and handle and an authenticated image provider (e.g. decoded SDK bytes via MemoryImage) to `OverviewProfile.avatar`, or a safe account-scoped `picture` URI. Supply all account-sync controls to `settings`. |
| Web / React / Next.js | Pass the full name, handle and safe `profile.picture` (e.g. a Blob URL for SDK-fetched bytes or an authenticated same-origin avatar route). Use the `syncOptions` property and `slot="settings"`, or the provided React AccountCard's children. |

All controls for syncing with X-Center ID belong inside Manage account & data, including app-specific toggles, status and manual sync or backup actions. The parent account settings screen mounts the overview once. Persist settings per verified account, enforce them in the sync implementation, and refresh identity and preferences when the session changes. Preserve the SDK's dashboard, linked-app and sign-out actions.

Check the [SDK testing status](https://github.com/Xarber/xcenter-id-sdk/blob/main/docs/TESTING.md) and test the actual integration on your target device or browser. A package's build does not establish app registration, callback ownership or working sign-in.
