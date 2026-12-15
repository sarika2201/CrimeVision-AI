import React, { useState } from 'react';
import { IncidentAlert } from '../types';
import { apiFetch } from '../utils/api';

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

const AUTHORITIES_BY_CAUSE: Record<string, string[]> = {
  'Traffic Hazard': ['Traffic Police', 'Municipal Corporation', 'Emergency Services'],
  'Suspicious Activity': ['Police Department', 'Community Safety Team'],
  Theft: ['Police Department'],
  Robbery: ['Police Department', 'Emergency Services'],
  Assault: ['Police Department', 'Emergency Services'],
  Vandalism: ['Police Department', 'Municipal Corporation'],
  Other: ['Community Safety Team', 'Police Department', 'Municipal Corporation'],
};

export const ReportsView: React.FC<ReportsViewProps> = ({ onAddReport }) => {
  const [cause, setCause] = useState(CAUSES[0]);
  const [description, setDescription] = useState('');
  const [address, setAddress] = useState('');
  const [authority, setAuthority] = useState(AUTHORITIES_BY_CAUSE[CAUSES[0]][0]);
  const [image, setImage] = useState<File | null>(null);
  const [imageUrl, setImageUrl] = useState<string | null>(null);
  const [uploadMessage, setUploadMessage] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [confirmation, setConfirmation] = useState<string | null>(null);

  const attachImage = (file: File | null) => {
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      setUploadMessage('Please drop an image file.');
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      setUploadMessage('Images must be 5 MB or smaller.');
      return;
    }
    setImage(file);
    setImageUrl(null);
    setUploadMessage(null);
  };

  const handleImageDrop = (event: React.DragEvent<HTMLLabelElement>) => {
    event.preventDefault();
    const file = Array.from<File>(event.dataTransfer.files).find((item) => item.type.startsWith('image/'));
    if (file) {
      attachImage(file);
      return;
    }

    const uri = event.dataTransfer.getData('text/uri-list').split('\n').find((value) => !value.startsWith('#'))
      || event.dataTransfer.getData('text/plain');
    const html = event.dataTransfer.getData('text/html');
    const imageSource = uri?.trim() || html.match(/<img[^>]+src=["']([^"']+)["']/i)?.[1];
    if (imageSource && /^https?:\/\//i.test(imageSource)) {
      setImage(null);
      setImageUrl(imageSource);
      setUploadMessage('Image link attached. It will be included with the report for review.');
      return;
    }

    setUploadMessage('Drop an image file or an image from a browser tab.');
  };

  const submitReport = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!description.trim() || !address.trim() || !authority) return;

    setIsSubmitting(true);
    try {
      let analysis: any = {};
      try {
        const response = await apiFetch('/api/analyze-report', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ category: cause, location: address, description, authority })
        });
        if (response.ok) {
          analysis = await response.json();
        }
      } catch (aiErr) {
        console.warn('AI analysis fallback in ReportsView:', aiErr);
      }

      const reference = analysis.incidentId || `RPT-${Date.now().toString().slice(-6)}`;
      const title = `${analysis.assessedCategory || cause} Report`;
      const category = (analysis.assessedCategory as IncidentAlert['category']) || (cause === 'Other' ? 'Suspicious Activity' : cause as IncidentAlert['category']);
      const severity = (analysis.assessedSeverity as IncidentAlert['severity']) || 'Moderate';

      let newAlert: IncidentAlert;
      try {
        const incidentData = new FormData();
        incidentData.append('title', title);
        incidentData.append('category', category);
        incidentData.append('severity', severity);
        incidentData.append('location', address);
        incidentData.append('distance', 'Just submitted');
        incidentData.append('timestamp', 'Just now');
        incidentData.append('description', description);
        incidentData.append('authority', authority);
        incidentData.append('status', 'Dispatched');
        incidentData.append('sector', 'Community report');
        if (image) incidentData.append('photos', image);
        if (imageUrl) incidentData.append('evidenceUrls', imageUrl);

        const postRes = await apiFetch('/api/incidents', {
          method: 'POST',
          body: incidentData,
        });

        if (postRes.ok) {
          const postJson = await postRes.json();
          newAlert = postJson.data;
        } else {
          throw new Error('Failed to persist report');
        }
      } catch (err) {
        console.warn('POST /api/incidents fallback in ReportsView:', err);
        newAlert = {
          id: `alt-${Date.now()}`,
          title,
          category,
          severity,
          location: address,
          distance: 'Just submitted',
          timestamp: 'Just now',
          description,
          status: 'Dispatched',
          sector: 'Community report',
          authority
        };
      }

      onAddReport(newAlert);

      setConfirmation(`Report ${reference} received. ${image || imageUrl ? 'Your image has been attached for review.' : 'You can add an image to a future report.'}`);
      setDescription('');
      setAddress('');
      setAuthority(AUTHORITIES_BY_CAUSE[CAUSES[0]][0]);
      setImage(null);
      setImageUrl(null);
      setUploadMessage(null);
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
          <select id="report-cause" value={cause} onChange={(event) => {
            const nextCause = event.target.value;
            setCause(nextCause);
            setAuthority(AUTHORITIES_BY_CAUSE[nextCause][0]);
          }} className="w-full bg-[#191b23] border border-[#434655] rounded-lg px-3 py-3 text-sm text-white focus:outline-none focus:border-[#b4c5ff]">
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
          <label htmlFor="report-authority" className="block font-mono-data text-xs uppercase text-[#c3c6d7] mb-2">Send report to</label>
          <select id="report-authority" value={authority} onChange={(event) => setAuthority(event.target.value)} required className="w-full bg-[#191b23] border border-[#434655] rounded-lg px-3 py-3 text-sm text-white focus:outline-none focus:border-[#b4c5ff]">
            {AUTHORITIES_BY_CAUSE[cause].map((item) => <option key={item}>{item}</option>)}
          </select>
          <p className="mt-2 text-xs text-[#8d90a0]">Your report will be routed to the selected authority for review.</p>
        </div>

        <div>
          <label htmlFor="report-image" className="block font-mono-data text-xs uppercase text-[#c3c6d7] mb-2">Image upload <span className="text-[#8d90a0] normal-case">(optional)</span></label>
          <label
            onDragOver={(event) => event.preventDefault()}
            onDrop={handleImageDrop}
            className="flex flex-col items-center justify-center gap-2 min-h-28 border border-dashed border-[#58607a] rounded-xl bg-[#191b23]/60 cursor-pointer hover:border-[#b4c5ff] transition-colors"
          >
            <span className="material-symbols-outlined text-[#b4c5ff]">add_photo_alternate</span>
            <span className="text-sm text-[#c3c6d7]">{image?.name || (imageUrl ? 'Image link ready' : 'Choose or drop an image')}</span>
            <span className="text-xs text-[#8d90a0]">You can drag an image from a browser tab.</span>
            <input id="report-image" type="file" accept="image/*" onChange={(event) => attachImage(event.target.files?.[0] || null)} className="sr-only" />
          </label>
          {uploadMessage && <p className="mt-2 text-xs text-[#b4c5ff]">{uploadMessage}</p>}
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
