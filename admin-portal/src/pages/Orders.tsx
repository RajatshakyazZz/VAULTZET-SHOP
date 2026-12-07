import React, { useMemo, useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import {
  ShoppingCart,
  RefreshCw,
  Send,
  Eye,
  CheckCircle2,
  Clock,
  X,
  User,
  Mail,
  Phone,
  Trash2,
  Download,
  MessageCircle,
  Megaphone,
  AlertTriangle,
  Sparkles,
  Tag,
} from 'lucide-react';
import { portalApi } from '../api/client';
import { Order } from '../api/types';
import { formatDate } from '../lib/utils';
import { useCurrency } from '../context/CurrencyContext';
import { useToast } from '../context/ToastContext';
import DataTable, { Column } from '../components/common/DataTable';
import {
  buildWhatsAppUrl,
  classifyOrderChannel,
  exportOrdersToCsv,
  getOrderBumps,
  OrderChannel,
} from '../lib/analytics';

type ChannelFilter = 'all' | OrderChannel;

export default function Orders() {
  const queryClient = useQueryClient();
  const { success, error } = useToast();
  const { formatMoney } = useCurrency();
  const [selectedOrder, setSelectedOrder] = useState<Order | null>(null);
  const [isSyncing, setIsSyncing] = useState(false);

  const { data: orders = [], isLoading } = useQuery({
    queryKey: ['orders'],
    queryFn: () => portalApi.getOrders(),
  });

  const { data: recoveryData, refetch: refetchRecoveryStats } = useQuery({
    queryKey: ['recovery-stats'],
    queryFn: () => portalApi.runRecoverySweep({ process: false }),
  });

  const recoverySweepMutation = useMutation({
    mutationFn: (force?: boolean) => portalApi.runRecoverySweep({ force: Boolean(force), process: true }),
    onSuccess: (res) => {
      refetchRecoveryStats();
      success(
        '5-Min Recovery Sweep Done',
        `Sent: ${res.sent || 0} follow-up mail(s) • Converted/Bought: ${res.converted || 0} • Queued: ${res.remainingScheduled || 0}`
      );
    },
    onError: (err: any) => error('Recovery Sweep Failed', err?.message || 'Could not run recovery sweep.'),
  });

  const statusMutation = useMutation({
    mutationFn: ({ id, status }: { id: string | number; status: Order['status'] }) =>
      portalApi.updateOrderStatus(id, status),
    onSuccess: (updated) => {
      queryClient.setQueryData(['orders'], (old: Order[] = []) =>
        old.map((o) => (o.id === updated.id ? { ...o, status: updated.status } : o))
      );
      if (selectedOrder && selectedOrder.id === updated.id) {
        setSelectedOrder((prev) => (prev ? { ...prev, status: updated.status } : null));
      }
      queryClient.invalidateQueries({ queryKey: ['daily-summary'] });
      queryClient.invalidateQueries({ queryKey: ['recent-orders'] });
      queryClient.invalidateQueries({ queryKey: ['customers'] });
      success('Order Updated', `Status changed to ${updated.status}`);
    },
    onError: () => error('Update Failed', 'Failed to update order status.'),
  });

  const [statusFilter, setStatusFilter] = useState<'all' | 'pending' | 'completed' | 'failed'>('all');
  const [channelFilter, setChannelFilter] = useState<ChannelFilter>('all');
  const [overrideEmail, setOverrideEmail] = useState('');
  const [markCompletedOnResend, setMarkCompletedOnResend] = useState(true);

  React.useEffect(() => {
    setOverrideEmail(selectedOrder?.customer.email || '');
    setMarkCompletedOnResend(selectedOrder ? selectedOrder.status !== 'completed' : true);
  }, [selectedOrder?.id]);

  const pendingCount = orders.filter(
    (o) => o.status === 'pending' || o.status === 'processing' || o.status === 'on-hold'
  ).length;
  const completedCount = orders.filter((o) => o.status === 'completed').length;
  const failedCount = orders.filter((o) => o.status === 'failed').length;

  const filteredOrders = useMemo(() => {
    return orders.filter((o) => {
      if (statusFilter === 'pending') {
        if (!['pending', 'processing', 'on-hold'].includes(o.status)) return false;
      } else if (statusFilter !== 'all' && o.status !== statusFilter) {
        return false;
      }

      if (channelFilter !== 'all' && classifyOrderChannel(o) !== channelFilter) {
        return false;
      }

      return true;
    });
  }, [orders, statusFilter, channelFilter]);

  const multiFieldOrderSearch = React.useCallback((o: Order, term: string) => {
    const attr = o.meta_attribution;
    const bumps = getOrderBumps(o);
    const haystack = [
      o.order_number,
      o.id,
      o.customer.first_name,
      o.customer.last_name,
      o.customer.email,
      o.customer.phone,
      o.transaction_id,
      o.coupon_code,
      o.reseller_name,
      o.reseller_slug,
      o.payment_method,
      classifyOrderChannel(o),
      attr?.utmCampaign,
      attr?.utmTerm,
      attr?.utmContent,
      attr?.utmMedium,
      ...(o.items || []).map((i) => i.name),
      ...bumps.map((b) => b.title),
    ]
      .filter(Boolean)
      .join(' ')
      .toLowerCase();

    return haystack.includes(term);
  }, []);

  const resendMutation = useMutation({
    mutationFn: (
      input:
        | string
        | number
        | { id: string | number; overrideEmail?: string; markCompleted?: boolean }
    ) => {
      if (typeof input === 'object' && input !== null) {
        return portalApi.resendOrder(input.id, {
          overrideEmail: input.overrideEmail,
          markCompleted: input.markCompleted,
        });
      }
      return portalApi.resendOrder(input);
    },
    onSuccess: (res, vars) => {
      const targetId = typeof vars === 'object' && vars !== null ? vars.id : vars;
      queryClient.setQueryData(['orders'], (old: Order[] = []) =>
        old.map((o) =>
          String(o.id) === String(targetId)
            ? {
                ...o,
                google_drive_sent: true,
                status: (res.newStatus as Order['status']) || o.status,
              }
            : o
        )
      );
      setSelectedOrder((prev) =>
        prev && String(prev.id) === String(targetId)
          ? {
              ...prev,
              google_drive_sent: true,
              status: (res.newStatus as Order['status']) || prev.status,
            }
          : prev
      );
      queryClient.invalidateQueries({ queryKey: ['orders'] });
      queryClient.invalidateQueries({ queryKey: ['daily-summary'] });
      queryClient.invalidateQueries({ queryKey: ['recent-orders'] });
      success('Resend Mail Sent', res.message);
    },
    onError: (err: any) =>
      error('Resend Failed', err?.message || 'Could not dispatch delivery email via Resend.'),
  });

  const resendWhatsappMutation = useMutation({
    mutationFn: (id: string | number) => portalApi.sendOrderWhatsapp(id),
    onSuccess: (res) => {
      success(
        'WhatsApp Link Delivered',
        `Thank-You Note + Bundle Link sent to +${res.recipient} (ID: ${res.messageId || 'sent'})`
      );
    },
    onError: (err: any) =>
      error('WhatsApp Dispatch Failed', err?.message || 'Check Meta WhatsApp Cloud API setup in WhatsApp settings.'),
  });

  const verifyCashfreeMutation = useMutation({
    mutationFn: (id: string | number) => portalApi.verifyOrderCashfree(id, true),
    onSuccess: (res, orderId) => {
      if (res.paid) {
        queryClient.setQueryData(['orders'], (old: Order[] = []) =>
          old.map((o) =>
            String(o.id) === String(orderId) || String(o.order_number) === String(orderId)
              ? { ...o, status: 'completed' }
              : o
          )
        );
        setSelectedOrder((prev) =>
          prev && (String(prev.id) === String(orderId) || String(prev.order_number) === String(orderId))
            ? { ...prev, status: 'completed' }
            : prev
        );
        queryClient.invalidateQueries({ queryKey: ['orders'] });
        queryClient.invalidateQueries({ queryKey: ['daily-summary'] });
        queryClient.invalidateQueries({ queryKey: ['recent-orders'] });
        success(
          'Cashfree Paid Verified',
          `Order #${res.orderNumber} is PAID (₹${res.orderAmount}) and synced to Completed.`
        );
      } else {
        error(
          'Cashfree Still Pending',
          `Cashfree status for #${res.orderNumber}: ${res.cashfreeStatus || 'ACTIVE'}. If payment arrived in bank/app, click Send via Resend directly.`
        );
      }
    },
    onError: (err: any) =>
      error('Cashfree Check Failed', err?.message || 'Could not query Cashfree PG status.'),
  });

  const reconcilePendingMutation = useMutation({
    mutationFn: () => portalApi.reconcilePendingCashfree(30),
    onSuccess: (res) => {
      queryClient.invalidateQueries({ queryKey: ['orders'] });
      queryClient.invalidateQueries({ queryKey: ['daily-summary'] });
      queryClient.invalidateQueries({ queryKey: ['recent-orders'] });
      if (res.updateErrors && res.updateErrors.length > 0) {
        error(
          'Firestore Update Blocked',
          `${res.updateErrors[0].orderNumber}: ${res.updateErrors[0].error}. Publish updated firestore.rules first.`
        );
      } else if (res.reconciledCount > 0) {
        success(
          'Paid Orders Reconciled',
          `Moved ${res.reconciledCount} paid order(s) to Completed (checked ${res.checked}, still unpaid ${res.stillPendingCount}).`
        );
      } else {
        success(
          'Cashfree Sync Complete',
          `Checked ${res.checked} recent pending order(s); 0 newly paid orders found.`
        );
      }
    },
    onError: (err: any) =>
      error('Cashfree Sync Failed', err?.message || 'Could not reconcile pending Cashfree orders.'),
  });

  const deleteMutation = useMutation({
    mutationFn: (id: string | number) => portalApi.deleteOrder(id),
    onSuccess: (res, deletedId) => {
      queryClient.setQueryData(['orders'], (old: Order[] = []) =>
        old.filter((o) => String(o.id) !== String(deletedId) && String(o.order_number) !== String(deletedId))
      );
      if (
        selectedOrder &&
        (String(selectedOrder.id) === String(deletedId) || String(selectedOrder.order_number) === String(deletedId))
      ) {
        setSelectedOrder(null);
      }
      queryClient.invalidateQueries({ queryKey: ['orders'] });
      queryClient.invalidateQueries({ queryKey: ['daily-summary'] });
      queryClient.invalidateQueries({ queryKey: ['recent-orders'] });
      queryClient.invalidateQueries({ queryKey: ['customers'] });
      success('Order Deleted', res.message);
    },
    onError: (err: any) =>
      error('Delete Failed', err.message || 'Could not delete order from database.'),
  });

  const deleteAllMutation = useMutation({
    mutationFn: () => portalApi.deleteAllOrders(),
    onSuccess: (res) => {
      queryClient.setQueryData(['orders'], []);
      queryClient.setQueryData(['recent-orders'], []);
      setSelectedOrder(null);
      queryClient.invalidateQueries({ queryKey: ['orders'] });
      queryClient.invalidateQueries({ queryKey: ['daily-summary'] });
      queryClient.invalidateQueries({ queryKey: ['recent-orders'] });
      queryClient.invalidateQueries({ queryKey: ['customers'] });
      success('All Orders Cleared', res.message);
    },
    onError: (err: any) =>
      error('Clear Failed', err.message || 'Could not clear orders.'),
  });

  const handleDeleteOrder = (order: Order) => {
    if (confirm(`Permanently delete order #${order.order_number} and remove all its metrics from the dashboard?`)) {
      deleteMutation.mutate(order.id);
    }
  };

  const handleClearAllOrders = () => {
    const typed = window.prompt(
      'DANGER: This will permanently delete ALL orders and reset dashboard revenue to ₹0.\n\nType CLEAR in uppercase to confirm:'
    );
    if (typed === 'CLEAR') {
      deleteAllMutation.mutate();
    } else if (typed !== null) {
      error('Confirmation Mismatch', 'Clear cancelled because "CLEAR" was not typed.');
    }
  };

  const handleTriggerSync = async () => {
    setIsSyncing(true);
    try {
      const res = await portalApi.syncOrders({
        limit: 50,
        offset: 0,
        meta_only: false,
        modified_after: new Date(Date.now() - 86400000).toISOString(),
      });
      queryClient.setQueryData(['orders'], res.orders);
      success('Orders Synced', `Fetched ${res.count} updated order records.`);
    } catch {
      error('Sync Failed', 'Could not sync with Firestore.');
    } finally {
      setIsSyncing(false);
    }
  };

  const columns: Column<Order>[] = [
    {
      header: 'Order #',
      accessorKey: 'order_number',
      cell: (o) => (
        <div className="space-y-0.5">
          <span className="font-mono font-bold text-red-600 block">{o.order_number}</span>
          {o.security_tamper_flag && (
            <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-red-50 text-red-700 text-[9px] font-black">
              <AlertTriangle className="w-2.5 h-2.5" /> TAMPER
            </span>
          )}
        </div>
      ),
    },
    {
      header: 'Date',
      cell: (o) => <span className="text-zinc-500 text-xs whitespace-nowrap">{formatDate(o.date_created)}</span>,
    },
    {
      header: 'Customer',
      cell: (o) => (
        <div className="min-w-[150px]">
          <div className="font-bold text-zinc-950 text-xs">
            {o.customer.first_name} {o.customer.last_name || ''}
          </div>
          <div className="text-[11px] text-zinc-500 truncate max-w-[190px]">{o.customer.email}</div>
          {o.customer.phone && (
            <div className="text-[10.5px] font-mono text-zinc-500">{o.customer.phone}</div>
          )}
        </div>
      ),
    },
    {
      header: 'Channel',
      cell: (o) => {
        const ch = classifyOrderChannel(o);
        return (
          <div className="space-y-0.5">
            <span
              className={`px-2 py-0.5 rounded-md text-[10px] font-bold ${
                ch === 'Meta Ads'
                  ? 'bg-red-50 text-red-600 border border-red-200'
                  : ch === 'Reseller'
                  ? 'bg-amber-50 text-amber-700 border border-amber-200'
                  : 'bg-zinc-100 text-zinc-700'
              }`}
            >
              {ch}
            </span>
            {o.meta_attribution?.utmTerm && (
              <div className="text-[10px] text-zinc-700 font-semibold truncate max-w-[140px]">
                AdSet: {o.meta_attribution.utmTerm}
              </div>
            )}
            {o.meta_attribution?.utmContent && (
              <div className="text-[10px] text-emerald-700 font-semibold truncate max-w-[140px]">
                Ad: {o.meta_attribution.utmContent}
              </div>
            )}
            {o.meta_attribution?.utmMedium && (
              <div className="text-[10px] text-zinc-500 truncate max-w-[140px]">
                {o.meta_attribution.utmMedium}
              </div>
            )}
          </div>
        );
      },
    },
    {
      header: 'Total',
      cell: (o) => (
        <div>
          <span className="font-black text-zinc-950 text-xs tabular-nums">{formatMoney(o.total)}</span>
          {o.coupon_code && (
            <div className="text-[10px] text-emerald-700 font-mono">{o.coupon_code}</div>
          )}
        </div>
      ),
    },
    {
      header: 'Status',
      cell: (o) => (
        <span
          className={`px-2 py-0.5 rounded-md text-[10px] font-black uppercase tracking-wider ${
            o.status === 'completed'
              ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
              : o.status === 'processing'
              ? 'bg-zinc-100 text-zinc-700 border border-zinc-200'
              : o.status === 'pending'
              ? 'bg-amber-50 text-amber-700 border border-amber-200'
              : 'bg-red-50 text-red-700 border border-red-200'
          }`}
        >
          {o.status}
        </span>
      ),
    },
    {
      header: 'Google Drive',
      cell: (o) =>
        o.google_drive_sent ? (
          <span className="inline-flex items-center gap-1 text-[11px] font-bold text-emerald-700">
            <CheckCircle2 className="w-3.5 h-3.5" />
            <span>Sent</span>
          </span>
        ) : (
          <span className="inline-flex items-center gap-1 text-[11px] font-bold text-amber-700">
            <Clock className="w-3.5 h-3.5" />
            <span>Queued</span>
          </span>
        ),
    },
    {
      header: 'Actions',
      cell: (o) => (
        <div className="flex items-center gap-1.5" onClick={(e) => e.stopPropagation()}>
          <button
            onClick={() => setSelectedOrder(o)}
            className="p-1.5 rounded-lg bg-zinc-100 text-zinc-700 hover:text-zinc-950 hover:bg-zinc-200 transition-colors"
            title="Inspect Order Details"
          >
            <Eye className="w-3.5 h-3.5" />
          </button>
          <button
            onClick={(e) => {
              e.stopPropagation();
              resendMutation.mutate({
                id: o.id,
                markCompleted: o.status === 'pending' || o.status === 'processing' || o.status === 'on-hold',
              });
            }}
            disabled={resendMutation.isPending}
            className={
              o.status === 'pending' || o.status === 'processing' || o.status === 'on-hold'
                ? 'px-2.5 py-1.5 rounded-lg bg-emerald-50 hover:bg-emerald-50 text-emerald-700 border border-emerald-200 transition-colors inline-flex items-center gap-1 text-[11px] font-bold disabled:opacity-50'
                : 'p-1.5 rounded-lg bg-red-50 hover:bg-red-700/30 text-red-600 border border-red-200 transition-colors disabled:opacity-50'
            }
            title={
              o.status === 'pending'
                ? 'Send Google Drive Mail via Resend & Mark Completed'
                : 'Resend Google Drive Access via Resend'
            }
          >
            <Send className="w-3.5 h-3.5" />
            {(o.status === 'pending' || o.status === 'processing' || o.status === 'on-hold') && (
              <span>Resend</span>
            )}
          </button>
          <button
            onClick={() => handleDeleteOrder(o)}
            className="p-1.5 rounded-lg bg-red-50 hover:bg-red-50 text-red-700 border border-red-200 hover:border-red-200 transition-colors"
            title="Delete Order"
          >
            <Trash2 className="w-3.5 h-3.5" />
          </button>
        </div>
      ),
    },
  ];

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3.5">
        <div>
          <h1 className="text-xl sm:text-3xl font-black text-zinc-950 tracking-tight">
            Orders &amp; Digital Delivery
          </h1>
          <p className="text-xs sm:text-sm text-zinc-500 font-medium mt-0.5">
            Search across buyers, Meta campaigns, trigger Drive emails, and verify live Cashfree status.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 self-start sm:self-auto w-full sm:w-auto">
          <button
            type="button"
            onClick={() => {
              if (filteredOrders.length === 0) {
                error('No Matching Orders', 'Adjust filters before exporting CSV.');
                return;
              }
              exportOrdersToCsv(
                filteredOrders,
                `vaultzet-orders-${statusFilter}-${new Date().toISOString().slice(0, 10)}.csv`
              );
              success('CSV Exported', `Downloaded ${filteredOrders.length} filtered orders.`);
            }}
            className="px-3.5 py-2.5 rounded-md bg-white hover:bg-zinc-100 border border-zinc-200 text-zinc-900 text-xs font-bold transition-all inline-flex items-center gap-2"
          >
            <Download className="w-3.5 h-3.5 text-emerald-700" />
            <span>Export CSV</span>
          </button>

          {orders.length > 0 && (
            <button
              onClick={handleClearAllOrders}
              disabled={deleteAllMutation.isPending}
              className="px-3.5 py-2.5 rounded-md bg-red-50 hover:bg-red-50 border border-red-200 disabled:opacity-50 text-red-700 text-xs font-bold transition-all flex items-center gap-2"
            >
              <Trash2 className="w-3.5 h-3.5 shrink-0" />
              <span>{deleteAllMutation.isPending ? 'Clearing...' : 'Clear All'}</span>
            </button>
          )}

          <button
            type="button"
            onClick={() => reconcilePendingMutation.mutate()}
            disabled={reconcilePendingMutation.isPending}
            className="px-3.5 py-2.5 rounded-md bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white text-xs font-bold transition-all shadow-sm inline-flex items-center gap-2"
            title="Verify pending orders with Cashfree and move paid ones to Completed"
          >
            <CheckCircle2 className={`w-3.5 h-3.5 shrink-0 ${reconcilePendingMutation.isPending ? 'animate-spin' : ''}`} />
            <span>{reconcilePendingMutation.isPending ? 'Checking Cashfree...' : 'Sync Paid Cashfree'}</span>
          </button>

          <button
            onClick={handleTriggerSync}
            disabled={isSyncing}
            className="flex-1 sm:flex-initial justify-center px-4 py-2.5 rounded-md bg-red-600 hover:bg-red-700 disabled:opacity-50 text-white text-xs font-bold transition-all shadow-md flex items-center gap-2"
          >
            <RefreshCw className={`w-3.5 h-3.5 shrink-0 ${isSyncing ? 'animate-spin' : ''}`} />
            <span>Sync Orders</span>
          </button>
        </div>
      </div>

      {/* 5-Minute Auto Abandoned Checkout Recovery Bar */}
      <div className="rounded-xl border border-indigo-200 bg-gradient-to-r from-indigo-50 via-white to-sky-50 p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="space-y-0.5">
          <div className="flex items-center gap-1.5 text-xs font-black text-indigo-950">
            <Sparkles className="w-4 h-4 text-indigo-600" />
            <span>5-Min Auto Abandoned Checkout Email Recovery (Resend API)</span>
          </div>
          <p className="text-[11px] text-zinc-600">
            Queued: <strong>{recoveryData?.stats?.scheduled ?? 0}</strong> • Sent:{' '}
            <strong>{recoveryData?.stats?.sent ?? 0}</strong> • Bought After Abandon:{' '}
            <strong className="text-emerald-700">{recoveryData?.stats?.converted ?? 0}</strong>
          </p>
        </div>
        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => recoverySweepMutation.mutate(false)}
            disabled={recoverySweepMutation.isPending}
            className="px-3.5 py-2 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold transition-all disabled:opacity-50 inline-flex items-center gap-1.5"
          >
            <Send className="w-3.5 h-3.5" />
            <span>{recoverySweepMutation.isPending ? 'Sweeping...' : 'Run 5-Min Recovery Sweep'}</span>
          </button>
          {(recoveryData?.stats?.scheduled ?? 0) > 0 && (
            <button
              type="button"
              onClick={() => recoverySweepMutation.mutate(true)}
              disabled={recoverySweepMutation.isPending}
              className="px-3 py-2 rounded-lg bg-amber-100 hover:bg-amber-200 border border-amber-300 text-amber-900 text-xs font-bold transition-all disabled:opacity-50"
            >
              Force Send ({recoveryData?.stats?.scheduled})
            </button>
          )}
        </div>
      </div>

      {/* Status + Channel Filter Rows */}
      <div className="space-y-2.5">
        <div className="flex flex-wrap items-center gap-2">
          {(
            [
              { id: 'all', label: `All Orders (${orders.length})` },
              { id: 'pending', label: `Pending • Resend Mail (${pendingCount})` },
              { id: 'completed', label: `Completed (${completedCount})` },
              { id: 'failed', label: `Failed (${failedCount})` },
            ] as const
          ).map((tab) => (
            <button
              key={tab.id}
              onClick={() => setStatusFilter(tab.id)}
              className={`px-3.5 py-2 rounded-md text-xs font-extrabold border transition-all ${
                statusFilter === tab.id
                  ? tab.id === 'pending'
                    ? 'bg-amber-50 border-amber-300 text-amber-800'
                    : 'bg-zinc-950 border-zinc-950 text-white'
                  : 'bg-white border-zinc-200 text-zinc-600 hover:text-zinc-950'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          <span className="text-[11px] font-bold text-zinc-500 mr-1">Channel:</span>
          {(
            [
              'all',
              'Meta Ads',
              'Direct / Bio',
              'Google Organic',
              'ChatGPT / AI',
              'Reseller',
            ] as const
          ).map((ch) => (
            <button
              key={ch}
              type="button"
              onClick={() => setChannelFilter(ch)}
              className={`px-2.5 py-1 rounded-lg text-[11px] font-bold border transition-all ${
                channelFilter === ch
                  ? 'bg-emerald-50 border-emerald-200 text-emerald-700'
                  : 'bg-white border-zinc-200 text-zinc-500 hover:text-zinc-900'
              }`}
            >
              {ch === 'all' ? 'All Channels' : ch}
            </button>
          ))}
        </div>
      </div>

      {/* Multi-field Orders DataTable */}
      <DataTable
        columns={columns}
        data={filteredOrders}
        searchKey="order_number"
        searchFn={multiFieldOrderSearch}
        searchPlaceholder="Search order #, buyer name, email, phone, product, coupon, Meta ad..."
        isLoading={isLoading}
        onRowClick={(order) => setSelectedOrder(order)}
      />

      {/* Slide-out Order Detail Drawer */}
      {selectedOrder && (
        <div className="fixed inset-0 z-50 flex justify-end bg-zinc-950/45 backdrop-blur-xs animate-in fade-in">
          <div className="w-full max-w-lg bg-white border-l border-zinc-200 h-full p-4 sm:p-8 pb-24 sm:pb-8 flex flex-col justify-between overflow-y-auto space-y-6 shadow-xl">
            <div className="space-y-5">
              {/* Drawer Top */}
              <div className="flex items-center justify-between pb-4 border-b border-zinc-200">
                <div>
                  <span className="text-[10px] font-black uppercase tracking-wider text-red-600 bg-red-50 px-2 py-0.5 rounded">
                    Order Details • {classifyOrderChannel(selectedOrder)}
                  </span>
                  <h3 className="text-xl font-black text-zinc-950 font-mono mt-1">
                    {selectedOrder.order_number}
                  </h3>
                </div>
                <button
                  onClick={() => setSelectedOrder(null)}
                  className="p-2 rounded-md text-zinc-500 hover:text-zinc-950 hover:bg-zinc-100 transition-colors"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              {selectedOrder.security_tamper_flag && (
                <div className="p-3 rounded-md bg-red-50 border border-red-200 text-xs text-red-700 flex items-center gap-2">
                  <AlertTriangle className="w-4 h-4 text-red-700 shrink-0" />
                  <span>Security notice: Client/server price mismatch was flagged &amp; normalized on checkout.</span>
                </div>
              )}

              {/* Status Updater */}
              <div className="p-4 rounded-md bg-zinc-50 border border-zinc-200 space-y-2">
                <label className="text-xs font-bold text-zinc-700 block">Update Order Status:</label>
                <div className="grid grid-cols-3 gap-2">
                  {(['completed', 'processing', 'pending', 'refunded', 'failed'] as Order['status'][]).map(
                    (st) => (
                      <button
                        key={st}
                        onClick={() => statusMutation.mutate({ id: selectedOrder.id, status: st })}
                        className={`py-1.5 px-2 rounded-lg text-[11px] font-bold uppercase transition-all ${
                          selectedOrder.status === st
                            ? 'bg-red-600 text-white shadow-sm'
                            : 'bg-white text-zinc-500 hover:bg-zinc-100 hover:text-zinc-950'
                        }`}
                      >
                        {st}
                      </button>
                    )
                  )}
                </div>
              </div>

              {/* Customer Box with 1-Click WhatsApp */}
              <div className="p-4 rounded-md bg-zinc-50 border border-zinc-200 space-y-2.5">
                <div className="flex items-center justify-between">
                  <h4 className="text-xs font-black uppercase tracking-wider text-zinc-500 flex items-center gap-1.5">
                    <User className="w-3.5 h-3.5 text-red-600" />
                    <span>Customer Information</span>
                  </h4>
                  {selectedOrder.customer.phone && (
                    <a
                      href={buildWhatsAppUrl(
                        selectedOrder.customer.phone,
                        selectedOrder.status === 'completed'
                          ? `Hi ${selectedOrder.customer.first_name || 'Bhai'}! Thank you for ordering "${selectedOrder.items?.[0]?.name || 'Vaultzet Bundle'}" (#${selectedOrder.order_number}) from VaultZet.shop. Check your email (${selectedOrder.customer.email}) for your Google Drive download link — reply here anytime if you need help!`
                          : `Hi ${selectedOrder.customer.first_name || 'Bhai'}! You started order #${selectedOrder.order_number} (₹${selectedOrder.total}) on VaultZet.shop. Did your UPI payment go through or need any help completing checkout?`
                      )}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="px-2.5 py-1 rounded-lg bg-[#25d366] hover:bg-[#20ba5a] text-white font-black text-[11px] inline-flex items-center gap-1"
                    >
                      <MessageCircle className="w-3.5 h-3.5" />
                      <span>WhatsApp Buyer</span>
                    </a>
                  )}
                </div>
                <div className="space-y-1 text-xs">
                  <div className="font-bold text-zinc-950 text-sm">
                    {selectedOrder.customer.first_name} {selectedOrder.customer.last_name || ''}
                  </div>
                  <div className="text-zinc-700 flex items-center gap-1.5">
                    <Mail className="w-3 h-3 text-zinc-500" />
                    <span>{selectedOrder.customer.email || '—'}</span>
                  </div>
                  {selectedOrder.customer.phone && (
                    <div className="text-zinc-700 flex items-center gap-1.5 font-mono">
                      <Phone className="w-3 h-3 text-zinc-500" />
                      <span>{selectedOrder.customer.phone}</span>
                    </div>
                  )}
                </div>
              </div>

              {/* Order Items & Bumps */}
              <div className="space-y-2">
                <h4 className="text-xs font-black uppercase tracking-wider text-zinc-500">
                  Ordered Items &amp; Add-ons:
                </h4>
                <div className="space-y-2">
                  {selectedOrder.items.map((item, i) => (
                    <div
                      key={i}
                      className="p-3 rounded-md bg-zinc-50 border border-zinc-200 flex items-center justify-between text-xs"
                    >
                      <div className="min-w-0 pr-2">
                        <div className="font-bold text-zinc-950 truncate">{item.name}</div>
                        <span className="text-[10px] text-red-600 uppercase font-bold">
                          {item.license} License
                        </span>
                      </div>
                      <div className="font-black text-emerald-700 shrink-0">
                        {item.total === 0 ? 'FREE BONUS' : formatMoney(item.total)}
                      </div>
                    </div>
                  ))}

                  {getOrderBumps(selectedOrder).map((bump, idx) => (
                    <div
                      key={`bump-${idx}`}
                      className="p-3 rounded-md bg-emerald-50 border border-emerald-200 flex items-center justify-between text-xs"
                    >
                      <div className="min-w-0 pr-2 flex items-center gap-2">
                        <Sparkles className="w-3.5 h-3.5 text-emerald-700 shrink-0" />
                        <div>
                          <div className="font-bold text-emerald-700 truncate">{bump.title}</div>
                          <span className="text-[10px] text-emerald-700 uppercase font-bold">Order Bump</span>
                        </div>
                      </div>
                      <div className="font-black text-emerald-700 shrink-0">
                        {formatMoney(bump.price)}
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              {/* Attribution & Telemetry Card */}
              <div className="p-4 rounded-md bg-zinc-50 border border-zinc-200 space-y-2.5 text-xs">
                <h4 className="text-[11px] font-black uppercase tracking-wider text-zinc-500 flex items-center gap-1.5">
                  <Megaphone className="w-3.5 h-3.5 text-red-600" />
                  <span>Meta Attribution &amp; Delivery Telemetry</span>
                </h4>
                <div className="grid grid-cols-2 gap-2 text-[11px]">
                  <div className="p-2 rounded-lg bg-white border border-zinc-200">
                    <div className="text-zinc-500">Meta CAPI</div>
                    <div className="font-bold text-zinc-900 mt-0.5 uppercase">
                      {selectedOrder.purchase_event_status || 'not recorded'}
                    </div>
                  </div>
                  <div className="p-2 rounded-lg bg-white border border-zinc-200">
                    <div className="text-zinc-500">Email Delivery</div>
                    <div className="font-bold text-zinc-900 mt-0.5 uppercase">
                      {selectedOrder.email_delivery_status ||
                        (selectedOrder.google_drive_sent ? 'delivered' : 'pending')}
                      {selectedOrder.email_delivery_provider ? ` (${selectedOrder.email_delivery_provider})` : ''}
                    </div>
                  </div>
                </div>
                {selectedOrder.meta_attribution &&
                  (selectedOrder.meta_attribution.utmCampaign ||
                    selectedOrder.meta_attribution.utmTerm ||
                    selectedOrder.meta_attribution.utmContent ||
                    selectedOrder.meta_attribution.utmMedium) && (
                    <div className="pt-2 border-t border-zinc-200 space-y-1 text-[11px]">
                      {selectedOrder.meta_attribution.utmCampaign && (
                        <div className="flex justify-between gap-2">
                          <span className="text-zinc-500">Campaign:</span>
                          <span className="text-zinc-900 font-semibold truncate">
                            {selectedOrder.meta_attribution.utmCampaign}
                          </span>
                        </div>
                      )}
                      {selectedOrder.meta_attribution.utmTerm && (
                        <div className="flex justify-between gap-2">
                          <span className="text-zinc-500">Ad Set:</span>
                          <span className="text-red-600 font-semibold truncate">
                            {selectedOrder.meta_attribution.utmTerm}
                          </span>
                        </div>
                      )}
                      {selectedOrder.meta_attribution.utmContent && (
                        <div className="flex justify-between gap-2">
                          <span className="text-zinc-500">Ad Creative:</span>
                          <span className="text-emerald-700 font-semibold truncate">
                            {selectedOrder.meta_attribution.utmContent}
                          </span>
                        </div>
                      )}
                      {selectedOrder.meta_attribution.utmMedium && (
                        <div className="flex justify-between gap-2">
                          <span className="text-zinc-500">Placement:</span>
                          <span className="text-zinc-900 font-mono truncate">
                            {selectedOrder.meta_attribution.utmMedium}
                          </span>
                        </div>
                      )}
                    </div>
                  )}
              </div>

              {/* Payment & Total */}
              <div className="p-4 rounded-md bg-zinc-50 border border-zinc-200 space-y-2 text-xs">
                <div className="flex justify-between text-zinc-500">
                  <span>Payment Gateway:</span>
                  <span className="font-bold text-zinc-950">{selectedOrder.payment_method}</span>
                </div>
                {selectedOrder.transaction_id && (
                  <div className="flex justify-between text-zinc-500">
                    <span>Transaction ID:</span>
                    <span className="font-mono text-red-600 font-bold">{selectedOrder.transaction_id}</span>
                  </div>
                )}
                {(selectedOrder.coupon_code || (selectedOrder.discount_amount && selectedOrder.discount_amount > 0)) && (
                  <div className="flex justify-between text-emerald-700">
                    <span className="inline-flex items-center gap-1">
                      <Tag className="w-3 h-3" />
                      Coupon ({selectedOrder.coupon_code || 'Applied'}):
                    </span>
                    <span className="font-bold">−{formatMoney(selectedOrder.discount_amount || 0)}</span>
                  </div>
                )}
                <div className="pt-2 border-t border-zinc-200 flex justify-between text-sm font-black text-zinc-950">
                  <span>Total Amount Paid:</span>
                  <span className="text-emerald-700">{formatMoney(selectedOrder.total)}</span>
                </div>
              </div>
            </div>

            {/* Bottom Actions */}
            <div className="pt-4 border-t border-zinc-200 space-y-3">
              <div className="space-y-1.5">
                <label className="text-[11px] font-bold text-zinc-700 block">
                  Recipient Email for Resend Mail (edit if customer mistyped):
                </label>
                <input
                  type="email"
                  value={overrideEmail}
                  onChange={(e) => setOverrideEmail(e.target.value)}
                  placeholder={selectedOrder.customer.email || 'customer@gmail.com'}
                  className="w-full px-3 py-2 rounded-md bg-zinc-50 border border-zinc-300 focus:border-emerald-200 text-xs font-mono text-zinc-950 outline-none"
                />
              </div>

              {selectedOrder.status !== 'completed' && (
                <label className="flex items-center gap-2 text-xs text-zinc-700 cursor-pointer select-none">
                  <input
                    type="checkbox"
                    checked={markCompletedOnResend}
                    onChange={(e) => setMarkCompletedOnResend(e.target.checked)}
                    className="accent-emerald-500 w-4 h-4 rounded"
                  />
                  <span>Also mark order status as Completed after mail is sent</span>
                </label>
              )}

              <button
                onClick={() =>
                  resendMutation.mutate({
                    id: selectedOrder.id,
                    overrideEmail: overrideEmail.trim() || selectedOrder.customer.email,
                    markCompleted: markCompletedOnResend,
                  })
                }
                disabled={resendMutation.isPending}
                className="bg-emerald-600 hover:bg-emerald-700 w-full py-3 rounded-md text-white font-extrabold text-xs flex items-center justify-center gap-2 shadow-lg transition-all disabled:opacity-50"
              >
                <Send className="w-4 h-4" />
                <span>
                  {resendMutation.isPending
                    ? 'Sending via Resend...'
                    : 'Send Google Drive Mail via Resend'}
                </span>
              </button>

              {selectedOrder.customer.phone && (
                <button
                  onClick={() =>
                    resendWhatsappMutation.mutate(
                      selectedOrder.order_number || selectedOrder.id
                    )
                  }
                  disabled={resendWhatsappMutation.isPending}
                  className="bg-[#25d366] hover:bg-[#20ba5a] w-full py-2.5 rounded-md text-white font-extrabold text-xs flex items-center justify-center gap-2 transition-all disabled:opacity-50"
                >
                  <MessageCircle className="w-4 h-4" />
                  <span>
                    {resendWhatsappMutation.isPending
                      ? 'Sending via WhatsApp Cloud API...'
                      : 'Send Thank-You + Bundle Link via WhatsApp API'}
                  </span>
                </button>
              )}

              {(selectedOrder.status === 'pending' ||
                selectedOrder.status === 'processing' ||
                selectedOrder.status === 'failed') && (
                <button
                  onClick={() =>
                    verifyCashfreeMutation.mutate(
                      selectedOrder.order_number || selectedOrder.id
                    )
                  }
                  disabled={verifyCashfreeMutation.isPending}
                  className="w-full py-2.5 rounded-md bg-zinc-100 hover:bg-zinc-200 border border-zinc-300 text-zinc-900 font-bold text-xs transition-all disabled:opacity-50"
                >
                  {verifyCashfreeMutation.isPending
                    ? 'Checking Cashfree PG...'
                    : 'Check Live Cashfree Payment Status'}
                </button>
              )}

              <button
                onClick={() => handleDeleteOrder(selectedOrder)}
                className="w-full py-2.5 rounded-md bg-red-50 hover:bg-red-50 border border-red-200 text-red-700 font-bold text-xs flex items-center justify-center gap-2 transition-all"
              >
                <Trash2 className="w-4 h-4" />
                <span>Delete This Order Permanently</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
