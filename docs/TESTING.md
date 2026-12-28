# Verification

Run `npm ci` and `npm test` at the root. Node tests cover callback identity and safe browser URLs. Swift syntax and package manifest checks can run without an iOS simulator. The SDK quality workflow builds Swift for an iOS simulator destination, compiles the Android library and analyzes/tests Flutter.

For real integration use an isolated user and a developer registration. Test signed-out banner, canceled sign-in, exact callback with valid state and verifier, wrong callback, expired transaction, role/auth isolation, successful profile and sign-out, unlinking, access removal and settings persistence. Test device-level browser return and auto-dismiss separately on Apple and Android hardware. A compile check alone does not establish device sign-in or validate a host product's callback configuration.

Data-client regression checks exercise scope separation, immutable revision headers, path validation, public requests without credentials, binary file handling and serialized refresh. They run from the root with `node --test tests/data.test.js`. Use the SDK workflow for Swift, Android, and Dart platform builds.

### Shared sign-in · 28 December 2026

The 1.17.0 integration batch passed 28 Node 24 tests, including browser checks in headless Chrome with isolated fixtures and display-only group parsing across the client, web and Node entry points. Swift package compilation completed for XCenterID and XCenterIDServer on macOS. Verify Android and Flutter builds separately. The API tests cover actual issuer interactions with isolated sessions. Physical device cookie reuse, user opt-out on installed apps and native callback switching still need participating registrations. The SDK cannot force browsers to retain a session.
