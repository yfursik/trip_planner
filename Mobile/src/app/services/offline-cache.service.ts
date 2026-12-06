import { Injectable, InjectionToken, inject } from '@angular/core';
import { Preferences } from '@capacitor/preferences';

import type { DateOptionDto, ExpenseDto, LocationDto, SettlementDto, TripDto, TripSummaryDto } from '../models';

export interface PreferencesAdapter {
  get(options: { key: string }): Promise<{ value: string | null }>;
  set(options: { key: string; value: string }): Promise<void>;
  remove(options: { key: string }): Promise<void>;
  keys(): Promise<{ keys: string[] }>;
}

export interface CachedEntry<T> {
  data: T;
  updatedAt: string;
}

export const CACHE_KEY_PREFIX = 'tp_cache:';
const USER_ID_KEY = 'tp_user_id';

export const PREFERENCES_ADAPTER = new InjectionToken<PreferencesAdapter>('PREFERENCES_ADAPTER', {
  providedIn: 'root',
  factory: () => ({
    get: (options) => Preferences.get(options),
    set: (options) => Preferences.set(options),
    remove: (options) => Preferences.remove(options),
    keys: () => Preferences.keys(),
  }),
});

@Injectable({
  providedIn: 'root',
})
export class OfflineCacheService {
  private readonly storage = inject(PREFERENCES_ADAPTER);

  async getStoredUserId(): Promise<string | null> {
    const { value } = await this.storage.get({ key: USER_ID_KEY });
    return value && value.trim().length > 0 ? value : null;
  }

  async setStoredUserId(userId: string): Promise<void> {
    await this.storage.set({ key: USER_ID_KEY, value: userId });
  }

  async save<T>(cacheKey: string, data: T): Promise<CachedEntry<T>> {
    const entry: CachedEntry<T> = {
      data,
      updatedAt: new Date().toISOString(),
    };
    await this.storage.set({
      key: this.fullKey(cacheKey),
      value: JSON.stringify(entry),
    });
    return entry;
  }

  async load<T>(cacheKey: string): Promise<CachedEntry<T> | null> {
    const fullKey = this.fullKey(cacheKey);
    const { value } = await this.storage.get({ key: fullKey });
    if (!value) {
      return null;
    }

    try {
      const parsed = JSON.parse(value) as Partial<CachedEntry<T>>;
      if (typeof parsed !== 'object' || parsed === null || !('data' in parsed)) {
        await this.storage.remove({ key: fullKey });
        return null;
      }

      return {
        data: parsed.data as T,
        updatedAt: typeof parsed.updatedAt === 'string' ? parsed.updatedAt : new Date(0).toISOString(),
      };
    } catch {
      await this.storage.remove({ key: fullKey });
      return null;
    }
  }

  async remove(cacheKey: string): Promise<void> {
    await this.storage.remove({ key: this.fullKey(cacheKey) });
  }

  saveUserTrips(userId: string, trips: TripSummaryDto[]): Promise<CachedEntry<TripSummaryDto[]>> {
    return this.save(`users:${userId}:trips`, trips);
  }

  getUserTrips(userId: string): Promise<CachedEntry<TripSummaryDto[]> | null> {
    return this.load<TripSummaryDto[]>(`users:${userId}:trips`);
  }

  saveTrip(trip: TripDto): Promise<CachedEntry<TripDto>> {
    return this.save(`trips:${trip.id}:detail`, trip);
  }

  getTrip(tripId: string): Promise<CachedEntry<TripDto> | null> {
    return this.load<TripDto>(`trips:${tripId}:detail`);
  }

  saveLocations(tripId: string, locations: LocationDto[]): Promise<CachedEntry<LocationDto[]>> {
    return this.save(`trips:${tripId}:locations`, locations);
  }

  getLocations(tripId: string): Promise<CachedEntry<LocationDto[]> | null> {
    return this.load<LocationDto[]>(`trips:${tripId}:locations`);
  }

  saveDateOptions(tripId: string, dates: DateOptionDto[]): Promise<CachedEntry<DateOptionDto[]>> {
    return this.save(`trips:${tripId}:dates`, dates);
  }

  getDateOptions(tripId: string): Promise<CachedEntry<DateOptionDto[]> | null> {
    return this.load<DateOptionDto[]>(`trips:${tripId}:dates`);
  }

  saveExpenses(tripId: string, expenses: ExpenseDto[]): Promise<CachedEntry<ExpenseDto[]>> {
    return this.save(`trips:${tripId}:expenses`, expenses);
  }

  getExpenses(tripId: string): Promise<CachedEntry<ExpenseDto[]> | null> {
    return this.load<ExpenseDto[]>(`trips:${tripId}:expenses`);
  }

  saveSettlement(tripId: string, settlement: SettlementDto): Promise<CachedEntry<SettlementDto>> {
    return this.save(`trips:${tripId}:settlement`, settlement);
  }

  getSettlement(tripId: string): Promise<CachedEntry<SettlementDto> | null> {
    return this.load<SettlementDto>(`trips:${tripId}:settlement`);
  }

  async clearTripCache(tripId: string): Promise<void> {
    const tripPrefix = `${CACHE_KEY_PREFIX}trips:${tripId}:`;
    const { keys } = await this.storage.keys();
    const matchingKeys = keys.filter((key) => key.startsWith(tripPrefix));
    await Promise.all(matchingKeys.map((key) => this.storage.remove({ key })));
  }

  async clearAllCache(): Promise<void> {
    const { keys } = await this.storage.keys();
    const cacheKeys = keys.filter((key) => key.startsWith(CACHE_KEY_PREFIX));
    await Promise.all(cacheKeys.map((key) => this.storage.remove({ key })));
  }

  private fullKey(cacheKey: string): string {
    return `${CACHE_KEY_PREFIX}${cacheKey}`;
  }
}
