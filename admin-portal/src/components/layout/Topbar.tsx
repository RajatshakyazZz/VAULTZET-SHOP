import React, { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  ExternalLink,
  ShieldCheck,
  LogOut,
  RefreshCw,
  Globe,
  Menu,
  AlertTriangle,
  Search,
  X,
  BarChart3,
  ShoppingCart,
  Package,
  Ticket,
  Users,
  UserCheck,
  Megaphone,
  BookOpen,
  Settings,
  Store,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import { useBackendHealth } from '../../context/BackendHealthContext';
import { useCurrency } from '../../context/CurrencyContext';
import { portalApi } from '../../api/client';

interface TopbarProps {
  onOpenMobileMenu?: () => void;
}

const QUICK_ROUTES = [
  { label: 'Sales & Ads Dashboard', path: '/', desc: 'Revenue, ROAS, channels & checkout recovery', icon: BarChart3 },
  { label: 'Orders & Delivery', path: '/orders', desc: 'Search buyers, resend Drive email, verify Cashfree', icon: ShoppingCart },
  { label: 'Digital Products', path: '/products', desc: 'Manage bundles, pricing & Drive files', icon: Package },
  { label: 'Coupons & Discounts', path: '/coupons', desc: 'Create promo codes & percentage offers', icon: Ticket },
  { label: 'Resellers & Payouts', path: '/resellers', desc: 'Approve UPI withdrawals & audit margins', icon: Users },
  { label: 'Customers CRM', path: '/customers', desc: 'Verified buyer history & lifetime value', icon: UserCheck },
  { label: 'Meta Pixel & CAPI', path: '/meta-pixel', desc: 'Pixel ID, Conversion API & test event code', icon: Megaphone },
  { label: 'Ebook Landing Page', path: '/ebook-landing', desc: 'Configure flagship ebook funnel page', icon: BookOpen },
  { label: 'Store Setup', path: '/store-setup', desc: 'Store metadata & checkout configuration', icon: Store },
  { label: 'Integrations & Settings', path: '/settings', desc: 'Payment bridge, WhatsApp & connectors', icon: Settings },
];

export default function Topbar({ onOpenMobileMenu }: TopbarProps) {
  const { logout, apiKey } = useAuth();
  const { success } = useToast();
  const { status, openModal } = useBackendHealth();
  const { currency, setCurrency, usdInrRate } = useCurrency();
  const navigate = useNavigate();

  const [paletteOpen, setPaletteOpen] = useState(false);
  const [jumpQuery, setJumpQuery] = useState('');

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setPaletteOpen((prev) => !prev);
      } else if (e.key === 'Escape') {
        setPaletteOpen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  const filteredRoutes = QUICK_ROUTES.filter((r) => {
    if (!jumpQuery.trim()) return true;
    const q = jumpQuery.toLowerCase();
    return r.label.toLowerCase().includes(q) || r.desc.toLowerCase().includes(q) || r.path.includes(q);
  });

  const handleNavigateQuick = (path: string) => {
    setPaletteOpen(false);
    setJumpQuery('');
    navigate(path);
  };

  return (
    <>
      <header className="h-14 sm:h-16 bg-slate-950/90 backdrop-blur-md border-b border-slate-800/80 px-3 sm:px-6 flex items-center justify-between gap-2 sticky top-0 z-40">
        {/* Left: Mobile Hamburger + Store Domain & Status */}
        <div className="flex items-center gap-2 sm:gap-3 min-w-0">
          {onOpenMobileMenu && (
            <button
              onClick={onOpenMobileMenu}
              aria-label="Open navigation menu"
              className="lg:hidden p-2 rounded-xl bg-slate-900 border border-slate-800 text-slate-200 hover:text-white hover:border-purple-500/40 transition-colors shrink-0"
            >
              <Menu className="w-5 h-5" />
            </button>
          )}

          <a
            href="https://vaultzet.shop"
            target="_blank"
            rel="noopener noreferrer"
            className="flex items-center gap-1.5 px-2.5 sm:px-3 py-1.5 rounded-xl bg-slate-900 border border-slate-800 text-xs font-bold text-slate-200 hover:border-purple-500/40 hover:text-white transition-all group shrink-0"
            title="Open Live Customer Store"
          >
            <Globe className="w-3.5 h-3.5 text-purple-400 shrink-0" />
            <span className="truncate max-w-[110px] sm:max-w-none">vaultzet.shop</span>
            <ExternalLink className="w-3 h-3 text-slate-400 group-hover:text-purple-400 transition-colors shrink-0" />
          </a>

          <Link
            to="/site-mode"
            className="hidden md:flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-emerald-950/50 border border-emerald-500/30 text-emerald-400 text-xs font-black uppercase tracking-wider hover:bg-emerald-900/40 transition-all shadow-sm shrink-0"
          >
            <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
            <span>STORE: LIVE</span>
          </Link>

          <button
            onClick={openModal}
            title="Click to view Backend Diagnostics & Connection Details"
            className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl border text-[11px] sm:text-xs font-bold transition-all shrink-0 ${
              status === 'connected'
                ? 'bg-emerald-950/40 border-emerald-500/30 text-emerald-300 hover:bg-emerald-900/40'
                : status === 'placeholder'
                ? 'bg-amber-950/40 border-amber-500/30 text-amber-300 hover:bg-amber-900/40'
                : status === 'checking'
                ? 'bg-slate-900 border-slate-800 text-slate-400'
                : 'bg-rose-950/60 border-rose-500 text-rose-300 animate-pulse hover:bg-rose-900/60 shadow-md shadow-rose-950/50'
            }`}
          >
            {status === 'connected' && <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse shrink-0" />}
            {status === 'placeholder' && <AlertTriangle className="w-3 h-3 text-amber-400 shrink-0" />}
            {status === 'error' && <AlertTriangle className="w-3.5 h-3.5 text-rose-400 shrink-0" />}
            {status === 'checking' && <RefreshCw className="w-3 h-3 animate-spin text-slate-400 shrink-0" />}

            <span className="hidden sm:inline">
              {status === 'connected' && 'BACKEND: CONNECTED'}
              {status === 'placeholder' && 'BACKEND: DEMO KEYS'}
              {status === 'error' && 'BACKEND: ERROR'}
              {status === 'checking' && 'CHECKING...'}
            </span>
            <span className="sm:hidden">
              {status === 'connected' && 'LIVE'}
              {status === 'placeholder' && 'DEMO'}
              {status === 'error' && 'ERR'}
              {status === 'checking' && '...'}
            </span>
          </button>
        </div>

        {/* Right: Quick Jump, Currency Toggle, Session Pill, Sync & Logout */}
        <div className="flex items-center gap-2 sm:gap-3 shrink-0">
          <button
            type="button"
            onClick={() => setPaletteOpen(true)}
            className="hidden md:inline-flex items-center gap-2 px-3 py-1.5 rounded-xl bg-slate-900 border border-slate-800 hover:border-purple-500/40 text-xs text-slate-400 hover:text-white transition-all"
            title="Quick Jump Menu (⌘K)"
          >
            <Search className="w-3.5 h-3.5 text-purple-400" />
            <span>Quick Jump</span>
            <kbd className="px-1.5 py-0.5 rounded bg-slate-950 border border-slate-800 text-[10px] font-mono text-slate-400">
              ⌘K
            </kbd>
          </button>

          {/* Live INR / USD Switcher */}
          <div
            className="inline-flex items-center p-0.5 rounded-xl bg-slate-900 border border-slate-800"
            title={`Live FX Rate: 1 USD = ₹${usdInrRate.toFixed(2)}`}
          >
            <button
              type="button"
              onClick={() => setCurrency('INR')}
              className={`px-2 sm:px-2.5 py-1 rounded-lg text-[11px] font-black transition-all ${
                currency === 'INR'
                  ? 'bg-emerald-500 text-slate-950 shadow-xs'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              ₹ INR
            </button>
            <button
              type="button"
              onClick={() => setCurrency('USD')}
              className={`px-2 sm:px-2.5 py-1 rounded-lg text-[11px] font-black transition-all ${
                currency === 'USD'
                  ? 'bg-emerald-500 text-slate-950 shadow-xs'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              $ USD
            </button>
          </div>

          {/* Secure Session Pill */}
          <div
            className="hidden xl:flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-slate-900 border border-slate-800 text-xs font-bold text-emerald-300"
            title="Authenticated admin session active"
          >
            <ShieldCheck className="w-3.5 h-3.5 text-emerald-400" />
            <span>{apiKey ? 'SESSION ACTIVE' : 'LOCKED'}</span>
          </div>

          {/* Sync Button */}
          <button
            onClick={() => {
              portalApi.syncOrders({ meta_only: true });
              success('Orders Synced', 'Incremental synchronization completed.');
            }}
            className="p-2 rounded-xl bg-slate-900 border border-slate-800 text-slate-300 hover:text-white hover:border-slate-700 transition-colors"
            title="Incremental Sync"
          >
            <RefreshCw className="w-4 h-4" />
          </button>

          {/* Logout */}
          <button
            onClick={() => {
              logout();
              navigate('/login');
            }}
            className="flex items-center gap-1.5 px-2.5 sm:px-3 py-2 sm:py-1.5 rounded-xl bg-rose-950/30 border border-rose-500/30 text-rose-300 hover:bg-rose-900/40 text-xs font-bold transition-all"
            title="Logout"
          >
            <LogOut className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Logout</span>
          </button>
        </div>
      </header>

      {/* Quick Jump Palette Modal (⌘K) */}
      {paletteOpen && (
        <div
          className="fixed inset-0 z-50 bg-slate-950/80 backdrop-blur-sm flex items-start justify-center pt-20 p-4"
          onClick={() => setPaletteOpen(false)}
        >
          <div
            className="w-full max-w-lg rounded-2xl bg-slate-900 border border-slate-700 shadow-2xl overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center gap-2.5 px-4 py-3 border-b border-slate-800">
              <Search className="w-4 h-4 text-purple-400 shrink-0" />
              <input
                type="text"
                value={jumpQuery}
                onChange={(e) => setJumpQuery(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && filteredRoutes.length > 0) {
                    handleNavigateQuick(filteredRoutes[0].path);
                  }
                }}
                placeholder="Jump to Dashboard, Orders, Coupons, Resellers, Pixel..."
                autoFocus
                className="flex-1 bg-transparent text-xs text-white placeholder-slate-500 outline-none"
              />
              <button
                type="button"
                onClick={() => setPaletteOpen(false)}
                className="p-1 rounded-lg text-slate-400 hover:text-white"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="max-h-80 overflow-y-auto divide-y divide-slate-800/60">
              {filteredRoutes.map((route) => {
                const Icon = route.icon;
                return (
                  <button
                    key={route.path}
                    type="button"
                    onClick={() => handleNavigateQuick(route.path)}
                    className="w-full px-4 py-3 flex items-center gap-3 text-left hover:bg-slate-800/60 transition-colors"
                  >
                    <div className="w-8 h-8 rounded-lg bg-purple-500/15 border border-purple-500/25 flex items-center justify-center text-purple-300 shrink-0">
                      <Icon className="w-4 h-4" />
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="text-xs font-bold text-white">{route.label}</div>
                      <div className="text-[11px] text-slate-400 truncate">{route.desc}</div>
                    </div>
                    <span className="text-[10px] font-mono text-slate-500">{route.path}</span>
                  </button>
                );
              })}
              {filteredRoutes.length === 0 && (
                <div className="py-8 text-center text-xs text-slate-500">
                  No matching portal section.
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </>
  );
}
