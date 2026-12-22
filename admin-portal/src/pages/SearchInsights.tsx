import React, { useEffect, useMemo, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  AlertTriangle,
  ArrowUpDown,
  Calendar,
  ChevronLeft,
  ChevronRight,
  Clock,
  Eye,
  Lightbulb,
  RefreshCw,
  Search,
  Sparkles,
  Tag,
} from 'lucide-react';
import { portalApi } from '../api/client';
import StatCard from '../components/common/StatCard';
import { useToast } from '../context/ToastContext';
import { getIstDateKey } from '../lib/analytics';

type DatePreset = '7d' | '30d' | 'custom';
type InsightsTab = 'top' | 'no_results' | 'no_clicks';
type SortBy =
  | 'searches'
  | 'sessions'
  | 'zero_results'
  | 'zero_rate'
  | 'ctr'
  | 'last_searched'
  | 'term';
type TermTag = 'new_bundle_idea' | 'needs_better_keywords' | 'ignore';

interface SearchTermRow {
  term: string;
  searchCount: number;
  withResultsCount: number;
  zeroResultCount: number;
  zeroResultRate: number;
  clickedCount: number;
  ctr: number;
  distinctSessions: number | null;
  sessionAvailable: boolean;
  lastSearchedAt: string;
  tag: TermTag | null;
  tagUpdatedAt: string | null;
}

interface BundleOpportunity {
  term: string;
  searchCount: number;
  zeroResultCount: number;
  distinctSessions: number;
  unconsentedZeroCount: number;
  lastSearchedAt: string;
  tag: TermTag | null;
  verified: boolean;
}

interface SearchInsightsPayload {
  meta: {
    collectionStartedAt: string | null;
    lastCleanupAt: string | null;
    retentionDays: number;
    timezone: string;
    dateRange: {
      preset: DatePreset;
      startDateIst: string;
      endDateIst: string;
      days: number;
    };
    totalEventsInRange: number;
    permittedSessionEventsInRange: number;
    sessionTrackingStatus: 'available' | 'partial' | 'unavailable';
    minSampleForRate: number;
  };
  summary: {
    totalSearches: number;
    zeroResultSearches: number;
    withResultSearches: number;
    clickedSearches: number;
    zeroResultRate: number | null;
    ctr: number | null;
    distinctSessions: number | null;
  };
  opportunities: {
    windowDays: number;
    minDistinctSessions: number;
    startDateIst: string;
    endDateIst: string;
    verified: BundleOpportunity[];
    unverified: BundleOpportunity[];
  };
  table: {
    tab: InsightsTab;
    q: string;
    sortBy: SortBy;
    sortDir: 'asc' | 'desc';
    page: number;
    pageSize: number;
    totalItems: number;
    totalPages: number;
    items: SearchTermRow[];
  };
}

const TAG_META: Record<TermTag, { label: string; badgeClass: string }> = {
  new_bundle_idea: {
    label: 'New bundle idea',
    badgeClass: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  },
  needs_better_keywords: {
    label: 'Existing bundle needs better keywords',
    badgeClass: 'bg-amber-50 text-amber-800 border-amber-200',
  },
  ignore: {
    label: 'Ignore',
    badgeClass: 'bg-zinc-100 text-zinc-600 border-zinc-200',
  },
};

function formatIstDateTime(iso: string | null | undefined): string {
  if (!iso) return '—';
  const d = new Date(iso);
  if (isNaN(d.getTime())) return '—';
  return d.toLocaleString('en-IN', {
    timeZone: 'Asia/Kolkata',
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    hour12: true,
  });
}

function formatPct(value: number | null | undefined): string {
  if (value === null || value === undefined || !Number.isFinite(value)) return '—';
  const pct = value * 100;
  return `${pct >= 10 || pct === 0 ? pct.toFixed(1) : pct.toFixed(1)}%`;
}

function shiftIstDate(dateKey: string, deltaDays: number): string {
  const [y, m, d] = dateKey.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d + deltaDays));
  const ny = dt.getUTCFullYear();
  const nm = String(dt.getUTCMonth() + 1).padStart(2, '0');
  const nd = String(dt.getUTCDate()).padStart(2, '0');
  return `${ny}-${nm}-${nd}`;
}

export default function SearchInsights() {
  const { success, error: showError } = useToast();
  const queryClient = useQueryClient();

  const todayIst = useMemo(() => getIstDateKey(new Date()), []);
  const sevenDaysStartIst = useMemo(() => shiftIstDate(todayIst, -6), [todayIst]);

  const [preset, setPreset] = useState<DatePreset>('7d');
  const [draftStartDate, setDraftStartDate] = useState(sevenDaysStartIst);
  const [draftEndDate, setDraftEndDate] = useState(todayIst);
  const [appliedStartDate, setAppliedStartDate] = useState(sevenDaysStartIst);
  const [appliedEndDate, setAppliedEndDate] = useState(todayIst);
  const [rangeValidationError, setRangeValidationError] = useState<string | null>(null);

  const [tab, setTab] = useState<InsightsTab>('top');
  const [searchInput, setSearchInput] = useState('');
  const [debouncedQuery, setDebouncedQuery] = useState('');
  const [sortBy, setSortBy] = useState<SortBy>('searches');
  const [sortDir, setSortDir] = useState<'asc' | 'desc'>('desc');
  const [page, setPage] = useState(1);

  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedQuery(searchInput.trim());
      setPage(1);
    }, 250);
    return () => clearTimeout(timer);
  }, [searchInput]);

  const queryKey = [
    'search-insights',
    preset,
    appliedStartDate,
    appliedEndDate,
    tab,
    debouncedQuery,
    sortBy,
    sortDir,
    page,
  ];

  const { data, isLoading, isFetching, error, refetch } = useQuery<SearchInsightsPayload>({
    queryKey,
    queryFn: () =>
      portalApi.getSearchInsights({
        preset,
        startDate: preset === 'custom' ? appliedStartDate : undefined,
        endDate: preset === 'custom' ? appliedEndDate : undefined,
        tab,
        q: debouncedQuery,
        sortBy,
        sortDir,
        page,
        pageSize: 20,
      }),
    retry: 1,
  });

  const tagMutation = useMutation({
    mutationFn: (vars: { term: string; tag: TermTag | null }) =>
      portalApi.updateSearchInsightTag(vars),
    onSuccess: (res) => {
      queryClient.invalidateQueries({ queryKey: ['search-insights'] });
      success(
        'Tag Updated',
        res.tag
          ? `Marked "${res.term}" as ${TAG_META[res.tag as TermTag]?.label || res.tag}.`
          : `Cleared tag on "${res.term}".`
      );
    },
    onError: (err: any) => {
      showError('Update Failed', err?.message || 'Could not update search tag.');
    },
  });

  const handlePresetChange = (next: DatePreset) => {
    setRangeValidationError(null);
    setPreset(next);
    setPage(1);
  };

  const handleApplyCustomRange = (e: React.FormEvent) => {
    e.preventDefault();
    if (!draftStartDate || !draftEndDate) {
      setRangeValidationError('Select both start and end IST dates.');
      return;
    }
    if (draftStartDate > draftEndDate) {
      setRangeValidationError('Start date cannot be later than end date.');
      return;
    }
    setRangeValidationError(null);
    setAppliedStartDate(draftStartDate);
    setAppliedEndDate(draftEndDate);
    setPreset('custom');
    setPage(1);
  };

  const handleTabChange = (nextTab: InsightsTab) => {
    setTab(nextTab);
    setPage(1);
    if (nextTab === 'no_results') {
      setSortBy('zero_results');
      setSortDir('desc');
    } else {
      setSortBy('searches');
      setSortDir('desc');
    }
  };

  const handleColumnSort = (col: SortBy) => {
    setPage(1);
    if (sortBy === col) {
      setSortDir((prev) => (prev === 'desc' ? 'asc' : 'desc'));
    } else {
      setSortBy(col);
      setSortDir(col === 'term' ? 'asc' : 'desc');
    }
  };

  const meta = data?.meta;
  const summary = data?.summary;
  const opportunities = data?.opportunities;
  const table = data?.table;

  const minSample = meta?.minSampleForRate || 3;
  const totalSearches = summary?.totalSearches ?? 0;
  const hasEnoughSample = totalSearches >= minSample;

  const zeroRateCardValue = !hasEnoughSample
    ? 'Not enough data'
    : formatPct(summary?.zeroResultRate);
  const zeroRateSubtitle =
    totalSearches === 0
      ? 'No searches recorded in this window'
      : !hasEnoughSample
      ? `${summary?.zeroResultSearches ?? 0} of ${totalSearches} searches (<${minSample} sample)`
      : `${summary?.zeroResultSearches ?? 0} / ${totalSearches} searches found nothing`;

  const ctrCardValue = !hasEnoughSample ? 'Not enough data' : formatPct(summary?.ctr);
  const ctrSubtitle =
    totalSearches === 0
      ? 'No searches recorded in this window'
      : !hasEnoughSample
      ? `${summary?.clickedSearches ?? 0} of ${totalSearches} searches clicked (<${minSample} sample)`
      : `${summary?.clickedSearches ?? 0} / ${totalSearches} searches had a product click`;

  const sessionUnavailableGlobal = meta?.sessionTrackingStatus === 'unavailable';
  const sessionSubtitle =
    sessionUnavailableGlobal
      ? 'Distinct session counts unavailable (no consented sessions)'
      : meta?.sessionTrackingStatus === 'partial'
      ? `${summary?.distinctSessions ?? 0} distinct consented sessions (partial)`
      : `${summary?.distinctSessions ?? 0} distinct sessions`;

  const renderTagBadge = (tag: TermTag | null) => {
    if (!tag || !TAG_META[tag]) return null;
    return (
      <span
        className={`inline-flex items-center px-2 py-0.5 rounded border text-[10px] font-bold ${TAG_META[tag].badgeClass}`}
      >
        {TAG_META[tag].label}
      </span>
    );
  };

  const renderTagSelect = (term: string, currentTag: TermTag | null) => (
    <select
      aria-label={`Tag search term ${term}`}
      value={currentTag || ''}
      disabled={tagMutation.isPending}
      onChange={(e) => {
        const val = e.target.value;
        tagMutation.mutate({
          term,
          tag: val ? (val as TermTag) : null,
        });
      }}
      className="px-2.5 py-1.5 rounded-md border border-zinc-200 bg-white text-[11px] font-semibold text-zinc-800 focus:outline-none focus:ring-2 focus:ring-red-500/20 focus:border-red-500 max-w-full"
    >
      <option value="">Untagged</option>
      <option value="new_bundle_idea">New bundle idea</option>
      <option value="needs_better_keywords">Existing bundle needs better keywords</option>
      <option value="ignore">Ignore</option>
    </select>
  );

  return (
    <div className="space-y-6 pb-8">
      {/* Header & Collection Status */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <span className="vz-eyebrow block">ANALYTICS • ASIA/KOLKATA (IST)</span>
          <h1 className="font-display text-2xl sm:text-3xl font-bold text-zinc-950 tracking-tight mt-0.5">
            Search Insights
          </h1>
          <p className="text-xs sm:text-sm text-zinc-500 mt-1">
            Spot zero-result shopper demand to decide which digital bundles to launch next.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => refetch()}
            disabled={isFetching}
            className="px-3.5 py-2 rounded-md bg-white hover:bg-zinc-50 border border-zinc-200 text-xs font-bold text-zinc-800 inline-flex items-center gap-1.5 shadow-2xs transition-colors"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${isFetching ? 'animate-spin text-red-600' : ''}`} />
            <span>{isFetching ? 'Refreshing...' : 'Refresh'}</span>
          </button>
        </div>
      </div>

      {/* Collection Start, Retention & Date Filter Controls */}
      <div className="p-4 sm:p-5 rounded-lg bg-white border border-zinc-200 shadow-xs space-y-4">
        <div className="flex flex-col xl:flex-row xl:items-center justify-between gap-3">
          {/* Date Presets */}
          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              onClick={() => handlePresetChange('7d')}
              className={`px-3 py-1.5 rounded-md text-xs font-bold transition-colors ${
                preset === '7d'
                  ? 'bg-zinc-950 text-white'
                  : 'bg-zinc-100 text-zinc-700 hover:bg-zinc-200'
              }`}
            >
              7 Days
            </button>
            <button
              type="button"
              onClick={() => handlePresetChange('30d')}
              className={`px-3 py-1.5 rounded-md text-xs font-bold transition-colors ${
                preset === '30d'
                  ? 'bg-zinc-950 text-white'
                  : 'bg-zinc-100 text-zinc-700 hover:bg-zinc-200'
              }`}
            >
              30 Days
            </button>
            <button
              type="button"
              onClick={() => handlePresetChange('custom')}
              className={`px-3 py-1.5 rounded-md text-xs font-bold inline-flex items-center gap-1.5 transition-colors ${
                preset === 'custom'
                  ? 'bg-red-600 text-white'
                  : 'bg-zinc-100 text-zinc-700 hover:bg-zinc-200'
              }`}
            >
              <Calendar className="w-3.5 h-3.5" />
              <span>Custom Range</span>
            </button>

            {meta?.dateRange && (
              <span className="text-[11px] font-semibold text-zinc-500 ml-1">
                {meta.dateRange.startDateIst} to {meta.dateRange.endDateIst} (IST)
              </span>
            )}
          </div>

          {/* Collection Metadata Pills */}
          <div className="flex flex-wrap items-center gap-2 text-[11px]">
            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-zinc-50 border border-zinc-200 text-zinc-700 font-semibold">
              <Clock className="w-3.5 h-3.5 text-zinc-500" />
              <span>
                {meta?.collectionStartedAt
                  ? `Collection started: ${formatIstDateTime(meta.collectionStartedAt)}`
                  : 'Collection starts on first tracked search'}
              </span>
            </span>
            <span className="inline-flex items-center px-2.5 py-1 rounded-md bg-zinc-50 border border-zinc-200 text-zinc-600 font-semibold">
              Retention: {meta?.retentionDays || 90}d
            </span>
          </div>
        </div>

        {/* Custom IST Date Range Picker */}
        {preset === 'custom' && (
          <form
            onSubmit={handleApplyCustomRange}
            className="pt-3 border-t border-zinc-100 flex flex-wrap items-end gap-3"
          >
            <div>
              <label className="block text-[11px] font-bold text-zinc-600 mb-1">
                Start Date (IST)
              </label>
              <input
                type="date"
                value={draftStartDate}
                max={todayIst}
                onChange={(e) => setDraftStartDate(e.target.value)}
                className="px-3 py-1.5 rounded-md border border-zinc-300 text-xs font-semibold text-zinc-900 bg-white"
              />
            </div>
            <div>
              <label className="block text-[11px] font-bold text-zinc-600 mb-1">
                End Date (IST)
              </label>
              <input
                type="date"
                value={draftEndDate}
                max={todayIst}
                onChange={(e) => setDraftEndDate(e.target.value)}
                className="px-3 py-1.5 rounded-md border border-zinc-300 text-xs font-semibold text-zinc-900 bg-white"
              />
            </div>
            <button
              type="submit"
              className="px-4 py-1.5 rounded-md bg-red-600 hover:bg-red-700 text-white text-xs font-bold transition-colors"
            >
              Apply IST Range
            </button>
            {rangeValidationError && (
              <span className="text-xs font-bold text-red-600">{rangeValidationError}</span>
            )}
          </form>
        )}
      </div>

      {/* Loading / Error State */}
      {isLoading ? (
        <div className="p-10 rounded-lg bg-white border border-zinc-200 text-center space-y-2">
          <RefreshCw className="w-6 h-6 animate-spin text-red-600 mx-auto" />
          <p className="text-xs font-bold text-zinc-700">Loading Search Insights...</p>
        </div>
      ) : error ? (
        <div className="p-6 rounded-lg bg-red-50 border border-red-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-start gap-2.5">
            <AlertTriangle className="w-5 h-5 text-red-600 shrink-0 mt-0.5" />
            <div>
              <h2 className="text-sm font-bold text-red-900">Could not load Search Insights</h2>
              <p className="text-xs text-red-700 mt-0.5">
                {(error as Error)?.message || 'Analytics service temporarily unavailable.'}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => refetch()}
            className="px-4 py-2 rounded-md bg-red-600 hover:bg-red-700 text-white text-xs font-bold shrink-0"
          >
            Retry
          </button>
        </div>
      ) : (
        <>
          {/* Summary Cards */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5 sm:gap-4">
            <StatCard
              title="Total Tracked Searches"
              value={totalSearches.toLocaleString('en-IN')}
              subtitle={sessionSubtitle}
            />
            <StatCard
              title="Zero-Result Searches"
              value={(summary?.zeroResultSearches ?? 0).toLocaleString('en-IN')}
              subtitle={`${(summary?.withResultSearches ?? 0).toLocaleString('en-IN')} searches matched bundles`}
            />
            <StatCard
              title="Zero-Result Rate"
              value={zeroRateCardValue}
              subtitle={zeroRateSubtitle}
            />
            <StatCard
              title="Search Click-Through Rate"
              value={ctrCardValue}
              subtitle={ctrSubtitle}
            />
          </div>

          {/* Bundle Opportunities Section (30-Day Window) */}
          <div className="p-4 sm:p-5 rounded-lg bg-white border border-zinc-200 shadow-xs space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-3 border-b border-zinc-100">
              <div>
                <div className="flex items-center gap-2">
                  <Lightbulb className="w-4 h-4 text-red-600" />
                  <h2 className="font-display text-base sm:text-lg font-bold text-zinc-950">
                    Bundle Opportunities (Last {opportunities?.windowDays || 30} Days)
                  </h2>
                </div>
                <p className="text-xs text-zinc-500 mt-0.5">
                  Zero-result search terms appearing across at least {opportunities?.minDistinctSessions || 3} distinct consented sessions ({opportunities?.startDateIst} to {opportunities?.endDateIst} IST).
                </p>
              </div>
              <span className="px-2.5 py-1 rounded-md bg-zinc-50 border border-zinc-200 text-[11px] font-bold text-zinc-700 self-start">
                {opportunities?.verified.length || 0} verified opportunities
              </span>
            </div>

            {!opportunities?.verified.length ? (
              <div className="p-5 rounded-md bg-zinc-50 border border-dashed border-zinc-300 text-center space-y-1">
                <Sparkles className="w-5 h-5 text-zinc-400 mx-auto" />
                <p className="text-xs font-bold text-zinc-700">
                  No 3+ session zero-result opportunities in the last 30 days yet.
                </p>
                <p className="text-[11px] text-zinc-500">
                  Terms searched across at least 3 distinct permitted sessions with 0 matching bundles will automatically surface here.
                </p>
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                {opportunities.verified.map((opp) => (
                  <div
                    key={opp.term}
                    className="p-3.5 rounded-lg border border-zinc-200 bg-zinc-50/60 flex flex-col justify-between gap-3"
                  >
                    <div className="space-y-1.5">
                      <div className="flex items-start justify-between gap-2">
                        <span className="font-display text-sm font-bold text-zinc-950 break-words">
                          &ldquo;{opp.term}&rdquo;
                        </span>
                        {renderTagBadge(opp.tag)}
                      </div>
                      <p className="text-xs text-zinc-600 font-medium">
                        <strong>{opp.distinctSessions}</strong> distinct sessions &bull;{' '}
                        <strong>{opp.zeroResultCount}</strong> zero-result searches ({opp.searchCount} total)
                      </p>
                      <p className="text-[11px] text-zinc-500">
                        Last searched: {formatIstDateTime(opp.lastSearchedAt)}
                      </p>
                    </div>
                    <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-zinc-200/80">
                      <span className="text-[11px] font-bold text-zinc-600 inline-flex items-center gap-1">
                        <Tag className="w-3 h-3" />
                        <span>Triage:</span>
                      </span>
                      {renderTagSelect(opp.term, opp.tag)}
                    </div>
                  </div>
                ))}
              </div>
            )}

            {/* Unverified Demand when session counts unavailable / unconsented */}
            {Boolean(opportunities?.unverified && opportunities.unverified.length > 0) && (
              <div className="pt-3 border-t border-zinc-100 space-y-2.5">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="px-2 py-0.5 rounded bg-amber-50 border border-amber-200 text-[10px] font-extrabold text-amber-800 uppercase tracking-wider">
                    Unverified Demand (Sessions Unavailable)
                  </span>
                  <span className="text-[11px] text-zinc-500">
                    Repeated zero-result searches without consented session measurement — cannot verify distinct sessions yet.
                  </span>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
                  {opportunities!.unverified.map((item) => (
                    <div
                      key={item.term}
                      className="p-3 rounded-md border border-amber-200/80 bg-amber-50/40 space-y-2"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <span className="text-xs font-bold text-zinc-900 break-words">
                          &ldquo;{item.term}&rdquo;
                        </span>
                        {renderTagBadge(item.tag)}
                      </div>
                      <p className="text-[11px] text-amber-900">
                        <strong>{item.zeroResultCount}</strong> zero-result searches &bull; Distinct sessions: unavailable
                      </p>
                      <div>{renderTagSelect(item.term, item.tag)}</div>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>

          {/* Main Table Card */}
          <div className="rounded-lg bg-white border border-zinc-200 shadow-xs overflow-hidden">
            {/* Tabs + Search Filter */}
            <div className="p-4 border-b border-zinc-200 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
              <div className="flex flex-wrap items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => handleTabChange('top')}
                  className={`px-3 py-1.5 rounded-md text-xs font-bold transition-colors ${
                    tab === 'top'
                      ? 'bg-red-600 text-white'
                      : 'bg-zinc-100 text-zinc-700 hover:bg-zinc-200'
                  }`}
                >
                  Top searches
                </button>
                <button
                  type="button"
                  onClick={() => handleTabChange('no_results')}
                  className={`px-3 py-1.5 rounded-md text-xs font-bold transition-colors ${
                    tab === 'no_results'
                      ? 'bg-red-600 text-white'
                      : 'bg-zinc-100 text-zinc-700 hover:bg-zinc-200'
                  }`}
                >
                  No results
                </button>
                <button
                  type="button"
                  onClick={() => handleTabChange('no_clicks')}
                  className={`px-3 py-1.5 rounded-md text-xs font-bold transition-colors ${
                    tab === 'no_clicks'
                      ? 'bg-red-600 text-white'
                      : 'bg-zinc-100 text-zinc-700 hover:bg-zinc-200'
                  }`}
                >
                  Results but no clicks
                </button>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <div className="relative flex-1 sm:w-64">
                  <Search className="w-3.5 h-3.5 text-zinc-400 absolute left-3 top-2.5 pointer-events-none" />
                  <input
                    type="text"
                    value={searchInput}
                    onChange={(e) => setSearchInput(e.target.value)}
                    placeholder="Filter terms..."
                    className="w-full pl-8 pr-3 py-1.5 rounded-md border border-zinc-300 text-xs text-zinc-900 placeholder:text-zinc-400 focus:outline-none focus:border-red-500"
                  />
                </div>

                <select
                  aria-label="Sort search terms"
                  value={`${sortBy}:${sortDir}`}
                  onChange={(e) => {
                    const [col, dir] = e.target.value.split(':') as [SortBy, 'asc' | 'desc'];
                    setSortBy(col);
                    setSortDir(dir);
                    setPage(1);
                  }}
                  className="px-2.5 py-1.5 rounded-md border border-zinc-300 text-xs font-semibold text-zinc-800 bg-white"
                >
                  <option value="searches:desc">Sort: Searches (High-Low)</option>
                  <option value="sessions:desc">Sort: Distinct Sessions</option>
                  <option value="zero_results:desc">Sort: Zero Results</option>
                  <option value="zero_rate:desc">Sort: Zero-Result Rate</option>
                  <option value="ctr:desc">Sort: CTR (High-Low)</option>
                  <option value="ctr:asc">Sort: CTR (Low-High)</option>
                  <option value="last_searched:desc">Sort: Last Searched</option>
                  <option value="term:asc">Sort: Term (A-Z)</option>
                </select>
              </div>
            </div>

            {/* Actionable Guidance Banner for Results-But-No-Clicks */}
            {tab === 'no_clicks' && (
              <div className="px-4 py-3 bg-amber-50 border-b border-amber-200 flex items-start gap-2.5 text-xs text-amber-900">
                <Eye className="w-4 h-4 text-amber-700 shrink-0 mt-0.5" />
                <div>
                  <strong>Recommendation:</strong> Inspect existing bundle listings, titles, pricing, thumbnails, or previews before creating a new product — shoppers matched catalog results for these queries without clicking.
                </div>
              </div>
            )}

            {/* Empty State */}
            {!table?.items.length ? (
              <div className="p-10 text-center space-y-2">
                <Search className="w-7 h-7 text-zinc-300 mx-auto" />
                <h3 className="text-sm font-bold text-zinc-900">
                  {totalSearches === 0
                    ? 'No tracked searches in this date range yet'
                    : 'No search terms match this tab/filter'}
                </h3>
                <p className="text-xs text-zinc-500 max-w-md mx-auto">
                  {totalSearches === 0
                    ? 'Vaultzet records searches from the storefront header and shop page without logging keystrokes, blank queries, test traffic, or personal data.'
                    : 'Try switching tabs or clearing your filter query.'}
                </p>
              </div>
            ) : (
              <>
                {/* Desktop Table */}
                <div className="hidden md:block overflow-x-auto">
                  <table className="w-full text-left border-collapse">
                    <thead>
                      <tr className="border-b border-zinc-200 bg-zinc-50 text-[11px] font-bold text-zinc-600 uppercase tracking-wider">
                        <th className="py-3 px-4">
                          <button
                            type="button"
                            onClick={() => handleColumnSort('term')}
                            className="inline-flex items-center gap-1 hover:text-zinc-950"
                          >
                            <span>Search term</span>
                            <ArrowUpDown className="w-3 h-3" />
                          </button>
                        </th>
                        <th className="py-3 px-3 text-right">
                          <button
                            type="button"
                            onClick={() => handleColumnSort('searches')}
                            className="inline-flex items-center gap-1 hover:text-zinc-950"
                          >
                            <span>Searches</span>
                            <ArrowUpDown className="w-3 h-3" />
                          </button>
                        </th>
                        <th className="py-3 px-3 text-right">
                          <button
                            type="button"
                            onClick={() => handleColumnSort('sessions')}
                            className="inline-flex items-center gap-1 hover:text-zinc-950"
                          >
                            <span>Distinct sessions</span>
                            <ArrowUpDown className="w-3 h-3" />
                          </button>
                        </th>
                        <th className="py-3 px-3 text-right">
                          <button
                            type="button"
                            onClick={() => handleColumnSort('zero_results')}
                            className="inline-flex items-center gap-1 hover:text-zinc-950"
                          >
                            <span>Zero results / Rate</span>
                            <ArrowUpDown className="w-3 h-3" />
                          </button>
                        </th>
                        <th className="py-3 px-3 text-right">
                          <button
                            type="button"
                            onClick={() => handleColumnSort('ctr')}
                            className="inline-flex items-center gap-1 hover:text-zinc-950"
                          >
                            <span>CTR</span>
                            <ArrowUpDown className="w-3 h-3" />
                          </button>
                        </th>
                        <th className="py-3 px-3">
                          <button
                            type="button"
                            onClick={() => handleColumnSort('last_searched')}
                            className="inline-flex items-center gap-1 hover:text-zinc-950"
                          >
                            <span>Last searched (IST)</span>
                            <ArrowUpDown className="w-3 h-3" />
                          </button>
                        </th>
                        <th className="py-3 px-4">Decision Tag</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-zinc-100 text-xs">
                      {table.items.map((row) => (
                        <tr key={row.term} className="hover:bg-zinc-50/80 transition-colors">
                          <td className="py-3 px-4 font-bold text-zinc-950 max-w-[260px]">
                            <div className="break-words">{row.term}</div>
                            {row.tag && <div className="mt-1">{renderTagBadge(row.tag)}</div>}
                          </td>
                          <td className="py-3 px-3 text-right font-bold tabular-nums text-zinc-900">
                            {row.searchCount}
                          </td>
                          <td className="py-3 px-3 text-right tabular-nums text-zinc-700">
                            {row.sessionAvailable && row.distinctSessions !== null
                              ? row.distinctSessions
                              : <span className="text-[11px] text-zinc-400">Unavailable</span>}
                          </td>
                          <td className="py-3 px-3 text-right tabular-nums">
                            <span className="font-bold text-zinc-900">{row.zeroResultCount}</span>
                            <span className="text-zinc-400 ml-1">
                              ({formatPct(row.zeroResultRate)})
                            </span>
                          </td>
                          <td className="py-3 px-3 text-right tabular-nums font-semibold text-zinc-800">
                            {formatPct(row.ctr)}
                            <span className="text-[10px] text-zinc-400 block">
                              {row.clickedCount}/{row.searchCount} clicked
                            </span>
                          </td>
                          <td className="py-3 px-3 text-zinc-600 whitespace-nowrap">
                            {formatIstDateTime(row.lastSearchedAt)}
                          </td>
                          <td className="py-3 px-4">
                            {row.zeroResultCount > 0 ? (
                              renderTagSelect(row.term, row.tag)
                            ) : (
                              <span className="text-[11px] text-zinc-400">Has results</span>
                            )}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>

                {/* Mobile Cards */}
                <div className="md:hidden divide-y divide-zinc-200">
                  {table.items.map((row) => (
                    <div key={row.term} className="p-4 space-y-2.5 text-xs">
                      <div className="flex items-start justify-between gap-2">
                        <span className="font-bold text-zinc-950 text-sm break-words">
                          {row.term}
                        </span>
                        <span className="px-2 py-0.5 rounded bg-zinc-100 text-zinc-800 font-bold tabular-nums shrink-0">
                          {row.searchCount} searches
                        </span>
                      </div>
                      <div className="grid grid-cols-2 gap-2 text-[11px] text-zinc-600 bg-zinc-50 p-2.5 rounded-md border border-zinc-200/70">
                        <div>
                          Sessions:{' '}
                          <strong className="text-zinc-900">
                            {row.sessionAvailable && row.distinctSessions !== null
                              ? row.distinctSessions
                              : 'Unavailable'}
                          </strong>
                        </div>
                        <div>
                          Zero-result:{' '}
                          <strong className="text-zinc-900">
                            {row.zeroResultCount} ({formatPct(row.zeroResultRate)})
                          </strong>
                        </div>
                        <div>
                          CTR: <strong className="text-zinc-900">{formatPct(row.ctr)}</strong>
                        </div>
                        <div>
                          Clicked: <strong className="text-zinc-900">{row.clickedCount}</strong>
                        </div>
                      </div>
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-[11px] text-zinc-500">
                          {formatIstDateTime(row.lastSearchedAt)}
                        </span>
                        {row.zeroResultCount > 0 && renderTagSelect(row.term, row.tag)}
                      </div>
                    </div>
                  ))}
                </div>

                {/* Pagination */}
                <div className="px-4 py-3 border-t border-zinc-200 bg-zinc-50 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs">
                  <span className="text-zinc-600 font-medium">
                    Page <strong>{table.page}</strong> of <strong>{table.totalPages}</strong> &bull;{' '}
                    {table.totalItems} unique terms
                  </span>
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      disabled={table.page <= 1}
                      onClick={() => setPage((p) => Math.max(1, p - 1))}
                      className="px-2.5 py-1.5 rounded-md border border-zinc-200 bg-white text-zinc-700 font-bold disabled:opacity-40 inline-flex items-center gap-1"
                    >
                      <ChevronLeft className="w-3.5 h-3.5" />
                      <span>Prev</span>
                    </button>
                    <button
                      type="button"
                      disabled={table.page >= table.totalPages}
                      onClick={() => setPage((p) => Math.min(table.totalPages, p + 1))}
                      className="px-2.5 py-1.5 rounded-md border border-zinc-200 bg-white text-zinc-700 font-bold disabled:opacity-40 inline-flex items-center gap-1"
                    >
                      <span>Next</span>
                      <ChevronRight className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              </>
            )}
          </div>
        </>
      )}
    </div>
  );
}
