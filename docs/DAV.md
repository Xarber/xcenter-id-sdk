# Calendar, reminders and contact data

Request the specific `calendars_read`, `calendars_write`, `contacts_read` or `contacts_write` scope during sign-in. The user must then grant access to individual X-Center hosted collections under **Calendar and Contacts access** in X-Center ID Settings. These scopes do not expose credentials or private friend contact links.

```js
const {collections} = await user.dav.collections();
const selected = collections.find(collection => collection.read);
if (selected) {
  const {resources} = await user.dav.resources(selected.id);
  if (resources.length) {
    const item = await user.dav.get(selected.id, resources[0].name);
    // item.content is the original iCalendar or vCard document.
  }
}
```

Use `create(collection, name, content)` for a new `.ics` or `.vcf` file. Use `replace(collection, name, content, etag)` and `remove(collection, name, etag)` with the current ETag. If the server responds with 409, fetch the new version and reconcile the change before retrying. If a strong ETag is unavailable, do not attempt an unconditional edit or deletion.

Swift, Kotlin and Dart expose `listDavCollections`, `listDavResources`, `getDavResource`, `createDavResource`, `replaceDavResource` and `deleteDavResource`. This interface uses an app's user access token. Backend service keys do not grant calendar or contacts access. Check the live collection response before offering reminders. An older issuer may expose only events. [Provider contract](https://github.com/Xarber/xcenter-id/blob/main/docs/DAV.md)

## Reminders

In X-Center ID, **Calendar → Reminders** shows checkable tasks for the selected day. **No date** contains unscheduled tasks. A separate **Events** section displays appointments. On an Internet Accounts client, enable Calendars and Reminders for the hosted CalDAV account.

Apps need the user token, the relevant `calendars_read` or `calendars_write` scope and explicit access to the Reminders collection. Sharing the event calendar does not grant access to tasks. Existing apps continue to use the same methods.

| Collection component | Document | Content |
| --- | --- | --- |
| `VTODO` | `.ics` | A reminder with optional due date and completion state |
| `VEVENT` | `.ics` | An event with optional `VALARM` alerts |
| `VCARD` | `.vcf` | A contact |

Use `component` from `user.dav.collections()` or the decoded JSON of `listDavCollections()`. Older servers may omit this field. Do not select by name, array position or file extension. Show an unavailable state if a task list is missing.

```js
// Browser, Expo and Node user clients. Run after the user chooses Add.
const {collections} = await user.dav.collections();
const tasks = collections.find(c => c.component === 'VTODO' && c.write);
if (tasks) {
  const id = crypto.randomUUID(); // Or a platform UUID generator
  const stamp = new Date().toISOString().replace(/[-:]|\.\d{3}/g, '');
  const document = [
    'BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Example//Tasks//EN',
    'BEGIN:VTODO', 'UID:' + id, 'DTSTAMP:' + stamp,
    'SUMMARY:Collect prints', 'DUE;VALUE=DATE:20270115',
    'STATUS:NEEDS-ACTION', 'PERCENT-COMPLETE:0',
    'END:VTODO', 'END:VCALENDAR', ''
  ].join('\r\n');
  await user.dav.create(tasks.id, id + '.ics', document);
}
```

For user-supplied values use an iCalendar encoder that escapes fields and folds lines. To complete an existing task, read the current document, set `STATUS:COMPLETED`, `PERCENT-COMPLETE:100` and `COMPLETED` with a UTC instant. To reopen it, remove `COMPLETED` and set `STATUS:NEEDS-ACTION` and `PERCENT-COMPLETE:0`. Keep UIDs, nested alarms, time zone definitions, recurrence exceptions and other client properties. Replace the full document with its original ETag. If your app does not handle recurrence, leave repeating tasks read-only. See the [provider's CalDAV instructions](https://github.com/Xarber/xcenter-id/blob/testing/docs/DAV.md#reminders-in-calendar).

## Extended contacts and calendar events

The same SDK operations carry the entire document. Do not copy only the fields shown in the contact list. Use a vCard or iCalendar parser that preserves groups, parameters and unknown lines. A replacement must include the complete resource and its latest strong ETag. Fetch again on a conflict. The hosted limit is 512 KiB per document including pictures and line folding.

Here is a synthetic contact with two phones and a custom label. Use a unique UID and resource name in your app.

```js
const {collections} = await user.dav.collections();
const book = collections.find(c => c.kind === "carddav" && c.read && c.write);
if (!book) throw new Error("Choose an address book with read and write access.");
const uid = crypto.randomUUID();
const name = uid + ".vcf";
const card = [
  "BEGIN:VCARD", "VERSION:3.0", "UID:" + uid, "FN:Alex Example", "N:Example;Alex;;;",
  "TEL;TYPE=HOME:+15550101", "item1.TEL;TYPE=CELL:+15550102",
  "item1.X-ABLabel:Field office", "EMAIL:alex@example.test", "END:VCARD", ""
].join("\r\n");
await user.dav.create(book.id, name, card);
const saved = await user.dav.get(book.id, name);
// saved.name is the generated filename. saved.content includes both numbers.
// Retain saved.etag for a confirmed edit or deletion.
```

- **Contacts** uses the first number and email on the list. The +N badge counts additional numbers and emails. The full card opens before editing. A group such as `item1` associates its `X-ABLabel` with that property. Keep the existing group, `TYPE` and Apple metadata on unrelated edits. Structured names, nicknames, organizations, job titles, addresses, birthdays, URLs, other dates and related people can appear in the same card.
- **Photos** use inline vCard 3 `PHOTO;ENCODING=b;TYPE=JPEG` or vCard 4 `PHOTO:data:image/jpeg;base64,…`. The app shows a small derivative. Keep the original value untouched unless the user replaces or removes it. Never follow untrusted PHOTO URLs automatically. Preserve folded lines, or fold a new value at 75 UTF-8 bytes using CRLF plus a space for each continuation.
- **Calendar** expands supported series. Preserve `UID`, time zones, recurrence rules and exceptions. The dashboard can edit a URL, tags, status, busy or free time, classification, priority and a display reminder. For instance, an alarm includes `BEGIN:VALARM`, `ACTION:DISPLAY`, `TRIGGER:-PT15M`, `DESCRIPTION:Reminder` and `END:VALARM` on separate lines. Alerts rely on a compatible calendar client. A classification such as PRIVATE is metadata and does not change the grant to the collection.
- **Named custom fields** use one `X-XCENTER-FIELD;X-LABEL=<base64url UTF-8 label>:<escaped text>` per value on the card or event. For instance, `X-XCENTER-FIELD;X-LABEL=R2F0ZQ:south` represents a field named Gate with value south. Preserve these extensions without assuming other clients display them. Escape text with the correct format's rules. Never interpolate untrusted text into headers or raw content lines.

The dashboard is a first-party view. Use an Internet Accounts password only in a system mail, CalDAV or CardDAV client. An integrated app must use the user SDK and explicitly granted collections. Never ask for that password or scrape dashboard routes.
