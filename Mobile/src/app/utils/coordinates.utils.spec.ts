import { DEFAULT_MAP_CENTER, calculateDistanceKm, formatCoordinates, isValidCoordinates } from './coordinates.utils';

describe('coordinates.utils', () => {
  describe('isValidCoordinates', () => {
    it('accepts valid latitude and longitude values including boundaries', () => {
      expect(isValidCoordinates(DEFAULT_MAP_CENTER.latitude, DEFAULT_MAP_CENTER.longitude)).toBe(true);
      expect(isValidCoordinates(0, 0)).toBe(true);
      expect(isValidCoordinates(90, 180)).toBe(true);
      expect(isValidCoordinates(-90, -180)).toBe(true);
    });

    it('rejects out-of-range and non-finite coordinates', () => {
      expect(isValidCoordinates(90.001, 0)).toBe(false);
      expect(isValidCoordinates(-90.001, 0)).toBe(false);
      expect(isValidCoordinates(0, 180.001)).toBe(false);
      expect(isValidCoordinates(0, -180.001)).toBe(false);
      expect(isValidCoordinates(Number.NaN, 17.66)).toBe(false);
      expect(isValidCoordinates(49.22, Number.POSITIVE_INFINITY)).toBe(false);
      expect(isValidCoordinates(Number.NEGATIVE_INFINITY, 17.66)).toBe(false);
    });
  });

  describe('formatCoordinates', () => {
    it('formats coordinates with default 5-decimal precision', () => {
      expect(formatCoordinates({ latitude: 49.2244, longitude: 17.6628 })).toBe('49.22440, 17.66280');
    });

    it('supports custom precision and negative coordinates', () => {
      expect(formatCoordinates({ latitude: -33.86882, longitude: 151.20929 }, 2)).toBe('-33.87, 151.21');
    });
  });

  describe('calculateDistanceKm', () => {
    it('returns 0 for identical coordinates', () => {
      expect(calculateDistanceKm(DEFAULT_MAP_CENTER, DEFAULT_MAP_CENTER)).toBe(0);
    });

    it('computes accurate Haversine distance between Prague and Zlin symmetrically', () => {
      const prague = { latitude: 50.0755, longitude: 14.4378 };
      const zlin = { latitude: 49.2244, longitude: 17.6628 };

      const forward = calculateDistanceKm(prague, zlin);
      const backward = calculateDistanceKm(zlin, prague);

      expect(forward).toBeGreaterThan(245);
      expect(forward).toBeLessThan(260);
      expect(forward).toBe(backward);
    });
  });
});
