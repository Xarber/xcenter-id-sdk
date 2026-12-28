// SPDX-License-Identifier: AGPL-3.0-only
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {getSignInGroup,createPublicOAuthClient} from '@xcenter-id/client';
import {getSignInGroup as fromNode} from '@xcenter-id/server';
import {getSignInGroup as fromWeb} from '@xcenter-id/web/client';

test('groups are optional display metadata on validated UserInfo',()=>{
  for(const read of [getSignInGroup,fromNode,fromWeb]){
    assert.equal(read({sub:'local-subject',xcenter_sign_in_group:'Studio tools'}),'Studio tools');
    for(const value of [undefined,null,'','  ',[],'\nInjected',{},'x'.repeat(61)])assert.equal(read({sub:'s',xcenter_sign_in_group:value}),undefined);
    assert.equal(read(null),undefined);
  }
});
test('a relying app cannot select a sign-in group or inject another client in an SDK request',async()=>{
  const client=createPublicOAuthClient({clientId:'registered',redirectUri:'https://client.example.test/callback'});
  const {url,transaction}=await client.begin({scopes:['profile','offline_access'],group:'Another',xcenter_sign_in_group:'Another',client_id:'other'});
  const params=new URL(url).searchParams;
  assert.equal(params.get('client_id'),'registered');
  assert.equal(params.get('code_challenge_method'),'S256');
  assert.doesNotMatch(JSON.stringify({url:String(url),transaction}),/Another|sign_in_group/);
  await assert.rejects(client.begin({scopes:['shared_sign_in']}),/Unsupported/);
});
