import React from 'react';
import { ViewMode } from '../types';

interface BottomNavBarProps {
  currentView: ViewMode;
  onSelectView: (view: ViewMode) => void;
  alertCount?: number;
}

export const BottomNavBar: React.FC<BottomNavBarProps> = ({ currentView, onSelectView, alertCount = 2 }) => {
  return (
    <nav className="md:hidden fixed bottom-0 left-0 w-full flex justify-around items-center px-2 h-16 pb-safe bg-[#11131b]/95 backdrop-blur-2xl z-50 border-t border-white/10">
      <button
        onClick={() => onSelectView('home')}
        className={`flex flex-col items-center justify-center w-16 transition-all duration-150 ${
          currentView === 'home'
            ? 'text-[#b4c5ff] border-t-2 border-[#b4c5ff] pt-1'
            : 'text-[#c3c6d7] hover:text-[#b4c5ff] pt-1.5'
        }`}
      >
        <span className="material-symbols-outlined text-xl" style={{ fontVariationSettings: currentView === 'home' ? "'FILL' 1" : "'FILL' 0" }}>
          dashboard
        </span>
        <span className="font-mono-data text-[10px] mt-0.5">Home</span>
      </button>

      <button
        onClick={() => onSelectView('dashboard')}
        className={`flex flex-col items-center justify-center w-16 transition-all duration-150 ${
          currentView === 'dashboard'
            ? 'text-[#b4c5ff] border-t-2 border-[#b4c5ff] pt-1'
            : 'text-[#c3c6d7] hover:text-[#b4c5ff] pt-1.5'
        }`}
      >
        <span className="material-symbols-outlined text-xl" style={{ fontVariationSettings: currentView === 'dashboard' ? "'FILL' 1" : "'FILL' 0" }}>
          analytics
        </span>
        <span className="font-mono-data text-[10px] mt-0.5">Metrics</span>
      </button>

      <button
        onClick={() => onSelectView('map')}
        className={`flex flex-col items-center justify-center w-16 transition-all duration-150 ${
          currentView === 'map'
            ? 'text-[#b4c5ff] border-t-2 border-[#b4c5ff] pt-1'
            : 'text-[#c3c6d7] hover:text-[#b4c5ff] pt-1.5'
        }`}
      >
        <span className="material-symbols-outlined text-xl" style={{ fontVariationSettings: currentView === 'map' ? "'FILL' 1" : "'FILL' 0" }}>
          map
        </span>
        <span className="font-mono-data text-[10px] mt-0.5">Map</span>
      </button>

      <button
        onClick={() => onSelectView('alerts')}
        className={`flex flex-col items-center justify-center w-16 relative transition-all duration-150 ${
          currentView === 'alerts'
            ? 'text-[#b4c5ff] border-t-2 border-[#b4c5ff] pt-1'
            : 'text-[#c3c6d7] hover:text-[#b4c5ff] pt-1.5'
        }`}
      >
        {alertCount > 0 && (
          <span className="absolute top-1 right-4 w-2 h-2 bg-[#ffb4ab] rounded-full pulse-danger"></span>
        )}
        <span className="material-symbols-outlined text-xl" style={{ fontVariationSettings: currentView === 'alerts' ? "'FILL' 1" : "'FILL' 0" }}>
          notifications
        </span>
        <span className="font-mono-data text-[10px] mt-0.5">Alerts</span>
      </button>

      <button
        onClick={() => onSelectView('profile')}
        className={`flex flex-col items-center justify-center w-16 transition-all duration-150 ${
          currentView === 'profile'
            ? 'text-[#b4c5ff] border-t-2 border-[#b4c5ff] pt-1'
            : 'text-[#c3c6d7] hover:text-[#b4c5ff] pt-1.5'
        }`}
      >
        <span className="material-symbols-outlined text-xl" style={{ fontVariationSettings: currentView === 'profile' ? "'FILL' 1" : "'FILL' 0" }}>
          person
        </span>
        <span className="font-mono-data text-[10px] mt-0.5">Profile</span>
      </button>
    </nav>
  );
};
