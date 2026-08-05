import React from 'react';
import { User, ViewMode } from '../types';
import { ASSET_IMAGES } from '../data/mockData';

interface HomeViewProps {
  onSelectView: (view: ViewMode) => void;
  onOpenReportModal: () => void;
  user: User | null;
}

export const HomeView: React.FC<HomeViewProps> = ({ onSelectView, onOpenReportModal, user }) => {
  return (
    <div className="flex-grow flex flex-col pt-16 md:pt-16 pb-20 md:pb-8">
      {/* Hero Section */}
      <section className="relative w-full min-h-[80vh] flex items-center justify-center overflow-hidden">
        {/* Abstract Cyber Grid Background Image */}
        <div className="absolute inset-0 z-0 opacity-40 mix-blend-screen pointer-events-none flex items-center justify-center">
          <div 
            className="bg-cover bg-center w-full h-full opacity-30" 
            style={{ backgroundImage: `url('${ASSET_IMAGES.heroBg}')` }}
          ></div>
        </div>

        <div className="relative z-10 max-w-7xl mx-auto px-4 md:px-8 w-full flex flex-col md:flex-row items-center gap-12 py-8">
          {/* Hero Left Column */}
          <div className="flex-1 flex flex-col items-start gap-6">
            <img 
              src={ASSET_IMAGES.logo} 
              alt="CrimeVision Logo" 
              className="h-16 md:h-24 w-auto mb-2 object-contain filter drop-shadow-[0_0_15px_rgba(180,197,255,0.3)]"
            />
            
            <h1 className="font-headline text-3xl md:text-5xl font-extrabold text-[#dbe1ff] leading-tight tracking-tight">
              Smart Crime Prediction & Analysis System
            </h1>

            <p className="font-body text-base text-[#c3c6d7] max-w-2xl leading-relaxed">
              Empowering law enforcement and communities with real-time, AI-driven intelligence. Synthesizing complex data streams to anticipate threats and ensure public safety with unprecedented accuracy.
            </p>

            <div className="flex flex-wrap gap-4 mt-2">
              <button 
                onClick={() => onSelectView('dashboard')}
                className="bg-[#2563eb] text-[#eeefff] font-headline font-semibold text-lg px-8 py-3.5 rounded-xl hover:bg-[#1d4ed8] hover:text-white transition-all flex items-center gap-2 shadow-[0_0_25px_rgba(37,99,235,0.4)] active:scale-95"
              >
                Get Started
                <span className="material-symbols-outlined" style={{ fontVariationSettings: "'FILL' 1" }}>
                  arrow_forward
                </span>
              </button>

              <button 
                onClick={() => onSelectView('map')}
                className="bg-[#282a32] border border-[#434655] text-[#e1e2ed] font-headline font-semibold text-lg px-8 py-3.5 rounded-xl hover:bg-[#32343d] transition-all flex items-center gap-2 active:scale-95"
              >
                <span className="material-symbols-outlined">map</span>
                View Map
              </button>

              {user?.role === 'citizen' && (
                <button
                  onClick={onOpenReportModal}
                  className="bg-[#93000a]/30 border border-[#ffb4ab]/40 text-[#ffb4ab] font-headline font-semibold text-sm px-5 py-3.5 rounded-xl hover:bg-[#93000a]/60 transition-all flex items-center gap-2"
                >
                  <span className="material-symbols-outlined text-lg">report</span>
                  File Incident Report
                </button>
              )}
            </div>
          </div>

          {/* Hero Right Column - Active Area Scan Card */}
          <div className="flex-1 w-full max-w-md">
            <div className="glass-card rounded-2xl p-5 ai-border shadow-2xl relative">
              <div className="flex justify-between items-center mb-4 border-b border-white/10 pb-3">
                <span className="font-headline text-lg font-bold text-[#e1e2ed] flex items-center gap-2">
                  <span className="material-symbols-outlined text-[#b4c5ff] text-xl">radar</span>
                  Active Area Scan
                </span>
                <span className="font-mono-data text-xs text-[#b4c5ff] bg-[#b4c5ff]/10 border border-[#b4c5ff]/20 px-2.5 py-1 rounded-md">
                  AI-ANALYSIS
                </span>
              </div>

              <div 
                className="bg-cover bg-center w-full h-52 rounded-xl bg-[#0c0e16] mb-4 relative overflow-hidden border border-white/10"
                style={{ backgroundImage: `url('${ASSET_IMAGES.activeAreaScan}')` }}
              >
                {/* Tactical Radar Scan Animation Line */}
                <div className="absolute top-0 left-0 w-full h-1 bg-[#b4c5ff]/80 shadow-[0_0_15px_#b4c5ff] animate-pulse"></div>
                <div className="absolute top-3 right-3 bg-black/60 backdrop-blur-md px-2 py-1 rounded text-[10px] font-mono-data text-[#b4c5ff] border border-white/10 flex items-center gap-1">
                  <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-ping"></span>
                  LIVE SCANNING
                </div>
              </div>

              <div className="flex justify-between font-mono-data text-xs text-[#c3c6d7]">
                <span className="flex items-center gap-1">
                  <span className="w-2 h-2 rounded-full bg-emerald-400"></span>
                  Status: Operational
                </span>
                <span className="text-[#ffb4ab] pulse-danger flex items-center gap-1 font-semibold">
                  <span className="w-2 h-2 rounded-full bg-[#ffb4ab]"></span>
                  2 Alerts
                </span>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Metrics & Statistics Bar */}
      <section className="bg-[#1d1f27] py-12 border-y border-white/10">
        <div className="max-w-7xl mx-auto px-4 md:px-8">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-8 text-center">
            <div className="p-4 rounded-xl bg-[#11131b]/40 border border-white/5">
              <div className="font-headline text-4xl md:text-5xl font-bold text-[#b4c5ff] mb-1">
                2.4M+
              </div>
              <div className="font-mono-data text-xs text-[#c3c6d7] uppercase tracking-wider">
                Reports Analyzed
              </div>
            </div>

            <div className="p-4 rounded-xl bg-[#11131b]/40 border border-white/5">
              <div className="font-headline text-4xl md:text-5xl font-bold text-[#b4c5ff] mb-1">
                15k+
              </div>
              <div className="font-mono-data text-xs text-[#c3c6d7] uppercase tracking-wider">
                Incidents Prevented
              </div>
            </div>

            <div className="p-4 rounded-xl bg-[#11131b]/40 border border-white/5">
              <div className="font-headline text-4xl md:text-5xl font-bold text-[#b4c5ff] mb-1">
                850
              </div>
              <div className="font-mono-data text-xs text-[#c3c6d7] uppercase tracking-wider">
                Active Patrol Units
              </div>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
};
