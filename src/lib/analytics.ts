import { DEMO } from './config';
import { getSupabase } from './supabase';

/*
 * Visitor counts for the owner's dashboard. Anonymous on purpose: a random id kept on the shopper's
 * phone (so one person counts once a day), the page, the product, and where they came from.
 * No names, numbers or addresses. Liana's own phone is never counted, and "Do Not Track" is respected.
 *
 * Live: each event goes to the database's track() function (supabase/updates/2026-11-10-visitors.sql),
 * and the dashboard reads totals through site_stats(). Demo: nothing is sent; the dashboard shows
 * sample numbers so the charts can be seen filled in.
 */

export type Source = 'tiktok' | 'instagram' | 'facebook' | 'whatsapp' | 'google' | 'direct' | 'other';

export const SOURCE_NAME: Record<Source, string> = {
  tiktok: 'TikTok',
  instagram: 'Instagram',
  facebook: 'Facebook',
  whatsapp: 'WhatsApp',
  google: 'Google',
  direct: 'Typed or saved link',
  other: 'Other sites',
};

const OWNER_KEY = 'liana:owner-device';
const VISITOR_KEY = 'liana:visitor';
const SOURCE_KEY = 'liana:source';

const read = (store: Storage, key: string) => {
  try {
    return store.getItem(key);
  } catch {
    return null;
  }
};
const write = (store: Storage, key: string, value: string) => {
  try {
    store.setItem(key, value);
  } catch {
    /* private mode: this visit just counts as new */
  }
};

/** Called when the owner signs in: from then on this phone is never counted as a visitor. */
export function markOwnerDevice(): void {
  if (typeof window !== 'undefined') write(localStorage, OWNER_KEY, '1');
}

function counting(): boolean {
  if (DEMO || typeof window === 'undefined') return false;
  if (read(localStorage, OWNER_KEY) === '1') return false;
  if (navigator.doNotTrack === '1') return false;
  return true;
}

function visitor(): string {
  let id = read(localStorage, VISITOR_KEY);
  if (!id) {
    id = typeof crypto !== 'undefined' && 'randomUUID' in crypto ? crypto.randomUUID() : `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 12)}`;
    write(localStorage, VISITOR_KEY, id);
  }
  return id;
}

const tagged = (tag: string): Source => {
  const t = tag.toLowerCase();
  if (t.startsWith('tiktok') || t === 'tt') return 'tiktok';
  if (t.startsWith('insta') || t === 'ig') return 'instagram';
  if (t.startsWith('face') || t === 'fb') return 'facebook';
  if (t.startsWith('whats') || t === 'wa') return 'whatsapp';
  if (t.startsWith('google')) return 'google';
  return 'other';
};

/** The short bio links: the shop address plus /tiktok, /instagram, /whatsapp or /facebook (or /tt, /ig, /wa, /fb). */
const SHORT_LINK = /^\/(tiktok|tt|instagram|insta|ig|whatsapp|wa|facebook|fb)\/?$/i;

/**
 * Turns a short bio link into the home page, remembering which app the visit came from. Runs before the shop starts
 * (main.tsx), so the address bar just shows the shop's address. The older ?from=tiktok links still work too.
 */
export function takeShortLink(): void {
  if (typeof window === 'undefined') return;
  const m = SHORT_LINK.exec(location.pathname);
  if (!m) return;
  write(sessionStorage, SOURCE_KEY, tagged(m[1]));
  history.replaceState(null, '', `/${location.hash}`);
}

/**
 * Where this visit came from, decided once per visit. A link like ?from=tiktok in her bio wins
 * (apps often hide where a tap came from); otherwise the referring site; otherwise a typed or saved link.
 */
function source(): Source {
  const kept = read(sessionStorage, SOURCE_KEY) as Source | null;
  if (kept) return kept;
  const params = new URLSearchParams(location.search);
  const tag = params.get('from') ?? params.get('utm_source');
  let s: Source = 'direct';
  if (tag) s = tagged(tag);
  else if (document.referrer) {
    try {
      const host = new URL(document.referrer).hostname;
      if (host === location.hostname) s = 'direct';
      else if (/tiktok/.test(host)) s = 'tiktok';
      else if (/instagram/.test(host)) s = 'instagram';
      else if (/facebook|fb\.|messenger/.test(host)) s = 'facebook';
      else if (/whatsapp|wa\.me|l\.wl\.co/.test(host)) s = 'whatsapp';
      else if (/google\./.test(host)) s = 'google';
      else s = 'other';
    } catch {
      s = 'direct';
    }
  }
  write(sessionStorage, SOURCE_KEY, s);
  return s;
}

let lastPath = '';
function send(kind: 'visit' | 'product' | 'cart', extra: { path?: string; productId?: string }) {
  if (!counting()) return;
  const payload = { p_visitor: visitor(), p_kind: kind, p_path: extra.path ?? null, p_product_id: extra.productId ?? null, p_source: source() };
  // Fire and forget: counting must never slow the shop down or show an error.
  void getSupabase()
    .then((db) => db.rpc('track', payload))
    .catch(() => undefined);
}

/** A page of the shop was opened. */
export function trackVisit(path: string): void {
  if (path === lastPath) return;
  lastPath = path;
  send('visit', { path });
}

/** A product page was opened. */
export function trackProduct(productId: string): void {
  send('product', { productId });
}

/** Something went into the cart. */
export function trackCart(productId: string): void {
  send('cart', { productId });
}

/* ---------- reading it back, for the dashboard ---------- */

export interface SiteStats {
  /** One row per day, oldest first, days with no visitors included. */
  days: { day: string; visitors: number; views: number }[];
  visitors: number;
  views: number;
  products: { productId: string; views: number; carts: number }[];
  sources: { source: Source; visitors: number }[];
  /** True while the numbers are made up (demo). */
  sample: boolean;
}

const isoDay = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

function lastDays(n: number): string[] {
  const out: string[] = [];
  const now = new Date();
  for (let i = n - 1; i >= 0; i--) out.push(isoDay(new Date(now.getFullYear(), now.getMonth(), now.getDate() - i)));
  return out;
}

/** Steady made-up numbers for the demo: busier at weekends, slowly growing, the same on every load. */
function sampleStats(n: number, productIds: string[]): SiteStats {
  const rand = (seed: number) => {
    const x = Math.sin(seed * 9301 + 49297) * 233280;
    return x - Math.floor(x);
  };
  const days = lastDays(n).map((day, i) => {
    const d = new Date(`${day}T12:00:00`);
    const weekend = d.getDay() === 0 || d.getDay() === 6 ? 1.35 : 1;
    const seed = Number(day.replace(/-/g, ''));
    const visitors = Math.round((38 + (i / n) * 14) * weekend * (0.8 + rand(seed) * 0.4));
    return { day, visitors, views: Math.round(visitors * (2.6 + rand(seed + 1) * 0.8)) };
  });
  const visitors = Math.round(days.reduce((a, d) => a + d.visitors, 0) * 0.82); // some come back on other days
  const views = days.reduce((a, d) => a + d.views, 0);
  const products = productIds.slice(0, 6).map((productId, i) => {
    const v = Math.round((views * 0.12) / (i + 1.4));
    return { productId, views: v, carts: Math.round(v * (0.09 + rand(i + 7) * 0.06)) };
  });
  const share: [Source, number][] = [['tiktok', 0.56], ['whatsapp', 0.17], ['direct', 0.12], ['instagram', 0.09], ['google', 0.04], ['other', 0.02]];
  return { days, visitors, views, products, sources: share.map(([source, f]) => ({ source, visitors: Math.round(visitors * f) })), sample: true };
}

type Row = Record<string, unknown>;

/** Totals for the last n days. productIds: the shop's products, best first (used for the demo's sample). */
export async function loadSiteStats(n: number, productIds: string[]): Promise<SiteStats> {
  if (DEMO) return sampleStats(n, productIds);
  const db = await getSupabase();
  const { data, error } = await db.rpc('site_stats', { p_days: n });
  if (error) throw error;
  const d = (data ?? {}) as Row;
  const byDay = new Map(((d.days as Row[]) ?? []).map((r) => [String(r.day), r]));
  return {
    days: lastDays(n).map((day) => ({ day, visitors: Number(byDay.get(day)?.visitors ?? 0), views: Number(byDay.get(day)?.views ?? 0) })),
    visitors: Number(d.visitors ?? 0),
    views: Number(d.views ?? 0),
    products: ((d.products as Row[]) ?? []).map((r) => ({ productId: String(r.product_id), views: Number(r.views ?? 0), carts: Number(r.carts ?? 0) })),
    sources: ((d.sources as Row[]) ?? []).map((r) => ({ source: (String(r.source) as Source) in SOURCE_NAME ? (String(r.source) as Source) : 'other', visitors: Number(r.visitors ?? 0) })),
    sample: false,
  };
}
