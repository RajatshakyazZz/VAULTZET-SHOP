import React, { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Webhook, RefreshCw, Trash2, Play, CheckCircle2, AlertCircle, Clock } from 'lucide-react';
import { portalApi } from '../api/client';
import { WebhookLogEntry, WebhookConfig } from '../api/types';
import { formatDate } from '../lib/utils';
import { useToast } from '../context/ToastContext';
import DataTable, { Column } from '../components/common/DataTable';

export default function Webhooks() {
  const queryClient = useQueryClient();
  const { success, error } = useToast();
  const [testEvent, setTestEvent] = useState('order.completed');

  const { data: logs = [], isLoading: isLogsLoading } = useQuery({
    queryKey: ['webhook-logs'],
    queryFn: () => portalApi.getWebhookLogs(),
  });

  const { data: settings } = useQuery({
    queryKey: ['webhook-settings'],
    queryFn: () => portalApi.getWebhookSettings(),
  });

  const retryMutation = useMutation({
    mutationFn: (logId: string) => portalApi.retryWebhook(logId),
    onSuccess: (res) => {
      success('Webhook Retried', `Dispatched with response HTTP ${res.status_code}`);
      queryClient.invalidateQueries({ queryKey: ['webhook-logs'] });
    },
    onError: () => error('Retry Failed', 'Webhook endpoint did not respond successfully.'),
  });

  const clearMutation = useMutation({
    mutationFn: () => portalApi.clearWebhookLogs(),
    onSuccess: () => {
      queryClient.setQueryData(['webhook-logs'], []);
      success('Logs Cleared', 'Webhook delivery history cleared.');
    },
  });

  const testTriggerMutation = useMutation({
    mutationFn: (event: string) => portalApi.testWebhookTrigger(event),
    onSuccess: () => {
      success('Test Dispatched', `Simulated test payload for ${testEvent} sent.`);
      queryClient.invalidateQueries({ queryKey: ['webhook-logs'] });
    },
  });

  const columns: Column<WebhookLogEntry>[] = [
    {
      header: 'Event',
      accessorKey: 'event',
      cell: (l) => (
        <span className="font-mono font-bold text-xs text-red-600 bg-red-50 border border-red-200 px-2 py-0.5 rounded">
          {l.event}
        </span>
      ),
    },
    {
      header: 'Target URL',
      cell: (l) => <span className="font-mono text-[11px] text-zinc-700 truncate max-w-[240px] block">{l.target_url}</span>,
    },
    {
      header: 'Status Code',
      cell: (l) => (
        <span
          className={`px-2 py-0.5 rounded font-mono font-black text-[11px] ${
            l.status_code >= 200 && l.status_code < 300
              ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
              : 'bg-red-50 text-red-700 border border-red-200'
          }`}
        >
          {l.status_code} {l.status_code === 200 ? 'OK' : 'ERROR'}
        </span>
      ),
    },
    {
      header: 'Payload Summary',
      cell: (l) => <span className="text-xs text-zinc-500 truncate max-w-[200px] block">{l.payload_summary}</span>,
    },
    {
      header: 'Timestamp',
      cell: (l) => <span className="text-xs text-zinc-500">{formatDate(l.timestamp)}</span>,
    },
    {
      header: 'Actions',
      cell: (l) => (
        <button
          onClick={() => retryMutation.mutate(l.id)}
          className="px-2.5 py-1 rounded-lg bg-zinc-100 hover:bg-red-700 hover:text-white text-zinc-700 text-xs font-bold transition-all flex items-center gap-1"
        >
          <RefreshCw className="w-3 h-3" />
          <span>Retry</span>
        </button>
      ),
    },
  ];

  return (
    <div className="space-y-6">
      
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-black text-zinc-950 tracking-tight">
            Webhooks & Automation Logs
          </h1>
          <p className="text-xs sm:text-sm text-zinc-500 font-medium mt-0.5">
            Monitor real-time payload deliveries to payment gateways, Google Drive, and CRM pipelines.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            onClick={() => clearMutation.mutate()}
            className="px-3.5 py-2 rounded-md bg-white hover:bg-red-50 text-zinc-500 hover:text-red-700 border border-zinc-200 hover:border-red-200 text-xs font-bold transition-all flex items-center gap-1.5"
          >
            <Trash2 className="w-3.5 h-3.5" />
            <span>Clear Logs</span>
          </button>
        </div>
      </div>

      {/* Test Trigger Bar */}
      <div className="p-4 rounded-lg bg-white border border-zinc-200 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <span className="text-xs font-bold text-zinc-700">Test Simulator:</span>
          <select
            value={testEvent}
            onChange={(e) => setTestEvent(e.target.value)}
            className="px-3 py-1.5 rounded-md bg-zinc-50 border border-zinc-200 text-xs text-zinc-950 focus:outline-none"
          >
            <option value="order.completed">order.completed</option>
            <option value="payment.success">payment.success</option>
            <option value="order.refunded">order.refunded</option>
            <option value="product.updated">product.updated</option>
          </select>
        </div>

        <button
          onClick={() => testTriggerMutation.mutate(testEvent)}
          className="px-4 py-2 rounded-md bg-red-600 hover:bg-red-700 text-white text-xs font-bold transition-all shadow-md flex items-center gap-1.5"
        >
          <Play className="w-3.5 h-3.5 fill-white" />
          <span>Fire Test Webhook (/webhook-test)</span>
        </button>
      </div>

      <DataTable
        columns={columns}
        data={logs}
        searchKey="event"
        searchPlaceholder="Filter by webhook event..."
        isLoading={isLogsLoading}
      />

    </div>
  );
}
