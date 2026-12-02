import React from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import {
  IndianRupee,
  DollarSign,
  ShoppingCart,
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
  Download,
  Megaphone,
  Layers,
  ShieldCheck,
  MessageCircle,
  Sparkles,
  Calendar,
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
import { Order } from '../api/types';
import StatCard from '../components/common/StatCard';
import { formatCurrency } from '../lib/utils';
import { useBackendHealth } from '../context/BackendHealthContext';
import { useToast } from '../context/ToastContext';
import { useCurrency } from '../context/CurrencyContext';
import {
  aggregateProductRevenue,
  AttributionDimension,
  buildWhatsAppUrl,
  classifyOrderChannel,
  exportOrdersToCsv,
  getIstDateKey,
  getIstHour,
  getOrderBumps,
  OrderChannel,
  resolveAttributionValue,
} from '../lib/analytics';

type SalesTimeframe = 'today' | 'yesterday' | '7d' | '30d' | 'month' | 'custom' | 'all';
type ChartMetricMode = 'revenue' | 'orders' | 'cumulative';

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

function formatTimeAgo(iso: string): string {
  const ts = new Date(iso).getTime();
  if (isNaN(ts) || ts <= 0) return '—';
  const mins = Math.max(0, Math.floor((Date.now() - ts) / 60000));
  if (mins < 1) return 'Just now';
  if (mins < 60) return `${mins}m ago`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `${hrs}h ago`;
  const days = Math.floor(hrs / 24);
  return `${days}d ago`;
}

const CHANNEL_ORDER: OrderChannel[] = [
  'Meta Ads',
  'Direct / Bio',
  'Google Organic',
  'ChatGPT / AI',
  'Reseller',
];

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
    formatAltMoney,
  } = useCurrency();

  const [timeframe, setTimeframe] = React.useState<SalesTimeframe>('today');
  const [chartMode, setChartMode] = React.useState<ChartMetricMode>('revenue');
  const [autoRefresh, setAutoRefresh] = React.useState<boolean>(true);
  const [productScope, setProductScope] = React.useState<'period' | 'all'>('period');
  const [attrDim, setAttrDim] = React.useState<AttributionDimension>('adset');
  const [verifyingOrderId, setVerifyingOrderId] = React.useState<string | null>(null);

  const now = new Date();
  const todayKey = getIstDateKey(now);
  const yesterdayKey = getIstDateKey(new Date(now.getTime() - 24 * 60 * 60 * 1000));
  const dayBeforeKey = getIstDateKey(new Date(now.getTime() - 2 * 24 * 60 * 60 * 1000));
  const sevenDaysAgoKey = getIstDateKey(new Date(now.getTime() - 6 * 24 * 60 * 60 * 1000));

  const [customStart, setCustomStart] = React.useState<string>(sevenDaysAgoKey);
  const [customEnd, setCustomEnd] = React.useState<string>(todayKey);

  // Per-timeframe Ad Spend (INR) persisted in localStorage
  const [adSpendInput, setAdSpendInput] = React.useState<string>(() => {
    try {
      return localStorage.getItem('vz_ad_spend_today') || '';
    } catch {
      return '';
    }
  });

  React.useEffect(() => {
    try {
      setAdSpendInput(localStorage.getItem(`vz_ad_spend_${timeframe}`) || '');
    } catch {
      setAdSpendInput('');
    }
  }, [timeframe]);

  const handleAdSpendChange = (val: string) => {
    const cleaned = val.replace(/[^0-9.]/g, '');
    setAdSpendInput(cleaned);
    try {
      localStorage.setItem(`vz_ad_spend_${timeframe}`, cleaned);
    } catch {}
  };

  const { refetch: refetchSummary } = useQuery({
    queryKey: ['daily-summary'],
    queryFn: () => portalApi.getDailySummary(),
    refetchInterval: autoRefresh ? 30000 : false,
  });

  const { data: orders = [], refetch: refetchOrders, isFetching } = useQuery({
    queryKey: ['recent-orders'],
    queryFn: () => portalApi.getOrders(),
    refetchInterval: autoRefresh ? 30000 : false,
  });

  const paidOrders = React.useMemo(
    () => orders.filter((o) => o.status === 'completed'),
    [orders]
  );

  // Quick Fixed Snapshots (All-Time / Today / Yesterday)
  const totalNetRevenue = React.useMemo(
    () => paidOrders.reduce((sum, o) => sum + Number(o.total || 0), 0),
    [paidOrders]
  );
  const todayPaidOrders = React.useMemo(
    () => paidOrders.filter((o) => getIstDateKey(o.date_created) === todayKey),
    [paidOrders, todayKey]
  );
  const yesterdayPaidOrders = React.useMemo(
    () => paidOrders.filter((o) => getIstDateKey(o.date_created) === yesterdayKey),
    [paidOrders, yesterdayKey]
  );
  const todayNetRevenue = todayPaidOrders.reduce((s, o) => s + Number(o.total || 0), 0);
  const yesterdayNetRevenue = yesterdayPaidOrders.reduce((s, o) => s + Number(o.total || 0), 0);

  const livePendingOrders = orders.filter(
    (o) => o.status === 'pending' || o.status === 'processing' || o.status === 'on-hold'
  ).length;
  const liveFailedOrders = orders.filter((o) => o.status === 'failed').length;

  // Build Period Windows & Comparison Sets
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

    const monthPrefix = todayKey.slice(0, 7); // YYYY-MM

    let curPaid: Order[] = paidOrders;
    let prevPaid: Order[] = [];
    let curAllAttempts: Order[] = orders;
    let hasComparison = true;
    let comparisonLabel = 'vs yesterday';

    if (timeframe === 'today') {
      curPaid = todayPaidOrders;
      prevPaid = yesterdayPaidOrders;
      curAllAttempts = orders.filter((o) => getIstDateKey(o.date_created) === todayKey);
      comparisonLabel = 'vs yesterday';
    } else if (timeframe === 'yesterday') {
      curPaid = yesterdayPaidOrders;
      prevPaid = paidOrders.filter((o) => getIstDateKey(o.date_created) === dayBeforeKey);
      curAllAttempts = orders.filter((o) => getIstDateKey(o.date_created) === yesterdayKey);
      comparisonLabel = 'vs prior day';
    } else if (timeframe === '7d') {
      const curSet = makeKeySet(6, 0);
      const prevSet = makeKeySet(13, 7);
      curPaid = paidOrders.filter((o) => curSet.has(getIstDateKey(o.date_created)));
      prevPaid = paidOrders.filter((o) => prevSet.has(getIstDateKey(o.date_created)));
      curAllAttempts = orders.filter((o) => curSet.has(getIstDateKey(o.date_created)));
      comparisonLabel = 'vs prev 7d';
    } else if (timeframe === '30d') {
      const curSet = makeKeySet(29, 0);
      const prevSet = makeKeySet(59, 30);
      curPaid = paidOrders.filter((o) => curSet.has(getIstDateKey(o.date_created)));
      prevPaid = paidOrders.filter((o) => prevSet.has(getIstDateKey(o.date_created)));
      curAllAttempts = orders.filter((o) => curSet.has(getIstDateKey(o.date_created)));
      comparisonLabel = 'vs prev 30d';
    } else if (timeframe === 'month') {
      curPaid = paidOrders.filter((o) => getIstDateKey(o.date_created).startsWith(monthPrefix));
      curAllAttempts = orders.filter((o) => getIstDateKey(o.date_created).startsWith(monthPrefix));
      hasComparison = false;
      comparisonLabel = 'this month';
    } else if (timeframe === 'custom') {
      const start = customStart <= customEnd ? customStart : customEnd;
      const end = customStart <= customEnd ? customEnd : customStart;
      curPaid = paidOrders.filter((o) => {
        const k = getIstDateKey(o.date_created);
        return k >= start && k <= end;
      });
      curAllAttempts = orders.filter((o) => {
        const k = getIstDateKey(o.date_created);
        return k >= start && k <= end;
      });
      hasComparison = false;
      comparisonLabel = `${start} to ${end}`;
    } else {
      hasComparison = false;
      comparisonLabel = 'all-time';
    }

    const curRevenue = curPaid.reduce((sum, o) => sum + Number(o.total || 0), 0);
    const prevRevenue = prevPaid.reduce((sum, o) => sum + Number(o.total || 0), 0);
    const curOrders = curPaid.length;
    const prevOrders = prevPaid.length;
    const curAov = curOrders > 0 ? curRevenue / curOrders : 0;
    const prevAov = prevOrders > 0 ? prevRevenue / prevOrders : 0;
    const curCustomers = new Set(curPaid.map((o) => o.customer?.email).filter(Boolean)).size;
    const prevCustomers = new Set(prevPaid.map((o) => o.customer?.email).filter(Boolean)).size;

    const conversionPct =
      curAllAttempts.length > 0 ? Math.round((curOrders / curAllAttempts.length) * 100) : 0;

    const periodPending = curAllAttempts.filter(
      (o) => o.status === 'pending' || o.status === 'processing' || o.status === 'on-hold' || o.status === 'failed'
    );
    const recoverableRevenue = periodPending.reduce((sum, o) => sum + Number(o.total || 0), 0);

    // Meta Ads attribution revenue
    const metaPaid = curPaid.filter((o) => classifyOrderChannel(o) === 'Meta Ads');
    const metaRevenue = metaPaid.reduce((sum, o) => sum + Number(o.total || 0), 0);
    const metaSharePct = curRevenue > 0 ? Math.round((metaRevenue / curRevenue) * 100) : 0;

    // Order bumps & coupons
    let bumpOrdersCount = 0;
    let bumpRevenue = 0;
    let couponOrdersCount = 0;
    let discountTotal = 0;

    curPaid.forEach((o) => {
      const bumps = getOrderBumps(o);
      if (bumps.length > 0) {
        bumpOrdersCount += 1;
        bumpRevenue += bumps.reduce((s, b) => s + Number(b.price || 0), 0);
      }
      if (o.coupon_code || (o.discount_amount && o.discount_amount > 0)) {
        couponOrdersCount += 1;
        discountTotal += Number(o.discount_amount || 0);
      }
    });

    const bumpAttachPct = curOrders > 0 ? Math.round((bumpOrdersCount / curOrders) * 100) : 0;

    // CAPI, Email & Tamper Health across paid orders
    const capiDeliveredCount = curPaid.filter((o) =>
      ['sent', 'delivered', 'ok', 'success'].includes(String(o.purchase_event_status || '').toLowerCase())
    ).length;
    const emailDeliveredCount = curPaid.filter(
      (o) => o.google_drive_sent || String(o.email_delivery_status || '').toLowerCase() === 'delivered'
    ).length;
    const tamperAlertsCount = curAllAttempts.filter((o) => Boolean(o.security_tamper_flag)).length;

    const capiPct = curOrders > 0 ? Math.round((capiDeliveredCount / curOrders) * 100) : 0;
    const emailPct = curOrders > 0 ? Math.round((emailDeliveredCount / curOrders) * 100) : 0;

    return {
      curPaid,
      curAllAttempts,
      periodPending,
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
      recoverableRevenue,
      metaPaidCount: metaPaid.length,
      metaRevenue,
      metaSharePct,
      bumpOrdersCount,
      bumpRevenue,
      bumpAttachPct,
      couponOrdersCount,
      discountTotal,
      capiDeliveredCount,
      capiPct,
      emailDeliveredCount,
      emailPct,
      tamperAlertsCount,
      hasComparison,
      comparisonLabel,
    };
  }, [
    orders,
    paidOrders,
    todayPaidOrders,
    yesterdayPaidOrders,
    timeframe,
    todayKey,
    yesterdayKey,
    dayBeforeKey,
    customStart,
    customEnd,
  ]);

  // Chart data (Hourly for Today/Yesterday, Daily for 7d/30d/Month/Custom/All)
  const chartData = React.useMemo(() => {
    if (timeframe === 'today' || timeframe === 'yesterday') {
      const primaryBuckets = Array.from({ length: 24 }, () => ({ revenueInr: 0, orders: 0 }));
      const compareBuckets = Array.from({ length: 24 }, () => ({ revenueInr: 0, orders: 0 }));

      const targetKey = timeframe === 'today' ? todayKey : yesterdayKey;
      const compareKey = timeframe === 'today' ? yesterdayKey : dayBeforeKey;

      paidOrders.forEach((o) => {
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

      let runningInr = 0;
      return Array.from({ length: 24 }, (_, h) => {
        runningInr += primaryBuckets[h].revenueInr;
        const primaryMetric =
          chartMode === 'orders'
            ? primaryBuckets[h].orders
            : chartMode === 'cumulative'
            ? Number(convertAmount(runningInr).toFixed(2))
            : Number(convertAmount(primaryBuckets[h].revenueInr).toFixed(2));
        return {
          displayLabel: formatHourSlot(h),
          fullLabel: `${formatHourSlot(h)} – ${formatHourSlot((h + 1) % 24)} IST`,
          revenueInr: primaryBuckets[h].revenueInr,
          metricValue: primaryMetric,
          compareDisplay:
            chartMode === 'revenue'
              ? Number(convertAmount(compareBuckets[h].revenueInr).toFixed(2))
              : undefined,
          orders: primaryBuckets[h].orders,
        };
      });
    }

    const dailyMap = new Map<string, { revenueInr: number; orders: number }>();
    periodStats.curPaid.forEach((o) => {
      const key = getIstDateKey(o.date_created);
      if (!key) return;
      const existing = dailyMap.get(key) || { revenueInr: 0, orders: 0 };
      existing.revenueInr += Number(o.total || 0);
      existing.orders += 1;
      dailyMap.set(key, existing);
    });

    let startDate = new Date();
    let endDate = new Date();

    if (timeframe === '7d') {
      startDate = new Date(endDate.getTime() - 6 * 24 * 60 * 60 * 1000);
    } else if (timeframe === '30d') {
      startDate = new Date(endDate.getTime() - 29 * 24 * 60 * 60 * 1000);
    } else if (timeframe === 'month') {
      startDate = new Date(`${todayKey.slice(0, 7)}-01T00:00:00+05:30`);
    } else if (timeframe === 'custom') {
      const s = customStart <= customEnd ? customStart : customEnd;
      const e = customStart <= customEnd ? customEnd : customStart;
      startDate = new Date(`${s}T00:00:00+05:30`);
      endDate = new Date(`${e}T23:59:59+05:30`);
    } else {
      let earliest = new Date(endDate.getTime() - 6 * 24 * 60 * 60 * 1000);
      paidOrders.forEach((o) => {
        const d = new Date(o.date_created);
        if (!isNaN(d.getTime()) && d.getFullYear() >= 2025 && d < earliest) earliest = d;
      });
      startDate = earliest;
    }

    const points: Array<{
      displayLabel: string;
      fullLabel: string;
      revenueInr: number;
      metricValue: number;
      compareDisplay?: number;
      orders: number;
    }> = [];

    const cur = new Date(startDate);
    cur.setHours(0, 0, 0, 0);
    const end = new Date(endDate);
    end.setHours(23, 59, 59, 999);

    let runningInr = 0;
    let safety = 0;
    while (cur <= end && safety < 400) {
      safety++;
      const key = getIstDateKey(cur);
      const dayData = dailyMap.get(key) || { revenueInr: 0, orders: 0 };
      runningInr += dayData.revenueInr;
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

      const metricValue =
        chartMode === 'orders'
          ? dayData.orders
          : chartMode === 'cumulative'
          ? Number(convertAmount(runningInr).toFixed(2))
          : Number(convertAmount(dayData.revenueInr).toFixed(2));

      points.push({
        displayLabel: isToday ? 'Today' : isYesterday ? 'Yest' : dayMonth,
        fullLabel: fullDateStr + (isToday ? ' (Today)' : isYesterday ? ' (Yesterday)' : ''),
        revenueInr: dayData.revenueInr,
        metricValue,
        orders: dayData.orders,
      });

      cur.setDate(cur.getDate() + 1);
    }

    return points;
  }, [
    paidOrders,
    periodStats.curPaid,
    timeframe,
    todayKey,
    yesterdayKey,
    dayBeforeKey,
    customStart,
    customEnd,
    chartMode,
    convertAmount,
  ]);

  const peakPoint = React.useMemo(() => {
    return chartData.reduce(
      (best, pt) => (pt.revenueInr > best.revenueInr ? pt : best),
      chartData[0] || { fullLabel: '—', revenueInr: 0, orders: 0 }
    );
  }, [chartData]);

  // Period-Accurate Product Breakdown (No silent fallback to All-Time when Today is ₹0!)
  const topBundles = React.useMemo(() => {
    const source = productScope === 'period' ? periodStats.curPaid : paidOrders;
    return aggregateProductRevenue(source).slice(0, 6);
  }, [productScope, periodStats.curPaid, paidOrders]);

  const topBundleMaxRev = Math.max(1, topBundles[0]?.revenueInr || 1);

  // Channel Breakdown for Selected Period
  const channelStats = React.useMemo(() => {
    const stats = new Map<
      OrderChannel,
      { channel: OrderChannel; paidOrders: number; attempts: number; revenueInr: number }
    >();
    CHANNEL_ORDER.forEach((ch) =>
      stats.set(ch, { channel: ch, paidOrders: 0, attempts: 0, revenueInr: 0 })
    );

    periodStats.curAllAttempts.forEach((o) => {
      const ch = classifyOrderChannel(o);
      const bucket = stats.get(ch)!;
      bucket.attempts += 1;
      if (o.status === 'completed') {
        bucket.paidOrders += 1;
        bucket.revenueInr += Number(o.total || 0);
      }
    });

    return Array.from(stats.values()).sort(
      (a, b) => b.revenueInr - a.revenueInr || b.attempts - a.attempts
    );
  }, [periodStats.curAllAttempts]);

  const maxChannelRevenue = Math.max(1, channelStats[0]?.revenueInr || 1);

  // Meta Ads Dimension Leaderboard (Ad Sets / Ads / Campaigns / Placements)
  const metaLeaderboard = React.useMemo(() => {
    const map = new Map<
      string,
      { name: string; paidOrders: number; attempts: number; revenueInr: number }
    >();

    periodStats.curAllAttempts.forEach((o) => {
      const attr = o.meta_attribution;
      const isMeta = classifyOrderChannel(o) === 'Meta Ads';
      if (!isMeta && !attr?.utmCampaign && !attr?.utmTerm && !attr?.utmContent) {
        return;
      }
      const key = resolveAttributionValue(o, attrDim);
      const cur = map.get(key) || { name: key, paidOrders: 0, attempts: 0, revenueInr: 0 };
      cur.attempts += 1;
      if (o.status === 'completed') {
        cur.paidOrders += 1;
        cur.revenueInr += Number(o.total || 0);
      }
      map.set(key, cur);
    });

    return Array.from(map.values())
      .sort((a, b) => b.revenueInr - a.revenueInr || b.paidOrders - a.paidOrders || b.attempts - a.attempts)
      .slice(0, 10);
  }, [periodStats.curAllAttempts, attrDim]);

  // ROAS & Profit Calculator Metrics
  const adSpendInr = Number(adSpendInput) > 0 ? Number(adSpendInput) : 0;
  const totalRoas = adSpendInr > 0 ? periodStats.curRevenue / adSpendInr : 0;
  const metaOnlyRoas = adSpendInr > 0 ? periodStats.metaRevenue / adSpendInr : 0;
  const blendedCpa =
    adSpendInr > 0 && periodStats.curOrders > 0 ? adSpendInr / periodStats.curOrders : 0;
  const netProfitInr = periodStats.curRevenue - adSpendInr;
  const netMarginPct =
    periodStats.curRevenue > 0 ? Math.round((netProfitInr / periodStats.curRevenue) * 100) : 0;

  // Abandoned Checkout Recovery Queue (period pending/failed, or last 48h if current period empty)
  const recoveryQueue = React.useMemo(() => {
    const hasContact = (o: Order) => Boolean(o.customer?.phone || o.customer?.email);
    const inPeriod = periodStats.periodPending.filter(hasContact);
    if (inPeriod.length > 0) {
      return { isFallback48h: false, items: inPeriod.slice(0, 8) };
    }
    const cutoff = Date.now() - 48 * 60 * 60 * 1000;
    const recent = orders
      .filter(
        (o) =>
          (o.status === 'pending' || o.status === 'processing' || o.status === 'failed') &&
          hasContact(o) &&
          new Date(o.date_created).getTime() >= cutoff
      )
      .slice(0, 8);
    return { isFallback48h: true, items: recent };
  }, [periodStats.periodPending, orders]);

  const handleQuickVerifyCashfree = async (order: Order) => {
    const id = String(order.order_number || order.id);
    setVerifyingOrderId(String(order.id));
    try {
      const res = await portalApi.verifyOrderCashfree(id, true);
      if (res.paid) {
        queryClient.invalidateQueries({ queryKey: ['recent-orders'] });
        queryClient.invalidateQueries({ queryKey: ['orders'] });
        queryClient.invalidateQueries({ queryKey: ['daily-summary'] });
        success(
          'Cashfree Paid Verified',
          `Order #${res.orderNumber} is PAID (₹${res.orderAmount}) and moved to Completed.`
        );
      } else {
        error(
          'Still Unpaid on Cashfree',
          `Status: ${res.cashfreeStatus || 'ACTIVE'}. Send WhatsApp follow-up to recover!`
        );
      }
    } catch (err: any) {
      error('Verification Error', err?.message || 'Could not reach Cashfree PG API');
    } finally {
      setVerifyingOrderId(null);
    }
  };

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

  const handleDelete = (order: Order) => {
    if (confirm(`Permanently delete order #${order.order_number}?`)) {
      deleteMutation.mutate(order.id);
    }
  };

  const timeframeHeading: Record<SalesTimeframe, string> = {
    today: "Today's Hourly Sales",
    yesterday: "Yesterday's Hourly Sales",
    '7d': 'Last 7 Days Sales',
    '30d': 'Last 30 Days Sales',
    month: 'This Month Sales Curve',
    custom: `Custom Range (${customStart} → ${customEnd})`,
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

      {/* TOP EXECUTIVE CONTROL BAR */}
      <div className="flex flex-col xl:flex-row xl:items-center justify-between gap-4 pb-4 border-b border-slate-800/80">
        <div>
          <div className="flex flex-wrap items-center gap-2 mb-1.5">
            <span className="inline-flex items-center gap-2 px-2.5 py-1 rounded-full bg-emerald-500/10 border border-emerald-500/25 text-emerald-400 text-[11px] font-black uppercase tracking-wider">
              <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
              <span>Live Analytics • vaultzet.shop</span>
            </span>
            <button
              type="button"
              onClick={() => setAutoRefresh((v) => !v)}
              className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full border text-[10.5px] font-black uppercase tracking-wider transition-all ${
                autoRefresh
                  ? 'bg-sky-500/10 border-sky-500/30 text-sky-300'
                  : 'bg-slate-900 border-slate-800 text-slate-400'
              }`}
              title="Toggle 30-second automatic refresh"
            >
              <RefreshCw className={`w-3 h-3 ${isFetching && autoRefresh ? 'animate-spin' : ''}`} />
              <span>Auto-Sync: {autoRefresh ? '30s ON' : 'OFF'}</span>
            </button>
          </div>
          <h1 className="text-2xl sm:text-3xl font-black text-white tracking-tight">
            Sales &amp; Ads Command Center
          </h1>
          <p className="text-xs sm:text-sm text-slate-400 font-medium mt-0.5">
            Real-time revenue, Meta Ads attribution, ROAS profit math &amp; 1-click checkout recovery
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {/* Timeframe Bar */}
          <div className="inline-flex items-center bg-slate-900 p-1 rounded-xl border border-slate-800 overflow-x-auto max-w-full">
            {(
              [
                { key: 'today', label: 'Today' },
                { key: 'yesterday', label: 'Yest' },
                { key: '7d', label: '7D' },
                { key: '30d', label: '30D' },
                { key: 'month', label: 'Month' },
                { key: 'custom', label: 'Custom' },
                { key: 'all', label: 'All' },
              ] as const
            ).map((t) => (
              <button
                key={t.key}
                type="button"
                onClick={() => setTimeframe(t.key)}
                className={`px-2.5 sm:px-3 py-1.5 rounded-lg text-xs font-extrabold whitespace-nowrap transition-all ${
                  timeframe === t.key
                    ? 'bg-emerald-500 text-slate-950 shadow-xs'
                    : 'text-slate-400 hover:text-white hover:bg-slate-800/70'
                }`}
              >
                {t.label}
              </button>
            ))}
          </div>

          {/* Live Currency Switcher */}
          <div className="flex items-center gap-1 bg-slate-900 border border-slate-800 rounded-xl p-1">
            <button
              type="button"
              onClick={() => setCurrency('INR')}
              className={`px-2.5 py-1.5 rounded-lg text-xs font-black transition-all ${
                currency === 'INR' ? 'bg-white text-slate-950 shadow-xs' : 'text-slate-400 hover:text-white'
              }`}
            >
              ₹
            </button>
            <button
              type="button"
              onClick={() => setCurrency('USD')}
              className={`px-2.5 py-1.5 rounded-lg text-xs font-black transition-all ${
                currency === 'USD' ? 'bg-white text-slate-950 shadow-xs' : 'text-slate-400 hover:text-white'
              }`}
            >
              $
            </button>
            <button
              type="button"
              onClick={refreshRate}
              disabled={isRefreshingRate}
              className="hidden sm:inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-slate-950 border border-slate-800 text-[10.5px] font-mono text-emerald-300 hover:border-emerald-500/40"
              title={`Click to refresh live FX rate (${rateSource})`}
            >
              <span>₹{usdInrRate.toFixed(1)}</span>
              <RefreshCw className={`w-3 h-3 ${isRefreshingRate ? 'animate-spin' : ''}`} />
            </button>
          </div>

          <button
            type="button"
            onClick={() => {
              if (periodStats.curAllAttempts.length === 0) {
                error('Nothing to Export', 'No orders found inside the selected timeframe.');
                return;
              }
              exportOrdersToCsv(
                periodStats.curAllAttempts,
                `vaultzet-orders-${timeframe}-${todayKey}.csv`
              );
              success('CSV Downloaded', `Exported ${periodStats.curAllAttempts.length} order rows.`);
            }}
            className="px-3 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 border border-slate-800 text-slate-200 text-xs font-bold inline-flex items-center gap-1.5"
            title="Download filtered orders as CSV"
          >
            <Download className="w-3.5 h-3.5 text-purple-400" />
            <span className="hidden sm:inline">CSV</span>
          </button>

          <button
            type="button"
            onClick={() => {
              refetchSummary();
              refetchOrders();
            }}
            className="px-3 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 border border-slate-800 text-slate-200 text-xs font-bold inline-flex items-center gap-1.5"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${isFetching ? 'animate-spin text-emerald-400' : ''}`} />
            <span className="hidden sm:inline">Refresh</span>
          </button>
        </div>
      </div>

      {/* Custom Date Range Pickers */}
      {timeframe === 'custom' && (
        <div className="p-3.5 rounded-2xl bg-slate-900/90 border border-emerald-500/30 flex flex-wrap items-center gap-3 text-xs">
          <div className="flex items-center gap-1.5 font-bold text-emerald-300">
            <Calendar className="w-4 h-4" />
            <span>Custom IST Date Range:</span>
          </div>
          <label className="flex items-center gap-2 text-slate-300">
            <span>From</span>
            <input
              type="date"
              value={customStart}
              max={todayKey}
              onChange={(e) => setCustomStart(e.target.value)}
              className="px-2.5 py-1.5 rounded-lg bg-slate-950 border border-slate-700 text-white font-mono"
            />
          </label>
          <label className="flex items-center gap-2 text-slate-300">
            <span>To</span>
            <input
              type="date"
              value={customEnd}
              max={todayKey}
              onChange={(e) => setCustomEnd(e.target.value)}
              className="px-2.5 py-1.5 rounded-lg bg-slate-950 border border-slate-700 text-white font-mono"
            />
          </label>
          <span className="text-slate-400 ml-auto font-medium">
            {periodStats.curOrders} paid / {periodStats.curAttempts} attempts in range
          </span>
        </div>
      )}

      {/* 6 EXECUTIVE KPI CARDS */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-3.5 sm:gap-4">
        <StatCard
          title={`Net Sales (${timeframe === 'all' ? 'All-Time' : timeframe.toUpperCase()})`}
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
          title="Paid Orders & AOV"
          value={`${periodStats.curOrders} (${formatMoney(periodStats.curAov)})`}
          subtitle={
            periodStats.hasComparison
              ? `${periodStats.curCustomers} buyers • ${periodStats.comparisonLabel}: ${periodStats.prevOrders}`
              : `${periodStats.curCustomers} unique verified buyers`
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
          title="Checkout Conversion"
          value={`${periodStats.conversionPct}%`}
          subtitle={`${periodStats.periodPending.length} pending/failed • ${formatMoney(periodStats.recoverableRevenue)} recoverable`}
          trend={
            periodStats.hasComparison
              ? computeDelta(periodStats.curCustomers, periodStats.prevCustomers)
              : undefined
          }
          icon={Activity}
          color="amber"
        />

        <StatCard
          title="Meta Ads Attributed Revenue"
          value={formatMoney(periodStats.metaRevenue)}
          subtitle={`${periodStats.metaSharePct}% of sales • ${periodStats.metaPaidCount} IG/FB orders`}
          icon={Megaphone}
          color="purple"
        />

        <StatCard
          title="Order Bumps & Coupons"
          value={`${periodStats.bumpAttachPct}% Bump (${formatMoney(periodStats.bumpRevenue)})`}
          subtitle={`${periodStats.couponOrdersCount} coupon orders • ${formatMoney(periodStats.discountTotal)} discounts`}
          icon={Sparkles}
          color="emerald"
        />

        <StatCard
          title="CAPI & Delivery Health"
          value={`${periodStats.capiPct}% CAPI • ${periodStats.emailPct}% Mail`}
          subtitle={
            periodStats.tamperAlertsCount > 0
              ? `⚠ ${periodStats.tamperAlertsCount} price tamper alert(s) blocked`
              : `${periodStats.emailDeliveredCount}/${periodStats.curOrders} Drive links delivered`
          }
          icon={ShieldCheck}
          color={periodStats.tamperAlertsCount > 0 ? 'rose' : 'blue'}
        />
      </div>

      {/* LIVE IST SNAPSHOT STRIP: TODAY vs YESTERDAY vs LIFETIME */}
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

      {/* PRIMARY SALES CURVE + SALES BY PRODUCT */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* Left 8 Cols: Sales Curve */}
        <div className="lg:col-span-8 p-4 sm:p-6 rounded-2xl bg-slate-900/80 border border-slate-800 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="text-sm sm:text-base font-black text-white">
                  {timeframeHeading[timeframe]}
                </h2>
                <span className="px-2 py-0.5 rounded-full bg-slate-800 text-[10px] font-bold text-slate-300">
                  {chartMode === 'orders' ? 'ORDERS' : currency}
                </span>
              </div>
              <p className="text-xs text-slate-400 mt-0.5">
                {timeframe === 'today' && chartMode === 'revenue'
                  ? 'Solid emerald: Today hourly • Dashed gray: Yesterday same hour'
                  : 'Verified paid transactions in Asia/Kolkata timezone'}
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <div className="inline-flex items-center bg-slate-950 p-0.5 rounded-lg border border-slate-800 text-[11px] font-bold">
                {(
                  [
                    { id: 'revenue', label: 'Revenue' },
                    { id: 'orders', label: 'Orders' },
                    { id: 'cumulative', label: 'Cumulative' },
                  ] as const
                ).map((m) => (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => setChartMode(m.id)}
                    className={`px-2.5 py-1 rounded-md transition-all ${
                      chartMode === m.id
                        ? 'bg-emerald-500 text-slate-950 font-black'
                        : 'text-slate-400 hover:text-white'
                    }`}
                  >
                    {m.label}
                  </button>
                ))}
              </div>

              <div className="px-3 py-1 rounded-lg bg-slate-950 border border-slate-800 text-xs">
                <span className="text-slate-400">Peak: </span>
                <strong className="text-emerald-400">
                  {peakPoint.revenueInr > 0
                    ? `${peakPoint.fullLabel.split(',')[0]} (${formatMoney(peakPoint.revenueInr)})`
                    : 'No sales'}
                </strong>
              </div>
            </div>
          </div>

          <div className="h-64 sm:h-72 w-full pt-2">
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
                    chartMode === 'orders'
                      ? String(Math.round(Number(v || 0)))
                      : formatCurrency(Number(v || 0), currency, usdInrRate, {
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
                    if (chartMode === 'orders') {
                      return [`${Math.round(Number(value || 0))} orders`, 'Paid Orders'];
                    }
                    const formatted = formatCurrency(Number(value || 0), currency, usdInrRate, {
                      alreadyConverted: true,
                    });
                    if (name === 'compareDisplay') {
                      return [formatted, 'Yesterday (Same Hour)'];
                    }
                    return [formatted, chartMode === 'cumulative' ? 'Cumulative Sales' : 'Sales'];
                  }}
                  labelFormatter={(label: any, payload: any) => {
                    const pt = payload?.[0]?.payload;
                    return pt ? `${pt.fullLabel} • ${pt.orders} order(s)` : String(label ?? '');
                  }}
                />
                {timeframe === 'today' && chartMode === 'revenue' && (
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
                  dataKey="metricValue"
                  name="metricValue"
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
              Paid: <strong className="text-white">{periodStats.curOrders}</strong> • Attempts:{' '}
              <strong className="text-slate-300">{periodStats.curAttempts}</strong>
            </span>
          </div>
        </div>

        {/* Right 4 Cols: Fixed Period-Accurate Sales By Product + Fulfillment */}
        <div className="lg:col-span-4 space-y-5">
          <div className="p-5 rounded-2xl bg-slate-900/80 border border-slate-800 space-y-4">
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-sm font-black text-white">Top Bundles Sold</h3>
              <div className="inline-flex bg-slate-950 p-0.5 rounded-lg border border-slate-800 text-[10.5px] font-bold">
                <button
                  type="button"
                  onClick={() => setProductScope('period')}
                  className={`px-2 py-1 rounded-md transition-colors ${
                    productScope === 'period' ? 'bg-emerald-500 text-slate-950' : 'text-slate-400 hover:text-white'
                  }`}
                >
                  Period
                </button>
                <button
                  type="button"
                  onClick={() => setProductScope('all')}
                  className={`px-2 py-1 rounded-md transition-colors ${
                    productScope === 'all' ? 'bg-emerald-500 text-slate-950' : 'text-slate-400 hover:text-white'
                  }`}
                >
                  All-Time
                </button>
              </div>
            </div>

            {topBundles.length === 0 ? (
              <div className="py-8 text-center text-xs text-slate-500 space-y-2">
                <p>No completed bundle sales in this period yet.</p>
                <button
                  type="button"
                  onClick={() => setProductScope('all')}
                  className="text-emerald-400 font-bold hover:underline"
                >
                  View All-Time Top Bundles →
                </button>
              </div>
            ) : (
              <div className="space-y-3">
                {topBundles.map((b) => {
                  const pct =
                    b.revenueInr > 0
                      ? Math.max(6, Math.round((b.revenueInr / topBundleMaxRev) * 100))
                      : 4;
                  return (
                    <div key={b.id} className="space-y-1.5">
                      <div className="flex items-center justify-between gap-2 text-xs">
                        <span className="font-semibold text-slate-200 truncate">{b.name}</span>
                        {b.isFreeBonusOnly ? (
                          <span className="px-1.5 py-0.5 rounded bg-emerald-500/15 text-emerald-300 text-[10px] font-black shrink-0">
                            FREE BONUS
                          </span>
                        ) : (
                          <span className="font-black text-white shrink-0 tabular-nums">
                            {formatMoney(b.revenueInr)}
                          </span>
                        )}
                      </div>
                      <div className="w-full h-2 rounded-full bg-slate-950 overflow-hidden border border-slate-800/80">
                        <div
                          className="h-full rounded-full bg-gradient-to-r from-emerald-500 to-teal-400"
                          style={{ width: `${pct}%` }}
                        />
                      </div>
                      <div className="flex items-center justify-between text-[10.5px] text-slate-400">
                        <span>{b.sales_count} units included</span>
                        <span>{b.isFreeBonusOnly ? '₹0 Add-on' : formatAltMoney(b.revenueInr)}</span>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          <div className="p-5 rounded-2xl bg-slate-900/80 border border-slate-800 space-y-3">
            <div className="flex items-center justify-between">
              <h4 className="text-xs font-black uppercase tracking-wider text-slate-300">
                Lifetime Order Status
              </h4>
              <span className="text-[11px] font-bold text-emerald-400">
                {orders.length} Total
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

      {/* TRAFFIC CHANNELS + ROAS PROFIT CALCULATOR */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* Left 7 Cols: Traffic Channel Attribution */}
        <div className="lg:col-span-7 p-5 rounded-2xl bg-slate-900/80 border border-slate-800 space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <h3 className="text-sm sm:text-base font-black text-white flex items-center gap-2">
                <Layers className="w-4 h-4 text-purple-400" />
                <span>Sales by Traffic Channel</span>
              </h3>
              <p className="text-xs text-slate-400 mt-0.5">
                Classified via <code className="text-purple-300">fbc</code>, UTM source, referrer &amp; reseller slugs
              </p>
            </div>
            <span className="text-xs font-bold text-slate-400">
              {periodStats.curOrders} paid
            </span>
          </div>

          <div className="space-y-3">
            {channelStats.map((ch) => {
              const barPct =
                ch.revenueInr > 0
                  ? Math.max(6, Math.round((ch.revenueInr / maxChannelRevenue) * 100))
                  : ch.attempts > 0
                  ? 3
                  : 0;
              const conv = ch.attempts > 0 ? Math.round((ch.paidOrders / ch.attempts) * 100) : 0;

              return (
                <div key={ch.channel} className="p-3 rounded-xl bg-slate-950/60 border border-slate-800/80 space-y-2">
                  <div className="flex items-center justify-between gap-2 text-xs">
                    <span className="font-bold text-white">{ch.channel}</span>
                    <div className="flex items-center gap-3 tabular-nums">
                      <span className="text-[11px] text-slate-400">
                        {ch.paidOrders}/{ch.attempts} ({conv}% conv)
                      </span>
                      <span className="font-black text-emerald-300">
                        {formatMoney(ch.revenueInr)}
                      </span>
                    </div>
                  </div>
                  <div className="w-full h-1.5 rounded-full bg-slate-900 overflow-hidden">
                    <div
                      className="h-full rounded-full bg-gradient-to-r from-purple-500 to-emerald-400"
                      style={{ width: `${barPct}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Right 5 Cols: Meta Ads ROAS & Profit Calculator */}
        <div className="lg:col-span-5 p-5 rounded-2xl bg-slate-900/80 border border-purple-500/25 space-y-4">
          <div>
            <h3 className="text-sm sm:text-base font-black text-white flex items-center gap-2">
              <BarChart3 className="w-4 h-4 text-emerald-400" />
              <span>ROAS &amp; Net Profit Calculator</span>
            </h3>
            <p className="text-xs text-slate-400 mt-0.5">
              Enter your Meta Ad Spend (₹) for this timeframe to compute live ROI
            </p>
          </div>

          <div className="space-y-1.5">
            <label className="text-xs font-bold text-slate-300 block">
              Ad Spend for "{timeframe.toUpperCase()}" (INR)
            </label>
            <div className="relative">
              <span className="absolute left-3.5 top-2.5 text-sm font-black text-slate-400">₹</span>
              <input
                type="text"
                inputMode="decimal"
                value={adSpendInput}
                onChange={(e) => handleAdSpendChange(e.target.value)}
                placeholder="e.g. 1300"
                className="w-full pl-8 pr-4 py-2.5 rounded-xl bg-slate-950 border border-slate-700 focus:border-emerald-400 text-sm font-mono font-bold text-white outline-none"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="p-3.5 rounded-xl bg-slate-950/80 border border-slate-800">
              <div className="text-[10.5px] font-bold uppercase tracking-wider text-slate-400">
                Store ROAS
              </div>
              <div
                className={`text-xl font-black mt-0.5 tabular-nums ${
                  totalRoas >= 2 ? 'text-emerald-400' : totalRoas >= 1 ? 'text-amber-300' : 'text-slate-200'
                }`}
              >
                {adSpendInr > 0 ? `${totalRoas.toFixed(2)}x` : '—'}
              </div>
              <div className="text-[10.5px] text-slate-500">
                Meta-only: {adSpendInr > 0 ? `${metaOnlyRoas.toFixed(2)}x` : '—'}
              </div>
            </div>

            <div className="p-3.5 rounded-xl bg-slate-950/80 border border-slate-800">
              <div className="text-[10.5px] font-bold uppercase tracking-wider text-slate-400">
                Cost / Order (CPA)
              </div>
              <div className="text-xl font-black text-sky-300 mt-0.5 tabular-nums">
                {blendedCpa > 0 ? formatMoney(Math.round(blendedCpa)) : '—'}
              </div>
              <div className="text-[10.5px] text-slate-500">
                Across {periodStats.curOrders} paid orders
              </div>
            </div>

            <div className="col-span-2 p-3.5 rounded-xl bg-slate-950/80 border border-slate-800 flex items-center justify-between">
              <div>
                <div className="text-[10.5px] font-bold uppercase tracking-wider text-slate-400">
                  Net Profit (Sales − Ad Spend)
                </div>
                <div
                  className={`text-xl font-black mt-0.5 tabular-nums ${
                    netProfitInr >= 0 ? 'text-emerald-400' : 'text-rose-400'
                  }`}
                >
                  {formatMoney(netProfitInr)}
                </div>
              </div>
              <span
                className={`px-2.5 py-1 rounded-lg text-xs font-black ${
                  netProfitInr >= 0
                    ? 'bg-emerald-500/15 text-emerald-300 border border-emerald-500/30'
                    : 'bg-rose-500/15 text-rose-300 border border-rose-500/30'
                }`}
              >
                {periodStats.curRevenue > 0 ? `${netMarginPct}% margin` : '0%'}
              </span>
            </div>
          </div>
        </div>
      </div>

      {/* META ADS ATTRIBUTION LEADERBOARD */}
      <div className="p-5 rounded-2xl bg-slate-900/80 border border-slate-800 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h3 className="text-sm sm:text-base font-black text-white flex items-center gap-2">
              <Megaphone className="w-4 h-4 text-emerald-400" />
              <span>Meta Ads Performance Breakdown</span>
            </h3>
            <p className="text-xs text-slate-400 mt-0.5">
              Track winning Ad Sets, Creatives, Campaigns, and IG/FB Placements directly from checkout UTMs
            </p>
          </div>

          <div className="inline-flex bg-slate-950 p-1 rounded-xl border border-slate-800 text-xs font-bold overflow-x-auto">
            {(
              [
                { id: 'adset', label: 'Ad Sets' },
                { id: 'ad', label: 'Ad Creatives' },
                { id: 'campaign', label: 'Campaigns' },
                { id: 'placement', label: 'Placements' },
              ] as const
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setAttrDim(tab.id)}
                className={`px-3 py-1.5 rounded-lg whitespace-nowrap transition-all ${
                  attrDim === tab.id ? 'bg-purple-600 text-white' : 'text-slate-400 hover:text-white'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>

        {metaLeaderboard.length === 0 ? (
          <div className="py-8 text-center text-xs text-slate-400 bg-slate-950/60 rounded-xl border border-slate-800/80">
            No Meta Ads UTM/click attribution records found in this timeframe yet.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs min-w-[580px]">
              <thead>
                <tr className="border-b border-slate-800 text-slate-400 uppercase text-[10px] font-black">
                  <th className="py-2.5 px-3">Name</th>
                  <th className="py-2.5 px-3">Paid</th>
                  <th className="py-2.5 px-3">Attempts</th>
                  <th className="py-2.5 px-3">Conv %</th>
                  <th className="py-2.5 px-3">Revenue</th>
                  <th className="py-2.5 px-3">AOV</th>
                  <th className="py-2.5 px-3">Meta Share</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/60">
                {metaLeaderboard.map((row) => {
                  const conv = row.attempts > 0 ? Math.round((row.paidOrders / row.attempts) * 100) : 0;
                  const aov = row.paidOrders > 0 ? Math.round(row.revenueInr / row.paidOrders) : 0;
                  const share =
                    periodStats.metaRevenue > 0
                      ? Math.round((row.revenueInr / periodStats.metaRevenue) * 100)
                      : 0;
                  return (
                    <tr key={row.name} className="hover:bg-slate-800/30 transition-colors">
                      <td className="py-2.5 px-3 font-bold text-white max-w-[260px] truncate" title={row.name}>
                        {row.name}
                      </td>
                      <td className="py-2.5 px-3 font-black text-emerald-300 tabular-nums">{row.paidOrders}</td>
                      <td className="py-2.5 px-3 text-slate-400 tabular-nums">{row.attempts}</td>
                      <td className="py-2.5 px-3 text-slate-300 tabular-nums">{conv}%</td>
                      <td className="py-2.5 px-3 font-black text-white tabular-nums">{formatMoney(row.revenueInr)}</td>
                      <td className="py-2.5 px-3 text-slate-300 tabular-nums">{formatMoney(aov)}</td>
                      <td className="py-2.5 px-3 w-36">
                        <div className="flex items-center gap-2">
                          <div className="flex-1 h-1.5 bg-slate-950 rounded-full overflow-hidden">
                            <div
                              className="h-full bg-emerald-400 rounded-full"
                              style={{ width: `${Math.min(100, Math.max(4, share))}%` }}
                            />
                          </div>
                          <span className="text-[10.5px] text-slate-400 tabular-nums w-8 text-right">
                            {share}%
                          </span>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* LIVE ABANDONED CHECKOUT RECOVERY QUEUE */}
      <div className="p-5 rounded-2xl bg-slate-900/80 border border-amber-500/25 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="text-sm sm:text-base font-black text-white flex items-center gap-2">
              <MessageCircle className="w-4 h-4 text-[#25d366]" />
              <span>Checkout Recovery Queue (1-Click WhatsApp &amp; Cashfree Verify)</span>
            </h3>
            <p className="text-xs text-slate-400 mt-0.5">
              {recoveryQueue.isFallback48h
                ? 'Showing pending & failed checkouts from the last 48 hours'
                : `Showing pending & failed checkouts in ${timeframe.toUpperCase()} (${periodStats.periodPending.length} total)`}
            </p>
          </div>
          <Link to="/orders" className="text-xs font-bold text-amber-300 hover:underline">
            Open Full Orders →
          </Link>
        </div>

        {recoveryQueue.items.length === 0 ? (
          <div className="py-6 text-center text-xs text-slate-500">
            Zero pending or failed checkouts to recover right now.
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {recoveryQueue.items.map((o) => {
              const firstName = o.customer.first_name || 'Bhai';
              const bundleName = o.items?.[0]?.name || 'Vaultzet Digital Bundle';
              const waMsg = `Hi ${firstName}! You started checkout for "${bundleName}" (₹${o.total}) on VaultZet.shop, lekin payment complete nahi ho paya. Agar koi UPI/card issue aaya ho toh yahan reply kar sakte hain, ya yahan se complete karein: https://www.vaultzet.shop/checkout`;
              const waHref = buildWhatsAppUrl(o.customer.phone, waMsg);

              return (
                <div
                  key={o.id}
                  className="p-3.5 rounded-xl bg-slate-950/80 border border-slate-800 flex items-center justify-between gap-3"
                >
                  <div className="min-w-0 space-y-0.5">
                    <div className="flex items-center gap-2">
                      <span className="font-mono text-[11px] font-bold text-amber-300">
                        {o.order_number}
                      </span>
                      <span className="text-[10px] font-black uppercase px-1.5 py-0.5 rounded bg-amber-500/15 text-amber-300">
                        {o.status}
                      </span>
                      <span className="text-[10.5px] text-slate-500">{formatTimeAgo(o.date_created)}</span>
                    </div>
                    <div className="text-xs font-bold text-white truncate">
                      {o.customer.first_name} {o.customer.last_name || ''} •{' '}
                      <span className="text-emerald-400">{formatMoney(o.total)}</span>
                    </div>
                    <div className="text-[11px] text-slate-400 truncate">{bundleName}</div>
                  </div>

                  <div className="flex items-center gap-1.5 shrink-0">
                    {o.customer.phone && (
                      <a
                        href={waHref}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="px-2.5 py-1.5 rounded-lg bg-[#25d366] hover:bg-[#20ba5a] text-slate-950 font-black text-[11px] inline-flex items-center gap-1 transition-colors"
                        title="Send WhatsApp checkout follow-up"
                      >
                        <MessageCircle className="w-3.5 h-3.5" />
                        <span>WA</span>
                      </a>
                    )}
                    <button
                      type="button"
                      onClick={() => handleQuickVerifyCashfree(o)}
                      disabled={verifyingOrderId === String(o.id)}
                      className="px-2.5 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-200 font-bold text-[11px] disabled:opacity-50"
                      title="Verify live status on Cashfree PG"
                    >
                      {verifyingOrderId === String(o.id) ? '...' : 'Verify'}
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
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
          <table className="w-full text-left border-collapse text-xs min-w-[680px]">
            <thead>
              <tr className="border-b border-slate-800 text-slate-400 uppercase text-[10px] font-black whitespace-nowrap">
                <th className="py-2.5 px-3">Order</th>
                <th className="py-2.5 px-3">Customer</th>
                <th className="py-2.5 px-3">Items</th>
                <th className="py-2.5 px-3">Channel</th>
                <th className="py-2.5 px-3">Total ({currency})</th>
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
                orders.slice(0, 6).map((order) => (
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
                      {order.items.map((it) => it.name).join(', ')}
                    </td>
                    <td className="py-3 px-3 whitespace-nowrap">
                      <span className="px-2 py-0.5 rounded-md text-[10px] font-bold bg-slate-800 text-slate-300">
                        {classifyOrderChannel(order)}
                      </span>
                    </td>
                    <td className="py-3 px-3 font-black text-white whitespace-nowrap tabular-nums">
                      <div>{formatMoney(order.total)}</div>
                      <div className="text-[10px] font-medium text-slate-400">
                        {formatAltMoney(order.total)}
                      </div>
                    </td>
                    <td className="py-3 px-3 whitespace-nowrap">
                      <span
                        className={`px-2 py-0.5 rounded-md text-[10px] font-black uppercase tracking-wider ${
                          order.status === 'completed'
                            ? 'bg-emerald-500/10 text-emerald-400 border border-emerald-500/20'
                            : order.status === 'processing'
                            ? 'bg-blue-500/10 text-blue-400 border border-blue-500/20'
                            : order.status === 'pending'
                            ? 'bg-amber-500/10 text-amber-400 border border-amber-500/20'
                            : 'bg-rose-500/10 text-rose-400 border border-rose-500/20'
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
