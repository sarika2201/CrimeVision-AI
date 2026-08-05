import 'leaflet/dist/leaflet.css';
import React, { useState, useCallback, useEffect, useMemo, useRef } from 'react';
import { createPortal } from 'react-dom';
import { MapContainer, TileLayer, Marker, Popup, Circle, useMap } from 'react-leaflet';
import L from 'leaflet';
import { ViewMode, IncidentAlert, ThreatPrediction, User } from '../types';
import { INITIAL_SAFETY_INDEX, INITIAL_THREAT_PREDICTION, INITIAL_ALERTS } from '../data/mockData';
import { useIncidentSocket } from '../hooks/useIncidentSocket';
import { useLiveLocation } from '../hooks/useLiveLocation';
import { haversineDistanceMi, haversineDistanceKm, formatDistanceMi } from '../utils/geo';

// ─── Leaflet icon fix (prevents broken-image markers in Vite) ────────────────
delete (L.Icon.Default.prototype as any)._getIconUrl;
L.Icon.Default.mergeOptions({
  iconRetinaUrl: 'https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon-2x.png',
  iconUrl:       'https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon.png',
  shadowUrl:     'https://unpkg.com/leaflet@1.9.4/dist/images/marker-shadow.png',
});

// ─── Pulsing "You are here" icon ─────────────────────────────────────────────
const youAreHereIcon = L.divIcon({
  html: `
    <div style="position:relative;width:28px;height:28px;">
      <div style="position:absolute;inset:0;border-radius:50%;background:rgba(96,165,250,0.3);animation:dbPing 1.5s cubic-bezier(0,0,0.2,1) infinite;"></div>
      <div style="position:absolute;inset:4px;border-radius:50%;background:#3b82f6;border:3px solid white;box-shadow:0 0 12px rgba(59,130,246,0.8);"></div>
    </div>
    <style>@keyframes dbPing{75%,100%{transform:scale(2.2);opacity:0}}</style>`,
  className: '',
  iconSize:    [28, 28],
  iconAnchor:  [14, 14],
  popupAnchor: [0, -18],
});

// ─── Heat-ring config per severity (radius in metres) ────────────────────────
const SEVERITY_HEAT: Record<string, { color: string; radii: number[] }> = {
  Critical: { color: '#ef4444', radii: [800, 450, 200] },
  High:     { color: '#f97316', radii: [500, 250]      },
  Moderate: { color: '#eab308', radii: [300]            },
  Low:      { color: '#22c55e', radii: [150]            },
};

// ─── MapController: smooth fly-to when center changes (preserves manual pan/zoom) ──
function DashboardMapController({ center }: { center: [number, number] }) {
  const map = useMap();
  const prevCenterRef = useRef<[number, number] | null>(null);
  const userInteractedRef = useRef(false);
  const isUserDraggingRef = useRef(false);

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

    const dist = haversineDistanceKm(prev, center);
    if (dist > 0.5) {
      map.flyTo(center, map.getZoom(), { duration: 1.5 });
      prevCenterRef.current = center;
    }
  }, [center, map]);

  // Expose recenter handler for the portal button
  (map as any).__dbRecenterFn = () => {
    userInteractedRef.current = false;
    isUserDraggingRef.current = false;
    prevCenterRef.current = center;
    map.flyTo(center, map.getZoom(), { duration: 1.5 });
  };

  return null;
}

/** Recenter button rendered via portal into Leaflet's control corner */
function DashboardRecenterControl() {
  const map = useMap();
  const [container, setContainer] = useState<Element | null>(null);

  useEffect(() => {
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
          (map as any).__dbRecenterFn?.();
        }}
        className="bg-white/90 hover:bg-white text-slate-800 p-2.5 rounded-xl border border-black/10 shadow-md backdrop-blur-md flex items-center justify-center transition-all hover:scale-105 active:scale-95 cursor-pointer"
      >
        <span className="material-symbols-outlined text-lg text-[#2563eb]">my_location</span>
      </button>
    </div>,
    container
  );
}

// ─── Helper: live distance string falling back to static field ────────────────
function getDisplayDistance(alert: IncidentAlert, coords: [number, number]): string {
  if (alert.lat != null && alert.lng != null) {
    return formatDistanceMi(haversineDistanceMi(coords, [alert.lat!, alert.lng!]));
  }
  return alert.distance;
}

// ─── Component ────────────────────────────────────────────────────────────────

interface DashboardViewProps {
  onSelectView: (view: ViewMode) => void;
  onOpenReportModal: () => void;
  alerts: IncidentAlert[];
  user: User | null;
}

export const DashboardView: React.FC<DashboardViewProps> = ({
  onSelectView,
  onOpenReportModal,
  alerts,
  user,
}) => {
  // ── 1. Live location ───────────────────────────────────────────────────────
  const { coords, district: liveDistrict, status: locationStatus } = useLiveLocation();

  // ── 2. District selection (live-follow vs. manual pin) ────────────────────
  const [isFollowingLive, setIsFollowingLive] = useState(true);
  const [activeDistrict, setActiveDistrict] = useState('Current Location');

  useEffect(() => {
    if (liveDistrict) {
      setActiveDistrict(liveDistrict);
    }
  }, [liveDistrict]);

  const handleDistrictChange = (value: string) => {
    if (value === '__live__') {
      setIsFollowingLive(true);
    } else {
      setIsFollowingLive(false);
      setActiveDistrict(value);
    }
  };

  // ── 3. AI Prediction — auto-fires on mount, district change, manual press ──
  const [prediction, setPrediction]     = useState<ThreatPrediction>(INITIAL_THREAT_PREDICTION);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [lastUpdated, setLastUpdated]   = useState('');
  const [refreshTrigger, setRefreshTrigger] = useState(0);

  useEffect(() => {
    let cancelled = false;

    const run = async () => {
      setIsRefreshing(true);
      try {
        const res = await fetch('/api/predict', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            district: activeDistrict,
            lat: coords[0],
            lng: coords[1],
            timeframe: 'Next 24 Hours',
          }),
        });
        const data = await res.json();
        if (!cancelled && data?.overallThreatScore != null) {
          setPrediction(data);
          setLastUpdated(
            new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
          );
        }
      } catch (err) {
        if (!cancelled) console.error('Prediction fetch failed:', err);
      } finally {
        if (!cancelled) setIsRefreshing(false);
      }
    };

    run();
    const intervalId = setInterval(run, 30_000);
    return () => {
      cancelled = true;
      clearInterval(intervalId);
    };
  }, [activeDistrict, coords[0], coords[1], refreshTrigger]);

  // ── 4. Incident polling (30 s) ─────────────────────────────────────────────
  const [allIncidents, setAllIncidents] = useState<IncidentAlert[]>(() => alerts);

  useEffect(() => {
    let cancelled = false;
    const poll = async () => {
      try {
        const res = await fetch('/api/incidents');
        if (res.ok && !cancelled) {
          const json = await res.json();
          if (json.success && Array.isArray(json.data)) {
            setAllIncidents(json.data);
          }
        }
      } catch { /* silent */ }
    };
    poll();
    const id = setInterval(poll, 30_000);
    return () => { cancelled = true; clearInterval(id); };
  }, []);

  // ── 5. Socket real-time push ───────────────────────────────────────────────
  const [liveIncidents, setLiveIncidents] = useState<IncidentAlert[]>([]);
  const handleLiveIncident = useCallback((incident: IncidentAlert) => {
    setLiveIncidents((prev) => [incident, ...prev]);
  }, []);
  const { isConnected } = useIncidentSocket(activeDistrict, handleLiveIncident);

  // ── 6. Officer status-update handler (unchanged) ──────────────────────────
  const [updatingIncidentId, setUpdatingIncidentId] = useState<string | null>(null);
  const [statusOverrides, setStatusOverrides] = useState<Record<string, IncidentAlert['status']>>({});

  const updateIncidentStatus = async (id: string, status: IncidentAlert['status']) => {
    setUpdatingIncidentId(id);
    try {
      const response = await fetch(`/api/incidents/${id}/status`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ status }),
      });
      if (!response.ok) throw new Error('Status update failed');
      const result = await response.json();
      const updated = result.data as IncidentAlert;
      setStatusOverrides((items) => ({ ...items, [id]: updated.status }));
      setLiveIncidents((items) =>
        items.map((item) => (item.id === id ? updated : item))
      );
    } catch (error) {
      console.error('Failed to update incident status:', error);
    } finally {
      setUpdatingIncidentId(null);
    }
  };

  // ── 7. Derived / computed data ─────────────────────────────────────────────

  /** Deduped list of all incidents with status overrides applied */
  const combinedAlerts = useMemo(() => {
    const seen = new Set<string>();
    const result: IncidentAlert[] = [];
    [...liveIncidents, ...allIncidents].forEach((a) => {
      if (!seen.has(a.id)) {
        seen.add(a.id);
        result.push({ ...a, status: statusOverrides[a.id] ?? a.status });
      }
    });
    return result;
  }, [liveIncidents, allIncidents, statusOverrides]);

  /** Incidents within 3 mi of current coords */
  const nearbyIncidents = useMemo(
    () =>
      combinedAlerts.filter(
        (a) =>
          a.lat != null &&
          a.lng != null &&
          haversineDistanceMi(coords, [a.lat!, a.lng!]) <= 3
      ),
    [combinedAlerts, coords]
  );

  /** Incidents within 5 mi of current coords, with valid coords (for heatmap) */
  const heatmapIncidents = useMemo(
    () =>
      combinedAlerts.filter(
        (a) =>
          a.lat != null &&
          a.lng != null &&
          haversineDistanceMi(coords, [a.lat!, a.lng!]) <= 5
      ),
    [combinedAlerts, coords]
  );

  // Patrol density computed from real nearby count
  const patrolDensityPct   = Math.min(Math.round((nearbyIncidents.length / 10) * 100), 100);
  const patrolDensityLabel =
    nearbyIncidents.length >= 5 ? 'High' :
    nearbyIncidents.length >= 2 ? 'Medium' : 'Low';

  // Incident trend: compare current nearby count to previous polling cycle
  const prevNearbyCountRef = useRef(0);
  const [incidentTrendPct, setIncidentTrendPct] = useState(0);
  const nearbyCount = nearbyIncidents.length;

  useEffect(() => {
    const prev = prevNearbyCountRef.current;
    if (prev > 0 && prev !== nearbyCount) {
      setIncidentTrendPct(Math.round(((nearbyCount - prev) / prev) * 100));
    }
    prevNearbyCountRef.current = nearbyCount;
  }, [nearbyCount]);

  const trendBarWidth = Math.min(Math.abs(incidentTrendPct), 100);
  const trendIsRising = incidentTrendPct > 0;

  // Topmost nearby alert (closest to live coords)
  const topAlert = useMemo(() => {
    const withCoords = combinedAlerts.filter((a) => a.lat != null && a.lng != null);
    if (withCoords.length > 0) {
      return [...withCoords].sort(
        (a, b) =>
          haversineDistanceMi(coords, [a.lat!, a.lng!]) -
          haversineDistanceMi(coords, [b.lat!, b.lng!])
      )[0];
    }
    return combinedAlerts[0] ?? INITIAL_ALERTS[0];
  }, [combinedAlerts, coords]);

  const isOfficer = user?.role === 'admin';

  // ── 8. Location status chip helpers ───────────────────────────────────────
  const locChip = (() => {
    if (locationStatus === 'locating')
      return { text: 'LOCATING...', cls: 'bg-blue-500/20 text-blue-300 border-blue-500/40', dot: 'bg-blue-400 animate-pulse' };
    if (locationStatus === 'active')
      return { text: 'GPS LIVE', cls: 'bg-emerald-500/20 text-emerald-400 border-emerald-500/40', dot: 'bg-emerald-400 animate-ping' };
    return { text: 'NO GPS', cls: 'bg-amber-500/20 text-amber-300 border-amber-500/40', dot: 'bg-amber-400' };
  })();

  // ── JSX ───────────────────────────────────────────────────────────────────
  return (
    <div className="max-w-7xl mx-auto px-4 md:px-8 py-6 space-y-6 pt-20 pb-24 md:pb-12">

      {/* ── Welcome Header ── */}
      <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4 glass-card p-6 rounded-2xl">
        <div>
          <div className="flex items-center gap-3 flex-wrap">
            <h1 className="font-headline text-xl md:text-2xl font-bold text-[#e1e2ed]">
              Welcome Back, {user?.name ?? 'Citizen'}
            </h1>
            <span className={`font-mono-data text-[10px] px-2 py-0.5 rounded border flex items-center gap-1.5 ${locChip.cls}`}>
              <span className={`w-1.5 h-1.5 rounded-full ${locChip.dot}`} />
              {locChip.text}
            </span>
            {isConnected && (
              <span className="font-mono-data text-[10px] px-2 py-0.5 rounded border flex items-center gap-1.5 bg-emerald-500/20 text-emerald-400 border-emerald-500/40">
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-ping" />
                SOCKET LIVE
              </span>
            )}
          </div>
          <p className="font-body text-xs text-[#c3c6d7] mt-1">
            {lastUpdated ? `Prediction updated: ${lastUpdated}` : 'Loading prediction…'} · District:{' '}
            <span className="text-[#b4c5ff]">{activeDistrict}</span>
          </p>
        </div>

        <div className="flex items-center gap-4 bg-[#282a32] px-5 py-2.5 rounded-xl border border-emerald-500/20">
          <div className="text-right">
            <p className="font-mono-data text-[10px] text-[#c3c6d7] uppercase tracking-wider">
              CURRENT SAFETY INDEX
            </p>
            <p className="font-headline text-2xl font-bold text-emerald-400">
              {INITIAL_SAFETY_INDEX.score}/100
            </p>
          </div>
          <div className="w-12 h-12 rounded-full border-4 border-emerald-400 flex items-center justify-center relative shadow-[0_0_15px_rgba(52,211,153,0.3)]">
            <span className="font-mono-data text-xs text-emerald-400 font-bold">
              {INITIAL_SAFETY_INDEX.statusText}
            </span>
          </div>
        </div>
      </div>

      {/* ── Alert Banner ── */}
      {topAlert && (
        <div className="bg-[#93000a]/20 border-l-4 border-[#ffb4ab] p-5 rounded-r-xl flex items-start gap-4 pulse-danger shadow-md">
          <span className="material-symbols-outlined text-[#ffb4ab] text-2xl mt-0.5" style={{ fontVariationSettings: "'FILL' 1" }}>
            notifications_active
          </span>
          <div className="flex-1">
            <h3 className="font-headline font-bold text-[#ffb4ab] text-base">
              {topAlert.title} ({topAlert.category})
            </h3>
            <p className="font-body text-xs text-[#e1e2ed] mt-0.5 leading-relaxed">
              {topAlert.description}
            </p>
          </div>
          <span className="font-mono-data text-[10px] text-[#ffb4ab] bg-[#93000a]/40 px-2 py-1 rounded shrink-0">
            {getDisplayDistance(topAlert, coords)}
          </span>
        </div>
      )}

      {/* ── Officer Incident Command ── */}
      {isOfficer && (
        <section className="glass-card rounded-2xl border border-[#2563eb]/30 p-5">
          <div className="flex items-center justify-between gap-3 mb-4">
            <div>
              <p className="font-mono-data text-[10px] uppercase tracking-[0.18em] text-[#b4c5ff]">Officer operations</p>
              <h2 className="font-headline text-lg font-bold text-[#e1e2ed]">Incident status command</h2>
            </div>
            <span className="font-mono-data text-[10px] rounded border border-[#2563eb]/50 bg-[#2563eb]/10 px-2 py-1 text-[#b4c5ff]">
              {user?.role?.toUpperCase()}
            </span>
          </div>
          <div className="space-y-2">
            {combinedAlerts.slice(0, 5).map((incident) => (
              <div
                key={incident.id}
                className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-xl bg-[#191b23] border border-white/10 p-3"
              >
                <div className="min-w-0">
                  <p className="text-sm font-semibold text-[#e1e2ed] truncate">{incident.title}</p>
                  <p className="text-xs text-[#8d90a0]">
                    {incident.location} · {incident.severity} ·{' '}
                    <span className="text-[#b4c5ff]">{getDisplayDistance(incident, coords)}</span>
                  </p>
                </div>
                <select
                  value={incident.status}
                  disabled={updatingIncidentId === incident.id}
                  onChange={(e) => updateIncidentStatus(incident.id, e.target.value as IncidentAlert['status'])}
                  className="bg-[#11131b] border border-[#434655] rounded-lg px-3 py-2 text-xs text-white focus:outline-none focus:border-[#2563eb] disabled:opacity-50"
                  aria-label={`Update status for ${incident.title}`}
                >
                  {(['Dispatched', 'Investigating', 'Resolved', 'Monitoring'] as const).map((s) => (
                    <option key={s}>{s}</option>
                  ))}
                </select>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* ── Main Grid: Heatmap + Sidebar ── */}
      <div className="grid grid-cols-1 md:grid-cols-12 gap-6">

        {/* Live Spatial Heatmap — real Leaflet map */}
        <div className="md:col-span-8 glass-card rounded-2xl overflow-hidden flex flex-col border border-white/10">
          <div className="p-4 border-b border-white/10 flex justify-between items-center bg-[#191b23]/80">
            <h2 className="font-headline text-base font-bold text-[#e1e2ed] flex items-center gap-2">
              <span className="material-symbols-outlined text-[#b4c5ff]">my_location</span>
              Live Spatial Heatmap
            </h2>
            <span className="bg-[#11131b] border border-[#434655] rounded text-xs text-[#c3c6d7] px-2.5 py-1 flex items-center gap-1.5 font-mono-data">
              <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse inline-block" />
              📍 {liveDistrict || 'Current Location'}
            </span>
          </div>

          {/* Map canvas */}
          <div className="relative w-full h-[320px] md:h-[380px]">
            <MapContainer
              center={coords}
              zoom={14}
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
              <DashboardMapController center={coords} />

              <TileLayer
                attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
                url="https://{s}.basemaps.cartocdn.com/light_all/{z}/{x}/{y}{r}.png"
              />

              {/* You are here */}
              <Marker position={coords} icon={youAreHereIcon}>
                <Popup>
                  <div style={{ fontFamily: 'JetBrains Mono, monospace', fontSize: 11 }}>
                    <div style={{ color: '#b4c5ff', fontWeight: 700, marginBottom: 2 }}>📍 You are here</div>
                    <div style={{ color: '#64748b' }}>
                      {coords[0].toFixed(5)}°, {coords[1].toFixed(5)}°
                    </div>
                    <div style={{ color: '#94a3b8', marginTop: 4 }}>{activeDistrict}</div>
                  </div>
                </Popup>
              </Marker>

              {/* Heat rings for nearby incidents */}
              {heatmapIncidents.map((incident) => {
                const heat = SEVERITY_HEAT[incident.severity] ?? SEVERITY_HEAT.Low;
                return heat.radii.map((r, ri) => (
                  <Circle
                    key={`${incident.id}-h${ri}`}
                    center={[incident.lat!, incident.lng!]}
                    radius={r}
                    pathOptions={{
                      stroke: false,
                      fillColor: heat.color,
                      fillOpacity: Math.max(0.03, 0.13 - ri * 0.04),
                      interactive: false,
                    }}
                  />
                ));
              })}
            </MapContainer>

            {/* Patrol density chip — above map */}
            <div
              className="absolute top-4 left-4 bg-black/70 backdrop-blur-md px-3 py-1.5 rounded-lg border border-white/10 font-mono-data text-xs text-[#b4c5ff] flex items-center gap-2 pointer-events-none"
              style={{ zIndex: 800 }}
            >
              <span className="w-2 h-2 rounded-full bg-red-500 animate-ping" />
              PATROL DENSITY: {patrolDensityLabel.toUpperCase()}
            </div>

            {/* Risk level legend — above map */}
            <div
              className="absolute bottom-4 right-4 bg-[#11131b]/90 p-3 rounded-lg border border-white/10 flex flex-col gap-1 backdrop-blur-md pointer-events-none"
              style={{ zIndex: 800 }}
            >
              <div className="text-[10px] font-mono-data text-[#c3c6d7] uppercase">RISK LEVEL</div>
              <div className="w-36 h-2.5 bg-heatmap rounded-full" />
              <div className="flex justify-between text-[10px] text-[#c3c6d7] font-mono-data mt-0.5">
                <span>LOW</span>
                <span>HIGH</span>
              </div>
            </div>

            {/* Live coords badge */}
            {locationStatus === 'active' && (
              <div
                className="absolute bottom-4 left-4 bg-[#11131b]/90 backdrop-blur-md px-2.5 py-1.5 rounded-lg border border-emerald-500/30 font-mono-data text-[10px] text-emerald-400 flex items-center gap-1.5 pointer-events-none"
                style={{ zIndex: 800 }}
              >
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-ping" />
                {coords[0].toFixed(4)}°, {coords[1].toFixed(4)}°
              </div>
            )}
          </div>
        </div>

        {/* Sidebar: Quick Actions + Sector Activity */}
        <div className="md:col-span-4 flex flex-col gap-6">

          {/* Quick Actions */}
          <div className="glass-card p-5 rounded-2xl">
            <h3 className="font-headline font-bold text-[#e1e2ed] text-base mb-4">Quick Actions</h3>
            <button
              onClick={onOpenReportModal}
              className="w-full bg-[#2563eb] text-white font-headline font-semibold py-3 rounded-xl flex justify-center items-center gap-2 hover:bg-blue-600 transition-colors shadow-md"
            >
              <span className="material-symbols-outlined">report</span>
              File Report
            </button>
            <div className="mt-3 grid grid-cols-2 gap-3">
              <button
                onClick={() => onSelectView('map')}
                className="bg-[#282a32] py-2.5 rounded-xl text-center hover:bg-[#32343d] transition-colors border border-white/5"
              >
                <span className="material-symbols-outlined text-[#bcc7de] block mb-1">directions_walk</span>
                <span className="font-mono-data text-[10px] text-[#c3c6d7] uppercase">SAFE ROUTE</span>
              </button>
              <button
                onClick={() => onSelectView('alerts')}
                className="bg-[#282a32] py-2.5 rounded-xl text-center hover:bg-[#32343d] transition-colors border border-white/5"
              >
                <span className="material-symbols-outlined text-[#bcc7de] block mb-1">notifications</span>
                <span className="font-mono-data text-[10px] text-[#c3c6d7] uppercase">ALERTS</span>
              </button>
            </div>
          </div>

          {/* Sector Activity — real data */}
          <div className="glass-card p-5 rounded-2xl flex-grow">
            <h3 className="font-headline font-bold text-[#e1e2ed] text-base mb-1">Sector Activity</h3>
            <p className="font-mono-data text-[10px] text-[#8d90a0] mb-4">
              {nearbyIncidents.length} incident{nearbyIncidents.length !== 1 ? 's' : ''} within 3 mi
            </p>

            <div className="space-y-4">
              {/* Patrol Density */}
              <div>
                <div className="flex justify-between font-body text-xs text-[#c3c6d7] mb-1.5">
                  <span>Patrol Density</span>
                  <span className="font-mono-data text-[#b4c5ff] font-bold">{patrolDensityLabel}</span>
                </div>
                <div className="w-full bg-[#11131b] rounded-full h-2">
                  <div
                    className="bg-[#2563eb] h-2 rounded-full shadow-[0_0_10px_#2563eb] transition-all duration-700"
                    style={{ width: `${patrolDensityPct}%` }}
                  />
                </div>
              </div>

              {/* Incident Trend */}
              <div>
                <div className="flex justify-between font-body text-xs text-[#c3c6d7] mb-1.5">
                  <span>Incident Trend</span>
                  <span
                    className={`font-mono-data font-bold ${
                      trendIsRising
                        ? 'text-[#ffb4ab]'
                        : incidentTrendPct < 0
                        ? 'text-emerald-400'
                        : 'text-[#c3c6d7]'
                    }`}
                  >
                    {incidentTrendPct === 0
                      ? 'Stable'
                      : `${trendIsRising ? '+' : ''}${incidentTrendPct}%`}
                  </span>
                </div>
                <div className="w-full bg-[#11131b] rounded-full h-2">
                  <div
                    className={`h-2 rounded-full transition-all duration-700 ${
                      trendIsRising
                        ? 'bg-[#ffb4ab] shadow-[0_0_10px_rgba(255,180,171,0.5)]'
                        : 'bg-emerald-400 shadow-[0_0_10px_#34d399]'
                    }`}
                    style={{ width: `${trendBarWidth}%` }}
                  />
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* ── AI Intelligence Panel ── */}
      <div className="grid grid-cols-1 md:grid-cols-12 gap-6 pt-2">

        {/* Overall Threat Level */}
        <div className="md:col-span-4 glass-panel rounded-2xl p-6 flex flex-col justify-between border border-white/10 relative overflow-hidden">
          <div className="absolute top-0 right-0 w-32 h-32 bg-[#b4c5ff]/10 rounded-full blur-2xl -mr-10 -mt-10" />
          <div>
            <div className="flex justify-between items-start mb-2">
              <h2 className="font-mono-data text-xs text-[#c3c6d7] flex items-center gap-2">
                <span className="material-symbols-outlined text-lg text-[#b4c5ff]">radar</span>
                Overall Threat Level
              </h2>
              <button
                onClick={() => setRefreshTrigger((t) => t + 1)}
                disabled={isRefreshing}
                className="text-[#b4c5ff] hover:text-white transition-colors"
                title="Refresh AI Prediction"
              >
                <span className={`material-symbols-outlined text-sm ${isRefreshing ? 'animate-spin' : ''}`}>
                  sync
                </span>
              </button>
            </div>

            <div className="flex items-baseline gap-2 mt-2">
              <span className="font-headline text-5xl font-extrabold text-[#ffb4ab]">
                {prediction.overallThreatScore}%
              </span>
              <span className="font-body text-xs text-[#c3c6d7]">
                {prediction.confidenceLevel}% Confidence
              </span>
            </div>
          </div>

          <div className="mt-6 border-t border-white/10 pt-4">
            <div className="flex justify-between items-center font-mono-data text-xs mb-2">
              <span className="text-[#c3c6d7]">Status:</span>
              <span className="text-[#ffb4ab] flex items-center gap-1 font-bold">
                <span className="w-2 h-2 rounded-full bg-[#ffb4ab] animate-pulse" />
                {prediction.status}
              </span>
            </div>
            <p className="font-body text-xs text-[#c3c6d7] leading-relaxed">{prediction.summary}</p>

            {lastUpdated && (
              <p className="font-mono-data text-[10px] text-[#8d90a0] mt-3 flex items-center gap-1.5">
                <span className="w-1.5 h-1.5 rounded-full bg-[#8d90a0] animate-pulse" />
                Auto-refresh · 30 s · Last: {lastUpdated}
              </p>
            )}
          </div>
        </div>

        {/* Crime Types + Peak Hours */}
        <div className="md:col-span-8 grid grid-cols-1 md:grid-cols-2 gap-6">

          <div className="glass-panel rounded-2xl p-5 border border-white/10 flex flex-col">
            <h3 className="font-mono-data text-xs text-[#c3c6d7] uppercase tracking-wider mb-4 border-b border-white/10 pb-2">
              Likeliest Crime Type
            </h3>
            <div className="flex-1 flex flex-col justify-center gap-4">
              {prediction.likeliestCrimeTypes.map((crime, i) => (
                <div key={i}>
                  <div className="flex justify-between font-mono-data text-xs text-[#e1e2ed] mb-1">
                    <span>{crime.type}</span>
                    <span className="font-bold">{crime.percentage}%</span>
                  </div>
                  <div className="w-full h-2 bg-[#32343d] rounded-full overflow-hidden">
                    <div
                      className={`h-full ${crime.colorClass} rounded-full transition-all duration-700`}
                      style={{ width: `${crime.percentage}%` }}
                    />
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div className="glass-panel rounded-2xl p-5 border border-white/10 flex flex-col">
            <h3 className="font-mono-data text-xs text-[#c3c6d7] uppercase tracking-wider mb-4 border-b border-white/10 pb-2">
              Peak Incident Hours
            </h3>
            <div className="flex-1 relative flex items-end pt-4 pb-6 px-1 gap-1.5">
              <div className="absolute bottom-6 left-0 w-full border-t border-dashed border-[#434655]/40" />
              {prediction.peakHours.map((ph, idx) => (
                <div key={idx} className="flex-1 flex flex-col items-center h-full justify-end">
                  <div
                    className={`w-full rounded-t transition-all duration-700 ${
                      ph.isPeak
                        ? 'bg-[#ffb4ab] shadow-[0_0_10px_rgba(255,180,171,0.6)]'
                        : 'bg-[#32343d]'
                    }`}
                    style={{ height: `${ph.level}%` }}
                  />
                  <span className={`font-mono-data text-[10px] mt-1 ${ph.isPeak ? 'text-[#ffb4ab] font-bold' : 'text-[#8d90a0]'}`}>
                    {ph.hour}
                  </span>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Actionable Intelligence */}
        <div className="md:col-span-12 mt-2">
          <div className="flex justify-between items-center mb-4">
            <h3 className="font-headline text-lg font-bold text-[#e1e2ed] flex items-center gap-2">
              <span className="material-symbols-outlined text-[#b4c5ff]">psychology</span>
              Actionable Intelligence
            </h3>
            <span className="font-mono-data text-xs text-[#b4c5ff] bg-[#b4c5ff]/10 px-2.5 py-1 rounded">
              AI-ANALYSIS
            </span>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {prediction.actionableIntelligence.map((act) => (
              <div
                key={act.id}
                className="bg-[#191b23] rounded-r-xl border-l-[3px] border-l-[#b4c5ff] p-5 relative shadow-sm hover:border-l-blue-400 transition-all"
              >
                <span className="absolute top-3 right-4 font-mono-data text-[10px] text-[#b4c5ff]/80 tracking-widest uppercase">
                  {act.impactScore}
                </span>
                <div className="flex items-start gap-3">
                  <span className="material-symbols-outlined text-[#b4c5ff] text-2xl mt-0.5">
                    {act.type === 'patrol' ? 'local_police' : 'videocam'}
                  </span>
                  <div>
                    <h4 className="font-headline font-semibold text-[#e1e2ed] text-base mb-1">{act.title}</h4>
                    <p className="font-body text-xs text-[#c3c6d7] leading-relaxed">{act.description}</p>
                    <span className="inline-block mt-2 font-mono-data text-[10px] text-[#8d90a0]">
                      Target Sector: {act.sector}
                    </span>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
};
