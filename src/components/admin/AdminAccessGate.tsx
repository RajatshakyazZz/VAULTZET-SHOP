'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { Eye, EyeOff, KeyRound, Loader2, LogOut } from 'lucide-react';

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
      <div className="min-h-screen bg-transparent flex items-center justify-center p-4 text-zinc-700">
        <div className="flex items-center gap-3 px-5 py-3.5 rounded-lg bg-white border border-zinc-200 shadow-sm">
          <Loader2 className="w-4 h-4 animate-spin text-red-600" />
          <span className="text-xs font-semibold tracking-wide">Verifying Vaultzet Admin Session...</span>
        </div>
      </div>
    );
  }

  if (status === 'locked') {
    return (
      <div className="min-h-screen bg-transparent flex items-center justify-center p-4">
        <div className="w-full max-w-md rounded-lg bg-white border border-zinc-200 p-6 sm:p-8 shadow-sm space-y-5">
          <div className="pb-4 border-b border-zinc-200">
            <span className="vz-eyebrow block">PROTECTED ACCESS • VAULTZET.SHOP</span>
            <h1 className="font-display text-xl font-bold text-zinc-950 tracking-tight mt-1">
              Vaultzet Admin<span className="text-red-600">.</span>
            </h1>
            <p className="text-xs text-zinc-500 mt-0.5">
              Enter your master store password to open the command center.
            </p>
          </div>

          <form onSubmit={handleUnlock} className="space-y-4">
            <div className="space-y-1.5">
              <label className="text-xs font-bold text-zinc-800 block">
                Admin Secret Key / Password
              </label>
              <div className="relative">
                <KeyRound className="w-4 h-4 text-zinc-400 absolute left-3.5 top-3 pointer-events-none" />
                <input
                  type={showSecret ? 'text' : 'password'}
                  value={secretInput}
                  onChange={(e) => setSecretInput(e.target.value)}
                  placeholder="Enter ADMIN_KEY or password..."
                  autoFocus
                  className="w-full pl-10 pr-10 py-2.5 rounded-md bg-white border border-zinc-300 focus:border-red-600 focus:ring-2 focus:ring-red-600/15 text-xs font-mono text-zinc-950 outline-none transition-colors"
                />
                <button
                  type="button"
                  onClick={() => setShowSecret((prev) => !prev)}
                  aria-label={showSecret ? 'Hide password' : 'Show password'}
                  className="absolute right-3 top-2.5 text-zinc-400 hover:text-zinc-900"
                >
                  {showSecret ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>

            {errorMsg && (
              <div className="p-3 rounded-md bg-red-50 border border-red-200 text-xs font-semibold text-red-700">
                {errorMsg}
              </div>
            )}

            <button
              type="submit"
              disabled={isSubmitting}
              className="w-full py-2.5 rounded-md bg-red-600 hover:bg-red-700 disabled:opacity-50 text-white font-bold text-xs flex items-center justify-center gap-2 transition-colors"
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

          <p className="text-[11px] text-zinc-500 text-center leading-relaxed">
            Sessions are signed with HMAC-SHA256 and automatically expire after 12 hours.
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="relative min-h-screen bg-transparent">
      <div className="bg-white/95 backdrop-blur-sm border-b border-zinc-200 px-4 py-2 flex items-center justify-between text-xs text-zinc-700">
        <span className="inline-flex items-center gap-2 font-semibold text-zinc-800">
          <span className="w-1.5 h-1.5 rounded-full bg-emerald-600" />
          Authenticated Store Admin Session
        </span>
        <button
          type="button"
          onClick={handleLock}
          className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-white hover:bg-zinc-100 border border-zinc-200 text-zinc-700 hover:text-red-600 font-semibold transition-colors"
        >
          <LogOut className="w-3.5 h-3.5" />
          <span>Lock Session</span>
        </button>
      </div>
      {children}
    </div>
  );
}
