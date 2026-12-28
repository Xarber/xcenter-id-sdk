# Changelog

## Account Overview · 28 December 2026

Client and Node 0.11.0, Web 0.12.0, Expo 0.13.0, Flutter 0.7.0, Kotlin and Dart server 0.5.0. Use the same source revision for Swift and Android.

- [Shared sign-in](docs/SIGN_IN_GROUPS.md) can suggest an account before sign-in. **Link app** opens first-time permission review. **Use this account** restores an eligible existing link without navigation. **Switch account** opens the account chooser.
- Connect the same-origin POST handler on web or configure the protected native hint store. A failed resume waits for a separate review tap.

## X-Center ID 1.17.0 compatibility · 28 December 2026

Client and Node 0.10.0, Web 0.11.0, Expo 0.12.0, Flutter 0.6.0, Kotlin and Dart server 0.4.0.

- [Shared sign-in](docs/SIGN_IN_GROUPS.md) works through the existing provider browser. Display the optional group name with `getSignInGroup` across all adapters. No shared session storage or new permission is required.

## X-Center ID 1.15.0 compatibility · 26 December 2026

**Source packages** · Client and Node.js 0.9.0, Web 0.10.0, Expo 0.11.0, Dart server and Kotlin server 0.3.0, Flutter 0.5.0. Use the same reviewed Git revision for Swift and Android.

- Work with [app folders and libraries](docs/APP_CONTAINER_FILES.md), including individually writable files and grants for a folder or the root. Preserve the visibility and editing restrictions returned by the provider.
- Request [tracked items](docs/TRACKED_ITEMS.md) and history using separate own-app, selected source and account-wide grants.

- Identify task, event and contact collections by the optional DAV `component` field. [Use a shared reminders list](docs/DAV.md#reminders).
- Request library, calendar and contact scopes with the same sign-in clients used for tracked items. See [permission selection](docs/CONFIGURATION.md#choose-permissions).
- Select tracked item sources and updates under Permissions in X-Center ID. Existing approvals remain valid.
- See [extended contact and event data](docs/DAV.md#extended-contacts-and-calendar-events) for labelled methods, photo handling and reminder round trips.

## Account connection recovery

- Account Overview shows an email eligibility warning and opens the registered sign-in flow for reauthorization.
- JavaScript, Node.js, Swift, Kotlin and Dart expose the recoverable status so apps can retain their session while protected access is paused.

## App container file APIs

- JavaScript client, server and web 0.5.0 and Expo 0.7.0 expose resumable uploads and access to files in a registered app’s own namespace.
- Swift, Kotlin and Dart provide matching transfer, download, visibility and list operations. Verified service adapters have their own private file namespace.
- Ordinary account folder rows return the size of committed files in their subtree.

## 0.4.0 · 2026-11-26

- Added quota-based resumable uploads and shared signaling for verified apps.
- Added delegated account overview and settings for trusted apps with explicit user consent.

## 0.3.0 · 2026-11-25

- Added public OAuth exchange, signed identity validation and token rotation for registered browser and native apps.
- Added Swift, Kotlin/JVM and standalone Dart backend clients for confidential OAuth, device approval and service storage.
- Configure clients through explicit values, environment variables or `xid.json`. Frontend configuration accepts public settings only.

## 0.2.0 · 2026-11-25

- Added public and user-authorized API clients for plain JavaScript, Expo, Swift, Kotlin and Flutter.
- Added a Node.js service database client, safe session refresh helper, device authorization and a saved-place migration client.
- Documented requests, writes, file operations and authorization boundaries.

## 0.1.0 · 2026-11-20

- Separate public SDK source for web and server, SwiftUI, Android Compose, Flutter and a Next.js/Vercel example.
- Includes the Expo SDK at 0.3.0 with managed browser sign-in and account overview.
- Publishes setup guidance for registered callbacks, backend pickup, profile, email, permissions, friends and storage.
