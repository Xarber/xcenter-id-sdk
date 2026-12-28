export const issuer = 'https://id.xcenter.it';

export function signInURL(path, origin, accountChoice) {
  if (!path.startsWith('/') || path.startsWith('//')) throw new Error('Expected a local sign-in path.');
  const url = new URL(path, origin);
  if (url.protocol !== 'https:' || url.origin !== origin || url.hash || url.username || url.password) {
    throw new Error('Expected a same-origin HTTPS sign-in path.');
  }
  if(accountChoice==='switch'||typeof accountChoice==='string'&&/^[\w-]{43}$/.test(accountChoice))url.searchParams.set('xid_choice',accountChoice);
  return url.href;
}

export function manageAppURL(clientId) {
  return issuer + '/permissions/' + encodeURIComponent(clientId);
}

export function safePhotoURL(value, origin) {
  if (!value) return undefined;
  try {
    const url = new URL(value, origin);
    if (url.protocol === 'https:' && !url.username && !url.password) return url.href;
    if (url.protocol === 'blob:' && url.origin === origin) return url.href;
  } catch {
    return undefined;
  }
}

// Used by the HTML component and the Expo Web adapter. Only the issuer renders an identity.
export function mountSuggestion(frame,clientId,onVisible,start,isBusy){
  if(!clientId||!/^[\w.-]{1,160}$/.test(clientId)||location.protocol!=='https:'||
     window.top!==window||location.origin===issuer)return;
  frame.title='Shared sign-in with X-Center ID';
  frame.setAttribute('sandbox','allow-scripts allow-same-origin');
  frame.referrerPolicy='no-referrer';
  frame.hidden=true;
  const resource=new URL('/account/sign-in-preview',issuer);
  resource.search=new URLSearchParams({client_id:clientId,origin:location.origin});
  const reload=()=>{
    frame.hidden=true;
    onVisible(false);
    if(!document.hidden)frame.src=resource.href;
    else frame.removeAttribute('src');
  };
  const receive=event=>{
    if(!frame.isConnected||!frame.contentWindow||event.source!==frame.contentWindow||
       event.origin!==issuer||event.data?.type!=='xid.overview'||isBusy())return;
    const {action,choice,height,linked,receipt}=event.data;
    if(action==='ready'&&Number.isFinite(height)&&!document.hidden){
      frame.height=String(Math.min(520,Math.max(112,height)));
      frame.hidden=false;
      onVisible(true);
    }else if(action==='expired')reload();
    else if(!frame.hidden&&!document.hidden){
      if(action==='switch')start({choice:'switch',linked:false});
      else if(action==='use'&&typeof choice==='string'&&/^[\w-]{43}$/.test(choice)&&typeof linked==='boolean'&&
        (!linked||typeof receipt==='string'&&/^[\w-]{43}$/.test(receipt)))start({choice,linked,...(linked?{receipt}:{})});
    }
  };
  window.addEventListener('message',receive);
  document.addEventListener('visibilitychange',reload);
  reload();
  return ()=>{
    document.removeEventListener('visibilitychange',reload);
    window.removeEventListener('message',receive);
  };
}
