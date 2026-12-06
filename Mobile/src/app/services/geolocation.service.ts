import { Injectable, InjectionToken, inject, signal } from '@angular/core';
import { Capacitor } from '@capacitor/core';
import type { PermissionStatus, Position, PositionOptions } from '@capacitor/geolocation';
import { Geolocation } from '@capacitor/geolocation';

import type { MapCoordinates } from '../utils/coordinates.utils';
import { isValidCoordinates } from '../utils/coordinates.utils';

export interface UserLocation extends MapCoordinates {
  accuracyMeters: number | null;
  timestamp: number;
}

export type GeolocationErrorCode = 'permission-denied' | 'timeout' | 'unavailable' | 'unknown';

export type GeolocationResult =
  { ok: true; location: UserLocation } | { ok: false; code: GeolocationErrorCode; message: string };

export interface GeolocationAdapter {
  isNativePlatform(): boolean;
  checkPermissions(): Promise<PermissionStatus>;
  requestPermissions(): Promise<PermissionStatus>;
  getCurrentPosition(options?: PositionOptions): Promise<Position>;
}

const DEFAULT_POSITION_OPTIONS: PositionOptions = {
  enableHighAccuracy: true,
  timeout: 10_000,
  maximumAge: 30_000,
};

export const GEOLOCATION_ADAPTER = new InjectionToken<GeolocationAdapter>('GEOLOCATION_ADAPTER', {
  providedIn: 'root',
  factory: () => ({
    isNativePlatform: () => Capacitor.isNativePlatform(),
    checkPermissions: () => Geolocation.checkPermissions(),
    requestPermissions: () => Geolocation.requestPermissions(),
    getCurrentPosition: (options?: PositionOptions) => Geolocation.getCurrentPosition(options),
  }),
});

function hasGrantedLocationPermission(status: PermissionStatus): boolean {
  return status.location === 'granted' || status.coarseLocation === 'granted';
}

function classifyGeolocationError(error: unknown): { code: GeolocationErrorCode; message: string } {
  const rawMessage =
    error instanceof Error
      ? error.message
      : typeof error === 'object' && error !== null && 'message' in error
        ? String((error as { message: unknown }).message)
        : '';
  const normalized = rawMessage.toLowerCase();

  const numericCode =
    typeof error === 'object' && error !== null && 'code' in error ? Number((error as { code: unknown }).code) : NaN;

  if (numericCode === 1 || normalized.includes('denied') || normalized.includes('permission')) {
    return {
      code: 'permission-denied',
      message: 'Location permission was denied. Enable GPS access in device or browser settings.',
    };
  }

  if (numericCode === 3 || normalized.includes('timeout') || normalized.includes('timed out')) {
    return {
      code: 'timeout',
      message: 'Timed out while waiting for a GPS fix. Try again in an open area.',
    };
  }

  if (
    numericCode === 2 ||
    normalized.includes('unavailable') ||
    normalized.includes('disabled') ||
    normalized.includes('not supported')
  ) {
    return {
      code: 'unavailable',
      message: 'Location services are currently unavailable on this device.',
    };
  }

  return {
    code: 'unknown',
    message: rawMessage || 'Could not determine your current location.',
  };
}

@Injectable({
  providedIn: 'root',
})
export class GeolocationService {
  private readonly adapter = inject(GEOLOCATION_ADAPTER);

  private readonly _lastKnownLocation = signal<UserLocation | null>(null);
  private readonly _isLocating = signal(false);
  private readonly _errorMessage = signal<string | null>(null);

  readonly lastKnownLocation = this._lastKnownLocation.asReadonly();
  readonly isLocating = this._isLocating.asReadonly();
  readonly errorMessage = this._errorMessage.asReadonly();

  async ensurePermission(): Promise<boolean> {
    if (!this.adapter.isNativePlatform()) {
      return true;
    }

    const current = await this.adapter.checkPermissions();
    if (hasGrantedLocationPermission(current)) {
      return true;
    }

    const requested = await this.adapter.requestPermissions();
    return hasGrantedLocationPermission(requested);
  }

  async getCurrentLocation(options?: PositionOptions): Promise<GeolocationResult> {
    this._isLocating.set(true);
    this._errorMessage.set(null);

    try {
      const granted = await this.ensurePermission();
      if (!granted) {
        const message = 'Location permission was denied. Enable GPS access in device settings to use this feature.';
        this._errorMessage.set(message);
        return { ok: false, code: 'permission-denied', message };
      }

      const position = await this.adapter.getCurrentPosition({
        ...DEFAULT_POSITION_OPTIONS,
        ...options,
      });

      const { latitude, longitude, accuracy } = position.coords;
      if (!isValidCoordinates(latitude, longitude)) {
        const message = 'Received invalid GPS coordinates from the device.';
        this._errorMessage.set(message);
        return { ok: false, code: 'unavailable', message };
      }

      const location: UserLocation = {
        latitude: Number(latitude.toFixed(6)),
        longitude: Number(longitude.toFixed(6)),
        accuracyMeters: Number.isFinite(accuracy) ? Math.round(accuracy) : null,
        timestamp: position.timestamp || Date.now(),
      };

      this._lastKnownLocation.set(location);
      return { ok: true, location };
    } catch (error) {
      const classified = classifyGeolocationError(error);
      this._errorMessage.set(classified.message);
      return { ok: false, code: classified.code, message: classified.message };
    } finally {
      this._isLocating.set(false);
    }
  }

  clearError(): void {
    this._errorMessage.set(null);
  }
}
