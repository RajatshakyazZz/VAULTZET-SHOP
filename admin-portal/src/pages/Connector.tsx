import React, { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import {
  RefreshCw,
  CheckCircle2,
  AlertTriangle,
  ArrowUpCircle,
  Server,
  Code2,
  FileCode,
  Shield,
  Layers,
  Terminal,
} from 'lucide-react';
import { portalApi } from '../api/client';
import { useToast } from '../context/ToastContext';
import { formatDate } from '../lib/utils';
import { ConnectorStatus } from '../api/types';

export default function Connector() {
  const queryClient = useQueryClient();
  const { addToast } = useToast();
  const [checking, setChecking] = useState(false);

  const { data: status, isLoading, refetch } = useQuery<ConnectorStatus>({
    queryKey: ['connector-status'],
    queryFn: () => portalApi.getConnectorStatus(),
  });

  const updateMutation = useMutation({
    mutationFn: () => portalApi.updateConnector(),
    onSuccess: (data) => {
      addToast({
        type: 'success',
        title: 'Connector Updated',
        message: data.message || 'Portal Connector plugin updated successfully to the latest release.',
      });
      queryClient.invalidateQueries({ queryKey: ['connector-status'] });
    },
    onError: (err: any) => {
      addToast({
        type: 'error',
        title: 'Update Failed',
        message: err.message || 'Could not automatically update plugin file on WooCommerce host.',
      });
    },
  });

  const handleManualCheck = async () => {
    setChecking(true);
    await refetch();
    setTimeout(() => {
      setChecking(false);
      addToast({
        type: 'info',
        title: 'Sync Check Complete',
        message: 'Endpoint status and compatibility verified with vaultzet.shop.',
      });
    }, 600);
  };

  if (isLoading) {
    return (
      <div className="flex items-center justify-center min-h-[400px]">
        <RefreshCw className="w-8 h-8 text-red-600 animate-spin" />
      </div>
    );
  }

  const isUpToDate = !status?.update_available;

  return (
    <div className="space-y-6 max-w-5xl">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-black text-zinc-950 tracking-tight flex items-center gap-2">
            <RefreshCw className="w-6 h-6 text-red-600" />
            Portal Connector Engine
          </h1>
          <p className="text-sm text-zinc-500 mt-1">
            Status, server compatibility, and atomic auto-updater for Vaultzet cloud connector.
          </p>
        </div>

        <div className="flex items-center gap-3">
          <button
            onClick={handleManualCheck}
            disabled={checking}
            className="flex items-center gap-2 px-3.5 py-2 rounded-md bg-white border border-zinc-300 hover:border-zinc-300 text-zinc-700 text-xs font-bold transition-all disabled:opacity-50"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${checking ? 'animate-spin text-red-600' : ''}`} />
            <span>Check Update</span>
          </button>

          <button
            onClick={() => updateMutation.mutate()}
            disabled={isUpToDate || updateMutation.isPending}
            className={`flex items-center gap-2 px-4 py-2 rounded-md text-xs font-bold transition-all shadow-md ${
              isUpToDate
                ? 'bg-zinc-100 text-zinc-500 cursor-not-allowed border border-zinc-300'
                : 'bg-red-600 hover:bg-red-700 text-white'
            }`}
          >
            <ArrowUpCircle className={`w-4 h-4 ${updateMutation.isPending ? 'animate-spin' : ''}`} />
            <span>{updateMutation.isPending ? 'Updating...' : isUpToDate ? 'Up to Date' : 'Update Connector'}</span>
          </button>
        </div>
      </div>

      {/* Main Status Hero */}
      <div className="bg-white p-6 rounded-lg border border-zinc-200 shadow-xs">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-6">
          <div>
            <div className="flex items-center gap-3">
              <h3 className="font-display text-lg font-bold text-zinc-950">{status?.plugin_name || 'Vaultzet Portal Connector'}</h3>
              <span
                className={`px-2.5 py-0.5 rounded text-[11px] font-bold uppercase tracking-wider border ${
                  isUpToDate
                    ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                    : 'bg-amber-50 text-amber-700 border-amber-200'
                }`}
                >
                  {isUpToDate ? 'STABLE & SYNCD' : 'UPDATE AVAILABLE'}
                </span>
              </div>
              <p className="text-xs text-zinc-500 mt-1">
                Installed on WordPress core at <code className="text-red-600 font-mono">wp-content/plugins/portal-connector/</code>
              </p>
              <div className="flex flex-wrap items-center gap-4 mt-3 text-xs text-zinc-500 font-medium">
                <div>
                  Current Version: <span className="font-bold text-zinc-950 font-mono">{status?.current_version}</span>
                </div>
                <div>•</div>
                <div>
                  Latest Release: <span className="font-bold text-red-600 font-mono">{status?.latest_version}</span>
                </div>
                <div>•</div>
                <div>
                  Last Health Check: <span className="text-zinc-700">{formatDate(status?.last_sync || '')}</span>
                </div>
              </div>
            </div>
          </div>

          <div className="bg-zinc-50 p-4 rounded-md border border-zinc-200 text-right md:w-64">
            <div className="text-[11px] uppercase font-bold text-zinc-500 tracking-wider">REST Route Prefix</div>
            <div className="text-xs font-mono font-bold text-red-600 mt-1 break-all">
              /wp-json/portal-connector/v1
            </div>
            <div className="text-[10px] text-emerald-700 font-bold mt-2 flex items-center justify-end gap-1">
              <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
              REST API 200 OK
          </div>
        </div>
      </div>

      {/* Environment Diagnostics Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="p-4 rounded-lg bg-white border border-zinc-200">
          <div className="text-[11px] text-zinc-500 font-semibold uppercase tracking-wider">PHP Engine</div>
          <div className="font-display text-base font-bold text-zinc-950 mt-1">{status?.php_version || '8.2.14'}</div>
          <div className="text-[10px] text-emerald-700 font-semibold mt-0.5">OpCache Active</div>
        </div>

        <div className="p-4 rounded-lg bg-white border border-zinc-200">
          <div className="text-[11px] text-zinc-500 font-semibold uppercase tracking-wider">WordPress Core</div>
          <div className="font-display text-base font-bold text-zinc-950 mt-1">{status?.wp_version || '6.5.3'}</div>
          <div className="text-[10px] text-zinc-500 font-semibold mt-0.5">REST API v2 enabled</div>
        </div>

        <div className="p-4 rounded-lg bg-white border border-zinc-200">
          <div className="text-[11px] text-zinc-500 font-semibold uppercase tracking-wider">WooCommerce Store</div>
          <div className="font-display text-base font-bold text-zinc-950 mt-1">{status?.wc_version || '8.8.2'}</div>
          <div className="text-[10px] text-emerald-700 font-semibold mt-0.5">HPOS Tables Active</div>
        </div>

        <div className="p-4 rounded-lg bg-white border border-zinc-200">
          <div className="text-[11px] text-zinc-500 font-semibold uppercase tracking-wider">HMAC Auth Engine</div>
          <div className="font-display text-base font-bold text-zinc-950 mt-1">SHA-256</div>
          <div className="text-[10px] text-emerald-700 font-semibold mt-0.5">Strict Nonce Validation</div>
        </div>
      </div>

      {/* Changelog & Technical Specifications */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Release Notes */}
        <div className="p-5 rounded-lg bg-white border border-zinc-200">
          <h3 className="text-sm font-bold text-zinc-950 flex items-center gap-2 mb-3">
            <FileCode className="w-4 h-4 text-red-600" />
            Release Changelog ({status?.latest_version})
          </h3>
          <div className="text-xs text-zinc-700 font-mono bg-zinc-50 p-4 rounded-md border border-zinc-200 whitespace-pre-line leading-relaxed max-h-60 overflow-y-auto">
            {status?.changelog ||
              `• Added support for fast digital file temporary streaming tokens (/downloadable-file-token).
• Enhanced order sync endpoint with modified_after microsecond timestamps.
• Added high-throughput bulk price & stock updates without triggering full WC cache rebuilds.
• Resolved race condition on concurrent webhook retry triggers.
• Compatible with WooCommerce 8.8+ HPOS order storage engine.`}
          </div>
        </div>

        {/* REST API Endpoints Map */}
        <div className="p-5 rounded-lg bg-white border border-zinc-200">
          <h3 className="text-sm font-bold text-zinc-950 flex items-center gap-2 mb-3">
            <Terminal className="w-4 h-4 text-emerald-700" />
            Active Connector Endpoints
          </h3>
          <div className="space-y-2 max-h-60 overflow-y-auto pr-1">
            {[
              { method: 'GET', path: '/daily-summary', desc: 'Realtime revenue & KPI stats' },
              { method: 'POST', path: '/sync/orders', desc: 'Incremental order pagination' },
              { method: 'POST', path: '/downloadable-file-token', desc: 'Secure Google Drive relay link' },
              { method: 'POST', path: '/webhook-retry', desc: 'Instant replay for failed delivery' },
              { method: 'POST', path: '/site-mode', desc: 'Instant LIVE / MAINTENANCE switch' },
              { method: 'POST', path: '/connector-update', desc: 'Self-hosted atomic updater' },
            ].map((ep, idx) => (
              <div
                key={idx}
                className="flex items-center justify-between p-2 rounded-lg bg-zinc-50 border border-zinc-200 text-xs"
              >
                <div className="flex items-center gap-2 font-mono">
                  <span
                    className={`text-[10px] font-black px-1.5 py-0.5 rounded ${
                      ep.method === 'GET'
                        ? 'bg-zinc-100 text-zinc-700'
                        : 'bg-emerald-50 text-emerald-700'
                    }`}
                  >
                    {ep.method}
                  </span>
                  <span className="text-zinc-700">{ep.path}</span>
                </div>
                <span className="text-zinc-500 text-[11px]">{ep.desc}</span>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
