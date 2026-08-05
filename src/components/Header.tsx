import React from 'react';
import { ViewMode } from '../types';
import { User } from '../types';

interface HeaderProps {
  currentView: ViewMode;
  onSelectView: (view: ViewMode) => void;
  onOpenSOS: () => void;
  user: User | null;
  onLogout: () => Promise<void>;
}

export const Header: React.FC<HeaderProps> = ({ currentView, onSelectView, onOpenSOS, user, onLogout }) => {
  return (
    <header className="fixed top-0 left-0 w-full flex justify-between items-center px-4 md:px-8 h-16 bg-[#11131b]/80 backdrop-blur-xl border-b border-white/10 z-50">
      <div 
        className="flex items-center gap-2.5 cursor-pointer select-none"
        onClick={() => onSelectView('home')}
      >
        <span className="material-symbols-outlined text-[#b4c5ff] text-2xl font-bold" style={{ fontVariationSettings: "'FILL' 1" }}>
          security
        </span>
        <span className="font-headline text-lg md:text-xl font-bold text-[#b4c5ff] tracking-tight">
          CrimeVision AI
        </span>
      </div>

      {/* Desktop Nav links */}
      <nav className="hidden md:flex items-center gap-6 lg:gap-8">
        <button
          onClick={() => onSelectView('home')}
          className={`font-mono-data text-xs uppercase tracking-wider transition-colors relative py-1 ${
            currentView === 'home' ? 'text-[#b4c5ff] font-semibold' : 'text-[#c3c6d7] hover:text-[#b4c5ff]'
          }`}
        >
          Home
          {currentView === 'home' && (
            <span className="absolute bottom-0 left-0 w-full h-0.5 bg-[#b4c5ff] rounded-full"></span>
          )}
        </button>




        {user?.role === 'authority' && (
          <button
            onClick={() => onSelectView('authority')}
            className={`font-mono-data text-xs uppercase tracking-wider transition-colors relative py-1 ${
              currentView === 'authority' ? 'text-[#b4c5ff] font-semibold' : 'text-[#c3c6d7] hover:text-[#b4c5ff]'
            }`}
          >
            Response Desk
          </button>
        )}

        <button
          onClick={() => onSelectView('dashboard')}
          className={`font-mono-data text-xs uppercase tracking-wider transition-colors relative py-1 ${
            currentView === 'dashboard' ? 'text-[#b4c5ff] font-semibold' : 'text-[#c3c6d7] hover:text-[#b4c5ff]'
          }`}
        >
          Dashboard
          {currentView === 'dashboard' && (
            <span className="absolute bottom-0 left-0 w-full h-0.5 bg-[#b4c5ff] rounded-full"></span>
          )}
        </button>

        <button
          onClick={() => onSelectView('map')}
          className={`font-mono-data text-xs uppercase tracking-wider transition-colors relative py-1 ${
            currentView === 'map' ? 'text-[#b4c5ff] font-semibold' : 'text-[#c3c6d7] hover:text-[#b4c5ff]'
          }`}
        >
          Map & Route
          {currentView === 'map' && (
            <span className="absolute bottom-0 left-0 w-full h-0.5 bg-[#b4c5ff] rounded-full"></span>
          )}
        </button>

        {user?.role === 'citizen' && (
          <button
            onClick={() => onSelectView('reports')}
            className={`font-mono-data text-xs uppercase tracking-wider transition-colors relative py-1 ${
              currentView === 'reports' ? 'text-[#b4c5ff] font-semibold' : 'text-[#c3c6d7] hover:text-[#b4c5ff]'
            }`}
          >
            Reports
            {currentView === 'reports' && (
              <span className="absolute bottom-0 left-0 w-full h-0.5 bg-[#b4c5ff] rounded-full"></span>
            )}
          </button>
        )}

        <button
          onClick={() => onSelectView('alerts')}
          className={`font-mono-data text-xs uppercase tracking-wider transition-colors relative py-1 flex items-center gap-1.5 ${
            currentView === 'alerts' ? 'text-[#b4c5ff] font-semibold' : 'text-[#c3c6d7] hover:text-[#b4c5ff]'
          }`}
        >
          Alerts
          <span className="w-1.5 h-1.5 rounded-full bg-[#ffb4ab] animate-pulse"></span>
          {currentView === 'alerts' && (
            <span className="absolute bottom-0 left-0 w-full h-0.5 bg-[#b4c5ff] rounded-full"></span>
          )}
        </button>

        <button
          onClick={() => onSelectView('profile')}
          className={`font-mono-data text-xs uppercase tracking-wider transition-colors relative py-1 ${
            currentView === 'profile' ? 'text-[#b4c5ff] font-semibold' : 'text-[#c3c6d7] hover:text-[#b4c5ff]'
          }`}
        >
          Profile
          {currentView === 'profile' && (
            <span className="absolute bottom-0 left-0 w-full h-0.5 bg-[#b4c5ff] rounded-full"></span>
          )}
        </button>
      </nav>

      {/* Right Controls: User Account Badge & EMERGENCY SOS Button */}
      <div className="flex items-center gap-3">
        {user && (
          <button
            onClick={() => onSelectView('profile')}
            className="hidden sm:flex items-center gap-1.5 bg-[#191b23] border border-white/10 hover:border-[#b4c5ff]/40 px-2.5 py-1.5 rounded-xl text-xs transition-colors"
          >
            <span className="material-symbols-outlined text-sm text-[#b4c5ff]">account_circle</span>
            <span className="font-mono-data text-white font-semibold">{user.name.split(' ')[0]}</span>
            <span className="font-mono-data text-[9px] uppercase bg-[#2563eb]/20 text-[#b4c5ff] px-1.5 py-0.5 rounded">{user.role}</span>
          </button>
        )}
        <button onClick={() => void onLogout()} className="hidden sm:flex text-xs text-[#c3c6d7] hover:text-white font-mono-data">Log out</button>

        <button
          onClick={onOpenSOS}
          className="bg-[#93000a]/80 border border-[#ffb4ab]/60 text-[#ffdad6] font-mono-data text-xs tracking-wider px-3.5 py-1.5 md:px-4 md:py-2 rounded font-bold hover:bg-[#93000a] hover:text-white transition-all active:scale-95 duration-150 flex items-center gap-2 pulse-danger shadow-[0_0_15px_rgba(147,0,10,0.5)]"
        >
          <span className="material-symbols-outlined text-sm md:text-base">warning</span>
          EMERGENCY SOS
        </button>
      </div>
    </header>
  );
};
