import React, { createContext, useContext, useEffect, useState, useCallback } from 'react';
import {
  db,
  firebaseConfig,
  saveCustomFirebaseConfig,
  clearCustomFirebaseConfig,
  FirebaseConfigObject,
} from '../lib/firebase';
import { doc, getDoc } from 'firebase/firestore';
import {
  CheckCircle2,
  AlertTriangle,
  XCircle,
  RefreshCw,
  X,
  ExternalLink,
  ShieldAlert,
  Database,
  Key,
  Copy,
  Check,
  Sliders,
  RotateCcw,
} from 'lucide-react';

export type HealthStatus = 'checking' | 'connected' | 'error' | 'placeholder';

export interface BackendHealthState {
  status: HealthStatus;
  latencyMs: number | null;
  projectId: string;
  apiKeyMasked: string;
  errorMessage: string | null;
  errorCode: string | null;
  lastChecked: string | null;
  isModalOpen: boolean;
  hasCustomConfig: boolean;
  openModal: () => void;
  closeModal: () => void;
  runHealthCheck: () => Promise<void>;
}

const BackendHealthContext = createContext<BackendHealthState | undefined>(undefined);

export function BackendHealthProvider({ children }: { children: React.ReactNode }) {
  const [status, setStatus] = useState<HealthStatus>('checking');
  const [latencyMs, setLatencyMs] = useState<number | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [errorCode, setErrorCode] = useState<string | null>(null);
  const [lastChecked, setLastChecked] = useState<string | null>(null);
  const [isModalOpen, setIsModalOpen] = useState<boolean>(false);

  const rawKey = firebaseConfig.apiKey || '';
  const apiKeyMasked = rawKey.length > 8 ? `${rawKey.slice(0, 6)}...${rawKey.slice(-4)}` : 'NOT SET';
  const hasCustomConfig =
    typeof window !== 'undefined' && !!localStorage.getItem('vaultzet_firebase_config');
  const isPlaceholderKey =
    !hasCustomConfig &&
    (!import.meta.env.VITE_FIREBASE_API_KEY ||
      rawKey.includes('Demo') ||
      firebaseConfig.projectId === 'demo-project');

  const runHealthCheck = useCallback(async () => {
    setStatus('checking');
    setErrorMessage(null);
    setErrorCode(null);

    const start = performance.now();

    if (!db) {
      setStatus('error');
      setErrorCode('INIT_FAILED');
      setErrorMessage('Firebase SDK failed to initialize. Please check your Vercel environment variables.');
      setLatencyMs(null);
      setLastChecked(new Date().toLocaleTimeString());
      return;
    }

    try {
      // Live test read from Firestore
      const testRef = doc(db, 'store_settings', 'general');
      await getDoc(testRef);

      const elapsed = Math.round(performance.now() - start);
      setLatencyMs(elapsed);
      setLastChecked(new Date().toLocaleTimeString());

      if (isPlaceholderKey) {
        setStatus('placeholder');
        setErrorCode('PLACEHOLDER_KEYS');
        setErrorMessage(
          'Using placeholder sandbox credentials. Real Firebase keys are not configured in Vercel environment variables.'
        );
      } else {
        setStatus('connected');
      }
    } catch (err: any) {
      const elapsed = Math.round(performance.now() - start);
      setLatencyMs(elapsed);
      setLastChecked(new Date().toLocaleTimeString());
      setStatus('error');
      setErrorCode(err?.code || 'UNKNOWN_FIRESTORE_ERROR');
      setErrorMessage(
        err?.message || 'Firestore connection rejected. Verify Firestore rules and project credentials.'
      );
    }
  }, [isPlaceholderKey]);

  useEffect(() => {
    runHealthCheck();
    // Auto-ping every 5 minutes only while tab is visible to conserve Firestore Spark quota
    const interval = setInterval(() => {
      if (typeof document !== 'undefined' && document.hidden) return;
      runHealthCheck();
    }, 300000);
    return () => clearInterval(interval);
  }, [runHealthCheck]);

  const openModal = () => setIsModalOpen(true);
  const closeModal = () => setIsModalOpen(false);

  return (
    <BackendHealthContext.Provider
      value={{
        status,
        latencyMs,
        projectId: firebaseConfig.projectId,
        apiKeyMasked,
        errorMessage,
        errorCode,
        lastChecked,
        isModalOpen,
        hasCustomConfig,
        openModal,
        closeModal,
        runHealthCheck,
      }}
    >
      {children}
      <BackendHealthModal />
    </BackendHealthContext.Provider>
  );
}

export function useBackendHealth() {
  const ctx = useContext(BackendHealthContext);
  if (!ctx) {
    throw new Error('useBackendHealth must be used within BackendHealthProvider');
  }
  return ctx;
}

function BackendHealthModal() {
  const {
    status,
    latencyMs,
    projectId,
    apiKeyMasked,
    errorMessage,
    errorCode,
    lastChecked,
    isModalOpen,
    hasCustomConfig,
    closeModal,
    runHealthCheck,
  } = useBackendHealth();

  const [copiedRule, setCopiedRule] = useState(false);
  const [isChecking, setIsChecking] = useState(false);
  const [showDirectConfig, setShowDirectConfig] = useState(false);

  // Direct configuration form fields
  const [cfgApiKey, setCfgApiKey] = useState(firebaseConfig.apiKey || '');
  const [cfgProjectId, setCfgProjectId] = useState(firebaseConfig.projectId || 'vaultzet-5873e');
  const [cfgAuthDomain, setCfgAuthDomain] = useState(firebaseConfig.authDomain || 'vaultzet-5873e.firebaseapp.com');
  const [cfgStorageBucket, setCfgStorageBucket] = useState(firebaseConfig.storageBucket || 'vaultzet-5873e.firebasestorage.app');
  const [cfgAppId, setCfgAppId] = useState(firebaseConfig.appId || '');
  const [cfgMessagingSenderId, setCfgMessagingSenderId] = useState(firebaseConfig.messagingSenderId || '');
  const [pasteSnippet, setPasteSnippet] = useState('');
  const [pasteStatus, setPasteStatus] = useState<string | null>(null);

  if (!isModalOpen) return null;

  const handleJsonPaste = (text: string) => {
    setPasteSnippet(text);
    setPasteStatus(null);
    try {
      let cleaned = text.trim();
      const extractRegex = (key: string) => {
        const match = cleaned.match(new RegExp(`${key}["']?\\s*:\\s*["']([^"']+)["']`));
        return match ? match[1] : '';
      };

      const extractedApiKey = extractRegex('apiKey');
      const extractedProjectId = extractRegex('projectId');
      const extractedAuthDomain = extractRegex('authDomain');
      const extractedStorageBucket = extractRegex('storageBucket');
      const extractedAppId = extractRegex('appId');
      const extractedSenderId = extractRegex('messagingSenderId');

      if (extractedApiKey) setCfgApiKey(extractedApiKey);
      if (extractedProjectId) setCfgProjectId(extractedProjectId);
      if (extractedAuthDomain) setCfgAuthDomain(extractedAuthDomain);
      if (extractedStorageBucket) setCfgStorageBucket(extractedStorageBucket);
      if (extractedAppId) setCfgAppId(extractedAppId);
      if (extractedSenderId) setCfgMessagingSenderId(extractedSenderId);

      if (extractedApiKey || extractedProjectId) {
        setPasteStatus('Keys parsed successfully! Click "Save & Connect" below.');
      }
    } catch (e: any) {
      setPasteStatus('Could not auto-parse keys. Please edit fields directly.');
    }
  };

  const handleSaveDirectConfig = () => {
    if (!cfgApiKey || !cfgProjectId) {
      alert('API Key and Project ID are required.');
      return;
    }
    const newConfig: FirebaseConfigObject = {
      apiKey: cfgApiKey.trim(),
      projectId: cfgProjectId.trim(),
      authDomain: cfgAuthDomain.trim() || `${cfgProjectId.trim()}.firebaseapp.com`,
      storageBucket: cfgStorageBucket.trim() || `${cfgProjectId.trim()}.firebasestorage.app`,
      messagingSenderId: cfgMessagingSenderId.trim() || '1029384756',
      appId: cfgAppId.trim() || '1:1029384756:web:vaultzet',
    };
    saveCustomFirebaseConfig(newConfig);
  };

  const handleResetConfig = () => {
    if (confirm('Reset to default configuration?')) {
      clearCustomFirebaseConfig();
    }
  };

  const handleRecheck = async () => {
    setIsChecking(true);
    await runHealthCheck();
    setIsChecking(false);
  };

  const sampleRules = `rules_version = '2';
service cloud.firestore {
  match /databases/{database}/documents {
    match /{document=**} {
      allow read, write: if true;
    }
  }
}`;

  const copyRulesToClipboard = () => {
    navigator.clipboard.writeText(sampleRules);
    setCopiedRule(true);
    setTimeout(() => setCopiedRule(false), 2000);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-zinc-950/45 backdrop-blur-xs">
      <div className="bg-white border border-zinc-200 rounded-lg max-w-xl w-full max-h-[90vh] overflow-y-auto shadow-xl p-6 space-y-5 text-zinc-900 relative">
        
        {/* Header */}
        <div className="flex items-start justify-between pb-4 border-b border-zinc-200">
          <div>
            <span className="vz-eyebrow block">DIAGNOSTICS</span>
            <h3 className="font-display text-lg font-bold text-zinc-950 mt-0.5">Backend Health</h3>
            <p className="text-xs text-zinc-500 font-medium">
              Live connection check with Firebase Firestore &amp; API
            </p>
          </div>
          <button
            type="button"
            onClick={closeModal}
            aria-label="Close modal"
            className="p-1.5 rounded-md text-zinc-400 hover:text-zinc-950 hover:bg-zinc-100 transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Status Indicator Banner */}
        <div
          className={`p-4 rounded-lg border flex items-center justify-between gap-4 ${
            status === 'connected'
              ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
              : status === 'placeholder'
              ? 'bg-amber-50 border-amber-200 text-amber-900'
              : status === 'checking'
              ? 'bg-zinc-50 border-zinc-200 text-zinc-800'
              : 'bg-red-50 border-red-200 text-red-900'
          }`}
        >
          <div className="flex items-center gap-3">
            {status === 'connected' && <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0" />}
            {status === 'placeholder' && <AlertTriangle className="w-5 h-5 text-amber-600 shrink-0" />}
            {status === 'error' && <XCircle className="w-5 h-5 text-red-600 shrink-0" />}
            {status === 'checking' && <RefreshCw className="w-5 h-5 text-red-600 animate-spin shrink-0" />}

            <div>
              <div className="text-xs font-bold uppercase tracking-wide">
                {status === 'connected' && 'Backend Connected (Firestore Live)'}
                {status === 'placeholder' && 'Demo / Sandbox Mode (Keys Missing in Vercel)'}
                {status === 'error' && 'Backend Connection Error / Disconnected'}
                {status === 'checking' && 'Testing Backend Connection...'}
              </div>
              <p className="text-xs opacity-80 mt-0.5">
                {status === 'connected' && `Latency: ${latencyMs}ms • Real orders and store settings syncing.`}
                {status === 'placeholder' && 'Vercel environment variables not set; using local fallback.'}
                {status === 'error' && (errorMessage || 'Firestore rejected request. Check details below.')}
                {status === 'checking' && 'Pinging Firebase servers...'}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={handleRecheck}
            disabled={isChecking}
            className="px-3 py-1.5 rounded-md bg-white border border-zinc-300 hover:bg-zinc-100 text-zinc-900 text-xs font-semibold flex items-center gap-1.5 transition-colors shrink-0"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${isChecking ? 'animate-spin' : ''}`} />
            <span>Re-check</span>
          </button>
        </div>

        {/* Detailed Metrics */}
        <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
          <div className="p-3 rounded-md bg-zinc-50 border border-zinc-200">
            <span className="text-[10px] uppercase font-bold text-zinc-500 block">Project ID</span>
            <span className="text-xs font-mono font-bold text-zinc-900 truncate block mt-0.5">
              {projectId}
            </span>
          </div>

          <div className="p-3 rounded-md bg-zinc-50 border border-zinc-200">
            <span className="text-[10px] uppercase font-bold text-zinc-500 block">API Key</span>
            <span className="text-xs font-mono font-bold text-zinc-900 block mt-0.5">
              {apiKeyMasked}
            </span>
          </div>

          <div className="p-3 rounded-md bg-zinc-50 border border-zinc-200 col-span-2 sm:col-span-1">
            <span className="text-[10px] uppercase font-bold text-zinc-500 block">Latency</span>
            <span className="text-xs font-bold text-zinc-900 block mt-0.5 tabular-nums">
              {latencyMs !== null ? `${latencyMs} ms` : 'N/A'}
            </span>
          </div>
        </div>

        {/* Direct Firebase Setup Card */}
        <div className="p-4 rounded-lg bg-zinc-50 border border-zinc-200 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-bold text-zinc-950 uppercase tracking-wider">
              Direct Firebase Setup (Keys Yahan Add Karein)
            </span>
            <div className="flex items-center gap-2">
              {hasCustomConfig && (
                <span className="text-[10px] bg-emerald-50 text-emerald-700 border border-emerald-200 px-2 py-0.5 rounded font-bold">
                  Browser Config Active
                </span>
              )}
              <button
                type="button"
                onClick={() => setShowDirectConfig(!showDirectConfig)}
                className="text-xs font-bold text-red-600 hover:text-red-700 underline"
              >
                {showDirectConfig ? 'Hide Inputs' : 'Edit / Paste Keys'}
              </button>
            </div>
          </div>

          <p className="text-xs text-zinc-600 leading-relaxed">
            Agar aapne Vercel environment variables set nahi kiye hain, toh aap yahan direct Firebase keys paste karke live database se connect kar sakte hain:
          </p>

          {showDirectConfig && (
            <div className="space-y-3 pt-2 border-t border-zinc-200">
              {/* Quick Paste JSON */}
              <div>
                <label className="text-[10px] font-bold text-zinc-500 uppercase tracking-wider block mb-1">
                  Quick Paste Firebase Config (JSON ya code snippet)
                </label>
                <textarea
                  value={pasteSnippet}
                  onChange={(e) => handleJsonPaste(e.target.value)}
                  placeholder={`const firebaseConfig = {\n  apiKey: "AIzaSy...",\n  projectId: "vaultzet-5873e",\n  ...\n};`}
                  rows={3}
                  className="w-full bg-white border border-zinc-300 rounded-md px-3 py-2 text-xs font-mono text-zinc-900 focus:outline-none focus:border-red-600 placeholder-zinc-400"
                />
                {pasteStatus && (
                  <p className="text-[11px] text-emerald-700 font-semibold mt-1">{pasteStatus}</p>
                )}
              </div>

              {/* Individual Form Inputs */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="text-[10px] font-bold text-zinc-500 uppercase tracking-wider block mb-1">
                    Firebase API Key *
                  </label>
                  <input
                    type="text"
                    value={cfgApiKey}
                    onChange={(e) => setCfgApiKey(e.target.value)}
                    placeholder="AIzaSy..."
                    className="w-full bg-white border border-zinc-300 rounded-md px-3 py-2 text-xs text-zinc-900 focus:outline-none focus:border-red-600 font-mono"
                  />
                </div>

                <div>
                  <label className="text-[10px] font-bold text-zinc-500 uppercase tracking-wider block mb-1">
                    Project ID *
                  </label>
                  <input
                    type="text"
                    value={cfgProjectId}
                    onChange={(e) => setCfgProjectId(e.target.value)}
                    placeholder="vaultzet-5873e"
                    className="w-full bg-white border border-zinc-300 rounded-md px-3 py-2 text-xs text-zinc-900 focus:outline-none focus:border-red-600 font-mono"
                  />
                </div>

                <div>
                  <label className="text-[10px] font-bold text-zinc-500 uppercase tracking-wider block mb-1">
                    Auth Domain
                  </label>
                  <input
                    type="text"
                    value={cfgAuthDomain}
                    onChange={(e) => setCfgAuthDomain(e.target.value)}
                    placeholder="vaultzet-5873e.firebaseapp.com"
                    className="w-full bg-white border border-zinc-300 rounded-md px-3 py-2 text-xs text-zinc-900 focus:outline-none focus:border-red-600 font-mono"
                  />
                </div>

                <div>
                  <label className="text-[10px] font-bold text-zinc-500 uppercase tracking-wider block mb-1">
                    Storage Bucket
                  </label>
                  <input
                    type="text"
                    value={cfgStorageBucket}
                    onChange={(e) => setCfgStorageBucket(e.target.value)}
                    placeholder="vaultzet-5873e.firebasestorage.app"
                    className="w-full bg-white border border-zinc-300 rounded-md px-3 py-2 text-xs text-zinc-900 focus:outline-none focus:border-red-600 font-mono"
                  />
                </div>

                <div>
                  <label className="text-[10px] font-bold text-zinc-500 uppercase tracking-wider block mb-1">
                    App ID
                  </label>
                  <input
                    type="text"
                    value={cfgAppId}
                    onChange={(e) => setCfgAppId(e.target.value)}
                    placeholder="1:1029384756:web:..."
                    className="w-full bg-white border border-zinc-300 rounded-md px-3 py-2 text-xs text-zinc-900 focus:outline-none focus:border-red-600 font-mono"
                  />
                </div>

                <div>
                  <label className="text-[10px] font-bold text-zinc-500 uppercase tracking-wider block mb-1">
                    Messaging Sender ID
                  </label>
                  <input
                    type="text"
                    value={cfgMessagingSenderId}
                    onChange={(e) => setCfgMessagingSenderId(e.target.value)}
                    placeholder="1029384756"
                    className="w-full bg-white border border-zinc-300 rounded-md px-3 py-2 text-xs text-zinc-900 focus:outline-none focus:border-red-600 font-mono"
                  />
                </div>
              </div>

              <div className="flex items-center justify-between pt-2">
                {hasCustomConfig ? (
                  <button
                    type="button"
                    onClick={handleResetConfig}
                    className="px-3 py-2 rounded-md bg-white border border-red-200 hover:bg-red-50 text-red-600 text-xs font-bold flex items-center gap-1.5 transition-colors"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    Reset to Defaults
                  </button>
                ) : <div />}

                <button
                  type="button"
                  onClick={handleSaveDirectConfig}
                  className="px-4 py-2 rounded-md bg-red-600 hover:bg-red-700 text-white text-xs font-bold flex items-center gap-1.5 transition-colors"
                >
                  <Check className="w-3.5 h-3.5" />
                  Save &amp; Connect to Firebase
                </button>
              </div>
            </div>
          )}
        </div>

        {/* Error Details if any */}
        {errorCode && status === 'error' && (
          <div className="p-4 rounded-lg bg-red-50 border border-red-200 space-y-2">
            <div className="flex items-center gap-2 text-red-700 text-xs font-bold">
              <ShieldAlert className="w-4 h-4" />
              <span>Error Code: {errorCode}</span>
            </div>
            <p className="text-xs text-red-800 font-mono break-words bg-white p-2.5 rounded-md border border-red-200">
              {errorMessage}
            </p>
          </div>
        )}

        {/* Troubleshooting & Setup Guide */}
        <div className="space-y-3 pt-1">
          <h4 className="vz-label">
            Troubleshooting Guide
          </h4>

          {/* Issue 1: Firestore Rules */}
          <div className="p-3.5 rounded-md bg-zinc-50 border border-zinc-200 space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-zinc-900">
                1. Firestore Security Rules (Permission Denied Error)
              </span>
              <button
                type="button"
                onClick={copyRulesToClipboard}
                className="text-[11px] font-bold text-zinc-600 hover:text-zinc-950 flex items-center gap-1 transition-colors"
              >
                {copiedRule ? (
                  <>
                    <Check className="w-3 h-3 text-emerald-600" />
                    <span className="text-emerald-700">Copied</span>
                  </>
                ) : (
                  <>
                    <Copy className="w-3 h-3" />
                    <span>Copy Rules</span>
                  </>
                )}
              </button>
            </div>
            <p className="text-[11px] text-zinc-600 leading-relaxed">
              If Firebase shows <code className="text-red-600 font-mono">permission-denied</code>, go to{' '}
              <strong>Firebase Console &gt; Firestore Database &gt; Rules</strong> and paste:
            </p>
            <pre className="text-[10px] font-mono text-zinc-800 bg-white border border-zinc-200 p-2.5 rounded-md overflow-x-auto">
              {sampleRules}
            </pre>
          </div>

          {/* Issue 2: Vercel Env Vars for Storefront */}
          <div className="p-3.5 rounded-md bg-zinc-50 border border-zinc-200 space-y-2">
            <span className="text-xs font-bold text-zinc-900 block">
              2. Storefront Vercel Keys (vaultzet.shop)
            </span>
            <p className="text-[11px] text-zinc-600 leading-relaxed">
              Customer Storefront ke Vercel project mai ye environment variables add karein taaki Storefront aur Admin Panel same database se connect ho sakein:
            </p>
            <div className="bg-white border border-zinc-200 p-2.5 rounded-md space-y-1 font-mono text-[10px] text-zinc-700">
              <div>NEXT_PUBLIC_FIREBASE_API_KEY = (your api key)</div>
              <div>NEXT_PUBLIC_FIREBASE_PROJECT_ID = (your project id)</div>
              <div>NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN = (your auth domain)</div>
            </div>
          </div>

          {/* Issue 3: Admin Portal Vercel Keys */}
          <div className="p-3.5 rounded-md bg-zinc-50 border border-zinc-200 space-y-2">
            <span className="text-xs font-bold text-zinc-900 block">
              3. Admin Portal Vercel Keys (adminp.vaultzet.shop)
            </span>
            <p className="text-[11px] text-zinc-600 leading-relaxed">
              Admin Portal project settings mai ye Vite environment variables verify karein:
            </p>
            <div className="bg-white border border-zinc-200 p-2.5 rounded-md space-y-1 font-mono text-[10px] text-zinc-700">
              <div>VITE_FIREBASE_API_KEY = (your api key)</div>
              <div>VITE_FIREBASE_PROJECT_ID = (your project id)</div>
              <div>VITE_ADMIN_PASSWORD = (your login password)</div>
            </div>
          </div>
        </div>

        {/* Footer */}
        <div className="pt-3 flex items-center justify-between border-t border-zinc-200 text-xs text-zinc-500">
          <span>Last checked: {lastChecked || 'Just now'}</span>
          <button
            type="button"
            onClick={closeModal}
            className="px-4 py-2 rounded-md bg-red-600 hover:bg-red-700 text-white font-bold transition-colors"
          >
            Done
          </button>
        </div>

      </div>
    </div>
  );
}
