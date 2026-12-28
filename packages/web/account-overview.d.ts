import type {AccountIssue, ConnectionStatus} from '@xcenter-id/client';

export type OverviewProfile = {
  name: string;
  username: string;
  picture?: string;
  email?: string;
  verified?: boolean;
  administrator?: boolean;
};

export type OverviewSyncOption = {
  label: string;
  description?: string;
  enabled: boolean;
  disabled?: boolean;
  onChange: (enabled: boolean) => void | Promise<void>;
};

export class AccountOverview extends HTMLElement {
  profile: OverviewProfile | null;
  syncOptions: readonly OverviewSyncOption[];
  signIn?: (accountChoice?:string) => void | Promise<void>;
  useAccount?: (selection:import('@xcenter-id/client').AccountSelection) => Promise<OverviewProfile|void>;
  signOut?: () => void | Promise<void>;
  accountIssue: AccountIssue | null;
  set checkConnection(value: (()=>Promise<ConnectionStatus>) | undefined);
}

declare global {
  interface HTMLElementTagNameMap {
    'xcenter-account-overview': AccountOverview;
  }
}
