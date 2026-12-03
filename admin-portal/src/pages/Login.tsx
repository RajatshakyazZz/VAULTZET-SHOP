import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Lock, ArrowRight, Eye, EyeOff } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';

export default function Login() {
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [failedAttempts, setFailedAttempts] = useState(0);
  const [cooldownSec, setCooldownSec] = useState(0);

  const { loginWithPassword } = useAuth();
  const { success, error } = useToast();
  const navigate = useNavigate();

  useEffect(() => {
    if (cooldownSec <= 0) return;
    const timer = setInterval(() => {
      setCooldownSec((prev) => (prev <= 1 ? 0 : prev - 1));
    }, 1000);
    return () => clearInterval(timer);
  }, [cooldownSec]);

  const handlePasswordLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (cooldownSec > 0) {
      error('Temporarily Locked', `Please wait ${cooldownSec}s before trying again.`);
      return;
    }

    if (!password.trim()) {
      error('Password Required', 'Please enter your master admin password.');
      return;
    }

    setIsLoading(true);
    const ok = await loginWithPassword(password.trim());
    setIsLoading(false);

    if (ok) {
      setFailedAttempts(0);
      success('Access Granted', 'Welcome to Vaultzet Admin Portal.');
      navigate('/');
    } else {
      const nextFails = failedAttempts + 1;
      setFailedAttempts(nextFails);
      if (nextFails >= 5) {
        setCooldownSec(30);
        setFailedAttempts(0);
        error('Too Many Attempts', 'Locked for 30 seconds for security.');
        return;
      }

      const isConfigured = Boolean(import.meta.env.VITE_ADMIN_PASSWORD);
      if (!isConfigured) {
        error(
          'Access Denied',
          'Password did not match server ADMIN_KEY and VITE_ADMIN_PASSWORD is not configured locally.'
        );
      } else {
        error('Access Denied', `Incorrect admin password (${5 - nextFails} attempts remaining).`);
      }
    }
  };

  return (
    <div className="min-h-screen bg-transparent flex items-center justify-center p-4">
      <div className="w-full max-w-md space-y-6">
        {/* Brand Header */}
        <div className="text-center space-y-2.5">
          <div className="inline-flex items-center justify-center w-11 h-11 rounded-lg bg-zinc-950 border border-zinc-800 overflow-hidden">
            <img src="/logo.png" alt="Vaultzet Logo" className="w-full h-full object-cover" />
          </div>
          <div>
            <h1 className="font-display text-2xl font-bold text-zinc-950 tracking-tight">
              Vaultzet Admin<span className="text-red-600">.</span>
            </h1>
            <p className="text-xs text-zinc-500 font-medium mt-1">
              Store Operations for <span className="text-zinc-900 font-semibold">vaultzet.shop</span>
            </p>
          </div>
        </div>

        {/* Secure Password Login Card */}
        <div className="p-6 sm:p-8 rounded-lg bg-white border border-zinc-200 shadow-sm space-y-5">
          <div className="pb-3 border-b border-zinc-200">
            <span className="vz-eyebrow block">MASTER AUTHENTICATION</span>
          </div>

          <form onSubmit={handlePasswordLogin} className="space-y-4">
            <div className="space-y-1.5">
              <label className="text-xs font-bold text-zinc-800 block">
                Admin Secret Password / Key
              </label>
              <div className="relative">
                <input
                  type={showPassword ? 'text' : 'password'}
                  placeholder="Enter your secret admin password..."
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  autoFocus
                  disabled={cooldownSec > 0}
                  className="w-full pl-10 pr-10 py-2.5 rounded-md bg-white border border-zinc-300 text-xs text-zinc-950 placeholder-zinc-400 focus:outline-none focus:ring-2 focus:ring-red-600/15 focus:border-red-600 transition-colors font-mono disabled:opacity-50"
                />
                <Lock className="w-4 h-4 text-zinc-400 absolute left-3.5 top-3 pointer-events-none" />
                <button
                  type="button"
                  onClick={() => setShowPassword((prev) => !prev)}
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                  className="absolute right-3.5 top-3 text-zinc-400 hover:text-zinc-900 transition-colors"
                >
                  {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
              <p className="text-[11px] text-zinc-500 leading-relaxed pt-1">
                Verified against Storefront <code className="text-zinc-800 font-mono">/api/admin/session</code> and{' '}
                <code className="text-zinc-800 font-mono">VITE_ADMIN_PASSWORD</code>.
              </p>
            </div>

            <button
              type="submit"
              disabled={isLoading || cooldownSec > 0}
              className="w-full py-2.5 rounded-md bg-red-600 hover:bg-red-700 disabled:opacity-50 text-white font-bold text-xs flex items-center justify-center gap-2 transition-colors"
            >
              {isLoading ? (
                <div className="w-4 h-4 border-2 border-white/25 border-t-white rounded-full animate-spin" />
              ) : cooldownSec > 0 ? (
                <span>Try again in {cooldownSec}s</span>
              ) : (
                <>
                  <span>Unlock Admin Portal</span>
                  <ArrowRight className="w-4 h-4" />
                </>
              )}
            </button>
          </form>

          <p className="text-[11px] text-zinc-500 text-center">
            Signed 12h HMAC session &amp; brute-force guard active
          </p>
        </div>
      </div>
    </div>
  );
}
