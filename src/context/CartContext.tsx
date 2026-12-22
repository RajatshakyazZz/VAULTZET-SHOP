'use client';

import React, { createContext, useContext, useState, useEffect } from 'react';
import { BundleProduct, CartItem, LicenseType, OrderBumpItem } from '@/types';
import { ORDER_BUMP, getOrderBumpForContext } from '@/data/bundles';
import { useRouter } from 'next/navigation';
import { track } from '@/lib/analytics';
import { isEligibleForFreeBundleGift } from '@/lib/bundleResolver';

interface CartContextType {
  items: CartItem[];
  buyNowItem: CartItem | null;
  setBuyNowItem: (item: CartItem | null) => void;
  addToCart: (product: BundleProduct, license?: LicenseType) => void;
  buyNow: (
    product: BundleProduct,
    license?: LicenseType,
    withOrderBump?: boolean,
    selectedBumps?: OrderBumpItem[]
  ) => void;
  removeFromCart: (productId: string, license: LicenseType) => void;
  clearBuyNowItem: () => void;
  clearCart: () => void;
  orderBumpAdded: boolean;
  setOrderBumpAdded: (added: boolean) => void;
  toggleOrderBump: () => void;
  activeOrderBump: OrderBumpItem;
  cartCount: number;
  subtotal: number;
  total: number;
  isCartOpen: boolean;
  setIsCartOpen: (open: boolean) => void;
  // Free Bundles Offer
  freeBundles: BundleProduct[];
  claimFreeBundles: (bundles: BundleProduct[]) => void;
  removeFreeBundle: (productId: string) => void;
  isFreeBundleModalOpen: boolean;
  setIsFreeBundleModalOpen: (open: boolean) => void;
  isQualifiedForFreeOffer: boolean;
  freeOfferProgress: number;
}

const CartContext = createContext<CartContextType | undefined>(undefined);

export function CartProvider({ children }: { children: React.ReactNode }) {
  const [items, setItems] = useState<CartItem[]>([]);
  const [freeBundles, setFreeBundles] = useState<BundleProduct[]>([]);
  const [isFreeBundleModalOpen, setIsFreeBundleModalOpen] = useState(false);
  const [buyNowItem, setBuyNowItemState] = useState<CartItem | null>(null);
  const [orderBumpAdded, setOrderBumpAdded] = useState(false);
  const [isCartOpen, setIsCartOpen] = useState(false);
  const router = useRouter();

  const setBuyNowItem = (item: CartItem | null) => {
    setBuyNowItemState(item);
    try {
      if (item) {
        sessionStorage.setItem('vaultzet_buynow_item', JSON.stringify(item));
        localStorage.setItem('vaultzet_buynow_item', JSON.stringify(item));
      } else {
        sessionStorage.removeItem('vaultzet_buynow_item');
        localStorage.removeItem('vaultzet_buynow_item');
      }
    } catch {}
  };

  const isHydrated = React.useRef(false);
  const prevSubtotalRef = React.useRef<number>(0);

  // Load from storage
  useEffect(() => {
    try {
      localStorage.removeItem('vaultzet_cart');

      const saved = localStorage.getItem('vaultzet_cart_v2');
      if (saved && saved !== '[]') {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed) && parsed.length > 0) {
          setItems(parsed);
        }
      }

      const savedFree = localStorage.getItem('vaultzet_free_bundles_v2');
      if (savedFree && savedFree !== '[]') {
        const parsedFree = JSON.parse(savedFree);
        if (Array.isArray(parsedFree) && parsedFree.length > 0) {
          const eligible = parsedFree.filter(isEligibleForFreeBundleGift);
          setFreeBundles(eligible.slice(0, 2));
        }
      }

      const savedBuyNow = sessionStorage.getItem('vaultzet_buynow_item') || localStorage.getItem('vaultzet_buynow_item');
      if (savedBuyNow && savedBuyNow !== 'null') {
        setBuyNowItemState(JSON.parse(savedBuyNow));
      }
      const savedBump = localStorage.getItem('vaultzet_bump');
      if (savedBump === 'true') {
        setOrderBumpAdded(true);
      }
    } catch {
      // ignore
    }
    isHydrated.current = true;
  }, []);

  // Save cart to local storage after initial hydration
  useEffect(() => {
    if (!isHydrated.current) return;
    try {
      localStorage.setItem('vaultzet_cart_v2', JSON.stringify(items));
      localStorage.setItem('vaultzet_free_bundles_v2', JSON.stringify(freeBundles));
      localStorage.setItem('vaultzet_bump', JSON.stringify(orderBumpAdded));
    } catch {
      // ignore
    }
  }, [items, freeBundles, orderBumpAdded]);

  const activeOrderBump = getOrderBumpForContext(items, buyNowItem);
  const subtotal = items.reduce((acc, item) => acc + item.price, 0);
  const total = subtotal + (orderBumpAdded ? activeOrderBump.discountPrice : 0);
  // 149 2-free-bundle offer permanently removed per user request
  const isQualifiedForFreeOffer = false;
  const freeOfferProgress = 0;
  const cartCount = items.length + freeBundles.length + (orderBumpAdded ? 1 : 0);

  // Automatically trigger "2 Free Bundles Unlocked" popup when cart total crosses or reaches >= 149 (DISABLED)
  useEffect(() => {
    // Disabled 149 offer
  }, [subtotal, freeBundles.length]);

  const claimFreeBundles = (bundles: BundleProduct[]) => {
    const eligible = bundles.filter(isEligibleForFreeBundleGift);
    const capped = eligible.slice(0, 2);
    setFreeBundles(capped);
    try {
      localStorage.setItem('vaultzet_free_bundles_v2', JSON.stringify(capped));
    } catch {}
    setIsFreeBundleModalOpen(false);
    setIsCartOpen(true);
  };

  const removeFreeBundle = (productId: string) => {
    setFreeBundles((prev) => {
      const updated = prev.filter((b) => b.id !== productId && b.slug !== productId);
      try {
        localStorage.setItem('vaultzet_free_bundles_v2', JSON.stringify(updated));
      } catch {}
      return updated;
    });
  };

  const addToCart = (product: BundleProduct, license: LicenseType = 'personal') => {
    const price = Number(license === 'reseller' ? product.resellerPrice : product.personalPrice);
    setItems((prev) => {
      const existing = prev.find((i) => i.product.id === product.id && i.license === license);
      if (existing) {
        return prev;
      }
      return [...prev, { product, license, price }];
    });
    track('add_to_cart', {
      currency: 'INR',
      value: price,
      items: [
        {
          item_id: product.id,
          item_name: product.title,
          item_category: product.category,
          price,
          quantity: 1,
          item_variant: license,
        },
      ],
    });
    setIsCartOpen(true);
  };

  const buyNow = (
    product: BundleProduct,
    license: LicenseType = 'personal',
    withOrderBump?: boolean,
    selectedBumps?: OrderBumpItem[]
  ) => {
    const price = Number(license === 'reseller' ? product.resellerPrice : product.personalPrice);
    const singleItem: CartItem = { product, license, price };
    setBuyNowItem(singleItem);
    // Also ensure product is added to the cart items so customer sees it if they return to cart
    setItems((prev) => {
      const exists = prev.some((i) => i.product.id === product.id && i.license === license);
      if (exists) return prev;
      return [...prev, singleItem];
    });

    const hasBumps = Array.isArray(selectedBumps) && selectedBumps.length > 0;
    const shouldAddBump = typeof withOrderBump === 'boolean' ? withOrderBump : hasBumps;

    setOrderBumpAdded(shouldAddBump);
    try {
      localStorage.setItem('vaultzet_bump', JSON.stringify(shouldAddBump));
      if (hasBumps) {
        localStorage.setItem('vaultzet_selected_bumps', JSON.stringify(selectedBumps));
        sessionStorage.setItem('vaultzet_selected_bumps', JSON.stringify(selectedBumps));
      } else if (shouldAddBump === false) {
        localStorage.removeItem('vaultzet_selected_bumps');
        sessionStorage.removeItem('vaultzet_selected_bumps');
      }
    } catch {}

    try {
      sessionStorage.setItem('vaultzet_buynow_item', JSON.stringify(singleItem));
      localStorage.setItem('vaultzet_buynow_item', JSON.stringify(singleItem));
    } catch {
      // ignore
    }
    setIsCartOpen(false);
    const slugOrId = product.slug || product.id;
    const isKidsFunnel = slugOrId === 'kids-sheet' || product.id === 'rb-kids-sheet-15000';
    const bumpItems = hasBumps ? selectedBumps : [];
    const totalValue =
      price + bumpItems.reduce((sum, b) => sum + Number(b.discountPrice || 0), 0);

    track('add_to_cart', {
      currency: 'INR',
      value: totalValue,
      isKidsSheetOrder: isKidsFunnel,
      items: [
        {
          item_id: product.id,
          item_name: product.title,
          item_category: product.category || 'Reels Bundle',
          price,
          quantity: 1,
          item_variant: license,
        },
        ...bumpItems.map((b) => ({
          item_id: b.id,
          item_name: b.title,
          item_category: 'Order Bump',
          price: Number(b.discountPrice || 0),
          quantity: 1,
          item_variant: 'addon',
        })),
      ],
    });

    router.push(
      `/checkout?product=${encodeURIComponent(slugOrId)}&mode=buynow${isKidsFunnel ? '&funnel=kids-sheet' : ''}`
    );
  };

  const clearBuyNowItem = () => {
    setBuyNowItem(null);
    try {
      sessionStorage.removeItem('vaultzet_buynow_item');
      localStorage.removeItem('vaultzet_buynow_item');
    } catch {
      // ignore
    }
  };

  const removeFromCart = (productId: string, license: LicenseType) => {
    setItems((prev) => {
      const item = prev.find((i) => i.product.id === productId && i.license === license);
      if (item) {
        track('remove_from_cart', {
          currency: 'INR',
          value: item.price,
          items: [
            {
              item_id: item.product.id,
              item_name: item.product.title,
              item_category: item.product.category,
              price: item.price,
              quantity: 1,
              item_variant: item.license,
            },
          ],
        });
      }
      return prev.filter((i) => !(i.product.id === productId && i.license === license));
    });
  };

  const clearCart = () => {
    setItems([]);
    setFreeBundles([]);
    setOrderBumpAdded(false);
  };

  const toggleOrderBump = () => {
    setOrderBumpAdded((prev) => !prev);
  };

  return (
    <CartContext.Provider
      value={{
        items,
        buyNowItem,
        setBuyNowItem,
        addToCart,
        buyNow,
        removeFromCart,
        clearBuyNowItem,
        clearCart,
        orderBumpAdded,
        setOrderBumpAdded,
        toggleOrderBump,
        activeOrderBump,
        cartCount,
        subtotal,
        total,
        isCartOpen,
        setIsCartOpen,
        freeBundles,
        claimFreeBundles,
        removeFreeBundle,
        isFreeBundleModalOpen,
        setIsFreeBundleModalOpen,
        isQualifiedForFreeOffer,
        freeOfferProgress,
      }}
    >
      {children}
    </CartContext.Provider>
  );
}

export function useCart() {
  const context = useContext(CartContext);
  if (!context) {
    throw new Error('useCart must be used within a CartProvider');
  }
  return context;
}
