import React, { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ExternalLink, LogOut, RefreshCw, Menu, Search, X } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import { useBackendHealth } from '../../context/BackendHealthContext';
import { useCurrency } from '../../context/CurrencyContext';
import { portalApi } from '../../api/client';

interface TopbarProps {
  onOpenMobileMenu?: () => void;
}

const QUICK_ROUTES = [
  { label: 'Sales & Ads Dashboard', path: '/', desc: 'Revenue, ROAS, channels & checkout recovery' },
  { label: 'Orders & Delivery', path: '/orders', desc: 'Search buyers, resend Drive email, verify Cashfree' },
  { label: 'Digital Products', path: '/products', desc: 'Manage bundles, pricing & Drive files' },
  { label: 'Coupons & Discounts', path: '/coupons', desc: 'Create promo codes & percentage offers' },
  { label: 'Resellers & Payouts', path: '/resellers', desc: 'Approve UPI withdrawals & audit margins' },
  { label: 'Customers CRM', path: '/customers', desc: 'Verified buyer history & lifetime value' },
  { label: 'Meta Pixel & CAPI', path: '/meta-pixel', desc: 'Pixel ID, Conversion API & test event code' },
  { label: 'Ebook Landing Page', path: '/ebook-landing', desc: 'Configure flagship ebook funnel page' },
  { label: 'Kids Sheet Landing', path: '/kids-sheet-landing', desc: 'Edit /kids-sheet prices, images, FAQs & Drive links' },
  { label: 'Store Setup', path: '/store-setup', desc: 'Store metadata & checkout configuration' },
  { label: 'Integrations & Settings', path: '/settings', desc: 'Payment bridge, WhatsApp & connectors' },
];

export default function Topbar({ onOpenMobileMenu }: TopbarProps) {
  const { logout } = useAuth();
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
      <header className="h-14 sm:h-16 bg-white/95 backdrop-blur-sm border-b border-zinc-200 px-3 sm:px-6 flex items-center justify-between gap-2 sticky top-0 z-40">
        {/* Left: Mobile Hamburger + Store Link & Plain Inline Statuses */}
        <div className="flex items-center gap-3 sm:gap-5 min-w-0">
          {onOpenMobileMenu && (
            <button
              onClick={onOpenMobileMenu}
              aria-label="Open navigation menu"
              className="lg:hidden p-2 rounded-md bg-white border border-zinc-200 text-zinc-700 hover:text-zinc-950 hover:border-zinc-300 transition-colors shrink-0"
            >
              <Menu className="w-5 h-5" />
            </button>
          )}

          <a
            href="https://vaultzet.shop"
            target="_blank"
            rel="noopener noreferrer"
            className="flex items-center gap-1.5 text-xs font-bold text-zinc-900 hover:text-red-600 transition-colors shrink-0"
            title="Open Live Customer Store"
          >
            <span className="truncate max-w-[115px] sm:max-w-none">vaultzet.shop</span>
            <ExternalLink className="w-3.5 h-3.5 text-zinc-400 shrink-0" />
          </a>

          <Link
            to="/site-mode"
            className="hidden md:inline-flex items-center gap-1.5 text-xs font-semibold text-zinc-600 hover:text-zinc-950 transition-colors shrink-0"
          >
            <span className="w-1.5 h-1.5 rounded-full bg-emerald-600 shrink-0" />
            <span>Store Live</span>
          </Link>

          <button
            type="button"
            onClick={openModal}
            title="Click to view Backend Diagnostics & Connection Details"
            className="inline-flex items-center gap-1.5 text-xs font-semibold transition-colors shrink-0 hover:opacity-80"
          >
            <span
              className={`w-1.5 h-1.5 rounded-full shrink-0 ${
                status === 'connected'
                  ? 'bg-emerald-600'
                  : status === 'placeholder'
                  ? 'bg-amber-500'
                  : status === 'checking'
                  ? 'bg-zinc-400 animate-pulse'
                  : 'bg-red-600 animate-pulse'
              }`}
            />
            <span
              className={`hidden sm:inline ${
                status === 'connected'
                  ? 'text-zinc-700'
                  : status === 'placeholder'
                  ? 'text-amber-700'
                  : status === 'checking'
                  ? 'text-zinc-500'
                  : 'text-red-600 font-bold'
              }`}
            >
              {status === 'connected' && 'Backend Connected'}
              {status === 'placeholder' && 'Demo Keys'}
              {status === 'error' && 'Backend Error'}
              {status === 'checking' && 'Checking...'}
            </span>
            <span
              className={`sm:hidden ${
                status === 'error' ? 'text-red-600 font-bold' : 'text-zinc-700'
              }`}
            >
              {status === 'connected' && 'Synced'}
              {status === 'placeholder' && 'Demo'}
              {status === 'error' && 'Error'}
              {status === 'checking' && '...'}
            </span>
          </button>
        </div>

        {/* Right: Quick Jump, Currency Toggle, Sync & Logout */}
        <div className="flex items-center gap-2 sm:gap-2.5 shrink-0">
          <button
            type="button"
            onClick={() => setPaletteOpen(true)}
            className="hidden md:inline-flex items-center gap-2 px-3 py-1.5 rounded-md bg-zinc-50 border border-zinc-200 hover:border-zinc-300 text-xs text-zinc-500 hover:text-zinc-900 transition-colors"
            title="Quick Jump Menu (⌘K)"
          >
            <Search className="w-3.5 h-3.5 text-zinc-400" />
            <span>Quick Jump</span>
            <kbd className="px-1.5 py-0.5 rounded bg-white border border-zinc-200 text-[10px] font-mono text-zinc-500">
              ⌘K
            </kbd>
          </button>

          {/* Live INR / USD Switcher */}
          <div
            className="inline-flex items-center p-0.5 rounded-md bg-zinc-100 border border-zinc-200"
            title={`Live FX Rate: 1 USD = ₹${usdInrRate.toFixed(2)}`}
          >
            <button
              type="button"
              onClick={() => setCurrency('INR')}
              className={`px-2 sm:px-2.5 py-1 rounded text-[11px] font-bold transition-colors ${
                currency === 'INR'
                  ? 'bg-zinc-950 text-white'
                  : 'text-zinc-600 hover:text-zinc-950'
              }`}
            >
              ₹ INR
            </button>
            <button
              type="button"
              onClick={() => setCurrency('USD')}
              className={`px-2 sm:px-2.5 py-1 rounded text-[11px] font-bold transition-colors ${
                currency === 'USD'
                  ? 'bg-zinc-950 text-white'
                  : 'text-zinc-600 hover:text-zinc-950'
              }`}
            >
              $ USD
            </button>
          </div>

          {/* Sync Button */}
          <button
            type="button"
            onClick={() => {
              portalApi.syncOrders({ meta_only: true });
              success('Orders Synced', 'Incremental synchronization completed.');
            }}
            className="p-2 rounded-md bg-white border border-zinc-200 text-zinc-600 hover:text-zinc-950 hover:border-zinc-300 transition-colors"
            title="Incremental Sync"
            aria-label="Sync Orders"
          >
            <RefreshCw className="w-4 h-4" />
          </button>

          {/* Logout */}
          <button
            type="button"
            onClick={() => {
              logout();
              navigate('/login');
            }}
            className="flex items-center gap-1.5 px-2.5 sm:px-3 py-1.5 rounded-md bg-white border border-zinc-200 text-zinc-700 hover:border-red-300 hover:text-red-600 text-xs font-semibold transition-colors"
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
          className="fixed inset-0 z-50 bg-zinc-950/45 backdrop-blur-xs flex items-start justify-center pt-20 p-4"
          onClick={() => setPaletteOpen(false)}
        >
          <div
            className="w-full max-w-lg rounded-lg bg-white border border-zinc-200 shadow-xl overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center gap-2.5 px-4 py-3 border-b border-zinc-200">
              <Search className="w-4 h-4 text-zinc-400 shrink-0" />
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
                className="flex-1 bg-transparent text-xs text-zinc-950 placeholder-zinc-400 outline-none"
              />
              <button
                type="button"
                onClick={() => setPaletteOpen(false)}
                aria-label="Close Quick Jump"
                className="p-1 rounded-md text-zinc-400 hover:text-zinc-950"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="max-h-80 overflow-y-auto divide-y divide-zinc-200/80">
              {filteredRoutes.map((route) => (
                <button
                  key={route.path}
                  type="button"
                  onClick={() => handleNavigateQuick(route.path)}
                  className="w-full px-4 py-3 flex items-center justify-between gap-3 text-left hover:bg-zinc-50 transition-colors"
                >
                  <div className="min-w-0 flex-1">
                    <div className="text-xs font-bold text-zinc-950">{route.label}</div>
                    <div className="text-[11px] text-zinc-500 truncate mt-0.5">{route.desc}</div>
                  </div>
                  <span className="text-[10px] font-mono text-zinc-400 shrink-0">{route.path}</span>
                </button>
              ))}
              {filteredRoutes.length === 0 && (
                <div className="py-8 text-center text-xs text-zinc-500">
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
