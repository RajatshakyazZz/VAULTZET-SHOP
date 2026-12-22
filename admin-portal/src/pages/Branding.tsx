import React, { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Palette, Save, Play, Sparkles } from 'lucide-react';
import { portalApi } from '../api/client';
import { StoreBranding } from '../api/types';
import { useToast } from '../context/ToastContext';

export default function Branding() {
  const queryClient = useQueryClient();
  const { success, error } = useToast();

  const { data: branding, isLoading } = useQuery({
    queryKey: ['branding'],
    queryFn: () => portalApi.getBranding(),
  });

  const [form, setForm] = useState<StoreBranding>({
    store_name: 'Vaultzet Store',
    tagline: 'Premium Reels for Your Growth',
    logo_url: 'https://vaultzet.shop/logo.png',
    favicon_url: 'https://vaultzet.shop/favicon.ico',
    primary_color: '#6d36e8',
    secondary_color: '#fe5f9b',
    accent_color: '#10b981',
    font_family: 'Plus Jakarta Sans',
  });

  React.useEffect(() => {
    if (branding) setForm(branding);
  }, [branding]);

  const mutation = useMutation({
    mutationFn: (updated: StoreBranding) => portalApi.updateBranding(updated),
    onSuccess: (data) => {
      queryClient.setQueryData(['branding'], data);
      success('Branding Saved', 'Logo and palette updated across all customer touchpoints.');
    },
    onError: () => error('Save Failed', 'Could not save branding configuration.'),
  });

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    mutation.mutate(form);
  };

  return (
    <div className="space-y-6">
      
      <div>
        <h1 className="text-2xl sm:text-3xl font-black text-zinc-950 tracking-tight">
          Store Branding & Appearance
        </h1>
        <p className="text-xs sm:text-sm text-zinc-500 font-medium mt-0.5">
          Customize brand logos, vibrant gradients, and live storefront themes.
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        
        {/* Form */}
        <form onSubmit={handleSubmit} className="lg:col-span-7 p-6 rounded-lg bg-white border border-zinc-200 space-y-4">
          <div className="space-y-1">
            <label className="text-xs font-bold text-zinc-700 block">Store Name</label>
            <input
              type="text"
              value={form.store_name}
              onChange={(e) => setForm({ ...form, store_name: e.target.value })}
              className="w-full px-3.5 py-2.5 rounded-md bg-zinc-50 border border-zinc-200 text-xs text-zinc-950 focus:outline-none focus:ring-2 focus:ring-red-600/20 font-bold"
            />
          </div>

          <div className="space-y-1">
            <label className="text-xs font-bold text-zinc-700 block">Tagline</label>
            <input
              type="text"
              value={form.tagline}
              onChange={(e) => setForm({ ...form, tagline: e.target.value })}
              className="w-full px-3.5 py-2.5 rounded-md bg-zinc-50 border border-zinc-200 text-xs text-zinc-950 focus:outline-none focus:ring-2 focus:ring-red-600/20"
            />
          </div>

          {/* Color pickers */}
          <div className="grid grid-cols-3 gap-3 pt-2">
            <div className="space-y-1">
              <label className="text-[11px] font-bold text-zinc-700 block">Primary Color</label>
              <div className="flex items-center gap-2 bg-zinc-50 p-2 rounded-md border border-zinc-200">
                <input
                  type="color"
                  value={form.primary_color}
                  onChange={(e) => setForm({ ...form, primary_color: e.target.value })}
                  className="w-7 h-7 rounded border-0 cursor-pointer bg-transparent"
                />
                <span className="text-[11px] font-mono text-zinc-700">{form.primary_color}</span>
              </div>
            </div>

            <div className="space-y-1">
              <label className="text-[11px] font-bold text-zinc-700 block">Secondary Color</label>
              <div className="flex items-center gap-2 bg-zinc-50 p-2 rounded-md border border-zinc-200">
                <input
                  type="color"
                  value={form.secondary_color}
                  onChange={(e) => setForm({ ...form, secondary_color: e.target.value })}
                  className="w-7 h-7 rounded border-0 cursor-pointer bg-transparent"
                />
                <span className="text-[11px] font-mono text-zinc-700">{form.secondary_color}</span>
              </div>
            </div>

            <div className="space-y-1">
              <label className="text-[11px] font-bold text-zinc-700 block">Accent Color</label>
              <div className="flex items-center gap-2 bg-zinc-50 p-2 rounded-md border border-zinc-200">
                <input
                  type="color"
                  value={form.accent_color}
                  onChange={(e) => setForm({ ...form, accent_color: e.target.value })}
                  className="w-7 h-7 rounded border-0 cursor-pointer bg-transparent"
                />
                <span className="text-[11px] font-mono text-zinc-700">{form.accent_color}</span>
              </div>
            </div>
          </div>

          <button
            type="submit"
            className="w-full py-3 rounded-md bg-red-600 hover:bg-red-700 text-white font-extrabold text-xs shadow-lg transition-all flex items-center justify-center gap-2 mt-4"
          >
            <Save className="w-4 h-4" />
            <span>Save Branding Changes</span>
          </button>
        </form>

        {/* Live Preview Panel */}
        <div className="lg:col-span-5 p-6 rounded-lg bg-white border border-zinc-200 space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-bold text-zinc-950 flex items-center gap-1.5">
              <Sparkles className="w-4 h-4 text-red-600" />
              <span>Live Storefront Preview</span>
            </h3>
            <span className="text-[10px] font-bold text-emerald-700 uppercase bg-emerald-50 px-2 py-0.5 rounded border border-emerald-200">
              Interactive
            </span>
          </div>

          {/* Mock Header */}
          <div className="p-4 rounded-md bg-zinc-50 border border-zinc-200 space-y-4">
            <div className="flex items-center justify-between border-b border-zinc-200 pb-3">
              <div className="flex items-center gap-2">
                <div
                  style={{
                    background: `linear-gradient(135deg, ${form.secondary_color}, ${form.primary_color})`,
                  }}
                  className="w-8 h-8 rounded-lg flex items-center justify-center text-zinc-950 shadow-md"
                >
                  <Play className="w-3.5 h-3.5 fill-white" />
                </div>
                <div>
                  <div className="text-xs font-black text-zinc-950">{form.store_name}</div>
                  <div className="text-[10px] text-zinc-500">{form.tagline}</div>
                </div>
              </div>
            </div>

            {/* Mock CTA Button */}
            <button
              style={{
                background: `linear-gradient(135deg, ${form.primary_color}, ${form.secondary_color})`,
              }}
              className="w-full py-2.5 rounded-md text-zinc-950 font-bold text-xs shadow-md"
            >
              Get Instant Access Now (Sample CTA)
            </button>
          </div>
        </div>

      </div>

    </div>
  );
}
