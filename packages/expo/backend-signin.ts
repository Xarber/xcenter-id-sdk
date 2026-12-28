import type {OverviewProfile} from './account-overview';
import type {AccountSelection,SharedSignInOptions} from '@xcenter-id/client';
export type BackendHints={xcenter_account_hint?:string;xcenter_device_binding?:string};
export type IOSBackendSignIn = {
  /** Prepare an HTTPS browser URL and a proof-bound product session pickup. */
  useAccount?:(selection:AccountSelection,signal:AbortSignal)=>Promise<void|OverviewProfile>;
  begin: (signal:AbortSignal,options?:SharedSignInOptions) => Promise<{
    url:string;
    /** Resolve only after the product session has been redeemed, validated, and saved. */
    complete:(signal:AbortSignal)=>Promise<void|BackendHints>;
  }>;
};

/** iOS backend handoff for apps without a registered native callback. */
export async function authorizeIOSBackend(
  {begin}:IOSBackendSignIn,
  openBrowser:(url:string)=>Promise<unknown>,
  dismissBrowser:()=>void,
  options?:SharedSignInOptions,
):Promise<void|BackendHints> {
  const controller=new AbortController();
  const {signal}=controller;
  let browser:Promise<unknown>|undefined;
  let open=false;
  try{
    const handoff=await begin(signal,options);
    const url=new URL(handoff.url);
    if(url.protocol!=='https:'||url.username||url.password||url.hash){
      throw new Error('Use an HTTPS backend browser handoff.');
    }
    browser=openBrowser(url.href).finally(()=>{open=false;});
    open=true;
    return await Promise.race([browser.then(()=>undefined),handoff.complete(signal)]);
  }finally{
    controller.abort();
    if(browser&&open){
      dismissBrowser();
      await browser;
    }
  }
}
