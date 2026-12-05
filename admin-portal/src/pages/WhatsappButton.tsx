import React, { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { MessageCircle, Save, Sparkles, Send, CheckCircle2, AlertTriangle, Copy, ShieldCheck } from 'lucide-react';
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

  const { data: waDelivery, refetch: refetchWaDelivery } = useQuery({
    queryKey: ['whatsapp-auto-delivery'],
    queryFn: () => portalApi.getWhatsappDeliveryConfig(),
    retry: false,
  });

  const [autoForm, setAutoForm] = useState({
    autoDeliveryEnabled: true,
    provider: 'meta_cloud_api' as 'meta_cloud_api' | 'custom_webhook',
    templateName: 'vaultzet_order_delivery',
    templateLang: 'en',
    deliveryMode: 'template' as 'template' | 'text',
    customClosingNote:
      'Save these Google Drive links for lifetime access. Reply here or email support@vaultzet.shop if you ever need assistance!',
  });
  const [testPhone, setTestPhone] = useState('');
  const [copiedTpl, setCopiedTpl] = useState(false);

  React.useEffect(() => {
    if (waDelivery?.settings) {
      setAutoForm({
        autoDeliveryEnabled: waDelivery.settings.autoDeliveryEnabled,
        provider: waDelivery.settings.provider,
        templateName: waDelivery.settings.templateName,
        templateLang: waDelivery.settings.templateLang,
        deliveryMode: waDelivery.settings.deliveryMode,
        customClosingNote: waDelivery.settings.customClosingNote,
      });
    }
  }, [waDelivery]);

  const saveAutoMutation = useMutation({
    mutationFn: (payload: typeof autoForm) => portalApi.saveWhatsappDeliveryConfig(payload),
    onSuccess: () => {
      refetchWaDelivery();
      success('Auto WhatsApp Saved', 'Post-purchase WhatsApp delivery settings saved.');
    },
    onError: (err: any) => error('Save Failed', err?.message || 'Could not save auto-delivery config.'),
  });

  const testAutoMutation = useMutation({
    mutationFn: () => portalApi.testWhatsappDelivery(testPhone),
    onSuccess: (res) => {
      refetchWaDelivery();
      success('Test WhatsApp Sent', `Delivered to +${res.recipient} (ID: ${res.messageId || 'sent'}).`);
    },
    onError: (err: any) => error('Test Failed', err?.message || 'Check Meta WhatsApp credentials in Vercel env.'),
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

      {/* Auto WhatsApp Order Delivery (Meta Official Cloud API) */}
      <div className="p-6 rounded-lg bg-white border border-emerald-200 space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-zinc-200">
          <div>
            <h2 className="text-lg font-black text-zinc-950 flex items-center gap-2">
              <ShieldCheck className="w-5 h-5 text-emerald-600" />
              <span>Automatic Post-Payment WhatsApp Order Delivery (Meta Cloud API)</span>
            </h2>
            <p className="text-xs text-zinc-600 mt-0.5">
              Payment success hote hi buyer ke entered WhatsApp number par automatic Thank-You Note + Google Drive Bundle Links send karein.
            </p>
          </div>
          <span
            className={`px-3 py-1 rounded-full text-[11px] font-bold inline-flex items-center gap-1.5 shrink-0 ${
              waDelivery?.envStatus?.ready
                ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                : 'bg-amber-50 text-amber-800 border border-amber-200'
            }`}
          >
            {waDelivery?.envStatus?.ready ? (
              <>
                <CheckCircle2 className="w-3.5 h-3.5" />
                <span>Meta Cloud API Ready</span>
              </>
            ) : (
              <>
                <AlertTriangle className="w-3.5 h-3.5" />
                <span>Add Vercel Env Keys</span>
              </>
            )}
          </span>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <div className="lg:col-span-6 space-y-3">
            <div className="p-3.5 rounded-md bg-zinc-50 border border-zinc-200 space-y-1.5 text-xs">
              <div className="font-bold text-zinc-900">1. Vercel Environment Variables (Prepaid UPI Billing Supported)</div>
              <div className="flex items-center justify-between text-[11px]">
                <code className="font-mono text-zinc-700">META_WHATSAPP_ACCESS_TOKEN</code>
                <span className={waDelivery?.envStatus?.metaTokenConfigured ? 'text-emerald-700 font-bold' : 'text-red-600 font-bold'}>
                  {waDelivery?.envStatus?.metaTokenConfigured ? 'CONNECTED' : 'MISSING'}
                </span>
              </div>
              <div className="flex items-center justify-between text-[11px]">
                <code className="font-mono text-zinc-700">META_WHATSAPP_PHONE_NUMBER_ID</code>
                <span className={waDelivery?.envStatus?.phoneNumberIdConfigured ? 'text-emerald-700 font-bold' : 'text-red-600 font-bold'}>
                  {waDelivery?.envStatus?.phoneNumberIdConfigured ? waDelivery.envStatus.phoneNumberIdPreview || 'CONNECTED' : 'MISSING'}
                </span>
              </div>
            </div>

            {waDelivery?.recommendedTemplate && (
              <div className="p-3.5 rounded-md bg-zinc-950 text-zinc-100 space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-[11px] font-bold text-emerald-400">
                    2. Meta Utility Template ({waDelivery.recommendedTemplate.name} • UTILITY)
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      navigator.clipboard?.writeText(waDelivery.recommendedTemplate.bodyText);
                      setCopiedTpl(true);
                      setTimeout(() => setCopiedTpl(false), 1500);
                    }}
                    className="px-2 py-1 rounded bg-zinc-800 hover:bg-zinc-700 text-[10px] font-bold text-white inline-flex items-center gap-1"
                  >
                    <Copy className="w-3 h-3" />
                    <span>{copiedTpl ? 'Copied!' : 'Copy Template'}</span>
                  </button>
                </div>
                <pre className="text-[11px] whitespace-pre-wrap font-sans text-zinc-300 leading-relaxed">
                  {waDelivery.recommendedTemplate.bodyText}
                </pre>
              </div>
            )}
          </div>

          <div className="lg:col-span-6 space-y-4">
            <label className="flex items-center justify-between p-3 rounded-md bg-emerald-50/70 border border-emerald-200 cursor-pointer">
              <span className="text-xs font-bold text-zinc-900">Auto-Send on Every Confirmed Order</span>
              <input
                type="checkbox"
                checked={autoForm.autoDeliveryEnabled}
                onChange={(e) => setAutoForm((s) => ({ ...s, autoDeliveryEnabled: e.target.checked }))}
                className="w-4 h-4 accent-emerald-600"
              />
            </label>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="text-xs font-bold text-zinc-700 block mb-1">Template Name</label>
                <input
                  type="text"
                  value={autoForm.templateName}
                  onChange={(e) => setAutoForm((s) => ({ ...s, templateName: e.target.value }))}
                  className="w-full px-3 py-2 rounded-md bg-zinc-50 border border-zinc-200 text-xs font-mono text-zinc-950"
                />
              </div>
              <div>
                <label className="text-xs font-bold text-zinc-700 block mb-1">Template Language</label>
                <input
                  type="text"
                  value={autoForm.templateLang}
                  onChange={(e) => setAutoForm((s) => ({ ...s, templateLang: e.target.value }))}
                  className="w-full px-3 py-2 rounded-md bg-zinc-50 border border-zinc-200 text-xs font-mono text-zinc-950"
                />
              </div>
            </div>

            <button
              type="button"
              onClick={() => saveAutoMutation.mutate(autoForm)}
              disabled={saveAutoMutation.isPending}
              className="w-full py-2.5 rounded-md bg-emerald-600 hover:bg-emerald-700 text-white font-extrabold text-xs flex items-center justify-center gap-1.5 disabled:opacity-50"
            >
              <Save className="w-3.5 h-3.5" />
              <span>{saveAutoMutation.isPending ? 'Saving...' : 'Save Auto-Delivery Settings'}</span>
            </button>

            <div className="pt-3 border-t border-zinc-200 space-y-2">
              <label className="text-xs font-bold text-zinc-700 block">Send Live Test WhatsApp Delivery</label>
              <div className="flex gap-2">
                <input
                  type="tel"
                  value={testPhone}
                  onChange={(e) => setTestPhone(e.target.value)}
                  placeholder="Enter 10-digit WhatsApp number"
                  className="flex-1 px-3 py-2 rounded-md bg-zinc-50 border border-zinc-200 text-xs font-mono text-zinc-950"
                />
                <button
                  type="button"
                  onClick={() => testAutoMutation.mutate()}
                  disabled={testAutoMutation.isPending || !testPhone.trim()}
                  className="px-4 py-2 rounded-md bg-zinc-950 hover:bg-zinc-800 text-white text-xs font-bold inline-flex items-center gap-1.5 disabled:opacity-50"
                >
                  <Send className="w-3.5 h-3.5" />
                  <span>{testAutoMutation.isPending ? 'Sending...' : 'Test Send'}</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>

    </div>
  );
}
