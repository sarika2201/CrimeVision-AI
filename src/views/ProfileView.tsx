import React, { useState } from 'react';
import { User } from '../types';

interface ProfileViewProps { user: User | null; onLogout: () => Promise<void>; }

export const ProfileView: React.FC<ProfileViewProps> = ({ user, onLogout }) => {
  const [sensitivity, setSensitivity] = useState(85);
  const [notifySOS, setNotifySOS] = useState(true);
  const [notifyGeofence, setNotifyGeofence] = useState(true);
  const isAdmin = user?.role === 'admin';

  return <div className="max-w-4xl mx-auto px-4 md:px-8 py-6 pt-20 pb-24 md:pb-12 space-y-6">
    <div className="glass-card p-6 rounded-2xl border border-white/10 flex flex-col sm:flex-row items-center justify-between gap-5">
      <div className="flex items-center gap-5"><div className="w-20 h-20 rounded-2xl bg-[#2563eb]/20 border-2 border-[#b4c5ff] flex items-center justify-center text-[#b4c5ff]"><span className="material-symbols-outlined text-4xl">{isAdmin ? 'admin_panel_settings' : 'person'}</span></div><div><div className="flex items-center gap-2"><h1 className="font-headline text-2xl font-bold text-white">{user?.name}</h1><span className="font-mono-data text-[10px] uppercase border px-2 py-0.5 rounded bg-blue-500/20 text-blue-300 border-blue-500/40">{user?.role}</span></div><p className="font-body text-xs text-[#c3c6d7] mt-1">{user?.email}</p>{user?.jurisdiction && <span className="font-mono-data text-[10px] text-[#8d90a0]">Jurisdiction: {user.jurisdiction}</span>}</div></div>
      <button onClick={() => void onLogout()} className="bg-[#282a32] text-red-300 border border-red-500/30 hover:bg-red-500/10 font-headline font-semibold px-4 py-2 rounded-xl transition-colors flex items-center gap-2 text-xs"><span className="material-symbols-outlined text-sm">logout</span>Sign Out</button>
    </div>

    <div className="glass-card p-6 rounded-2xl border border-white/10 space-y-4"><h2 className="font-headline text-lg font-bold text-white border-b border-white/10 pb-3 flex items-center gap-2"><span className="material-symbols-outlined text-[#b4c5ff]">notifications</span>Notification preferences</h2><label className="flex items-center justify-between p-3 bg-[#191b23] rounded-xl border border-white/5"><span className="font-body text-[#e1e2ed]">Receive critical emergency alerts</span><input type="checkbox" checked={notifySOS} onChange={(event) => setNotifySOS(event.target.checked)} className="w-4 h-4 accent-[#2563eb]" /></label><label className="flex items-center justify-between p-3 bg-[#191b23] rounded-xl border border-white/5"><span className="font-body text-[#e1e2ed]">Geofence warnings for high-risk zones</span><input type="checkbox" checked={notifyGeofence} onChange={(event) => setNotifyGeofence(event.target.checked)} className="w-4 h-4 accent-[#2563eb]" /></label></div>

    {isAdmin && <div className="glass-card p-6 rounded-2xl border border-white/10 space-y-4"><h2 className="font-headline text-lg font-bold text-white border-b border-white/10 pb-3 flex items-center gap-2"><span className="material-symbols-outlined text-[#b4c5ff]">tune</span>Admin intelligence controls</h2><div className="flex justify-between text-xs font-mono-data text-[#c3c6d7]"><span>Threat Alert Threshold</span><span className="text-[#b4c5ff] font-bold">{sensitivity}% Sensitivity</span></div><input type="range" min="50" max="100" value={sensitivity} onChange={(event) => setSensitivity(Number(event.target.value))} className="w-full accent-[#2563eb]" /><p className="text-[10px] text-[#8d90a0] font-mono-data">Higher values trigger early predictive warnings for anomaly clusters.</p></div>}
  </div>;
};
