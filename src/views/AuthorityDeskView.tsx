import React, { useState } from 'react';
import { IncidentAlert } from '../types';
import { apiFetch } from '../utils/api';

interface AuthorityDeskViewProps {
  alerts: IncidentAlert[];
  authority?: string;
  onStatusChanged: () => void;
}

const STATUSES: IncidentAlert['status'][] = ['Dispatched', 'Investigating', 'Monitoring', 'Resolved'];
const PRIORITIES: IncidentAlert['severity'][] = ['Critical', 'High', 'Moderate', 'Low'];

export const AuthorityDeskView: React.FC<AuthorityDeskViewProps> = ({ alerts, authority, onStatusChanged }) => {
  const [updatingId, setUpdatingId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const assignedReports = authority === 'All Authorities'
    ? alerts
    : alerts.filter((alert) => alert.authority === authority);

  const updateReport = async (id: string, update: Partial<Pick<IncidentAlert, 'status' | 'severity'>>) => {
    setUpdatingId(id);
    setError(null);
    try {
      const response = await apiFetch(`/api/incidents/${id}/status`, {
        method: 'PATCH',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(update),
      });
      const payload = await response.json();
      if (!response.ok || !payload.success) throw new Error(payload.message || 'Unable to update this report.');
      onStatusChanged();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Unable to update this report.');
    } finally {
      setUpdatingId(null);
    }
  };

  return <section className="max-w-6xl mx-auto px-4 md:px-8 pt-24 pb-24 md:pb-12 space-y-6">
    <div className="glass-card rounded-2xl border border-white/10 p-6">
      <p className="font-mono-data text-xs uppercase tracking-[0.2em] text-[#b4c5ff]">Authority response desk</p>
      <h1 className="mt-2 font-headline text-3xl font-bold text-white">{authority || 'Assigned'} reports</h1>
      <p className="mt-2 text-sm text-[#c3c6d7]">Review incoming citizen reports, coordinate a response, and keep the report status current.</p>
    </div>

    {error && <p role="alert" className="rounded-xl border border-red-400/40 bg-red-500/10 p-3 text-sm text-red-200">{error}</p>}

    <div className="grid gap-4">
      {assignedReports.length === 0 ? (
        <div className="glass-card rounded-2xl border border-white/10 p-8 text-center text-sm text-[#8d90a0]">No reports are currently assigned to {authority || 'your authority'}.</div>
      ) : assignedReports.map((report) => (
        <article key={report.id} className="glass-card rounded-2xl border border-white/10 p-5">
          <div className="flex flex-col gap-3 md:flex-row md:items-start md:justify-between">
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <span className="rounded border border-blue-400/40 bg-blue-500/10 px-2 py-1 font-mono-data text-[10px] uppercase text-blue-200">{report.category}</span>
                <span className="text-xs text-[#8d90a0]">{report.timestamp}</span>
              </div>
              <h2 className="mt-2 font-headline text-lg font-bold text-white">{report.title}</h2>
              <p className="mt-2 text-sm leading-relaxed text-[#c3c6d7]">{report.description}</p>
              <p className="mt-3 flex items-center gap-1.5 text-xs text-[#b4c5ff]"><span className="material-symbols-outlined text-sm">location_on</span>{report.location}</p>
            </div>
            <label className="min-w-44 font-mono-data text-[10px] uppercase text-[#c3c6d7]">
              Response status
              <select
                value={report.status}
                disabled={updatingId === report.id}
                onChange={(event) => updateReport(report.id, { status: event.target.value as IncidentAlert['status'] })}
                className="mt-2 w-full rounded-lg border border-[#434655] bg-[#191b23] px-3 py-2.5 text-sm normal-case text-white focus:outline-none focus:border-[#b4c5ff] disabled:opacity-50"
              >
                {STATUSES.map((status) => <option key={status}>{status}</option>)}
              </select>
            </label>
            <label className="min-w-44 font-mono-data text-[10px] uppercase text-[#c3c6d7]">
              Priority
              <select
                value={report.severity}
                disabled={updatingId === report.id}
                onChange={(event) => updateReport(report.id, { severity: event.target.value as IncidentAlert['severity'] })}
                className="mt-2 w-full rounded-lg border border-[#434655] bg-[#191b23] px-3 py-2.5 text-sm normal-case text-white focus:outline-none focus:border-[#b4c5ff] disabled:opacity-50"
              >
                {PRIORITIES.map((priority) => <option key={priority}>{priority}</option>)}
              </select>
            </label>
          </div>
        </article>
      ))}
    </div>
  </section>;
};
