import {test} from 'node:test';
import assert from 'node:assert/strict';
import {mailClientOptions} from '../packages/server/index.js';

test('mail options use TLS and a separate mailbox password for both transports',()=>{
  const {imap,smtp}=mailClientOptions({username:'member@mail.xcenter.it',password:'fixture'});
  assert.deepEqual([imap.host,imap.port,imap.secure],['mail.xcenter.it',993,true]);
  assert.deepEqual([smtp.host,smtp.port,smtp.secure],['mail.xcenter.it',465,true]);
  assert.deepEqual(imap.auth,smtp.auth);
  assert.throws(()=>mailClientOptions({username:'member',password:''}));
});
