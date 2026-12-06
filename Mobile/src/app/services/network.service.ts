import type { OnDestroy } from '@angular/core';
import { Injectable, InjectionToken, computed, inject, signal } from '@angular/core';
import type { PluginListenerHandle } from '@capacitor/core';
import type { ConnectionStatus } from '@capacitor/network';
import { Network } from '@capacitor/network';

export interface NetworkAdapter {
  getStatus(): Promise<ConnectionStatus>;
  addListener(
    eventName: 'networkStatusChange',
    listener: (status: ConnectionStatus) => void,
  ): Promise<PluginListenerHandle>;
}

function getFallbackStatus(): ConnectionStatus {
  const online = typeof navigator !== 'undefined' ? navigator.onLine : true;
  return {
    connected: online,
    connectionType: online ? 'unknown' : 'none',
  };
}

export const NETWORK_ADAPTER = new InjectionToken<NetworkAdapter>('NETWORK_ADAPTER', {
  providedIn: 'root',
  factory: () => ({
    getStatus: () => Network.getStatus(),
    addListener: (eventName, listener) => Network.addListener(eventName, listener),
  }),
});

@Injectable({
  providedIn: 'root',
})
export class NetworkService implements OnDestroy {
  private readonly adapter = inject(NETWORK_ADAPTER);

  private readonly _status = signal<ConnectionStatus>(getFallbackStatus());
  private listenerHandle: PluginListenerHandle | null = null;
  private initialized = false;

  readonly status = this._status.asReadonly();
  readonly isOnline = computed(() => this._status().connected);
  readonly connectionType = computed(() => this._status().connectionType);

  constructor() {
    void this.initialize();
  }

  async initialize(): Promise<void> {
    if (this.initialized) {
      return;
    }
    this.initialized = true;

    try {
      const current = await this.adapter.getStatus();
      this._status.set(current);
      this.listenerHandle = await this.adapter.addListener('networkStatusChange', (nextStatus) => {
        this._status.set(nextStatus);
      });
    } catch {
      this._status.set(getFallbackStatus());
    }
  }

  async refreshStatus(): Promise<ConnectionStatus> {
    try {
      const current = await this.adapter.getStatus();
      this._status.set(current);
      return current;
    } catch {
      const fallback = getFallbackStatus();
      this._status.set(fallback);
      return fallback;
    }
  }

  ngOnDestroy(): void {
    void this.listenerHandle?.remove();
    this.listenerHandle = null;
  }
}
