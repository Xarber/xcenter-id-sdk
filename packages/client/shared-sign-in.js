// SPDX-License-Identifier: AGPL-3.0-only
// Only a random, non-authorizing handle lives in a platform sharing group.
// This API deliberately has no account-list or token-sharing operations.
import {issuer,getSignInGroup} from './index.js';

export function sharedSignInParameters({accountChoice,requestAccountHint,promptConsent}={}){
  const choice=accountChoice==='switch'||typeof accountChoice==='string'&&/^[\w-]{43}$/.test(accountChoice);
  return {...(requestAccountHint===true?{xid_preview:'1'}:{}),
    ...(choice&&(!promptConsent||accountChoice==='switch')?{xid_choice:accountChoice}:{})};
}

export async function accountSuggestion(clientId,store,{fetch:send=globalThis.fetch,signal}={}){
  if(!store||!clientId||!/^[\w.-]{1,160}$/.test(clientId))return null;
  let timer;
  try{
    const reference=await store.read();
    if(typeof reference!=='string'||!/^[a-f0-9]{64}$/.test(reference)||signal?.aborted)return null;
    const controller=new AbortController();
    const cancel=()=>controller.abort();
    signal?.addEventListener('abort',cancel,{once:true});
    timer=setTimeout(cancel,4000);
    try{
      const response=await send(issuer+'/account/sign-in-preview',{
        method:'POST',credentials:'omit',redirect:'error',cache:'no-store',signal:controller.signal,
        headers:{'Content-Type':'application/json'},body:JSON.stringify({client_id:clientId,reference}),
      });
      if(!response.ok||response.redirected)return null;
      const data=await response.json();
      const group=getSignInGroup({xcenter_sign_in_group:data?.group});
      if(!group||typeof data?.username!=='string'||!/^[a-z0-9._-]{1,100}$/i.test(data.username)||
          typeof data.choice!=='string'||!/^[\w-]{43}$/.test(data.choice)||controller.signal.aborted)return null;
      if(typeof data.linked!=='boolean'||data.linked&&(typeof data.receipt!=='string'||!/^[\w-]{43}$/.test(data.receipt)))return null;
      return {username:data.username,group,choice:data.choice,linked:data.linked,...(data.linked?{receipt:data.receipt}:{})};
    }finally{signal?.removeEventListener('abort',cancel);}
  }catch{return null;}
  finally{clearTimeout(timer);}
}

// Call only after validating the result and saving the target app's own session.
export async function saveAccountHint(store,reference){
  if(!store||typeof reference!=='string'||!/^[a-f0-9]{64}$/.test(reference))return false;
  try{await store.write(reference);return true;}catch{return false;}
}

// Redeem the tap without navigation. A private native binding is never put
// into an authorization URL or handed to any sibling.
export async function applyAccountCode(authorization,selection,{binding,fetch:send=globalThis.fetch,signal}={}){
  const url=new URL(authorization);
  const query=url.searchParams;
  if(url.origin!==issuer||url.pathname!=='/auth'||url.username||url.password||url.hash||
      !selection?.linked||!/^[\w-]{43}$/.test(selection.choice)||!/^[\w-]{43}$/.test(selection.receipt??''))
    throw new TypeError('Expected an issuer selection for a linked app.');
  const fields={choice:selection.choice,receipt:selection.receipt,binding};
  for(const key of ['client_id','redirect_uri','response_type','code_challenge','code_challenge_method','state','nonce','scope']){
    if(query.getAll(key).length!==1)throw new TypeError('Incomplete authorization request.');
    fields[key]=query.get(key);
  }
  const response=await send(issuer+'/account/sign-in-apply',{method:'POST',credentials:'omit',
    headers:{'Content-Type':'application/json'},cache:'no-store',redirect:'error',signal,body:JSON.stringify(fields)});
  const result=await response.json().catch(()=>null);
  if(!response.ok||response.redirected||result?.iss!==issuer||result.state!==fields.state||
     typeof result.code!=='string'||!/^[a-zA-Z0-9._~-]{12,512}$/.test(result.code)){
    throw Object.assign(new Error('Confirm access to continue.'),{error:'interaction_required'});
  }
  const returned=new URL(fields.redirect_uri);
  returned.search=new URLSearchParams({code:result.code,state:result.state,iss:issuer}).toString();
  return returned;
}
