import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { firstValueFrom, timeout } from 'rxjs';

import { environment } from '../../environments/environment';
import type { DateOptionDto, ExpenseDto, LocationDto, SettlementDto, TripDto, TripSummaryDto } from '../models';

import { NetworkService } from './network.service';
import type { CachedEntry } from './offline-cache.service';
import { OfflineCacheService } from './offline-cache.service';

export interface DataResult<T> {
  data: T;
  source: 'network' | 'cache';
  updatedAt: string;
}

const REQUEST_TIMEOUT_MS = 8000;

@Injectable({
  providedIn: 'root',
})
export class TripDataService {
  private readonly http = inject(HttpClient);
  private readonly network = inject(NetworkService);
  private readonly cache = inject(OfflineCacheService);

  private readonly apiBaseUrl = environment.apiBaseUrl.replace(/\/+$/, '');

  getUserTrips(userId: string): Promise<DataResult<TripSummaryDto[]>> {
    return this.fetchWithOfflineFallback(
      `${this.apiBaseUrl}/users/${encodeURIComponent(userId)}/trips`,
      () => this.cache.getUserTrips(userId),
      (data) => this.cache.saveUserTrips(userId, data),
    );
  }

  getTrip(tripId: string): Promise<DataResult<TripDto>> {
    return this.fetchWithOfflineFallback(
      `${this.apiBaseUrl}/trips/${encodeURIComponent(tripId)}`,
      () => this.cache.getTrip(tripId),
      (data) => this.cache.saveTrip(data),
    );
  }

  getLocations(tripId: string): Promise<DataResult<LocationDto[]>> {
    return this.fetchWithOfflineFallback(
      `${this.apiBaseUrl}/trips/${encodeURIComponent(tripId)}/locations`,
      () => this.cache.getLocations(tripId),
      (data) => this.cache.saveLocations(tripId, data),
    );
  }

  getDateOptions(tripId: string): Promise<DataResult<DateOptionDto[]>> {
    return this.fetchWithOfflineFallback(
      `${this.apiBaseUrl}/trips/${encodeURIComponent(tripId)}/dates`,
      () => this.cache.getDateOptions(tripId),
      (data) => this.cache.saveDateOptions(tripId, data),
    );
  }

  getExpenses(tripId: string): Promise<DataResult<ExpenseDto[]>> {
    return this.fetchWithOfflineFallback(
      `${this.apiBaseUrl}/trips/${encodeURIComponent(tripId)}/expenses`,
      () => this.cache.getExpenses(tripId),
      (data) => this.cache.saveExpenses(tripId, data),
    );
  }

  getSettlement(tripId: string): Promise<DataResult<SettlementDto>> {
    return this.fetchWithOfflineFallback(
      `${this.apiBaseUrl}/trips/${encodeURIComponent(tripId)}/expenses/settlement`,
      () => this.cache.getSettlement(tripId),
      (data) => this.cache.saveSettlement(tripId, data),
    );
  }

  saveLocalLocations(tripId: string, locations: LocationDto[]): Promise<CachedEntry<LocationDto[]>> {
    return this.cache.saveLocations(tripId, locations);
  }

  private async fetchWithOfflineFallback<T>(
    url: string,
    readCache: () => Promise<CachedEntry<T> | null>,
    writeCache: (data: T) => Promise<CachedEntry<T>>,
  ): Promise<DataResult<T>> {
    if (this.network.isOnline()) {
      try {
        const freshData = await firstValueFrom(this.http.get<T>(url).pipe(timeout(REQUEST_TIMEOUT_MS)));
        const saved = await writeCache(freshData);
        return {
          data: saved.data,
          source: 'network',
          updatedAt: saved.updatedAt,
        };
      } catch (networkError) {
        const cached = await readCache();
        if (cached) {
          return {
            data: cached.data,
            source: 'cache',
            updatedAt: cached.updatedAt,
          };
        }
        throw networkError;
      }
    }

    const cached = await readCache();
    if (cached) {
      return {
        data: cached.data,
        source: 'cache',
        updatedAt: cached.updatedAt,
      };
    }

    throw new Error('You are offline and no cached data is available yet.');
  }
}
