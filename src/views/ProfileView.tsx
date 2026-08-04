import React, { useState } from 'react';

export const ProfileView: React.FC = () => {
  const [userName, setUserName] = useState('Officer J. Vance');
  const [jurisdiction, setJurisdiction] = useState('Central Metropolitan Sector');
  const [sensitivity, setSensitivity] = useState(85);
  const [notifySOS, setNotifySOS] = useState(true);
  const [notifyGeofence, setNotifyGeofence] = useState(true);
  const [savedSuccess, setSavedSuccess] = useState(false);

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    setSavedSuccess(true);
    setTimeout(() => setSavedSuccess(false), 3000);
  };

  return (
    <div className="max-w-4xl mx-auto px-4 md:px-8 py-6 pt-20 pb-24 md:pb-12 space-y-6">
      <div className="glass-card p-6 rounded-2xl border border-white/10 flex flex-col sm:flex-row items-center gap-5">
        <div className="w-20 h-20 rounded-2xl bg-[#2563eb]/20 border-2 border-[#b4c5ff] flex items-center justify-center text-[#b4c5ff]">
          <span className="material-symbols-outlined text-4xl">badge</span>
        </div>
        <div>
          <div className="flex items-center gap-2">
            <h1 className="font-headline text-2xl font-bold text-white">{userName}</h1>
            <span className="font-mono-data text-[10px] bg-emerald-500/20 text-emerald-400 border border-emerald-500/40 px-2 py-0.5 rounded">
              VERIFIED COMMAND
            </span>
          </div>
          <p className="font-body text-xs text-[#c3c6d7] mt-1">{jurisdiction}</p>
          <span className="font-mono-data text-[10px] text-[#8d90a0]">Badge ID: CV-9042 • Sector Security Clearance Level 4</span>
        </div>
      </div>

      {savedSuccess && (
        <div className="p-4 bg-emerald-500/10 border border-emerald-500/40 rounded-xl text-emerald-400 font-mono-data text-xs flex items-center gap-2">
          <span className="material-symbols-outlined">check_circle</span>
          Security preferences updated successfully!
        </div>
      )}

      <form onSubmit={handleSave} className="space-y-6">
        <div className="glass-card p-6 rounded-2xl border border-white/10 space-y-4">
          <h2 className="font-headline text-lg font-bold text-white border-b border-white/10 pb-3 flex items-center gap-2">
            <span className="material-symbols-outlined text-[#b4c5ff]">tune</span>
            AI Intelligence & Threat Sensitivity Threshold
          </h2>

          <div>
            <div className="flex justify-between text-xs font-mono-data text-[#c3c6d7] mb-2">
              <span>Threat Alert Threshold</span>
              <span className="text-[#b4c5ff] font-bold">{sensitivity}% Sensitivity</span>
            </div>
            <input
              type="range"
              min="50"
              max="100"
              value={sensitivity}
              onChange={(e) => setSensitivity(Number(e.target.value))}
              className="w-full accent-[#2563eb]"
            />
            <span className="text-[10px] text-[#8d90a0] font-mono-data mt-1 block">
              Higher values trigger early predictive warnings for low-probability anomaly clusters.
            </span>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-2">
            <div>
              <label className="block font-mono-data text-xs text-[#c3c6d7] mb-1 uppercase">Officer Name / Title</label>
              <input
                type="text"
                value={userName}
                onChange={(e) => setUserName(e.target.value)}
                className="w-full bg-[#191b23] border border-[#434655] rounded-xl px-3 py-2 text-xs text-white focus:outline-none focus:border-[#b4c5ff]"
              />
            </div>

            <div>
              <label className="block font-mono-data text-xs text-[#c3c6d7] mb-1 uppercase">Jurisdiction Zone</label>
              <input
                type="text"
                value={jurisdiction}
                onChange={(e) => setJurisdiction(e.target.value)}
                className="w-full bg-[#191b23] border border-[#434655] rounded-xl px-3 py-2 text-xs text-white focus:outline-none focus:border-[#b4c5ff]"
              />
            </div>
          </div>
        </div>

        <div className="glass-card p-6 rounded-2xl border border-white/10 space-y-4">
          <h2 className="font-headline text-lg font-bold text-white border-b border-white/10 pb-3 flex items-center gap-2">
            <span className="material-symbols-outlined text-[#b4c5ff]">notifications</span>
            Emergency Dispatches & Geofence Push Alerts
          </h2>

          <div className="space-y-3 text-xs">
            <label className="flex items-center justify-between p-3 bg-[#191b23] rounded-xl border border-white/5 cursor-pointer">
              <span className="font-body text-[#e1e2ed]">Receive Critical Emergency SOS Broadcasts</span>
              <input
                type="checkbox"
                checked={notifySOS}
                onChange={(e) => setNotifySOS(e.target.checked)}
                className="w-4 h-4 accent-[#2563eb]"
              />
            </label>

            <label className="flex items-center justify-between p-3 bg-[#191b23] rounded-xl border border-white/5 cursor-pointer">
              <span className="font-body text-[#e1e2ed]">Automated Geofence Warning on High Risk Zones</span>
              <input
                type="checkbox"
                checked={notifyGeofence}
                onChange={(e) => setNotifyGeofence(e.target.checked)}
                className="w-4 h-4 accent-[#2563eb]"
              />
            </label>
          </div>
        </div>

        <div className="flex justify-end">
          <button
            type="submit"
            className="bg-[#2563eb] text-white font-headline font-bold px-6 py-2.5 rounded-xl hover:bg-blue-600 transition-colors shadow-lg text-sm"
          >
            Save Security Preferences
          </button>
        </div>
      </form>
    </div>
  );
};
