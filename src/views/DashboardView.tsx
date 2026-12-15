import 'leaflet/dist/leaflet.css';
import React, { useState, useCallback, useEffect, useMemo, useRef } from 'react';
import { createPortal } from 'react-dom';
import { MapContainer, Marker, Popup, Circle, useMap } from 'react-leaflet';
import { MapTileLayer } from '../components/MapTileLayer';
import L from 'leaflet';
import { ViewMode, IncidentAlert, User } from '../types';
import { INITIAL_SAFETY_INDEX } from '../data/mockData';
import { useIncidentSocket } from '../hooks/useIncidentSocket';
import { useLiveLocation } from '../hooks/useLiveLocation';
import { haversineDistanceMi, haversineDistanceKm, formatDistanceMi } from '../utils/geo';
import { apiFetch } from '../utils/api';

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

  // ── 3. Incident statistics from GET /api/incidents (MongoDB) ──────────────
  const [allIncidents, setAllIncidents] = useState<IncidentAlert[]>(() => alerts);
  const [dbIncidents, setDbIncidents] = useState<IncidentAlert[]>([]);
  const [incidentsLoading, setIncidentsLoading] = useState(true);
  const [incidentsError, setIncidentsError] = useState<string | null>(null);
  const [databaseConnected, setDatabaseConnected] = useState<boolean | null>(null);
  const [lastUpdated, setLastUpdated] = useState('');
  const [refreshTrigger, setRefreshTrigger] = useState(0);

  useEffect(() => {
    let cancelled = false;
    const fetchIncidents = async () => {
      setIncidentsLoading(true);
      setIncidentsError(null);
      try {
        const res = await apiFetch('/api/incidents', { credentials: 'include' });
        const json = await res.json().catch(() => null);
        if (!res.ok || !json?.success || !Array.isArray(json.data)) {
          throw new Error(json?.message || `Failed to load incidents (${res.status})`);
        }
        if (!cancelled) {
          const isMongoConnected = json.databaseConnected === true;
          setDatabaseConnected(isMongoConnected);
          setAllIncidents(json.data);
          setDbIncidents(isMongoConnected ? json.data : []);
          setLastUpdated(
            new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
          );
        }
      } catch (err) {
        if (!cancelled) {
          setIncidentsError(err instanceof Error ? err.message : 'Unable to fetch incident statistics.');
        }
      } finally {
        if (!cancelled) setIncidentsLoading(false);
      }
    };
    fetchIncidents();
    return () => { cancelled = true; };
  }, [refreshTrigger]);

  // ── 5. Socket real-time push ───────────────────────────────────────────────
  const [liveIncidents, setLiveIncidents] = useState<IncidentAlert[]>([]);
  const handleLiveIncident = useCallback((incident: IncidentAlert) => {
    setLiveIncidents((prev) => [incident, ...prev]);
  }, []);
  const { isConnected } = useIncidentSocket(activeDistrict, handleLiveIncident);

  // ── 7. Derived / computed data ─────────────────────────────────────────────

  /** Deduped list of all incidents */
  const combinedAlerts = useMemo(() => {
    const seen = new Set<string>();
    const result: IncidentAlert[] = [];
    [...liveIncidents, ...allIncidents].forEach((a) => {
      if (!seen.has(a.id)) {
        seen.add(a.id);
        result.push(a);
      }
    });
    return result;
  }, [liveIncidents, allIncidents]);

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
    return combinedAlerts[0];
  }, [combinedAlerts, coords]);

  // ── 7b. Real incident statistics computed from MongoDB records ───────────
  const incidentStats = useMemo(() => {
    const total = dbIncidents.length;
    const verifiedCount = dbIncidents.filter((inc) => inc.verified === true).length;
    const unverifiedCount = total - verifiedCount;

    const activeIncidents = dbIncidents.filter((inc) => inc.status !== 'Resolved');
    const resolvedCount = total - activeIncidents.length;

    const severityOrder: IncidentAlert['severity'][] = ['Critical', 'High', 'Moderate', 'Low'];
    const severityCounts: Record<IncidentAlert['severity'], number> = {
      Critical: 0,
      High: 0,
      Moderate: 0,
      Low: 0,
    };
    const categoryCounts = new Map<string, number>();

    const hourSlotLabels = ['12A', '3A', '6A', '9A', '12P', '3P', '6P', '9P'];
    const hourSlotCounts = new Array<number>(8).fill(0);
    let timestampedCount = 0;

    for (const inc of dbIncidents) {
      if (inc.severity in severityCounts) {
        severityCounts[inc.severity] += 1;
      }
      categoryCounts.set(inc.category, (categoryCounts.get(inc.category) ?? 0) + 1);

      if (inc.createdAt) {
        const parsedDate = new Date(inc.createdAt);
        if (!Number.isNaN(parsedDate.getTime())) {
          timestampedCount += 1;
          const slotIndex = Math.floor(parsedDate.getHours() / 3);
          hourSlotCounts[slotIndex] += 1;
        }
      }
    }

    const highestSeverity =
      severityOrder.find((sev) =>
        activeIncidents.some((inc) => inc.severity === sev)
      ) ??
      severityOrder.find((sev) => severityCounts[sev] > 0) ??
      'None';

    const categoryColors = ['bg-red-500', 'bg-blue-400', 'bg-amber-400', 'bg-emerald-400', 'bg-slate-400'];
    const categories = Array.from(categoryCounts.entries())
      .sort((a, b) => b[1] - a[1])
      .slice(0, 5)
      .map(([type, count], idx) => ({
        type,
        count,
        percentage: total > 0 ? Math.round((count / total) * 100) : 0,
        colorClass: categoryColors[idx % categoryColors.length],
      }));

    const maxHourCount = Math.max(...hourSlotCounts, 0);
    const hourlyActivity = hourSlotLabels.map((hour, idx) => {
      const count = hourSlotCounts[idx];
      return {
        hour,
        count,
        level: maxHourCount > 0 ? Math.round((count / maxHourCount) * 100) : 0,
        isPeak: maxHourCount > 0 && count === maxHourCount,
      };
    });

    const priorityActive = [...activeIncidents]
      .sort(
        (a, b) =>
          severityOrder.indexOf(a.severity) - severityOrder.indexOf(b.severity)
      )
      .slice(0, 4);

    return {
      total,
      verifiedCount,
      unverifiedCount,
      activeCount: activeIncidents.length,
      resolvedCount,
      severityCounts,
      highestSeverity,
      categories,
      hourlyActivity,
      hasTimestamps: timestampedCount > 0,
      priorityActive,
    };
  }, [dbIncidents]);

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
    <div className="mx-auto w-full max-w-[1800px] px-4 py-6 space-y-6 pt-20 pb-24 md:px-8 md:pb-12">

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
            {incidentsLoading
              ? 'Loading incident statistics…'
              : lastUpdated
              ? `Incidents synced: ${lastUpdated}`
              : 'Incident statistics'}{' '}
            · District: <span className="text-[#b4c5ff]">{activeDistrict}</span>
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

              <MapTileLayer />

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
            {user?.role === 'citizen' && (
              <button
                onClick={onOpenReportModal}
                className="w-full bg-[#2563eb] text-white font-headline font-semibold py-3 rounded-xl flex justify-center items-center gap-2 hover:bg-blue-600 transition-colors shadow-md"
              >
                <span className="material-symbols-outlined">report</span>
                File Report
              </button>
            )}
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

      {/* ── Real MongoDB Incident Statistics Panel ── */}
      {incidentsLoading && dbIncidents.length === 0 ? (
        <div className="glass-panel rounded-2xl p-6 border border-white/10 text-center">
          <p className="font-mono-data text-xs text-[#c3c6d7]">
            Loading incident statistics from database…
          </p>
        </div>
      ) : incidentsError ? (
        <div className="glass-panel rounded-2xl p-6 border border-red-500/30 bg-red-500/5 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
          <div>
            <h3 className="font-headline font-bold text-[#ffb4ab] text-base">
              Unable to load incident statistics
            </h3>
            <p className="font-body text-xs text-[#c3c6d7] mt-1">{incidentsError}</p>
          </div>
          <button
            onClick={() => setRefreshTrigger((t) => t + 1)}
            className="bg-[#2563eb] hover:bg-blue-600 text-white font-mono-data text-xs px-4 py-2 rounded-lg transition-colors"
          >
            Retry
          </button>
        </div>
      ) : databaseConnected === false ? (
        <div className="glass-panel rounded-2xl p-6 border border-amber-500/30 bg-amber-500/5 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
          <div>
            <h3 className="font-headline font-bold text-amber-300 text-base flex items-center gap-2">
              <span className="material-symbols-outlined text-lg">database</span>
              MongoDB Unavailable
            </h3>
            <p className="font-body text-xs text-[#c3c6d7] mt-1">
              Database connection is currently unavailable. Configure <code className="font-mono-data text-amber-200">MONGO_URI</code> to display verified incident statistics from MongoDB.
            </p>
          </div>
          <button
            onClick={() => setRefreshTrigger((t) => t + 1)}
            className="bg-[#282a32] hover:bg-[#32343d] border border-white/10 text-[#e1e2ed] font-mono-data text-xs px-4 py-2 rounded-lg transition-colors"
          >
            Check Again
          </button>
        </div>
      ) : incidentStats.total === 0 ? (
        <div className="glass-panel rounded-2xl p-6 border border-white/10 text-center">
          <h3 className="font-headline font-bold text-[#e1e2ed] text-base">No Recorded Incidents</h3>
          <p className="font-body text-xs text-[#8d90a0] mt-1">
            No crime incident records are currently stored in MongoDB.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-12 gap-6 pt-2">

          {/* Incident Overview (real DB counts + stored severity + verified/unverified) */}
          <div className="md:col-span-4 glass-panel rounded-2xl p-6 flex flex-col justify-between border border-white/10 relative overflow-hidden">
            <div className="absolute top-0 right-0 w-32 h-32 bg-[#b4c5ff]/10 rounded-full blur-2xl -mr-10 -mt-10" />
            <div>
              <div className="flex justify-between items-start mb-2">
                <h2 className="font-mono-data text-xs text-[#c3c6d7] flex items-center gap-2">
                  <span className="material-symbols-outlined text-lg text-[#b4c5ff]">analytics</span>
                  Incident Overview
                </h2>
                <button
                  onClick={() => setRefreshTrigger((t) => t + 1)}
                  disabled={incidentsLoading}
                  className="text-[#b4c5ff] hover:text-white transition-colors"
                  title="Refresh Incident Statistics"
                >
                  <span className={`material-symbols-outlined text-sm ${incidentsLoading ? 'animate-spin' : ''}`}>
                    sync
                  </span>
                </button>
              </div>

              <div className="flex items-baseline gap-3 mt-2">
                <span className="font-headline text-5xl font-extrabold text-[#e1e2ed]">
                  {incidentStats.total}
                </span>
                <span className="font-body text-xs text-[#c3c6d7]">
                  Total Recorded ({incidentStats.activeCount} Active · {incidentStats.resolvedCount} Resolved)
                </span>
              </div>

              <div className="flex flex-wrap gap-2 mt-4">
                <span className="font-mono-data text-[10px] px-2.5 py-1 rounded border bg-emerald-500/15 text-emerald-300 border-emerald-500/30">
                  Verified: {incidentStats.verifiedCount}
                </span>
                <span className="font-mono-data text-[10px] px-2.5 py-1 rounded border bg-amber-500/15 text-amber-300 border-amber-500/30">
                  Unverified: {incidentStats.unverifiedCount}
                </span>
              </div>
            </div>

            <div className="mt-6 border-t border-white/10 pt-4">
              <div className="flex justify-between items-center font-mono-data text-xs mb-2">
                <span className="text-[#c3c6d7]">Highest Active Severity:</span>
                <span className="text-[#ffb4ab] font-bold uppercase">
                  {incidentStats.highestSeverity}
                </span>
              </div>
              <div className="grid grid-cols-4 gap-2 text-center font-mono-data text-[10px] mt-3">
                <div className="bg-[#191b23] rounded p-1.5 border border-white/5">
                  <div className="text-red-400 font-bold">{incidentStats.severityCounts.Critical}</div>
                  <div className="text-[#8d90a0]">Critical</div>
                </div>
                <div className="bg-[#191b23] rounded p-1.5 border border-white/5">
                  <div className="text-orange-400 font-bold">{incidentStats.severityCounts.High}</div>
                  <div className="text-[#8d90a0]">High</div>
                </div>
                <div className="bg-[#191b23] rounded p-1.5 border border-white/5">
                  <div className="text-yellow-400 font-bold">{incidentStats.severityCounts.Moderate}</div>
                  <div className="text-[#8d90a0]">Moderate</div>
                </div>
                <div className="bg-[#191b23] rounded p-1.5 border border-white/5">
                  <div className="text-emerald-400 font-bold">{incidentStats.severityCounts.Low}</div>
                  <div className="text-[#8d90a0]">Low</div>
                </div>
              </div>
              {lastUpdated && (
                <p className="font-mono-data text-[10px] text-[#8d90a0] mt-3">
                  Source: MongoDB · Last synced: {lastUpdated}
                </p>
              )}
            </div>
          </div>

          {/* Reported Categories + Recorded Hourly Activity */}
          <div className="md:col-span-8 grid grid-cols-1 md:grid-cols-2 gap-6">

            <div className="glass-panel rounded-2xl p-5 border border-white/10 flex flex-col">
              <h3 className="font-mono-data text-xs text-[#c3c6d7] uppercase tracking-wider mb-4 border-b border-white/10 pb-2">
                Reported Crime Categories
              </h3>
              <div className="flex-1 flex flex-col justify-center gap-4">
                {incidentStats.categories.map((cat) => (
                  <div key={cat.type}>
                    <div className="flex justify-between font-mono-data text-xs text-[#e1e2ed] mb-1">
                      <span>{cat.type}</span>
                      <span className="font-bold">
                        {cat.count} ({cat.percentage}%)
                      </span>
                    </div>
                    <div className="w-full h-2 bg-[#32343d] rounded-full overflow-hidden">
                      <div
                        className={`h-full ${cat.colorClass} rounded-full transition-all duration-700`}
                        style={{ width: `${cat.percentage}%` }}
                      />
                    </div>
                  </div>
                ))}
              </div>
            </div>

            <div className="glass-panel rounded-2xl p-5 border border-white/10 flex flex-col">
              <h3 className="font-mono-data text-xs text-[#c3c6d7] uppercase tracking-wider mb-4 border-b border-white/10 pb-2">
                Recorded Incident Hours
              </h3>
              {!incidentStats.hasTimestamps ? (
                <div className="flex-1 flex items-center justify-center text-center">
                  <p className="font-body text-xs text-[#8d90a0]">
                    No incident timestamps available to compute hourly distribution.
                  </p>
                </div>
              ) : (
                <div className="flex-1 relative flex items-end pt-4 pb-6 px-1 gap-1.5">
                  <div className="absolute bottom-6 left-0 w-full border-t border-dashed border-[#434655]/40" />
                  {incidentStats.hourlyActivity.map((slot) => (
                    <div key={slot.hour} className="flex-1 flex flex-col items-center h-full justify-end">
                      <span className="font-mono-data text-[9px] text-[#8d90a0] mb-1">
                        {slot.count > 0 ? slot.count : ''}
                      </span>
                      <div
                        className={`w-full rounded-t transition-all duration-700 ${
                          slot.isPeak
                            ? 'bg-[#b4c5ff] shadow-[0_0_10px_rgba(180,197,255,0.5)]'
                            : 'bg-[#32343d]'
                        }`}
                        style={{ height: `${Math.max(slot.level, slot.count > 0 ? 12 : 4)}%` }}
                      />
                      <span className={`font-mono-data text-[10px] mt-1 ${slot.isPeak ? 'text-[#b4c5ff] font-bold' : 'text-[#8d90a0]'}`}>
                        {slot.hour}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>

          {/* Active Incidents from MongoDB */}
          <div className="md:col-span-12 mt-2">
            <div className="flex justify-between items-center mb-4">
              <h3 className="font-headline text-lg font-bold text-[#e1e2ed] flex items-center gap-2">
                <span className="material-symbols-outlined text-[#b4c5ff]">assignment_late</span>
                Active Incident Reports
              </h3>
              <span className="font-mono-data text-xs text-[#b4c5ff] bg-[#b4c5ff]/10 px-2.5 py-1 rounded">
                MONGODB LIVE DATA
              </span>
            </div>
            {incidentStats.priorityActive.length === 0 ? (
              <div className="bg-[#191b23] rounded-xl border border-white/10 p-5 text-xs text-[#8d90a0] font-body">
                All recorded incidents are currently marked as Resolved.
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                {incidentStats.priorityActive.map((inc) => (
                  <div
                    key={inc.id}
                    className="bg-[#191b23] rounded-r-xl border-l-[3px] border-l-[#b4c5ff] p-5 relative shadow-sm hover:border-l-blue-400 transition-all"
                  >
                    <div className="flex items-center justify-between gap-2 mb-2">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="font-mono-data text-[10px] px-2 py-0.5 rounded bg-white/5 text-[#e1e2ed] border border-white/10">
                          {inc.severity}
                        </span>
                        <span
                          className={`font-mono-data text-[10px] px-2 py-0.5 rounded border ${
                            inc.verified
                              ? 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30'
                              : 'bg-amber-500/15 text-amber-300 border-amber-500/30'
                          }`}
                        >
                          {inc.verified ? 'Verified' : 'Unverified'}
                        </span>
                      </div>
                      <span className="font-mono-data text-[10px] text-[#b4c5ff]/90 tracking-widest uppercase">
                        {inc.status}
                      </span>
                    </div>
                    <h4 className="font-headline font-semibold text-[#e1e2ed] text-base mb-1">{inc.title}</h4>
                    <p className="font-body text-xs text-[#c3c6d7] leading-relaxed">{inc.description}</p>
                    <span className="inline-block mt-2 font-mono-data text-[10px] text-[#8d90a0]">
                      {inc.location}{inc.sector ? ` · ${inc.sector}` : ''}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
