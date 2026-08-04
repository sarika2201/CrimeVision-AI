import React, { useState } from 'react';
import { IncidentAlert } from '../types';

interface AlertsViewProps {
  alerts: IncidentAlert[];
  onOpenReportModal: () => void;
}

export const AlertsView: React.FC<AlertsViewProps> = ({ alerts, onOpenReportModal }) => {
  const [filterSeverity, setFilterSeverity] = useState<string>('All');
  const [searchQuery, setSearchQuery] = useState<string>('');

  const filteredAlerts = alerts.filter((alt) => {
    const matchesSeverity = filterSeverity === 'All' || alt.severity === filterSeverity;
    const matchesSearch =
      alt.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
      alt.description.toLowerCase().includes(searchQuery.toLowerCase()) ||
      alt.location.toLowerCase().includes(searchQuery.toLowerCase());
    return matchesSeverity && matchesSearch;
  });

  return (
    <div className="max-w-7xl mx-auto px-4 md:px-8 py-6 pt-20 pb-24 md:pb-12 space-y-6">
      <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4 glass-card p-6 rounded-2xl">
        <div>
          <h1 className="font-headline text-2xl font-bold text-white flex items-center gap-2">
            <span className="material-symbols-outlined text-[#ffb4ab]">notifications_active</span>
            Real-Time Incident Feeds & Alerts
          </h1>
          <p className="font-body text-xs text-[#c3c6d7] mt-1">
            Synthesized live intelligence feed from emergency dispatch, community reports, and AI sensors.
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
            No incidents match the selected filter criteria.
          </div>
        ) : (
          filteredAlerts.map((alt) => {
            const isCritical = alt.severity === 'Critical';
            const isHigh = alt.severity === 'High';

            return (
              <div
                key={alt.id}
                className={`glass-card p-5 rounded-2xl border transition-all ${
                  isCritical
                    ? 'border-[#ffb4ab]/40 bg-[#93000a]/10'
                    : isHigh
                    ? 'border-amber-500/30'
                    : 'border-white/10'
                }`}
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

                  <span className="bg-[#191b23] px-2.5 py-1 rounded text-[10px] font-mono-data text-[#e1e2ed] border border-white/10">
                    Status: {alt.status}
                  </span>
                </div>
              </div>
            );
          })
        )}
      </div>
    </div>
  );
};
