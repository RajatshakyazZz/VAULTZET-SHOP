'use client';

import React, { createContext, useContext, useEffect, useState } from 'react';

export interface StoreSettings {
  storeName: string;
  ownerName?: string;
  tagline: string;
  supportEmail: string;
  supportWhatsapp?: string;
  currency: string;
  currencySymbol: string;
  logoUrl?: string;
  primaryColor?: string;
}

const DEFAULT_SETTINGS: StoreSettings = {
  storeName: 'Vaultzet Store',
  ownerName: 'RAJAT SHAKYA',
  tagline: 'Premium Reels for Your Growth',
  supportEmail: 'support@vaultzet.shop',
  supportWhatsapp: '+91 7895317940',
  currency: 'INR',
  currencySymbol: '₹',
};

function sanitizeStoreName(name?: string, fallback = 'Vaultzet Store'): string {
  if (!name || !name.trim()) return fallback;
  const clean = name.trim();
  if (
    /ads\s*digital/i.test(clean) ||
    /digital\s*house/i.test(clean) ||
    /reels\s*bundles?/i.test(clean) ||
    /digonest/i.test(clean) ||
    /vaultworld/i.test(clean) ||
    !/vaultzet/i.test(clean)
  ) {
    return 'Vaultzet Store';
  }
  return clean;
}

function sanitizeTagline(tagline?: string, fallback = 'Premium Reels for Your Growth'): string {
  if (!tagline || !tagline.trim()) return fallback;
  const clean = tagline.trim();
  if (
    /ads\s*digital/i.test(clean) ||
    /digital\s*house/i.test(clean) ||
    /vaultworld/i.test(clean) ||
    /digonest/i.test(clean) ||
    /reelsbundles/i.test(clean)
  ) {
    return fallback;
  }
  return clean;
}

function sanitizeEmail(email?: string, fallback = 'support@vaultzet.shop'): string {
  if (!email || !email.trim()) return fallback;
  const clean = email.trim().toLowerCase();
  if (
    clean !== 'support@vaultzet.shop' &&
    (clean.includes('vaultworld') ||
      clean.includes('diziproducts') ||
      clean.includes('dizi') ||
      clean.includes('ashamse') ||
      clean.includes('reelsbundles') ||
      clean.includes('digonest') ||
      clean.includes('rajattracozegaming') ||
      clean.includes('gmail.com') ||
      !clean.includes('vaultzet.shop'))
  ) {
    return fallback;
  }
  return clean === 'support@vaultzet.shop' ? clean : fallback;
}

function sanitizePhone(phone?: string, fallback = '+91 7895317940'): string {
  if (!phone || !phone.trim()) return fallback;
  const digits = phone.replace(/[^0-9]/g, '');
  if (
    digits.includes('9997020720') ||
    digits.includes('8051017331') ||
    digits.includes('8860032559') ||
    digits.includes('9142408286') ||
    digits.includes('9876543210') ||
    digits.includes('8807281600') ||
    digits.includes('88072')
  ) {
    return fallback;
  }
  // Enforce Rajat Shakya's official legal KYC contact number
  if (!digits.endsWith('7895317940')) {
    return fallback;
  }
  return phone.trim();
}

const StoreSettingsContext = createContext<{
  settings: StoreSettings;
  isLoading: boolean;
}>({
  settings: DEFAULT_SETTINGS,
  isLoading: false,
});

export function StoreSettingsProvider({ children }: { children: React.ReactNode }) {
  const [settings, setSettings] = useState<StoreSettings>(DEFAULT_SETTINGS);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    try {
      const cached = localStorage.getItem('vaultzet_store_settings');
      if (cached) {
        const lowerCached = cached.toLowerCase();
        const parsed = JSON.parse(cached);
        const parsedStoreName = String(parsed?.storeName || '').toLowerCase();
        if (
          lowerCached.includes('ads digital') ||
          lowerCached.includes('digital house') ||
          lowerCached.includes('9997020720') ||
          lowerCached.includes('vaultworld') ||
          lowerCached.includes('8051017331') ||
          lowerCached.includes('8807281600') ||
          lowerCached.includes('88072') ||
          lowerCached.includes('dizi') ||
          lowerCached.includes('ashamse') ||
          (parsedStoreName && !parsedStoreName.includes('vaultzet'))
        ) {
          localStorage.removeItem('vaultzet_store_settings');
          setSettings(DEFAULT_SETTINGS);
        } else {
          setSettings({
            ...DEFAULT_SETTINGS,
            ...parsed,
            storeName: sanitizeStoreName(parsed.storeName),
            tagline: sanitizeTagline(parsed.tagline),
            supportEmail: sanitizeEmail(parsed.supportEmail),
            supportWhatsapp: sanitizePhone(parsed.supportWhatsapp),
            ownerName: 'RAJAT SHAKYA',
          });
        }
      }
    } catch {
      try {
        localStorage.removeItem('vaultzet_store_settings');
      } catch {}
    }
  }, []);

  useEffect(() => {
    let isCancelled = false;
    let hasTriggered = false;

    const startFirestoreSync = async () => {
      if (hasTriggered || isCancelled) return;
      hasTriggered = true;
      cleanupListeners();

      try {
        const [{ db }, { doc, getDoc }] = await Promise.all([
          import('@/lib/firebase'),
          import('firebase/firestore'),
        ]);
        if (isCancelled || !db) {
          setIsLoading(false);
          return;
        }

        const [generalSnap, brandingSnap] = await Promise.all([
          getDoc(doc(db, 'store_settings', 'general')).catch(() => null),
          getDoc(doc(db, 'store_settings', 'branding')).catch(() => null),
        ]);

        if (!isCancelled && generalSnap && generalSnap.exists()) {
          const data = generalSnap.data();
          setSettings((prev) => {
            const updated = {
              ...prev,
              storeName: sanitizeStoreName(data.store_name, prev.storeName),
              supportEmail: sanitizeEmail(data.contact_email, prev.supportEmail),
              supportWhatsapp: sanitizePhone(data.support_whatsapp, prev.supportWhatsapp),
              currency: data.currency || prev.currency,
              currencySymbol: data.currency_symbol || prev.currencySymbol,
            };
            try {
              localStorage.setItem('vaultzet_store_settings', JSON.stringify(updated));
            } catch {}
            return updated;
          });
        }

        if (!isCancelled && brandingSnap && brandingSnap.exists()) {
          const data = brandingSnap.data();
          setSettings((prev) => {
            const updated = {
              ...prev,
              storeName: sanitizeStoreName(data.store_name, prev.storeName),
              tagline: sanitizeTagline(data.tagline, prev.tagline),
              logoUrl: data.logo_url || prev.logoUrl,
              primaryColor: data.primary_color || prev.primaryColor,
            };
            try {
              localStorage.setItem('vaultzet_store_settings', JSON.stringify(updated));
            } catch {}
            return updated;
          });
        }
      } catch {
        // Fallback gracefully without throwing console errors
      } finally {
        if (!isCancelled) {
          setIsLoading(false);
        }
      }
    };

    const events = ['scroll', 'pointerdown', 'touchstart', 'keydown'] as const;
    const cleanupListeners = () => {
      events.forEach((evt) => window.removeEventListener(evt, startFirestoreSync));
    };

    events.forEach((evt) =>
      window.addEventListener(evt, startFirestoreSync, { once: true, passive: true })
    );

    return () => {
      isCancelled = true;
      cleanupListeners();
    };
  }, []);

  return (
    <StoreSettingsContext.Provider value={{ settings, isLoading }}>
      {children}
    </StoreSettingsContext.Provider>
  );
}

export function useStoreSettings() {
  return useContext(StoreSettingsContext);
}
