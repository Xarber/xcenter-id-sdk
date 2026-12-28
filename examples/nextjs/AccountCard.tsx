'use client';

import { createElement, useEffect, useRef, type ReactNode } from 'react';
import type { AccountOverview, OverviewProfile, OverviewSyncOption } from '@xcenter-id/web';

export function AccountCard({ clientId, profile, signInPath = '/api/xcenter/start', signOut, syncOptions, children, styleNonce, onAccountApplied }: {
  clientId: string;
  profile: OverviewProfile | null;
  signInPath?: string;
  signOut?: () => void | Promise<void>;
  onAccountApplied?: () => void;
  syncOptions?: readonly OverviewSyncOption[];
  children?: ReactNode;
  styleNonce?: string;
}) {
  const element = useRef<AccountOverview>(null);
  useEffect(() => {
    const card = element.current;
    if (!card || !onAccountApplied) return;
    card.addEventListener('xcenter-account-applied', onAccountApplied);
    return () => card.removeEventListener('xcenter-account-applied', onAccountApplied);
  }, [onAccountApplied]);
  useEffect(() => {
    let current = true;
    void import('@xcenter-id/web').then(() => {
      const card = element.current;
      if (!current || !card) return;
      card.profile = profile;
    });
    return () => { current = false; };
  }, [profile, clientId]);
  useEffect(() => {
    let current = true;
    void import('@xcenter-id/web').then(() => {
      const card = element.current;
      if (!current || !card) return;
      card.signOut = signOut;
      card.syncOptions = syncOptions ?? [];
    });
    return () => { current = false; };
  }, [signOut, syncOptions]);
  return createElement('xcenter-account-overview', { ref: element, 'client-id': clientId, 'start-path': signInPath, 'style-nonce': styleNonce },
    children && createElement('div', { slot: 'settings' }, children));
}
