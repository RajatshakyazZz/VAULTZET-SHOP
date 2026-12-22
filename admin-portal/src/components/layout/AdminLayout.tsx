import React, { useState, useEffect } from 'react';
import { Outlet, Navigate, NavLink, useLocation } from 'react-router-dom';
import Sidebar from './Sidebar';
import Topbar from './Topbar';
import { useAuth } from '../../context/AuthContext';

export default function AdminLayout() {
  const { isAuthenticated, isLoading } = useAuth();
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
  const location = useLocation();

  useEffect(() => {
    setIsMobileMenuOpen(false);
  }, [location.pathname]);

  if (isLoading) {
    return (
      <div className="min-h-screen bg-transparent flex items-center justify-center">
        <div className="flex flex-col items-center gap-3 bg-white border border-zinc-200 rounded-lg px-6 py-5 shadow-sm">
          <div className="w-7 h-7 border-2 border-zinc-200 border-t-red-600 rounded-full animate-spin" />
          <span className="text-xs font-semibold text-zinc-600">Verifying Portal Access...</span>
        </div>
      </div>
    );
  }

  if (!isAuthenticated) {
    return <Navigate to="/login" replace />;
  }

  const bottomTabs = [
    { name: 'Overview', href: '/' },
    { name: 'Orders', href: '/orders' },
    { name: 'Products', href: '/products' },
    { name: 'Customers', href: '/customers' },
  ];

  return (
    <div className="min-h-screen bg-transparent flex text-zinc-900 overflow-x-hidden">
      <Sidebar isOpen={isMobileMenuOpen} onClose={() => setIsMobileMenuOpen(false)} />
      <div className="flex-1 flex flex-col min-w-0">
        <Topbar onOpenMobileMenu={() => setIsMobileMenuOpen(true)} />
        <main className="flex-1 p-3.5 sm:p-6 lg:p-8 pb-24 lg:pb-8 max-w-7xl w-full mx-auto overflow-x-hidden">
          <Outlet />
        </main>
      </div>

      {/* Mobile Thumb-Friendly Bottom Navigation Bar */}
      <nav
        aria-label="Mobile quick navigation"
        className="lg:hidden fixed bottom-0 inset-x-0 z-40 bg-white/95 backdrop-blur-sm border-t border-zinc-200 pb-safe"
      >
        <div className="grid grid-cols-5 h-14 px-1">
          {bottomTabs.map((tab) => (
            <NavLink
              key={tab.name}
              to={tab.href}
              end={tab.href === '/'}
              className={({ isActive }) =>
                `flex items-center justify-center rounded-md text-[11px] tracking-tight transition-colors ${
                  isActive
                    ? 'text-red-600 font-bold border-t-2 border-red-600'
                    : 'text-zinc-500 font-semibold hover:text-zinc-950'
                }`
              }
            >
              {tab.name}
            </NavLink>
          ))}
          <button
            type="button"
            onClick={() => setIsMobileMenuOpen(true)}
            className="flex items-center justify-center rounded-md text-[11px] font-semibold tracking-tight text-zinc-500 hover:text-zinc-950 transition-colors"
          >
            Menu
          </button>
        </div>
      </nav>
    </div>
  );
}
