'use client';

import React from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { X, Trash2, ArrowRight, ShieldCheck, Zap, Gift, Lock } from 'lucide-react';
import { useCart } from '@/context/CartContext';
import { optimizeImageUrl } from '@/lib/imageOptimized';
import { hasIncludedResellRights } from '@/lib/bundleResolver';

export default function CartDrawer() {
  const pathname = usePathname();
  const {
    items,
    removeFromCart,
    isCartOpen,
    setIsCartOpen,
    subtotal,
    total,
    orderBumpAdded,
    toggleOrderBump,
    activeOrderBump,
    freeBundles,
    removeFreeBundle,
    setIsFreeBundleModalOpen,
    isQualifiedForFreeOffer,
  } = useCart();

  if (pathname?.startsWith('/r/') || pathname === '/r' || pathname?.startsWith('/ebook') || pathname?.startsWith('/100-non-negotiable-rules-for-men') || pathname?.startsWith('/kids-sheet') || pathname?.startsWith('/store-build')) return null;
  if (!isCartOpen) return null;

  return (
    <div className="fixed inset-0 z-[150] flex justify-end">
      {/* Backdrop */}
      <div
        onClick={() => setIsCartOpen(false)}
        className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm transition-opacity animate-in fade-in"
      />

      {/* Drawer Card */}
      <div className="relative w-full max-w-md bg-white h-full shadow-2xl flex flex-col z-10 animate-in slide-in-from-right duration-300">
        
        {/* Header */}
        <div className="p-5 border-b border-slate-100 flex items-center justify-between bg-slate-50">
          <div className="flex items-center gap-2">
            <h3 className="font-extrabold text-lg text-slate-950">Your Cart</h3>
            <span className="px-2.5 py-0.5 rounded-full text-xs font-bold bg-red-50 text-red-700 border border-red-200/60">
              {items.length + (orderBumpAdded ? 1 : 0)} items
            </span>
          </div>
          <button
            onClick={() => setIsCartOpen(false)}
            className="p-2 rounded-xl text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition-colors"
            aria-label="Close cart"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Content */}
        <div className="flex-1 overflow-y-auto p-5 pb-16 space-y-4">
          {items.length === 0 && !orderBumpAdded ? (
            <div className="text-center py-16 space-y-4">
              <div className="w-16 h-16 mx-auto rounded-full bg-red-50 border border-red-200/60 flex items-center justify-center text-red-600 text-2xl">
                🛒
              </div>
              <h4 className="font-bold text-lg text-slate-950">Your cart is empty</h4>
              <p className="text-sm text-slate-500 max-w-xs mx-auto">
                Explore our viral reels bundles and level up your social media growth today!
              </p>
              <Link
                href="/shop"
                onClick={() => setIsCartOpen(false)}
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-full bg-gradient-to-r from-red-600 to-rose-600 text-white text-xs font-black shadow-md shadow-red-500/20 hover:from-red-700 hover:to-rose-700 transition-colors"
              >
                Browse All Bundles →
              </Link>
            </div>
          ) : (
            <>
              {/* Product Items */}
              <div className="space-y-3">
                {items.map((item) => (
                  <div
                    key={`${item.product.id}-${item.license}`}
                    className="p-3.5 rounded-2xl bg-slate-50/70 border border-slate-200/80 flex gap-3.5 relative group"
                  >
                    <img
                      src={optimizeImageUrl(item.product.thumbnail, 128, 70)}
                      alt={item.product.title}
                      width={64}
                      height={80}
                      loading="lazy"
                      decoding="async"
                      className="w-16 h-20 object-cover rounded-xl shrink-0"
                    />
                    <div className="flex-1 min-w-0 flex flex-col justify-between">
                      <div>
                        <h5 className="font-bold text-xs text-slate-950 leading-tight line-clamp-2">
                          {item.product.title}
                        </h5>
                        <div className="flex items-center gap-2 mt-1.5">
                          <span
                            className={`text-[10px] font-bold px-2 py-0.5 rounded-md ${
                              hasIncludedResellRights({ ...item.product, license: item.license })
                                ? 'bg-red-100 text-red-900 border border-red-200'
                                : 'bg-slate-100 text-slate-800 border border-slate-200'
                            }`}
                          >
                            {hasIncludedResellRights({ ...item.product, license: item.license })
                              ? 'Reseller Rights'
                              : 'Personal Use'}
                          </span>
                          <span className="text-[11px] text-slate-400">
                            {item.product.unitLabel || `${item.product.reelCount}+ Reels`}
                          </span>
                        </div>
                      </div>
                      <div className="flex items-center justify-between mt-2">
                        <span className="font-black text-sm text-slate-950">
                          ₹{item.price}.00
                        </span>
                        <button
                          onClick={() => removeFromCart(item.product.id, item.license)}
                          className="text-slate-400 hover:text-red-500 p-1 transition-colors"
                          aria-label="Remove item"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  </div>
                ))}
              </div>

              {/* Order Bump In-Cart Offer */}
              <div className="p-3.5 rounded-2xl border-2 border-dashed border-red-300 bg-red-50/60 mt-4 relative">
                <div className="flex items-center gap-1.5 text-red-800 text-[11px] font-extrabold uppercase tracking-wider mb-1.5">
                  <Zap className="w-3.5 h-3.5 fill-red-500 text-red-500" />
                  Exclusive 1-Click Order Bump
                </div>
                <div className="flex gap-3 items-center">
                  <img
                    src={optimizeImageUrl(activeOrderBump.thumbnail, 128, 70)}
                    alt={activeOrderBump.title}
                    width={48}
                    height={56}
                    loading="lazy"
                    decoding="async"
                    className="w-12 h-14 rounded-lg object-cover shrink-0"
                  />
                  <div className="flex-1 min-w-0">
                    <p className="font-bold text-xs text-slate-900 leading-snug line-clamp-2">
                      {activeOrderBump.title}
                    </p>
                    <div className="flex items-center gap-2 mt-1">
                      <span className="font-extrabold text-xs text-green-700">
                        ₹{activeOrderBump.discountPrice}
                      </span>
                      <span className="text-[10px] text-slate-400 line-through">
                        ₹{activeOrderBump.originalPrice}
                      </span>
                      <span className="text-[10px] font-bold px-1.5 py-0.5 bg-green-200/80 text-green-800 rounded">
                        {activeOrderBump.discountPercentage}% OFF
                      </span>
                    </div>
                  </div>
                  <button
                    onClick={toggleOrderBump}
                    className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all shrink-0 cursor-pointer ${
                      orderBumpAdded
                        ? 'bg-green-600 text-white shadow-sm'
                        : 'bg-white border border-red-300 text-red-900 hover:bg-red-100'
                    }`}
                  >
                    {orderBumpAdded ? '✓ Added' : `+ Add ₹${activeOrderBump.discountPrice}`}
                  </button>
                </div>
              </div>

              {/* Pay Now / Instant Checkout Button right below the bump offer */}
              <div className="mt-4 p-4 rounded-2xl bg-slate-50 border border-slate-200/90 space-y-3.5 shadow-sm">
                <div className="space-y-1.5 text-xs sm:text-sm">
                  <div className="flex justify-between text-slate-500 font-medium">
                    <span>Subtotal</span>
                    <span className="font-bold text-slate-700">₹{subtotal}.00</span>
                  </div>
                  {orderBumpAdded && (
                    <div className="flex justify-between text-emerald-600 text-xs font-bold">
                      <span>Bonus Upsell Pack ({activeOrderBump.discountPercentage}% Off)</span>
                      <span>+₹{activeOrderBump.discountPrice}.00</span>
                    </div>
                  )}
                  <div className="flex justify-between text-sm sm:text-base font-extrabold text-slate-950 pt-2 border-t border-slate-200">
                    <span>Total Amount</span>
                    <span className="text-xl font-black text-red-600">₹{total}.00</span>
                  </div>
                </div>

                <Link
                  href="/checkout"
                  onClick={() => setIsCartOpen(false)}
                  className="w-full py-4 px-4 rounded-2xl bg-gradient-to-r from-red-600 via-rose-600 to-red-600 hover:from-red-700 hover:to-rose-700 text-white font-black text-sm flex items-center justify-center gap-2 shadow-xl shadow-red-500/25 active:scale-[0.99] transition-all cursor-pointer"
                >
                  <Lock className="w-4 h-4 fill-white/20" />
                  <span>Pay Now • Instant Checkout (₹{total})</span>
                  <ArrowRight className="w-4 h-4 stroke-[2.5]" />
                </Link>

                <div className="flex items-center justify-center gap-3 text-[11px] font-semibold text-slate-500 pt-0.5">
                  <span className="flex items-center gap-1 text-emerald-700 font-bold">
                    <ShieldCheck className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                    Instant Drive Link
                  </span>
                  <span>•</span>
                  <span className="flex items-center gap-1">
                    <Zap className="w-3.5 h-3.5 text-red-500 fill-red-500 shrink-0" />
                    Zero Delay Access
                  </span>
                </div>
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
