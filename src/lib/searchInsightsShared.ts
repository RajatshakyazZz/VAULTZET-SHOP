/**
 * Isomorphic utilities for Search Insights normalization, PII/ID filtering,
 * test-traffic exclusion, and Asia/Kolkata (IST) calendar boundary math.
 */

export const MAX_SEARCH_QUERY_LENGTH = 120;
export const DEFAULT_SEARCH_RETENTION_DAYS = 90;
export const SEARCH_OPPORTUNITY_MIN_SESSIONS = 3;
export const SEARCH_OPPORTUNITY_WINDOW_DAYS = 30;

export const SEARCH_TERM_TAGS = [
  'new_bundle_idea',
  'needs_better_keywords',
  'ignore',
] as const;

export type SearchTermTag = (typeof SEARCH_TERM_TAGS)[number];

export type SearchSurface = 'header' | 'shop';
export type SearchTrigger = 'submit' | 'suggestion' | 'settled';

const IST_OFFSET_MS = 330 * 60 * 1000; // Asia/Kolkata is fixed UTC+05:30

/**
 * Normalizes whitespace, case and Unicode while preserving Hindi/Devanagari scripts,
 * Hinglish words, numbers like "4K" -> "4k", and range qualifiers like "age 3-5".
 */
export function normalizeSearchQuery(raw: unknown): string {
  if (typeof raw !== 'string') return '';

  const withoutControl = raw.replace(/[\u0000-\u001F\u007F]/g, ' ');
  const normalized = withoutControl
    .normalize('NFKC')
    .replace(/\s+/g, ' ')
    .trim()
    .toLocaleLowerCase('en-US');

  return normalized;
}

/**
 * Validates length and drops queries that look like emails, phone numbers,
 * order IDs, payment IDs, or explicit test probes so PII never enters analytics.
 */
export function isSensitiveOrPiiQuery(rawOrNormalized: unknown): boolean {
  const norm = normalizeSearchQuery(rawOrNormalized);
  if (!norm) return true;

  // 1. Email addresses (or email fragments)
  if (/[a-z0-9._%+-]+@[a-z0-9.-]+\.[a-z]{2,}/i.test(norm) || /@[^\s]+\./.test(norm)) {
    return true;
  }

  // 2. Indian mobile numbers & international phone numbers (8 to 15 digits with separators)
  const phoneGroups = norm.match(/\+?\d[\d\s\-().]{5,}\d/g) || [];
  for (const grp of phoneGroups) {
    const digitsOnly = grp.replace(/\D/g, '');
    if (digitsOnly.length >= 8 && digitsOnly.length <= 15) {
      return true;
    }
  }
  if (/(?:^|\b)(?:\+?91[\s.-]*)?[6-9]\d{9}(?:\b|$)/.test(norm)) {
    return true;
  }

  // 3. Order IDs / payment IDs / UTR / numeric order numbers
  if (/\b(?:vz|ord|order|cf|pay|txn|utr)[_-]?[a-z0-9_-]{3,}\b/i.test(norm) && /\d/.test(norm)) {
    return true;
  }
  if (/^\d{7,}$/.test(norm)) {
    return true;
  }

  return false;
}

/**
 * Detects explicit preview/test search probes so they do not pollute production demand.
 */
export function isExplicitTestQuery(rawOrNormalized: unknown): boolean {
  const norm = normalizeSearchQuery(rawOrNormalized);
  if (!norm) return false;
  return (
    norm.startsWith('[test]') ||
    norm.startsWith('__probe__') ||
    norm.startsWith('vz_test')
  );
}

export function isValidSearchTag(tag: unknown): tag is SearchTermTag {
  return (
    tag === 'new_bundle_idea' ||
    tag === 'needs_better_keywords' ||
    tag === 'ignore'
  );
}

/**
 * Converts a UTC timestamp/Date into an Asia/Kolkata YYYY-MM-DD key.
 */
export function getIstDateKey(input: number | Date | string = Date.now()): string {
  const ts =
    input instanceof Date
      ? input.getTime()
      : typeof input === 'string'
      ? Date.parse(input)
      : Number(input);

  const safeTs = Number.isFinite(ts) ? ts : Date.now();
  const ist = new Date(safeTs + IST_OFFSET_MS);
  const y = ist.getUTCFullYear();
  const m = String(ist.getUTCMonth() + 1).padStart(2, '0');
  const d = String(ist.getUTCDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function isValidIstDateKey(value: unknown): value is string {
  if (typeof value !== 'string') return false;
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value.trim());
  if (!match) return false;
  const y = Number(match[1]);
  const m = Number(match[2]);
  const d = Number(match[3]);
  if (m < 1 || m > 12 || d < 1 || d > 31) return false;
  const check = new Date(Date.UTC(y, m - 1, d));
  return (
    check.getUTCFullYear() === y &&
    check.getUTCMonth() === m - 1 &&
    check.getUTCDate() === d
  );
}

/**
 * Adds/subtracts whole calendar days on an IST YYYY-MM-DD key.
 */
export function shiftIstDateKey(dateKey: string, deltaDays: number): string {
  if (!isValidIstDateKey(dateKey)) {
    return getIstDateKey(Date.now() + deltaDays * 86_400_000);
  }
  const [y, m, d] = dateKey.split('-').map(Number);
  const next = new Date(Date.UTC(y, m - 1, d + deltaDays));
  const ny = next.getUTCFullYear();
  const nm = String(next.getUTCMonth() + 1).padStart(2, '0');
  const nd = String(next.getUTCDate()).padStart(2, '0');
  return `${ny}-${nm}-${nd}`;
}

export function enumerateIstDateKeys(startDateKey: string, endDateKey: string): string[] {
  if (!isValidIstDateKey(startDateKey) || !isValidIstDateKey(endDateKey) || startDateKey > endDateKey) {
    return [];
  }
  const keys: string[] = [];
  let cursor = startDateKey;
  let guard = 0;
  while (cursor <= endDateKey && guard < 400) {
    keys.push(cursor);
    cursor = shiftIstDateKey(cursor, 1);
    guard += 1;
  }
  return keys;
}

export function diffIstDaysInclusive(startDateKey: string, endDateKey: string): number {
  if (!isValidIstDateKey(startDateKey) || !isValidIstDateKey(endDateKey) || startDateKey > endDateKey) {
    return 0;
  }
  const [sy, sm, sd] = startDateKey.split('-').map(Number);
  const [ey, em, ed] = endDateKey.split('-').map(Number);
  const startUtc = Date.UTC(sy, sm - 1, sd);
  const endUtc = Date.UTC(ey, em - 1, ed);
  return Math.floor((endUtc - startUtc) / 86_400_000) + 1;
}

/**
 * Strips potentially dangerous control characters for safe display in text contexts.
 */
export function sanitizeSearchDisplayText(value: unknown): string {
  return String(value ?? '')
    .replace(/[\u0000-\u001F\u007F]/g, '')
    .trim();
}
