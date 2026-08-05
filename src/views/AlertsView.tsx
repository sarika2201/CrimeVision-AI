import React, { useState, useEffect, useCallback } from 'react';
import { IncidentAlert } from '../types';
import { useIncidentSocket } from '../hooks/useIncidentSocket';
import { useAuth } from '../context/AuthContext';
import { useLiveLocation } from '../hooks/useLiveLocation';
import { formatDistanceMi, haversineDistanceMi } from '../utils/geo';

interface AlertsViewProps {
  alerts: IncidentAlert[];
  onOpenReportModal: () => void;
  onRefreshAlerts?: () => void;
}

const STATUS_COLORS: Record<string, string> = {
  Dispatched: 'bg-blue-500/20 text-blue-300 border-blue-500/40',
  Investigating: 'bg-amber-500/20 text-amber-300 border-amber-500/40',
  Monitoring: 'bg-purple-500/20 text-purple-300 border-purple-500/40',
  Resolved: 'bg-emerald-500/20 text-emerald-300 border-emerald-500/40',
};

export const AlertsView: React.FC<AlertsViewProps> = ({ alerts, onOpenReportModal, onRefreshAlerts }) => {
  const { user } = useAuth();
  const { coords: liveCoords, status: locationStatus } = useLiveLocation();
  const isAdmin = user?.role === 'admin';
  const [filterSeverity, setFilterSeverity] = useState<string>('All');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [fetchedIncidents, setFetchedIncidents] = useState<IncidentAlert[] | null>(null);
  const [updatingId, setUpdatingId] = useState<string | null>(null);

  // Socket.io real-time incident listener
  const handleLiveIncident = useCallback((newIncident: IncidentAlert) => {
    setFetchedIncidents((prev) => {
      const currentList = prev !== null ? prev : alerts;
      const exists = currentList.some((item) => item.id === newIncident.id);
      if (exists) return currentList;
      return [newIncident, ...currentList];
    });
    if (onRefreshAlerts) {
      onRefreshAlerts();
    }
  }, [alerts, onRefreshAlerts]);

  const { isConnected } = useIncidentSocket(undefined, handleLiveIncident);

  const fetchIncidents = useCallback(async () => {
    try {
      const url = `/api/incidents${filterSeverity !== 'All' ? `?severity=${encodeURIComponent(filterSeverity)}` : ''}`;
      const res = await fetch(url);
      if (res.ok) {
        const json = await res.json();
        if (json.success && Array.isArray(json.data)) {
          setFetchedIncidents(json.data);
        }
      }
    } catch (err) {
      console.warn('Failed to fetch filtered incidents from backend API:', err);
    }
  }, [filterSeverity]);

  useEffect(() => {
    fetchIncidents();
  }, [fetchIncidents]);

  const activeList = fetchedIncidents !== null ? fetchedIncidents : alerts;
  // A report without coordinates remains visible; reports with coordinates are
  // only shown when they are in the user's nearby area (five miles).
  const nearbyOrUnlocatedReports = activeList
    .filter((alert) => {
      if (locationStatus !== 'active' || alert.lat == null || alert.lng == null) return true;
      return haversineDistanceMi(liveCoords, [alert.lat, alert.lng]) <= 5;
    })
    .map((alert) => ({
      ...alert,
      distance:
        locationStatus === 'active' && alert.lat != null && alert.lng != null
          ? formatDistanceMi(haversineDistanceMi(liveCoords, [alert.lat, alert.lng]))
          : alert.distance,
    }));

  const filteredAlerts = nearbyOrUnlocatedReports.filter((alt) => {
    const matchesSeverity = filterSeverity === 'All' || alt.severity === filterSeverity;
    const matchesSearch =
      alt.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
      alt.description.toLowerCase().includes(searchQuery.toLowerCase()) ||
      alt.location.toLowerCase().includes(searchQuery.toLowerCase());
    return matchesSeverity && matchesSearch;
  });

  const handleStatusChange = async (id: string, newStatus: IncidentAlert['status']) => {
    setUpdatingId(id);
    try {
      const res = await fetch(`/api/incidents/${id}/status`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ status: newStatus })
      });
      if (res.ok) {
        await fetchIncidents();
        if (onRefreshAlerts) onRefreshAlerts();
      }
    } catch (err) {
      console.error('Failed to update status:', err);
    } finally {
      setUpdatingId(null);
    }
  };

  const handleDeleteIncident = async (id: string) => {
    if (!window.confirm('Are you sure you want to delete this incident record?')) return;
    setUpdatingId(id);
    try {
      const res = await fetch(`/api/incidents/${id}`, {
        method: 'DELETE'
      });
      if (res.ok) {
        await fetchIncidents();
        if (onRefreshAlerts) onRefreshAlerts();
      }
    } catch (err) {
      console.error('Failed to delete incident:', err);
    } finally {
      setUpdatingId(null);
    }
  };

  return (
    <div className="max-w-7xl mx-auto px-4 md:px-8 py-6 pt-20 pb-24 md:pb-12 space-y-6">
      <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4 glass-card p-6 rounded-2xl">
        <div>
          <div className="flex items-center gap-3">
            <h1 className="font-headline text-2xl font-bold text-white flex items-center gap-2">
              <span className="material-symbols-outlined text-[#ffb4ab]">notifications_active</span>
              Real-Time Incident Feeds & Alerts
            </h1>
            <span
              className={`font-mono-data text-[10px] uppercase px-2 py-0.5 rounded border flex items-center gap-1.5 ${
                isConnected
                  ? 'bg-emerald-500/20 text-emerald-400 border-emerald-500/40'
                  : 'bg-amber-500/20 text-amber-300 border-amber-500/40'
              }`}
            >
              <span className={`w-1.5 h-1.5 rounded-full ${isConnected ? 'bg-emerald-400 animate-ping' : 'bg-amber-400'}`}></span>
              {isConnected ? 'SOCKET LIVE' : 'CONNECTING SOCKET'}
            </span>
          </div>
          <p className="font-body text-xs text-[#c3c6d7] mt-1">
            Nearby community alerts and citizen-submitted incident reports. No automated alerts are generated.
          </p>
        </div>

        <button
          onClick={onOpenReportModal}
          className="bg-[#2563eb] text-white font-headline font-semibold px-5 py-2.5 rounded-xl hover:bg-blue-600 transition-colors flex items-center gap-2 text-sm shadow-md"
        >
          <span className="material-symbols-outlined text-sm">add_alert</span>
          File Incident Report
        </button>
      </div>

      {/* Filters Bar */}
      <div className="flex flex-col sm:flex-row justify-between gap-4">
        <div className="flex items-center gap-2 overflow-x-auto pb-1">
          {['All', 'Critical', 'High', 'Moderate', 'Low'].map((sev) => (
            <button
              key={sev}
              onClick={() => setFilterSeverity(sev)}
              className={`px-3.5 py-1.5 rounded-xl text-xs font-mono-data transition-colors border ${
                filterSeverity === sev
                  ? 'bg-[#32343d] text-white border-[#b4c5ff] font-bold'
                  : 'bg-[#191b23] text-[#c3c6d7] border-white/10 hover:border-white/30'
              }`}
            >
              {sev}
            </button>
          ))}
        </div>

        <div className="flex items-center bg-[#191b23] border border-white/10 rounded-xl px-3 py-1.5 min-w-[240px]">
          <span className="material-symbols-outlined text-[#8d90a0] text-sm mr-2">search</span>
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search alerts or location..."
            className="bg-transparent border-none text-xs text-white focus:outline-none w-full"
          />
        </div>
      </div>

      {/* Alerts Feed List */}
      <div className="space-y-4">
        {filteredAlerts.length === 0 ? (
          <div className="p-8 text-center glass-card rounded-2xl text-[#8d90a0] font-mono-data text-xs">
            No nearby alerts or citizen reports match the selected filter.
          </div>
        ) : (
          filteredAlerts.map((alt) => {
            const isCritical = alt.severity === 'Critical';
            const isHigh = alt.severity === 'High';
            const isUpdating = updatingId === alt.id;

            return (
              <div
                key={alt.id}
                className={`glass-card p-5 rounded-2xl border transition-all ${
                  isCritical
                    ? 'border-[#ffb4ab]/40 bg-[#93000a]/10'
                    : isHigh
                    ? 'border-amber-500/30'
                    : 'border-white/10'
                } ${isUpdating ? 'opacity-50 pointer-events-none' : ''}`}
              >
                <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-2 mb-2">
                  <div className="flex items-center gap-2">
                    <span
                      className={`px-2.5 py-0.5 rounded text-[10px] font-mono-data font-bold uppercase ${
                        isCritical
                          ? 'bg-red-500/20 text-red-300 border border-red-500/40'
                          : isHigh
                          ? 'bg-amber-500/20 text-amber-300 border border-amber-500/40'
                          : 'bg-blue-500/20 text-blue-300 border border-blue-500/40'
                      }`}
                    >
                      {alt.severity}
                    </span>
                    <h3 className="font-headline font-bold text-base text-white">
                      {alt.title}
                    </h3>
                  </div>

                  <div className="flex items-center gap-3 font-mono-data text-xs text-[#8d90a0]">
                    <span>{alt.distance}</span>
                    <span>•</span>
                    <span>{alt.timestamp}</span>
                  </div>
                </div>

                <p className="font-body text-xs text-[#c3c6d7] leading-relaxed mb-3">
                  {alt.description}
                </p>

                <div className="flex flex-wrap justify-between items-center text-xs border-t border-white/10 pt-3 gap-2">
                  <div className="flex items-center gap-2 text-[#b4c5ff] font-mono-data">
                    <span className="material-symbols-outlined text-sm">location_on</span>
                    <span>{alt.location} ({alt.sector || 'Sector Alpha'})</span>
                  </div>

                  <div className="flex items-center gap-2">
                    {isAdmin ? (
                      <>
                        <select
                          value={alt.status}
                          onChange={(e) => handleStatusChange(alt.id, e.target.value as IncidentAlert['status'])}
                          className="bg-[#191b23] px-2.5 py-1 rounded text-[10px] font-mono-data text-[#e1e2ed] border border-white/10 focus:outline-none focus:border-[#b4c5ff] cursor-pointer"
                        >
                          <option value="Dispatched">Status: Dispatched</option>
                          <option value="Investigating">Status: Investigating</option>
                          <option value="Monitoring">Status: Monitoring</option>
                          <option value="Resolved">Status: Resolved</option>
                        </select>

                        <button
                          onClick={() => handleDeleteIncident(alt.id)}
                          className="text-[#8d90a0] hover:text-red-400 p-1 transition-colors rounded"
                          title="Delete Incident"
                        >
                          <span className="material-symbols-outlined text-sm">delete</span>
                        </button>
                      </>
                    ) : (
                      <span
                        className={`px-2.5 py-1 rounded border text-[10px] font-mono-data uppercase tracking-wide ${
                          STATUS_COLORS[alt.status] ?? 'bg-white/10 text-[#c3c6d7] border-white/20'
                        }`}
                      >
                        {alt.status}
                      </span>
                    )}
                  </div>
                </div>
              </div>
            );
          })
        )}
      </div>
    </div>
  );
};
