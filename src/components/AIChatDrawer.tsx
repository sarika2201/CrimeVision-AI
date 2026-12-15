import React, { useState } from 'react';
import { apiFetch } from '../utils/api';

interface AIChatDrawerProps {
  isOpen: boolean;
  onClose: () => void;
}

export const AIChatDrawer: React.FC<AIChatDrawerProps> = ({ isOpen, onClose }) => {
  const [messages, setMessages] = useState<{ sender: 'user' | 'ai'; text: string; time: string }[]>([
    {
      sender: 'ai',
      text: 'CrimeVision AI Tactical Advisor online. Ask me about neighborhood safety levels, active unit dispatches, or custom safe walk recommendations.',
      time: 'Just now'
    }
  ]);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);

  if (!isOpen) return null;

  const handleSend = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!input.trim() || loading) return;

    const userMsg = input.trim();
    const timeStr = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });

    setMessages((prev) => [...prev, { sender: 'user', text: userMsg, time: timeStr }]);
    setInput('');
    setLoading(true);

    try {
      const res = await apiFetch('/api/chat-advisor', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ message: userMsg })
      });
      const data = await res.json();
      setMessages((prev) => [
        ...prev,
        { sender: 'ai', text: data.reply || 'No tactical updates available at this time.', time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) }
      ]);
    } catch (err) {
      console.error(err);
      setMessages((prev) => [
        ...prev,
        { sender: 'ai', text: 'Error connecting to tactical AI advisor.', time: timeStr }
      ]);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-y-0 right-0 z-50 w-full sm:w-96 glass-panel border-l border-white/10 flex flex-col shadow-2xl animate-slide-left">
      <div className="p-4 border-b border-white/10 flex justify-between items-center bg-[#11131b]/90">
        <div className="flex items-center gap-2">
          <span className="material-symbols-outlined text-[#b4c5ff]">psychology</span>
          <h3 className="font-headline font-bold text-white text-base">AI Safety Advisor</h3>
        </div>
        <button onClick={onClose} className="text-[#8d90a0] hover:text-white transition-colors">
          <span className="material-symbols-outlined">close</span>
        </button>
      </div>

      <div className="flex-1 p-4 overflow-y-auto space-y-3">
        {messages.map((msg, index) => (
          <div
            key={index}
            className={`flex flex-col ${msg.sender === 'user' ? 'items-end' : 'items-start'}`}
          >
            <div
              className={`max-w-[85%] p-3 rounded-xl text-xs leading-relaxed ${
                msg.sender === 'user'
                  ? 'bg-[#2563eb] text-white rounded-tr-none'
                  : 'bg-[#191b23] text-[#e1e2ed] border border-white/10 rounded-tl-none ai-border'
              }`}
            >
              {msg.text}
            </div>
            <span className="font-mono-data text-[10px] text-[#8d90a0] mt-1">{msg.time}</span>
          </div>
        ))}
        {loading && (
          <div className="flex items-center gap-2 text-xs text-[#b4c5ff] font-mono-data p-2">
            <span className="material-symbols-outlined animate-spin text-sm">sync</span>
            Evaluating spatial threat vectors...
          </div>
        )}
      </div>

      <form onSubmit={handleSend} className="p-3 border-t border-white/10 bg-[#11131b]/90 flex gap-2">
        <input
          type="text"
          value={input}
          onChange={(e) => setInput(e.target.value)}
          placeholder="Ask AI safety advisor..."
          className="flex-1 bg-[#1d1f27] border border-[#434655] rounded-lg px-3 py-2 text-xs text-white focus:outline-none focus:border-[#b4c5ff]"
        />
        <button
          type="submit"
          disabled={loading}
          className="bg-[#2563eb] text-white p-2 rounded-lg hover:bg-blue-600 transition-colors flex items-center justify-center disabled:opacity-50"
        >
          <span className="material-symbols-outlined text-sm">send</span>
        </button>
      </form>
    </div>
  );
};
