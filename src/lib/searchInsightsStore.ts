import fs from 'fs/promises';
import path from 'path';
import {
  DEFAULT_SEARCH_RETENTION_DAYS,
  MAX_SEARCH_QUERY_LENGTH,
  SEARCH_OPPORTUNITY_MIN_SESSIONS,
  SEARCH_OPPORTUNITY_WINDOW_DAYS,
  diffIstDaysInclusive,
  enumerateIstDateKeys,
  getIstDateKey,
  isExplicitTestQuery,
  isSensitiveOrPiiQuery,
  isValidIstDateKey,
  isValidSearchTag,
  normalizeSearchQuery,
  shiftIstDateKey,
  type SearchSurface,
  type SearchTermTag,
  type SearchTrigger,
} from '@/lib/searchInsightsShared';

export interface StoredSearchEvent {
  eventId: string;
  tsMs: number;
  istDate: string;
  query: string;
  resultCount: number;
  sessionId: string | null;
  sessionPermitted: boolean;
  surface: SearchSurface;
  trigger: SearchTrigger;
}

export interface StoredSearchClick {
  searchEventId: string;
  productId: string;
  productSlug: string | null;
  tsMs: number;
}

export interface SearchInsightsMeta {
  collectionStartedAt: string | null;
  lastCleanupAt: string | null;
  retentionDays: number;
}

export interface SearchTermTagRecord {
  tag: SearchTermTag;
  updatedAt: string;
  updatedBy?: string;
}

export interface RecordSearchEventInput {
  eventId: string;
  query: string;
  resultCount: number;
  surface: SearchSurface;
  trigger: SearchTrigger;
  sessionId?: string | null;
  sessionPermitted: boolean;
  tsMs?: number;
}

export interface RecordSearchClickInput {
  searchEventId: string;
  productId: string;
  productSlug?: string | null;
  tsMs?: number;
}

export type InsightsPreset = '7d' | '30d' | 'custom';
export type InsightsTab = 'top' | 'no_results' | 'no_clicks';
export type InsightsSortBy =
  | 'searches'
  | 'sessions'
  | 'zero_results'
  | 'zero_rate'
  | 'ctr'
  | 'last_searched'
  | 'term';

export interface SearchTermRow {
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
  tag: SearchTermTag | null;
  tagUpdatedAt: string | null;
}

export interface BundleOpportunityItem {
  term: string;
  searchCount: number;
  zeroResultCount: number;
  distinctSessions: number;
  unconsentedZeroCount: number;
  lastSearchedAt: string;
  tag: SearchTermTag | null;
  verified: boolean;
}

export interface SearchInsightsResponse {
  meta: {
    collectionStartedAt: string | null;
    lastCleanupAt: string | null;
    retentionDays: number;
    timezone: 'Asia/Kolkata';
    dateRange: {
      preset: InsightsPreset;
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
    verified: BundleOpportunityItem[];
    unverified: BundleOpportunityItem[];
  };
  table: {
    tab: InsightsTab;
    q: string;
    sortBy: InsightsSortBy;
    sortDir: 'asc' | 'desc';
    page: number;
    pageSize: number;
    totalItems: number;
    totalPages: number;
    items: SearchTermRow[];
  };
}

const MIN_SAMPLE_FOR_RATE = 3;
const AUTO_CLEANUP_INTERVAL_MS = 6 * 60 * 60 * 1000;

const writeQueues = new Map<string, Promise<unknown>>();
const seenEventIdCache = new Map<string, Set<string>>();
const seenClickKeysCache = new Map<string, Set<string>>();
const lastCleanupRunMs = new Map<string, number>();

export function getSearchRetentionDays(): number {
  const raw = Number(process.env.SEARCH_RETENTION_DAYS || DEFAULT_SEARCH_RETENTION_DAYS);
  if (!Number.isFinite(raw)) return DEFAULT_SEARCH_RETENTION_DAYS;
  return Math.min(365, Math.max(1, Math.round(raw)));
}

/**
 * Resolves durable server-side storage outside public_html on Hostinger deployments
 * so redeploys syncing public_html do not wipe historical Search Insights data.
 */
export function resolveSearchInsightsDataDir(overrideDir?: string): string {
  const envDir = (overrideDir || process.env.SEARCH_ANALYTICS_DATA_DIR || '').trim();
  if (envDir) {
    return path.resolve(envDir);
  }

  const cwd = process.cwd();
  const hostingerMatch = /^(\/home\/[^/]+)\/domains\/[^/]+/.exec(cwd);
  if (hostingerMatch?.[1]) {
    return path.join(hostingerMatch[1], 'vaultzet-data', 'search-insights');
  }

  return path.join(cwd, '.vaultzet-data', 'search-insights');
}

function enqueueDirWrite<T>(dataDir: string, task: () => Promise<T>): Promise<T> {
  const prev = writeQueues.get(dataDir) || Promise.resolve();
  const next = prev.then(task, task);
  writeQueues.set(
    dataDir,
    next.catch(() => {})
  );
  return next;
}

async function ensureDir(dataDir: string): Promise<void> {
  await fs.mkdir(dataDir, { recursive: true });
}

function metaFilePath(dataDir: string): string {
  return path.join(dataDir, 'meta.json');
}

function tagsFilePath(dataDir: string): string {
  return path.join(dataDir, 'tags.json');
}

function eventsFilePath(dataDir: string, istDate: string): string {
  return path.join(dataDir, `events-${istDate}.ndjson`);
}

function clicksFilePath(dataDir: string, istDate: string): string {
  return path.join(dataDir, `clicks-${istDate}.ndjson`);
}

async function readJsonFile<T>(filePath: string, fallback: T): Promise<T> {
  try {
    const raw = await fs.readFile(filePath, 'utf8');
    return JSON.parse(raw) as T;
  } catch (err: any) {
    if (err?.code === 'ENOENT') return fallback;
    return fallback;
  }
}

async function writeJsonAtomic(filePath: string, data: unknown): Promise<void> {
  const tmpPath = `${filePath}.${process.pid}.${Date.now()}.tmp`;
  await fs.writeFile(tmpPath, JSON.stringify(data, null, 2), 'utf8');
  await fs.rename(tmpPath, filePath);
}

async function readNdjsonFile<T>(filePath: string): Promise<T[]> {
  try {
    const raw = await fs.readFile(filePath, 'utf8');
    const items: T[] = [];
    for (const line of raw.split('\n')) {
      const trimmed = line.trim();
      if (!trimmed) continue;
      try {
        items.push(JSON.parse(trimmed) as T);
      } catch {
        // Ignore any partial/corrupt trailing line safely
      }
    }
    return items;
  } catch (err: any) {
    if (err?.code === 'ENOENT') return [];
    throw err;
  }
}

async function getOrSeedSeenEventIds(dataDir: string, istDatesToCheck: string[]): Promise<Set<string>> {
  let set = seenEventIdCache.get(dataDir);
  if (!set) {
    set = new Set<string>();
    seenEventIdCache.set(dataDir, set);
    for (const d of istDatesToCheck) {
      const rows = await readNdjsonFile<StoredSearchEvent>(eventsFilePath(dataDir, d));
      for (const r of rows) {
        if (r?.eventId) set.add(r.eventId);
      }
    }
  }
  return set;
}

async function getOrSeedSeenClicks(dataDir: string, istDatesToCheck: string[]): Promise<Set<string>> {
  let set = seenClickKeysCache.get(dataDir);
  if (!set) {
    set = new Set<string>();
    seenClickKeysCache.set(dataDir, set);
    for (const d of istDatesToCheck) {
      const rows = await readNdjsonFile<StoredSearchClick>(clicksFilePath(dataDir, d));
      for (const r of rows) {
        if (r?.searchEventId && r?.productId) {
          set.add(`${r.searchEventId}::${r.productId}`);
        }
      }
    }
  }
  return set;
}

function sanitizeEventId(raw: unknown): string | null {
  if (typeof raw !== 'string') return null;
  const trimmed = raw.trim();
  if (!/^[a-zA-Z0-9_-]{8,80}$/.test(trimmed)) return null;
  return trimmed;
}

function sanitizeSessionId(raw: unknown, sessionPermitted: boolean): string | null {
  if (!sessionPermitted || typeof raw !== 'string') return null;
  const trimmed = raw.trim();
  if (!/^[a-zA-Z0-9_-]{12,80}$/.test(trimmed)) return null;
  return trimmed;
}

function sanitizeProductId(raw: unknown): string | null {
  if (typeof raw !== 'string') return null;
  const trimmed = raw.trim();
  if (!/^[a-zA-Z0-9._-]{1,120}$/.test(trimmed)) return null;
  return trimmed;
}

/**
 * Deletes sharded event & click files strictly older than the configured retention period.
 * Preserves meta.json (collectionStartedAt) and tags.json (manual merchandising tags).
 */
export async function cleanupExpiredSearchData(options?: {
  dataDir?: string;
  nowMs?: number;
  retentionDays?: number;
}): Promise<{ removedFiles: string[]; retentionDays: number; cutoffIstDate: string }> {
  const dataDir = resolveSearchInsightsDataDir(options?.dataDir);
  const nowMs = options?.nowMs ?? Date.now();
  const retentionDays = options?.retentionDays ?? getSearchRetentionDays();
  const todayIst = getIstDateKey(nowMs);
  const cutoffIstDate = shiftIstDateKey(todayIst, -(retentionDays - 1));
  const removedFiles: string[] = [];

  await enqueueDirWrite(dataDir, async () => {
    await ensureDir(dataDir);
    const entries = await fs.readdir(dataDir).catch(() => [] as string[]);
    const shardPattern = /^(events|clicks)-(\d{4}-\d{2}-\d{2})\.ndjson$/;

    for (const fileName of entries) {
      const match = shardPattern.exec(fileName);
      if (!match) continue;
      const shardDate = match[2];
      if (isValidIstDateKey(shardDate) && shardDate < cutoffIstDate) {
        await fs.unlink(path.join(dataDir, fileName)).catch(() => {});
        removedFiles.push(fileName);
      }
    }

    const meta = await readJsonFile<SearchInsightsMeta>(metaFilePath(dataDir), {
      collectionStartedAt: null,
      lastCleanupAt: null,
      retentionDays,
    });
    meta.lastCleanupAt = new Date(nowMs).toISOString();
    meta.retentionDays = retentionDays;
    await writeJsonAtomic(metaFilePath(dataDir), meta);
    lastCleanupRunMs.set(dataDir, nowMs);
  });

  return { removedFiles, retentionDays, cutoffIstDate };
}

async function maybeRunThrottledCleanup(dataDir: string, nowMs: number): Promise<void> {
  const lastRun = lastCleanupRunMs.get(dataDir) || 0;
  if (nowMs - lastRun < AUTO_CLEANUP_INTERVAL_MS) return;
  lastCleanupRunMs.set(dataDir, nowMs);
  await cleanupExpiredSearchData({ dataDir, nowMs }).catch(() => {});
}

export async function recordSearchEvent(
  input: RecordSearchEventInput,
  options?: { dataDir?: string }
): Promise<{
  accepted: boolean;
  deduplicated?: boolean;
  droppedReason?: string;
}> {
  const eventId = sanitizeEventId(input.eventId);
  if (!eventId) {
    return { accepted: false, droppedReason: 'invalid_event_id' };
  }

  const query = normalizeSearchQuery(input.query);
  if (!query || query.length > MAX_SEARCH_QUERY_LENGTH) {
    return { accepted: false, droppedReason: 'invalid_query_length' };
  }

  if (isExplicitTestQuery(query)) {
    return { accepted: false, droppedReason: 'test_traffic' };
  }

  if (isSensitiveOrPiiQuery(query)) {
    return { accepted: false, droppedReason: 'pii_filtered' };
  }

  const resultCount = Number(input.resultCount);
  if (!Number.isInteger(resultCount) || resultCount < 0 || resultCount > 10000) {
    return { accepted: false, droppedReason: 'invalid_result_count' };
  }

  const surface: SearchSurface = input.surface === 'header' ? 'header' : 'shop';
  const trigger: SearchTrigger =
    input.trigger === 'suggestion'
      ? 'suggestion'
      : input.trigger === 'settled'
      ? 'settled'
      : 'submit';

  const sessionPermitted = Boolean(input.sessionPermitted);
  const sessionId = sanitizeSessionId(input.sessionId, sessionPermitted);
  const effectivePermitted = Boolean(sessionPermitted && sessionId);

  const tsMs =
    typeof input.tsMs === 'number' && Number.isFinite(input.tsMs)
      ? input.tsMs
      : Date.now();
  const istDate = getIstDateKey(tsMs);
  const dataDir = resolveSearchInsightsDataDir(options?.dataDir);

  const outcome = await enqueueDirWrite(dataDir, async () => {
    await ensureDir(dataDir);
    const yesterdayIst = shiftIstDateKey(istDate, -1);
    const seen = await getOrSeedSeenEventIds(dataDir, [yesterdayIst, istDate]);

    if (seen.has(eventId)) {
      return { accepted: true, deduplicated: true };
    }

    const record: StoredSearchEvent = {
      eventId,
      tsMs,
      istDate,
      query,
      resultCount,
      sessionId,
      sessionPermitted: effectivePermitted,
      surface,
      trigger,
    };

    await fs.appendFile(
      eventsFilePath(dataDir, istDate),
      `${JSON.stringify(record)}\n`,
      'utf8'
    );
    seen.add(eventId);
    if (seen.size > 15000) {
      const recent = Array.from(seen).slice(-5000);
      seen.clear();
      for (const id of recent) seen.add(id);
    }

    const meta = await readJsonFile<SearchInsightsMeta>(metaFilePath(dataDir), {
      collectionStartedAt: null,
      lastCleanupAt: null,
      retentionDays: getSearchRetentionDays(),
    });
    if (!meta.collectionStartedAt) {
      meta.collectionStartedAt = new Date(tsMs).toISOString();
      meta.retentionDays = getSearchRetentionDays();
      await writeJsonAtomic(metaFilePath(dataDir), meta);
    }

    return { accepted: true, deduplicated: false };
  });

  void maybeRunThrottledCleanup(dataDir, tsMs);
  return outcome;
}

export async function recordSearchClick(
  input: RecordSearchClickInput,
  options?: { dataDir?: string }
): Promise<{ accepted: boolean; deduplicated?: boolean; droppedReason?: string }> {
  const searchEventId = sanitizeEventId(input.searchEventId);
  const productId = sanitizeProductId(input.productId);
  if (!searchEventId || !productId) {
    return { accepted: false, droppedReason: 'invalid_click_payload' };
  }

  const productSlug =
    typeof input.productSlug === 'string' && /^[a-zA-Z0-9._-]{1,140}$/.test(input.productSlug.trim())
      ? input.productSlug.trim()
      : null;
  const tsMs =
    typeof input.tsMs === 'number' && Number.isFinite(input.tsMs)
      ? input.tsMs
      : Date.now();
  const istDate = getIstDateKey(tsMs);
  const dataDir = resolveSearchInsightsDataDir(options?.dataDir);

  return enqueueDirWrite(dataDir, async () => {
    await ensureDir(dataDir);
    const yesterdayIst = shiftIstDateKey(istDate, -1);
    const seen = await getOrSeedSeenClicks(dataDir, [yesterdayIst, istDate]);
    const clickKey = `${searchEventId}::${productId}`;
    if (seen.has(clickKey)) {
      return { accepted: true, deduplicated: true };
    }

    const record: StoredSearchClick = {
      searchEventId,
      productId,
      productSlug,
      tsMs,
    };

    await fs.appendFile(
      clicksFilePath(dataDir, istDate),
      `${JSON.stringify(record)}\n`,
      'utf8'
    );
    seen.add(clickKey);
    if (seen.size > 15000) {
      const recent = Array.from(seen).slice(-5000);
      seen.clear();
      for (const k of recent) seen.add(k);
    }
    return { accepted: true, deduplicated: false };
  });
}

export async function updateSearchTermTag(
  params: {
    term: string;
    tag: SearchTermTag | null;
    adminEmail?: string;
  },
  options?: { dataDir?: string }
): Promise<{ term: string; tag: SearchTermTag | null; updatedAt: string }> {
  const cleanTerm = normalizeSearchQuery(params.term);
  if (!cleanTerm || cleanTerm.length > MAX_SEARCH_QUERY_LENGTH || isSensitiveOrPiiQuery(cleanTerm)) {
    throw new Error('Invalid search term.');
  }
  if (params.tag !== null && !isValidSearchTag(params.tag)) {
    throw new Error('Invalid search tag.');
  }

  const dataDir = resolveSearchInsightsDataDir(options?.dataDir);
  const updatedAt = new Date().toISOString();

  await enqueueDirWrite(dataDir, async () => {
    await ensureDir(dataDir);
    const tags = await readJsonFile<Record<string, SearchTermTagRecord>>(tagsFilePath(dataDir), {});
    if (params.tag === null) {
      delete tags[cleanTerm];
    } else {
      tags[cleanTerm] = {
        tag: params.tag,
        updatedAt,
        updatedBy: params.adminEmail || 'admin@vaultzet.shop',
      };
    }
    await writeJsonAtomic(tagsFilePath(dataDir), tags);
  });

  return { term: cleanTerm, tag: params.tag, updatedAt };
}

function resolveIstDateRange(params: {
  preset?: string;
  startDate?: string;
  endDate?: string;
  nowMs?: number;
}): { preset: InsightsPreset; startDateIst: string; endDateIst: string; days: number } {
  const todayIst = getIstDateKey(params.nowMs ?? Date.now());
  const rawPreset = String(params.preset || '7d').trim().toLowerCase();

  if (rawPreset === '30d') {
    const startDateIst = shiftIstDateKey(todayIst, -29);
    return { preset: '30d', startDateIst, endDateIst: todayIst, days: 30 };
  }

  if (rawPreset === 'custom') {
    const s = String(params.startDate || '').trim();
    const e = String(params.endDate || '').trim();
    if (!isValidIstDateKey(s) || !isValidIstDateKey(e)) {
      throw new Error('Custom date range requires valid YYYY-MM-DD startDate and endDate.');
    }
    if (s > e) {
      throw new Error('Start date cannot be after end date.');
    }
    const days = diffIstDaysInclusive(s, e);
    if (days > 366) {
      throw new Error('Custom date range cannot exceed 366 days.');
    }
    return { preset: 'custom', startDateIst: s, endDateIst: e, days };
  }

  const startDateIst = shiftIstDateKey(todayIst, -6);
  return { preset: '7d', startDateIst, endDateIst: todayIst, days: 7 };
}

export async function querySearchInsights(
  params: {
    preset?: string;
    startDate?: string;
    endDate?: string;
    tab?: string;
    q?: string;
    sortBy?: string;
    sortDir?: string;
    page?: number;
    pageSize?: number;
    nowMs?: number;
  },
  options?: { dataDir?: string }
): Promise<SearchInsightsResponse> {
  const nowMs = params.nowMs ?? Date.now();
  const dataDir = resolveSearchInsightsDataDir(options?.dataDir);
  await maybeRunThrottledCleanup(dataDir, nowMs);

  const retentionDays = getSearchRetentionDays();
  const dateRange = resolveIstDateRange({
    preset: params.preset,
    startDate: params.startDate,
    endDate: params.endDate,
    nowMs,
  });

  const todayIst = getIstDateKey(nowMs);
  const oppStartIst = shiftIstDateKey(todayIst, -(SEARCH_OPPORTUNITY_WINDOW_DAYS - 1));
  const oppEndIst = todayIst;

  const meta = await readJsonFile<SearchInsightsMeta>(metaFilePath(dataDir), {
    collectionStartedAt: null,
    lastCleanupAt: null,
    retentionDays,
  });
  const tags = await readJsonFile<Record<string, SearchTermTagRecord>>(tagsFilePath(dataDir), {});

  const neededEventDates = new Set<string>([
    ...enumerateIstDateKeys(dateRange.startDateIst, dateRange.endDateIst),
    ...enumerateIstDateKeys(oppStartIst, oppEndIst),
  ]);

  // Load clicks through the day after max event date so searches right before IST midnight join cleanly
  const neededClickDates = new Set<string>(neededEventDates);
  neededClickDates.add(shiftIstDateKey(dateRange.endDateIst, 1));
  neededClickDates.add(shiftIstDateKey(oppEndIst, 1));

  const clickedSearchEventIds = new Set<string>();
  await Promise.all(
    Array.from(neededClickDates).map(async (d) => {
      const clicks = await readNdjsonFile<StoredSearchClick>(clicksFilePath(dataDir, d));
      for (const c of clicks) {
        if (c?.searchEventId) clickedSearchEventIds.add(c.searchEventId);
      }
    })
  );

  const eventsByDate = new Map<string, StoredSearchEvent[]>();
  await Promise.all(
    Array.from(neededEventDates).map(async (d) => {
      const rawEvents = await readNdjsonFile<StoredSearchEvent>(eventsFilePath(dataDir, d));
      // Deduplicate by eventId across shards defensively and drop any stale test/PII rows
      const seenLocal = new Set<string>();
      const clean: StoredSearchEvent[] = [];
      for (const ev of rawEvents) {
        if (!ev || !ev.eventId || seenLocal.has(ev.eventId)) continue;
        const normQ = normalizeSearchQuery(ev.query);
        if (!normQ || isSensitiveOrPiiQuery(normQ) || isExplicitTestQuery(normQ)) continue;
        seenLocal.add(ev.eventId);
        const evIst = getIstDateKey(ev.tsMs);
        clean.push({
          ...ev,
          query: normQ,
          istDate: evIst,
          resultCount: Math.max(0, Number(ev.resultCount) || 0),
          sessionPermitted: Boolean(ev.sessionPermitted && ev.sessionId),
          sessionId: ev.sessionPermitted && ev.sessionId ? String(ev.sessionId) : null,
        });
      }
      eventsByDate.set(d, clean);
    })
  );

  // Deduplicate identical eventIds across adjacent date shards
  const allRangeEvents: StoredSearchEvent[] = [];
  const seenRangeIds = new Set<string>();
  for (const d of enumerateIstDateKeys(dateRange.startDateIst, dateRange.endDateIst)) {
    for (const ev of eventsByDate.get(d) || []) {
      if (ev.istDate < dateRange.startDateIst || ev.istDate > dateRange.endDateIst) continue;
      if (seenRangeIds.has(ev.eventId)) continue;
      seenRangeIds.add(ev.eventId);
      allRangeEvents.push(ev);
    }
  }

  let totalSearches = 0;
  let zeroResultSearches = 0;
  let withResultSearches = 0;
  let clickedSearches = 0;
  let permittedSessionEventsInRange = 0;
  const globalDistinctSessions = new Set<string>();

  interface MutableTermAgg {
    term: string;
    searchCount: number;
    withResultsCount: number;
    zeroResultCount: number;
    clickedCount: number;
    sessions: Set<string>;
    permittedCount: number;
    lastSearchedAtMs: number;
  }

  const termMap = new Map<string, MutableTermAgg>();

  for (const ev of allRangeEvents) {
    totalSearches += 1;
    const isZero = ev.resultCount === 0;
    if (isZero) zeroResultSearches += 1;
    else withResultSearches += 1;

    const hasClick = clickedSearchEventIds.has(ev.eventId);
    if (hasClick) clickedSearches += 1;

    if (ev.sessionPermitted && ev.sessionId) {
      permittedSessionEventsInRange += 1;
      globalDistinctSessions.add(ev.sessionId);
    }

    let agg = termMap.get(ev.query);
    if (!agg) {
      agg = {
        term: ev.query,
        searchCount: 0,
        withResultsCount: 0,
        zeroResultCount: 0,
        clickedCount: 0,
        sessions: new Set<string>(),
        permittedCount: 0,
        lastSearchedAtMs: ev.tsMs,
      };
      termMap.set(ev.query, agg);
    }

    agg.searchCount += 1;
    if (isZero) agg.zeroResultCount += 1;
    else agg.withResultsCount += 1;
    if (hasClick) agg.clickedCount += 1;
    if (ev.sessionPermitted && ev.sessionId) {
      agg.permittedCount += 1;
      agg.sessions.add(ev.sessionId);
    }
    if (ev.tsMs > agg.lastSearchedAtMs) {
      agg.lastSearchedAtMs = ev.tsMs;
    }
  }

  const sessionTrackingStatus: 'available' | 'partial' | 'unavailable' =
    totalSearches === 0 || permittedSessionEventsInRange === 0
      ? 'unavailable'
      : permittedSessionEventsInRange === totalSearches
      ? 'available'
      : 'partial';

  // Trailing 30-day Bundle Opportunities (zero-result terms across >= 3 distinct sessions)
  interface MutableOppAgg {
    term: string;
    searchCount: number;
    zeroResultCount: number;
    zeroSessions: Set<string>;
    unconsentedZeroCount: number;
    lastSearchedAtMs: number;
  }

  const oppMap = new Map<string, MutableOppAgg>();
  const seenOppIds = new Set<string>();
  for (const d of enumerateIstDateKeys(oppStartIst, oppEndIst)) {
    for (const ev of eventsByDate.get(d) || []) {
      if (ev.istDate < oppStartIst || ev.istDate > oppEndIst) continue;
      if (seenOppIds.has(ev.eventId)) continue;
      seenOppIds.add(ev.eventId);

      let opp = oppMap.get(ev.query);
      if (!opp) {
        opp = {
          term: ev.query,
          searchCount: 0,
          zeroResultCount: 0,
          zeroSessions: new Set<string>(),
          unconsentedZeroCount: 0,
          lastSearchedAtMs: ev.tsMs,
        };
        oppMap.set(ev.query, opp);
      }

      opp.searchCount += 1;
      if (ev.resultCount === 0) {
        opp.zeroResultCount += 1;
        if (ev.sessionPermitted && ev.sessionId) {
          opp.zeroSessions.add(ev.sessionId);
        } else {
          opp.unconsentedZeroCount += 1;
        }
      }
      if (ev.tsMs > opp.lastSearchedAtMs) {
        opp.lastSearchedAtMs = ev.tsMs;
      }
    }
  }

  const verifiedOpportunities: BundleOpportunityItem[] = [];
  const unverifiedOpportunities: BundleOpportunityItem[] = [];

  for (const opp of oppMap.values()) {
    if (opp.zeroResultCount === 0) continue;
    const tagEntry = tags[opp.term] || null;
    if (opp.zeroSessions.size >= SEARCH_OPPORTUNITY_MIN_SESSIONS) {
      verifiedOpportunities.push({
        term: opp.term,
        searchCount: opp.searchCount,
        zeroResultCount: opp.zeroResultCount,
        distinctSessions: opp.zeroSessions.size,
        unconsentedZeroCount: opp.unconsentedZeroCount,
        lastSearchedAt: new Date(opp.lastSearchedAtMs).toISOString(),
        tag: tagEntry?.tag || null,
        verified: true,
      });
    } else if (opp.unconsentedZeroCount >= 2 && opp.zeroSessions.size === 0) {
      unverifiedOpportunities.push({
        term: opp.term,
        searchCount: opp.searchCount,
        zeroResultCount: opp.zeroResultCount,
        distinctSessions: 0,
        unconsentedZeroCount: opp.unconsentedZeroCount,
        lastSearchedAt: new Date(opp.lastSearchedAtMs).toISOString(),
        tag: tagEntry?.tag || null,
        verified: false,
      });
    }
  }

  verifiedOpportunities.sort(
    (a, b) =>
      b.distinctSessions - a.distinctSessions ||
      b.zeroResultCount - a.zeroResultCount ||
      b.lastSearchedAt.localeCompare(a.lastSearchedAt)
  );
  unverifiedOpportunities.sort(
    (a, b) =>
      b.zeroResultCount - a.zeroResultCount ||
      b.lastSearchedAt.localeCompare(a.lastSearchedAt)
  );

  // Build rows & apply tab, search filter, sort, and server pagination
  const tab: InsightsTab =
    params.tab === 'no_results' || params.tab === 'no_clicks' ? params.tab : 'top';
  const searchFilter = normalizeSearchQuery(params.q || '');

  const allRows: SearchTermRow[] = Array.from(termMap.values()).map((agg) => {
    const tagEntry = tags[agg.term] || null;
    const sessionAvailable = agg.permittedCount > 0;
    return {
      term: agg.term,
      searchCount: agg.searchCount,
      withResultsCount: agg.withResultsCount,
      zeroResultCount: agg.zeroResultCount,
      zeroResultRate: agg.searchCount > 0 ? agg.zeroResultCount / agg.searchCount : 0,
      clickedCount: agg.clickedCount,
      ctr: agg.searchCount > 0 ? agg.clickedCount / agg.searchCount : 0,
      distinctSessions: sessionAvailable ? agg.sessions.size : null,
      sessionAvailable,
      lastSearchedAt: new Date(agg.lastSearchedAtMs).toISOString(),
      tag: tagEntry?.tag || null,
      tagUpdatedAt: tagEntry?.updatedAt || null,
    };
  });

  const tabFiltered = allRows.filter((row) => {
    if (tab === 'no_results' && row.zeroResultCount <= 0) return false;
    if (tab === 'no_clicks' && !(row.withResultsCount > 0 && row.clickedCount === 0)) return false;
    if (searchFilter && !row.term.includes(searchFilter)) return false;
    return true;
  });

  const defaultSort: InsightsSortBy =
    tab === 'no_results'
      ? 'zero_results'
      : tab === 'no_clicks'
      ? 'searches'
      : 'searches';
  const validSorts = new Set<InsightsSortBy>([
    'searches',
    'sessions',
    'zero_results',
    'zero_rate',
    'ctr',
    'last_searched',
    'term',
  ]);
  const sortBy: InsightsSortBy = validSorts.has(params.sortBy as InsightsSortBy)
    ? (params.sortBy as InsightsSortBy)
    : defaultSort;
  const sortDir: 'asc' | 'desc' = params.sortDir === 'asc' ? 'asc' : 'desc';
  const dirMul = sortDir === 'asc' ? 1 : -1;

  tabFiltered.sort((a, b) => {
    let cmp = 0;
    if (sortBy === 'term') {
      cmp = a.term.localeCompare(b.term);
    } else if (sortBy === 'sessions') {
      cmp = (a.distinctSessions ?? -1) - (b.distinctSessions ?? -1);
    } else if (sortBy === 'zero_results') {
      cmp = a.zeroResultCount - b.zeroResultCount;
    } else if (sortBy === 'zero_rate') {
      cmp = a.zeroResultRate - b.zeroResultRate;
    } else if (sortBy === 'ctr') {
      cmp = a.ctr - b.ctr;
    } else if (sortBy === 'last_searched') {
      cmp = a.lastSearchedAt.localeCompare(b.lastSearchedAt);
    } else {
      cmp = a.searchCount - b.searchCount;
    }
    if (cmp !== 0) return cmp * dirMul;
    return b.searchCount - a.searchCount || a.term.localeCompare(b.term);
  });

  const pageSize = Math.min(100, Math.max(5, Number(params.pageSize || 20) || 20));
  const totalItems = tabFiltered.length;
  const totalPages = Math.max(1, Math.ceil(totalItems / pageSize));
  const page = Math.min(totalPages, Math.max(1, Number(params.page || 1) || 1));
  const offset = (page - 1) * pageSize;

  return {
    meta: {
      collectionStartedAt: meta.collectionStartedAt,
      lastCleanupAt: meta.lastCleanupAt,
      retentionDays,
      timezone: 'Asia/Kolkata',
      dateRange,
      totalEventsInRange: totalSearches,
      permittedSessionEventsInRange,
      sessionTrackingStatus,
      minSampleForRate: MIN_SAMPLE_FOR_RATE,
    },
    summary: {
      totalSearches,
      zeroResultSearches,
      withResultSearches,
      clickedSearches,
      zeroResultRate: totalSearches > 0 ? zeroResultSearches / totalSearches : null,
      ctr: totalSearches > 0 ? clickedSearches / totalSearches : null,
      distinctSessions:
        permittedSessionEventsInRange > 0 ? globalDistinctSessions.size : null,
    },
    opportunities: {
      windowDays: SEARCH_OPPORTUNITY_WINDOW_DAYS,
      minDistinctSessions: SEARCH_OPPORTUNITY_MIN_SESSIONS,
      startDateIst: oppStartIst,
      endDateIst: oppEndIst,
      verified: verifiedOpportunities.slice(0, 50),
      unverified: unverifiedOpportunities.slice(0, 50),
    },
    table: {
      tab,
      q: searchFilter,
      sortBy,
      sortDir,
      page,
      pageSize,
      totalItems,
      totalPages,
      items: tabFiltered.slice(offset, offset + pageSize),
    },
  };
}
