import { TestBed } from '@angular/core/testing';

import type { ExpenseDto, LocationDto, SettlementDto, TripSummaryDto } from '../models';

import type { PreferencesAdapter } from './offline-cache.service';
import { CACHE_KEY_PREFIX, OfflineCacheService, PREFERENCES_ADAPTER } from './offline-cache.service';

function createMemoryStorage(initial: Record<string, string> = {}): {
  store: Map<string, string>;
  adapter: PreferencesAdapter;
} {
  const store = new Map<string, string>(Object.entries(initial));
  const adapter: PreferencesAdapter = {
    get: async ({ key }) => ({ value: store.has(key) ? (store.get(key) ?? null) : null }),
    set: async ({ key, value }) => {
      store.set(key, value);
    },
    remove: async ({ key }) => {
      store.delete(key);
    },
    keys: async () => ({ keys: [...store.keys()] }),
  };
  return { store, adapter };
}

describe('OfflineCacheService', () => {
  let store: Map<string, string>;
  let service: OfflineCacheService;

  beforeEach(() => {
    const memory = createMemoryStorage();
    store = memory.store;

    TestBed.configureTestingModule({
      providers: [{ provide: PREFERENCES_ADAPTER, useValue: memory.adapter }],
    });
    service = TestBed.inject(OfflineCacheService);
  });

  it('stores and retrieves userId independently from cache entries', async () => {
    expect(await service.getStoredUserId()).toBeNull();

    await service.setStoredUserId('user-123');
    expect(await service.getStoredUserId()).toBe('user-123');
  });

  it('saves and loads trip locations, trips, expenses, and settlements', async () => {
    const trips: TripSummaryDto[] = [{ id: 'trip-1', name: 'Alps Weekend', inviteCode: 'ABCD2345', memberCount: 3 }];
    const locations: LocationDto[] = [
      {
        id: 'loc-1',
        tripId: 'trip-1',
        name: 'Zlin Castle',
        description: 'Meeting point',
        latitude: 49.2265,
        longitude: 17.6669,
        addedById: 'user-1',
        addedByName: 'Vitalik',
        createdAt: '2026-12-06T12:00:00.000Z',
      },
    ];
    const expenses: ExpenseDto[] = [
      {
        id: 'exp-1',
        payerId: 'user-1',
        payerName: 'Vitalik',
        description: 'Train tickets',
        amount: 450,
        createdAt: '2026-12-06T12:10:00.000Z',
        shares: [{ userId: 'user-1', amount: 150 }],
      },
    ];
    const settlement: SettlementDto = {
      total: 450,
      balances: [{ userId: 'user-1', displayName: 'Vitalik', paid: 450, owed: 150, net: 300 }],
      transfers: [
        {
          fromUserId: 'user-2',
          fromName: 'Ruslana',
          toUserId: 'user-1',
          toName: 'Vitalik',
          amount: 150,
        },
      ],
    };

    await service.saveUserTrips('user-1', trips);
    await service.saveLocations('trip-1', locations);
    await service.saveExpenses('trip-1', expenses);
    await service.saveSettlement('trip-1', settlement);

    expect((await service.getUserTrips('user-1'))?.data).toEqual(trips);
    expect((await service.getLocations('trip-1'))?.data).toEqual(locations);
    expect((await service.getExpenses('trip-1'))?.data).toEqual(expenses);
    expect((await service.getSettlement('trip-1'))?.data).toEqual(settlement);
  });

  it('handles corrupted JSON safely by returning null and removing the bad key', async () => {
    const rawKey = `${CACHE_KEY_PREFIX}trips:trip-broken:locations`;
    store.set(rawKey, '{not-valid-json');

    const result = await service.getLocations('trip-broken');

    expect(result).toBeNull();
    expect(store.has(rawKey)).toBe(false);
  });

  it('clears only the target trip cache without affecting other trips or userId', async () => {
    await service.setStoredUserId('user-1');
    await service.saveLocations('trip-1', []);
    await service.saveExpenses('trip-1', []);
    await service.saveLocations('trip-2', []);

    await service.clearTripCache('trip-1');

    expect(await service.getLocations('trip-1')).toBeNull();
    expect(await service.getExpenses('trip-1')).toBeNull();
    expect(await service.getLocations('trip-2')).not.toBeNull();
    expect(await service.getStoredUserId()).toBe('user-1');
  });

  it('clearAllCache wipes all cached items while preserving stored userId', async () => {
    await service.setStoredUserId('user-1');
    await service.saveLocations('trip-1', []);
    await service.saveUserTrips('user-1', []);

    await service.clearAllCache();

    expect(await service.getLocations('trip-1')).toBeNull();
    expect(await service.getUserTrips('user-1')).toBeNull();
    expect(await service.getStoredUserId()).toBe('user-1');
  });
});
