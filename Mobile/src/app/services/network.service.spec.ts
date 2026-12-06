import { TestBed } from '@angular/core/testing';
import type { ConnectionStatus } from '@capacitor/network';

import type { NetworkAdapter } from './network.service';
import { NETWORK_ADAPTER, NetworkService } from './network.service';

describe('NetworkService', () => {
  let emitStatusChange: ((status: ConnectionStatus) => void) | null = null;
  let removeSpy: ReturnType<typeof vi.fn<() => Promise<void>>>;
  let service: NetworkService;

  beforeEach(async () => {
    emitStatusChange = null;
    removeSpy = vi.fn<() => Promise<void>>().mockResolvedValue(undefined);

    const adapter: NetworkAdapter = {
      getStatus: vi.fn<() => Promise<ConnectionStatus>>().mockResolvedValue({
        connected: true,
        connectionType: 'wifi',
      }),
      addListener: vi.fn<NetworkAdapter['addListener']>().mockImplementation(async (_ev, cb) => {
        emitStatusChange = cb;
        return { remove: removeSpy };
      }),
    };

    TestBed.configureTestingModule({
      providers: [{ provide: NETWORK_ADAPTER, useValue: adapter }],
    });

    service = TestBed.inject(NetworkService);
    await Promise.resolve();
    await Promise.resolve();
  });

  it('loads initial network status from Capacitor Network adapter', () => {
    expect(service.isOnline()).toBe(true);
    expect(service.connectionType()).toBe('wifi');
  });

  it('reacts to networkStatusChange events from online to offline and back', () => {
    expect(emitStatusChange).not.toBeNull();

    emitStatusChange?.({ connected: false, connectionType: 'none' });
    expect(service.isOnline()).toBe(false);
    expect(service.connectionType()).toBe('none');

    emitStatusChange?.({ connected: true, connectionType: 'cellular' });
    expect(service.isOnline()).toBe(true);
    expect(service.connectionType()).toBe('cellular');
  });

  it('cleans up listener handle on ngOnDestroy', () => {
    service.ngOnDestroy();
    expect(removeSpy).toHaveBeenCalledTimes(1);
  });
});
