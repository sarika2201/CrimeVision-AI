import React, { useState } from 'react';
import { IncidentAlert } from '../types';
import { useAuth } from '../context/AuthContext';

interface ReportModalProps {
  isOpen: boolean;
  onClose: () => void;
  onAddReport: (newAlert: IncidentAlert) => void;
}

export const ReportModal: React.FC<ReportModalProps> = ({ isOpen, onClose, onAddReport }) => {
  const { user } = useAuth();
  const [category, setCategory] = useState<string>('Suspicious Activity');
  const [location, setLocation] = useState<string>('5th & Elm St');
  const [description, setDescription] = useState<string>('');
  const [photo, setPhoto] = useState<File | null>(null);
  const [isSubmitting, setIsSubmitting] = useState<boolean>(false);
  const [aiTriageResult, setAiTriageResult] = useState<any>(null);

  if (!isOpen) return null;

  const categories = [
    'Suspicious Activity',
    'Vandalism',
    'Theft',
    'Robbery',
    'Assault',
    'Burglary',
    'Traffic Hazard'
  ];

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!description.trim()) return;

    setIsSubmitting(true);
    try {
      // 1. Analyze report via AI Triage endpoint
      let data: any = {};
      try {
        const res = await fetch('/api/analyze-report', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ category, location, description })
        });
        if (res.ok) {
          data = await res.json();
          setAiTriageResult(data);
        }
      } catch (aiErr) {
        console.warn('AI Triage fallback in ReportModal:', aiErr);
      }

      const title = `${data.assessedCategory || category} Report`;
      const assessedCategory = (data.assessedCategory as any) || category;
      const severity = (data.assessedSeverity as any) || 'High';

      // 2. Persist incident via REST API POST /api/incidents
      let newAlert: IncidentAlert;
      try {
        const incidentData = new FormData();
        incidentData.append('title', title);
        incidentData.append('category', assessedCategory);
        incidentData.append('severity', severity);
        incidentData.append('location', location || 'Current Location');
        incidentData.append('distance', '0.1 mi away');
        incidentData.append('timestamp', 'Just now');
        incidentData.append('description', description);
        incidentData.append('status', 'Dispatched');
        incidentData.append('sector', 'Active Zone');
        if (user) incidentData.append('userId', user.id);
        if (photo) incidentData.append('photos', photo);

        const postRes = await fetch('/api/incidents', {
          method: 'POST',
          body: incidentData,
        });

        if (postRes.ok) {
          const postJson = await postRes.json();
          newAlert = postJson.data;
        } else {
          throw new Error('Failed to post incident');
        }
      } catch (postErr) {
        console.warn('POST /api/incidents fallback to local object:', postErr);
        newAlert = {
          id: `alt-${Date.now()}`,
          title,
          category: assessedCategory,
          severity,
          location: location || 'Current Location',
          distance: '0.1 mi away',
          timestamp: 'Just now',
          description,
          status: 'Dispatched',
          sector: 'Active Zone'
        };
      }

      setTimeout(() => {
        onAddReport(newAlert);
        setIsSubmitting(false);
      }, 1200);
    } catch (err) {
      console.error(err);
      setIsSubmitting(false);
    }
  };

  const handleDone = () => {
    setAiTriageResult(null);
    setDescription('');
    setPhoto(null);
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 backdrop-blur-md">
      <div className="w-full max-w-lg glass-panel rounded-2xl border border-white/10 p-6 relative">
        <div className="flex justify-between items-center mb-4 border-b border-white/10 pb-3">
          <div className="flex items-center gap-2">
            <span className="material-symbols-outlined text-[#b4c5ff]">report</span>
            <h3 className="font-headline text-lg font-bold text-[#e1e2ed]">File Incident Report</h3>
          </div>
          <button onClick={onClose} className="text-[#8d90a0] hover:text-white transition-colors">
            <span className="material-symbols-outlined">close</span>
          </button>
        </div>

        {!aiTriageResult ? (
          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label className="block font-mono-data text-xs text-[#c3c6d7] mb-1.5 uppercase">
                Incident Category
              </label>
              <div className="flex flex-wrap gap-2">
                {categories.map((cat) => (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => setCategory(cat)}
                    className={`px-3 py-1.5 rounded-lg text-xs font-mono-data transition-colors border ${
                      category === cat
                        ? 'bg-[#2563eb] text-white border-blue-400'
                        : 'bg-[#191b23] text-[#c3c6d7] border-[#434655] hover:border-white/40'
                    }`}
                  >
                    {cat}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <label className="block font-mono-data text-xs text-[#c3c6d7] mb-1.5 uppercase">
                Location or Intersection
              </label>
              <div className="flex items-center bg-[#191b23] rounded border border-[#434655] px-3 py-2">
                <span className="material-symbols-outlined text-sm text-[#8d90a0] mr-2">my_location</span>
                <input
                  type="text"
                  value={location}
                  onChange={(e) => setLocation(e.target.value)}
                  className="bg-transparent border-none text-sm text-white w-full focus:outline-none focus:ring-0"
                  placeholder="e.g. 5th & Elm St"
                  required
                />
              </div>
            </div>

            <div>
              <label className="block font-mono-data text-xs text-[#c3c6d7] mb-1.5 uppercase">
                Observed Details & Threat Description
              </label>
              <textarea
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                rows={3}
                placeholder="Describe what happened, individuals involved, or immediate hazards..."
                className="w-full bg-[#191b23] rounded border border-[#434655] p-3 text-sm text-white focus:outline-none focus:border-[#b4c5ff]"
                required
              />
            </div>

            <div>
              <label className="block font-mono-data text-xs text-[#c3c6d7] mb-1.5 uppercase">
                Evidence Photo <span className="normal-case text-[#8d90a0]">(optional, max 5 MB)</span>
              </label>
              <label className="flex items-center justify-center gap-2 min-h-20 rounded border border-dashed border-[#434655] bg-[#191b23] px-3 cursor-pointer hover:border-[#b4c5ff] transition-colors">
                <span className="material-symbols-outlined text-[#b4c5ff] text-lg">add_photo_alternate</span>
                <span className="text-xs text-[#c3c6d7] truncate">{photo ? photo.name : 'Choose an image'}</span>
                <input
                  type="file"
                  accept="image/*"
                  onChange={(event) => setPhoto(event.target.files?.[0] || null)}
                  className="sr-only"
                />
              </label>
            </div>

            <div className="p-3 bg-[#191b23] rounded-lg border border-[#b4c5ff]/20 flex items-center gap-2 text-xs text-[#b4c5ff]">
              <span className="material-symbols-outlined text-base">memory</span>
              <span>AI Triage will analyze details for severity & automatically dispatch tactical units.</span>
            </div>

            <div className="flex justify-end gap-3 pt-2">
              <button
                type="button"
                onClick={onClose}
                className="px-4 py-2 rounded-lg bg-[#282a32] text-[#c3c6d7] hover:text-white transition-colors text-sm"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={isSubmitting}
                className="px-6 py-2 rounded-lg bg-[#2563eb] text-white font-semibold hover:bg-blue-600 transition-colors flex items-center gap-2 text-sm disabled:opacity-50"
              >
                {isSubmitting ? (
                  <>
                    <span className="material-symbols-outlined animate-spin text-sm">sync</span>
                    Analyzing AI Triage...
                  </>
                ) : (
                  <>
                    <span className="material-symbols-outlined text-sm">send</span>
                    Submit & Triage
                  </>
                )}
              </button>
            </div>
          </form>
        ) : (
          <div className="space-y-4 py-2">
            <div className="p-4 bg-emerald-500/10 border border-emerald-500/40 rounded-xl space-y-2">
              <div className="flex items-center gap-2 text-emerald-400 font-bold font-headline">
                <span className="material-symbols-outlined">verified</span>
                Report Received & Processed by AI Triage
              </div>
              <p className="text-xs text-[#c3c6d7]">Reference ID: <span className="font-mono-data text-white font-bold">{aiTriageResult.incidentId}</span></p>
            </div>

            <div className="grid grid-cols-2 gap-3 text-xs">
              <div className="bg-[#191b23] p-3 rounded border border-white/10">
                <span className="text-[#8d90a0] block font-mono-data mb-1">ASSESSED SEVERITY</span>
                <span className="font-bold text-[#ffb4ab] text-sm">{aiTriageResult.assessedSeverity}</span>
              </div>
              <div className="bg-[#191b23] p-3 rounded border border-white/10">
                <span className="text-[#8d90a0] block font-mono-data mb-1">RECOMMENDED ACTION</span>
                <span className="font-bold text-[#b4c5ff] text-sm">{aiTriageResult.dispatchAction}</span>
              </div>
            </div>

            <div className="p-3 bg-[#1d1f27] rounded border border-white/10 text-xs text-[#e1e2ed]">
              <span className="font-semibold text-[#b4c5ff] block mb-1">Safety Advisory:</span>
              <p>{aiTriageResult.guidance}</p>
            </div>

            <button
              onClick={handleDone}
              className="w-full py-2.5 rounded-lg bg-[#2563eb] text-white font-bold hover:bg-blue-600 transition-colors text-sm"
            >
              Done & Return to Feed
            </button>
          </div>
        )}
      </div>
    </div>
  );
};
