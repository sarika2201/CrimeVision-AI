import React, { useState, useEffect } from 'react';

interface EmergencyModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export const EmergencyModal: React.FC<EmergencyModalProps> = ({ isOpen, onClose }) => {
  const [countdown, setCountdown] = useState<number>(5);
  const [isDispatched, setIsDispatched] = useState<boolean>(false);
  const [sirenActive, setSirenActive] = useState<boolean>(true);

  useEffect(() => {
    let timer: any = null;
    if (isOpen && !isDispatched) {
      setCountdown(5);
      timer = setInterval(() => {
        setCountdown((prev) => {
          if (prev <= 1) {
            clearInterval(timer);
            setIsDispatched(true);
            return 0;
          }
          return prev - 1;
        });
      }, 1000);
    }
    return () => {
      if (timer) clearInterval(timer);
    };
  }, [isOpen, isDispatched]);

  if (!isOpen) return null;

  const handleCancel = () => {
    setIsDispatched(false);
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-md animate-fade-in">
      <div className="w-full max-w-lg glass-panel rounded-2xl border border-[#ffb4ab]/40 p-6 shadow-[0_0_50px_rgba(147,0,10,0.6)] relative overflow-hidden text-center">
        {/* Background Flashing Light */}
        <div className={`absolute -top-20 -left-20 w-60 h-60 bg-red-600/20 rounded-full blur-3xl pointer-events-none ${sirenActive ? 'animate-pulse' : ''}`}></div>
        <div className={`absolute -bottom-20 -right-20 w-60 h-60 bg-blue-600/20 rounded-full blur-3xl pointer-events-none ${sirenActive ? 'animate-pulse' : ''}`}></div>

        <div className="relative z-10 flex flex-col items-center">
          <div className="w-16 h-16 rounded-full bg-[#93000a]/60 border-2 border-[#ffb4ab] flex items-center justify-center mb-4 pulse-danger shadow-[0_0_20px_rgba(255,180,171,0.8)]">
            <span className="material-symbols-outlined text-[#ffb4ab] text-3xl">emergency</span>
          </div>

          <h2 className="font-headline text-2xl font-bold text-[#ffb4ab] tracking-tight mb-1">
            CRITICAL EMERGENCY SOS
          </h2>
          <p className="font-body text-sm text-[#e1e2ed] max-w-xs mx-auto mb-6">
            Dispatching 911, nearest tactical patrol units, and emergency contacts.
          </p>

          {!isDispatched ? (
            <div className="my-4 flex flex-col items-center">
              <div className="w-24 h-24 rounded-full border-4 border-[#ffb4ab] flex items-center justify-center mb-3 bg-[#11131b]/80 shadow-[0_0_30px_rgba(147,0,10,0.8)]">
                <span className="font-headline text-4xl font-bold text-[#ffb4ab] animate-bounce">
                  {countdown}s
                </span>
              </div>
              <p className="font-mono-data text-xs text-[#ffb4ab] animate-pulse uppercase tracking-widest">
                AUTO-DISPATCH COUNTDOWN
              </p>
            </div>
          ) : (
            <div className="my-4 p-4 bg-[#191b23] border border-emerald-500/40 rounded-xl w-full text-left space-y-2">
              <div className="flex items-center gap-2 text-emerald-400 font-bold text-sm font-headline">
                <span className="material-symbols-outlined text-lg">check_circle</span>
                UNITS DISPATCHED & GPS BEACON BROADCASTING
              </div>
              <div className="text-xs text-[#c3c6d7] space-y-1 font-mono-data">
                <p>• Tactical Unit B-18 en route (EST: 2 mins)</p>
                <p>• High-gain distress audio beacon engaged</p>
                <p>• Emergency contacts notified via encrypted SMS</p>
              </div>
            </div>
          )}

          <div className="w-full bg-[#1d1f27] p-3 rounded-lg border border-white/10 text-xs text-[#c3c6d7] mb-6 flex justify-between items-center">
            <div className="flex items-center gap-2">
              <span className="material-symbols-outlined text-base text-[#b4c5ff]">my_location</span>
              <span>GPS: 41.8781° N, 87.6298° W (5th & Elm)</span>
            </div>
            <button 
              onClick={() => setSirenActive(!sirenActive)} 
              className={`text-[10px] font-mono-data px-2 py-0.5 rounded border ${sirenActive ? 'bg-red-500/20 text-red-300 border-red-500/40' : 'bg-slate-700 text-slate-300 border-slate-600'}`}
            >
              {sirenActive ? 'Siren ON' : 'Siren Muted'}
            </button>
          </div>

          <div className="flex gap-3 w-full">
            <button
              onClick={handleCancel}
              className="flex-1 bg-surface-container-high border border-outline-variant text-[#e1e2ed] font-headline font-semibold py-3 rounded-lg hover:bg-surface-container-highest transition-colors"
            >
              {isDispatched ? 'Deactivate Beacon & Close' : 'CANCEL SOS'}
            </button>
            {!isDispatched && (
              <button
                onClick={() => setIsDispatched(true)}
                className="flex-1 bg-[#2563eb] text-white font-headline font-semibold py-3 rounded-lg hover:bg-blue-600 transition-colors shadow-[0_0_20px_rgba(37,99,235,0.6)]"
              >
                DISPATCH NOW
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
