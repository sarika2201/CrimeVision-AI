import { useEffect, useRef, useState } from 'react';
import { haversineDistanceKm } from '../utils/geo';

export type LocationStatus = 'locating' | 'active' | 'denied' | 'unavailable';

export interface LiveLocationResult {
  coords: [number, number];
  district: string;
  status: LocationStatus;
}

const DEFAULT_COORDS: [number, number] = [41.8827, -87.6233];
const DEFAULT_DISTRICT = 'Downtown District';

/** Minimum movement before re-geocoding (~0.1 mi) */
const MIN_GEOCODE_KM = 0.16;

/** Reverse-geocode via Nominatim; returns a human-readable district name. */
async function nominatimReverse(lat: number, lng: number): Promise<string> {
  try {
    const res = await fetch(
      `https://nominatim.openstreetmap.org/reverse?format=jsonv2&lat=${lat}&lon=${lng}`,
      {
        headers: {
          'Accept-Language': 'en',
          'User-Agent': 'CrimeVision-AI/1.0',
        },
      }
    );
    if (!res.ok) return DEFAULT_DISTRICT;
    const data = await res.json();
    const addr = (data.address ?? {}) as Record<string, string>;
    return (
      addr.suburb ??
      addr.neighbourhood ??
      addr.city_district ??
      addr.quarter ??
      addr.county ??
      addr.city ??
      addr.town ??
      DEFAULT_DISTRICT
    );
  } catch {
    return DEFAULT_DISTRICT;
  }
}

/**
 * Tracks the device's live GPS position and reverse-geocodes it into a
 * district name. Only re-geocodes when the device has moved ≥ 0.1 mi, with
 * a 1.5 s debounce to avoid spamming Nominatim.
 */
export function useLiveLocation(): LiveLocationResult {
  const [coords, setCoords] = useState<[number, number]>(DEFAULT_COORDS);
  const [district, setDistrict] = useState<string>(DEFAULT_DISTRICT);
  const [status, setStatus] = useState<LocationStatus>('locating');

  const lastGeocodedRef = useRef<[number, number] | null>(null);
  const debounceRef = useRef<number | null>(null);

  useEffect(() => {
    /** Schedule a debounced Nominatim request. Cancels any pending call. */
    const scheduleGeocode = (lat: number, lng: number) => {
      if (debounceRef.current != null) window.clearTimeout(debounceRef.current);
      debounceRef.current = window.setTimeout(async () => {
        const name = await nominatimReverse(lat, lng);
        setDistrict(name);
        lastGeocodedRef.current = [lat, lng];
      }, 1500);
    };

    if (!navigator.geolocation) {
      setStatus('unavailable');
      // Still geocode the fallback coords for a sensible district label
      scheduleGeocode(DEFAULT_COORDS[0], DEFAULT_COORDS[1]);
      return;
    }

    // Start geocoding fallback while waiting for first GPS fix
    scheduleGeocode(DEFAULT_COORDS[0], DEFAULT_COORDS[1]);

    const watchId = navigator.geolocation.watchPosition(
      (pos) => {
        const { latitude: lat, longitude: lng } = pos.coords;
        const newCoords: [number, number] = [lat, lng];
        setCoords(newCoords);
        setStatus('active');

        const prev = lastGeocodedRef.current;
        const movedEnough =
          !prev || haversineDistanceKm(prev, newCoords) >= MIN_GEOCODE_KM;

        if (movedEnough) {
          scheduleGeocode(lat, lng);
        }
      },
      (err) => {
        setStatus(err.code === err.PERMISSION_DENIED ? 'denied' : 'unavailable');
      },
      { enableHighAccuracy: true, timeout: 10_000, maximumAge: 0 }
    );

    return () => {
      navigator.geolocation.clearWatch(watchId);
      if (debounceRef.current != null) window.clearTimeout(debounceRef.current);
    };
  }, []);

  return { coords, district, status };
}
