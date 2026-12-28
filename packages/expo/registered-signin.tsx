import type {OverviewProfile} from './account-overview';
import { useState } from 'react';
import {deviceAccountStore,rememberAccount,type DeviceAccountStore} from './device-account';
import { AccountEntry } from './index';
import { authorizeNative, type NativeAuthorizationCode } from './authorize-native';

export type RegisteredAppSignInProps = {
  clientId: string;
  redirectUri: string;
  scopes?: readonly string[];
  nonce?: string;
  promptConsent?: boolean;
  sharedSignIn?:DeviceAccountStore|false;
  onCancel?: () => void | Promise<void>;
  onAuthorized: (transaction: NativeAuthorizationCode) => Promise<void|OverviewProfile>;
};

/** Sign in to an approved native client through X-Center ID's system authentication session. */
export function RegisteredAppSignIn({ clientId, redirectUri, scopes,nonce,promptConsent,sharedSignIn=deviceAccountStore,onAuthorized,onCancel }: RegisteredAppSignInProps) {
  const [pending,setPending]=useState(false);
  const [error,setError]=useState('');
  async function start(){
    if(pending)return;
    setPending(true);
    setError('');
    try{
      const transaction=await authorizeNative({issuer:'https://id.xcenter.it',clientId,redirectUri,scopes,nonce,promptConsent,requestAccountHint:!!sharedSignIn});
      if(transaction){
        await onAuthorized(transaction);
        if(sharedSignIn)await rememberAccount(clientId,sharedSignIn,transaction);
      }
      else await onCancel?.();
    }catch(failure){setError(failure instanceof Error?failure.message:'Could not sign in.');}
    finally{setPending(false);}
  }
  return <AccountEntry onSignIn={()=>void start()} pending={pending} error={error}/>;
}
