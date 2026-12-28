import { createUserClient } from '@xcenter-id/client';
import { createXCenterOIDC } from '@xcenter-id/server';

const cookieName = '__Host-xcenter-flow';
const secure = 'Path=/; HttpOnly; Secure; SameSite=Lax';
const cache = { 'Cache-Control': 'no-store', 'Referrer-Policy': 'no-referrer' };

function redirect(url, cookies = []) {
  const headers = new Headers({ ...cache, Location: url });
  for (const cookie of cookies) headers.append('Set-Cookie', cookie);
  return new Response(null, { status: 303, headers });
}

// Bind these to nodejs Route Handlers. store.take(id) must atomically consume the
// transaction. session.create maps verified identities to the product account.
export function xCenterRoutes({ origin, clientId, clientSecret, store, session, scopes = [] }) {
  if (!clientSecret) throw new Error('Configure the registered website client secret.');
  const site = new URL(origin);
  if (site.protocol !== 'https:' || site.href !== site.origin + '/') throw new Error('Configure the canonical HTTPS origin.');
  let provider;
  const getProvider = () => provider ??= createXCenterOIDC({
    clientId, clientSecret, scopes, redirectUri: site.origin + '/api/xcenter/callback',
  }).catch(error => { provider = undefined; throw error; });
  const clear = cookieName + '=; Max-Age=0; ' + secure;
  return {
    async avatar(request) {
      // Ignore user-supplied profile URLs, account IDs and credentials.
      if(request.method!=='GET'||!['same-origin','none',null].includes(request.headers.get('Sec-Fetch-Site')))
        return new Response(null,{status:403,headers:cache});
      try{
        const token=await session.accessToken(request);
        if(!token)return new Response(null,{status:401,headers:cache});
        const client=createUserClient({clientId,getAccessToken:()=>token});
        const photo=await client.avatar({signal:request.signal});
        if(photo.headers.get('content-type')!=='image/jpeg')throw new Error('Unexpected image.');
        return new Response(photo.body,{headers:{...cache,'Content-Type':'image/jpeg',
          'Cross-Origin-Resource-Policy':'same-origin','X-Content-Type-Options':'nosniff'}});
      }catch{return new Response(null,{status:404,headers:cache});}
    },
    // Bind POST on the same path as GET. The session cookie stays on the app's origin.
    async useAccount(request) {
      if(request.method!=='POST'||request.headers.get('Origin')!==site.origin||
         request.headers.get('X-XCenter-Action')!=='use-account'||!request.headers.get('Content-Type')?.startsWith('application/json'))
        return new Response(null,{status:403,headers:cache});
      try{
        const {selection}=await request.json();
        const result=await (await getProvider()).useAccount(selection);
        const cookie=await session.create(result);
        const user=result.identity;
        const profile={name:user.name||[user.given_name,user.family_name].filter(Boolean).join(' '),
          username:user.preferred_username,email:user.email,verified:user.xcenter_verified,
          administrator:user.xcenter_admin,picture:user.picture?'/api/xcenter/avatar':undefined};
        return Response.json({profile},{headers:{...cache,'Set-Cookie':cookie}});
      }catch{return Response.json({error:'interaction_required'},{status:409,headers:cache});}
    },
    async start(request) {
      const accountChoice=request?new URL(request.url).searchParams.get('xid_choice')??undefined:undefined;
      const { url, transaction } = await (await getProvider()).begin({accountChoice});
      const id = crypto.randomUUID();
      await store.put(id, transaction, 600);
      return redirect(url.href, [cookieName + '=' + id + '; Max-Age=600; ' + secure]);
    },
    async callback(request) {
      const match = /(?:^|;\s*)__Host-xcenter-flow=([a-f0-9-]{36})(?:;|$)/.exec(request.headers.get('Cookie') ?? '');
      if (!match) return redirect(site.origin + '/settings?signin=expired');
      try {
        const incoming = new URL(request.url);
        const callback = new URL('/api/xcenter/callback' + incoming.search, site);
        const transaction = await store.take(match[1]);
        const result = await (await getProvider()).complete(callback, transaction);
        const productSessionCookie = await session.create(result);
        return redirect(site.origin + '/settings', [clear, productSessionCookie]);
      } catch {
        return redirect(site.origin + '/settings?signin=failed', [clear]);
      }
    },
  };
}
