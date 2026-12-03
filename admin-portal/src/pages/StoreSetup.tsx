import React, { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Store, Save, CheckCircle2 } from 'lucide-react';
import { portalApi } from '../api/client';
import { StoreSetupConfig } from '../api/types';
import { useToast } from '../context/ToastContext';

export default function StoreSetup() {
  const queryClient = useQueryClient();
  const { success, error } = useToast();

  const { data: config } = useQuery({
    queryKey: ['store-setup'],
    queryFn: () => portalApi.getStoreSetup(),
  });

  const [form, setForm] = useState<StoreSetupConfig>({
    store_name: 'Vaultzet Store',
    contact_email: 'rajattracozegaming@gmail.com',
    support_whatsapp: '+91 7895317940',
    currency: 'INR',
    currency_symbol: '₹',
    price_format: '₹%s',
    auto_complete_digital_orders: true,
    enable_guest_checkout: true,
    order_success_drive_redirect: true,
  });

  React.useEffect(() => {
    if (config) setForm(config);
  }, [config]);

  const mutation = useMutation({
    mutationFn: (updated: StoreSetupConfig) => portalApi.updateStoreSetup(updated),
    onSuccess: (data) => {
      queryClient.setQueryData(['store-setup'], data);
      success('Store Settings Saved', 'Checkout and order fulfillment rules updated.');
    },
    onError: () => error('Save Failed', 'Could not save store configuration.'),
  });

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    mutation.mutate(form);
  };

  return (
    <div className="space-y-6">
      
      <div>
        <h1 className="text-2xl sm:text-3xl font-black text-zinc-950 tracking-tight">
          Store Setup & Fulfillment Rules
        </h1>
        <p className="text-xs sm:text-sm text-zinc-500 font-medium mt-0.5">
          Configure currency formatting, digital order auto-completion, and support contacts.
        </p>
      </div>

      <form onSubmit={handleSubmit} className="p-6 rounded-lg bg-white border border-zinc-200 space-y-6 max-w-2xl">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div className="space-y-1">
            <label className="text-xs font-bold text-zinc-700 block">Store Name</label>
            <input
              type="text"
              value={form.store_name}
              onChange={(e) => setForm({ ...form, store_name: e.target.value })}
              className="w-full px-3.5 py-2.5 rounded-md bg-zinc-50 border border-zinc-200 text-xs text-zinc-950 focus:outline-none focus:ring-2 focus:ring-red-600/20"
            />
          </div>

          <div className="space-y-1">
            <label className="text-xs font-bold text-zinc-700 block">Support Email</label>
            <input
              type="email"
              value={form.contact_email}
              onChange={(e) => setForm({ ...form, contact_email: e.target.value })}
              className="w-full px-3.5 py-2.5 rounded-md bg-zinc-50 border border-zinc-200 text-xs text-zinc-950 focus:outline-none focus:ring-2 focus:ring-red-600/20"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div className="space-y-1">
            <label className="text-xs font-bold text-zinc-700 block">Currency Code</label>
            <input
              type="text"
              value={form.currency}
              onChange={(e) => setForm({ ...form, currency: e.target.value })}
              className="w-full px-3.5 py-2.5 rounded-md bg-zinc-50 border border-zinc-200 text-xs text-zinc-950 focus:outline-none focus:ring-2 focus:ring-red-600/20 uppercase font-mono"
            />
          </div>

          <div className="space-y-1">
            <label className="text-xs font-bold text-zinc-700 block">Currency Symbol</label>
            <input
              type="text"
              value={form.currency_symbol}
              onChange={(e) => setForm({ ...form, currency_symbol: e.target.value })}
              className="w-full px-3.5 py-2.5 rounded-md bg-zinc-50 border border-zinc-200 text-xs text-zinc-950 focus:outline-none focus:ring-2 focus:ring-red-600/20"
            />
          </div>
        </div>

        {/* Checkbox Toggles */}
        <div className="space-y-3 pt-2 border-t border-zinc-200">
          <label className="flex items-center gap-3 cursor-pointer">
            <input
              type="checkbox"
              checked={form.auto_complete_digital_orders}
              onChange={(e) => setForm({ ...form, auto_complete_digital_orders: e.target.checked })}
              className="w-4 h-4 rounded text-red-600 accent-red-600"
            />
            <span className="text-xs font-semibold text-zinc-900">
              Auto-complete digital orders immediately upon payment confirmation
            </span>
          </label>

          <label className="flex items-center gap-3 cursor-pointer">
            <input
              type="checkbox"
              checked={form.enable_guest_checkout}
              onChange={(e) => setForm({ ...form, enable_guest_checkout: e.target.checked })}
              className="w-4 h-4 rounded text-red-600 accent-red-600"
            />
            <span className="text-xs font-semibold text-zinc-900">
              Enable frictionless 1-click guest checkout (no password creation required)
            </span>
          </label>

          <label className="flex items-center gap-3 cursor-pointer">
            <input
              type="checkbox"
              checked={form.order_success_drive_redirect}
              onChange={(e) => setForm({ ...form, order_success_drive_redirect: e.target.checked })}
              className="w-4 h-4 rounded text-red-600 accent-red-600"
            />
            <span className="text-xs font-semibold text-zinc-900">
              Show instant Google Drive cloud access link on thank-you confirmation screen
            </span>
          </label>
        </div>

        <button
          type="submit"
          className="px-6 py-3 rounded-md bg-red-600 hover:bg-red-700 text-white font-extrabold text-xs shadow-lg transition-all flex items-center gap-2"
        >
          <Save className="w-4 h-4" />
          <span>Save Store Configuration</span>
        </button>
      </form>

    </div>
  );
}
