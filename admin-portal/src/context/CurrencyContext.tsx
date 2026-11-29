import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import {
  type AdminCurrency,
  DEFAULT_USD_INR_RATE,
  convertInrAmount,
  formatCurrency,
} from '../lib/utils';

const CURRENCY_STORAGE_KEY = 'vaultzet_admin_currency';
const FX_CACHE_STORAGE_KEY = 'vaultzet_fx_usd_inr';
const FX_CACHE_TTL_MS = 15 * 60 * 1000;

interface CachedFxRate {
  rate: number;
  updatedAt: string;
  fetchedAtMs: number;
  source: string;
}

interface CurrencyContextValue {
  currency: AdminCurrency;
  setCurrency: (currency: AdminCurrency) => void;
  toggleCurrency: () => void;
  usdInrRate: number;
  rateSource: 'Live FX' | 'Cached FX' | 'Default FX';
  rateUpdatedAt: string | null;
  isRefreshingRate: boolean;
  refreshRate: () => Promise<void>;
  convertAmount: (amountInr: number | string) => number;
  formatMoney: (amountInr: number | string) => string;
  formatCompactMoney: (amountInr: number | string) => string;
  formatAltMoney: (amountInr: number | string) => string;
}

const CurrencyContext = createContext<CurrencyContextValue | undefined>(undefined);

async function fetchLiveUsdInrRate(): Promise<{ rate: number; updatedAt: string; source: string } | null> {
  try {
    const res = await fetch('https://open.er-api.com/v6/latest/USD', { cache: 'no-store' });
    if (res.ok) {
      const data = await res.json();
      const rate = Number(data?.rates?.INR);
      if (rate > 10 && rate < 500) {
        return {
          rate,
          updatedAt: data?.time_last_update_utc || new Date().toISOString(),
          source: 'open.er-api.com',
        };
      }
    }
  } catch {}

  try {
    const res = await fetch(
      'https://cdn.jsdelivr.net/npm/@fawazahmed0/currency-api@latest/v1/currencies/usd.min.json',
      { cache: 'no-store' }
    );
    if (res.ok) {
      const data = await res.json();
      const rate = Number(data?.usd?.inr);
      if (rate > 10 && rate < 500) {
        return {
          rate,
          updatedAt: data?.date || new Date().toISOString(),
          source: 'currency-api',
        };
      }
    }
  } catch {}

  return null;
}

export function CurrencyProvider({ children }: { children: React.ReactNode }) {
  const [currency, setCurrencyState] = useState<AdminCurrency>(() => {
    if (typeof window !== 'undefined') {
      try {
        const saved = window.localStorage.getItem(CURRENCY_STORAGE_KEY);
        if (saved === 'USD' || saved === 'INR') return saved;
      } catch {}
    }
    return 'INR';
  });

  const [usdInrRate, setUsdInrRate] = useState<number>(() => {
    if (typeof window !== 'undefined') {
      try {
        const raw = window.localStorage.getItem(FX_CACHE_STORAGE_KEY);
        if (raw) {
          const parsed = JSON.parse(raw) as CachedFxRate;
          if (parsed?.rate > 10 && parsed?.rate < 500) {
            return parsed.rate;
          }
        }
      } catch {}
    }
    return DEFAULT_USD_INR_RATE;
  });

  const [rateSource, setRateSource] = useState<'Live FX' | 'Cached FX' | 'Default FX'>('Default FX');
  const [rateUpdatedAt, setRateUpdatedAt] = useState<string | null>(null);
  const [isRefreshingRate, setIsRefreshingRate] = useState(false);

  const setCurrency = useCallback((next: AdminCurrency) => {
    setCurrencyState(next);
    if (typeof window !== 'undefined') {
      try {
        window.localStorage.setItem(CURRENCY_STORAGE_KEY, next);
      } catch {}
    }
  }, []);

  const toggleCurrency = useCallback(() => {
    setCurrency(currency === 'INR' ? 'USD' : 'INR');
  }, [currency, setCurrency]);

  const refreshRate = useCallback(async () => {
    setIsRefreshingRate(true);
    try {
      const fresh = await fetchLiveUsdInrRate();
      if (fresh) {
        setUsdInrRate(fresh.rate);
        setRateUpdatedAt(fresh.updatedAt);
        setRateSource('Live FX');
        if (typeof window !== 'undefined') {
          try {
            const cacheEntry: CachedFxRate = {
              rate: fresh.rate,
              updatedAt: fresh.updatedAt,
              fetchedAtMs: Date.now(),
              source: fresh.source,
            };
            window.localStorage.setItem(FX_CACHE_STORAGE_KEY, JSON.stringify(cacheEntry));
          } catch {}
        }
      }
    } finally {
      setIsRefreshingRate(false);
    }
  }, []);

  useEffect(() => {
    let shouldFetch = true;
    if (typeof window !== 'undefined') {
      try {
        const raw = window.localStorage.getItem(FX_CACHE_STORAGE_KEY);
        if (raw) {
          const parsed = JSON.parse(raw) as CachedFxRate;
          if (parsed?.rate > 10 && Date.now() - Number(parsed.fetchedAtMs || 0) < FX_CACHE_TTL_MS) {
            setUsdInrRate(parsed.rate);
            setRateUpdatedAt(parsed.updatedAt);
            setRateSource('Cached FX');
            shouldFetch = false;
          }
        }
      } catch {}
    }
    if (shouldFetch) {
      refreshRate();
    }
  }, [refreshRate]);

  const convertAmount = useCallback(
    (amountInr: number | string) => convertInrAmount(amountInr, currency, usdInrRate),
    [currency, usdInrRate]
  );

  const formatMoney = useCallback(
    (amountInr: number | string) => formatCurrency(amountInr, currency, usdInrRate),
    [currency, usdInrRate]
  );

  const formatCompactMoney = useCallback(
    (amountInr: number | string) =>
      formatCurrency(amountInr, currency, usdInrRate, { compact: true }),
    [currency, usdInrRate]
  );

  const formatAltMoney = useCallback(
    (amountInr: number | string) =>
      formatCurrency(amountInr, currency === 'INR' ? 'USD' : 'INR', usdInrRate),
    [currency, usdInrRate]
  );

  return (
    <CurrencyContext.Provider
      value={{
        currency,
        setCurrency,
        toggleCurrency,
        usdInrRate,
        rateSource,
        rateUpdatedAt,
        isRefreshingRate,
        refreshRate,
        convertAmount,
        formatMoney,
        formatCompactMoney,
        formatAltMoney,
      }}
    >
      {children}
    </CurrencyContext.Provider>
  );
}

export function useCurrency() {
  const ctx = useContext(CurrencyContext);
  if (!ctx) {
    throw new Error('useCurrency must be used within CurrencyProvider');
  }
  return ctx;
}
