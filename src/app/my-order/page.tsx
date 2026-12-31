'use client';

import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import {
  Mail,
  KeyRound,
  FolderOpen,
  Download,
  ShieldCheck,
  CheckCircle2,
  ArrowRight,
  Sparkles,
  Loader2,
  AlertCircle,
  Play,
} from 'lucide-react';
import { hasIncludedResellRights } from '@/lib/bundleResolver';
import { classifyOrderItemFiles } from '@/lib/skillFileUrl';

export default function MyOrdersPage() {
  const [email, setEmail] = useState('');
  const [otp, setOtp] = useState('');
  const [step, setStep] = useState<'email' | 'otp' | 'orders'>('email');
  const [orders, setOrders] = useState<any[]>([]);
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [infoMsg, setInfoMsg] = useState('');
  const [resendCooldown, setResendCooldown] = useState(0);

  // Auto-load purchased orders saved strictly on this buyer's own browser
  useEffect(() => {
    if (typeof window === 'undefined') return;
    try {
      const purchasedRaw = localStorage.getItem('vaultzet_purchased_orders');
      const ordersRaw = localStorage.getItem('vaultzet_orders');
      let combined: any[] = [];

      if (purchasedRaw) {
        const parsed = JSON.parse(purchasedRaw);
        if (Array.isArray(parsed) && parsed.length > 0) {
          combined = [...combined, ...parsed];
        }
      }

      if (ordersRaw) {
        const parsed = JSON.parse(ordersRaw);
        if (Array.isArray(parsed) && parsed.length > 0) {
          parsed.forEach((o: any) => {
            const oNum = o.orderNumber || o.order_number || o.id;
            if (!combined.some((c: any) => (c.orderNumber || c.order_id || c.id) === oNum)) {
              combined.push(o);
            }
          });
        }
      }

      if (combined.length > 0) {
        setOrders(combined);
        setStep('orders');
        const firstEmail = combined[0]?.customer?.email || '';
        if (firstEmail) setEmail(firstEmail);
      }
    } catch (e) {
      console.warn('Error reading local orders:', e);
    }
  }, []);

  useEffect(() => {
    if (resendCooldown <= 0) return;
    const timer = setTimeout(() => setResendCooldown((prev) => Math.max(0, prev - 1)), 1000);
    return () => clearTimeout(timer);
  }, [resendCooldown]);

  const requestOtpCode = async () => {
    const cleanEmail = email.trim().toLowerCase();
    if (!cleanEmail) return;
    setLoading(true);
    setErrorMsg('');
    setInfoMsg('');
    try {
      const res = await fetch('/api/my-order/request-otp', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: cleanEmail }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data.success) {
        setErrorMsg(data.error || 'Could not send OTP to that email address.');
        return;
      }
      setEmail(cleanEmail);
      setOtp('');
      setStep('otp');
      setResendCooldown(30);
      setInfoMsg(`A 6-digit verification code has been emailed to ${cleanEmail}. Check your inbox or spam folder.`);
    } catch {
      setErrorMsg('Network error while sending OTP. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  const handleSendOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    await requestOtpCode();
  };

  const handleVerifyOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanOtp = otp.trim();
    if (!/^\d{6}$/.test(cleanOtp)) {
      setErrorMsg('Please enter the 6-digit OTP code from your email.');
      return;
    }

    setLoading(true);
    setErrorMsg('');
    try {
      const res = await fetch('/api/my-order/verify-otp', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: email.trim().toLowerCase(), otp: cleanOtp }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data.success) {
        setErrorMsg(data.error || 'Invalid or expired verification code.');
        return;
      }

      const verifiedOrders = Array.isArray(data.orders) ? data.orders : [];
      setOrders(verifiedOrders);
      setStep('orders');
    } catch {
      setErrorMsg('Network error while verifying code. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="py-12 sm:py-20 bg-transparent">
      <div className="max-w-3xl mx-auto px-4 sm:px-6 lg:px-8 space-y-8">
        
        {/* Header */}
        <div className="text-center space-y-3">
          <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-red-50 border border-red-200/60 text-red-900 text-xs font-black uppercase tracking-wider">
            <KeyRound className="w-3.5 h-3.5 text-red-600" />
            Customer Download Portal
          </div>
          <h1 className="text-3xl sm:text-4xl font-black text-slate-950 tracking-tight">
            My Orders &amp; Downloads
          </h1>
          <p className="text-sm text-slate-600 font-medium max-w-md mx-auto">
            Access your purchased reels bundles anytime without creating or remembering passwords.
          </p>

          <div className="flex items-center justify-center gap-4 text-xs font-bold text-slate-500 pt-1">
            <span>✓ Instant Local Access</span>
            <span>•</span>
            <span>✓ No Password Needed</span>
            <span>•</span>
            <span>✓ Private Cloud Links</span>
          </div>
        </div>

        {/* Step 1: Input Email */}
        {step === 'email' && (
          <div className="bg-white rounded-3xl p-8 sm:p-10 border border-slate-200 shadow-xl max-w-md mx-auto space-y-5">
            <div className="w-12 h-12 rounded-2xl bg-red-50 text-red-700 border border-red-200/60 flex items-center justify-center">
              <Mail className="w-6 h-6" />
            </div>

            <div className="space-y-1">
              <h2 className="text-xl font-black text-slate-950">Enter Purchase Email</h2>
              <p className="text-xs text-slate-500">
                Enter the email address you entered during checkout to view your past purchases.
              </p>
            </div>

            <form onSubmit={handleSendOtp} className="space-y-4">
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  Email Address
                </label>
                <input
                  type="email"
                  required
                  autoComplete="email"
                  placeholder="e.g. you@gmail.com"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="w-full px-4 py-3 rounded-xl border border-slate-200 text-base sm:text-sm focus:outline-none focus:ring-2 focus:ring-red-500/30 focus:border-red-500"
                />
              </div>

              {errorMsg && (
                <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-xs font-bold text-red-700 flex items-start gap-2">
                  <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                  <span>{errorMsg}</span>
                </div>
              )}

              <button
                type="submit"
                disabled={loading}
                className="w-full py-3.5 px-4 rounded-xl bg-gradient-to-r from-red-600 via-rose-600 to-red-600 hover:from-red-700 hover:to-rose-700 disabled:opacity-60 text-white font-black text-sm flex items-center justify-center gap-2 shadow-md shadow-red-500/25 cursor-pointer"
              >
                {loading ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    <span>Sending OTP...</span>
                  </>
                ) : (
                  <>
                    <span>Send Verification Code</span>
                    <ArrowRight className="w-4 h-4" />
                  </>
                )}
              </button>
            </form>
          </div>
        )}

        {/* Step 2: Verify OTP */}
        {step === 'otp' && (
          <div className="bg-white rounded-3xl p-8 sm:p-10 border border-slate-200 shadow-xl max-w-md mx-auto space-y-5 animate-in fade-in">
            <div className="w-12 h-12 rounded-2xl bg-red-50 text-red-700 border border-red-200/60 flex items-center justify-center">
              <KeyRound className="w-6 h-6" />
            </div>

            <div className="space-y-1">
              <h2 className="text-xl font-black text-slate-950">Enter Verification Code</h2>
              <p className="text-xs text-slate-500">
                {infoMsg || (
                  <>
                    We sent a 6-digit verification code to <strong className="text-slate-800">{email}</strong>.
                  </>
                )}
              </p>
            </div>

            <form onSubmit={handleVerifyOtp} className="space-y-4">
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  6-Digit OTP Code
                </label>
                <input
                  type="text"
                  inputMode="numeric"
                  autoComplete="one-time-code"
                  required
                  maxLength={6}
                  placeholder="6-digit code"
                  value={otp}
                  onChange={(e) => setOtp(e.target.value.replace(/\D/g, '').slice(0, 6))}
                  className="w-full text-center tracking-widest text-xl font-black px-4 py-3 rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-red-500/30 focus:border-red-500"
                />
              </div>

              {errorMsg && (
                <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-xs font-bold text-red-700 flex items-start gap-2">
                  <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                  <span>{errorMsg}</span>
                </div>
              )}

              <button
                type="submit"
                disabled={loading}
                className="w-full py-3.5 px-4 rounded-xl bg-gradient-to-r from-red-600 via-rose-600 to-red-600 hover:from-red-700 hover:to-rose-700 disabled:opacity-60 text-white font-black text-sm shadow-md shadow-red-500/25 flex items-center justify-center gap-2 cursor-pointer"
              >
                {loading ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    <span>Verifying...</span>
                  </>
                ) : (
                  <span>Verify &amp; Access Downloads →</span>
                )}
              </button>

              <div className="flex items-center justify-between pt-1">
                <button
                  type="button"
                  disabled={loading || resendCooldown > 0}
                  onClick={requestOtpCode}
                  className="text-xs font-bold text-red-600 hover:text-red-700 disabled:text-slate-400 cursor-pointer"
                >
                  {resendCooldown > 0 ? `Resend in ${resendCooldown}s` : 'Resend OTP'}
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setErrorMsg('');
                    setStep('email');
                  }}
                  className="text-xs font-bold text-slate-500 hover:text-slate-700 cursor-pointer"
                >
                  Change Email Address
                </button>
              </div>
            </form>
          </div>
        )}

        {/* Step 3: Orders List */}
        {step === 'orders' && (
          <div className="bg-white rounded-3xl p-6 sm:p-10 border border-slate-200 shadow-xl space-y-6 animate-in fade-in">
            <div className="flex items-center justify-between pb-4 border-b border-slate-100 flex-wrap gap-2">
              <div>
                <h2 className="text-xl font-black text-slate-950">Your Purchased Bundles</h2>
                <p className="text-xs text-slate-500">
                  {email ? `Orders for ${email}` : 'Instant download access granted for your purchased bundles.'}
                </p>
              </div>
              <button
                onClick={() => setStep('email')}
                className="text-xs font-bold text-red-600 hover:underline"
              >
                {email ? 'Search Other Email' : 'Enter Email to Restore'}
              </button>
            </div>

            {orders.length === 0 ? (
              <div className="text-center py-12 space-y-3">
                <FolderOpen className="w-12 h-12 text-slate-300 mx-auto" />
                <h3 className="text-base font-bold text-slate-800">No Past Orders Found</h3>
                <p className="text-xs text-slate-500 max-w-sm mx-auto">
                  We could not locate past purchases on this device. Click above to look up orders via your checkout email.
                </p>
                <Link
                  href="/shop"
                  className="inline-block px-5 py-2.5 rounded-full bg-gradient-to-r from-red-600 via-rose-600 to-red-600 hover:from-red-700 hover:to-rose-700 text-white text-xs font-bold shadow-md shadow-red-500/20"
                >
                  Browse Bundles
                </Link>
              </div>
            ) : (
              <div className="space-y-6">
                {orders.map((ord: any, idx: number) => {
                  const orderId = ord.orderNumber || ord.orderId || ord.order_id || ord.id || 'Order';
                  const dateStr = ord.date_created || ord.date || ord.createdAt || '';
                  const formattedDate = dateStr ? new Date(dateStr).toLocaleDateString() : 'Recent';

                  return (
                    <div
                      key={idx}
                      className="p-5 rounded-2xl bg-slate-50 border border-slate-200 space-y-4"
                    >
                      <div className="flex items-center justify-between text-xs font-bold pb-3 border-b border-slate-200/80">
                        <div>
                          Order: <span className="text-red-700 font-black">{orderId}</span>
                        </div>
                        <div className="text-slate-400 font-medium">
                          {formattedDate}
                        </div>
                      </div>

                      <div className="space-y-3">
                        {ord.items?.map((item: any, i: number) => {
                          const classified = classifyOrderItemFiles(item);
                          const totalCount =
                            classified.skillFiles.length +
                            classified.tutorialFiles.length +
                            classified.otherFiles.length;

                          return (
                            <div
                              key={i}
                              className="bg-white p-3.5 rounded-xl border border-slate-200/60 space-y-2.5"
                            >
                              <div className="flex items-center justify-between gap-3 border-b border-slate-100 pb-2">
                                <div>
                                  <h4 className="font-bold text-xs sm:text-sm text-slate-950">
                                    {item.title || item.name}
                                  </h4>
                                  <span className="text-[11px] text-slate-400 font-semibold">
                                    License: {hasIncludedResellRights(item) ? 'Reseller Rights Included' : 'Personal Use'}
                                  </span>
                                </div>
                                {totalCount > 1 && (
                                  <span className="text-[10px] font-bold text-red-900 bg-red-50 px-2 py-0.5 rounded-full border border-red-200 shrink-0">
                                    {classified.hasDirectSkillFile
                                      ? `${totalCount} Links Ready`
                                      : `${totalCount} Drive Files`}
                                  </span>
                                )}
                              </div>

                              <div className="space-y-2">
                                {/* Direct Skill File Downloads */}
                                {classified.skillFiles.map((f, fIdx) => (
                                  <div
                                    key={`skill-${f.id || fIdx}`}
                                    className="flex items-center justify-between p-2.5 rounded-lg bg-emerald-50/60 border border-emerald-200/80 gap-3"
                                  >
                                    <div className="flex items-center gap-2 min-w-0">
                                      <Download className="w-4 h-4 text-emerald-600 shrink-0" />
                                      <div className="min-w-0">
                                        <span className="text-xs font-bold text-slate-950 truncate block">
                                          {f.name || `Skill File #${fIdx + 1}`}
                                        </span>
                                        <span className="text-[10px] font-bold text-amber-800 block">
                                          ⚠️ DO NOT extract / unzip after download
                                        </span>
                                      </div>
                                    </div>
                                    <a
                                      href={f.file_url}
                                      download=""
                                      className="px-3.5 py-1.5 rounded-lg bg-gradient-to-r from-red-600 to-rose-600 hover:from-red-700 hover:to-rose-700 text-white text-[11px] font-bold flex items-center gap-1.5 shadow-sm shrink-0"
                                    >
                                      <Download className="w-3 h-3" />
                                      <span>Download Skill</span>
                                    </a>
                                  </div>
                                ))}

                                {/* Separate Video Tutorial Links */}
                                {classified.tutorialFiles.map((tf, tIdx) => (
                                  <div
                                    key={`tut-${tf.id || tIdx}`}
                                    className="flex items-center justify-between p-2.5 rounded-lg bg-indigo-50/60 border border-indigo-200/80 gap-3"
                                  >
                                    <div className="flex items-center gap-2 min-w-0">
                                      <Play className="w-4 h-4 text-indigo-600 fill-current shrink-0" />
                                      <div className="min-w-0">
                                        <span className="text-xs font-bold text-indigo-950 truncate block">
                                          {tf.name || 'Setup Video Tutorial'}
                                        </span>
                                        <span className="text-[10px] font-semibold text-indigo-700 block">
                                          🎬 Step-by-step setup guide
                                        </span>
                                      </div>
                                    </div>
                                    <a
                                      href={tf.file_url}
                                      target="_blank"
                                      rel="noopener noreferrer"
                                      className="px-3.5 py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-[11px] font-bold flex items-center gap-1.5 shadow-sm shrink-0"
                                    >
                                      <Play className="w-3 h-3 fill-current" />
                                      <span>Watch Tutorial</span>
                                    </a>
                                  </div>
                                ))}

                                {/* Standard Google Drive Bundle Files */}
                                {classified.otherFiles.map((f, fIdx) => (
                                  <div
                                    key={`other-${f.id || fIdx}`}
                                    className="flex items-center justify-between p-2 rounded-lg bg-slate-50/70 border border-slate-200/40 gap-3"
                                  >
                                    <div className="flex items-center gap-2 min-w-0">
                                      <FolderOpen className="w-3.5 h-3.5 text-red-600 shrink-0" />
                                      <span className="text-xs font-semibold text-slate-950 truncate block">
                                        {f.name || `Drive Part #${fIdx + 1}`}
                                      </span>
                                    </div>
                                    <a
                                      href={f.file_url}
                                      target="_blank"
                                      rel="noopener noreferrer"
                                      className="px-3.5 py-1.5 rounded-lg bg-gradient-to-r from-red-600 to-rose-600 hover:from-red-700 hover:to-rose-700 text-white text-[11px] font-bold flex items-center gap-1.5 shadow-sm shrink-0"
                                    >
                                      <Download className="w-3 h-3" />
                                      <span>Download</span>
                                    </a>
                                  </div>
                                ))}
                              </div>
                            </div>
                          );
                        })}

                        {ord.hasBump && (
                          <div className="flex items-center justify-between bg-red-50/80 p-3.5 rounded-xl border border-red-200 gap-3">
                            <div>
                              <h4 className="font-bold text-xs sm:text-sm text-red-950">
                                ★ Bonus Pack: 1500+ Ultimate Twisted World &amp; Viral AI Reels
                              </h4>
                              <span className="text-[11px] text-red-700 font-semibold">
                                Order Bump Special Offer
                              </span>
                            </div>

                            <a
                              href="https://drive.google.com/drive/folders/bonus-pack-twisted-world"
                              target="_blank"
                              rel="noopener noreferrer"
                              className="px-4 py-2 rounded-xl bg-gradient-to-r from-red-600 to-rose-600 hover:from-red-700 hover:to-rose-700 text-white text-xs font-bold flex items-center gap-1.5 shadow-sm shrink-0"
                            >
                              <Download className="w-3.5 h-3.5" />
                              <span>Download</span>
                            </a>
                          </div>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}

      </div>
    </div>
  );
}
