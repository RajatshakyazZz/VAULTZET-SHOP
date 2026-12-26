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

interface PasswordStepResult {
  ok: boolean;
  otpRequired?: boolean;
  passwordProof?: string;
  cooldownSeconds?: number;
  error?: string;
}

interface SendOtpStepResult {
  ok: boolean;
  otpChallengeToken?: string;
  cooldownSeconds?: number;
  expiresAt?: string;
  error?: string;
}

interface VerifyOtpStepResult {
  ok: boolean;
  error?: string;
}

interface AuthContextType {
  isAuthenticated: boolean;
  isLoading: boolean;
  apiKey: string | null;
  admin: AdminProfile | null;
  loginWithPassword: (password: string) => Promise<boolean>;
  verifyAdminPassword: (password: string) => Promise<PasswordStepResult>;
  sendAdminOtp: (passwordProof: string) => Promise<SendOtpStepResult>;
  verifyAdminOtp: (params: {
    passwordProof: string;
    otpChallengeToken: string;
    otp: string;
  }) => Promise<VerifyOtpStepResult>;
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
    // Check local storage session token on mount — strictly require signed vz_sess token
    const savedKey = (localStorage.getItem('rb_portal_api_key') || '').trim();
    const savedAdmin = localStorage.getItem('rb_portal_admin_profile');

    const hasValidSessionShape = (() => {
      if (!savedKey || !savedKey.startsWith('vz_sess.')) return false;
      const parts = savedKey.split('.');
      if (parts.length !== 3) return false;
      const expUnix = Number(parts[1]);
      return Number.isFinite(expUnix) && expUnix > Math.floor(Date.now() / 1000) + 60;
    })();

    if (hasValidSessionShape) {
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

      // Verify saved session against live Storefront server so pre-OTP or expired sessions auto-logout
      fetch(`${portalApi.getStoreApiBase()}/api/admin/session`, {
        method: 'GET',
        headers: portalApi.getAdminHeaders(),
      })
        .then((res) => {
          if (res.status === 401 || res.status === 403) {
            logout();
          }
        })
        .catch(() => {});
    } else if (savedKey) {
      logout();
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

  const verifyAdminPassword = async (pass: string): Promise<PasswordStepResult> => {
    const trimmed = pass.trim();
    if (!trimmed) {
      return { ok: false, error: 'Please enter your master admin password.' };
    }

    try {
      const res = await fetch(`${portalApi.getStoreApiBase()}/api/admin/session`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'x-vaultzet-portal': '1' },
        body: JSON.stringify({ action: 'verify_password', key: trimmed }),
      });
      const data = await res.json().catch(() => ({}));
      if (res.ok && data?.success && data?.otpRequired === false && data?.sessionToken) {
        const token = String(data.sessionToken);
        const profile: AdminProfile = {
          name: 'Vaultzet Administrator',
          email: 'admin@vaultzet.shop',
          role: 'SuperAdmin',
          source: 'portal-key',
        };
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
          details: 'Admin authenticated (2-step OTP disabled in settings)',
        }).catch(() => {});
        return {
          ok: true,
          otpRequired: false,
        };
      }
      if (res.ok && data?.success && data?.passwordProof) {
        return {
          ok: true,
          otpRequired: true,
          passwordProof: String(data.passwordProof),
          cooldownSeconds: Number(data.cooldownSeconds || 0),
        };
      }
      return {
        ok: false,
        error: data?.error || 'Invalid admin password.',
      };
    } catch {
      return {
        ok: false,
        error: 'Could not reach authentication server. Please retry.',
      };
    }
  };

  const sendAdminOtp = async (passwordProof: string): Promise<SendOtpStepResult> => {
    if (!passwordProof) {
      return { ok: false, error: 'Please verify your password first.' };
    }

    try {
      const res = await fetch(`${portalApi.getStoreApiBase()}/api/admin/session`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'x-vaultzet-portal': '1' },
        body: JSON.stringify({ action: 'send_otp', passwordProof }),
      });
      const data = await res.json().catch(() => ({}));
      if (res.ok && data?.success && data?.otpChallengeToken) {
        return {
          ok: true,
          otpChallengeToken: String(data.otpChallengeToken),
          cooldownSeconds: Number(data.cooldownSeconds || 45),
          expiresAt: data.expiresAt ? String(data.expiresAt) : undefined,
        };
      }
      return {
        ok: false,
        cooldownSeconds: Number(data?.cooldownSeconds || 0),
        error: data?.error || 'Could not dispatch OTP email.',
      };
    } catch {
      return {
        ok: false,
        error: 'Network error while sending OTP email.',
      };
    }
  };

  const verifyAdminOtp = async (params: {
    passwordProof: string;
    otpChallengeToken: string;
    otp: string;
  }): Promise<VerifyOtpStepResult> => {
    const cleanOtp = String(params.otp || '').replace(/\D/g, '');
    if (cleanOtp.length !== 6) {
      return { ok: false, error: 'Please enter the exact 6-digit OTP.' };
    }

    setIsLoading(true);
    try {
      const res = await fetch(`${portalApi.getStoreApiBase()}/api/admin/session`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'x-vaultzet-portal': '1' },
        body: JSON.stringify({
          action: 'verify_otp',
          passwordProof: params.passwordProof,
          otpChallengeToken: params.otpChallengeToken,
          otp: cleanOtp,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data?.success || !data?.sessionToken) {
        return {
          ok: false,
          error: data?.error || 'Invalid or expired 6-digit OTP.',
        };
      }

      const token = String(data.sessionToken);
      const profile: AdminProfile = {
        name: 'Vaultzet Administrator',
        email: 'admin@vaultzet.shop',
        role: 'SuperAdmin',
        source: 'portal-key',
      };

      portalApi.setApiKey(token);
      setApiKey(token);
      setAdmin(profile);
      localStorage.setItem('rb_portal_api_key', token);
      localStorage.setItem('vaultzet_admin_key_cache', token);
      localStorage.setItem('rb_portal_admin_profile', JSON.stringify(profile));

      await logAdminAction({
        adminEmail: profile.email,
        action: 'OTP_LOGIN',
        module: 'Auth',
        details: 'Admin authenticated with password and 6-digit email OTP',
      });

      return { ok: true };
    } catch {
      return {
        ok: false,
        error: 'Could not verify OTP with server. Please retry.',
      };
    } finally {
      setIsLoading(false);
    }
  };

  const loginWithPassword = async (_pass: string): Promise<boolean> => {
    // Password-only bypass disabled: 6-digit email OTP verification is mandatory.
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
        isAuthenticated: !!apiKey && apiKey.startsWith('vz_sess.') && !!admin,
        isLoading,
        apiKey,
        admin,
        loginWithPassword,
        verifyAdminPassword,
        sendAdminOtp,
        verifyAdminOtp,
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
