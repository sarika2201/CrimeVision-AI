import express from "express";
import http from "http";
import path from "path";
import { createServer as createViteServer } from "vite";
import mongoose from "mongoose";
import Incident from "./server/models/Incident.js";
import app from "./server/app.js";
import { connectDB } from "./server/database/db.js";
import { initSocket } from "./server/sockets/socket.js";
import { notFound } from "./server/middleware/notFound.js";

const PORT = 3000;

// Health check endpoint
app.get("/api/health", (_req, res) => {
  res.json({ status: "ok", app: "CrimeVision AI", timestamp: new Date().toISOString() });
});

type LatLng = [number, number];

const coordinatePattern = /^\s*(-?\d+(?:\.\d+)?)\s*,\s*(-?\d+(?:\.\d+)?)\s*$/;

// Named local landmarks that are not yet indexed by the public geocoder.
// Keep these aliases precise rather than guessing from a partial search result.
const LOCATION_ALIASES: Record<string, LatLng> = {
  'shyamal heights': [22.302889, 73.266222],
  'shyamal heights vadodara': [22.302889, 73.266222],
};

async function resolveLocation(location: string): Promise<LatLng> {
  const normalizedLocation = location.trim().toLowerCase().replace(/\s+/g, ' ');
  const aliasedLocation =
    LOCATION_ALIASES[normalizedLocation] ??
    (normalizedLocation.startsWith('shyamal heights') ? LOCATION_ALIASES['shyamal heights'] : undefined);
  if (aliasedLocation) return aliasedLocation;

  const coordinateMatch = location.match(coordinatePattern);
  if (coordinateMatch) {
    const lat = Number(coordinateMatch[1]);
    const lng = Number(coordinateMatch[2]);
    if (lat >= -90 && lat <= 90 && lng >= -180 && lng <= 180) return [lat, lng];
  }

  // Try the exact phrase first, then a country-qualified phrase. This keeps
  // ordinary place names global while helping local landmarks without forcing
  // users to enter coordinates.
  const queries = [location, `${location}, India`];
  for (const query of queries) {
    const response = await fetch(
      `https://nominatim.openstreetmap.org/search?format=jsonv2&addressdetails=1&limit=5&q=${encodeURIComponent(query)}`,
      { headers: { 'User-Agent': 'CrimeVision-AI/1.0' } }
    );
    const results = await response.json();
    if (response.ok && Array.isArray(results) && results[0]) {
      return [Number(results[0].lat), Number(results[0].lon)];
    }
  }

  // Photon is an independent OpenStreetMap search index and fills gaps where
  // a new POI has not appeared in Nominatim yet. Only accept a result whose
  // name actually contains the requested significant words.
  try {
    const response = await fetch(
      `https://photon.komoot.io/api/?limit=8&q=${encodeURIComponent(location)}`,
      { headers: { 'User-Agent': 'CrimeVision-AI/1.0' } }
    );
    const data = await response.json();
    const significantWords = normalizedLocation.split(/[^a-z0-9]+/).filter((word) => word.length > 2);
    const match = Array.isArray(data.features) && data.features.find((feature: any) => {
      const properties = feature.properties ?? {};
      const label = Object.values(properties).join(' ').toLowerCase();
      return significantWords.every((word) => label.includes(word));
    });
    if (match?.geometry?.coordinates?.length >= 2) {
      return [Number(match.geometry.coordinates[1]), Number(match.geometry.coordinates[0])];
    }
  } catch {
    // Preserve the more useful message below if the fallback provider is down.
  }

  throw new Error(`Could not find "${location}". Try adding the city or a full address.`);
}

function haversineDistanceKm(a: LatLng, b: LatLng): number {
  const R = 6371;
  const dLat = ((b[0] - a[0]) * Math.PI) / 180;
  const dLon = ((b[1] - a[1]) * Math.PI) / 180;
  const lat1 = (a[0] * Math.PI) / 180;
  const lat2 = (b[0] * Math.PI) / 180;
  const x =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(lat1) * Math.cos(lat2) * Math.sin(dLon / 2) ** 2;
  return R * 2 * Math.asin(Math.sqrt(x));
}

function areRoutesDistinct(r1: LatLng[], r2: LatLng[]): boolean {
  if (!r1.length || !r2.length) return false;
  const samples = 16;
  let separatedSamples = 0;
  for (let index = 1; index < samples - 1; index++) {
    const p1 = r1[Math.round((index / (samples - 1)) * (r1.length - 1))];
    const p2 = r2[Math.round((index / (samples - 1)) * (r2.length - 1))];
    if (haversineDistanceKm(p1, p2) > 0.04) separatedSamples++;
  }
  return separatedSamples >= 2;
}

async function getRoadRoutes(origin: LatLng, destination: LatLng) {
  const [originLat, originLng] = origin;
  const [destinationLat, destinationLng] = destination;

  // ── Primary OSRM call: request up to 3 alternatives ─────────────────────
  const primaryResponse = await fetch(
    `https://router.project-osrm.org/route/v1/driving/${originLng},${originLat};${destinationLng},${destinationLat}?overview=full&geometries=geojson&alternatives=3`
  );
  const primaryData = await primaryResponse.json();
  if (!primaryResponse.ok || primaryData.code !== 'Ok' || !Array.isArray(primaryData.routes) || primaryData.routes.length === 0) {
    throw new Error(primaryData.message || 'No drivable route was found for these locations.');
  }

  const parseRoute = (route: any) => ({
    latLngCoords: route.geometry.coordinates.map(([lng, lat]: [number, number]) => [lat, lng] as LatLng),
    durationMinutes: Math.max(1, Math.round(route.duration / 60)),
    distanceMiles: Number((route.distance / 1609.344).toFixed(1)),
  });

  const allRoutes = primaryData.routes.map(parseRoute);

  // ── Waypoint-nudge supplemental routes ───────────────────────────────────
  // Try 3 perpendicular nudge offsets along the OD midpoint axis to coax OSRM
  // onto different road corridors.
  const midLat = (originLat + destinationLat) / 2;
  const midLng = (originLng + destinationLng) / 2;
  const dLat = destinationLat - originLat;
  const dLng = destinationLng - originLng;
  const perpLength = Math.hypot(dLat, dLng) || 1;
  const perpLat = -dLng / perpLength;
  const perpLng = dLat / perpLength;

  const nudgeOffsets = [0.008, -0.008, 0.016, -0.016, 0.006];
  const waypointFetches = nudgeOffsets.map(async (offset) => {
    try {
      const wpLat = midLat + perpLat * offset;
      const wpLng = midLng + perpLng * offset;
      const r = await fetch(
        `https://router.project-osrm.org/route/v1/driving/${originLng},${originLat};${wpLng},${wpLat};${destinationLng},${destinationLat}?overview=full&geometries=geojson`
      );
      const d = await r.json();
      if (r.ok && d.code === 'Ok' && Array.isArray(d.routes) && d.routes.length > 0) {
        return parseRoute(d.routes[0]);
      }
    } catch { /* ignore individual failures */ }
    return null;
  });

  const waypointRoutes = (await Promise.all(waypointFetches)).filter(Boolean) as typeof allRoutes;
  allRoutes.push(...waypointRoutes);

  // ── Deduplicate: keep only genuinely distinct paths ──────────────────────
  const distinct: typeof allRoutes = [];
  for (const route of allRoutes) {
    const isNew = distinct.every((existing) => areRoutesDistinct(existing.latLngCoords, route.latLngCoords));
    if (isNew) distinct.push(route);
  }

  return distinct;
}


const FALLBACK_INCIDENTS = [
  { title: "Recent Incident Nearby", category: "Suspicious Activity", severity: "High", location: "5th & Elm St", lat: 41.8855, lng: -87.6270 },
  { title: "Robbery Cluster Vector", category: "Robbery", severity: "Critical", location: "Broadway & 12th Ave", lat: 41.8790, lng: -87.6190 },
  { title: "Vandalism Spree Intercepted", category: "Vandalism", severity: "Moderate", location: "Industrial Park Way", lat: 41.8762, lng: -87.6310 },
  { title: "Traffic Collision & Glass Debris", category: "Traffic Hazard", severity: "Low", location: "McCormick Place North", lat: 41.8835, lng: -87.6165 },
];

async function getIncidentsForRouting() {
  if (mongoose.connection.readyState === 1 && process.env.MONGO_URI) {
    try {
      const dbIncidents = await (Incident as any).find({ lat: { $ne: null }, lng: { $ne: null } }).lean();
      if (dbIncidents && dbIncidents.length > 0) {
        return dbIncidents;
      }
    } catch (e) {
      console.warn("Failed to fetch MongoDB incidents for route safety, using fallback:", e);
    }
  }
  return FALLBACK_INCIDENTS;
}

function calculateRouteSafety(latLngCoords: LatLng[], incidents: Array<any>) {
  const step = Math.max(1, Math.floor(latLngCoords.length / 40));
  const sampledPoints: LatLng[] = [];
  for (let i = 0; i < latLngCoords.length; i += step) {
    sampledPoints.push(latLngCoords[i]);
  }

  let totalPenalty = 0;
  const warnings: string[] = [];
  const matchedIncidents = new Set<string>();

  for (const inc of incidents) {
    if (inc.lat == null || inc.lng == null) continue;
    const incPos: LatLng = [inc.lat, inc.lng];

    let isNearRoute = false;
    for (const pt of sampledPoints) {
      const distKm = haversineDistanceKm(pt, incPos);
      if (distKm <= 0.15) {
        isNearRoute = true;
        break;
      }
    }

    if (isNearRoute) {
      const key = `${inc.category}-${inc.location}-${inc.severity}`;
      if (!matchedIncidents.has(key)) {
        matchedIncidents.add(key);
        let penalty = 5;
        if (inc.severity === "Critical") penalty = 25;
        else if (inc.severity === "High") penalty = 15;
        else if (inc.severity === "Moderate") penalty = 8;
        else if (inc.severity === "Low") penalty = 3;

        totalPenalty += penalty;

        if (inc.severity === "Critical" || inc.severity === "High") {
          warnings.push(`Recent ${inc.severity} incident (${inc.category}) near ${inc.location}`);
        } else if (warnings.length === 0 && inc.severity === "Moderate") {
          warnings.push(`Moderate risk activity reported near ${inc.location}`);
        }
      }
    }
  }

  const rawScore = 100 - totalPenalty;
  const safetyScore = Math.max(15, Math.min(99, rawScore));

  let riskLevel: 'Minimal' | 'Moderate' | 'High' = 'Minimal';
  if (safetyScore < 50) {
    riskLevel = 'High';
  } else if (safetyScore < 80) {
    riskLevel = 'Moderate';
  }

  const highlights: string[] = [];
  if (totalPenalty === 0) {
    highlights.push("Zero Reported Incidents", "High Patrol Area", "CCTV Monitored");
  } else if (safetyScore >= 80) {
    highlights.push("Well Lit Corridor", "Active Law Enforcement Monitoring");
  } else if (safetyScore >= 50) {
    highlights.push("Frequent Patrol Area", "Moderate Lighting");
  } else {
    highlights.push("High Caution Required", "Increased Patrol Dispatching");
  }

  return {
    safetyScore,
    riskLevel,
    highlights,
    warnings,
  };
}

// AI Safe Route Optimization API
// Routing is powered by OSRM and incident data, so it must not consume the
// restrictive Gemini quota used only by AI-generation endpoints.
app.post("/api/saferoute", async (req, res) => {
  try {
    const { origin = "Current Location", destination = "Downtown Hub" } = req.body || {};
    const [originCoords, destinationCoords] = await Promise.all([
      resolveLocation(origin),
      resolveLocation(destination),
    ]);

    const roadRoutes = await getRoadRoutes(originCoords, destinationCoords);
    const incidents = await getIncidentsForRouting();
    const toPathCoords = (coords: LatLng[]) => coords.map(([lat, lng]) => ({ x: lng, y: lat }));
    const scoredRoutes = roadRoutes.map((roadRoute) => ({
      ...roadRoute,
      ...calculateRouteSafety(roadRoute.latLngCoords, incidents),
    }));
    const recommendedIndex = scoredRoutes.reduce(
      (best, route, index) =>
        route.safetyScore > scoredRoutes[best].safetyScore ||
        (route.safetyScore === scoredRoutes[best].safetyScore &&
          route.durationMinutes < scoredRoutes[best].durationMinutes)
          ? index
          : best,
      0
    );
    const fastestIndex = scoredRoutes.reduce(
      (best, route, index) => route.durationMinutes < scoredRoutes[best].durationMinutes ? index : best,
      0
    );

    const routes = scoredRoutes.map((route, index) => {
      const letter = String.fromCharCode(65 + index);
      return {
        id: `route-${letter.toLowerCase()}`,
        name: `Route ${letter}`,
        // A single route can be both recommended and fastest; recommendation
        // takes precedence in the UI while the summary still identifies both.
        tag: index === recommendedIndex ? 'RECOMMENDED' : index === fastestIndex ? 'FASTEST' : 'ALTERNATE',
        durationMinutes: route.durationMinutes,
        distanceMiles: route.distanceMiles,
        safetyScore: route.safetyScore,
        riskLevel: route.riskLevel,
        highlights: route.highlights,
        warnings: route.warnings,
        latLngCoords: route.latLngCoords,
        pathCoords: toPathCoords(route.latLngCoords),
      };
    });

    res.json({
      routes,
      analysisSummary: `Compared ${routes.length} real road path${routes.length === 1 ? '' : 's'} using incident proximity and severity. Route ${String.fromCharCode(65 + recommendedIndex)} has the highest safety score; Route ${String.fromCharCode(65 + fastestIndex)} is the quickest.`,
    });
  } catch (error) {
    console.error("Error in /api/saferoute:", error);
    res.status(500).json({ error: error instanceof Error ? error.message : "Failed to find a safe route" });
  }
});

app.use('/api/*', notFound);

// Export the configured Express app so Vercel can run it as a serverless
// function. The local development server is started only outside Vercel.
export { app };

async function startServer() {
  // Connect to MongoDB
  const persistentStorage = await connectDB();
  console.log(persistentStorage
    ? 'Storage mode: MongoDB persistent mode.'
    : 'Storage mode: in-memory fallback mode (alerts will be lost on restart).');

  const httpServer = http.createServer(app);
  initSocket(httpServer);

  if (process.env.NODE_ENV !== "production") {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), "dist");
    app.use(express.static(distPath));
    app.get("*", (_req, res) => {
      res.sendFile(path.join(distPath, "index.html"));
    });
  }

  httpServer.listen(PORT, "0.0.0.0", () => {
    console.log(`CrimeVision AI Server running on http://0.0.0.0:${PORT}`);
  });
}

if (!process.env.VERCEL) {
  startServer();
}
