import React, { createContext, useContext, useState, useEffect } from 'react';
import { portalApi } from '../api/client';
import { auth, logAdminAction } from '../lib/firebase';
import { signInWithEmailAndPassword, signOut, onAuthStateChanged, User } from 'firebase/auth';

export type AdminRole = 'SuperAdmin' | 'StoreManager' | 'Support' | 'Analyst';

export interface AdminProfile {
  name: string;
  email: string;
  role: AdminRole;
  avatarUrl?: string;
  source: 'portal-key' | 'firebase';
}

interface AuthContextType {
  isAuthenticated: boolean;
  isLoading: boolean;
  apiKey: string | null;
  admin: AdminProfile | null;
  loginWithPassword: (password: string) => Promise<boolean>;
  loginWithApiKey: (key: string) => Promise<boolean>;
  loginWithFirebase: (email: string, pass: string) => Promise<boolean>;
  logout: () => void;
  // Role checks
  canEditProducts: boolean;
  canManageOrders: boolean;
  canManageCoupons: boolean;
  canChangeSiteMode: boolean;
  canAccessSettings: boolean;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [apiKey, setApiKey] = useState<string | null>(portalApi.getApiKey());
  const [admin, setAdmin] = useState<AdminProfile | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    // Check local storage API key on mount
    const savedKey = localStorage.getItem('rb_portal_api_key');
    const savedAdmin = localStorage.getItem('rb_portal_admin_profile');

    if (savedKey) {
      setApiKey(savedKey);
      if (savedAdmin) {
        try {
          const parsed = JSON.parse(savedAdmin);
          if (parsed?.email && /reelsbundles/i.test(parsed.email)) {
            parsed.email = 'admin@vaultzet.shop';
          }
          setAdmin(parsed);
        } catch {
          setAdmin({
            name: 'Vaultzet Administrator',
            email: 'admin@vaultzet.shop',
            role: 'SuperAdmin',
            source: 'portal-key',
          });
        }
      } else {
        setAdmin({
          name: 'Vaultzet Administrator',
          email: 'admin@vaultzet.shop',
          role: 'SuperAdmin',
          source: 'portal-key',
        });
      }

      const needsSessionUpgrade = (() => {
        if (savedKey === 'vaultzet_local_session') return true;
        if (savedKey.startsWith('vz_sess.')) {
          const parts = savedKey.split('.');
          if (parts.length !== 3) return true;
          const expUnix = Number(parts[1]);
          return !Number.isFinite(expUnix) || expUnix <= Math.floor(Date.now() / 1000) + 60;
        }
        return false;
      })();

      if (needsSessionUpgrade) {
        portalApi
          .ensureFreshAdminSession()
          .then((token) => {
            if (token) setApiKey(token);
          })
          .catch(() => {});
      } else {
        // Verify saved session/key against live Storefront server so stale sessions auto-logout cleanly
        fetch(`${portalApi.getStoreApiBase()}/api/admin/session`, {
          method: 'GET',
          headers: portalApi.getAdminHeaders(),
        })
          .then(async (res) => {
            if (res.status === 401 || res.status === 403) {
              const fresh = await portalApi.ensureFreshAdminSession().catch(() => null);
              if (fresh) {
                setApiKey(fresh);
              } else {
                logout();
              }
            }
          })
          .catch(() => {});
      }
    }

    // Also listen to 401 unauthorized events
    const handleUnauthorized = () => {
      logout();
    };
    window.addEventListener('portal:unauthorized', handleUnauthorized);

    setIsLoading(false);
    return () => {
      window.removeEventListener('portal:unauthorized', handleUnauthorized);
    };
  }, []);

  const loginWithPassword = async (pass: string): Promise<boolean> => {
    setIsLoading(true);
    const trimmed = pass.trim();
    const profile: AdminProfile = {
      name: 'Vaultzet Administrator',
      email: 'admin@vaultzet.shop',
      role: 'SuperAdmin',
      source: 'portal-key',
    };

    try {
      // 1. Verify against Storefront server session endpoint first (returns signed 12h HMAC token)
      const sessionRes = await fetch(`${portalApi.getStoreApiBase()}/api/admin/session`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'x-vaultzet-portal': '1' },
        body: JSON.stringify({ key: trimmed }),
      });

      if (sessionRes.ok) {
        const data = await sessionRes.json().catch(() => ({}));
        const token = String(data?.sessionToken || trimmed);
        portalApi.setApiKey(token);
        setApiKey(token);
        setAdmin(profile);
        localStorage.setItem('rb_portal_api_key', token);
        localStorage.setItem('vaultzet_admin_key_cache', token);
        localStorage.setItem('rb_portal_admin_profile', JSON.stringify(profile));

        await logAdminAction({
          adminEmail: profile.email,
          action: 'PASSWORD_LOGIN',
          module: 'Auth',
          details: 'Admin authenticated with signed storefront session',
        });

        setIsLoading(false);
        return true;
      }
    } catch {
      // Fallback to build-time VITE_ADMIN_PASSWORD if storefront API is temporarily unreachable
    }

    const configuredPassword = import.meta.env.VITE_ADMIN_PASSWORD;
    if (configuredPassword && trimmed === String(configuredPassword).trim()) {
      portalApi.setApiKey('vaultzet_local_session');
      setApiKey('vaultzet_local_session');
      setAdmin(profile);
      localStorage.setItem('rb_portal_api_key', 'vaultzet_local_session');
      localStorage.setItem('vaultzet_admin_key_cache', trimmed);
      localStorage.setItem('rb_portal_admin_profile', JSON.stringify(profile));

      await logAdminAction({
        adminEmail: profile.email,
        action: 'PASSWORD_LOGIN',
        module: 'Auth',
        details: 'Admin authenticated with master password',
      });

      setIsLoading(false);
      return true;
    }

    setIsLoading(false);
    return false;
  };

  const loginWithApiKey = async (key: string): Promise<boolean> => {
    setIsLoading(true);
    try {
      const res = await portalApi.verifyKey(key);
      if (res.valid) {
        const finalToken = portalApi.getApiKey() || key;
        const profile: AdminProfile = {
          name: res.user || 'Vaultzet Administrator',
          email: 'admin@vaultzet.shop',
          role: (res.role as AdminRole) || 'SuperAdmin',
          source: 'portal-key',
        };
        setApiKey(finalToken);
        setAdmin(profile);
        localStorage.setItem('rb_portal_api_key', finalToken);
        localStorage.setItem('vaultzet_admin_key_cache', finalToken);
        localStorage.setItem('rb_portal_admin_profile', JSON.stringify(profile));

        await logAdminAction({
          adminEmail: profile.email,
          action: 'PORTAL_KEY_LOGIN',
          module: 'Auth',
          details: `Admin authenticated via storefront session (${finalToken.slice(0, 8)}...)`,
        });

        return true;
      }
      return false;
    } catch {
      return false;
    } finally {
      setIsLoading(false);
    }
  };

  const loginWithFirebase = async (email: string, pass: string): Promise<boolean> => {
    setIsLoading(true);
    try {
      if (!auth) {
        return false;
      }
      const cred = await signInWithEmailAndPassword(auth, email, pass);
      const idToken = await cred.user.getIdToken();
      const role: AdminRole = email.includes('manager')
        ? 'StoreManager'
        : email.includes('support')
        ? 'Support'
        : 'SuperAdmin';

      const profile: AdminProfile = {
        name: email.split('@')[0].toUpperCase(),
        email,
        role,
        source: 'firebase',
      };

      portalApi.setApiKey(idToken);
      setApiKey(idToken);
      setAdmin(profile);
      localStorage.setItem('rb_portal_api_key', idToken);
      localStorage.setItem('rb_portal_admin_profile', JSON.stringify(profile));

      await logAdminAction({
        adminEmail: email,
        action: 'FIREBASE_AUTH_LOGIN',
        module: 'Auth',
        details: `Role assigned: ${role}`,
      });

      return true;
    } catch {
      return false;
    } finally {
      setIsLoading(false);
    }
  };

  const logout = () => {
    portalApi.clearApiKey();
    setApiKey(null);
    setAdmin(null);
    localStorage.removeItem('rb_portal_api_key');
    localStorage.removeItem('vaultzet_admin_key_cache');
    localStorage.removeItem('rb_portal_admin_profile');
    if (auth) {
      signOut(auth).catch(() => {});
    }
  };

  const role = admin?.role || 'SuperAdmin';
  const canEditProducts = ['SuperAdmin', 'StoreManager'].includes(role);
  const canManageOrders = ['SuperAdmin', 'StoreManager', 'Support'].includes(role);
  const canManageCoupons = ['SuperAdmin', 'StoreManager'].includes(role);
  const canChangeSiteMode = role === 'SuperAdmin';
  const canAccessSettings = role === 'SuperAdmin';

  return (
    <AuthContext.Provider
      value={{
        isAuthenticated: !!apiKey && !!admin,
        isLoading,
        apiKey,
        admin,
        loginWithPassword,
        loginWithApiKey,
        loginWithFirebase,
        logout,
        canEditProducts,
        canManageOrders,
        canManageCoupons,
        canChangeSiteMode,
        canAccessSettings,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within AuthProvider');
  }
  return context;
}
