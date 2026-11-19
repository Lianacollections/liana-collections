import type { Category } from './types';

export const SHOP = {
  name: 'Liana Collections',
  phoneDisplay: '0705 686 784',
  whatsappNumber: '254705686784',
  address: 'Dynamic Mall, 5th Flr (ML213), Tom Mboya St, opp. Ambassador Hotel, Nairobi CBD',
  addressShort: 'Dynamic Mall, 5th Flr, Tom Mboya St',
  tiktok: { handle: '@lianacollectionske', url: 'https://www.tiktok.com/@lianacollectionske', followers: '22.4K', likes: '170.5K' },
  instagram: { handle: '@lianacollections_ke', url: 'https://www.instagram.com/lianacollections_ke/', followers: '704' },
} as const;

/** While true, payments are simulated and data lives in this browser only. */
export const DEMO = import.meta.env.VITE_DEMO !== 'false';

/**
 * Paying on the website. Off for now: checkout sends the order on WhatsApp and the customer pays Liana there.
 * Turn on once automatic M-Pesa payments are set up; the Paybill step in OrderPage and payments.ts comes back with it.
 */
export const PAY_ONLINE = false;

/**
 * Public half of the key pair for phone alerts (web push). Public by design: the private half lives only in
 * Supabase secrets (see supabase/.secrets.local, which is never committed). Change both together.
 */
export const VAPID_PUBLIC_KEY = 'BKFesrnu1T9eabswqjSCZHd-SO7gx6vgUTX0dvgmU8dz7RzD21JGaqmdR4Cl9iGI9s480Fo_8BpDjwOWtdBy930';

export const CATEGORIES: Category[] = [
  { id: 'accessories', name: 'Accessories', short: 'Accessories' },
  { id: 'electronics', name: 'Electronics & Gadgets', short: 'Electronics' },
  { id: 'health-home', name: 'Health & Home', short: 'Health & Home' },
];

export const TRANSPORTS = ['Boda Boda', 'Courier / Matatu', 'Pickup'] as const;

export function waLink(message?: string): string {
  const base = `https://wa.me/${SHOP.whatsappNumber}`;
  return message ? `${base}?text=${encodeURIComponent(message)}` : base;
}
