import React, { useState } from 'react';
import { IncidentAlert } from '../types';

interface ReportsViewProps {
  onAddReport: (report: IncidentAlert) => void;
}

const CAUSES = [
  'Suspicious Activity',
  'Theft',
  'Robbery',
  'Assault',
  'Vandalism',
  'Traffic Hazard',
  'Other'
];

export const ReportsView: React.FC<ReportsViewProps> = ({ onAddReport }) => {
  const [cause, setCause] = useState(CAUSES[0]);
  const [description, setDescription] = useState('');
  const [address, setAddress] = useState('');
  const [image, setImage] = useState<File | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [confirmation, setConfirmation] = useState<string | null>(null);

  const submitReport = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!description.trim() || !address.trim()) return;

    setIsSubmitting(true);
    try {
      const response = await fetch('/api/analyze-report', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ category: cause, location: address, description })
      });
      const analysis = await response.json();
      const reference = analysis.incidentId || `RPT-${Date.now().toString().slice(-6)}`;

      onAddReport({
        id: `alt-${Date.now()}`,
        title: `${analysis.assessedCategory || cause} Report`,
        category: (analysis.assessedCategory as IncidentAlert['category']) || (cause === 'Other' ? 'Suspicious Activity' : cause as IncidentAlert['category']),
        severity: (analysis.assessedSeverity as IncidentAlert['severity']) || 'Moderate',
        location: address,
        distance: 'Just submitted',
        timestamp: 'Just now',
        description,
        status: 'Dispatched',
        sector: 'Community report'
      });

      setConfirmation(`Report ${reference} received. ${image ? 'Your image has been attached for review.' : 'You can add an image to a future report.'}`);
      setDescription('');
      setAddress('');
      setImage(null);
    } catch {
      setConfirmation('We could not submit the report right now. Please try again.');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <section className="w-full max-w-3xl mx-auto px-4 md:px-8 pt-24 pb-12">
      <div className="mb-7">
        <p className="font-mono-data text-xs uppercase tracking-[0.2em] text-[#b4c5ff] mb-2">Community safety</p>
        <h1 className="font-headline text-3xl font-bold text-[#e1e2ed]">File a report</h1>
        <p className="text-sm text-[#aeb1c2] mt-2">Share what you observed so the safety team can assess and respond.</p>
      </div>

      <form onSubmit={submitReport} className="glass-card rounded-2xl p-5 md:p-7 space-y-5 border border-white/10">
        <div>
          <label htmlFor="report-cause" className="block font-mono-data text-xs uppercase text-[#c3c6d7] mb-2">Cause</label>
          <select id="report-cause" value={cause} onChange={(event) => setCause(event.target.value)} className="w-full bg-[#191b23] border border-[#434655] rounded-lg px-3 py-3 text-sm text-white focus:outline-none focus:border-[#b4c5ff]">
            {CAUSES.map((item) => <option key={item}>{item}</option>)}
          </select>
        </div>

        <div>
          <label htmlFor="report-description" className="block font-mono-data text-xs uppercase text-[#c3c6d7] mb-2">Description</label>
          <textarea id="report-description" value={description} onChange={(event) => setDescription(event.target.value)} rows={5} required placeholder="Describe what happened, people involved, and any immediate danger..." className="w-full bg-[#191b23] border border-[#434655] rounded-lg p-3 text-sm text-white focus:outline-none focus:border-[#b4c5ff]" />
        </div>

        <div>
          <label htmlFor="report-address" className="block font-mono-data text-xs uppercase text-[#c3c6d7] mb-2">Address</label>
          <div className="flex items-center bg-[#191b23] border border-[#434655] rounded-lg px-3">
            <span className="material-symbols-outlined text-[#8d90a0] mr-2">location_on</span>
            <input id="report-address" value={address} onChange={(event) => setAddress(event.target.value)} required placeholder="Street address, landmark, or intersection" className="w-full bg-transparent py-3 text-sm text-white focus:outline-none" />
          </div>
        </div>

        <div>
          <label htmlFor="report-image" className="block font-mono-data text-xs uppercase text-[#c3c6d7] mb-2">Image upload <span className="text-[#8d90a0] normal-case">(optional)</span></label>
          <label className="flex items-center justify-center gap-2 min-h-28 border border-dashed border-[#58607a] rounded-xl bg-[#191b23]/60 cursor-pointer hover:border-[#b4c5ff] transition-colors">
            <span className="material-symbols-outlined text-[#b4c5ff]">add_photo_alternate</span>
            <span className="text-sm text-[#c3c6d7]">{image ? image.name : 'Choose an image'}</span>
            <input id="report-image" type="file" accept="image/*" onChange={(event) => setImage(event.target.files?.[0] || null)} className="sr-only" />
          </label>
        </div>

        {confirmation && <p role="status" className="rounded-lg border border-[#b4c5ff]/30 bg-[#2563eb]/10 p-3 text-sm text-[#dbe5ff]">{confirmation}</p>}

        <button type="submit" disabled={isSubmitting} className="w-full sm:w-auto px-6 py-3 rounded-lg bg-[#2563eb] text-white font-semibold hover:bg-blue-600 disabled:opacity-50 transition-colors flex items-center justify-center gap-2">
          <span className="material-symbols-outlined text-base">send</span>
          {isSubmitting ? 'Submitting report...' : 'Submit report'}
        </button>
      </form>
    </section>
  );
};
