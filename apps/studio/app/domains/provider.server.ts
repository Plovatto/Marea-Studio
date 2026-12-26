import type { DomainReason, DomainState } from '@marea/schema';

export interface ProviderHostname {
  providerId?: string | null | undefined;
  state: DomainState;
  reason?: DomainReason | undefined;
}

export interface HostnameProvider {
  ensure: (hostname: string) => Promise<ProviderHostname>;
  find: (hostname: string) => Promise<string | undefined>;
  check: (providerId: string) => Promise<ProviderHostname>;
  remove: (providerId: string) => Promise<void>;
}

export class ProviderUnavailable extends Error {
  constructor() {
    super('hostname provider unavailable');
    this.name = 'ProviderUnavailable';
  }
}
