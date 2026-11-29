import React from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import {
  IndianRupee,
  DollarSign,
  ShoppingCart,
  Users,
  Clock,
  ArrowUpRight,
  RefreshCw,
  CheckCircle2,
  AlertTriangle,
  Flame,
  Trash2,
  TrendingUp,
  Activity,
  BarChart3,
  Send,
} from 'lucide-react';
import {
  AreaChart,
  Area,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
} from 'recharts';
import { Link } from 'react-router-dom';
import { portalApi } from '../api/client';
import StatCard from '../components/common/StatCard';
import { formatCurrency } from '../lib/utils';
import { useBackendHealth } from '../context/BackendHealthContext';
import { useToast } from '../context/ToastContext';
import { useCurrency } from '../context/CurrencyContext';

type SalesTimeframe = 'today' | 'yesterday' | '7d' | '30d' | 'all';

function getIstDateKey(dateVal: any): string {
  if (!dateVal) return '';
  const d = new Date(dateVal);
  if (isNaN(d.getTime())) return '';
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Kolkata' }).format(d);
}

function getIstHour(dateVal: any): number {
  const d = new Date(dateVal);
  if (isNaN(d.getTime())) return 0;
  const hourStr = new Intl.DateTimeFormat('en-US', {
    hour: 'numeric',
    hour12: false,
    timeZone: 'Asia/Kolkata',
  }).format(d);
  const parsed = parseInt(hourStr, 10);
  return isNaN(parsed) ? 0 : parsed % 24;
}

function formatHourSlot(h: number): string {
  if (h === 0) return '12a';
  if (h < 12) return `${h}a`;
  if (h === 12) return '12p';
  return `${h - 12}p`;
}

function computeDelta(current: number, previous: number): { value: string; isPositive: boolean } | undefined {
  if (previous <= 0 && current <= 0) return undefined;
  if (previous <= 0 && current > 0) return { value: '+100%', isPositive: true };
  const pct = ((current - previous) / previous) * 100;
  const rounded = Math.abs(pct) >= 10 ? Math.round(pct) : Number(pct.toFixed(1));
  return {
    value: `${pct >= 0 ? '+' : ''}${rounded}%`,
    isPositive: pct >= 0,
  };
}

export default function Dashboard() {
  const queryClient = useQueryClient();
  const { success, error } = useToast();
  const { status, errorMessage, openModal } = useBackendHealth();
  const {
    currency,
    setCurrency,
    usdInrRate,
    rateSource,
    isRefreshingRate,
    refreshRate,
    convertAmount,
    formatMoney,
    formatCompactMoney,
    formatAltMoney,
  } = useCurrency();

  const [timeframe, setTimeframe] = React.useState<SalesTimeframe>('today');

  const { refetch: refetchSummary } = useQuery({
    queryKey: ['daily-summary'],
    queryFn: () => portalApi.getDailySummary(),
  });

  const { data: orders = [], refetch: refetchOrders } = useQuery({
    queryKey: ['recent-orders'],
    queryFn: () => portalApi.getOrders(),
  });

  const now = new Date();
  const todayKey = getIstDateKey(now);
  const yesterdayKey = getIstDateKey(new Date(now.getTime() - 24 * 60 * 60 * 1000));
  const dayBeforeKey = getIstDateKey(new Date(now.getTime() - 2 * 24 * 60 * 60 * 1000));

  const paidOrders = React.useMemo(
    () => orders.filter((o: any) => o.status === 'completed'),
    [orders]
  );

  // Quick Fixed Snapshots (All-Time / Today / Yesterday)
  const totalNetRevenue = React.useMemo(
    () => paidOrders.reduce((sum: number, o: any) => sum + Number(o.total || 0), 0),
    [paidOrders]
  );
  const todayPaidOrders = React.useMemo(
    () => paidOrders.filter((o: any) => getIstDateKey(o.date_created) === todayKey),
    [paidOrders, todayKey]
  );
  const yesterdayPaidOrders = React.useMemo(
    () => paidOrders.filter((o: any) => getIstDateKey(o.date_created) === yesterdayKey),
    [paidOrders, yesterdayKey]
  );
  const todayNetRevenue = todayPaidOrders.reduce((s: number, o: any) => s + Number(o.total || 0), 0);
  const yesterdayNetRevenue = yesterdayPaidOrders.reduce(
    (s: number, o: any) => s + Number(o.total || 0),
    0
  );

  const livePendingOrders = orders.filter(
    (o: any) => o.status === 'pending' || o.status === 'processing' || o.status === 'on-hold'
  ).length;
  const liveFailedOrders = orders.filter((o: any) => o.status === 'failed').length;

  // Build Period Windows & Comparison Sets (Shopify-style Unified Filtering)
  const periodStats = React.useMemo(() => {
    const shiftDateKey = (daysBack: number) =>
      getIstDateKey(new Date(now.getTime() - daysBack * 24 * 60 * 60 * 1000));

    const makeKeySet = (startDaysBack: number, endDaysBack: number) => {
      const s = new Set<string>();
      for (let d = endDaysBack; d <= startDaysBack; d++) {
        s.add(shiftDateKey(d));
      }
      return s;
    };

    let curPaid = paidOrders;
    let prevPaid: any[] = [];
    let curAllAttempts = orders;
    let hasComparison = true;
    let comparisonLabel = 'vs yesterday';

    if (timeframe === 'today') {
      curPaid = todayPaidOrders;
      prevPaid = yesterdayPaidOrders;
      curAllAttempts = orders.filter((o: any) => getIstDateKey(o.date_created) === todayKey);
      comparisonLabel = 'vs yesterday';
    } else if (timeframe === 'yesterday') {
      curPaid = yesterdayPaidOrders;
      prevPaid = paidOrders.filter((o: any) => getIstDateKey(o.date_created) === dayBeforeKey);
      curAllAttempts = orders.filter((o: any) => getIstDateKey(o.date_created) === yesterdayKey);
      comparisonLabel = 'vs prior day';
    } else if (timeframe === '7d') {
      const curSet = makeKeySet(6, 0);
      const prevSet = makeKeySet(13, 7);
      curPaid = paidOrders.filter((o: any) => curSet.has(getIstDateKey(o.date_created)));
      prevPaid = paidOrders.filter((o: any) => prevSet.has(getIstDateKey(o.date_created)));
      curAllAttempts = orders.filter((o: any) => curSet.has(getIstDateKey(o.date_created)));
      comparisonLabel = 'vs prev 7d';
    } else if (timeframe === '30d') {
      const curSet = makeKeySet(29, 0);
      const prevSet = makeKeySet(59, 30);
      curPaid = paidOrders.filter((o: any) => curSet.has(getIstDateKey(o.date_created)));
      prevPaid = paidOrders.filter((o: any) => prevSet.has(getIstDateKey(o.date_created)));
      curAllAttempts = orders.filter((o: any) => curSet.has(getIstDateKey(o.date_created)));
      comparisonLabel = 'vs prev 30d';
    } else {
      hasComparison = false;
      comparisonLabel = 'all-time';
    }

    const curRevenue = curPaid.reduce((sum: number, o: any) => sum + Number(o.total || 0), 0);
    const prevRevenue = prevPaid.reduce((sum: number, o: any) => sum + Number(o.total || 0), 0);

    const curOrders = curPaid.length;
    const prevOrders = prevPaid.length;

    const curAov = curOrders > 0 ? curRevenue / curOrders : 0;
    const prevAov = prevOrders > 0 ? prevRevenue / prevOrders : 0;

    const curCustomers = new Set(curPaid.map((o: any) => o.customer?.email).filter(Boolean)).size;
    const prevCustomers = new Set(prevPaid.map((o: any) => o.customer?.email).filter(Boolean)).size;

    const conversionPct =
      curAllAttempts.length > 0 ? Math.round((curOrders / curAllAttempts.length) * 100) : 0;

    return {
      curPaid,
      curRevenue,
      prevRevenue,
      curOrders,
      prevOrders,
      curAov,
      prevAov,
      curCustomers,
      prevCustomers,
      curAttempts: curAllAttempts.length,
      conversionPct,
      hasComparison,
      comparisonLabel,
    };
  }, [orders, paidOrders, todayPaidOrders, yesterdayPaidOrders, timeframe, todayKey, yesterdayKey, dayBeforeKey]);

  // Continuous Hourly (Today/Yesterday) or Daily (7d/30d/All) Chart Data converted cleanly to active Currency
  const chartData = React.useMemo(() => {
    if (timeframe === 'today' || timeframe === 'yesterday') {
      const primaryBuckets = Array.from({ length: 24 }, () => ({ revenueInr: 0, orders: 0 }));
      const compareBuckets = Array.from({ length: 24 }, () => ({ revenueInr: 0, orders: 0 }));

      const targetKey = timeframe === 'today' ? todayKey : yesterdayKey;
      const compareKey = timeframe === 'today' ? yesterdayKey : dayBeforeKey;

      paidOrders.forEach((o: any) => {
        const key = getIstDateKey(o.date_created);
        if (key === targetKey) {
          const h = getIstHour(o.date_created);
          primaryBuckets[h].revenueInr += Number(o.total || 0);
          primaryBuckets[h].orders += 1;
        } else if (key === compareKey) {
          const h = getIstHour(o.date_created);
          compareBuckets[h].revenueInr += Number(o.total || 0);
          compareBuckets[h].orders += 1;
        }
      });

      const currentHourIst = timeframe === 'today' ? getIstHour(now) : 23;
      const maxHour = Math.max(currentHourIst, 23);

      return Array.from({ length: maxHour + 1 }, (_, h) => ({
        displayLabel: formatHourSlot(h),
        fullLabel: `${formatHourSlot(h)} – ${formatHourSlot((h + 1) % 24)} IST`,
        revenueInr: primaryBuckets[h].revenueInr,
        revenueDisplay: Number(convertAmount(primaryBuckets[h].revenueInr).toFixed(2)),
        compareDisplay: Number(convertAmount(compareBuckets[h].revenueInr).toFixed(2)),
        orders: primaryBuckets[h].orders,
      }));
    }

    const dailyMap = new Map<string, { revenueInr: number; orders: number }>();
    paidOrders.forEach((o: any) => {
      const key = getIstDateKey(o.date_created);
      if (!key) return;
      const existing = dailyMap.get(key) || { revenueInr: 0, orders: 0 };
      existing.revenueInr += Number(o.total || 0);
      existing.orders += 1;
      dailyMap.set(key, existing);
    });

    const endDate = new Date();
    let startDate = new Date();

    if (timeframe === '7d') {
      startDate = new Date(endDate.getTime() - 6 * 24 * 60 * 60 * 1000);
    } else if (timeframe === '30d') {
      startDate = new Date(endDate.getTime() - 29 * 24 * 60 * 60 * 1000);
    } else {
      let earliest = new Date(endDate.getTime() - 6 * 24 * 60 * 60 * 1000);
      paidOrders.forEach((o: any) => {
        const d = new Date(o.date_created);
        if (!isNaN(d.getTime()) && d < earliest) earliest = d;
      });
      startDate = earliest;
    }

    const points: Array<{
      displayLabel: string;
      fullLabel: string;
      revenueInr: number;
      revenueDisplay: number;
      compareDisplay?: number;
      orders: number;
    }> = [];

    const cur = new Date(startDate);
    cur.setHours(0, 0, 0, 0);
    const end = new Date(endDate);
    end.setHours(23, 59, 59, 999);

    let safety = 0;
    while (cur <= end && safety < 400) {
      safety++;
      const key = getIstDateKey(cur);
      const dayData = dailyMap.get(key) || { revenueInr: 0, orders: 0 };
      const isToday = key === todayKey;
      const isYesterday = key === yesterdayKey;

      const dayMonth = new Intl.DateTimeFormat('en-IN', {
        day: '2-digit',
        month: 'short',
        timeZone: 'Asia/Kolkata',
      }).format(cur);

      const fullDateStr = new Intl.DateTimeFormat('en-IN', {
        weekday: 'short',
        day: '2-digit',
        month: 'short',
        year: 'numeric',
        timeZone: 'Asia/Kolkata',
      }).format(cur);

      points.push({
        displayLabel: isToday ? 'Today' : isYesterday ? 'Yest' : dayMonth,
        fullLabel: fullDateStr + (isToday ? ' (Today)' : isYesterday ? ' (Yesterday)' : ''),
        revenueInr: dayData.revenueInr,
        revenueDisplay: Number(convertAmount(dayData.revenueInr).toFixed(2)),
        orders: dayData.orders,
      });

      cur.setDate(cur.getDate() + 1);
    }

    return points;
  }, [paidOrders, timeframe, todayKey, yesterdayKey, dayBeforeKey, convertAmount]);

  const peakPoint = React.useMemo(() => {
    return chartData.reduce(
      (best, pt) => (pt.revenueInr > best.revenueInr ? pt : best),
      chartData[0] || { fullLabel: '—', revenueInr: 0, orders: 0 }
    );
  }, [chartData]);

  // Period Top Selling Bundles (Shopify horizontal bar breakdown)
  const topPeriodBundles = React.useMemo(() => {
    const map = new Map<
      string,
      { id: string | number; name: string; sales_count: number; revenueInr: number }
    >();
    const sourceOrders = periodStats.curPaid.length > 0 ? periodStats.curPaid : paidOrders;

    sourceOrders.forEach((o: any) => {
      (o.items || []).forEach((it: any) => {
        const key = String(it.product_id || it.name);
        const lineRevenue = Number(it.total || o.total || 0);
        if (!map.has(key)) {
          map.set(key, {
            id: it.product_id || key,
            name: it.name || 'Viral Reels Bundle',
            sales_count: 1,
            revenueInr: lineRevenue,
          });
        } else {
          const existing = map.get(key)!;
          existing.sales_count += 1;
          existing.revenueInr += lineRevenue;
        }
      });
    });

    return Array.from(map.values())
      .sort((a, b) => b.revenueInr - a.revenueInr)
      .slice(0, 5);
  }, [periodStats.curPaid, paidOrders]);

  const topBundleMaxRev = topPeriodBundles[0]?.revenueInr || 1;

  const deleteMutation = useMutation({
    mutationFn: (id: string | number) => portalApi.deleteOrder(id),
    onSuccess: (res, deletedId) => {
      queryClient.setQueryData(['recent-orders'], (old: any[] = []) =>
        old.filter((o) => String(o.id) !== String(deletedId) && String(o.order_number) !== String(deletedId))
      );
      queryClient.setQueryData(['orders'], (old: any[] = []) =>
        old.filter((o) => String(o.id) !== String(deletedId) && String(o.order_number) !== String(deletedId))
      );
      queryClient.invalidateQueries({ queryKey: ['orders'] });
      queryClient.invalidateQueries({ queryKey: ['recent-orders'] });
      queryClient.invalidateQueries({ queryKey: ['daily-summary'] });
      queryClient.invalidateQueries({ queryKey: ['customers'] });
      success('Order Deleted', res.message);
    },
    onError: (err: any) => error('Delete Failed', err.message || 'Could not delete order.'),
  });

  const clearAllMutation = useMutation({
    mutationFn: () => portalApi.deleteAllOrders(),
    onSuccess: (res) => {
      queryClient.setQueryData(['recent-orders'], []);
      queryClient.setQueryData(['orders'], []);
      queryClient.setQueryData(['customers'], []);
      queryClient.invalidateQueries({ queryKey: ['orders'] });
      queryClient.invalidateQueries({ queryKey: ['recent-orders'] });
      queryClient.invalidateQueries({ queryKey: ['daily-summary'] });
      queryClient.invalidateQueries({ queryKey: ['customers'] });
      success('All Orders Cleared', res.message);
    },
    onError: (err: any) => error('Clear Failed', err.message || 'Could not clear orders.'),
  });

  const handleDelete = (order: any) => {
    if (confirm(`Permanently delete order #${order.order_number}?`)) {
      deleteMutation.mutate(order.id);
    }
  };

  const handleClearAll = () => {
    if (confirm('Permanently delete ALL orders and reset Dashboard revenue & stats?')) {
      clearAllMutation.mutate();
    }
  };

  const timeframeHeading: Record<SalesTimeframe, string> = {
    today: "Today's Hourly Sales",
    yesterday: "Yesterday's Hourly Sales",
    '7d': 'Last 7 Days Sales',
    '30d': 'Last 30 Days Sales',
    all: 'All-Time Sales Curve',
  };

  return (
    <div className="space-y-6">
      {/* Backend Warning */}
      {status !== 'connected' && (
        <div
          className={`p-4 rounded-2xl border flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 shadow-lg ${
            status === 'error'
              ? 'bg-rose-950/60 border-rose-500/50 text-rose-200'
              : 'bg-amber-950/60 border-amber-500/50 text-amber-200'
          }`}
        >
          <div className="flex items-center gap-3">
            <AlertTriangle
              className={`w-5 h-5 shrink-0 ${status === 'error' ? 'text-rose-400' : 'text-amber-400'}`}
            />
            <div>
              <div className="text-xs sm:text-sm font-black text-white">
                {status === 'error' ? 'Backend Connection Error' : 'Firebase Demo Mode Active'}
              </div>
              <p className="text-xs opacity-90 mt-0.5">
                {errorMessage || 'Firestore database is not reachable right now.'}
              </p>
            </div>
          </div>
          <button
            onClick={openModal}
            className="px-3.5 py-2 rounded-xl bg-amber-600 hover:bg-amber-500 text-xs font-black text-white shrink-0"
          >
            Diagnostics
          </button>
        </div>
      )}

      {/* SHOPIFY-STYLE TOP CONTROL BAR */}
      <div className="flex flex-col xl:flex-row xl:items-center justify-between gap-4 pb-4 border-b border-slate-800/80">
        <div>
          <div className="inline-flex items-center gap-2 px-2.5 py-1 rounded-full bg-emerald-500/10 border border-emerald-500/25 text-emerald-400 text-[11px] font-black uppercase tracking-wider mb-1.5">
            <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
            <span>Live Sales Analytics • vaultzet.shop</span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-black text-white tracking-tight">
            Sales Dashboard
          </h1>
          <p className="text-xs sm:text-sm text-slate-400 font-medium mt-0.5">
            Real-time Shopify-style revenue metrics, period comparisons &amp; live INR ⇄ USD FX conversion
          </p>
        </div>

        {/* Date Filter + Currency Switcher + Actions */}
        <div className="flex flex-wrap items-center gap-2.5">
          {/* Date Range Segmented Bar */}
          <div className="inline-flex items-center bg-slate-900 p-1 rounded-xl border border-slate-800 overflow-x-auto max-w-full">
            {(
              [
                { key: 'today', label: 'Today' },
                { key: 'yesterday', label: 'Yesterday' },
                { key: '7d', label: '7D' },
                { key: '30d', label: '30D' },
                { key: 'all', label: 'All Time' },
              ] as const
            ).map((t) => (
              <button
                key={t.key}
                type="button"
                onClick={() => setTimeframe(t.key)}
                className={`px-3 py-1.5 rounded-lg text-xs font-extrabold whitespace-nowrap transition-all ${
                  timeframe === t.key
                    ? 'bg-emerald-500 text-slate-950 shadow-xs'
                    : 'text-slate-400 hover:text-white hover:bg-slate-800/70'
                }`}
              >
                {t.label}
              </button>
            ))}
          </div>

          {/* Live Currency Switcher Card */}
          <div className="flex items-center gap-1.5 bg-slate-900 border border-slate-800 rounded-xl p-1">
            <button
              type="button"
              onClick={() => setCurrency('INR')}
              className={`px-2.5 py-1.5 rounded-lg text-xs font-black transition-all ${
                currency === 'INR'
                  ? 'bg-white text-slate-950 shadow-xs'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              ₹ INR
            </button>
            <button
              type="button"
              onClick={() => setCurrency('USD')}
              className={`px-2.5 py-1.5 rounded-lg text-xs font-black transition-all ${
                currency === 'USD'
                  ? 'bg-white text-slate-950 shadow-xs'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              $ USD
            </button>
            <button
              type="button"
              onClick={refreshRate}
              disabled={isRefreshingRate}
              className="hidden sm:inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-slate-950 border border-slate-800 text-[10.5px] font-mono text-emerald-300 hover:border-emerald-500/40 transition-colors"
              title={`Click to refresh live FX rate (${rateSource})`}
            >
              <span>$1 = ₹{usdInrRate.toFixed(2)}</span>
              <RefreshCw className={`w-3 h-3 ${isRefreshingRate ? 'animate-spin' : ''}`} />
            </button>
          </div>

          <button
            onClick={() => {
              refetchSummary();
              refetchOrders();
            }}
            className="px-3.5 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 border border-slate-800 text-slate-200 text-xs font-bold transition-all inline-flex items-center gap-1.5"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            <span>Refresh</span>
          </button>

          {orders.length > 0 && (
            <button
              onClick={handleClearAll}
              disabled={clearAllMutation.isPending}
              className="px-3 py-2 rounded-xl bg-rose-500/10 hover:bg-rose-500/20 border border-rose-500/30 text-rose-300 text-xs font-bold transition-all inline-flex items-center gap-1.5"
              title="Clear all orders"
            >
              <Trash2 className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Clear</span>
            </button>
          )}
        </div>
      </div>

      {/* SHOPIFY ROW 1: 4 EXECUTIVE KPI CARDS (PERIOD-REACTIVE WITH % DELTAS) */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5 sm:gap-4">
        <StatCard
          title={`Total Sales (${timeframe === 'all' ? 'All-Time' : timeframe.toUpperCase()})`}
          value={formatMoney(periodStats.curRevenue)}
          subtitle={`≈ ${formatAltMoney(periodStats.curRevenue)} ${currency === 'INR' ? 'USD' : 'INR'}`}
          trend={
            periodStats.hasComparison
              ? computeDelta(periodStats.curRevenue, periodStats.prevRevenue)
              : undefined
          }
          icon={currency === 'USD' ? DollarSign : IndianRupee}
          color="emerald"
        />
        <StatCard
          title="Orders Completed"
          value={periodStats.curOrders}
          subtitle={
            periodStats.hasComparison
              ? `${periodStats.comparisonLabel} (${periodStats.prevOrders})`
              : 'All verified sales'
          }
          trend={
            periodStats.hasComparison
              ? computeDelta(periodStats.curOrders, periodStats.prevOrders)
              : undefined
          }
          icon={ShoppingCart}
          color="blue"
        />
        <StatCard
          title="Average Order Value"
          value={formatMoney(periodStats.curAov)}
          subtitle={`≈ ${formatAltMoney(periodStats.curAov)} per order`}
          trend={
            periodStats.hasComparison
              ? computeDelta(periodStats.curAov, periodStats.prevAov)
              : undefined
          }
          icon={BarChart3}
          color="purple"
        />
        <StatCard
          title="Checkout Success"
          value={`${periodStats.conversionPct}%`}
          subtitle={`${periodStats.curCustomers} buyers • ${livePendingOrders} pending`}
          trend={
            periodStats.hasComparison
              ? computeDelta(periodStats.curCustomers, periodStats.prevCustomers)
              : undefined
          }
          icon={Activity}
          color="amber"
        />
      </div>

      {/* SHOPIFY LIVE SNAPSHOT STRIP: TODAY vs YESTERDAY vs LIFETIME */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 bg-slate-900/60 border border-slate-800/80 rounded-2xl p-3 sm:p-4">
        <div className="p-3 rounded-xl bg-slate-950/70 border border-slate-800/80 flex items-center justify-between gap-3">
          <div>
            <span className="text-[10px] font-bold uppercase tracking-wider text-emerald-400 flex items-center gap-1.5">
              <Flame className="w-3 h-3" /> Today (IST)
            </span>
            <div className="text-lg font-black text-white mt-0.5">
              {formatMoney(todayNetRevenue)}
            </div>
            <span className="text-[11px] text-slate-400">
              {todayPaidOrders.length} orders • ≈ {formatAltMoney(todayNetRevenue)}
            </span>
          </div>
          {computeDelta(todayNetRevenue, yesterdayNetRevenue) && (
            <span
              className={`px-2 py-1 rounded-lg text-[11px] font-black ${
                todayNetRevenue >= yesterdayNetRevenue
                  ? 'bg-emerald-500/15 text-emerald-300 border border-emerald-500/30'
                  : 'bg-rose-500/15 text-rose-300 border border-rose-500/30'
              }`}
            >
              {computeDelta(todayNetRevenue, yesterdayNetRevenue)?.value}
            </span>
          )}
        </div>

        <div className="p-3 rounded-xl bg-slate-950/70 border border-slate-800/80 flex items-center justify-between gap-3">
          <div>
            <span className="text-[10px] font-bold uppercase tracking-wider text-amber-300 flex items-center gap-1.5">
              <Clock className="w-3 h-3" /> Yesterday (IST)
            </span>
            <div className="text-lg font-black text-white mt-0.5">
              {formatMoney(yesterdayNetRevenue)}
            </div>
            <span className="text-[11px] text-slate-400">
              {yesterdayPaidOrders.length} orders • ≈ {formatAltMoney(yesterdayNetRevenue)}
            </span>
          </div>
        </div>

        <div className="p-3 rounded-xl bg-slate-950/70 border border-slate-800/80 flex items-center justify-between gap-3">
          <div>
            <span className="text-[10px] font-bold uppercase tracking-wider text-purple-300 flex items-center gap-1.5">
              <TrendingUp className="w-3 h-3" /> Lifetime Gross Sales
            </span>
            <div className="text-lg font-black text-white mt-0.5">
              {formatMoney(totalNetRevenue)}
            </div>
            <span className="text-[11px] text-slate-400">
              {paidOrders.length} total orders • ≈ {formatAltMoney(totalNetRevenue)}
            </span>
          </div>
          <span className="text-[10px] font-mono text-slate-400 bg-slate-900 px-2 py-1 rounded-lg border border-slate-800">
            1 USD = ₹{usdInrRate.toFixed(2)}
          </span>
        </div>
      </div>

      {/* SHOPIFY MAIN ANALYTICS ROW: TOTAL SALES OVER TIME + SALES BY PRODUCT */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* Left 8 Cols: Sales Curve */}
        <div className="lg:col-span-8 p-4 sm:p-6 rounded-2xl bg-slate-900/80 border border-slate-800 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <div className="flex items-center gap-2">
                <h2 className="text-sm sm:text-base font-black text-white">
                  {timeframeHeading[timeframe]}
                </h2>
                <span className="px-2 py-0.5 rounded-full bg-slate-800 text-[10px] font-bold text-slate-300">
                  {currency} ({currency === 'USD' ? `$1 = ₹${usdInrRate.toFixed(2)}` : 'Base'})
                </span>
              </div>
              <p className="text-xs text-slate-400 mt-0.5">
                {timeframe === 'today'
                  ? 'Solid emerald: Today hourly • Dashed gray: Yesterday same hour'
                  : 'Completed paid transactions in Asia/Kolkata timezone'}
              </p>
            </div>

            <div className="flex items-center gap-2 text-xs">
              <div className="px-3 py-1.5 rounded-xl bg-slate-950 border border-slate-800">
                <span className="text-slate-400">Peak: </span>
                <strong className="text-emerald-400">
                  {peakPoint.revenueInr > 0
                    ? `${peakPoint.fullLabel.split(',')[0]} (${formatMoney(peakPoint.revenueInr)})`
                    : 'No sales yet'}
                </strong>
              </div>
            </div>
          </div>

          <div className="h-60 sm:h-72 w-full pt-2">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={chartData} margin={{ top: 10, right: 10, left: -6, bottom: 0 }}>
                <defs>
                  <linearGradient id="shopifySalesGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#10b981" stopOpacity={0.35} />
                    <stop offset="95%" stopColor="#10b981" stopOpacity={0.0} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" vertical={false} />
                <XAxis
                  dataKey="displayLabel"
                  stroke="#64748b"
                  fontSize={11}
                  tickLine={false}
                  axisLine={false}
                  interval="preserveStartEnd"
                />
                <YAxis
                  stroke="#64748b"
                  fontSize={11}
                  tickLine={false}
                  axisLine={false}
                  tickFormatter={(v) =>
                    formatCurrency(Number(v || 0), currency, usdInrRate, {
                      compact: true,
                      alreadyConverted: true,
                    })
                  }
                />
                <Tooltip
                  contentStyle={{
                    backgroundColor: '#0f172a',
                    borderColor: '#334155',
                    borderRadius: '12px',
                    fontSize: '12px',
                    color: '#fff',
                    boxShadow: '0 10px 25px rgba(0,0,0,0.5)',
                  }}
                  formatter={(value: any, name: any): [string, string] => {
                    const formatted = formatCurrency(Number(value || 0), currency, usdInrRate, {
                      alreadyConverted: true,
                    });
                    if (name === 'compareDisplay' || name === 'Yesterday (Same Hour)') {
                      return [formatted, 'Yesterday (Same Hour)'];
                    }
                    return [formatted, 'Sales'];
                  }}
                  labelFormatter={(label: any, payload: any) => {
                    const pt = payload?.[0]?.payload;
                    return pt ? `${pt.fullLabel} • ${pt.orders} order(s)` : String(label ?? '');
                  }}
                />
                {timeframe === 'today' && (
                  <Area
                    type="monotone"
                    dataKey="compareDisplay"
                    name="compareDisplay"
                    stroke="#64748b"
                    strokeWidth={1.75}
                    strokeDasharray="4 4"
                    fill="none"
                    dot={false}
                  />
                )}
                <Area
                  type="monotone"
                  dataKey="revenueDisplay"
                  name="revenueDisplay"
                  stroke="#10b981"
                  strokeWidth={2.75}
                  fillOpacity={1}
                  fill="url(#shopifySalesGrad)"
                  dot={{ r: 2.5, fill: '#10b981', strokeWidth: 0 }}
                  activeDot={{ r: 5.5, fill: '#34d399', stroke: '#0f172a', strokeWidth: 2 }}
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>

          <div className="pt-2.5 border-t border-slate-800/80 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-400">
            <span>
              Selected Range Revenue:{' '}
              <strong className="text-white">{formatMoney(periodStats.curRevenue)}</strong>{' '}
              <span className="text-slate-500">({formatAltMoney(periodStats.curRevenue)})</span>
            </span>
            <span>
              Paid Orders: <strong className="text-white">{periodStats.curOrders}</strong> • Attempts:{' '}
              <strong className="text-slate-300">{periodStats.curAttempts}</strong>
            </span>
          </div>
        </div>

        {/* Right 4 Cols: Sales By Product Bars + Order Funnel */}
        <div className="lg:col-span-4 space-y-5">
          {/* Shopify "Sales by product" leaderboard */}
          <div className="p-5 rounded-2xl bg-slate-900/80 border border-slate-800 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-black text-white">Total Sales by Product</h3>
              <Link to="/products" className="text-xs font-bold text-emerald-400 hover:underline">
                Products →
              </Link>
            </div>

            {topPeriodBundles.length === 0 ? (
              <div className="py-8 text-center text-xs text-slate-500">
                No completed bundle sales in this view.
              </div>
            ) : (
              <div className="space-y-3">
                {topPeriodBundles.map((b) => {
                  const pct = Math.max(6, Math.round((b.revenueInr / topBundleMaxRev) * 100));
                  return (
                    <div key={b.id} className="space-y-1.5">
                      <div className="flex items-center justify-between gap-2 text-xs">
                        <span className="font-semibold text-slate-200 truncate">{b.name}</span>
                        <span className="font-black text-white shrink-0 tabular-nums">
                          {formatMoney(b.revenueInr)}
                        </span>
                      </div>
                      <div className="w-full h-2 rounded-full bg-slate-950 overflow-hidden border border-slate-800/80">
                        <div
                          className="h-full rounded-full bg-gradient-to-r from-emerald-500 to-teal-400"
                          style={{ width: `${pct}%` }}
                        />
                      </div>
                      <div className="flex items-center justify-between text-[10.5px] text-slate-400">
                        <span>{b.sales_count} units sold</span>
                        <span>{formatAltMoney(b.revenueInr)}</span>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* Fulfillment & Pending Actions Card */}
          <div className="p-5 rounded-2xl bg-slate-900/80 border border-slate-800 space-y-3">
            <div className="flex items-center justify-between">
              <h4 className="text-xs font-black uppercase tracking-wider text-slate-300">
                Order Fulfillment Health
              </h4>
              <span className="text-[11px] font-bold text-emerald-400">
                {periodStats.conversionPct}% Success
              </span>
            </div>

            <div className="grid grid-cols-3 gap-2 text-center">
              <div className="p-2.5 rounded-xl bg-emerald-500/10 border border-emerald-500/20">
                <div className="text-base font-black text-emerald-300">{paidOrders.length}</div>
                <div className="text-[10px] font-bold text-slate-400">Paid</div>
              </div>
              <div className="p-2.5 rounded-xl bg-amber-500/10 border border-amber-500/25">
                <div className="text-base font-black text-amber-300">{livePendingOrders}</div>
                <div className="text-[10px] font-bold text-slate-400">Pending</div>
              </div>
              <div className="p-2.5 rounded-xl bg-rose-500/10 border border-rose-500/20">
                <div className="text-base font-black text-rose-300">{liveFailedOrders}</div>
                <div className="text-[10px] font-bold text-slate-400">Failed</div>
              </div>
            </div>

            <Link
              to="/orders"
              className="w-full py-2.5 px-3 rounded-xl bg-emerald-500/15 hover:bg-emerald-500/25 border border-emerald-500/30 text-xs font-extrabold text-emerald-300 flex items-center justify-center gap-1.5 transition-colors"
            >
              <Send className="w-3.5 h-3.5" />
              <span>Pending Orders &amp; Resend Mail</span>
              <ArrowUpRight className="w-3.5 h-3.5" />
            </Link>
          </div>
        </div>
      </div>

      {/* RECENT STORE ORDERS SNAPSHOT */}
      <div className="p-4 sm:p-6 rounded-2xl bg-slate-900/80 border border-slate-800 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="text-sm font-black text-white">Recent Store Orders</h3>
            <p className="text-xs text-slate-400 font-medium">
              Live checkout feed • displaying amounts in {currency}
            </p>
          </div>
          <Link
            to="/orders"
            className="px-3.5 py-1.5 rounded-xl bg-purple-600/20 hover:bg-purple-600/30 border border-purple-500/30 text-purple-300 text-xs font-bold transition-all shrink-0"
          >
            All Orders ({orders.length}) →
          </Link>
        </div>

        <div className="overflow-x-auto -mx-1 px-1">
          <table className="w-full text-left border-collapse text-xs min-w-[640px]">
            <thead>
              <tr className="border-b border-slate-800 text-slate-400 uppercase text-[10px] font-black whitespace-nowrap">
                <th className="py-2.5 px-3">Order</th>
                <th className="py-2.5 px-3">Customer</th>
                <th className="py-2.5 px-3">Items</th>
                <th className="py-2.5 px-3">Total ({currency})</th>
                <th className="py-2.5 px-3">Payment</th>
                <th className="py-2.5 px-3">Status</th>
                <th className="py-2.5 px-3">Drive Access</th>
                <th className="py-2.5 px-3 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/60 text-slate-200">
              {orders.length === 0 ? (
                <tr>
                  <td colSpan={8} className="py-12 text-center text-slate-500">
                    <div className="flex flex-col items-center justify-center gap-2">
                      <ShoppingCart className="w-8 h-8 text-slate-600" />
                      <p className="text-sm font-bold text-slate-300">No orders yet</p>
                      <p className="text-xs text-slate-500 max-w-sm">
                        Incoming customer transactions will appear here live.
                      </p>
                    </div>
                  </td>
                </tr>
              ) : (
                orders.slice(0, 6).map((order: any) => (
                  <tr key={order.id} className="hover:bg-slate-800/30 transition-colors">
                    <td className="py-3 px-3 font-mono font-bold text-purple-300 whitespace-nowrap">
                      {order.order_number}
                    </td>
                    <td className="py-3 px-3 whitespace-nowrap">
                      <div className="font-bold text-white">
                        {order.customer.first_name} {order.customer.last_name || ''}
                      </div>
                      <div className="text-[11px] text-slate-400">{order.customer.email}</div>
                    </td>
                    <td className="py-3 px-3 max-w-[200px] truncate">
                      {order.items.map((it: any) => it.name).join(', ')}
                    </td>
                    <td className="py-3 px-3 font-black text-white whitespace-nowrap tabular-nums">
                      <div>{formatMoney(order.total)}</div>
                      <div className="text-[10px] font-medium text-slate-400">
                        {formatAltMoney(order.total)}
                      </div>
                    </td>
                    <td className="py-3 px-3 text-slate-400 font-medium whitespace-nowrap">
                      {order.payment_method}
                    </td>
                    <td className="py-3 px-3 whitespace-nowrap">
                      <span
                        className={`px-2 py-0.5 rounded-md text-[10px] font-black uppercase tracking-wider ${
                          order.status === 'completed'
                            ? 'bg-emerald-500/10 text-emerald-400 border border-emerald-500/20'
                            : order.status === 'processing'
                            ? 'bg-blue-500/10 text-blue-400 border border-blue-500/20'
                            : 'bg-amber-500/10 text-amber-400 border border-amber-500/20'
                        }`}
                      >
                        {order.status}
                      </span>
                    </td>
                    <td className="py-3 px-3 whitespace-nowrap">
                      {order.google_drive_sent ? (
                        <span className="inline-flex items-center gap-1 text-[11px] font-bold text-emerald-400">
                          <CheckCircle2 className="w-3.5 h-3.5" />
                          <span>Delivered</span>
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 text-[11px] font-bold text-amber-400">
                          <AlertTriangle className="w-3.5 h-3.5" />
                          <span>Pending</span>
                        </span>
                      )}
                    </td>
                    <td className="py-3 px-3 text-right whitespace-nowrap">
                      <button
                        onClick={() => handleDelete(order)}
                        className="p-2 rounded-lg bg-rose-500/10 hover:bg-rose-500/25 text-rose-400 border border-rose-500/20 hover:border-rose-500/40 transition-colors"
                        title="Delete order"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
