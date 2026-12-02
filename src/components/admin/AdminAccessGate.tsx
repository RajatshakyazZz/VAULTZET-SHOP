'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { Eye, EyeOff, KeyRound, Loader2, LogOut, ShieldCheck } from 'lucide-react';

export const ADMIN_KEY_STORAGE = 'vaultzet_admin_key_cache';

export function getStoredAdminKey(): string {
  if (typeof window === 'undefined') return '';
  try {
    return (window.localStorage.getItem(ADMIN_KEY_STORAGE) || '').trim();
  } catch {
    return '';
  }
}

export function getStorefrontAdminHeaders(extra?: Record<string, string>): Record<string, string> {
  const headers: Record<string, string> = {
    'x-vaultzet-portal': '1',
    ...(extra || {}),
  };
  const key = getStoredAdminKey();
  if (key) {
    headers['x-admin-key'] = key;
  }
  return headers;
}

export default function AdminAccessGate({ children }: { children: React.ReactNode }) {
  const [status, setStatus] = useState<'checking' | 'locked' | 'unlocked'>('checking');
  const [secretInput, setSecretInput] = useState('');
  const [showSecret, setShowSecret] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  const verifyCurrentSession = useCallback(async () => {
    const cached = getStoredAdminKey();
    if (!cached) {
      setStatus('locked');
      return;
    }

    try {
      const res = await fetch('/api/admin/session', {
        method: 'GET',
        headers: { 'x-admin-key': cached, 'x-vaultzet-portal': '1' },
        cache: 'no-store',
      });
      if (res.ok) {
        setStatus('unlocked');
        return;
      }
      window.localStorage.removeItem(ADMIN_KEY_STORAGE);
    } catch {
      // Network issue — keep locked so user can retry safely
    }
    setStatus('locked');
  }, []);

  useEffect(() => {
    verifyCurrentSession();
  }, [verifyCurrentSession]);

  const handleUnlock = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = secretInput.trim();
    if (!trimmed) {
      setErrorMsg('Please enter your Admin Key or Password.');
      return;
    }

    setIsSubmitting(true);
    setErrorMsg('');

    try {
      const res = await fetch('/api/admin/session', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'x-vaultzet-portal': '1' },
        body: JSON.stringify({ key: trimmed }),
      });
      const data = await res.json().catch(() => ({}));

      if (!res.ok || !data?.success || !data?.sessionToken) {
        setErrorMsg(data?.error || 'Invalid Admin Key or Password.');
        setIsSubmitting(false);
        return;
      }

      window.localStorage.setItem(ADMIN_KEY_STORAGE, String(data.sessionToken));
      setSecretInput('');
      setStatus('unlocked');
    } catch {
      setErrorMsg('Could not reach authentication server. Please retry.');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleLock = () => {
    try {
      window.localStorage.removeItem(ADMIN_KEY_STORAGE);
    } catch {}
    setStatus('locked');
  };

  if (status === 'checking') {
    return (
      <div className="min-h-screen bg-[#070b14] flex items-center justify-center p-4 text-slate-300">
        <div className="flex items-center gap-3 px-5 py-3.5 rounded-2xl bg-slate-900 border border-slate-800 shadow-xl">
          <Loader2 className="w-5 h-5 animate-spin text-emerald-400" />
          <span className="text-xs font-bold tracking-wide">Verifying Vaultzet Admin Session...</span>
        </div>
      </div>
    );
  }

  if (status === 'locked') {
    return (
      <div className="min-h-screen bg-[#070b14] flex items-center justify-center p-4 relative overflow-hidden">
        <div className="absolute top-1/4 left-1/2 -translate-x-1/2 w-80 h-80 bg-emerald-500/10 rounded-full blur-[110px] pointer-events-none" />
        <div className="w-full max-w-md relative z-10 rounded-3xl bg-slate-900/90 border border-slate-800 p-6 sm:p-8 shadow-2xl space-y-5">
          <div className="flex items-center gap-3">
            <div className="w-11 h-11 rounded-2xl bg-emerald-500/15 border border-emerald-500/30 flex items-center justify-center text-emerald-400 shrink-0">
              <ShieldCheck className="w-5 h-5" />
            </div>
            <div>
              <h1 className="text-lg font-black text-white">Vaultzet Store Admin</h1>
              <p className="text-xs text-slate-400">Protected Control Center • vaultzet.shop</p>
            </div>
          </div>

          <form onSubmit={handleUnlock} className="space-y-4">
            <div className="space-y-1.5">
              <label className="text-xs font-bold text-slate-300 block">
                Admin Secret Key / Password
              </label>
              <div className="relative">
                <KeyRound className="w-4 h-4 text-slate-500 absolute left-3.5 top-3.5 pointer-events-none" />
                <input
                  type={showSecret ? 'text' : 'password'}
                  value={secretInput}
                  onChange={(e) => setSecretInput(e.target.value)}
                  placeholder="Enter ADMIN_KEY or password..."
                  autoFocus
                  className="w-full pl-10 pr-10 py-3 rounded-xl bg-slate-950 border border-slate-800 focus:border-emerald-500 text-xs font-mono text-white outline-none transition-colors"
                />
                <button
                  type="button"
                  onClick={() => setShowSecret((prev) => !prev)}
                  aria-label={showSecret ? 'Hide password' : 'Show password'}
                  className="absolute right-3 top-3 text-slate-500 hover:text-slate-300"
                >
                  {showSecret ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>

            {errorMsg && (
              <div className="p-3 rounded-xl bg-rose-500/10 border border-rose-500/30 text-xs font-semibold text-rose-300">
                {errorMsg}
              </div>
            )}

            <button
              type="submit"
              disabled={isSubmitting}
              className="w-full py-3 rounded-xl bg-gradient-to-r from-emerald-500 to-teal-500 hover:from-emerald-400 hover:to-teal-400 disabled:opacity-50 text-slate-950 font-black text-xs flex items-center justify-center gap-2 transition-all shadow-lg shadow-emerald-500/20"
            >
              {isSubmitting ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span>Verifying...</span>
                </>
              ) : (
                <span>Unlock Store Admin</span>
              )}
            </button>
          </form>

          <p className="text-[11px] text-slate-500 text-center leading-relaxed">
            Sessions are signed with HMAC-SHA256 and automatically expire after 12 hours.
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="relative min-h-screen">
      <div className="bg-slate-950/90 border-b border-slate-800/80 px-4 py-2 flex items-center justify-between text-[11px] text-slate-400">
        <span className="inline-flex items-center gap-1.5 font-bold text-emerald-400">
          <ShieldCheck className="w-3.5 h-3.5" />
          Authenticated Store Admin Session
        </span>
        <button
          type="button"
          onClick={handleLock}
          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-slate-900 hover:bg-slate-800 border border-slate-800 text-slate-300 font-bold transition-colors"
        >
          <LogOut className="w-3 h-3" />
          <span>Lock Session</span>
        </button>
      </div>
      {children}
    </div>
  );
}
