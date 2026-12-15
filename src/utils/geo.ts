/** Converts degrees to radians */
function toRad(deg: number): number {
  return deg * (Math.PI / 180);
}

/** Haversine distance in kilometres between two [lat, lng] pairs */
export function haversineDistanceKm(
  a: [number, number],
  b: [number, number]
): number {
  const R = 6371; // Earth radius in km
  const dLat = toRad(b[0] - a[0]);
  const dLon = toRad(b[1] - a[1]);
  const lat1 = toRad(a[0]);
  const lat2 = toRad(b[0]);
  const x =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(lat1) * Math.cos(lat2) * Math.sin(dLon / 2) ** 2;
  return R * 2 * Math.asin(Math.sqrt(x));
}

/** Haversine distance in miles between two [lat, lng] pairs */
export function haversineDistanceMi(
  a: [number, number],
  b: [number, number]
): number {
  return haversineDistanceKm(a, b) * 0.621371;
}

/** Format a distance in miles to a human-readable string */
export function formatDistanceMi(miles: number): string {
  if (miles < 0.05) return 'nearby';
  return `${miles.toFixed(1)} mi away`;
}

/**
 * Reverse-geocodes coordinates to a readable place label using Nominatim
 * with a Photon fallback, requiring no API key.
 */
export async function reverseGeocode(
  lat: number,
  lng: number,
  mode: 'district' | 'place' = 'place'
): Promise<string | null> {
  try {
    const res = await fetch(
      `https://nominatim.openstreetmap.org/reverse?format=jsonv2&lat=${lat}&lon=${lng}`,
      { headers: { 'Accept-Language': 'en' } }
    );
    if (res.ok) {
      const data = await res.json();
      const addr = (data.address ?? {}) as Record<string, string>;
      const area =
        addr.suburb ??
        addr.neighbourhood ??
        addr.city_district ??
        addr.quarter ??
        addr.county ??
        addr.city ??
        addr.town;
      if (mode === 'district') {
        if (area) return area;
      } else {
        const place = [addr.road, area].filter(Boolean).join(', ') || data.display_name;
        if (place) return place;
      }
    }
  } catch {
    // Fall through to Photon
  }

  try {
    const res = await fetch(`https://photon.komoot.io/reverse?lat=${lat}&lon=${lng}`);
    if (res.ok) {
      const data = await res.json();
      const props = (data.features?.[0]?.properties ?? {}) as Record<string, string>;
      const area = props.district ?? props.suburb ?? props.city ?? props.town ?? props.state;
      if (mode === 'district') {
        if (area) return area;
      } else {
        const place = [props.street ?? props.name, area].filter(Boolean).join(', ');
        if (place) return place;
      }
    }
  } catch {
    // Ignore fallback failure
  }

  return null;
}
