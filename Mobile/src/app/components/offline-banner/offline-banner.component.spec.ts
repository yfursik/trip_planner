import type { ComponentFixture } from '@angular/core/testing';
import { TestBed } from '@angular/core/testing';
import type { ConnectionStatus } from '@capacitor/network';

import type { NetworkAdapter } from '../../services/network.service';
import { NETWORK_ADAPTER, NetworkService } from '../../services/network.service';

import { OfflineBannerComponent } from './offline-banner.component';

describe('OfflineBannerComponent', () => {
  let fixture: ComponentFixture<OfflineBannerComponent>;
  let emitStatusChange: ((status: ConnectionStatus) => void) | null = null;

  beforeEach(async () => {
    emitStatusChange = null;
    const adapter: NetworkAdapter = {
      getStatus: vi.fn<() => Promise<ConnectionStatus>>().mockResolvedValue({
        connected: true,
        connectionType: 'wifi',
      }),
      addListener: vi.fn<NetworkAdapter['addListener']>().mockImplementation(async (_ev, cb) => {
        emitStatusChange = cb;
        return { remove: vi.fn<() => Promise<void>>().mockResolvedValue(undefined) };
      }),
    };

    await TestBed.configureTestingModule({
      imports: [OfflineBannerComponent],
      providers: [{ provide: NETWORK_ADAPTER, useValue: adapter }],
    }).compileComponents();

    TestBed.inject(NetworkService);
    await Promise.resolve();
    await Promise.resolve();

    fixture = TestBed.createComponent(OfflineBannerComponent);
    fixture.detectChanges();
  });

  it('stays hidden when the device is online', () => {
    const banner = fixture.nativeElement.querySelector('.offline-banner');
    expect(banner).toBeNull();
  });

  it('shows offline mode notice when the device loses network connectivity', () => {
    fixture.componentRef.setInput('lastSyncedAt', '2026-12-06T12:30:00.000Z');
    emitStatusChange?.({ connected: false, connectionType: 'none' });
    fixture.detectChanges();

    const banner = fixture.nativeElement.querySelector('.offline-banner') as HTMLElement | null;
    expect(banner).not.toBeNull();
    expect(banner?.textContent).toContain('Offline mode');
    expect(banner?.textContent).toContain('Showing cached data');
  });
});
