# Calendar and contact data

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

Use `create(collection, name, content)` for a new `.ics` or `.vcf` file. Use `replace(collection, name, content, etag)` and `remove(collection, name, etag)` with the current ETag. If the server responds with 409, fetch the new version and reconcile the change before retrying. Providers that omit a strong ETag may still support reading and creation.

Swift, Kotlin and Dart expose `listDavCollections`, `listDavResources`, `getDavResource`, `createDavResource`, `replaceDavResource` and `deleteDavResource`. This interface uses an app's user access token. Backend service keys do not grant calendar or contacts access. Provider and installed-platform acceptance are pending on the development branch. [Provider contract](https://github.com/Xarber/xcenter-id/blob/testing/docs/DAV.md)

## Hosted directories and app grants

The dashboard displays hosted Calendar and Contacts in the sidebar. Its signed-in account routes are private. Calendar shows the first event per resource without expanding recurring dates. Contacts shows the primary name, phone and email. Use the shared Internet Account credential only in a system mail, CalDAV or CardDAV client. An integrated app must use the user SDK and explicitly granted collections. Never ask for that credential or scrape dashboard routes.
