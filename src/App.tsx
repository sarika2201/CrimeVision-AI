/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect, useCallback } from 'react';
import { ViewMode, IncidentAlert } from './types';
import { Header } from './components/Header';
import { BottomNavBar } from './components/BottomNavBar';
import { EmergencyModal } from './components/EmergencyModal';
import { ReportModal } from './components/ReportModal';
import { AIChatDrawer } from './components/AIChatDrawer';
import { useAuth } from './context/AuthContext';

import { HomeView } from './views/HomeView';
import { DashboardView } from './views/DashboardView';
import { MapView } from './views/MapView';
import { ReportsView } from './views/ReportsView';
import { AlertsView } from './views/AlertsView';
import { ProfileView } from './views/ProfileView';

export default function App() {
  const { user, logout } = useAuth();
  const [currentView, setCurrentView] = useState<ViewMode>('home');
  // Alerts are populated from submitted incident reports; never seed the feed
  // with generated/demo alerts.
  const [alerts, setAlerts] = useState<IncidentAlert[]>([]);
  const [isSOSOpen, setIsSOSOpen] = useState<boolean>(false);
  const [isReportOpen, setIsReportOpen] = useState<boolean>(false);
  const [isAIChatOpen, setIsAIChatOpen] = useState<boolean>(false);
  const [newCitizenAlert, setNewCitizenAlert] = useState<IncidentAlert | null>(null);

  const fetchAlerts = useCallback(async () => {
    try {
      const res = await fetch('/api/incidents', { credentials: 'include' });
      if (res.ok) {
        const json = await res.json();
        if (json.success && Array.isArray(json.data)) {
          setAlerts(json.data);
        }
      }
    } catch (err) {
      console.warn('Could not fetch incidents from API:', err);
    }
  }, []);

  useEffect(() => {
    fetchAlerts();
  }, [fetchAlerts]);

  const handleAddReport = (newAlert: IncidentAlert) => {
    setNewCitizenAlert(newAlert);
    setAlerts((prev) => {
      const exists = prev.some((a) => a.id === newAlert.id);
      if (exists) return prev;
      return [newAlert, ...prev];
    });
    fetchAlerts();
  };

  useEffect(() => {
    if (currentView === 'admin' && user?.role !== 'admin') setCurrentView('home');
  }, [currentView, user]);

  useEffect(() => {
    if (!newCitizenAlert) return;
    const timeout = window.setTimeout(() => setNewCitizenAlert(null), 7000);
    return () => window.clearTimeout(timeout);
  }, [newCitizenAlert]);

  return (
    <div className="min-h-screen bg-[#11131b] text-[#e1e2ed] flex flex-col font-sans selection:bg-blue-600 selection:text-white relative overflow-x-hidden">
      {/* Top Header */}
      <Header
        currentView={currentView}
        onSelectView={setCurrentView}
        onOpenSOS={() => setIsSOSOpen(true)}
        user={user}
        onLogout={logout}
      />

      {/* Main View Container */}
      <main className="flex-grow flex flex-col">
        {currentView === 'home' && (
          <HomeView
            onSelectView={setCurrentView}
            onOpenReportModal={() => setCurrentView('reports')}
          />
        )}

        {(currentView === 'dashboard' || (currentView === 'admin' && user?.role === 'admin')) && (
          <DashboardView
            onSelectView={setCurrentView}
            onOpenReportModal={() => setCurrentView('reports')}
            alerts={alerts}
            user={user}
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
            onRefreshAlerts={fetchAlerts}
          />
        )}

        {currentView === 'profile' && (
          <ProfileView
            user={user}
            onLogout={logout}
          />
        )}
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
      {newCitizenAlert && (
        <button
          type="button"
          onClick={() => {
            setCurrentView('alerts');
            setNewCitizenAlert(null);
          }}
          className="fixed right-4 top-20 z-50 max-w-sm rounded-xl border border-red-400/40 bg-[#1d1f27]/95 p-4 text-left shadow-xl backdrop-blur-md"
          aria-label="Open new citizen alert"
        >
          <span className="flex items-start gap-3">
            <span className="material-symbols-outlined text-red-400">notification_important</span>
            <span>
              <span className="block font-mono-data text-[10px] uppercase tracking-wider text-red-300">New citizen alert</span>
              <span className="mt-1 block text-sm font-semibold text-white">{newCitizenAlert.title}</span>
              <span className="mt-1 block text-xs text-[#c3c6d7]">{newCitizenAlert.location} - Tap to view alerts</span>
            </span>
          </span>
        </button>
      )}
    </div>
  );
}
