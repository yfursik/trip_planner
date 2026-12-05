import { TestBed } from '@angular/core/testing';
import type { PermissionStatus, Position } from '@capacitor/geolocation';

import type { GeolocationAdapter } from './geolocation.service';
import { GEOLOCATION_ADAPTER, GeolocationService } from './geolocation.service';

function createFakePosition(latitude: number, longitude: number, accuracy = 14.6): Position {
  return {
    timestamp: 1_765_000_000_000,
    coords: {
      latitude,
      longitude,
      accuracy,
      altitude: null,
      altitudeAccuracy: null,
      heading: null,
      speed: null,
      magneticHeading: null,
      trueHeading: null,
      headingAccuracy: null,
      course: null,
    },
  };
}

describe('GeolocationService', () => {
  let adapter: GeolocationAdapter;
  let service: GeolocationService;

  const configure = (overrides: Partial<GeolocationAdapter> = {}) => {
    adapter = {
      isNativePlatform: vi.fn(() => true),
      checkPermissions: vi.fn<() => Promise<PermissionStatus>>().mockResolvedValue({
        location: 'granted',
        coarseLocation: 'granted',
      }),
      requestPermissions: vi.fn<() => Promise<PermissionStatus>>().mockResolvedValue({
        location: 'granted',
        coarseLocation: 'granted',
      }),
      getCurrentPosition: vi
        .fn<GeolocationAdapter['getCurrentPosition']>()
        .mockResolvedValue(createFakePosition(49.2244123, 17.6628987)),
      ...overrides,
    };

    TestBed.resetTestingModule();
    TestBed.configureTestingModule({
      providers: [{ provide: GEOLOCATION_ADAPTER, useValue: adapter }],
    });
    service = TestBed.inject(GeolocationService);
  };

  it('returns rounded coordinates when native permission is already granted', async () => {
    configure();

    const result = await service.getCurrentLocation();

    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.location.latitude).toBe(49.224412);
      expect(result.location.longitude).toBe(17.662899);
      expect(result.location.accuracyMeters).toBe(15);
    }
    expect(adapter.requestPermissions).not.toHaveBeenCalled();
    expect(service.lastKnownLocation()?.latitude).toBe(49.224412);
    expect(service.isLocating()).toBe(false);
    expect(service.errorMessage()).toBeNull();
  });

  it('requests permission on native platform when initial status is prompt', async () => {
    configure({
      checkPermissions: vi.fn<() => Promise<PermissionStatus>>().mockResolvedValue({
        location: 'prompt',
        coarseLocation: 'prompt',
      }),
      requestPermissions: vi.fn<() => Promise<PermissionStatus>>().mockResolvedValue({
        location: 'denied',
        coarseLocation: 'granted',
      }),
    });

    const result = await service.getCurrentLocation();

    expect(adapter.requestPermissions).toHaveBeenCalledTimes(1);
    expect(result.ok).toBe(true);
  });

  it('returns permission-denied error without calling GPS when native permission is denied', async () => {
    configure({
      checkPermissions: vi.fn<() => Promise<PermissionStatus>>().mockResolvedValue({
        location: 'denied',
        coarseLocation: 'denied',
      }),
      requestPermissions: vi.fn<() => Promise<PermissionStatus>>().mockResolvedValue({
        location: 'denied',
        coarseLocation: 'denied',
      }),
    });

    const result = await service.getCurrentLocation();

    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.code).toBe('permission-denied');
    }
    expect(adapter.getCurrentPosition).not.toHaveBeenCalled();
    expect(service.errorMessage()).toContain('permission');
  });

  it('skips native permission APIs on web and calls getCurrentPosition directly', async () => {
    configure({
      isNativePlatform: vi.fn(() => false),
    });

    const result = await service.getCurrentLocation();

    expect(result.ok).toBe(true);
    expect(adapter.checkPermissions).not.toHaveBeenCalled();
    expect(adapter.requestPermissions).not.toHaveBeenCalled();
    expect(adapter.getCurrentPosition).toHaveBeenCalledTimes(1);
  });

  it('classifies GPS timeout errors cleanly and supports clearError()', async () => {
    configure({
      getCurrentPosition: vi
        .fn<GeolocationAdapter['getCurrentPosition']>()
        .mockRejectedValue(new Error('Location request timed out')),
    });

    const result = await service.getCurrentLocation();

    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.code).toBe('timeout');
    }
    expect(service.errorMessage()).toContain('Timed out');

    service.clearError();
    expect(service.errorMessage()).toBeNull();
  });

  it('rejects invalid coordinates returned by the device', async () => {
    configure({
      getCurrentPosition: vi
        .fn<GeolocationAdapter['getCurrentPosition']>()
        .mockResolvedValue(createFakePosition(Number.NaN, 17.66)),
    });

    const result = await service.getCurrentLocation();

    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.code).toBe('unavailable');
    }
    expect(service.lastKnownLocation()).toBeNull();
  });
});
