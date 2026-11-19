/**
 * Tells the cart count in the header and tab bar that something just went in, so it pops.
 * The add button's own motion (the cart rolling across it) lives in src/components/CartButton.tsx.
 */
export function bumpCart(): void {
  window.dispatchEvent(new Event('liana:cart-bump'));
}
