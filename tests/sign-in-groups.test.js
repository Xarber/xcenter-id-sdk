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

test('native first-open hint is optional, scoped, expires safely and never transfers app credentials',async()=>{
  const {accountSuggestion,saveAccountHint,sharedSignInParameters}=await import('@xcenter-id/client');
  let saved=null,sent=0;
  const store={read:async()=>saved,write:async data=>{saved=data}};
  const offer={username:'alex',group:'Studio',choice:'c'.repeat(43),linked:false};
  const fetch=async (url,options)=>{
    sent++;
    assert.equal(new URL(url).pathname,'/account/sign-in-preview');
    assert.equal(options.credentials,'omit');
    assert.equal(options.redirect,'error');
    assert.equal(options.cache,'no-store');
    assert.deepEqual(JSON.parse(options.body),{client_id:'maps',reference:'a'.repeat(64)});
    return Response.json({...offer,unrelated:'ignored'});
  };
  assert.equal(await accountSuggestion('maps',store,{fetch}),null);
  assert.equal(await saveAccountHint(store,'Bearer shared-token'),false);
  assert.equal(sent,0);
  assert.equal(await saveAccountHint(store,'a'.repeat(64)),true);
  assert.deepEqual(await accountSuggestion('maps',store,{fetch}),offer);
  assert.deepEqual(sharedSignInParameters({accountChoice:offer.choice,requestAccountHint:true}),
    {xid_choice:offer.choice,xid_preview:'1'});
  assert.deepEqual(sharedSignInParameters({accountChoice:'switch'}),{xid_choice:'switch'});
  assert.deepEqual(sharedSignInParameters({accountChoice:offer.choice,promptConsent:true}),{});
  assert.deepEqual(sharedSignInParameters({accountChoice:' @alex '}),{});
  offer.linked=true;
  assert.equal(await accountSuggestion('maps',store,{fetch}),null);
  offer.receipt='d'.repeat(43);
  assert.deepEqual(await accountSuggestion('maps',store,{fetch}),offer);
  for (const payload of [{},{...offer,username:'bad/name'},{...offer,group:' \n '},{...offer,receipt:'expired'}])
    assert.equal(await accountSuggestion('maps',store,{fetch:async()=>Response.json(payload)}),null);
  assert.equal(await accountSuggestion('maps',store,{fetch:async()=>{throw new Error('offline');}}),null);
});

test('direct account use is a single issuer POST and rejects an unlinked, stale or substituted response',async()=>{
  const {applyAccountCode,issuer}=await import('@xcenter-id/client');
  const oauth=createPublicOAuthClient({clientId:'maps',redirectUri:'https://maps.example.test/callback'});
  const {url,transaction}=await oauth.begin({scopes:['profile','offline_access']});
  const selection={choice:'c'.repeat(43),linked:true,receipt:'d'.repeat(43)};
  const binding='e'.repeat(64);
  let calls=0;
  const answer={state:transaction.state,iss:issuer,code:'returned-fixture-code'};
  const fetch=async (endpoint,request)=>{
    calls++;
    assert.equal(endpoint,issuer+'/account/sign-in-apply');
    assert.equal(request.method,'POST');
    assert.equal(request.redirect,'error');
    assert.equal(request.credentials,'omit');
    const data=JSON.parse(request.body);
    assert.equal(data.client_id,'maps');
    assert.equal(data.binding,binding);
    assert.equal(data.choice,selection.choice);
    assert.equal(data.receipt,selection.receipt);
    assert.equal(data.nonce,transaction.nonce);
    assert.equal(data.code_challenge_method,'S256');
    assert.ok(!request.body.includes(transaction.verifier));
    return Response.json(answer);
  };
  for (const wrong of [{...selection,linked:false},{...selection,receipt:null},{...selection,choice:'switch'}])
    await assert.rejects(applyAccountCode(url,wrong,{fetch,binding}));
  await assert.rejects(applyAccountCode(new URL('/auth','https://other.example.test'),selection,{fetch,binding}));
  assert.equal(calls,0);
  const returned=await applyAccountCode(url,selection,{fetch,binding});
  assert.equal(calls,1);
  assert.equal(returned.origin,'https://maps.example.test');
  assert.equal(returned.searchParams.get('code'),answer.code);
  assert.ok(!returned.href.includes(selection.receipt)&&!returned.href.includes(binding));
  for (const invalid of [{...answer,iss:'https://elsewhere.test'},{...answer,state:'other'},{error:'interaction_required'}])
    await assert.rejects(applyAccountCode(url,selection,{fetch:async()=>Response.json(invalid)}),{error:'interaction_required'});
});

test('product route displays only the verified account’s protected photo after in-place sign-in', async t=>{
  const {xCenterRoutes}=await import('../examples/nextjs/routes.js');
  const origin='https://maps.example.test';
  const route=xCenterRoutes({origin,clientId:'maps',clientSecret:'fixture',session:{
    accessToken:req=>req.headers.get('Cookie')==='product=test'?'verified-session':null,
  }});
  let calls=0;
  t.mock.method(globalThis,'fetch',async (url,options)=>{
    calls++;
    assert.equal(String(url),'https://id.xcenter.it/v1/profile/avatar');
    assert.equal(options.headers.Authorization,'Bearer verified-session');
    assert.equal(options.redirect,'error');
    return new Response(new Uint8Array([255,216,255,217]),{headers:{'content-type':'image/jpeg'}});
  });
  const image=headers=>route.avatar(new Request(origin+'/api/xcenter/avatar?url=https://other.example.test/',{headers}));
  assert.equal((await image({})).status,401);
  assert.equal((await image({Cookie:'product=test','Sec-Fetch-Site':'cross-site'})).status,403);
  const own=await image({Cookie:'product=test','Sec-Fetch-Site':'same-origin'});
  assert.equal(own.status,200);
  assert.equal(own.headers.get('cache-control'),'no-store');
  assert.equal(own.headers.get('cross-origin-resource-policy'),'same-origin');
  assert.equal(own.headers.has('authorization'),false);
  assert.equal((await own.arrayBuffer()).byteLength,4);
  assert.equal(calls,1);
});
