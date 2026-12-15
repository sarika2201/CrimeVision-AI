import React, { useState } from 'react';
import { useAuth } from '../context/AuthContext';
import { PUBLIC_DEMO_ACCOUNT } from '../../shared/demoAccount.js';
import { API_CONFIGURATION_ERROR, PUBLIC_ROLE_DEMO_ENABLED } from '../utils/api';

const publicAuthorityPassword = import.meta.env.VITE_DEMO_AUTHORITY_PASSWORD;
const publicAdminPassword = import.meta.env.VITE_DEMO_ADMIN_PASSWORD;
const publicRoleCredentialsAvailable = PUBLIC_ROLE_DEMO_ENABLED && publicAuthorityPassword && publicAdminPassword;

export const AuthGate: React.FC<React.PropsWithChildren> = ({ children }) => {
  const { user, loading, login, signup } = useAuth();
  const [mode, setMode] = useState<'login' | 'signup'>('login');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  if (loading) return <div className="min-h-screen bg-[#11131b] text-[#b4c5ff] grid place-items-center font-mono-data text-sm">Loading secure session…</div>;
  if (user) return <>{children}</>;

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      if (mode === 'login') await login({ email, password });
      else await signup({ name, email, password });
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Unable to authenticate.');
    } finally {
      setSubmitting(false);
    }
  };

  return <div className="min-h-screen bg-[#11131b] flex items-center justify-center p-4">
    <form onSubmit={submit} className="w-full max-w-md glass-panel rounded-2xl border border-white/10 p-6 space-y-5">
      <div><p className="font-mono-data text-xs text-[#b4c5ff] uppercase tracking-widest">CrimeVision AI</p><h1 className="font-headline text-2xl text-white font-bold mt-1">{mode === 'login' ? 'Secure sign in' : 'Create citizen account'}</h1></div>
      <div className="flex bg-[#191b23] rounded-xl p-1 border border-white/10"><button type="button" onClick={() => setMode('login')} className={`flex-1 py-2 rounded-lg text-sm ${mode === 'login' ? 'bg-[#2563eb] text-white' : 'text-[#c3c6d7]'}`}>Log In</button><button type="button" onClick={() => setMode('signup')} className={`flex-1 py-2 rounded-lg text-sm ${mode === 'signup' ? 'bg-[#2563eb] text-white' : 'text-[#c3c6d7]'}`}>Sign Up</button></div>
      {mode === 'signup' && <input required value={name} onChange={(event) => setName(event.target.value)} placeholder="Full name" className="w-full bg-[#191b23] border border-[#434655] rounded-xl px-3 py-2.5 text-white text-sm focus:outline-none focus:border-[#b4c5ff]" />}
      <input required type="email" value={email} onChange={(event) => setEmail(event.target.value)} placeholder="Email address" className="w-full bg-[#191b23] border border-[#434655] rounded-xl px-3 py-2.5 text-white text-sm focus:outline-none focus:border-[#b4c5ff]" />
      <input required type="password" value={password} onChange={(event) => setPassword(event.target.value)} placeholder="Password" className="w-full bg-[#191b23] border border-[#434655] rounded-xl px-3 py-2.5 text-white text-sm focus:outline-none focus:border-[#b4c5ff]" />
      {error && <p className="text-xs text-red-300 bg-red-500/10 border border-red-500/30 rounded-lg p-3">{error}</p>}
      {API_CONFIGURATION_ERROR && <p role="alert" className="text-xs text-amber-200 bg-amber-500/10 border border-amber-500/30 rounded-lg p-3">{API_CONFIGURATION_ERROR}</p>}
      <button disabled={submitting} className="w-full py-3 rounded-xl bg-[#2563eb] text-white font-headline font-bold disabled:opacity-50">{submitting ? 'Please wait…' : mode === 'login' ? 'Log In' : 'Create Account'}</button>
      <div className="rounded-xl border border-white/10 bg-[#191b23] p-3 text-[11px] text-[#c3c6d7]">
        <p className="mb-2 font-mono-data text-[10px] uppercase tracking-wider text-[#b4c5ff]">Public citizen demo login</p>
        <div className="space-y-1">
          <p><span className="text-white">Email:</span> {PUBLIC_DEMO_ACCOUNT.email}</p>
          <p><span className="text-white">Password:</span> {PUBLIC_DEMO_ACCOUNT.password}</p>
        </div>
        <p className="mt-2 text-[10px] text-[#8d90a0]">Shared citizen demo account. Do not use for private reports.</p>
      </div>
      {PUBLIC_ROLE_DEMO_ENABLED && publicRoleCredentialsAvailable && (
        <div className="rounded-xl border border-amber-400/30 bg-amber-500/5 p-3 text-[11px] text-[#c3c6d7]">
          <p className="mb-2 font-mono-data text-[10px] uppercase tracking-wider text-amber-200">Staging role demos · test data only</p>
          <div className="space-y-2">
            <p><span className="text-white">Authority:</span> authority@crimevision.ai / {publicAuthorityPassword}</p>
            <p><span className="text-white">Admin:</span> admin@crimevision.ai / {publicAdminPassword}</p>
          </div>
        </div>
      )}
    </form>
  </div>;
};
