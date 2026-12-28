// SPDX-License-Identifier: AGPL-3.0-only
import {createElement,useEffect,useRef,useState,type ReactNode} from 'react';
import {AppState,Platform} from 'react-native';
import {accountSuggestion,type AccountSuggestion,type AccountSelection} from '@xcenter-id/client';
import {mountSuggestion} from './urls';
import type {DeviceAccountStore} from './device-account';

export function useAccountSuggestion(clientId:string|undefined,store:DeviceAccountStore|undefined){
  const [item,setItem]=useState<{clientId:string;store:DeviceAccountStore;offer:AccountSuggestion}|null>(null);
  useEffect(()=>{
    if(!clientId||!store||Platform.OS==='web')return;
    let pending:AbortController|undefined;
    const update=(active:boolean)=>{
      pending?.abort();
      if(!active){setItem(null);return;}
      const request=pending=new AbortController();
      void accountSuggestion(clientId,store,{signal:request.signal}).then(offer=>{
        if(!request.signal.aborted)setItem(offer?{clientId,store,offer}:null);
      });
    };
    update(AppState.currentState!=='background');
    const listener=AppState.addEventListener('change',status=>update(status==='active'));
    const timer=setInterval(()=>update(AppState.currentState==='active'),90_000);
    return ()=>{pending?.abort();listener.remove();clearInterval(timer);};
  },[clientId,store]);
  return item&&item.clientId===clientId&&item.store===store?item.offer:null;
}

export function WebsiteSuggestion({clientId,start,pending,children}:{
  clientId:string;start:(selection:AccountSelection)=>void;pending:boolean;children:ReactNode;
}){
  const frame=useRef<HTMLIFrameElement>(null);
  const current=useRef({start,pending});
  current.current={start,pending};
  const [visible,show]=useState(false);
  useEffect(()=>{
    if(!frame.current||Platform.OS!=='web')return;
    return mountSuggestion(frame.current,clientId,show,choice=>current.current.start(choice),()=>current.current.pending);
  },[clientId]);
  return <>
    {!visible&&children}
    {createElement('iframe',{ref:frame,hidden:!visible,style:{width:'100%',border:0,colorScheme:'light dark'}})}
  </>;
}
