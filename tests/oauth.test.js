import assert from 'node:assert/strict';
import {generateKeyPairSync,sign} from 'node:crypto';
import {mkdtempSync,rmSync,writeFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {test} from 'node:test';
import {isNativeCancellation} from '../packages/expo/managed-signin-urls.ts';
import {createPublicOAuthClient,publicConfig,issuer} from '@xcenter-id/client';
import {loadXCenterConfig} from '@xcenter-id/server';

test('uses explicit, environment, then file configuration and keeps the public parser secret-free',()=>{
  const dir=mkdtempSync(join(tmpdir(),'xcenter-sdk-config-'));
  try {
    const file=join(dir,'xid.json');
    writeFileSync(file,JSON.stringify({clientId:'file-client',clientSecret:'fixture-file',redirectUri:'https://product.example.org/callback'}));
    const settings=loadXCenterConfig({file,env:{XCENTER_CLIENT_ID:'env-client',XCENTER_CLIENT_SECRET:'fixture-env'},clientId:'explicit-client'});
    assert.equal(settings.clientId,'explicit-client');
    assert.equal(settings.clientSecret,'fixture-env');
    assert.equal(settings.redirectUri,'https://product.example.org/callback');
    assert.throws(()=>publicConfig({config:{clientId:'example',clientSecret:'fixture'}}),/server/);
    assert.throws(()=>loadXCenterConfig({file:join(dir,'missing.json'),clientId:'example'}),/configuration file/);
    assert.deepEqual(publicConfig({config:{clientId:'file-client',scopes:['friends']},env:{XCENTER_CLIENT_ID:'env-client'}}),
      {clientId:'env-client',redirectUri:undefined,scopes:['friends']});
  } finally {rmSync(dir,{recursive:true,force:true});}
});

test('validates PKCE state, RSA signature, issuer, audience, nonce and subject on exchange and rotation',async()=>{
  const {privateKey,publicKey}=generateKeyPairSync('rsa',{modulusLength:2048});
  const jwk={...publicKey.export({format:'jwk'}),kid:'fixture',alg:'RS256',use:'sig'};
  const now=Date.now();
  const callback='https://product.example.org/callback';
  const clientId='fixture-app';
  let idToken, expectedSubject='subject', lastForm, calls=0;
  const client=createPublicOAuthClient({clientId,redirectUri:callback,now:()=>now,fetch:async (url,req)=>{
    assert.equal(new URL(url).origin,issuer);
    assert.equal(req.redirect,'error');
    assert.equal(req.credentials,'omit');
    if(url.endsWith('/jwks'))return Response.json({keys:[jwk]});
    if(url.endsWith('/me')){
      assert.equal(req.headers.Authorization,'Bearer fixture-access');
      return Response.json({sub:expectedSubject});
    }
    calls++;
    lastForm=new URLSearchParams(req.body);
    assert.equal(lastForm.get('client_id'),clientId);
    return Response.json({token_type:'Bearer',access_token:'fixture-access',refresh_token:'fixture-next',id_token:idToken});
  }});
  const {url,transaction}=await client.begin({scopes:['friends','offline_access']});
  assert.equal(url.searchParams.get('code_challenge_method'),'S256');
  assert.equal(url.searchParams.get('prompt'),'consent');
  assert.equal(url.searchParams.get('scope'),'openid friends offline_access');
  const receipt=callback+'?code=fixture&state='+transaction.state;
  const cancel=callback+'?'+new URLSearchParams({error:'access_denied',state:transaction.state,iss:issuer});
  await assert.rejects(client.complete(cancel,transaction),{error:'access_denied',canceled:true});
  for(const invalid of [cancel+'&state=other',cancel+'&code=mixed',cancel+'&iss=other',cancel.replace(transaction.state,'invalid'),cancel+'&error=other'])
    await assert.rejects(client.complete(invalid,transaction),/authorization response/);
  const mint=(claims={})=>{
    const payload={iss:issuer,aud:clientId,sub:'subject',nonce:transaction.nonce,
      iat:Math.floor(now/1000),exp:Math.floor(now/1000)+600,...claims};
    const input=[{alg:'RS256',kid:'fixture'},payload].map(value=>Buffer.from(JSON.stringify(value)).toString('base64url')).join('.');
    return input+'.'+sign('RSA-SHA256',Buffer.from(input),privateKey).toString('base64url');
  };
  await assert.rejects(client.complete(receipt+'&state=duplicate',transaction),/authorization response/);
  assert.equal(calls,0);
  for(const claims of [{iss:'https://other.example.org'},{aud:'other'},{nonce:'other'},{exp:0}]){
    idToken=mint(claims);
    await assert.rejects(client.complete(receipt,transaction),/claims/);
  }
  idToken=mint();
  const forged=idToken.split('.');
  forged[2]=Buffer.from([1]).toString('base64url');
  idToken=forged.join('.');
  await assert.rejects(client.complete(receipt,transaction),/signature/);
  idToken=mint();
  assert.equal((await client.complete(receipt,transaction)).identity.sub,'subject');
  assert.equal(lastForm.get('code_verifier'),transaction.verifier);
  idToken=undefined;
  assert.equal((await client.refresh('fixture-old','subject')).tokens.refresh_token,'fixture-next');
  assert.equal(lastForm.get('refresh_token'),'fixture-old');
  expectedSubject='other';
  await assert.rejects(client.refresh('fixture-old','subject'),/subject/);
});

test('all clients can request item, Internet Account and library access without adding unrelated scopes',async()=>{
  const {scopes}=await import('@xcenter-id/client');
  const {readFileSync}=await import('node:fs');
  const expected=['tracked_own','tracked_read','tracked_write','tracked_read_all','tracked_write_all',
    'contacts_read','contacts_write','calendars_read','calendars_write',
    ...['photo','music','recording','note','pdf','code','zip','app','vector','spreadsheet','presentation','model'].map(name=>'manage_'+name+'_libraries')];
  const client=createPublicOAuthClient({clientId:'registered',redirectUri:'https://client.example.test/callback'});
  for(const scope of expected){
    const {url}=await client.begin({scopes:[scope]});
    assert.equal(url.searchParams.get('scope'),'openid '+scope);
  }
  await assert.rejects(client.begin({scopes:['read_everything']}),/Unsupported/);
  const read=file=>readFileSync(new URL('../packages/'+file,import.meta.url),'utf8');
  for(const [file,pattern] of [
    ['client/index.d.ts',/export const scopes: readonly \[([^\]]+)\]/],
    ['kotlin-protocol/src/main/kotlin/it/xcenter/id/XCenterOAuth.kt',/val scopes = setOf\(([^)]+)\)/],
    ['dart-server/lib/src/oauth.dart',/const supportedScopes = \{([^}]+)\}/],
    ['swift/Sources/XCenterID/OAuth.swift',/let supportedScopes: Set<String> = \[([^\]]+)\]/],
  ]){
    const declared=read(file).match(pattern)[1].replace(/['"\s]/g,'').split(',');
    assert.deepEqual(declared,[...scopes],file);
  }
  assert.match(read('expo/authorize-native.ts'),/scopes as supportedScopes/);
  assert.match(read('server/index.js'),/new Set\(permissionScopes\)/);
});

test('a returned authorization cancellation ends the sheet only for this exact attempt',()=>{
  const callback='https://app.example.test/signin';
  const issuer='https://id.example.test';
  const state='pending-attempt';
  const result=callback+'?'+new URLSearchParams({error:'access_denied',error_description:'The user declined.',state,iss:issuer});
  const valid=value=>isNativeCancellation(value,callback,state,issuer);
  assert.equal(valid(result),true);
  for(const other of [result+'&state=other',result+'&code=unexpected',result+'&id_token=token',result+'#fragment',
    result.replace('app.example','different.example'),result.replace('pending-attempt','another'),
    result.replace('id.example','other.example'),result.replace('access_denied','invalid_scope'),
    result.replace('The+user+declined.','App+authorization+changed.')])assert.equal(valid(other),false);
});
