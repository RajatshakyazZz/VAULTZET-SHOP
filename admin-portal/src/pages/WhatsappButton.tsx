import React, { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { MessageCircle, Save, PhoneCall, Sparkles } from 'lucide-react';
import { portalApi } from '../api/client';
import { WhatsappButtonConfig } from '../api/types';
import { useToast } from '../context/ToastContext';

export default function WhatsappButton() {
  const queryClient = useQueryClient();
  const { success, error } = useToast();

  const { data: config } = useQuery({
    queryKey: ['whatsapp-button'],
    queryFn: () => portalApi.getWhatsappButton(),
  });

  const [form, setForm] = useState<WhatsappButtonConfig>({
    enabled: true,
    phone_number: '917895317940',
    default_message: 'Hi Rajat Shakya! I have a question regarding the bundles.',
    position: 'bottom-right',
    show_popup_badge: true,
    popup_text: 'Need help? Chat on WhatsApp',
    button_color: '#25D366',
  });

  React.useEffect(() => {
    if (config) setForm(config);
  }, [config]);

  const mutation = useMutation({
    mutationFn: (updated: WhatsappButtonConfig) => portalApi.updateWhatsappButton(updated),
    onSuccess: (data) => {
      queryClient.setQueryData(['whatsapp-button'], data);
      success('WhatsApp Button Saved', 'Floating button settings updated across customer store.');
    },
    onError: () => error('Save Failed', 'Could not save WhatsApp button configuration.'),
  });

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    mutation.mutate(form);
  };

  return (
    <div className="space-y-6">
      
      <div>
        <h1 className="text-2xl sm:text-3xl font-black text-zinc-950 tracking-tight">
          Floating WhatsApp Support Button
        </h1>
        <p className="text-xs sm:text-sm text-zinc-500 font-medium mt-0.5">
          Provide instant 1-click WhatsApp customer support for buyers during checkout.
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        
        {/* Settings Form */}
        <form onSubmit={handleSubmit} className="lg:col-span-7 p-6 rounded-lg bg-white border border-zinc-200 space-y-5">
          <div className="flex items-center justify-between pb-3 border-b border-zinc-200">
            <span className="text-xs font-bold text-zinc-700">Widget Enabled</span>
            <label className="flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={form.enabled}
                onChange={(e) => setForm({ ...form, enabled: e.target.checked })}
                className="w-4 h-4 rounded text-red-600 accent-red-600"
              />
              <span className="text-xs font-bold text-zinc-950">{form.enabled ? 'Active' : 'Hidden'}</span>
            </label>
          </div>

          <div className="space-y-1">
            <label className="text-xs font-bold text-zinc-700 block">WhatsApp Number (with country code)</label>
            <input
              type="text"
              placeholder="e.g. 919876543210"
              value={form.phone_number}
              onChange={(e) => setForm({ ...form, phone_number: e.target.value })}
              className="w-full px-3.5 py-2.5 rounded-md bg-zinc-50 border border-zinc-200 text-xs text-zinc-950 font-mono focus:outline-none focus:ring-2 focus:ring-red-600/20"
            />
          </div>

          <div className="space-y-1">
            <label className="text-xs font-bold text-zinc-700 block">Pre-filled Greeting Message</label>
            <textarea
              rows={3}
              value={form.default_message}
              onChange={(e) => setForm({ ...form, default_message: e.target.value })}
              className="w-full p-3 rounded-md bg-zinc-50 border border-zinc-200 text-xs text-zinc-950 focus:outline-none focus:ring-2 focus:ring-red-600/20"
            />
          </div>

          <div className="space-y-1">
            <label className="text-xs font-bold text-zinc-700 block">Floating Popup Badge Text</label>
            <input
              type="text"
              value={form.popup_text}
              onChange={(e) => setForm({ ...form, popup_text: e.target.value })}
              className="w-full px-3.5 py-2.5 rounded-md bg-zinc-50 border border-zinc-200 text-xs text-zinc-950 focus:outline-none focus:ring-2 focus:ring-red-600/20"
            />
          </div>

          <div className="grid grid-cols-2 gap-3 pt-2">
            <div className="space-y-1">
              <label className="text-xs font-bold text-zinc-700 block">Screen Position</label>
              <select
                value={form.position}
                onChange={(e) => setForm({ ...form, position: e.target.value as any })}
                className="w-full px-3 py-2.5 rounded-md bg-zinc-50 border border-zinc-200 text-xs text-zinc-950 focus:outline-none"
              >
                <option value="bottom-right">Bottom Right</option>
                <option value="bottom-left">Bottom Left</option>
              </select>
            </div>

            <div className="space-y-1">
              <label className="text-xs font-bold text-zinc-700 block">Button Hex Color</label>
              <div className="flex items-center gap-2 bg-zinc-50 p-2 rounded-md border border-zinc-200">
                <input
                  type="color"
                  value={form.button_color}
                  onChange={(e) => setForm({ ...form, button_color: e.target.value })}
                  className="w-7 h-7 rounded border-0 cursor-pointer bg-transparent"
                />
                <span className="text-xs font-mono text-zinc-700">{form.button_color}</span>
              </div>
            </div>
          </div>

          <button
            type="submit"
            className="w-full py-3 rounded-md bg-red-600 hover:bg-red-700 text-white font-extrabold text-xs shadow-lg transition-all flex items-center justify-center gap-2 mt-4"
          >
            <Save className="w-4 h-4" />
            <span>Save WhatsApp Configuration</span>
          </button>
        </form>

        {/* Live Preview Screen */}
        <div className="lg:col-span-5 p-6 rounded-lg bg-white border border-zinc-200 space-y-4">
          <h3 className="text-sm font-bold text-zinc-950 flex items-center gap-1.5">
            <Sparkles className="w-4 h-4 text-red-600" />
            <span>Customer Mobile Screen Preview</span>
          </h3>

          <div className="h-80 rounded-lg bg-zinc-50 border border-zinc-200 relative p-4 flex flex-col justify-end">
            <div className="absolute top-4 left-4 text-[11px] text-zinc-500 font-mono">
              vaultzet.shop (Mobile Viewport)
            </div>

            {/* Floating button */}
            <div
              className={`absolute bottom-5 ${
                form.position === 'bottom-right' ? 'right-5' : 'left-5'
              } flex items-center gap-2.5`}
            >
              {form.show_popup_badge && (
                <div className="px-3 py-1.5 rounded-md bg-white text-zinc-950 text-[11px] font-black shadow-xl animate-bounce">
                  {form.popup_text}
                </div>
              )}
              <div
                style={{ backgroundColor: form.button_color }}
                className="w-13 h-13 p-3 rounded-full shadow-xl flex items-center justify-center text-zinc-950 cursor-pointer hover:scale-110 transition-transform"
              >
                <MessageCircle className="w-6 h-6 fill-white" />
              </div>
            </div>
          </div>
        </div>

      </div>

    </div>
  );
}
