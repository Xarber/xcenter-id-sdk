export function webSignInUrl(startPath: string, origin: string, accountChoice?:string): string {
  if (!startPath.startsWith('/') || startPath.startsWith('//')) {
    throw new Error('Use a same-origin backend sign-in path.');
  }
  const target=new URL(startPath,origin);
  if (target.protocol!=='https:' || target.origin!==origin || target.hash) {
    throw new Error('Use a same-origin HTTPS backend sign-in path.');
  }
  if(accountChoice&&(accountChoice==='switch'||/^[\w-]{43}$/.test(accountChoice)))target.searchParams.set('xid_choice',accountChoice);
  return target.href;
}

export function matchesNativeCallback(value:string, registered:string): boolean {
  const callback=new URL(value);
  const expected=new URL(registered);
  return callback.origin===expected.origin && callback.pathname===expected.pathname &&
    !callback.username && !callback.password && !callback.hash;
}

/** Expo reports a returned OAuth denial as 'error', unlike sheet dismissal. */
export function isNativeCancellation(value:string, registered:string, state:string, issuer:string):boolean{
  if(!state||!matchesNativeCallback(value,registered))return false;
  const query=new URL(value).searchParams;
  return query.get('state')===state&&query.get('error')==='access_denied'&&
    (!query.has('iss')||query.get('iss')===issuer)&&
    (!query.has('error_description')||query.get('error_description')==='The user declined.')&&
    ['state','iss','error','error_description'].every(key=>query.getAll(key).length<=1)&&
    !['code','id_token','access_token'].some(key=>query.has(key));
}
