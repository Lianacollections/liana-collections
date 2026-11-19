import { useCallback } from 'react';
import { useCart } from './cart';
import { trackCart } from './analytics';
import { bumpCart } from './fly';
import { toast } from './toast';
import type { PublicProduct } from './types';

/** Adds to the cart, pops the cart count and offers the way to checkout. The button rolls its cart (CartButton). */
export function useAddToCart() {
  const { add } = useCart();
  return useCallback(
    (p: PublicProduct, qty: number) => {
      add(p.id, qty);
      bumpCart();
      trackCart(p.id);
      toast('Added to cart', {
        detail: qty > 1 ? `${p.name} × ${qty}` : p.name,
        image: p.images[0],
        action: { label: 'View cart', to: '/checkout' },
      });
    },
    [add],
  );
}
