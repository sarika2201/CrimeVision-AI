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
