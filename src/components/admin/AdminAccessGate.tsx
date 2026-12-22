'use client';

import React, { useCallback, useEffect, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Eye,
  EyeOff,
  KeyRound,
  Loader2,
  Lock,
  LogOut,
  Mail,
  ShieldCheck,
} from 'lucide-react';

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
  const [step, setStep] = useState<'password' | 'otp'>('password');
  const [secretInput, setSecretInput] = useState('');
  const [showSecret, setShowSecret] = useState(false);
  const [passwordProof, setPasswordProof] = useState('');
  const [otpChallengeToken, setOtpChallengeToken] = useState('');
  const [otpCode, setOtpCode] = useState('');
  const [otpCooldownSec, setOtpCooldownSec] = useState(0);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isSendingOtp, setIsSendingOtp] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [infoMsg, setInfoMsg] = useState('');

  useEffect(() => {
    if (otpCooldownSec <= 0) return;
    const timer = setInterval(() => {
      setOtpCooldownSec((prev) => (prev <= 1 ? 0 : prev - 1));
    }, 1000);
    return () => clearInterval(timer);
  }, [otpCooldownSec]);

  const resetGateState = useCallback(() => {
    setStep('password');
    setPasswordProof('');
    setOtpChallengeToken('');
    setOtpCode('');
    setErrorMsg('');
    setInfoMsg('');
  }, []);

  const verifyCurrentSession = useCallback(async () => {
    const cached = getStoredAdminKey();
    if (!cached || !cached.startsWith('vz_sess.')) {
      try {
        window.localStorage.removeItem(ADMIN_KEY_STORAGE);
      } catch {}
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

    const handleUnauthorized = () => {
      try {
        window.localStorage.removeItem(ADMIN_KEY_STORAGE);
      } catch {}
      resetGateState();
      setStatus('locked');
    };
    window.addEventListener('vaultzet:admin-unauthorized', handleUnauthorized);
    return () => window.removeEventListener('vaultzet:admin-unauthorized', handleUnauthorized);
  }, [verifyCurrentSession, resetGateState]);

  const handleVerifyPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = secretInput.trim();
    if (!trimmed) {
      setErrorMsg('Please enter your master admin password.');
      return;
    }

    setIsSubmitting(true);
    setErrorMsg('');
    setInfoMsg('');

    try {
      const res = await fetch('/api/admin/session', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'x-vaultzet-portal': '1' },
        body: JSON.stringify({ action: 'verify_password', key: trimmed }),
      });
      const data = await res.json().catch(() => ({}));

      if (!res.ok || !data?.success || !data?.passwordProof) {
        setErrorMsg(data?.error || 'Invalid admin password.');
        return;
      }

      setPasswordProof(String(data.passwordProof));
      setOtpChallengeToken('');
      setOtpCode('');
      setOtpCooldownSec(Number(data.cooldownSeconds || 0));
      setStep('otp');
    } catch {
      setErrorMsg('Could not reach authentication server. Please retry.');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleSendOtp = async () => {
    if (isSendingOtp || otpCooldownSec > 0 || !passwordProof) return;
    setIsSendingOtp(true);
    setErrorMsg('');
    setInfoMsg('');

    try {
      const res = await fetch('/api/admin/session', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'x-vaultzet-portal': '1' },
        body: JSON.stringify({ action: 'send_otp', passwordProof }),
      });
      const data = await res.json().catch(() => ({}));

      if (!res.ok || !data?.success || !data?.otpChallengeToken) {
        if (data?.cooldownSeconds && Number(data.cooldownSeconds) > 0) {
          setOtpCooldownSec(Number(data.cooldownSeconds));
        }
        setErrorMsg(data?.error || 'Failed to send OTP email.');
        return;
      }

      setOtpChallengeToken(String(data.otpChallengeToken));
      setOtpCode('');
      setOtpCooldownSec(Number(data.cooldownSeconds || 45));
      setInfoMsg('A 6-digit OTP has been sent to the private owner recovery email.');
    } catch {
      setErrorMsg('Network error while dispatching OTP email.');
    } finally {
      setIsSendingOtp(false);
    }
  };

  const handleVerifyOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!otpChallengeToken) {
      setErrorMsg('Please click Send OTP first.');
      return;
    }
    const cleanOtp = otpCode.replace(/\D/g, '');
    if (cleanOtp.length !== 6) {
      setErrorMsg('Please enter the exact 6-digit OTP.');
      return;
    }

    setIsSubmitting(true);
    setErrorMsg('');

    try {
      const res = await fetch('/api/admin/session', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'x-vaultzet-portal': '1' },
        body: JSON.stringify({
          action: 'verify_otp',
          passwordProof,
          otpChallengeToken,
          otp: cleanOtp,
        }),
      });
      const data = await res.json().catch(() => ({}));

      if (!res.ok || !data?.success || !data?.sessionToken) {
        setErrorMsg(data?.error || 'Invalid or expired 6-digit OTP.');
        return;
      }

      window.localStorage.setItem(ADMIN_KEY_STORAGE, String(data.sessionToken));
      setSecretInput('');
      resetGateState();
      setStatus('unlocked');
    } catch {
      setErrorMsg('Could not verify OTP with server. Please retry.');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleLock = () => {
    try {
      window.localStorage.removeItem(ADMIN_KEY_STORAGE);
    } catch {}
    resetGateState();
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
          <div className="pb-4 border-b border-zinc-200 flex items-start justify-between gap-2">
            <div>
              <span className="vz-eyebrow block">
                {step === 'password'
                  ? 'STEP 1 OF 2 • VAULTZET.SHOP'
                  : 'STEP 2 OF 2 • EMAIL OTP'}
              </span>
              <h1 className="font-display text-xl font-bold text-zinc-950 tracking-tight mt-1">
                Vaultzet Admin<span className="text-red-600">.</span>
              </h1>
              <p className="text-xs text-zinc-500 mt-0.5">
                {step === 'password'
                  ? 'Verify your master store password before OTP dispatch.'
                  : 'Click Send OTP when ready, then enter the 6-digit login code.'}
              </p>
            </div>
            {step === 'otp' && (
              <button
                type="button"
                onClick={resetGateState}
                className="text-[11px] font-bold text-zinc-500 hover:text-zinc-900 inline-flex items-center gap-1 mt-1"
              >
                <ArrowLeft className="w-3 h-3" />
                <span>Back</span>
              </button>
            )}
          </div>

          {step === 'password' ? (
            <form onSubmit={handleVerifyPassword} className="space-y-4">
              <div className="space-y-1.5">
                <label className="text-xs font-bold text-zinc-800 block">
                  Admin Secret Password
                </label>
                <div className="relative">
                  <Lock className="w-4 h-4 text-zinc-400 absolute left-3.5 top-3 pointer-events-none" />
                  <input
                    type={showSecret ? 'text' : 'password'}
                    value={secretInput}
                    onChange={(e) => setSecretInput(e.target.value)}
                    placeholder="Enter master admin password..."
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
                    <span>Verifying Password...</span>
                  </>
                ) : (
                  <>
                    <span>Continue to OTP</span>
                    <ArrowRight className="w-4 h-4" />
                  </>
                )}
              </button>
            </form>
          ) : (
            <div className="space-y-4">
              <div className="p-3 rounded-md bg-emerald-50 border border-emerald-200 flex items-center gap-2 text-xs font-semibold text-emerald-800">
                <ShieldCheck className="w-4 h-4 text-emerald-600 shrink-0" />
                <span>Master password verified. Click Send OTP to continue.</span>
              </div>

              {errorMsg && (
                <div className="p-3 rounded-md bg-red-50 border border-red-200 text-xs font-semibold text-red-700">
                  {errorMsg}
                </div>
              )}

              {infoMsg && (
                <div className="p-3 rounded-md bg-zinc-50 border border-zinc-200 text-xs font-semibold text-zinc-800">
                  {infoMsg}
                </div>
              )}

              {!otpChallengeToken ? (
                <button
                  type="button"
                  onClick={handleSendOtp}
                  disabled={isSendingOtp || otpCooldownSec > 0}
                  className="w-full py-2.5 rounded-md bg-red-600 hover:bg-red-700 disabled:opacity-50 text-white font-bold text-xs flex items-center justify-center gap-2 transition-colors"
                >
                  {isSendingOtp ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin" />
                      <span>Sending OTP...</span>
                    </>
                  ) : otpCooldownSec > 0 ? (
                    <span>Wait {otpCooldownSec}s to Send OTP</span>
                  ) : (
                    <>
                      <Mail className="w-4 h-4" />
                      <span>Send OTP</span>
                    </>
                  )}
                </button>
              ) : (
                <form onSubmit={handleVerifyOtp} className="space-y-4">
                  <div className="space-y-1.5">
                    <label className="text-xs font-bold text-zinc-800 block">
                      6-Digit Email OTP
                    </label>
                    <div className="relative">
                      <KeyRound className="w-4 h-4 text-zinc-400 absolute left-3.5 top-3 pointer-events-none" />
                      <input
                        type="text"
                        inputMode="numeric"
                        maxLength={6}
                        value={otpCode}
                        onChange={(e) => setOtpCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
                        placeholder="000000"
                        autoFocus
                        className="w-full pl-10 pr-4 py-2.5 rounded-md bg-white border border-zinc-300 focus:border-red-600 focus:ring-2 focus:ring-red-600/15 text-sm tracking-[0.35em] text-center font-bold font-mono text-zinc-950 outline-none transition-colors"
                      />
                    </div>
                  </div>

                  <button
                    type="submit"
                    disabled={isSubmitting || otpCode.replace(/\D/g, '').length !== 6}
                    className="w-full py-2.5 rounded-md bg-red-600 hover:bg-red-700 disabled:opacity-50 text-white font-bold text-xs flex items-center justify-center gap-2 transition-colors"
                  >
                    {isSubmitting ? (
                      <>
                        <Loader2 className="w-4 h-4 animate-spin" />
                        <span>Verifying OTP...</span>
                      </>
                    ) : (
                      <span>Verify OTP &amp; Unlock Store Admin</span>
                    )}
                  </button>

                  <button
                    type="button"
                    onClick={handleSendOtp}
                    disabled={isSendingOtp || otpCooldownSec > 0}
                    className="w-full py-2 rounded-md bg-zinc-100 hover:bg-zinc-200 disabled:opacity-50 text-zinc-700 font-semibold text-[11px] transition-colors"
                  >
                    {isSendingOtp
                      ? 'Sending OTP...'
                      : otpCooldownSec > 0
                        ? `Resend OTP in ${otpCooldownSec}s`
                        : 'Resend OTP'}
                  </button>
                </form>
              )}
            </div>
          )}

          <p className="text-[11px] text-zinc-500 text-center leading-relaxed">
            2-step OTP verification active. Signed sessions expire after 12 hours.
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
