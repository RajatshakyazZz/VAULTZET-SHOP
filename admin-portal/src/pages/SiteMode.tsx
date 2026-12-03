import React, { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Power, ShieldAlert, CheckCircle2, AlertOctagon, Save } from 'lucide-react';
import { portalApi } from '../api/client';
import { SiteModeConfig } from '../api/types';
import { useToast } from '../context/ToastContext';

export default function SiteMode() {
  const queryClient = useQueryClient();
  const { success, error, warning } = useToast();
  const [isConfirmOpen, setIsConfirmOpen] = useState(false);
  const [pendingMode, setPendingMode] = useState<'LIVE' | 'MAINTENANCE'>('LIVE');

  const { data: config, isLoading } = useQuery({
    queryKey: ['site-mode'],
    queryFn: () => portalApi.getSiteMode(),
  });

  const [message, setMessage] = useState(
    'We are updating our bundle catalog! Check back in 15 minutes.'
  );
  const [ips, setIps] = useState('103.112.44.18, 172.17.124.188');

  React.useEffect(() => {
    if (config) {
      setMessage(config.maintenance_message);
      setIps(config.bypass_ips.join(', '));
    }
  }, [config]);

  const mutation = useMutation({
    mutationFn: (updated: SiteModeConfig) => portalApi.setSiteMode(updated),
    onSuccess: (data) => {
      queryClient.setQueryData(['site-mode'], data);
      setIsConfirmOpen(false);
      if (data.mode === 'MAINTENANCE') {
        warning('Maintenance Mode Activated', 'Public access paused. Only whitelisted IPs can browse.');
      } else {
        success('Store is LIVE', 'vaultzet.shop is now open to all global visitors.');
      }
    },
    onError: () => error('Action Failed', 'Could not update site mode state.'),
  });

  const handleRequestToggle = (targetMode: 'LIVE' | 'MAINTENANCE') => {
    setPendingMode(targetMode);
    setIsConfirmOpen(true);
  };

  const handleConfirmToggle = () => {
    mutation.mutate({
      mode: pendingMode,
      maintenance_message: message,
      bypass_ips: ips.split(',').map((s) => s.trim()).filter(Boolean),
      last_updated: new Date().toISOString(),
    });
  };

  const isLive = config?.mode === 'LIVE';

  return (
    <div className="space-y-6">
      
      <div>
        <h1 className="text-2xl sm:text-3xl font-black text-zinc-950 tracking-tight">
          Site Mode & Maintenance Gate
        </h1>
        <p className="text-xs sm:text-sm text-zinc-500 font-medium mt-0.5">
          Safely switch between LIVE storefront traffic and MAINTENANCE emergency downtime.
        </p>
      </div>

      {/* Hero Mode Status Card */}
      <div
        className={`p-6 sm:p-8 rounded-lg border transition-all ${
          isLive
            ? 'bg-emerald-50 border-emerald-200'
            : 'bg-amber-50 border-amber-200'
        }`}
      >
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-6">
          <div className="flex items-center gap-4">
            <div
              className={`w-14 h-14 rounded-lg flex items-center justify-center text-xl font-black ${
                isLive
                  ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                  : 'bg-amber-50 text-amber-700 border border-amber-200'
              }`}
            >
              <Power className="w-7 h-7" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <span className="text-xs font-bold text-zinc-500 uppercase tracking-wider">
                  Current Status:
                </span>
                <span
                  className={`px-2.5 py-0.5 rounded text-xs font-black uppercase tracking-wider ${
                    isLive ? 'bg-emerald-600 text-white' : 'bg-amber-600 text-white'
                  }`}
                >
                  {config?.mode || 'LIVE'}
                </span>
              </div>
              <h2 className="text-xl sm:text-2xl font-black text-zinc-950 mt-1">
                {isLive ? 'Store is Accepting Orders & Customers' : 'Store is Under Maintenance'}
              </h2>
            </div>
          </div>

          <button
            onClick={() => handleRequestToggle(isLive ? 'MAINTENANCE' : 'LIVE')}
            className={`px-6 py-3 rounded-lg font-extrabold text-xs transition-all shadow-lg flex items-center justify-center gap-2 ${
              isLive
                ? 'bg-amber-600 hover:bg-amber-400 text-white'
                : 'bg-emerald-600 hover:bg-emerald-700 text-white'
            }`}
          >
            <Power className="w-4 h-4" />
            <span>{isLive ? 'Switch to MAINTENANCE Mode' : 'Switch to LIVE Mode'}</span>
          </button>
        </div>
      </div>

      {/* Settings Form */}
      <div className="p-6 rounded-lg bg-white border border-zinc-200 space-y-4">
        <h3 className="text-sm font-bold text-zinc-950">Maintenance Gate Configuration</h3>

        <div className="space-y-1">
          <label className="text-xs font-bold text-zinc-700 block">
            Downtime Banner Message (Shown to Customers)
          </label>
          <textarea
            rows={3}
            value={message}
            onChange={(e) => setMessage(e.target.value)}
            className="w-full p-3 rounded-md bg-zinc-50 border border-zinc-200 text-xs text-zinc-950 focus:outline-none focus:ring-2 focus:ring-red-600/20 font-medium"
          />
        </div>

        <div className="space-y-1">
          <label className="text-xs font-bold text-zinc-700 block">
            Whitelisted Admin IPs (Comma separated, can browse normally)
          </label>
          <input
            type="text"
            value={ips}
            onChange={(e) => setIps(e.target.value)}
            className="w-full px-3.5 py-2.5 rounded-md bg-zinc-50 border border-zinc-200 text-xs font-mono text-red-600 focus:outline-none focus:ring-2 focus:ring-red-600/20"
          />
        </div>

        <button
          onClick={() =>
            mutation.mutate({
              mode: config?.mode || 'LIVE',
              maintenance_message: message,
              bypass_ips: ips.split(',').map((s) => s.trim()).filter(Boolean),
              last_updated: new Date().toISOString(),
            })
          }
          className="px-5 py-2.5 rounded-md bg-red-600 hover:bg-red-700 text-white font-bold text-xs flex items-center gap-2 transition-all shadow-md"
        >
          <Save className="w-4 h-4" />
          <span>Save Gate Configuration</span>
        </button>
      </div>

      {/* Confirmation Modal */}
      {isConfirmOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-zinc-950/45 backdrop-blur-xs animate-in fade-in">
          <div className="bg-white border border-zinc-200 rounded-lg max-w-md w-full p-6 sm:p-8 space-y-5 shadow-xl">
            <div>
              <span className="vz-eyebrow block">SITE ACCESS</span>
              <h3 className="font-display text-lg font-bold text-zinc-950 mt-0.5">
                Confirm Switching Site Mode to {pendingMode}?
              </h3>
              <p className="text-xs text-zinc-500 mt-1 leading-relaxed">
                {pendingMode === 'MAINTENANCE'
                  ? 'All non-whitelisted customers will see the maintenance message and will be prevented from placing orders.'
                  : 'The store will immediately open to global public traffic.'}
              </p>
            </div>

            <div className="flex items-center gap-3 pt-2">
              <button
                onClick={() => setIsConfirmOpen(false)}
                className="flex-1 py-2.5 rounded-md bg-zinc-100 hover:bg-zinc-200 text-zinc-700 text-xs font-bold transition-colors"
              >
                Cancel
              </button>
              <button
                onClick={handleConfirmToggle}
                className="flex-1 py-2.5 rounded-md bg-red-600 hover:bg-red-700 text-white text-xs font-extrabold transition-all shadow-lg"
              >
                Yes, Proceed
              </button>
            </div>
          </div>
        </div>
      )}

    </div>
  );
}
