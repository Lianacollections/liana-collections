import type { Kit, OrderItem, Product, PublicProduct } from './types';

export interface KitDeal {
  kit: Kit;
  sets: number;
  /** KSh saved across all sets. */
  saving: number;
}

/**
 * Kit pricing works on the cart itself: whenever every item of a kit is in the cart, that set is charged at the kit price.
 * Take one item out and the saving goes with it, so there is no separate "kit" line to keep in sync.
 * Each item in a set carries its share of the kit price, so sales and profit stay per product.
 * Used by the cart (what the customer sees) and by order creation (what is charged), so they always agree.
 */
export function priceCart(
  lines: { productId: string; qty: number }[],
  kits: Kit[],
  products: (Product | PublicProduct)[],
): { items: OrderItem[]; deals: KitDeal[]; savings: number } {
  const left = new Map<string, number>();
  for (const l of lines) left.set(l.productId, (left.get(l.productId) ?? 0) + l.qty);
  const byId = new Map(products.map((p) => [p.id, p]));

  const items: OrderItem[] = [];
  const deals: KitDeal[] = [];
  for (const kit of kits) {
    if (!kit.active || kit.productIds.length < 2) continue;
    const parts = kit.productIds.map((id) => byId.get(id));
    if (parts.some((p) => !p)) continue;
    const sets = Math.min(...kit.productIds.map((id) => left.get(id) ?? 0));
    if (sets < 1) continue;
    const full = parts.reduce((a, p) => a + p!.price, 0);
    if (kit.price >= full) continue; // not actually a saving: charge normally
    let given = 0;
    parts.forEach((p, i) => {
      const share = i === parts.length - 1 ? kit.price - given : Math.round((p!.price * kit.price) / full);
      given += share;
      items.push({ productId: p!.id, name: p!.name, qty: sets, price: share, kit: kit.name });
      left.set(p!.id, (left.get(p!.id) ?? 0) - sets);
    });
    deals.push({ kit, sets, saving: (full - kit.price) * sets });
  }
  for (const [id, qty] of left) {
    const p = byId.get(id);
    if (p && qty > 0) items.push({ productId: id, name: p.name, qty, price: p.price });
  }
  return { items, deals, savings: deals.reduce((a, d) => a + d.saving, 0) };
}

/** What the kit would cost bought item by item. */
export const kitFullPrice = (kit: Kit, products: (Product | PublicProduct)[]): number =>
  kit.productIds.reduce((a, id) => a + (products.find((p) => p.id === id)?.price ?? 0), 0);

/** A kit can be bought only while every item in it is in the shop and in stock. */
export const kitAvailable = (kit: Kit, products: (Product | PublicProduct)[]): boolean =>
  kit.active && kit.productIds.every((id) => {
    const p = products.find((x) => x.id === id);
    return !!p && p.active && p.stock > 0;
  });
