import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { useData } from './store';
import { priceCart, type KitDeal } from './kits';
import type { Kit, PublicProduct } from './types';
import { toPublic } from './catalog';

interface Line { productId: string; qty: number }
export interface CartLine { product: PublicProduct; qty: number; total: number }

interface CartApi {
  lines: CartLine[];
  count: number;
  /** Items at their normal prices. */
  itemsTotal: number;
  /** Kits completed by what is in the cart, and what they save. */
  deals: KitDeal[];
  savings: number;
  /** What the items cost after kit savings. */
  subtotal: number;
  add: (productId: string, qty?: number) => void;
  /** Puts one of each kit item in the cart; the kit price then applies by itself. */
  addKit: (kit: Kit) => void;
  setQty: (productId: string, qty: number) => void;
  remove: (productId: string) => void;
  clear: () => void;
}

const KEY = 'liana:cart:v1';
const Ctx = createContext<CartApi | null>(null);

function read(): Line[] {
  try {
    const v = JSON.parse(localStorage.getItem(KEY) ?? '[]');
    return Array.isArray(v) ? v : [];
  } catch {
    return [];
  }
}

export function CartProvider({ children }: { children: ReactNode }) {
  const { products, kits } = useData();
  const [raw, setRaw] = useState<Line[]>(read);

  useEffect(() => {
    try { localStorage.setItem(KEY, JSON.stringify(raw)); } catch { /* ignore */ }
  }, [raw]);

  const add = useCallback((productId: string, qty = 1) => {
    setRaw((cur) => {
      const found = cur.find((l) => l.productId === productId);
      return found
        ? cur.map((l) => (l.productId === productId ? { ...l, qty: l.qty + qty } : l))
        : [...cur, { productId, qty }];
    });
  }, []);
  const setQty = useCallback((productId: string, qty: number) => {
    setRaw((cur) => (qty < 1 ? cur.filter((l) => l.productId !== productId) : cur.map((l) => (l.productId === productId ? { ...l, qty } : l))));
  }, []);
  const addKit = useCallback((kit: Kit) => {
    // One more complete set than the cart already holds.
    setRaw((cur) => {
      const qty = (id: string) => cur.find((l) => l.productId === id)?.qty ?? 0;
      const target = Math.min(...kit.productIds.map(qty)) + 1;
      let next = cur.map((l) => (kit.productIds.includes(l.productId) ? { ...l, qty: Math.max(l.qty, target) } : l));
      for (const id of kit.productIds) if (!next.some((l) => l.productId === id)) next = [...next, { productId: id, qty: target }];
      return next;
    });
  }, []);
  const remove = useCallback((productId: string) => setRaw((cur) => cur.filter((l) => l.productId !== productId)), []);
  const clear = useCallback(() => setRaw([]), []);

  const value = useMemo<CartApi>(() => {
    const lines: CartLine[] = [];
    for (const l of raw) {
      const p = products.find((x) => x.id === l.productId && x.active);
      if (!p) continue;
      const qty = Math.max(1, Math.min(l.qty, Math.max(p.stock, 1)));
      lines.push({ product: toPublic(p), qty, total: qty * p.price });
    }
    const itemsTotal = lines.reduce((a, l) => a + l.total, 0);
    const { deals, savings } = priceCart(lines.map((l) => ({ productId: l.product.id, qty: l.qty })), kits, products);
    return {
      lines, count: lines.reduce((a, l) => a + l.qty, 0), itemsTotal, deals, savings, subtotal: itemsTotal - savings,
      add, addKit, setQty, remove, clear,
    };
  }, [raw, products, kits, add, addKit, setQty, remove, clear]);

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useCart(): CartApi {
  const v = useContext(Ctx);
  if (!v) throw new Error('useCart must be used inside CartProvider');
  return v;
}
