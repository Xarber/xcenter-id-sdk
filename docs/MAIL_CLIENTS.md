# X-Center ID mail clients

Create a dedicated mail password in X-Center ID → Settings → Mail app access. Use the same mailbox username and generated password on both ports. The service supports implicit TLS. Verify the server certificate. An OAuth access token or app database key is not a mail password.

| Protocol | Host | Port | Encryption |
| --- | --- | --- | --- |
| IMAP | mail.xcenter.it | 993 | TLS |
| SMTP submission | mail.xcenter.it | 465 | TLS |

For Node.js, pass the transport options to your own IMAP and SMTP libraries.

```js
import {ImapFlow} from 'imapflow';
import nodemailer from 'nodemailer';
import {mailClientOptions} from '@xcenter-id/server';

const {imap, smtp} = mailClientOptions({
  username: process.env.XCENTER_MAIL_USERNAME,
  password: process.env.XCENTER_MAIL_PASSWORD,
});
const mailbox = new ImapFlow(imap);
const submission = nodemailer.createTransport(smtp);
await mailbox.connect();
try {
  const folders = await mailbox.list();
  console.log(folders.map(folder => ({path: folder.path, specialUse: folder.specialUse})));
} finally {
  await mailbox.logout();
  submission.close();
}
```

Other platforms use the same host, protocol, port and TLS values with their standard mail libraries. Use LIST special-use attributes to discover Archive, Drafts, Junk, Sent and Trash. The provider documents supported commands, sorting and limitations in its [mail guide](https://github.com/Xarber/xcenter-id/blob/testing/docs/MAIL.md#mail-client-organization). Keep mail passwords out of browser bundles and avoid collecting them in ordinary app sign-in.
