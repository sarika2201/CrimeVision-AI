import React, { useState } from 'react';
import { RouteOption } from '../types';
import { ASSET_IMAGES, INITIAL_ROUTES } from '../data/mockData';

interface MapViewProps {
  onOpenReportModal: () => void;
}

export const MapView: React.FC<MapViewProps> = () => {
  const [origin, setOrigin] = useState<string>('Current Location');
  const [destination, setDestination] = useState<string>('Downtown Hub');
  const [timeFilter, setTimeFilter] = useState<'Tomorrow' | 'Next Week' | 'Downtown District'>('Tomorrow');
  const [routes, setRoutes] = useState<RouteOption[]>(INITIAL_ROUTES);
  const [selectedRouteId, setSelectedRouteId] = useState<string>('route-a');
  const [isCalculating, setIsCalculating] = useState<boolean>(false);
  const [analysisText, setAnalysisText] = useState<string>(
    'Analyzing 1,204 data points including real-time incident reports, lighting conditions, and historical trends to determine the safest path.'
  );

  const handleSearchRoutes = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (!destination.trim()) return;

    setIsCalculating(true);
    try {
      const res = await fetch('/api/saferoute', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ origin, destination })
      });
      const data = await res.json();
      if (data && data.routes) {
        setRoutes(data.routes);
        if (data.analysisSummary) setAnalysisText(data.analysisSummary);
        setSelectedRouteId(data.routes[0]?.id || 'route-a');
      }
    } catch (err) {
      console.error('Safe route search failed:', err);
    } finally {
      setIsCalculating(false);
    }
  };

  const activeRoute = routes.find((r) => r.id === selectedRouteId) || routes[0];

  return (
    <div className="flex-1 pt-16 pb-24 md:pb-12 flex flex-col min-h-screen">
      {/* Top Banner Map Section with Pulsing Risk Rings */}
      <section className="relative w-full h-[360px] md:h-[400px] border-b border-[#434655]/30 overflow-hidden bg-[#1d1f27]">
        <div 
          className="absolute inset-0 bg-cover bg-center mix-blend-screen opacity-65"
          style={{ backgroundImage: `url('${ASSET_IMAGES.satelliteMap}')` }}
        ></div>
        <div className="absolute inset-0 bg-gradient-to-t from-[#11131b] via-transparent to-transparent z-10 pointer-events-none"></div>

        {/* Pulsing Hotspot Rings */}
        <div className="absolute top-[35%] left-[32%] z-20 pointer-events-none">
          <div className="relative flex items-center justify-center">
            <div className="absolute w-24 h-24 bg-red-500/20 rounded-full pulse-ring"></div>
            <div className="absolute w-12 h-12 bg-red-500/40 rounded-full pulse-ring" style={{ animationDelay: '0.5s' }}></div>
            <div className="w-4 h-4 bg-red-500 rounded-full border-2 border-[#11131b] shadow-[0_0_15px_rgba(239,68,68,0.9)]"></div>
          </div>
        </div>

        <div className="absolute top-[58%] right-[28%] z-20 pointer-events-none">
          <div className="relative flex items-center justify-center">
            <div className="absolute w-32 h-32 bg-amber-500/15 rounded-full pulse-ring"></div>
            <div className="w-3 h-3 bg-amber-500 rounded-full border-2 border-[#11131b] opacity-80"></div>
          </div>
        </div>

        {/* Filter Pills */}
        <div className="absolute top-4 left-4 md:left-8 z-30 flex gap-2 overflow-x-auto max-w-[calc(100%-32px)] py-1">
          <button
            onClick={() => setTimeFilter('Tomorrow')}
            className={`whitespace-nowrap px-4 py-1.5 rounded-full font-mono-data text-xs transition-colors flex items-center gap-2 ${
              timeFilter === 'Tomorrow'
                ? 'bg-[#32343d] border border-[#8d90a0] text-white font-bold'
                : 'bg-[#11131b]/60 backdrop-blur-md border border-[#434655]/50 text-[#c3c6d7]'
            }`}
          >
            <span className="material-symbols-outlined text-sm">calendar_today</span>
            Tomorrow
          </button>

          <button
            onClick={() => setTimeFilter('Next Week')}
            className={`whitespace-nowrap px-4 py-1.5 rounded-full font-mono-data text-xs transition-colors ${
              timeFilter === 'Next Week'
                ? 'bg-[#32343d] border border-[#8d90a0] text-white font-bold'
                : 'bg-[#11131b]/60 backdrop-blur-md border border-[#434655]/50 text-[#c3c6d7]'
            }`}
          >
            Next Week
          </button>

          <button
            onClick={() => setTimeFilter('Downtown District')}
            className={`whitespace-nowrap px-4 py-1.5 rounded-full font-mono-data text-xs transition-colors flex items-center gap-2 ${
              timeFilter === 'Downtown District'
                ? 'bg-[#32343d] border border-[#8d90a0] text-white font-bold'
                : 'bg-[#11131b]/60 backdrop-blur-md border border-[#434655]/50 text-[#c3c6d7]'
            }`}
          >
            <span className="material-symbols-outlined text-sm">location_on</span>
            Downtown District
          </button>
        </div>
      </section>

      {/* Main Routing Canvas */}
      <section className="flex-1 px-4 md:px-8 py-6">
        <div className="max-w-7xl mx-auto grid grid-cols-1 lg:grid-cols-12 gap-6">
          {/* Search & Routing Inputs Sidebar */}
          <div className="lg:col-span-5 flex flex-col gap-4">
            {/* Origin & Destination Inputs */}
            <form onSubmit={handleSearchRoutes} className="glass-card p-5 rounded-2xl">
              <div className="flex flex-col gap-3 relative">
                <div className="absolute left-3 top-4 bottom-4 w-0.5 bg-[#434655] rounded z-0"></div>

                <div className="flex items-center gap-3 z-10 relative">
                  <div className="w-2.5 h-2.5 rounded-full bg-[#b4c5ff] ring-4 ring-[#11131b]"></div>
                  <div className="flex-grow bg-[#282a32] rounded-xl border border-[#434655] focus-within:border-[#b4c5ff] px-3 py-2 flex items-center">
                    <span className="material-symbols-outlined text-[#8d90a0] text-sm mr-2">my_location</span>
                    <input
                      type="text"
                      value={origin}
                      onChange={(e) => setOrigin(e.target.value)}
                      className="bg-transparent border-none p-0 text-white font-body text-sm w-full focus:outline-none"
                    />
                  </div>
                </div>

                <div className="flex items-center gap-3 z-10 relative">
                  <div className="w-2.5 h-2.5 rounded-full bg-red-400 ring-4 ring-[#11131b]"></div>
                  <div className="flex-grow bg-[#282a32] rounded-xl border border-[#434655] focus-within:border-[#b4c5ff] px-3 py-2 flex items-center">
                    <span className="material-symbols-outlined text-[#8d90a0] text-sm mr-2">location_on</span>
                    <input
                      type="text"
                      value={destination}
                      onChange={(e) => setDestination(e.target.value)}
                      placeholder="Enter destination..."
                      className="bg-transparent border-none p-0 text-white font-body text-sm w-full focus:outline-none"
                    />
                  </div>
                </div>
              </div>

              <button
                type="submit"
                disabled={isCalculating}
                className="w-full mt-4 bg-[#2563eb] text-white font-headline font-semibold py-2.5 rounded-xl hover:bg-blue-600 transition-colors flex justify-center items-center gap-2 text-sm"
              >
                {isCalculating ? (
                  <>
                    <span className="material-symbols-outlined animate-spin text-sm">sync</span>
                    Optimizing Safe Route...
                  </>
                ) : (
                  <>
                    <span className="material-symbols-outlined text-sm">directions</span>
                    Find Safest Path
                  </>
                )}
              </button>
            </form>

            {/* AI Optimization Insight Widget */}
            <div className="glass-card p-5 rounded-2xl ai-border relative">
              <span className="absolute top-3 right-4 font-mono-data text-[10px] text-[#b4c5ff] tracking-widest uppercase">
                AI-ANALYSIS
              </span>
              <h3 className="font-headline font-bold text-[#e1e2ed] text-base mb-2">
                Route Optimization
              </h3>
              <p className="font-body text-xs text-[#c3c6d7] leading-relaxed">
                {analysisText}
              </p>
            </div>

            {/* Route Options Cards */}
            <div className="flex flex-col gap-3">
              {routes.map((route) => {
                const isSelected = route.id === selectedRouteId;
                const isMinimalRisk = route.riskLevel === 'Minimal';

                return (
                  <div
                    key={route.id}
                    onClick={() => setSelectedRouteId(route.id)}
                    className={`glass-card p-5 rounded-2xl cursor-pointer transition-all border relative overflow-hidden ${
                      isSelected
                        ? 'border-[#b4c5ff] bg-[#1d1f27]'
                        : 'border-white/10 hover:border-white/30 opacity-85'
                    }`}
                  >
                    <div className={`absolute top-0 left-0 w-1 h-full ${isMinimalRisk ? 'bg-[#b4c5ff]' : 'bg-[#fb923c]'}`}></div>

                    <div className="flex justify-between items-start mb-2">
                      <div>
                        <div className="flex items-center gap-2 mb-1">
                          <span className="font-headline font-bold text-lg text-white">
                            {route.name}
                          </span>
                          <span
                            className={`px-2 py-0.5 rounded text-[10px] font-mono-data font-bold uppercase ${
                              route.tag === 'RECOMMENDED'
                                ? 'bg-[#b4c5ff]/20 text-[#b4c5ff]'
                                : 'bg-[#32343d] text-[#c3c6d7]'
                            }`}
                          >
                            {route.tag}
                          </span>
                        </div>
                        <span className="font-mono-data text-xs text-[#c3c6d7]">
                          {route.durationMinutes} min • {route.distanceMiles} mi
                        </span>
                      </div>

                      <div className="flex flex-col items-end">
                        <span
                          className={`font-headline text-3xl font-extrabold leading-none ${
                            isMinimalRisk ? 'text-[#b4c5ff]' : 'text-[#fb923c]'
                          }`}
                        >
                          {route.safetyScore}
                        </span>
                        <span className="font-mono-data text-[10px] uppercase text-[#8d90a0]">
                          Safety Score
                        </span>
                      </div>
                    </div>

                    <div className="flex items-center gap-2 mb-3">
                      <span className={`w-2 h-2 rounded-full ${isMinimalRisk ? 'bg-[#4ade80]' : 'bg-[#fb923c]'}`}></span>
                      <span className="font-body text-xs text-[#c3c6d7]">
                        Risk: {route.riskLevel}
                      </span>
                    </div>

                    {route.warnings && route.warnings.length > 0 && (
                      <p className="font-body text-xs text-[#ffb4ab] mb-2 bg-[#93000a]/20 p-2 rounded border border-[#ffb4ab]/20">
                        ⚠️ {route.warnings.join(', ')}
                      </p>
                    )}

                    <div className="border-t border-white/10 pt-2.5 mt-2 flex flex-wrap gap-3">
                      {route.highlights.map((hl, i) => (
                        <div key={i} className="flex items-center gap-1.5 text-xs text-[#c3c6d7]">
                          <span className="material-symbols-outlined text-sm text-[#b4c5ff]">
                            {hl.includes('Lit') ? 'lightbulb' : 'local_police'}
                          </span>
                          <span className="font-mono-data text-[10px]">{hl}</span>
                        </div>
                      ))}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Tactical Map Display Section */}
          <div className="lg:col-span-7 h-[420px] lg:h-full min-h-[420px] relative rounded-2xl overflow-hidden glass-card border border-white/10">
            <img 
              src={ASSET_IMAGES.safeRouteMap} 
              alt="Safe Route Tactical Map" 
              className="w-full h-full object-cover absolute inset-0 opacity-60"
            />

            {/* Map Overlay Controls */}
            <div className="absolute top-4 right-4 z-10 flex flex-col gap-2">
              <button className="w-10 h-10 bg-[#1d1f27]/90 backdrop-blur rounded-xl flex items-center justify-center text-white hover:text-[#b4c5ff] transition-colors border border-white/10">
                <span className="material-symbols-outlined text-lg">layers</span>
              </button>
              <button className="w-10 h-10 bg-[#1d1f27]/90 backdrop-blur rounded-xl flex items-center justify-center text-white hover:text-[#b4c5ff] transition-colors border border-white/10">
                <span className="material-symbols-outlined text-lg">my_location</span>
              </button>
            </div>

            {/* Selected Route Info Floating Chip */}
            <div className="absolute bottom-4 left-4 z-10 bg-[#11131b]/90 backdrop-blur-md px-4 py-2.5 rounded-xl border border-white/10 flex items-center gap-3">
              <div className="w-3 h-3 rounded-full bg-[#b4c5ff] animate-ping"></div>
              <div>
                <span className="font-mono-data text-[10px] text-[#8d90a0] block uppercase">ACTIVE PATH</span>
                <span className="font-headline font-bold text-xs text-white">
                  {activeRoute?.name} ({activeRoute?.durationMinutes} min, Safety {activeRoute?.safetyScore}/100)
                </span>
              </div>
            </div>

            {/* Simulated Interactive Route Polyline */}
            <svg className="absolute inset-0 w-full h-full z-10 pointer-events-none" viewBox="0 0 100 100" preserveAspectRatio="none">
              {/* Route B Path (Orange) */}
              <path
                d="M 20,80 L 40,60 L 50,40 L 70,30 L 80,10"
                fill="none"
                stroke="#fb923c"
                strokeWidth={selectedRouteId === 'route-b' ? '2.5' : '1'}
                strokeDasharray="2,1"
                className="opacity-70"
              />

              {/* Route A Path (Blue) */}
              <path
                d="M 20,80 L 30,70 L 60,65 L 75,45 L 80,10"
                fill="none"
                stroke="#b4c5ff"
                strokeWidth={selectedRouteId === 'route-a' ? '3' : '1.5'}
                strokeLinecap="round"
                strokeLinejoin="round"
                className="drop-shadow-[0_0_8px_#b4c5ff]"
              />

              {/* Origin Marker */}
              <circle cx="20" cy="80" r="2.5" fill="#b4c5ff" stroke="#11131b" strokeWidth="0.8" />

              {/* Destination Marker */}
              <circle cx="80" cy="10" r="2.5" fill="#ffb4ab" stroke="#11131b" strokeWidth="0.8" />
            </svg>
          </div>
        </div>
      </section>
    </div>
  );
};
