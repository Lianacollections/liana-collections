import { useMemo } from 'react';
import { CATEGORIES } from './config';
import { useData } from './store';
import type { CategoryId, Product, PublicProduct } from './types';

/** The only way product data reaches the storefront: the buying price is stripped here. */
export function toPublic(p: Product): PublicProduct {
  const { cost, ...rest } = p;
  void cost;
  return rest;
}

export function usePublicProducts(): PublicProduct[] {
  const { products } = useData();
  return useMemo(() => products.filter((p) => p.active).map(toPublic).sort((a, b) => a.rank - b.rank), [products]);
}

export const categoryName = (id: CategoryId): string => CATEGORIES.find((c) => c.id === id)?.name ?? id;

export type ShopFilter = CategoryId | 'new' | 'deals' | 'clearance' | 'all';

export const SHOP_FILTERS: { id: ShopFilter; label: string; short: string }[] = [
  { id: 'all', label: 'All Products', short: 'All' },
  { id: 'accessories', label: 'Accessories', short: 'Accessories' },
  { id: 'electronics', label: 'Electronics & Gadgets', short: 'Gadgets' },
  { id: 'health-home', label: 'Health & Home', short: 'Health & Home' },
  { id: 'new', label: 'New Arrivals', short: 'New' },
  { id: 'deals', label: 'Deals', short: 'Deals' },
  { id: 'clearance', label: 'Clearance Sale', short: 'Clearance' },
];

export const onOffer = (p: PublicProduct): boolean => p.wasPrice !== undefined && p.wasPrice > p.price;

/** Whole percent off the old price. */
export const percentOff = (p: PublicProduct): number => (onOffer(p) ? Math.round(((p.wasPrice! - p.price) / p.wasPrice!) * 100) : 0);

export function matchesFilter(p: PublicProduct, f: ShopFilter): boolean {
  if (f === 'all') return true;
  if (f === 'new') return p.badge === 'New';
  if (f === 'deals') return onOffer(p);
  if (f === 'clearance') return p.badge === 'Clearance';
  return p.category === f;
}
