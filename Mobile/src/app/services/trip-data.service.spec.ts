import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import type { ConnectionStatus } from '@capacitor/network';

import { environment } from '../../environments/environment';
import type { ExpenseDto, LocationDto, SettlementDto } from '../models';

import type { NetworkAdapter } from './network.service';
import { NETWORK_ADAPTER, NetworkService } from './network.service';
import type { PreferencesAdapter } from './offline-cache.service';
import { OfflineCacheService, PREFERENCES_ADAPTER } from './offline-cache.service';
import { TripDataService } from './trip-data.service';

const SAMPLE_LOCATIONS: LocationDto[] = [
  {
    id: 'loc-1',
    tripId: 'trip-1',
    name: 'Zlin Castle',
    description: 'Start point',
    latitude: 49.2265,
    longitude: 17.6669,
    addedById: 'user-1',
    addedByName: 'Vitalik',
    createdAt: '2026-12-06T12:00:00.000Z',
  },
];

describe('TripDataService', () => {
  let httpController: HttpTestingController;
  let tripData: TripDataService;
  let cache: OfflineCacheService;
  let emitNetworkChange: ((status: ConnectionStatus) => void) | null = null;

  const baseUrl = environment.apiBaseUrl.replace(/\/+$/, '');

  beforeEach(async () => {
    emitNetworkChange = null;
    const store = new Map<string, string>();

    const preferencesAdapter: PreferencesAdapter = {
      get: async ({ key }) => ({ value: store.get(key) ?? null }),
      set: async ({ key, value }) => {
        store.set(key, value);
      },
      remove: async ({ key }) => {
        store.delete(key);
      },
      keys: async () => ({ keys: [...store.keys()] }),
    };

    const networkAdapter: NetworkAdapter = {
      getStatus: vi.fn<() => Promise<ConnectionStatus>>().mockResolvedValue({
        connected: true,
        connectionType: 'wifi',
      }),
      addListener: vi.fn<NetworkAdapter['addListener']>().mockImplementation(async (_ev, cb) => {
        emitNetworkChange = cb;
        return { remove: vi.fn<() => Promise<void>>().mockResolvedValue(undefined) };
      }),
    };

    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        { provide: PREFERENCES_ADAPTER, useValue: preferencesAdapter },
        { provide: NETWORK_ADAPTER, useValue: networkAdapter },
      ],
    });

    TestBed.inject(NetworkService);
    await Promise.resolve();
    await Promise.resolve();

    httpController = TestBed.inject(HttpTestingController);
    tripData = TestBed.inject(TripDataService);
    cache = TestBed.inject(OfflineCacheService);
  });

  afterEach(() => {
    httpController.verify();
  });

  it('fetches locations from Backend API when online and writes them into offline cache', async () => {
    const pending = tripData.getLocations('trip-1');

    const req = httpController.expectOne(`${baseUrl}/trips/trip-1/locations`);
    expect(req.request.method).toBe('GET');
    req.flush(SAMPLE_LOCATIONS);

    const result = await pending;
    expect(result.source).toBe('network');
    expect(result.data).toEqual(SAMPLE_LOCATIONS);

    const cached = await cache.getLocations('trip-1');
    expect(cached?.data).toEqual(SAMPLE_LOCATIONS);
  });

  it('returns cached locations without network calls when offline', async () => {
    await cache.saveLocations('trip-1', SAMPLE_LOCATIONS);
    emitNetworkChange?.({ connected: false, connectionType: 'none' });

    const result = await tripData.getLocations('trip-1');

    expect(result.source).toBe('cache');
    expect(result.data).toEqual(SAMPLE_LOCATIONS);
  });

  it('falls back to cached data when online API request fails', async () => {
    await cache.saveLocations('trip-1', SAMPLE_LOCATIONS);

    const pending = tripData.getLocations('trip-1');
    const req = httpController.expectOne(`${baseUrl}/trips/trip-1/locations`);
    req.flush('Server unavailable', { status: 503, statusText: 'Service Unavailable' });

    const result = await pending;
    expect(result.source).toBe('cache');
    expect(result.data).toEqual(SAMPLE_LOCATIONS);
  });

  it('throws a descriptive error when offline and no cached data exists', async () => {
    emitNetworkChange?.({ connected: false, connectionType: 'none' });

    await expect(tripData.getLocations('trip-missing')).rejects.toThrow(/offline/i);
  });

  it('fetches and caches trip expenses and debt settlement endpoints', async () => {
    const expenses: ExpenseDto[] = [
      {
        id: 'exp-1',
        payerId: 'u1',
        payerName: 'Egor',
        description: 'Hotel',
        amount: 300,
        createdAt: '2026-12-06T12:00:00.000Z',
        shares: [{ userId: 'u1', amount: 100 }],
      },
    ];
    const settlement: SettlementDto = {
      total: 300,
      balances: [{ userId: 'u1', displayName: 'Egor', paid: 300, owed: 100, net: 200 }],
      transfers: [{ fromUserId: 'u2', fromName: 'Vitalik', toUserId: 'u1', toName: 'Egor', amount: 100 }],
    };

    const expPending = tripData.getExpenses('trip-1');
    httpController.expectOne(`${baseUrl}/trips/trip-1/expenses`).flush(expenses);
    const expResult = await expPending;
    expect(expResult.source).toBe('network');
    expect(expResult.data).toEqual(expenses);

    const setPending = tripData.getSettlement('trip-1');
    httpController.expectOne(`${baseUrl}/trips/trip-1/expenses/settlement`).flush(settlement);
    const setResult = await setPending;
    expect(setResult.source).toBe('network');
    expect(setResult.data).toEqual(settlement);
  });
});
