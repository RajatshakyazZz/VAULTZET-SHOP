import React from 'react';
import { NavLink } from 'react-router-dom';
import { X } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';

interface SidebarProps {
  isOpen?: boolean;
  onClose?: () => void;
}

export default function Sidebar({ isOpen = false, onClose }: SidebarProps) {
  const { admin } = useAuth();

  const navigation = [
    {
      group: 'OVERVIEW',
      items: [
        { name: 'Dashboard', href: '/' },
        { name: 'Audit Logs', href: '/audit-logs' },
      ],
    },
    {
      group: 'COMMERCE',
      items: [
        { name: 'Products & Files', href: '/products' },
        { name: 'Orders & Delivery', href: '/orders' },
        { name: 'Customers', href: '/customers' },
        { name: 'Resellers & Payouts', href: '/resellers' },
        { name: 'Coupons', href: '/coupons' },
      ],
    },
    {
      group: 'CONTENT & STORE',
      items: [
        { name: 'Ebook Landing', href: '/ebook-landing' },
        { name: 'Kids Sheet Landing', href: '/kids-sheet-landing' },
        { name: 'Content & Pages', href: '/content' },
        { name: 'Branding & Theme', href: '/branding' },
        { name: 'Site Mode', href: '/site-mode' },
        { name: 'Store Setup', href: '/store-setup' },
      ],
    },
    {
      group: 'PRO SELLER SUITE',
      items: [
        { name: 'Pinned VIP Banner', href: '/pinned-bundle' },
        { name: 'Order Bump Offers', href: '/order-bumps' },
        { name: 'Growth & Seller Hub (17)', href: '/growth-hub' },
      ],
    },
    {
      group: 'MARKETING',
      items: [
        { name: 'Meta Pixel & CAPI', href: '/meta-pixel' },
        { name: 'WhatsApp Button', href: '/whatsapp-button' },
      ],
    },
    {
      group: 'SYSTEM & INTEGRATIONS',
      items: [
        { name: 'Webhooks & Logs', href: '/webhooks' },
        { name: 'Plugins Manager', href: '/plugins' },
        { name: 'Themes Manager', href: '/themes' },
        { name: 'Portal Connector', href: '/connector' },
        { name: 'Settings & Bridges', href: '/settings' },
      ],
    },
  ];

  const sidebarContent = (
    <>
      {/* Brand Header */}
      <div className="h-16 px-4 sm:px-5 border-b border-zinc-200 flex items-center justify-between gap-3 shrink-0 bg-white">
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="w-8 h-8 rounded-md bg-zinc-950 border border-zinc-800 overflow-hidden flex items-center justify-center shrink-0">
            <img src="/logo.png" alt="Vaultzet Logo" className="w-full h-full object-cover" />
          </div>
          <div className="flex flex-col min-w-0">
            <span className="font-display font-bold text-[15px] text-zinc-950 tracking-tight leading-none truncate">
              VAULTZET<span className="text-red-600">.</span>
            </span>
            <span className="text-[11px] font-medium text-zinc-500 mt-1 truncate">
              Admin Panel
            </span>
          </div>
        </div>
        {onClose && (
          <button
            onClick={onClose}
            aria-label="Close navigation menu"
            className="lg:hidden p-1.5 rounded-md text-zinc-500 hover:text-zinc-950 hover:bg-zinc-100 transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        )}
      </div>

      {/* Navigation Groups */}
      <div className="flex-1 py-4 px-3 space-y-5 overflow-y-auto bg-white">
        {navigation.map((section) => (
          <div key={section.group} className="space-y-1">
            <h4 className="px-3 vz-label">
              {section.group}
            </h4>
            <div className="space-y-0.5 pt-1">
              {section.items.map((item) => (
                <NavLink
                  key={item.name}
                  to={item.href}
                  end={item.href === '/'}
                  onClick={() => onClose && onClose()}
                  className={({ isActive }) =>
                    `block px-3 py-2 text-[13px] transition-colors ${
                      isActive
                        ? 'bg-red-50 text-red-700 font-bold border-l-2 border-red-600 rounded-r-md'
                        : 'text-zinc-600 font-medium hover:text-zinc-950 hover:bg-zinc-100/80 rounded-md'
                    }`
                  }
                >
                  {item.name}
                </NavLink>
              ))}
            </div>
          </div>
        ))}
      </div>

      {/* Admin User Footer */}
      <div className="p-3.5 border-t border-zinc-200 bg-zinc-50/80 shrink-0 pb-safe">
        <div className="min-w-0">
          <div className="text-xs font-bold text-zinc-900 truncate">{admin?.name || 'Admin'}</div>
          <div className="text-[11px] text-zinc-500 font-medium truncate mt-0.5">
            {admin?.role || 'Store Administrator'}
          </div>
        </div>
      </div>
    </>
  );

  return (
    <>
      {/* Desktop Sticky Sidebar */}
      <aside className="hidden lg:flex w-60 bg-white border-r border-zinc-200 flex-col shrink-0 h-screen sticky top-0 select-none">
        {sidebarContent}
      </aside>

      {/* Mobile Slide-Over Drawer */}
      {isOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-zinc-950/40 backdrop-blur-xs transition-opacity"
            onClick={onClose}
          />
          <aside className="relative z-10 w-68 max-w-[85vw] bg-white border-r border-zinc-200 flex flex-col h-full shadow-xl select-none">
            {sidebarContent}
          </aside>
        </div>
      )}
    </>
  );
}
