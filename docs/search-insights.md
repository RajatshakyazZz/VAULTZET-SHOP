# Vaultzet Search Insights — Architecture, Retention & Cleanup

## Storage & Privacy Model
- Event-level search analytics are stored server-side only (never in public client-readable Firestore collections) inside `SEARCH_ANALYTICS_DATA_DIR` (defaults on Hostinger to `/home/<user>/vaultzet-data/search-insights`, outside `public_html` so redeploys preserve history, or `.vaultzet-data/search-insights` in local/staging).
- Stored files:
  - `events-YYYY-MM-DD.ndjson`: Sharded by `Asia/Kolkata` date. Stores `eventId`, `tsMs`, `istDate`, normalized `query`, eligible `resultCount`, optional consented anonymous `sessionId` (`sessionStorage` when `vaultzet_cookie_consent_v1 === 'all'`), `sessionPermitted`, `surface`, and `trigger`.
  - `clicks-YYYY-MM-DD.ndjson`: Sharded click attribution (`searchEventId`, `productId`, `productSlug`, `tsMs`). Deduplicated per `(searchEventId, productId)` and counted at most once per `searchEventId` in CTR metrics.
  - `tags.json`: Admin merchandising triage tags (`new_bundle_idea`, `needs_better_keywords`, `ignore`). Does not modify storefront products or search ranking.
  - `meta.json`: Tracks actual `collectionStartedAt` timestamp (no synthetic backfill), `lastCleanupAt`, and `retentionDays`.
- PII, phone numbers, emails, order IDs, blank queries, test traffic, and admin previews are filtered out before persistence. No IPs, customer names, or fingerprints are stored.

## Retention Policy & Cleanup (`SEARCH_RETENTION_DAYS`)
- Default retention for event-level shards (`events-*.ndjson`, `clicks-*.ndjson`) is **90 days** (`SEARCH_RETENTION_DAYS=90`, valid `1..365`).
- How cleanup runs:
  1. **Automatic throttled sweep:** `cleanupExpiredSearchData()` runs automatically at most once every **6 hours** during storefront search ingestion or Admin Insights queries, deleting shard files older than `SEARCH_RETENTION_DAYS` in `Asia/Kolkata` while preserving `meta.json` (`collectionStartedAt`) and `tags.json`.
  2. **Manual admin trigger / cron:** Send an authenticated `POST /api/admin/search-insights` request with `{ "action": "cleanup" }` (with valid OTP-verified `x-admin-key` session token).
