/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState } from 'react';
import { ViewMode, IncidentAlert } from './types';
import { INITIAL_ALERTS } from './data/mockData';
import { Header } from './components/Header';
import { BottomNavBar } from './components/BottomNavBar';
import { EmergencyModal } from './components/EmergencyModal';
import { ReportModal } from './components/ReportModal';
import { AIChatDrawer } from './components/AIChatDrawer';

import { HomeView } from './views/HomeView';
import { DashboardView } from './views/DashboardView';
import { MapView } from './views/MapView';
import { ReportsView } from './views/ReportsView';
import { AlertsView } from './views/AlertsView';
import { ProfileView } from './views/ProfileView';

export default function App() {
  const [currentView, setCurrentView] = useState<ViewMode>('home');
  const [alerts, setAlerts] = useState<IncidentAlert[]>(INITIAL_ALERTS);
  const [isSOSOpen, setIsSOSOpen] = useState<boolean>(false);
  const [isReportOpen, setIsReportOpen] = useState<boolean>(false);
  const [isAIChatOpen, setIsAIChatOpen] = useState<boolean>(false);

  const handleAddReport = (newAlert: IncidentAlert) => {
    setAlerts((prev) => [newAlert, ...prev]);
  };

  return (
    <div className="min-h-screen bg-[#11131b] text-[#e1e2ed] flex flex-col font-sans selection:bg-blue-600 selection:text-white relative overflow-x-hidden">
      {/* Top Header */}
      <Header
        currentView={currentView}
        onSelectView={setCurrentView}
        onOpenSOS={() => setIsSOSOpen(true)}
      />

      {/* Main View Container */}
      <main className="flex-grow flex flex-col">
        {currentView === 'home' && (
          <HomeView
            onSelectView={setCurrentView}
            onOpenReportModal={() => setCurrentView('reports')}
          />
        )}

        {currentView === 'dashboard' && (
          <DashboardView
            onSelectView={setCurrentView}
            onOpenReportModal={() => setCurrentView('reports')}
            alerts={alerts}
          />
        )}

        {currentView === 'map' && (
          <MapView onOpenReportModal={() => setCurrentView('reports')} />
        )}

        {currentView === 'reports' && (
          <ReportsView onAddReport={handleAddReport} />
        )}

        {currentView === 'alerts' && (
          <AlertsView
            alerts={alerts}
            onOpenReportModal={() => setCurrentView('reports')}
          />
        )}

        {currentView === 'profile' && <ProfileView />}
      </main>

      {/* Floating AI Safety Advisor Toggle Button */}
      <button
        onClick={() => setIsAIChatOpen(!isAIChatOpen)}
        className="fixed bottom-20 md:bottom-8 right-4 md:right-8 z-40 bg-[#2563eb] text-white p-3.5 rounded-full shadow-[0_0_20px_rgba(37,99,235,0.6)] hover:bg-blue-600 transition-all active:scale-95 flex items-center gap-2 font-headline font-semibold text-xs border border-blue-400/40"
        title="Open AI Tactical Safety Advisor"
      >
        <span className="material-symbols-outlined text-xl">psychology</span>
        <span className="hidden sm:inline">AI Tactical Advisor</span>
      </button>

      {/* Mobile Bottom Navigation */}
      <BottomNavBar
        currentView={currentView}
        onSelectView={setCurrentView}
        alertCount={alerts.length}
      />

      {/* Modals & Drawers */}
      <EmergencyModal isOpen={isSOSOpen} onClose={() => setIsSOSOpen(false)} />
      
      <ReportModal
        isOpen={isReportOpen}
        onClose={() => setIsReportOpen(false)}
        onAddReport={handleAddReport}
      />

      <AIChatDrawer isOpen={isAIChatOpen} onClose={() => setIsAIChatOpen(false)} />
    </div>
  );
}
