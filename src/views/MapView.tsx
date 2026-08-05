import 'leaflet/dist/leaflet.css';
import React, { useCallback, useEffect, useState, useRef } from 'react';
import { createPortal } from 'react-dom';
import { MapContainer, TileLayer, Marker, Popup, Polyline, CircleMarker, useMap } from 'react-leaflet';
import L from 'leaflet';
import { RouteOption, IncidentAlert } from '../types';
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

/** Animates the Leaflet marker between GPS fixes instead of snapping. */
function LiveUserMarker({ position }: { position: [number, number] }) {
  const markerRef = useRef<L.Marker | null>(null);
  const displayedRef = useRef<[number, number] | null>(null);
  const animationRef = useRef<number | null>(null);

  useEffect(() => {
    const marker = markerRef.current;
    if (!marker) return;

    if (animationRef.current != null) cancelAnimationFrame(animationRef.current);
    const from = displayedRef.current ?? position;
    const startedAt = performance.now();

    const animate = (now: number) => {
      const progress = Math.min(1, (now - startedAt) / 650);
      const eased = 1 - (1 - progress) ** 3;
      const next: [number, number] = [
        from[0] + (position[0] - from[0]) * eased,
        from[1] + (position[1] - from[1]) * eased,
      ];
      marker.setLatLng(next);
      displayedRef.current = next;
      if (progress < 1) animationRef.current = requestAnimationFrame(animate);
    };

    animationRef.current = requestAnimationFrame(animate);
    return () => {
      if (animationRef.current != null) cancelAnimationFrame(animationRef.current);
    };
  }, [position]);

  return (
    <Marker ref={markerRef} position={position} icon={userIcon}>
      <Popup className="cv-popup">
        <div className="font-mono-data text-xs text-[#b4c5ff]">Your Location</div>
      </Popup>
    </Marker>
  );
}

interface MapControllerProps {
  center: [number, number];
}
function MapController({ center }: MapControllerProps) {
  const map = useMap();
  const prevCenterRef = useRef<[number, number] | null>(null);
  const userInteractedRef = useRef(false);
  const isUserDraggingRef = useRef(false);

  // Expose recenter so the portal button can call it
  (map as any).__recenterFn = () => {
    userInteractedRef.current = false;
    isUserDraggingRef.current = false;
    prevCenterRef.current = center;
    map.flyTo(center, map.getZoom(), { duration: 1.2 });
  };

  useEffect(() => {
    const handleUserStart = () => {
      userInteractedRef.current = true;
    };
    const handleDragStart = () => {
      userInteractedRef.current = true;
      isUserDraggingRef.current = true;
    };
    const handleDragEnd = () => {
      isUserDraggingRef.current = false;
    };

    map.on('dragstart', handleDragStart);
    map.on('dragend', handleDragEnd);
    map.on('zoomstart', handleUserStart);
    const handleMoveStart = (e: L.LeafletEvent) => {
      if ((e as any).originalEvent) {
        userInteractedRef.current = true;
      }
    };
    map.on('movestart', handleMoveStart);
    map.on('moveend', handleDragEnd);

    return () => {
      map.off('dragstart', handleDragStart);
      map.off('dragend', handleDragEnd);
      map.off('zoomstart', handleUserStart);
      map.off('movestart', handleMoveStart);
      map.off('moveend', handleDragEnd);
    };
  }, [map]);

  useEffect(() => {
    if (isUserDraggingRef.current) return;

    const prev = prevCenterRef.current;
    if (!prev) {
      map.setView(center, map.getZoom());
      prevCenterRef.current = center;
      return;
    }

    if (userInteractedRef.current) return;

    const dist = Math.hypot(center[0] - prev[0], center[1] - prev[1]);
    if (dist > 0.005) {
      map.flyTo(center, map.getZoom(), { duration: 1.2 });
      prevCenterRef.current = center;
    }
  }, [center, map]);

  // Pure logic — renders nothing into the map DOM tree
  return null;
}

/** Recenter button — rendered via portal into Leaflet's own control corner */
function RecenterControl() {
  const map = useMap();
  const [container, setContainer] = useState<Element | null>(null);

  useEffect(() => {
    // Leaflet creates .leaflet-bottom.leaflet-right synchronously
    const el = map.getContainer().querySelector('.leaflet-bottom.leaflet-right');
    setContainer(el);
  }, [map]);

  if (!container) return null;

  return createPortal(
    <div className="leaflet-control m-3">
      <button
        type="button"
        title="Recenter map on your location"
        onClick={(e) => {
          e.stopPropagation();
          (map as any).__recenterFn?.();
        }}
        className="bg-white/90 hover:bg-white text-slate-800 p-2.5 rounded-xl border border-black/10 shadow-md backdrop-blur-md flex items-center justify-center transition-all hover:scale-105 active:scale-95 cursor-pointer"
      >
        <span className="material-symbols-outlined text-lg text-[#2563eb]">my_location</span>
      </button>
    </div>,
    container
  );
}

function RouteBounds({ coordinates, maxZoom = 15 }: { coordinates: [number, number][]; maxZoom?: number }) {
  const map = useMap();
  useEffect(() => {
    if (coordinates.length >= 2) {
      map.fitBounds(coordinates, { padding: [40, 40], maxZoom, animate: true, duration: 0.8 });
    }
  }, [coordinates, map, maxZoom]);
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
const routeColor = (route: RouteOption, allRoutes: RouteOption[]) => {
  const safetyRank = [...allRoutes]
    .sort((a, b) => b.safetyScore - a.safetyScore || a.durationMinutes - b.durationMinutes)
    .findIndex((candidate) => candidate.id === route.id);
  return ['#2563eb', '#f59e0b', '#ef4444', '#8b5cf6', '#14b8a6'][safetyRank % 5];
};

interface MapViewProps {
  onOpenReportModal: () => void;
}

export const MapView: React.FC<MapViewProps> = () => {
  const [origin, setOrigin] = useState<string>('Current Location');
  const [destination, setDestination] = useState<string>('');

  const [routes, setRoutes] = useState<RouteOption[]>([]);
  const [selectedRouteId, setSelectedRouteId] = useState<string>('');
  const [hasSearched, setHasSearched] = useState<boolean>(false);
  const [isCalculating, setIsCalculating] = useState<boolean>(false);
  const [searchError, setSearchError] = useState<string | null>(null);
  const [analysisText, setAnalysisText] = useState<string>(
    'Analyzing data points including real-time incident reports, lighting conditions, and historical trends to determine the safest path.'
  );

  // Live incidents from API
  const [incidents, setIncidents] = useState<IncidentAlert[]>([]);

  // User geolocation
  const [userPos, setUserPos] = useState<[number, number] | null>(null);
  const [mapCenter, setMapCenter] = useState<[number, number] | null>(null);
  const [isLocating, setIsLocating] = useState<boolean>(true);
  const [locationNotice, setLocationNotice] = useState<string>('');
  const [locationName, setLocationName] = useState<string>('Detecting location...');
  const [locationAttempt, setLocationAttempt] = useState(0);
  const lastPositionRef = useRef<[number, number] | null>(null);
  const isLiveOriginRef = useRef(true);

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
    isLiveOriginRef.current = true;
    setLocationAttempt((attempt) => attempt + 1);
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

    if (!navigator.geolocation) {
      setIsLocating(false);
      setMapCenter(DEFAULT_CENTER);
      setOrigin(DEFAULT_ORIGIN);
      setLocationNotice('Location is not supported by this browser. Showing the default area.');
      return;
    }

    setIsLocating(true);
    setLocationNotice('');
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

  useEffect(() => {
    if (!navigator.geolocation) return;

    const watchId = navigator.geolocation.watchPosition(
      (pos) => {
        const coords: [number, number] = [pos.coords.latitude, pos.coords.longitude];
        const previous = lastPositionRef.current;
        // Ignore GPS jitter below roughly five metres, but update every meaningful move.
        const movedKm = previous
          ? Math.hypot(coords[0] - previous[0], coords[1] - previous[1]) * 111
          : Infinity;
        if (movedKm < 0.005) return;

        lastPositionRef.current = coords;
        setUserPos(coords);
        setMapCenter(coords);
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
      { enableHighAccuracy: true, timeout: 10_000, maximumAge: 0 }
    );

    return () => navigator.geolocation.clearWatch(watchId);
  }, [locationAttempt]);

  // Convert GPS coordinates into a name people can recognize and search with.
  useEffect(() => {
    if (!userPos) return;
    const timeoutId = window.setTimeout(async () => {
      try {
        const response = await fetch(
          'https://nominatim.openstreetmap.org/reverse?format=jsonv2&lat=' + userPos[0] + '&lon=' + userPos[1]
        );
        if (!response.ok) return;
        const data = await response.json();
        const address = (data.address ?? {}) as Record<string, string>;
        const place = [
          address.road,
          address.suburb ?? address.neighbourhood ?? address.city_district ?? address.city ?? address.town,
        ].filter(Boolean).join(', ') || data.display_name;
        if (!place) return;
        setLocationName(place);
        if (isLiveOriginRef.current) setOrigin(place);
      } catch {
        setLocationName('Current Location');
      }
    }, 900);
    return () => window.clearTimeout(timeoutId);
  }, [userPos]);

  const isOriginUnresolved = isLocating && origin.trim() === 'Current Location';

  // ── Safe-route search ─────────────────────────────────────────────────────
  const handleSearchRoutes = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (isOriginUnresolved) {
      setSearchError('Please wait for location detection or enter an origin address manually.');
      return;
    }
    if (!destination.trim()) {
      setSearchError('Please enter a destination.');
      return;
    }

    setIsCalculating(true);
    setSearchError(null);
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
      if (data && data.routes && data.routes.length > 0) {
        // Ensure latLngCoords present (fallback compute if server omits)
        const enriched: RouteOption[] = data.routes.map((r: RouteOption) => ({
          ...r,
          latLngCoords: r.latLngCoords ?? r.pathCoords.map(toLatLng),
        }));
        setRoutes(enriched);
        setHasSearched(true);
        if (data.analysisSummary) setAnalysisText(data.analysisSummary);
        setSelectedRouteId(enriched[0]?.id || 'route-a');
        setSearchError(null);
      } else {
        throw new Error('No routes returned.');
      }
    } catch (err) {
      console.error('Safe route search failed:', err);
      const errorMessage = err instanceof Error ? err.message : 'Unable to find a route for these locations.';
      setSearchError(errorMessage);
      setAnalysisText(`Route search failed: ${errorMessage}`);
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
          <RecenterControl />
          {hasSearched && activeRoute?.latLngCoords && (
            <React.Fragment key={selectedRouteId}>
              <RouteBounds coordinates={activeRoute.latLngCoords} />
            </React.Fragment>
          )}

          {/* Light OpenStreetMap tiles keep route overlays readable. */}
          <TileLayer
            attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
            url="https://{s}.basemaps.cartocdn.com/light_all/{z}/{x}/{y}{r}.png"
          />

          {/* User position */}
          {userPos && <LiveUserMarker position={userPos} />}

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
            const color = routeColor(route, routes);
            return (
              <Polyline
                key={route.id}
                positions={route.latLngCoords}
                pathOptions={{
                  color,
                  weight: isSelected ? 5 : 2.5,
                  opacity: isSelected ? 1 : 0.45,
                  dashArray: route.riskLevel === 'Minimal' ? undefined : '8, 6',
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
              {locationName}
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
                      onChange={(e) => {
                        isLiveOriginRef.current = false;
                        setOrigin(e.target.value);
                      }}
                      placeholder={isLocating ? 'Detecting your location…' : 'Your current location or any address'}
                      className="bg-transparent border-none p-0 text-white placeholder-[#8d90a0] font-body text-sm w-full focus:outline-none"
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
                      placeholder="Enter any place, landmark, or full address..."
                      className="bg-transparent border-none p-0 text-white font-body text-sm w-full focus:outline-none"
                    />
                  </div>
                </div>
              </div>

              <button
                type="submit"
                disabled={isCalculating || isOriginUnresolved}
                className="w-full mt-4 bg-[#2563eb] text-white font-headline font-semibold py-2.5 rounded-xl hover:bg-blue-600 transition-colors flex justify-center items-center gap-2 text-sm disabled:opacity-50 disabled:cursor-not-allowed"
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

              {isOriginUnresolved && (
                <p className="mt-2.5 text-[11px] font-mono-data text-[#8d90a0] flex items-center gap-1.5">
                  <span className="material-symbols-outlined text-xs animate-spin text-[#2563eb]">sync</span>
                  Waiting for GPS location... Or enter an origin address manually above.
                </p>
              )}

              {searchError && (
                <div className="mt-3 p-3 bg-red-500/15 border border-red-500/30 rounded-xl text-red-300 font-body text-xs flex items-center gap-2">
                  <span className="material-symbols-outlined text-base text-red-400 shrink-0">error</span>
                  <span>{searchError}</span>
                </div>
              )}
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
                const color = routeColor(route, routes);
                const tagColors: Record<string, string> = {
                  RECOMMENDED: 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/30',
                  FASTEST:     'bg-amber-500/20 text-amber-300 border border-amber-500/30',
                  ALTERNATE:   'bg-[#32343d] text-[#c3c6d7] border border-white/10',
                };
                const riskDot: Record<string, string> = {
                  Minimal:  'bg-emerald-400',
                  Moderate: 'bg-amber-400',
                  High:     'bg-red-400',
                };
                const scoreColor =
                  route.safetyScore >= 80 ? 'text-emerald-300' :
                  route.safetyScore >= 50 ? 'text-amber-300' : 'text-red-400';
                return (
                  <div
                    key={route.id}
                    onClick={() => setSelectedRouteId(route.id)}
                    className={`glass-card rounded-2xl cursor-pointer transition-all border relative overflow-hidden ${
                      isSelected
                        ? 'border-[#b4c5ff]/60 bg-[#1d1f27] shadow-lg shadow-blue-900/20'
                        : 'border-white/10 hover:border-white/30 opacity-80 hover:opacity-100'
                    }`}
                  >
                    {/* Color accent stripe matching map polyline */}
                    <div
                      className="absolute top-0 left-0 w-1.5 h-full rounded-l-2xl"
                      style={{ background: color }}
                    />

                    <div className="pl-5 pr-4 pt-4 pb-3">
                      {/* Header row */}
                      <div className="flex justify-between items-start mb-2">
                        <div>
                          <div className="flex items-center gap-2 mb-1 flex-wrap">
                            <span className="font-headline font-bold text-lg text-white">{route.name}</span>
                            <span className={`px-2 py-0.5 rounded text-[10px] font-mono-data font-bold uppercase ${tagColors[route.tag] ?? tagColors.ALTERNATE}`}>
                              {route.tag}
                            </span>
                          </div>
                          <span className="font-mono-data text-xs text-[#c3c6d7]">
                            {route.durationMinutes} min · {route.distanceMiles} mi
                          </span>
                        </div>

                        {/* Safety score badge */}
                        <div className="flex flex-col items-end shrink-0 ml-3">
                          <span className={`font-headline text-3xl font-extrabold leading-none ${scoreColor}`}>
                            {route.safetyScore}
                          </span>
                          <span className="font-mono-data text-[10px] uppercase text-[#8d90a0]">Safety</span>
                        </div>
                      </div>

                      {/* Risk level */}
                      <div className="flex items-center gap-2 mb-2">
                        <span className={`w-2 h-2 rounded-full shrink-0 ${riskDot[route.riskLevel] ?? 'bg-gray-400'}`} />
                        <span className="font-body text-xs text-[#c3c6d7]">Risk Level: <strong className="text-white">{route.riskLevel}</strong></span>
                      </div>

                      {/* Warnings */}
                      {route.warnings && route.warnings.length > 0 && (
                        <div className="mb-2 p-2 bg-red-500/10 border border-red-500/20 rounded-lg">
                          {route.warnings.slice(0, 2).map((w, i) => (
                            <p key={i} className="font-body text-[11px] text-red-300 flex items-start gap-1.5">
                              <span className="shrink-0 mt-0.5">⚠️</span>{w}
                            </p>
                          ))}
                        </div>
                      )}

                      {/* Highlights */}
                      <div className="border-t border-white/10 pt-2.5 mt-2 flex flex-wrap gap-x-3 gap-y-1.5 mb-3">
                        {route.highlights.map((hl, i) => (
                          <div key={i} className="flex items-center gap-1 text-xs text-[#c3c6d7]">
                            <span className="material-symbols-outlined text-xs" style={{ color }}>
                              {hl.toLowerCase().includes('lit') || hl.toLowerCase().includes('light') ? 'lightbulb' :
                               hl.toLowerCase().includes('patrol') || hl.toLowerCase().includes('police') ? 'local_police' :
                               hl.toLowerCase().includes('cctv') ? 'videocam' : 'shield'}
                            </span>
                            <span className="font-mono-data text-[10px]">{hl}</span>
                          </div>
                        ))}
                      </div>

                      {/* Follow / Select button */}
                      <button
                        type="button"
                        onClick={(e) => { e.stopPropagation(); setSelectedRouteId(route.id); }}
                        className={`w-full py-2 rounded-xl font-mono-data text-xs font-bold uppercase tracking-widest transition-all flex items-center justify-center gap-2 ${
                          isSelected
                            ? 'text-white border border-[#b4c5ff]/50'
                            : 'bg-white/5 hover:bg-white/10 text-[#c3c6d7] border border-white/10'
                        }`}
                        style={isSelected ? { background: `${color}22`, borderColor: color, color } : {}}
                      >
                        <span className="material-symbols-outlined text-sm">
                          {isSelected ? 'navigation' : 'route'}
                        </span>
                        {isSelected ? 'Following This Route' : 'Follow This Route'}
                      </button>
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
                <RecenterControl />
                {hasSearched && activeRoute?.latLngCoords && (
                  <React.Fragment key={selectedRouteId}>
                    <RouteBounds coordinates={activeRoute.latLngCoords} maxZoom={16} />
                  </React.Fragment>
                )}

              <TileLayer
                attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
                url="https://{s}.basemaps.cartocdn.com/light_all/{z}/{x}/{y}{r}.png"
              />

              {userPos && <LiveUserMarker position={userPos} />}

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
                const color = routeColor(route, routes);
                return (
                  <Polyline
                    key={route.id}
                    positions={route.latLngCoords}
                    pathOptions={{
                      color,
                      weight: isSelected ? 6 : 3,
                      opacity: isSelected ? 0.95 : 0.4,
                      dashArray: route.riskLevel === 'Minimal' ? undefined : '10, 7',
                      lineCap: 'round',
                      lineJoin: 'round',
                    }}
                  >
                    <Popup>
                      <div style={{ fontFamily: 'Inter, sans-serif', minWidth: 160 }}>
                        <div style={{ fontWeight: 700, color, marginBottom: 4 }}>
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
