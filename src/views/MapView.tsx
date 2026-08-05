import 'leaflet/dist/leaflet.css';
import React, { useCallback, useEffect, useState, useRef } from 'react';
import { MapContainer, TileLayer, Marker, Popup, Polyline, CircleMarker, useMap } from 'react-leaflet';
import L from 'leaflet';
import { RouteOption, IncidentAlert } from '../types';
import { INITIAL_ROUTES } from '../data/mockData';
// Fix leaflet default icon path issue with bundlers
delete (L.Icon.Default.prototype as any)._getIconUrl;
L.Icon.Default.mergeOptions({
  iconRetinaUrl: 'https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon-2x.png',
  iconUrl: 'https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon.png',
  shadowUrl: 'https://unpkg.com/leaflet@1.9.4/dist/images/marker-shadow.png',
});

// ─── Custom SVG marker factories ────────────────────────────────────────────

const severityColors: Record<string, string> = {
  Critical: '#ef4444',
  High: '#f97316',
  Moderate: '#eab308',
  Low: '#22c55e',
};

function makeIncidentIcon(severity: string) {
  const color = severityColors[severity] ?? '#94a3b8';
  const svg = `
    <svg xmlns="http://www.w3.org/2000/svg" width="28" height="34" viewBox="0 0 28 34">
      <defs>
        <filter id="shadow" x="-30%" y="-20%" width="160%" height="160%">
          <feDropShadow dx="0" dy="2" stdDeviation="2" flood-color="${color}" flood-opacity="0.5"/>
        </filter>
      </defs>
      <path d="M14 0C6.27 0 0 6.27 0 14c0 9.94 14 34 14 34s14-24.06 14-20C28 6.27 21.73 0 14 0z"
        fill="${color}" filter="url(#shadow)"/>
      <circle cx="14" cy="13" r="6" fill="white" opacity="0.95"/>
    </svg>`;
  return L.divIcon({
    html: svg,
    className: '',
    iconSize: [28, 34],
    iconAnchor: [14, 34],
    popupAnchor: [0, -36],
  });
}

const userIcon = L.divIcon({
  html: `
    <div style="position:relative;width:28px;height:28px;">
      <div style="position:absolute;inset:0;border-radius:50%;background:rgba(96,165,250,0.3);animation:ping 1.5s cubic-bezier(0,0,0.2,1) infinite;"></div>
      <div style="position:absolute;inset:4px;border-radius:50%;background:#3b82f6;border:3px solid white;box-shadow:0 0 12px rgba(59,130,246,0.8);"></div>
    </div>
    <style>
      @keyframes ping{75%,100%{transform:scale(2.2);opacity:0}}
    </style>`,
  className: '',
  iconSize: [28, 28],
  iconAnchor: [14, 14],
  popupAnchor: [0, -18],
});

// ─── MapController: re-centres map when center changes (preserves manual pan/zoom) ──

interface MapControllerProps {
  center: [number, number];
}
function MapController({ center }: MapControllerProps) {
  const map = useMap();
  const prevCenterRef = useRef<[number, number] | null>(null);
  const userInteractedRef = useRef(false);

  useEffect(() => {
    const handleUserInteraction = (e: L.LeafletEvent) => {
      if (e.type === 'movestart' && (e as any).originalEvent) {
        userInteractedRef.current = true;
      }
    };
    map.on('movestart', handleUserInteraction);
    return () => {
      map.off('movestart', handleUserInteraction);
    };
  }, [map]);

  useEffect(() => {
    const prev = prevCenterRef.current;
    if (!prev) {
      map.setView(center, map.getZoom());
      prevCenterRef.current = center;
      return;
    }

    const dist = Math.hypot(center[0] - prev[0], center[1] - prev[1]);
    if (dist > 0.005 || !userInteractedRef.current) {
      map.flyTo(center, map.getZoom(), { duration: 1.2 });
      prevCenterRef.current = center;
    }
  }, [center, map]);

  return null;
}

function RouteBounds({ coordinates }: { coordinates: [number, number][] }) {
  const map = useMap();
  useEffect(() => {
    if (coordinates.length >= 2) {
      map.fitBounds(coordinates, { padding: [36, 36], maxZoom: 15 });
    }
  }, [coordinates, map]);
  return null;
}

function MapLocationLoading() {
  return (
    <div className="w-full h-full flex items-center justify-center bg-[#eef0f4]">
      <div className="bg-white/90 backdrop-blur-md border border-[#cbd5e1] rounded-xl shadow-sm px-4 py-3 flex items-center gap-2">
        <span className="material-symbols-outlined animate-spin text-sm text-[#2563eb]">sync</span>
        <span className="font-mono-data text-xs text-[#334155]">Getting your location...</span>
      </div>
    </div>
  );
}

// ─── Default map focus: downtown Chicago ─────────────────────────────────────

const DEFAULT_CENTER: [number, number] = [41.8827, -87.6233];
const DEFAULT_ZOOM = 14;
const DEFAULT_ORIGIN = `${DEFAULT_CENTER[0].toFixed(5)}, ${DEFAULT_CENTER[1].toFixed(5)}`;

// ─── Derive initial latLngCoords from the mock INITIAL_ROUTES ────────────────

const BASE_LAT = 41.8827;
const BASE_LNG = -87.6233;
const LAT_SPAN = 0.025;
const LNG_SPAN = 0.035;
const toLatLng = (pt: { x: number; y: number }): [number, number] => [
  BASE_LAT + (1 - pt.y / 100) * LAT_SPAN,
  BASE_LNG + (pt.x / 100) * LNG_SPAN,
];
const INITIAL_ROUTES_WITH_COORDS: RouteOption[] = INITIAL_ROUTES.map((r) => ({
  ...r,
  latLngCoords: r.pathCoords.map(toLatLng),
}));

interface MapViewProps {
  onOpenReportModal: () => void;
}

export const MapView: React.FC<MapViewProps> = () => {
  const [origin, setOrigin] = useState<string>('Current Location');
  const [destination, setDestination] = useState<string>('Downtown Hub');

  const [routes, setRoutes] = useState<RouteOption[]>(INITIAL_ROUTES_WITH_COORDS);
  const [selectedRouteId, setSelectedRouteId] = useState<string>('route-a');
  const [hasSearched, setHasSearched] = useState<boolean>(false);
  const [isCalculating, setIsCalculating] = useState<boolean>(false);
  const [analysisText, setAnalysisText] = useState<string>(
    'Analyzing 1,204 data points including real-time incident reports, lighting conditions, and historical trends to determine the safest path.'
  );

  // Live incidents from API
  const [incidents, setIncidents] = useState<IncidentAlert[]>([]);

  // User geolocation
  const [userPos, setUserPos] = useState<[number, number] | null>(null);
  const [mapCenter, setMapCenter] = useState<[number, number] | null>(null);
  const [isLocating, setIsLocating] = useState<boolean>(true);
  const [locationNotice, setLocationNotice] = useState<string>('');

  const requestLocation = useCallback(() => {
    if (!navigator.geolocation) {
      setIsLocating(false);
      setMapCenter(DEFAULT_CENTER);
      setOrigin(DEFAULT_ORIGIN);
      setLocationNotice('Location is not supported by this browser. Showing the default area.');
      return;
    }

    setIsLocating(true);
    setLocationNotice('');
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const coords: [number, number] = [pos.coords.latitude, pos.coords.longitude];
        setUserPos(coords);
        setMapCenter(coords);
        setOrigin(`${pos.coords.latitude.toFixed(5)}, ${pos.coords.longitude.toFixed(5)}`);
        setIsLocating(false);
      },
      (error) => {
        setMapCenter(DEFAULT_CENTER);
        setOrigin(DEFAULT_ORIGIN);
        setIsLocating(false);
        setLocationNotice(
          error.code === error.PERMISSION_DENIED
            ? 'Location access was not granted. Enable it to center the map on you.'
            : 'Location unavailable. Showing the default area.'
        );
      },
      { enableHighAccuracy: true, timeout: 10000, maximumAge: 0 }
    );
  }, []);

  const handleEnableLocation = useCallback(async () => {
    if (!navigator.geolocation) {
      setMapCenter(DEFAULT_CENTER);
      setOrigin(DEFAULT_ORIGIN);
      setLocationNotice('Location is not supported by this browser. Showing the default area.');
      return;
    }

    try {
      const permission = await navigator.permissions?.query({ name: 'geolocation' as PermissionName });
      if (permission?.state === 'denied') {
        setLocationNotice("Location access is blocked. Enable it in your browser's site settings, then try again.");
        return;
      }
    } catch {
      // The Permissions API is optional; ask for location directly when it is unavailable.
    }

    requestLocation();
  }, [requestLocation]);

  // ── Fetch incidents from REST API ────────────────────────────────────────
  useEffect(() => {
    (async () => {
      try {
        const res = await fetch('/api/incidents?limit=50');
        if (res.ok) {
          const data = await res.json();
          const list: IncidentAlert[] = Array.isArray(data) ? data : (data.incidents ?? []);
          setIncidents(list.filter((i) => i.lat != null && i.lng != null));
        }
      } catch {
        // ignore — map will just show no markers
      }
    })();
  }, []);

  // ── Geolocation watch ────────────────────────────────────────────────────
  useEffect(() => {
    requestLocation();
        // denied / unavailable — keep downtown default
  }, [requestLocation]);

  // ── Safe-route search ─────────────────────────────────────────────────────
  const handleSearchRoutes = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (!destination.trim()) return;

    setIsCalculating(true);
    try {
      const res = await fetch('/api/saferoute', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ origin, destination }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Unable to find a route for these locations.');
      }
      if (data && data.routes) {
        // Ensure latLngCoords present (fallback compute if server omits)
        const enriched: RouteOption[] = data.routes.map((r: RouteOption) => ({
          ...r,
          latLngCoords: r.latLngCoords ?? r.pathCoords.map(toLatLng),
        }));
        setRoutes(enriched);
        setHasSearched(true);
        if (data.analysisSummary) setAnalysisText(data.analysisSummary);
        setSelectedRouteId(enriched[0]?.id || 'route-a');
      }
    } catch (err) {
      console.error('Safe route search failed:', err);
      setAnalysisText(err instanceof Error ? err.message : 'Unable to find a route for these locations.');
    } finally {
      setIsCalculating(false);
    }
  };

  const activeRoute = routes.find((r) => r.id === selectedRouteId) || routes[0];

  const incidentsWithCoords = incidents.filter((i) => i.lat != null && i.lng != null);

  return (
    <div className="flex-1 pt-16 pb-24 md:pb-12 flex flex-col min-h-screen">
      {/* ── Full-bleed Leaflet Map Banner ── */}
      <section className="relative w-full h-[360px] md:h-[420px] bg-[#eef0f4] border-b border-black/10 overflow-hidden">

        {/* Leaflet map fills the banner */}
        {mapCenter ? (
          <MapContainer
            center={mapCenter}
            zoom={DEFAULT_ZOOM}
            minZoom={3}
            maxZoom={18}
            dragging={true}
            inertia={true}
            zoomControl={true}
            scrollWheelZoom={true}
            doubleClickZoom={true}
            touchZoom={true}
            boxZoom={true}
            keyboard={true}
            className="w-full h-full"
            style={{ background: '#eef0f4' }}
          >
          <MapController center={mapCenter} />
          {hasSearched && activeRoute?.latLngCoords && (
            <RouteBounds coordinates={activeRoute.latLngCoords} />
          )}

          {/* Light OpenStreetMap tiles keep route overlays readable. */}
          <TileLayer
            attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
            url="https://{s}.basemaps.cartocdn.com/light_all/{z}/{x}/{y}{r}.png"
          />

          {/* User position */}
          {userPos && (
            <Marker position={userPos} icon={userIcon}>
              <Popup className="cv-popup">
                <div className="font-mono-data text-xs text-[#b4c5ff]">📍 Your Location</div>
              </Popup>
            </Marker>
          )}

          {/* Incident markers */}
          {incidentsWithCoords.map((incident) => (
            <Marker
              key={incident.id}
              position={[incident.lat!, incident.lng!]}
              icon={makeIncidentIcon(incident.severity)}
            >
              <Popup>
                <div style={{ minWidth: 200, fontFamily: 'Inter, sans-serif' }}>
                  <div
                    style={{
                      fontWeight: 700,
                      fontSize: 13,
                      color: severityColors[incident.severity] ?? '#fff',
                      marginBottom: 4,
                    }}
                  >
                    {incident.title}
                  </div>
                  <div style={{ fontSize: 11, color: '#94a3b8', marginBottom: 2 }}>
                    {incident.category} · {incident.severity}
                  </div>
                  <div style={{ fontSize: 11, color: '#c3c6d7' }}>{incident.location}</div>
                  <div style={{ fontSize: 10, color: '#64748b', marginTop: 4 }}>{incident.timestamp}</div>
                </div>
              </Popup>
            </Marker>
          ))}

          {/* Route polylines */}
          {routes.map((route) => {
            if (!route.latLngCoords || route.latLngCoords.length < 2) return null;
            const isSelected = route.id === selectedRouteId;
            const isSafe = route.riskLevel === 'Minimal';
            const color = isSafe ? '#2563eb' : '#fb923c';
            return (
              <Polyline
                key={route.id}
                positions={route.latLngCoords}
                pathOptions={{
                  color,
                  weight: isSelected ? 5 : 2.5,
                  opacity: isSelected ? 1 : 0.45,
                  dashArray: isSafe ? undefined : '8, 6',
                  lineCap: 'round',
                  lineJoin: 'round',
                }}
              />
            );
          })}

          {/* Origin / destination endpoint dots */}
          {activeRoute?.latLngCoords && activeRoute.latLngCoords.length >= 2 && (
            <>
              <CircleMarker
                center={activeRoute.latLngCoords[0]}
                radius={7}
                pathOptions={{ color: '#2563eb', fillColor: '#2563eb', fillOpacity: 1, weight: 2 }}
              />
              <CircleMarker
                center={activeRoute.latLngCoords[activeRoute.latLngCoords.length - 1]}
                radius={7}
                pathOptions={{ color: '#ffb4ab', fillColor: '#ffb4ab', fillOpacity: 1, weight: 2 }}
              />
            </>
          )}
          </MapContainer>
        ) : (
          <MapLocationLoading />
        )}

        {mapCenter && !userPos && (isLocating || locationNotice) && (
          <div className="absolute left-4 right-4 bottom-5 md:left-8 md:right-auto md:max-w-md z-[400] bg-white/90 backdrop-blur-md border border-[#cbd5e1] rounded-xl shadow-sm px-4 py-3 flex items-center gap-3 pointer-events-none">
            <span className={`material-symbols-outlined text-lg ${isLocating ? 'animate-spin text-[#2563eb]' : 'text-[#2563eb]'}`}>
              {isLocating ? 'sync' : 'my_location'}
            </span>
            <div className="min-w-0 flex-1">
              <p className="font-mono-data text-xs text-[#334155]">
                {isLocating ? 'Finding your location…' : locationNotice}
              </p>
            </div>
            {!isLocating && (
              <button
                type="button"
                onClick={handleEnableLocation}
                className="shrink-0 bg-[#2563eb] border border-blue-600 text-white font-mono-data text-xs font-bold px-3 py-2 rounded-lg hover:bg-blue-600 transition-colors pointer-events-auto"
              >
                Enable Location
              </button>
            )}
          </div>
        )}

        {/* Gradient fade at bottom */}
        <div className="absolute inset-x-0 bottom-0 h-16 bg-gradient-to-t from-[#eef0f4] to-transparent z-[300] pointer-events-none" />
      </section>

      {/* ── Current Location Bar ── */}
      <div className="w-full px-4 md:px-8 py-3 bg-[#13151e] border-b border-white/5">
        <div className="max-w-7xl mx-auto flex items-center gap-3">
          <div className="flex items-center gap-2 text-[#b4c5ff]">
            <span className="material-symbols-outlined text-base">my_location</span>
            <span className="font-mono-data text-[11px] uppercase tracking-widest text-[#8d90a0]">Current Location</span>
          </div>
          <div className="h-4 w-px bg-white/10" />
          {isLocating ? (
            <span className="flex items-center gap-1.5 font-mono-data text-xs text-[#8d90a0]">
              <span className="material-symbols-outlined text-sm animate-spin text-[#2563eb]">sync</span>
              Detecting location…
            </span>
          ) : userPos ? (
            <span className="font-mono-data text-xs text-[#e1e2ed] tracking-wide">
              {userPos[0].toFixed(5)}°N, {userPos[1].toFixed(5)}°E
            </span>
          ) : (
            <span className="font-mono-data text-xs text-[#8d90a0] italic">
              {locationNotice || 'Location not available'}
            </span>
          )}
          {!isLocating && !userPos && (
            <>
              <div className="h-4 w-px bg-white/10" />
              <button
                type="button"
                onClick={handleEnableLocation}
                className="font-mono-data text-[10px] uppercase tracking-wider text-[#b4c5ff] hover:text-white border border-[#b4c5ff]/30 hover:border-[#b4c5ff] px-2.5 py-1 rounded-lg transition-colors"
              >
                Enable GPS
              </button>
            </>
          )}
          {userPos && (
            <>
              <div className="h-4 w-px bg-white/10" />
              <span className="flex items-center gap-1 font-mono-data text-[10px] text-emerald-400 uppercase tracking-wider">
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-ping inline-block" />
                GPS Active
              </span>
            </>
          )}
        </div>
      </div>

      {/* ── Main Routing Canvas ── */}
      <section className="flex-1 px-4 md:px-8 py-6">
        <div className="max-w-7xl mx-auto grid grid-cols-1 lg:grid-cols-12 gap-6">
          {/* ── Left: search sidebar ── */}
          <div className="lg:col-span-5 flex flex-col gap-4">
            {/* Origin & destination inputs */}
            <form onSubmit={handleSearchRoutes} className="glass-card p-5 rounded-2xl">
              <div className="flex flex-col gap-3 relative">
                <div className="absolute left-3 top-4 bottom-4 w-0.5 bg-[#434655] rounded z-0" />

                <div className="flex items-center gap-3 z-10 relative">
                  <div className="w-2.5 h-2.5 rounded-full bg-[#b4c5ff] ring-4 ring-[#11131b]" />
                  <div className="flex-grow bg-[#282a32] rounded-xl border border-[#434655] focus-within:border-[#b4c5ff] px-3 py-2 flex items-center">
                    <span className="material-symbols-outlined text-[#8d90a0] text-sm mr-2">my_location</span>
                    <input
                      type="text"
                      value={origin}
                      onChange={(e) => setOrigin(e.target.value)}
                      className="bg-transparent border-none p-0 text-white font-body text-sm w-full focus:outline-none"
                    />
                  </div>
                </div>

                <div className="flex items-center gap-3 z-10 relative">
                  <div className="w-2.5 h-2.5 rounded-full bg-red-400 ring-4 ring-[#11131b]" />
                  <div className="flex-grow bg-[#282a32] rounded-xl border border-[#434655] focus-within:border-[#b4c5ff] px-3 py-2 flex items-center">
                    <span className="material-symbols-outlined text-[#8d90a0] text-sm mr-2">location_on</span>
                    <input
                      type="text"
                      value={destination}
                      onChange={(e) => setDestination(e.target.value)}
                      placeholder="Enter destination..."
                      className="bg-transparent border-none p-0 text-white font-body text-sm w-full focus:outline-none"
                    />
                  </div>
                </div>
              </div>

              <button
                type="submit"
                disabled={isCalculating}
                className="w-full mt-4 bg-[#2563eb] text-white font-headline font-semibold py-2.5 rounded-xl hover:bg-blue-600 transition-colors flex justify-center items-center gap-2 text-sm disabled:opacity-60"
              >
                {isCalculating ? (
                  <>
                    <span className="material-symbols-outlined animate-spin text-sm">sync</span>
                    Optimizing Safe Route...
                  </>
                ) : (
                  <>
                    <span className="material-symbols-outlined text-sm">directions</span>
                    Find Safest Path
                  </>
                )}
              </button>
            </form>

            {/* AI analysis widget */}
            <div className="glass-card p-5 rounded-2xl ai-border relative">
              <span className="absolute top-3 right-4 font-mono-data text-[10px] text-[#b4c5ff] tracking-widest uppercase">
                AI-ANALYSIS
              </span>
              <h3 className="font-headline font-bold text-[#e1e2ed] text-base mb-2">Route Optimization</h3>
              <p className="font-body text-xs text-[#c3c6d7] leading-relaxed">{analysisText}</p>
            </div>

            {/* Route option cards */}
            <div className="flex flex-col gap-3">
              {routes.map((route) => {
                const isSelected = route.id === selectedRouteId;
                const isMinimalRisk = route.riskLevel === 'Minimal';
                return (
                  <div
                    key={route.id}
                    onClick={() => setSelectedRouteId(route.id)}
                    className={`glass-card p-5 rounded-2xl cursor-pointer transition-all border relative overflow-hidden ${
                      isSelected
                        ? 'border-[#b4c5ff] bg-[#1d1f27]'
                        : 'border-white/10 hover:border-white/30 opacity-85'
                    }`}
                  >
                    <div className={`absolute top-0 left-0 w-1 h-full ${isMinimalRisk ? 'bg-[#b4c5ff]' : 'bg-[#fb923c]'}`} />

                    <div className="flex justify-between items-start mb-2">
                      <div>
                        <div className="flex items-center gap-2 mb-1">
                          <span className="font-headline font-bold text-lg text-white">{route.name}</span>
                          <span
                            className={`px-2 py-0.5 rounded text-[10px] font-mono-data font-bold uppercase ${
                              route.tag === 'RECOMMENDED'
                                ? 'bg-[#b4c5ff]/20 text-[#b4c5ff]'
                                : 'bg-[#32343d] text-[#c3c6d7]'
                            }`}
                          >
                            {route.tag}
                          </span>
                        </div>
                        <span className="font-mono-data text-xs text-[#c3c6d7]">
                          {route.durationMinutes} min • {route.distanceMiles} mi
                        </span>
                      </div>

                      <div className="flex flex-col items-end">
                        <span
                          className={`font-headline text-3xl font-extrabold leading-none ${
                            isMinimalRisk ? 'text-[#b4c5ff]' : 'text-[#fb923c]'
                          }`}
                        >
                          {route.safetyScore}
                        </span>
                        <span className="font-mono-data text-[10px] uppercase text-[#8d90a0]">Safety Score</span>
                      </div>
                    </div>

                    <div className="flex items-center gap-2 mb-3">
                      <span className={`w-2 h-2 rounded-full ${isMinimalRisk ? 'bg-[#4ade80]' : 'bg-[#fb923c]'}`} />
                      <span className="font-body text-xs text-[#c3c6d7]">Risk: {route.riskLevel}</span>
                    </div>

                    {route.warnings && route.warnings.length > 0 && (
                      <p className="font-body text-xs text-[#ffb4ab] mb-2 bg-[#93000a]/20 p-2 rounded border border-[#ffb4ab]/20">
                        ⚠️ {route.warnings.join(', ')}
                      </p>
                    )}

                    <div className="border-t border-white/10 pt-2.5 mt-2 flex flex-wrap gap-3">
                      {route.highlights.map((hl, i) => (
                        <div key={i} className="flex items-center gap-1.5 text-xs text-[#c3c6d7]">
                          <span className="material-symbols-outlined text-sm text-[#b4c5ff]">
                            {hl.includes('Lit') ? 'lightbulb' : 'local_police'}
                          </span>
                          <span className="font-mono-data text-[10px]">{hl}</span>
                        </div>
                      ))}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* ── Right: detail tactical map panel ── */}
          <div className="lg:col-span-7 h-[500px] lg:h-full min-h-[500px] relative rounded-2xl overflow-hidden glass-card !bg-white/90 border border-black/10 shadow-sm">
            {mapCenter ? (
              <MapContainer
                center={mapCenter}
                zoom={15}
                minZoom={3}
                maxZoom={18}
                dragging={true}
                inertia={true}
                zoomControl={true}
                scrollWheelZoom={true}
                doubleClickZoom={true}
                touchZoom={true}
                boxZoom={true}
                keyboard={true}
                className="w-full h-full"
                style={{ background: '#eef0f4' }}
              >
                <MapController center={mapCenter} />
                {hasSearched && activeRoute?.latLngCoords && (
                  <RouteBounds coordinates={activeRoute.latLngCoords} />
                )}

              <TileLayer
                attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
                url="https://{s}.basemaps.cartocdn.com/light_all/{z}/{x}/{y}{r}.png"
              />

              {userPos && (
                <Marker position={userPos} icon={userIcon}>
                  <Popup>
                    <div className="font-mono-data text-xs text-[#b4c5ff]">📍 Your Location</div>
                  </Popup>
                </Marker>
              )}

              {incidentsWithCoords.map((incident) => (
                <Marker
                  key={incident.id}
                  position={[incident.lat!, incident.lng!]}
                  icon={makeIncidentIcon(incident.severity)}
                >
                  <Popup>
                    <div style={{ minWidth: 200, fontFamily: 'Inter, sans-serif' }}>
                      <div style={{ fontWeight: 700, fontSize: 13, color: severityColors[incident.severity], marginBottom: 4 }}>
                        {incident.title}
                      </div>
                      <div style={{ fontSize: 11, color: '#94a3b8', marginBottom: 2 }}>
                        {incident.category} · {incident.severity}
                      </div>
                      <div style={{ fontSize: 11, color: '#c3c6d7' }}>{incident.location}</div>
                    </div>
                  </Popup>
                </Marker>
              ))}

              {/* All route polylines in detail panel */}
              {routes.map((route) => {
                if (!route.latLngCoords || route.latLngCoords.length < 2) return null;
                const isSelected = route.id === selectedRouteId;
                const isSafe = route.riskLevel === 'Minimal';
                const color = isSafe ? '#2563eb' : '#fb923c';
                return (
                  <Polyline
                    key={route.id}
                    positions={route.latLngCoords}
                    pathOptions={{
                      color,
                      weight: isSelected ? 6 : 3,
                      opacity: isSelected ? 0.95 : 0.4,
                      dashArray: isSafe ? undefined : '10, 7',
                      lineCap: 'round',
                      lineJoin: 'round',
                    }}
                  >
                    <Popup>
                      <div style={{ fontFamily: 'Inter, sans-serif', minWidth: 160 }}>
                        <div style={{ fontWeight: 700, color: isSafe ? '#2563eb' : '#fb923c', marginBottom: 4 }}>
                          {route.name} — {route.tag}
                        </div>
                        <div style={{ fontSize: 11, color: '#94a3b8' }}>
                          Safety: {route.safetyScore}/100 · {route.durationMinutes} min
                        </div>
                      </div>
                    </Popup>
                  </Polyline>
                );
              })}

              {/* Active route endpoints */}
              {activeRoute?.latLngCoords && activeRoute.latLngCoords.length >= 2 && (
                <>
                  <CircleMarker
                    center={activeRoute.latLngCoords[0]}
                    radius={8}
                    pathOptions={{ color: '#2563eb', fillColor: '#2563eb', fillOpacity: 1, weight: 3 }}
                  >
                    <Popup><div style={{ fontSize: 12, fontWeight: 600 }}>🟢 Origin</div></Popup>
                  </CircleMarker>
                  <CircleMarker
                    center={activeRoute.latLngCoords[activeRoute.latLngCoords.length - 1]}
                    radius={8}
                    pathOptions={{ color: '#ffb4ab', fillColor: '#ffb4ab', fillOpacity: 1, weight: 3 }}
                  >
                    <Popup><div style={{ fontSize: 12, fontWeight: 600 }}>🔴 Destination</div></Popup>
                  </CircleMarker>
                </>
              )}
              </MapContainer>
            ) : (
              <MapLocationLoading />
            )}

            {/* Active path chip overlay */}
            <div className="absolute bottom-4 left-4 z-[400] bg-white/90 backdrop-blur-md px-4 py-2.5 rounded-xl border border-black/10 shadow-sm flex items-center gap-3 pointer-events-none">
              <div className="w-3 h-3 rounded-full bg-[#2563eb] animate-ping" />
              <div>
                <span className="font-mono-data text-[10px] text-[#2563eb] block uppercase">ACTIVE PATH</span>
                <span className="font-headline font-bold text-xs text-[#1c1e26]">
                  {activeRoute?.name} ({activeRoute?.durationMinutes} min, Safety {activeRoute?.safetyScore}/100)
                </span>
              </div>
            </div>

            {/* Incident count badge */}
            <div className="absolute top-4 right-4 z-[400] bg-white/90 backdrop-blur-md px-3 py-2 rounded-xl border border-black/10 shadow-sm flex items-center gap-2 pointer-events-none">
              <span className="w-2 h-2 rounded-full bg-red-500 animate-pulse" />
              <span className="font-mono-data text-[10px] text-[#334155]">
                {incidentsWithCoords.length} LIVE INCIDENT{incidentsWithCoords.length !== 1 ? 'S' : ''}
              </span>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
};
