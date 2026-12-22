'use client';

import React, { useEffect, useState } from 'react';

export function useEbookCountdown(timerMinutes = 15): number {
  const durationSec = Math.max(60, Math.round((timerMinutes || 15) * 60));
  const [secondsLeft, setSecondsLeft] = useState(durationSec);

  useEffect(() => {
    const storageKey = `vaultzet_ebook_deadline_${timerMinutes}`;

    const resolveRemaining = () => {
      try {
        const now = Date.now();
        const saved = sessionStorage.getItem(storageKey);
        let deadline = saved ? Number(saved) : 0;
        if (!Number.isFinite(deadline) || deadline <= now) {
          deadline = now + durationSec * 1000;
          sessionStorage.setItem(storageKey, String(deadline));
        }
        return Math.max(1, Math.ceil((deadline - now) / 1000));
      } catch {
        return durationSec;
      }
    };

    setSecondsLeft(resolveRemaining());
    const id = setInterval(() => {
      setSecondsLeft((prev) => {
        if (prev <= 1) {
          try {
            const nextDeadline = Date.now() + durationSec * 1000;
            sessionStorage.setItem(storageKey, String(nextDeadline));
          } catch {}
          return durationSec;
        }
        return prev - 1;
      });
    }, 1000);

    return () => clearInterval(id);
  }, [durationSec, timerMinutes]);

  return secondsLeft;
}

export function formatMinutesSeconds(totalSec: number): { mins: string; secs: string } {
  const safe = Math.max(0, Math.floor(totalSec));
  const m = Math.floor(safe / 60);
  const s = safe % 60;
  return {
    mins: String(m),
    secs: String(s).padStart(2, '0'),
  };
}

function WatchDialIcon() {
  return (
    <svg
      viewBox="0 0 36 44"
      className="w-6 h-7 sm:w-7 sm:h-8 shrink-0"
      aria-hidden="true"
    >
      {/* Top & bottom leather watch straps */}
      <rect x="11" y="1" width="14" height="8" rx="2" fill="#8B5A2B" />
      <rect x="11" y="35" width="14" height="8" rx="2" fill="#8B5A2B" />
      {/* Bezel & white dial */}
      <circle cx="18" cy="22" r="13.5" fill="#CBD5E1" stroke="#64748B" strokeWidth="1.5" />
      <circle cx="18" cy="22" r="11" fill="#FFFFFF" />
      {/* Quarter tick dots */}
      <circle cx="18" cy="13" r="0.9" fill="#0F172A" />
      <circle cx="27" cy="22" r="0.9" fill="#0F172A" />
      <circle cx="18" cy="31" r="0.9" fill="#0F172A" />
      <circle cx="9" cy="22" r="0.9" fill="#0F172A" />
      {/* Watch hands */}
      <line x1="18" y1="22" x2="18" y2="15.5" stroke="#0F172A" strokeWidth="1.7" strokeLinecap="round" />
      <line x1="18" y1="22" x2="23.5" y2="24" stroke="#DC2626" strokeWidth="1.4" strokeLinecap="round" />
      <circle cx="18" cy="22" r="1.4" fill="#0F172A" />
    </svg>
  );
}

interface EbookUrgencyCountdownProps {
  secondsLeft: number;
  compact?: boolean;
}

export default function EbookUrgencyCountdown({
  secondsLeft,
  compact = false,
}: EbookUrgencyCountdownProps) {
  const { mins, secs } = formatMinutesSeconds(secondsLeft);

  return (
    <div
      className={`bg-white/95 border border-sky-200 rounded-2xl shadow-xs text-center flex flex-col items-center justify-center ${
        compact ? 'px-4 py-4 space-y-2.5' : 'px-5 py-6 sm:py-7 space-y-3.5'
      }`}
    >
      {/* Large Ultra-Bold Display Countdown Clock */}
      <div
        aria-live="off"
        className={`font-black text-[#090D16] tabular-nums leading-none tracking-tight select-none ${
          compact ? 'text-4xl sm:text-5xl' : 'text-5xl sm:text-6xl'
        }`}
      >
        <span>{mins}</span>
        <span className="mx-1 text-[#0284C7]">:</span>
        <span>{secs}</span>
      </div>

      {/* Black Rounded-Full Pill: << Watch LIMITED TIME OFFER Watch >> */}
      <div
        className={`rounded-full bg-[#090D16] inline-flex items-center justify-center shadow-sm max-w-full ${
          compact ? 'px-3.5 py-1.5 gap-2' : 'px-4 sm:px-6 py-2 gap-2.5 sm:gap-3.5'
        }`}
      >
        <span
          className={`ebook-chevron-pulse font-black text-[#22C55E] tracking-tighter select-none underline decoration-2 underline-offset-4 ${
            compact ? 'text-sm sm:text-base' : 'text-base sm:text-xl'
          }`}
        >
          &laquo;
        </span>

        <WatchDialIcon />

        <div
          className={`font-black uppercase tracking-wide flex items-center gap-1.5 whitespace-nowrap ${
            compact ? 'text-xs sm:text-sm' : 'text-sm sm:text-xl'
          }`}
        >
          <span className="text-[#EF4444] underline decoration-[#EF4444] decoration-2 underline-offset-4">
            LIMITED
          </span>
          <span className="text-[#FACC15] underline decoration-[#FACC15] decoration-2 underline-offset-4">
            TIME
          </span>
          <span className="text-[#EF4444] underline decoration-[#EF4444] decoration-2 underline-offset-4">
            OFFER
          </span>
        </div>

        <WatchDialIcon />

        <span
          className={`ebook-chevron-pulse font-black text-[#22C55E] tracking-tighter select-none underline decoration-2 underline-offset-4 ${
            compact ? 'text-sm sm:text-base' : 'text-base sm:text-xl'
          }`}
        >
          &raquo;
        </span>
      </div>
    </div>
  );
}
