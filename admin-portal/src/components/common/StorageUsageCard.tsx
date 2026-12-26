import React, { useCallback, useEffect, useState } from 'react';
import { HardDrive, RefreshCw, Image as ImageIcon, Film, AlertTriangle } from 'lucide-react';
import {
  checkHostingerStorageStatus,
  STORE_QUOTA_BYTES,
  type HostingerStorageStatus,
} from '../../lib/hostingerMedia';

function formatBytes(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return '0 MB';
  if (bytes >= 1024 * 1024 * 1024) return `${(bytes / (1024 * 1024 * 1024)).toFixed(2)} GB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export default function StorageUsageCard({ compact = false }: { compact?: boolean }) {
  const [status, setStatus] = useState<HostingerStorageStatus | null>(null);
  const [loading, setLoading] = useState(true);

  const loadStats = useCallback(async () => {
    setLoading(true);
    try {
      const res = await checkHostingerStorageStatus();
      setStatus(res);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadStats();
    const onUpdated = () => {
      loadStats();
    };
    window.addEventListener('storage:updated', onUpdated);
    return () => window.removeEventListener('storage:updated', onUpdated);
  }, [loadStats]);

  const usedBytes = Number(status?.usedBytes || 0);
  const quotaBytes = Number(status?.quotaBytes || STORE_QUOTA_BYTES);
  const remainingBytes = Math.max(0, quotaBytes - usedBytes);
  const usedPercent = Math.min(
    100,
    Math.max(0, Number(status?.usedPercent ?? (quotaBytes > 0 ? (usedBytes / quotaBytes) * 100 : 0)))
  );

  const barColor =
    usedPercent >= 90
      ? 'bg-red-600'
      : usedPercent >= 75
        ? 'bg-amber-500'
        : 'bg-emerald-500';

  const percentBadge =
    usedPercent >= 90
      ? 'bg-red-50 text-red-700 border-red-200'
      : usedPercent >= 75
        ? 'bg-amber-50 text-amber-700 border-amber-200'
        : 'bg-emerald-50 text-emerald-700 border-emerald-200';

  return (
    <div className="p-4 sm:p-5 rounded-lg bg-white border border-zinc-200 shadow-sm space-y-3.5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2.5">
          <div className="w-8 h-8 rounded-md bg-zinc-950 text-white flex items-center justify-center shrink-0">
            <HardDrive className="w-4 h-4 text-red-400" />
          </div>
          <div>
            <div className="flex items-center gap-2 flex-wrap">
              <h3 className="text-xs sm:text-sm font-black text-zinc-950">Store Media Storage</h3>
              <span className="px-2 py-0.5 rounded bg-zinc-100 border border-zinc-200 text-[10px] font-bold text-zinc-600">
                10MB img / 100MB vid
              </span>
              <span className={`px-2 py-0.5 rounded border text-[10px] font-extrabold ${percentBadge}`}>
                {usedPercent.toFixed(1)}% Used
              </span>
            </div>
            <p className="text-[11px] text-zinc-500 font-medium">
              {status?.connected
                ? `${formatBytes(usedBytes)} used · ${formatBytes(remainingBytes)} free of 5 GB`
                : status?.configured === false
                  ? 'Storage bridge not configured yet (5 GB hard cap enforced)'
                  : status?.error || 'Checking Hostinger media storage...'}
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={loadStats}
          disabled={loading}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md bg-zinc-50 hover:bg-zinc-100 border border-zinc-200 text-[11px] font-bold text-zinc-700 transition-colors disabled:opacity-60"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
          <span>Refresh</span>
        </button>
      </div>

      {/* Quota Progress Bar */}
      <div className="w-full h-2.5 rounded-full bg-zinc-100 overflow-hidden border border-zinc-200">
        <div
          className={`h-full transition-all duration-500 ${barColor}`}
          style={{ width: `${Math.max(usedPercent, usedBytes > 0 ? 1.5 : 0)}%` }}
        />
      </div>

      {/* Breakdown Row */}
      {!compact && (
        <div className="grid grid-cols-3 gap-2.5 text-[11px]">
          <div className="p-2.5 rounded-md bg-zinc-50 border border-zinc-200 flex items-center gap-2">
            <ImageIcon className="w-3.5 h-3.5 text-zinc-500 shrink-0" />
            <div className="min-w-0">
              <div className="text-zinc-500 font-medium truncate">Images ({status?.imageCount ?? 0})</div>
              <div className="font-bold text-zinc-900">{formatBytes(status?.imageBytes || 0)}</div>
            </div>
          </div>
          <div className="p-2.5 rounded-md bg-zinc-50 border border-zinc-200 flex items-center gap-2">
            <Film className="w-3.5 h-3.5 text-zinc-500 shrink-0" />
            <div className="min-w-0">
              <div className="text-zinc-500 font-medium truncate">Videos / GIF ({status?.videoCount ?? 0})</div>
              <div className="font-bold text-zinc-900">{formatBytes(status?.videoBytes || 0)}</div>
            </div>
          </div>
          <div className="p-2.5 rounded-md bg-zinc-50 border border-zinc-200 flex items-center gap-2">
            <HardDrive className="w-3.5 h-3.5 text-zinc-500 shrink-0" />
            <div className="min-w-0">
              <div className="text-zinc-500 font-medium truncate">Total Files</div>
              <div className="font-bold text-zinc-900">{status?.fileCount ?? 0}</div>
            </div>
          </div>
        </div>
      )}

      {/* Warning Banner at >=85% / 100% */}
      {usedPercent >= 85 && (
        <div
          className={`p-2.5 rounded-md border flex items-center gap-2 text-[11px] font-bold ${
            usedPercent >= 100 || status?.limitReached
              ? 'bg-red-50 border-red-200 text-red-700'
              : 'bg-amber-50 border-amber-200 text-amber-800'
          }`}
        >
          <AlertTriangle className="w-4 h-4 shrink-0" />
          <span>
            {usedPercent >= 100 || status?.limitReached
              ? 'Storage quota FULL (5 GB reached). Delete unused product media before uploading new files.'
              : `Storage is at ${usedPercent.toFixed(1)}% capacity. Consider removing unused previews soon.`}
          </span>
        </div>
      )}
    </div>
  );
}
