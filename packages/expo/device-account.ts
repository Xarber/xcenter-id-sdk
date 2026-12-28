// SPDX-License-Identifier: AGPL-3.0-only
import {Platform} from 'react-native';
import {requireOptionalNativeModule} from 'expo-modules-core';
import {CryptoDigestAlgorithm,digestStringAsync} from 'expo-crypto';
import {accountSuggestion,issuer,type AccountHintStore} from '@xcenter-id/client';
import type {NativeAuthorizationCode} from './authorize-native';

export interface DeviceAccountStore extends AccountHintStore {
  /** These operations use the app's private storage, never the sharing group. */
  readBinding(clientId:string):Promise<string|null>;
  writeBinding(clientId:string,proof:string):Promise<boolean>;
  clearBinding(clientId:string):Promise<void>;
}
type Module=Omit<DeviceAccountStore,'write'> & {configured:boolean;write(reference:string):Promise<boolean>};
const bridge=Platform.OS==='web'?null:requireOptionalNativeModule<Module>('XCenterAccountHints');
export const deviceAccountStore:DeviceAccountStore|undefined=bridge?.configured?{
  read:()=>bridge.read(),
  async write(value){if(!await bridge.write(value))throw new Error('Shared account storage unavailable.');},
  clear:()=>bridge.clear(),
  readBinding:id=>bridge.readBinding(id),
  writeBinding:(id,value)=>bridge.writeBinding(id,value),
  clearBinding:id=>bridge.clearBinding(id),
}:undefined;

export async function rememberAccount(clientId:string,store:DeviceAccountStore|undefined,transaction:NativeAuthorizationCode) {
  if(!store)return;
  // A host may consume the code without returning its tokens. Derive only
  // after its onAuthorized callback has resolved and the issuer confirms it.
  try{
    const derive=(label:string)=>digestStringAsync(CryptoDigestAlgorithm.SHA256,[label,issuer,transaction.code,transaction.verifier].join('\n'));
    const [handle,proof]=await Promise.all([derive('xcenter-id-overview-v1'),derive('xcenter-id-installation-v1')]);
    if(!(await accountSuggestion(clientId,{...store,read:async()=>handle}))?.linked)return;
    await store.writeBinding(clientId,proof);
    await store.write(handle);
  }catch{ /* A device without entitlements keeps the valid app-private session. */ }
}

export async function rememberTokenHints(clientId:string,store:DeviceAccountStore|undefined,
    tokens?:{xcenter_account_hint?:string;xcenter_device_binding?:string}|void) {
  if(!store||!tokens?.xcenter_account_hint||!/^[a-f0-9]{64}$/.test(tokens.xcenter_account_hint))return;
  try{
    if(tokens.xcenter_device_binding&&/^[a-f0-9]{64}$/.test(tokens.xcenter_device_binding))
      await store.writeBinding(clientId,tokens.xcenter_device_binding);
    await store.write(tokens.xcenter_account_hint);
  }catch{ /* Sharing is optional. */ }
}
