# Tracked items

On Home, open **Tracked items**. Add an item manually or connect an app that reports updates. Select an item to edit its details, review earlier updates, share with a friend or configure alerts. A location is a reported observation. This feature never starts continuous device tracking.

## App access

Use a signed-in user token. Request the narrowest applicable permissions during authorization.

| Permission | What it allows |
| --- | --- |
| `tracked_own` | Create, read and update the calling app’s items in this account. |
| `tracked_read` | Read current and historical details for individually approved sources. |
| `tracked_write` | Update approved sources with `tracked_read` and per-source write approval. |
| `tracked_read_all` | Read across the account, including manual items and their history. |
| `tracked_write_all` | Update across the account with `tracked_read_all`. |

For selected sources, open **Permissions → receiving app → Data this app can access**. Under each source, turn on **Read tracked items** and, if appropriate, confirm **Update tracked items**. X-Center ID is the source for items added manually. You can also edit the same grant in **Permissions → source app → Data shared from this app**. Reading includes location and history. Turning off updates keeps read access. Turning off reading removes both for that source.

The receiving app must first request the matching sign-in scopes. Each source switch is off until explicitly approved. Account-wide grants apply independently. To stop all access, also check **Sign-in permissions** on the receiving app. Source trust rules still apply. The private dashboard controls are unavailable to app tokens. The existing user SDK methods and stored approvals remain valid.

## User API

```js
const { id, revision } = await user.trackedItems.create({
  name: "Bike", icon: "bicycle", battery: 62,
  location: { latitude: 45.46, longitude: 9.19 },
  fields: [{ label: "Locked", icon: "key", value: true }]
});
const { items } = await user.trackedItems.list();
await user.trackedItems.update(id, revision, { battery: 57 });
const { history } = await user.trackedItems.history(id);
```

Swift, Kotlin and Dart expose `trackedItems()`, `trackedHistory` and `saveTrackedItem`. Omit ID and revision to create. Decode the returned JSON bytes. Never put a service secret in an app.

- GET `/v1/tracked-items` returns `{items}`. Each item includes id, client (original container), revision, actor (last writer), updated (server time in milliseconds) and data.
- GET `/v1/tracked-items?id=UUID&before=REVISION` returns `{history}`, newest first, up to 50 full snapshots. Omit before initially. For the next page use the last revision as the exclusive boundary.
- POST `/v1/tracked-items` accepts JSON `{"action":"save","data":{"name":"Bike"}}`. Returns `{id,revision}` with 201. For updates add id and revision at the top level, and send changed fields in data. Success returns 200. The server routes by account and item ID, preserving the original container. Omitted properties remain unchanged. Arrays replace the previous array. A 409 can indicate a stale revision or insufficient storage. Check the error before retrying.
- Name and field labels take up to 100 characters. Battery is 0–100 percent. Supply both decimal coordinates or clear location with null. Battery can also be cleared with null. Supply up to 32 fields with a label, icon and boolean, finite number or text value up to 500 characters. Supported icons include cube, bicycle, car, headset, key, bag, phone-portrait, watch, location, speedometer, thermometer, battery-half and information-circle.

## Privacy and alerts

The server encrypts full snapshots with AES-GCM, binding each to its owner, source, item ID and revision. History counts toward account storage. Unlinking the source removes its items, history and related grants. The dashboard shares only the latest details, including location and custom fields, with selected current friends. Friendship removal disables access. Friends receive no write access or history. Opening an external map sends the coordinates to the map provider.

Low battery triggers when a reading enters the range at or below 20%. Update alerts can cover one or three updates, one hour, three hours, one day or indefinitely. Each device needs notification permission. Web Push uses a generic message without coordinates. Mobile refresh uses a revocable session-bound ticket limited to checking for pending alerts. Background scheduling depends on the OS. Checks can be delayed, multiple events may be combined and acknowledgment is account-wide. Do not rely on alerts for emergency monitoring.

Source apps’ existing cross-app trust restrictions apply even to global grants. An app cannot change an item’s source or rewrite earlier revisions. A revoked source grant takes effect on the next request unless the recipient has a separate global grant.

Under **Account notifications**, independently enable new friend requests and changes to connected apps. A background alert opens no approval action. Review requests inside the authenticated dashboard. On mobile, scheduling currently follows the last account that enabled background alerts on that device.
