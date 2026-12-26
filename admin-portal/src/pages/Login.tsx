import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Lock,
  ArrowRight,
  Eye,
  EyeOff,
  Mail,
  ShieldCheck,
  KeyRound,
  ArrowLeft,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';

export default function Login() {
  const [step, setStep] = useState<'password' | 'otp'>('password');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [passwordProof, setPasswordProof] = useState('');
  const [otpChallengeToken, setOtpChallengeToken] = useState('');
  const [otpCode, setOtpCode] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [isSendingOtp, setIsSendingOtp] = useState(false);
  const [otpCooldownSec, setOtpCooldownSec] = useState(0);

  const { verifyAdminPassword, sendAdminOtp, verifyAdminOtp } = useAuth();
  const { success, error } = useToast();
  const navigate = useNavigate();

  useEffect(() => {
    if (otpCooldownSec <= 0) return;
    const timer = setInterval(() => {
      setOtpCooldownSec((prev) => (prev <= 1 ? 0 : prev - 1));
    }, 1000);
    return () => clearInterval(timer);
  }, [otpCooldownSec]);

  const handlePasswordSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!password.trim()) {
      error('Password Required', 'Please enter your master admin password.');
      return;
    }

    setIsLoading(true);
    const res = await verifyAdminPassword(password.trim());
    setIsLoading(false);

    if (res.ok && res.otpRequired === false) {
      success('Access Granted', 'Welcome to Vaultzet Admin Portal.');
      navigate('/');
    } else if (res.ok && res.passwordProof) {
      setPasswordProof(res.passwordProof);
      setOtpChallengeToken('');
      setOtpCode('');
      setOtpCooldownSec(Number(res.cooldownSeconds || 0));
      setStep('otp');
      success('Password Verified', 'Click Send OTP when ready to receive your 6-digit login code.');
    } else {
      error('Access Denied', res.error || 'Incorrect admin password.');
    }
  };

  const handleSendOtpClick = async () => {
    if (isSendingOtp || otpCooldownSec > 0) return;
    setIsSendingOtp(true);
    const res = await sendAdminOtp(passwordProof);
    setIsSendingOtp(false);

    if (res.ok && res.otpChallengeToken) {
      setOtpChallengeToken(res.otpChallengeToken);
      setOtpCode('');
      setOtpCooldownSec(Number(res.cooldownSeconds || 45));
      success('OTP Dispatched', 'A 6-digit OTP has been sent to the private owner recovery email.');
    } else {
      if (res.cooldownSeconds && res.cooldownSeconds > 0) {
        setOtpCooldownSec(res.cooldownSeconds);
      }
      error('OTP Send Failed', res.error || 'Could not dispatch OTP email.');
    }
  };

  const handleVerifyOtpSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!otpChallengeToken) {
      error('Send OTP First', 'Please click the Send OTP button to receive your 6-digit code.');
      return;
    }
    const cleanOtp = otpCode.replace(/\D/g, '');
    if (cleanOtp.length !== 6) {
      error('Invalid OTP', 'Please enter the exact 6-digit OTP code.');
      return;
    }

    setIsLoading(true);
    const res = await verifyAdminOtp({
      passwordProof,
      otpChallengeToken,
      otp: cleanOtp,
    });
    setIsLoading(false);

    if (res.ok) {
      success('Access Granted', 'Welcome to Vaultzet Admin Portal.');
      navigate('/');
    } else {
      error('OTP Verification Failed', res.error || 'Invalid or expired 6-digit OTP.');
    }
  };

  const resetToPasswordStep = () => {
    setStep('password');
    setPasswordProof('');
    setOtpChallengeToken('');
    setOtpCode('');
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
              Protected Store Operations for <span className="text-zinc-900 font-semibold">vaultzet.shop</span>
            </p>
          </div>
        </div>

        {/* 2-Step Password + Explicit OTP Card */}
        <div className="p-6 sm:p-8 rounded-lg bg-white border border-zinc-200 shadow-sm space-y-5">
          <div className="pb-3 border-b border-zinc-200 flex items-center justify-between">
            <span className="vz-eyebrow block">
              {step === 'password' ? 'STEP 1 OF 2 • MASTER PASSWORD' : 'STEP 2 OF 2 • EMAIL OTP'}
            </span>
            {step === 'otp' && (
              <button
                type="button"
                onClick={resetToPasswordStep}
                className="text-[11px] font-bold text-zinc-500 hover:text-zinc-900 inline-flex items-center gap-1"
              >
                <ArrowLeft className="w-3 h-3" />
                <span>Back</span>
              </button>
            )}
          </div>

          {step === 'password' ? (
            <form onSubmit={handlePasswordSubmit} className="space-y-4">
              <div className="space-y-1.5">
                <label className="text-xs font-bold text-zinc-800 block">
                  Admin Secret Password
                </label>
                <div className="relative">
                  <input
                    type={showPassword ? 'text' : 'password'}
                    placeholder="Enter your secret admin password..."
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    autoFocus
                    className="w-full pl-10 pr-10 py-2.5 rounded-md bg-white border border-zinc-300 text-xs text-zinc-950 placeholder-zinc-400 focus:outline-none focus:ring-2 focus:ring-red-600/15 focus:border-red-600 transition-colors font-mono"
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
                  After password check, you can click Send OTP to receive a 6-digit login code.
                </p>
              </div>

              <button
                type="submit"
                disabled={isLoading}
                className="w-full py-2.5 rounded-md bg-red-600 hover:bg-red-700 disabled:opacity-50 text-white font-bold text-xs flex items-center justify-center gap-2 transition-colors"
              >
                {isLoading ? (
                  <div className="w-4 h-4 border-2 border-white/25 border-t-white rounded-full animate-spin" />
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
                <span>Master password verified. Send OTP to complete login.</span>
              </div>

              {!otpChallengeToken ? (
                <div className="space-y-3">
                  <p className="text-[11px] text-zinc-600 leading-relaxed">
                    No code has been sent yet. Click the button below to dispatch a 6-digit OTP to the registered owner recovery inbox.
                  </p>
                  <button
                    type="button"
                    onClick={handleSendOtpClick}
                    disabled={isSendingOtp || otpCooldownSec > 0}
                    className="w-full py-2.5 rounded-md bg-red-600 hover:bg-red-700 disabled:opacity-50 text-white font-bold text-xs flex items-center justify-center gap-2 transition-colors"
                  >
                    {isSendingOtp ? (
                      <div className="w-4 h-4 border-2 border-white/25 border-t-white rounded-full animate-spin" />
                    ) : otpCooldownSec > 0 ? (
                      <span>Wait {otpCooldownSec}s to Send OTP</span>
                    ) : (
                      <>
                        <Mail className="w-4 h-4" />
                        <span>Send OTP</span>
                      </>
                    )}
                  </button>
                </div>
              ) : (
                <form onSubmit={handleVerifyOtpSubmit} className="space-y-4">
                  <div className="space-y-1.5">
                    <label className="text-xs font-bold text-zinc-800 block">
                      Enter 6-Digit Email OTP
                    </label>
                    <div className="relative">
                      <input
                        type="text"
                        inputMode="numeric"
                        maxLength={6}
                        placeholder="000000"
                        value={otpCode}
                        onChange={(e) => setOtpCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
                        autoFocus
                        className="w-full pl-10 pr-4 py-2.5 rounded-md bg-white border border-zinc-300 text-sm tracking-[0.35em] text-center font-bold text-zinc-950 placeholder-zinc-300 focus:outline-none focus:ring-2 focus:ring-red-600/15 focus:border-red-600 transition-colors font-mono"
                      />
                      <KeyRound className="w-4 h-4 text-zinc-400 absolute left-3.5 top-3 pointer-events-none" />
                    </div>
                    <p className="text-[11px] text-zinc-500">
                      OTP valid for 10 minutes (max 5 attempts).
                    </p>
                  </div>

                  <button
                    type="submit"
                    disabled={isLoading || otpCode.replace(/\D/g, '').length !== 6}
                    className="w-full py-2.5 rounded-md bg-red-600 hover:bg-red-700 disabled:opacity-50 text-white font-bold text-xs flex items-center justify-center gap-2 transition-colors"
                  >
                    {isLoading ? (
                      <div className="w-4 h-4 border-2 border-white/25 border-t-white rounded-full animate-spin" />
                    ) : (
                      <>
                        <span>Verify OTP &amp; Unlock Portal</span>
                        <ArrowRight className="w-4 h-4" />
                      </>
                    )}
                  </button>

                  <button
                    type="button"
                    onClick={handleSendOtpClick}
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

          <p className="text-[11px] text-zinc-500 text-center">
            Protected by 6-digit email OTP &amp; signed 12h HMAC sessions
          </p>
        </div>
      </div>
    </div>
  );
}
