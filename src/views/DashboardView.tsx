import React, { useState, useCallback } from 'react';
import { ViewMode, IncidentAlert, ThreatPrediction, SafetyIndex } from '../types';
import { ASSET_IMAGES, INITIAL_SAFETY_INDEX, INITIAL_THREAT_PREDICTION, INITIAL_ALERTS } from '../data/mockData';
import { useIncidentSocket } from '../hooks/useIncidentSocket';
import { User } from '../types';

interface DashboardViewProps {
  onSelectView: (view: ViewMode) => void;
  onOpenReportModal: () => void;
  alerts: IncidentAlert[];
  user: User | null;
}

export const DashboardView: React.FC<DashboardViewProps> = ({ onSelectView, onOpenReportModal, alerts, user }) => {
  const [safetyIndex] = useState<SafetyIndex>(INITIAL_SAFETY_INDEX);
  const [prediction, setPrediction] = useState<ThreatPrediction>(INITIAL_THREAT_PREDICTION);
  const [isRefreshing, setIsRefreshing] = useState<boolean>(false);
  const [selectedDistrict, setSelectedDistrict] = useState<string>('Downtown District');
  const [liveIncidents, setLiveIncidents] = useState<IncidentAlert[]>([]);
  const [updatingIncidentId, setUpdatingIncidentId] = useState<string | null>(null);
  const [statusOverrides, setStatusOverrides] = useState<Record<string, IncidentAlert['status']>>({});

  const handleLiveIncident = useCallback((newIncident: IncidentAlert) => {
    setLiveIncidents((prev) => [newIncident, ...prev]);
  }, []);

  const { isConnected } = useIncidentSocket(selectedDistrict, handleLiveIncident);

  const handleRefreshPrediction = async () => {
    setIsRefreshing(true);
    try {
      const res = await fetch('/api/predict', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ district: selectedDistrict, timeframe: 'Next 24 Hours' })
      });
      const data = await res.json();
      if (data && data.overallThreatScore) {
        setPrediction(data);
      }
    } catch (err) {
      console.error('Failed to refresh prediction:', err);
    } finally {
      setIsRefreshing(false);
    }
  };

  const combinedAlerts = [...liveIncidents, ...alerts].map((incident) => ({
    ...incident,
    status: statusOverrides[incident.id] || incident.status,
  }));
  const topAlert = combinedAlerts.length > 0 ? combinedAlerts[0] : INITIAL_ALERTS[0];
  const isOfficer = user?.role === 'admin';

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
      setLiveIncidents((items) => items.map((item) => item.id === id ? updated : item));
    } catch (error) {
      console.error('Failed to update incident status:', error);
    } finally {
      setUpdatingIncidentId(null);
    }
  };

  return (
    <div className="max-w-7xl mx-auto px-4 md:px-8 py-6 space-y-6 pt-20 pb-24 md:pb-12">
      {/* Welcome Header & Safety Score */}
      <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4 glass-card p-6 rounded-2xl">
        <div>
          <div className="flex items-center gap-3">
            <h1 className="font-headline text-xl md:text-2xl font-bold text-[#e1e2ed]">
              Welcome Back, Citizen
            </h1>
            <span
              className={`font-mono-data text-[10px] px-2 py-0.5 rounded border flex items-center gap-1.5 ${
                isConnected
                  ? 'bg-emerald-500/20 text-emerald-400 border-emerald-500/40'
                  : 'bg-blue-500/20 text-blue-300 border-blue-500/40'
              }`}
            >
              <span className={`w-1.5 h-1.5 rounded-full ${isConnected ? 'bg-emerald-400 animate-ping' : 'bg-blue-400'}`}></span>
              {isConnected ? 'SOCKET SYNCED' : 'OFFICER SYNCED'}
            </span>
          </div>
          <p className="font-body text-xs text-[#c3c6d7] mt-1">
            Last updated: {safetyIndex.lastUpdated} • District: {safetyIndex.sector}
          </p>
        </div>

        <div className="flex items-center gap-4 bg-[#282a32] px-5 py-2.5 rounded-xl border border-emerald-500/20">
          <div className="text-right">
            <p className="font-mono-data text-[10px] text-[#c3c6d7] uppercase tracking-wider">
              CURRENT SAFETY INDEX
            </p>
            <p className="font-headline text-2xl font-bold text-emerald-400">
              {safetyIndex.score}/100
            </p>
          </div>
          <div className="w-12 h-12 rounded-full border-4 border-emerald-400 flex items-center justify-center relative shadow-[0_0_15px_rgba(52,211,153,0.3)]">
            <span className="font-mono-data text-xs text-emerald-400 font-bold">
              {safetyIndex.statusText}
            </span>
          </div>
        </div>
      </div>

      {/* Alert Banner */}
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
          <span className="font-mono-data text-[10px] text-[#ffb4ab] bg-[#93000a]/40 px-2 py-1 rounded">
            {topAlert.distance}
          </span>
        </div>
      )}

      {isOfficer && (
        <section className="glass-card rounded-2xl border border-[#2563eb]/30 p-5">
          <div className="flex items-center justify-between gap-3 mb-4">
            <div>
              <p className="font-mono-data text-[10px] uppercase tracking-[0.18em] text-[#b4c5ff]">Officer operations</p>
              <h2 className="font-headline text-lg font-bold text-[#e1e2ed]">Incident status command</h2>
            </div>
            <span className="font-mono-data text-[10px] rounded border border-[#2563eb]/50 bg-[#2563eb]/10 px-2 py-1 text-[#b4c5ff]">{user?.role?.toUpperCase()}</span>
          </div>
          <div className="space-y-2">
            {combinedAlerts.slice(0, 5).map((incident) => (
              <div key={incident.id} className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-xl bg-[#191b23] border border-white/10 p-3">
                <div className="min-w-0">
                  <p className="text-sm font-semibold text-[#e1e2ed] truncate">{incident.title}</p>
                  <p className="text-xs text-[#8d90a0]">{incident.location} · {incident.severity}</p>
                </div>
                <select
                  value={incident.status}
                  disabled={updatingIncidentId === incident.id}
                  onChange={(event) => updateIncidentStatus(incident.id, event.target.value as IncidentAlert['status'])}
                  className="bg-[#11131b] border border-[#434655] rounded-lg px-3 py-2 text-xs text-white focus:outline-none focus:border-[#2563eb] disabled:opacity-50"
                  aria-label={`Update status for ${incident.title}`}
                >
                  {(['Dispatched', 'Investigating', 'Resolved', 'Monitoring'] as const).map((status) => <option key={status}>{status}</option>)}
                </select>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Main Grid - Live Heatmap & Quick Actions */}
      <div className="grid grid-cols-1 md:grid-cols-12 gap-6">
        {/* Map Widget */}
        <div className="md:col-span-8 glass-card rounded-2xl overflow-hidden flex flex-col border border-white/10">
          <div className="p-4 border-b border-white/10 flex justify-between items-center bg-[#191b23]/80">
            <h2 className="font-headline text-base font-bold text-[#e1e2ed] flex items-center gap-2">
              <span className="material-symbols-outlined text-[#b4c5ff]">my_location</span>
              Live Spatial Heatmap
            </h2>
            <div className="flex items-center gap-2">
              <select 
                value={selectedDistrict}
                onChange={(e) => setSelectedDistrict(e.target.value)}
                className="bg-[#11131b] border border-[#434655] rounded text-xs text-[#c3c6d7] px-2 py-1 focus:outline-none"
              >
                <option value="Downtown District">Downtown District</option>
                <option value="North Sector Alpha">North Sector Alpha</option>
                <option value="Industrial Park">Industrial Park</option>
                <option value="Lakeside Hub">Lakeside Hub</option>
              </select>
            </div>
          </div>

          <div className="relative w-full h-[320px] md:h-[380px] bg-[#11131b]">
            <img 
              src={ASSET_IMAGES.liveHeatmap} 
              alt="Live Heatmap" 
              className="w-full h-full object-cover opacity-75"
            />
            {/* Heatmap overlay text */}
            <div className="absolute top-4 left-4 bg-black/70 backdrop-blur-md px-3 py-1.5 rounded-lg border border-white/10 font-mono-data text-xs text-[#b4c5ff] flex items-center gap-2">
              <span className="w-2 h-2 rounded-full bg-red-500 animate-ping"></span>
              PATROL DENSITY: DENSE
            </div>

            <div className="absolute bottom-4 right-4 bg-[#11131b]/90 p-3 rounded-lg border border-white/10 flex flex-col gap-1 backdrop-blur-md">
              <div className="text-[10px] font-mono-data text-[#c3c6d7] uppercase">RISK LEVEL</div>
              <div className="w-36 h-2.5 bg-heatmap rounded-full"></div>
              <div className="flex justify-between text-[10px] text-[#c3c6d7] font-mono-data mt-0.5">
                <span>LOW</span>
                <span>HIGH</span>
              </div>
            </div>
          </div>
        </div>

        {/* Side Widgets - Actions & Sector Stats */}
        <div className="md:col-span-4 flex flex-col gap-6">
          {/* Action Widget */}
          <div className="glass-card p-5 rounded-2xl">
            <h3 className="font-headline font-bold text-[#e1e2ed] text-base mb-4">
              Quick Actions
            </h3>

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

          {/* Stats Widget */}
          <div className="glass-card p-5 rounded-2xl flex-grow">
            <h3 className="font-headline font-bold text-[#e1e2ed] text-base mb-4">
              Sector Activity
            </h3>

            <div className="space-y-4">
              <div>
                <div className="flex justify-between font-body text-xs text-[#c3c6d7] mb-1.5">
                  <span>Patrol Density</span>
                  <span className="font-mono-data text-[#b4c5ff] font-bold">High</span>
                </div>
                <div className="w-full bg-[#11131b] rounded-full h-2">
                  <div className="bg-[#2563eb] h-2 rounded-full w-[75%] shadow-[0_0_10px_#2563eb]"></div>
                </div>
              </div>

              <div>
                <div className="flex justify-between font-body text-xs text-[#c3c6d7] mb-1.5">
                  <span>Incident Trend</span>
                  <span className="font-mono-data text-emerald-400 font-bold">-12%</span>
                </div>
                <div className="w-full bg-[#11131b] rounded-full h-2">
                  <div className="bg-emerald-400 h-2 rounded-full w-[40%] shadow-[0_0_10px_#34d399]"></div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* AI Intelligence & Prediction Panel */}
      <div className="grid grid-cols-1 md:grid-cols-12 gap-6 pt-2">
        {/* Threat Level Badge */}
        <div className="md:col-span-4 glass-panel rounded-2xl p-6 flex flex-col justify-between border border-white/10 relative overflow-hidden">
          <div className="absolute top-0 right-0 w-32 h-32 bg-[#b4c5ff]/10 rounded-full blur-2xl -mr-10 -mt-10"></div>
          <div>
            <div className="flex justify-between items-start mb-2">
              <h2 className="font-mono-data text-xs text-[#c3c6d7] flex items-center gap-2">
                <span className="material-symbols-outlined text-lg text-[#b4c5ff]">radar</span>
                Overall Threat Level
              </h2>
              <button 
                onClick={handleRefreshPrediction} 
                disabled={isRefreshing}
                className="text-[#b4c5ff] hover:text-white transition-colors"
                title="Refresh AI Prediction"
              >
                <span className={`material-symbols-outlined text-sm ${isRefreshing ? 'animate-spin' : ''}`}>sync</span>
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
                <span className="w-2 h-2 rounded-full bg-[#ffb4ab] animate-pulse"></span>
                {prediction.status}
              </span>
            </div>
            <p className="font-body text-xs text-[#c3c6d7] leading-relaxed">
              {prediction.summary}
            </p>
          </div>
        </div>

        {/* Crime Type & Peak Hours */}
        <div className="md:col-span-8 grid grid-cols-1 md:grid-cols-2 gap-6">
          {/* Crime Types */}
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
                      className={`h-full ${crime.colorClass} rounded-full`}
                      style={{ width: `${crime.percentage}%` }}
                    ></div>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Peak Hours */}
          <div className="glass-panel rounded-2xl p-5 border border-white/10 flex flex-col">
            <h3 className="font-mono-data text-xs text-[#c3c6d7] uppercase tracking-wider mb-4 border-b border-white/10 pb-2">
              Peak Incident Hours
            </h3>
            <div className="flex-1 relative flex items-end pt-4 pb-6 px-1 gap-1.5">
              <div className="absolute bottom-6 left-0 w-full border-t border-dashed border-[#434655]/40"></div>
              {prediction.peakHours.map((ph, idx) => (
                <div key={idx} className="flex-1 flex flex-col items-center h-full justify-end">
                  <div
                    className={`w-full rounded-t transition-all ${
                      ph.isPeak ? 'bg-[#ffb4ab] shadow-[0_0_10px_rgba(255,180,171,0.6)]' : 'bg-[#32343d]'
                    }`}
                    style={{ height: `${ph.level}%` }}
                  ></div>
                  <span className={`font-mono-data text-[10px] mt-1 ${ph.isPeak ? 'text-[#ffb4ab] font-bold' : 'text-[#8d90a0]'}`}>
                    {ph.hour}
                  </span>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Actionable Intelligence Cards */}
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
                    <h4 className="font-headline font-semibold text-[#e1e2ed] text-base mb-1">
                      {act.title}
                    </h4>
                    <p className="font-body text-xs text-[#c3c6d7] leading-relaxed">
                      {act.description}
                    </p>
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
