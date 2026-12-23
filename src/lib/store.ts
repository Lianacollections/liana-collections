import { useSyncExternalStore } from 'react';
import { chimeForNew, unlockChime } from './chime';
import { DEMO_PHOTOS } from './demoPhotos';
import { DEMO } from './config';
import * as remote from './remote';
import { seedBanner, seedExpenses, seedFare, seedState } from './seed';
import { dayKey } from './reports';
import { problem } from './supabase';
import { toast } from './toast';
import { slugify, uid } from './format';
import { priceCart } from './kits';
import type {
  AgreedDelivery, BannerSlide, Chat, DataState, Expense, Kit, Order, OrderStatus, Product, Sale, SaleChannel,
} from './types';

/**
 * The data layer. Every screen reads through useData() and writes through the functions below.
 *
 * Demo (VITE_DEMO not "false"): everything lives in this browser's localStorage, with sample data.
 * Live: the Supabase database is the record (supabase/setup.sql). Changes show at once and save in the
 * background through remote.ts; orders and chats go through the database's own functions, which set prices.
 */

/** Live (VITE_DEMO=false): the database is the record and this file keeps a copy on screen. Demo: everything in this browser. */
const LIVE = !DEMO;
const KEY = 'liana:data:v6';
const OLD_KEYS = ['liana:data:v5', 'liana:data:v4', 'liana:data:v3'];

/* Saved demo data from earlier versions is upgraded step by step, keeping its orders and sales. */
type Saved = { v: number; products: Product[]; kits?: DataState['kits']; zones?: unknown; waitlist?: unknown } & Record<string, unknown>;

/** v3 -> v4: add the sample kits, and swap the old drawings for the demo photos. */
function fromV3(s: Saved): Saved {
  const old = (p: Product) => p.images.some((i) => i.startsWith('/dummy/'));
  return {
    ...s, v: 4, kits: seedState().kits,
    products: s.products.map((p) => (old(p) ? { ...p, images: DEMO_PHOTOS[p.slug] ?? [] } : p)),
  };
}

/**
 * v4 -> v5: the Clearance label is new. The demo's clearance items get it (and their old price),
 * but only where nobody has set a label or old price on them yet. Also drops two retired lists.
 */
function fromV4(s: Saved): Saved {
  const seed = new Map(seedState().products.map((p) => [p.id, p]));
  const { zones, waitlist, ...rest } = s;
  void zones;
  void waitlist;
  return {
    ...rest, v: 5,
    products: s.products.map((p) => {
      const d = seed.get(p.id);
      return d?.badge === 'Clearance' && d.slug === p.slug && !p.badge && !p.wasPrice ? { ...p, badge: d.badge, wasPrice: d.wasPrice } : p;
    }),
  };
}

/**
 * v5 -> v6: the home banner becomes hers to choose; it starts as the slides she had.
 * Checkout is WhatsApp now, so the sample orders that showed paying on the site become WhatsApp orders.
 */
function fromV5(s: Saved): Saved {
  const orders = (s.orders ?? []) as Order[];
  const moved = new Set(orders.filter((o) => o.sample && o.paymentRef).map((o) => o.id));
  return {
    ...s, v: 6, banner: seedBanner(),
    orders: orders.map((o) => (moved.has(o.id) ? { ...o, channel: 'whatsapp' as const, paymentRef: undefined } : o)),
    sales: ((s.sales ?? []) as Sale[]).map((x) => (x.orderId && moved.has(x.orderId) ? { ...x, channel: 'whatsapp' as const } : x)),
  };
}

function upgrade(s: Saved): DataState | null {
  let next = s;
  if (next.v === 3) next = fromV3(next);
  if (next.v === 4) next = fromV4(next);
  if (next.v === 5) next = fromV5(next);
  return next.v === 6 ? (next as unknown as DataState) : null;
}

function save(s: DataState): DataState {
  try {
    localStorage.setItem(KEY, JSON.stringify(s));
  } catch {
    /* private mode or full: keep working in memory */
  }
  return s;
}

const EMPTY: DataState = { v: 6, products: [], sales: [], orders: [], chats: [], kits: [], banner: [], expenses: [] };

/**
 * Demo data saved before business costs existed gets the sample costs, so the Money page has something to show.
 * Sample costs saved before daily costs existed get the sample daily fare.
 */
function withCosts(s: DataState): DataState {
  if (!Array.isArray(s.expenses)) return save({ ...s, expenses: seedExpenses() });
  const ids = new Set(s.expenses.map((e) => e.id));
  return ids.has('x-rent') && !ids.has('x-fare') ? save({ ...s, expenses: [...s.expenses, seedFare()] }) : s;
}

/** Live: the shop's catalog from the last visit, so pages draw at once while today's copy loads. Never buying prices. */
const CACHE_KEY = 'liana:live-catalog:v1';
function loadLiveCache(): DataState {
  try {
    const c = JSON.parse(localStorage.getItem(CACHE_KEY) ?? 'null') as Pick<DataState, 'products' | 'kits' | 'banner'> | null;
    if (c?.products) return { ...EMPTY, products: c.products, kits: c.kits ?? [], banner: c.banner ?? [] };
  } catch {
    /* start empty */
  }
  return EMPTY;
}

function load(): DataState {
  if (LIVE) return loadLiveCache();
  try {
    const raw = localStorage.getItem(KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as DataState;
      if (parsed && parsed.v === 6) return withCosts(parsed);
    }
    for (const key of OLD_KEYS) {
      const legacy = localStorage.getItem(key);
      if (!legacy) continue;
      const next = upgrade(JSON.parse(legacy) as Saved);
      if (!next) continue;
      OLD_KEYS.forEach((k) => localStorage.removeItem(k));
      return withCosts(save(next));
    }
  } catch {
    /* fall through to the starter data */
  }
  // Save the dummy data straight away so its dates stay put between page loads.
  const seeded = seedState();
  try {
    localStorage.setItem(KEY, JSON.stringify(seeded));
  } catch {
    /* private mode or full: keep working in memory */
  }
  return seeded;
}

let state: DataState = load();
const listeners = new Set<() => void>();

function commit(next: DataState): void {
  const catalogChanged = next.products !== state.products || next.kits !== state.kits || next.banner !== state.banner;
  state = next;
  try {
    if (!LIVE) localStorage.setItem(KEY, JSON.stringify(state));
    else if (catalogChanged) {
      const products = state.products.filter((p) => p.active).map((p) => ({ ...p, cost: 0 }));
      localStorage.setItem(CACHE_KEY, JSON.stringify({ products, kits: state.kits.filter((k) => k.active), banner: state.banner.filter((b) => b.active) }));
    }
  } catch {
    /* private mode or full: keep working in memory */
  }
  listeners.forEach((l) => l());
}

if (typeof window !== 'undefined' && !LIVE) {
  // Lets the owner's tab and the customer's tab see each other (the delivery chat demo).
  window.addEventListener('storage', (e) => {
    if (e.key === KEY) {
      state = load();
      listeners.forEach((l) => l());
    }
  });
}

const subscribe = (l: () => void) => {
  listeners.add(l);
  return () => listeners.delete(l);
};
const getState = () => state;

export function useData(): DataState {
  return useSyncExternalStore(subscribe, getState, getState);
}

export function resetDemoData(): void {
  if (!LIVE) commit(seedState());
}

/* ---------- live database sync ---------- */

/*
 * Live, every change shows on screen at once and is saved to the database in the background.
 * If saving fails she gets a notice and the screen reloads from the database, so it never shows
 * something that isn't saved.
 */
let owner = false;
let ready = !LIVE;
let stopWatch: (() => void) | null = null;
let poll: number | undefined;
const readyListeners = new Set<() => void>();

function oops(e: unknown): void {
  toast(problem(e));
  void refresh();
}

async function refresh(): Promise<void> {
  try {
    const catalog = await remote.fetchCatalog(owner);
    const people = owner ? await remote.fetchOwnerData() : { sales: [], expenses: [], ...(await remote.fetchCustomerData()) };
    commit({ ...state, ...catalog, ...people });
  } catch (e) {
    toast(problem(e));
  } finally {
    if (!ready) {
      ready = true;
      readyListeners.forEach((l) => l());
    }
  }
}

let peopleTimer: number | undefined;
/** Orders, chats and sales again, a moment after a change, so a burst of changes is one reload. */
function refreshPeople(): void {
  window.clearTimeout(peopleTimer);
  peopleTimer = window.setTimeout(async () => {
    try {
      const people = owner ? await remote.fetchOwnerData() : await remote.fetchCustomerData();
      commit({ ...state, ...people });
    } catch {
      /* the next change or reload catches up */
    }
  }, 400);
}

/** Owner or shopper: decides what this phone loads, and whether it listens for new orders live. */
function setOwner(on: boolean): void {
  if (owner === on && ready) return;
  owner = on;
  stopWatch?.();
  // A new order or customer message also chimes while she has the app open (lib/chime.ts).
  stopWatch = on ? remote.watchOwner(refreshPeople, chimeForNew) : null;
  if (on) unlockChime();
  window.clearInterval(poll);
  // A shopper with an open chat checks for replies every few seconds while the page is in view.
  if (!on) poll = window.setInterval(() => document.visibilityState === 'visible' && state.chats.length > 0 && refreshPeople(), 6000);
  void refresh();
}

if (LIVE && typeof window !== 'undefined') {
  const check = () => remote.isAdmin().then(setOwner, () => setOwner(false));
  void check();
  remote.onAuthChange(() => void check());
}

const ownerListeners = new Set<() => void>();
const ownerSubscribe = (l: () => void) => {
  ownerListeners.add(l);
  readyListeners.add(l);
  return () => {
    ownerListeners.delete(l);
    readyListeners.delete(l);
  };
};

/** Live: whether the first load from the database has finished (demo: always). */
export function useLoaded(): boolean {
  return useSyncExternalStore(ownerSubscribe, () => ready, () => ready);
}

/** Live: whether this phone is signed in as the owner. */
export function useOwner(): boolean {
  return useSyncExternalStore(ownerSubscribe, () => owner && ready, () => false);
}

/** Opened from a password-reset email: the owner area asks for the new password before anything else. */
export const cameFromResetLink = typeof window !== 'undefined' && /type=recovery/.test(window.location.hash);

export const ownerSendReset = (email: string) => remote.sendPasswordReset(email);
export const ownerSetPassword = (password: string) => remote.setPassword(password);

/** Owner sign-in. Returns a problem in her words, or null. */
export async function ownerSignIn(email: string, password: string): Promise<string | null> {
  const err = await remote.signIn(email, password);
  if (!err) setOwner(true);
  ownerListeners.forEach((l) => l());
  return err;
}

export async function ownerSignOut(): Promise<void> {
  await remote.signOut();
  setOwner(false);
  ownerListeners.forEach((l) => l());
}

/** Saves a resized photo where customers can load it: the database's photo store when live, the data itself in demo. */
export async function storePhoto(dataUrl: string, productId: string): Promise<string> {
  return LIVE ? remote.uploadPhoto(dataUrl, productId) : dataUrl;
}

/* ---------- products ---------- */

export type ProductInput = Pick<Product, 'name' | 'category' | 'price' | 'cost' | 'stock'> &
  Partial<Pick<Product, 'id' | 'description' | 'wasPrice' | 'badge' | 'images' | 'active'>>;

export function addProduct(input: ProductInput): Product {
  let slug = slugify(input.name) || 'item';
  const taken = new Set(state.products.map((p) => p.slug));
  for (let i = 2; taken.has(slug); i++) slug = `${slugify(input.name)}-${i}`;
  const product: Product = {
    id: input.id ?? uid('p'), slug, name: input.name.trim(), category: input.category,
    description: input.description ?? '', specs: [], price: input.price, wasPrice: input.wasPrice,
    cost: input.cost, stock: input.stock, badge: input.badge, images: input.images ?? [],
    // New items start hidden unless she chose to show them (only possible once they have a photo; see AddItemSheet).
    rank: state.products.length + 1, createdAt: new Date().toISOString(), active: !!input.active && (input.images?.length ?? 0) > 0,
  };
  commit({ ...state, products: [...state.products, product] });
  if (LIVE) remote.insertProduct(product).catch(oops);
  return product;
}

// Fields change as she types, so live saves wait for a short pause and send everything changed since.
const pending = new Map<string, { patch: Partial<Product>; timer: number }>();

/**
 * Deletes an item for good. Its past sales stay in the records (they keep the name and prices they had).
 * Refused while a kit uses it, so a kit never loses an item without her knowing.
 */
export function removeProduct(id: string): string | null {
  const kit = state.kits.find((k) => k.productIds.includes(id));
  if (kit) return `It's in the ${kit.name}. Take it out of the kit first.`;
  // A change still waiting to save would only fail against the deleted row.
  window.clearTimeout(pending.get(id)?.timer);
  pending.delete(id);
  commit({ ...state, products: state.products.filter((p) => p.id !== id), banner: state.banner.filter((s) => s.productId !== id || s.kind !== 'product') });
  if (LIVE) remote.deleteProduct(id).catch(oops);
  return null;
}

export function updateProduct(id: string, patch: Partial<Product>): void {
  commit({ ...state, products: state.products.map((p) => (p.id === id ? { ...p, ...patch } : p)) });
  if (!LIVE) return;
  const cur = pending.get(id);
  window.clearTimeout(cur?.timer);
  const merged = { ...cur?.patch, ...patch };
  pending.set(id, {
    patch: merged,
    timer: window.setTimeout(() => {
      pending.delete(id);
      remote.updateProduct(id, merged).catch(oops);
    }, 600),
  });
}

/* ---------- sales ---------- */

/** A walk-in or hand-recorded sale. Lowers stock and adds a line to the sales log. */
/**
 * Records a hand-made sale and takes it off stock. `at` (ISO) logs it on an earlier day, a sale she forgot to
 * record; without it the sale is now. It can't be in the future.
 */
export function recordSale(input: { productId: string; qty: number; price: number; channel?: SaleChannel; at?: string }): Sale | null {
  const p = state.products.find((x) => x.id === input.productId);
  if (!p || input.qty < 1 || input.qty > p.stock || input.price < 1) return null;
  if (input.at && new Date(input.at).getTime() > Date.now()) return null;
  const sale: Sale = {
    id: uid('s'), at: input.at ?? new Date().toISOString(), productId: p.id, name: p.name,
    qty: input.qty, price: input.price, cost: p.cost, channel: input.channel ?? 'shop',
  };
  commit({
    ...state,
    sales: [...state.sales, sale],
    products: state.products.map((x) => (x.id === p.id ? { ...x, stock: x.stock - input.qty } : x)),
  });
  if (LIVE) remote.recordSale(sale, !!input.at).catch(oops);
  return sale;
}

/** Takes back a hand-recorded sale (the Undo after a quick "Sold"): the line goes and the stock comes back. */
export function undoSale(saleId: string): void {
  const sale = state.sales.find((s) => s.id === saleId);
  if (!sale || sale.orderId) return; // order sales are undone by changing the order
  commit({
    ...state,
    sales: state.sales.filter((s) => s.id !== saleId),
    products: state.products.map((x) => (x.id === sale.productId ? { ...x, stock: x.stock + sale.qty } : x)),
  });
  if (LIVE) remote.undoSale(saleId).catch(oops);
}

/* ---------- orders ---------- */

export interface OrderInput {
  customer: { name: string; phone: string };
  items: { productId: string; qty: number }[];
  fulfilment: 'delivery' | 'pickup';
  fee: number;
  feeLabel: string;
  area?: string;
  channel: 'website' | 'whatsapp';
  /** The website chat where a delivery fee was agreed; live, the database takes the fee from there. */
  chatId?: string;
  paid?: boolean;
  paymentRef?: string;
}

function applyOrderSales(s: DataState, order: Order): DataState {
  const at = new Date().toISOString();
  const lines: Sale[] = [];
  let products = s.products;
  for (const it of order.items) {
    const p = products.find((x) => x.id === it.productId);
    if (!p) continue;
    lines.push({
      id: uid('s'), at, productId: p.id, name: p.name, qty: it.qty, price: it.price,
      cost: p.cost, channel: order.channel, orderId: order.id,
    });
    products = products.map((x) => (x.id === p.id ? { ...x, stock: Math.max(0, x.stock - it.qty) } : x));
  }
  return {
    ...s, products, sales: [...s.sales, ...lines],
    orders: s.orders.map((o) => (o.id === order.id ? { ...o, salesRecorded: true } : o)),
  };
}

function reverseOrderSales(s: DataState, order: Order): DataState {
  let products = s.products;
  for (const it of order.items) {
    products = products.map((x) => (x.id === it.productId ? { ...x, stock: x.stock + it.qty } : x));
  }
  return {
    ...s, products, sales: s.sales.filter((x) => x.orderId !== order.id),
    orders: s.orders.map((o) => (o.id === order.id ? { ...o, salesRecorded: false } : o)),
  };
}

export type OrderResult = { ok: true; order: Order } | { ok: false; error: string };

/** Live, the database prices the order (kits and agreed delivery fee included) and gives it its number. */
export async function createOrder(input: OrderInput): Promise<OrderResult> {
  for (const line of input.items) {
    const p = state.products.find((x) => x.id === line.productId);
    if (!p || !p.active) return { ok: false, error: 'An item in your cart is no longer available.' };
    if (line.qty > p.stock) return { ok: false, error: `Only ${p.stock} of ${p.name} left in stock.` };
  }
  if (LIVE) {
    try {
      const order = await remote.placeOrder({
        items: input.items, name: input.customer.name, phone: input.customer.phone, fulfilment: input.fulfilment,
        channel: input.channel, area: input.area, chatId: input.chatId,
      });
      commit({ ...state, orders: [order, ...state.orders.filter((o) => o.id !== order.id)] });
      return { ok: true, order };
    } catch (e) {
      return { ok: false, error: problem(e) };
    }
  }
  // Same pricing as the cart, so kit savings shown to the customer are what the order charges.
  const { items } = priceCart(input.items, state.kits, state.products);
  if (items.length === 0) return { ok: false, error: 'Your cart is empty.' };
  const subtotal = items.reduce((a, i) => a + i.qty * i.price, 0);
  const order: Order = {
    id: uid('o'), number: `LC-${1001 + state.orders.length}`, at: new Date().toISOString(),
    customer: input.customer, items, subtotal, fee: input.fee, feeLabel: input.feeLabel,
    fulfilment: input.fulfilment, area: input.area, total: subtotal + input.fee,
    channel: input.channel, status: input.paid ? 'paid' : 'pending', paymentRef: input.paymentRef,
    salesRecorded: false,
  };
  let next: DataState = { ...state, orders: [order, ...state.orders] };
  if (input.paid) next = applyOrderSales(next, order);
  commit(next);
  return { ok: true, order: next.orders.find((o) => o.id === order.id) ?? order };
}

/** The customer's M-Pesa code after paying by Paybill. Liana checks it, then marks the order paid. */
export function submitPaymentCode(orderId: string, code: string): void {
  commit({
    ...state,
    orders: state.orders.map((o) => (o.id === orderId && o.status === 'pending' ? { ...o, paymentRef: code } : o)),
  });
  if (LIVE) remote.submitPayment(orderId, code).catch(oops);
}

export function setOrderStatus(id: string, status: OrderStatus): void {
  const order = state.orders.find((o) => o.id === id);
  if (!order || order.status === status) return;
  let next: DataState = { ...state, orders: state.orders.map((o) => (o.id === id ? { ...o, status } : o)) };
  const current = next.orders.find((o) => o.id === id)!;
  if ((status === 'paid' || status === 'fulfilled') && !current.salesRecorded) next = applyOrderSales(next, current);
  if ((status === 'cancelled' || status === 'pending') && current.salesRecorded) next = reverseOrderSales(next, current);
  commit(next);
  // The database records the sales and moves the stock itself; reload so the numbers are its numbers.
  if (LIVE) remote.setOrderStatus(id, status).then(() => refresh(), oops);
}

/* ---------- website chats (for customers who would rather not use WhatsApp) ---------- */

const mapChat = (id: string, fn: (c: Chat) => Chat): DataState => ({
  ...state, chats: state.chats.map((c) => (c.id === id ? fn(c) : c)),
});

/** Starts a chat with the customer's first message: a question, or an order sent from checkout. Returns its id. */
export async function startChat(input: { name?: string; text: string; area?: string }): Promise<string> {
  if (LIVE) {
    const chat = await remote.startChat(input.name ?? '', input.text, input.area);
    commit({ ...state, chats: [chat, ...state.chats.filter((c) => c.id !== chat.id)] });
    return chat.id;
  }
  const now = new Date().toISOString();
  const chat: Chat = {
    id: uid('c'), createdAt: now, updatedAt: now, name: input.name?.trim() || undefined,
    area: input.area?.trim() ?? '', transport: '', unreadOwner: 1, unreadCustomer: 0,
    messages: [{ id: uid('m'), at: now, from: 'customer', kind: 'text', text: input.text.trim() }],
  };
  commit({ ...state, chats: [chat, ...state.chats] });
  return chat.id;
}

export function customerMessage(chatId: string, text: string): void {
  const t = text.trim();
  if (!t) return;
  const now = new Date().toISOString();
  commit(mapChat(chatId, (c) => ({
    ...c, updatedAt: now, unreadOwner: c.unreadOwner + 1,
    messages: [...c.messages, { id: uid('m'), at: now, from: 'customer', kind: 'text', text: t }],
  })));
  if (LIVE) remote.customerMessage(chatId, t).then(refreshPeople, oops);
}

export function ownerMessage(chatId: string, text: string): void {
  const t = text.trim();
  if (!t) return;
  const now = new Date().toISOString();
  commit(mapChat(chatId, (c) => ({
    ...c, updatedAt: now, unreadCustomer: c.unreadCustomer + 1,
    messages: [...c.messages, { id: uid('m'), at: now, from: 'owner', kind: 'text', text: t }],
  })));
  if (LIVE) remote.ownerMessage(chatId, t).then(refreshPeople, oops);
}

export function sendProposal(chatId: string, amount: number, transport: string): void {
  if (amount < 0) return;
  const now = new Date().toISOString();
  commit(mapChat(chatId, (c) => ({
    ...c, updatedAt: now, unreadCustomer: c.unreadCustomer + 1, agreed: undefined,
    messages: [
      ...c.messages.map((m) => (m.kind === 'proposal' && m.status === 'open' ? { ...m, status: 'countered' as const } : m)),
      {
        id: uid('m'), at: now, from: 'owner', kind: 'proposal',
        text: transport === 'Pickup' ? 'Pickup, no delivery fee.' : c.area ? `Here is our delivery quote for ${c.area}:` : 'Here is our delivery quote:',
        amount, transport, status: 'open',
      },
    ],
  })));
  if (LIVE) remote.sendQuote(chatId, amount, transport).then(refreshPeople, oops);
}

export function respondToProposal(chatId: string, messageId: string, action: 'accept' | 'counter', counterAmount?: number): void {
  const now = new Date().toISOString();
  commit(mapChat(chatId, (c) => {
    const proposal = c.messages.find((m) => m.id === messageId);
    if (!proposal || proposal.kind !== 'proposal' || proposal.status !== 'open') return c;
    if (action === 'accept') {
      const agreed: AgreedDelivery = { fee: proposal.amount ?? 0, transport: proposal.transport ?? c.transport, area: c.area };
      return {
        ...c, updatedAt: now, unreadOwner: c.unreadOwner + 1, agreed,
        messages: [
          ...c.messages.map((m) => (m.id === messageId ? { ...m, status: 'accepted' as const } : m)),
          { id: uid('m'), at: now, from: 'customer', kind: 'text', text: `That works for me: KSh ${agreed.fee.toLocaleString('en-US')} via ${agreed.transport}.` },
        ],
      };
    }
    return {
      ...c, updatedAt: now, unreadOwner: c.unreadOwner + 1,
      messages: [
        ...c.messages.map((m) => (m.id === messageId ? { ...m, status: 'countered' as const } : m)),
        { id: uid('m'), at: now, from: 'customer', kind: 'text', text: `Could you do KSh ${(counterAmount ?? 0).toLocaleString('en-US')} instead?` },
      ],
    };
  }));
  if (LIVE) remote.respondToQuote(chatId, messageId, action, counterAmount).then(refreshPeople, oops);
}

export function markChatRead(chatId: string, who: 'owner' | 'customer'): void {
  const c = state.chats.find((x) => x.id === chatId);
  if (!c) return;
  if (who === 'owner' ? c.unreadOwner === 0 : c.unreadCustomer === 0) return;
  commit(mapChat(chatId, (x) => (who === 'owner' ? { ...x, unreadOwner: 0 } : { ...x, unreadCustomer: 0 })));
  if (LIVE) (who === 'owner' ? remote.ownerRead(chatId) : remote.customerRead(chatId)).catch(() => undefined);
}

/* ---------- kits ---------- */

export function addKit(input: Omit<Kit, 'id' | 'slug'>): Kit {
  let slug = slugify(input.name) || 'kit';
  const taken = new Set(state.kits.map((k) => k.slug));
  for (let i = 2; taken.has(slug); i++) slug = `${slugify(input.name)}-${i}`;
  const kit: Kit = { ...input, id: uid('k'), slug };
  commit({ ...state, kits: [...state.kits, kit] });
  if (LIVE) remote.insertKit(kit).catch(oops);
  return kit;
}

export function updateKit(id: string, patch: Partial<Omit<Kit, 'id'>>): void {
  commit({ ...state, kits: state.kits.map((k) => (k.id === id ? { ...k, ...patch } : k)) });
  if (LIVE) remote.updateKit(id, patch).catch(oops);
}

export function removeKit(id: string): void {
  commit({ ...state, kits: state.kits.filter((k) => k.id !== id) });
  if (LIVE) remote.deleteKit(id).catch(oops);
}

/* ---------- business costs ---------- */

/**
 * Records a cost (rent, transport, lunch…). A monthly one counts once in every month from its date until stopped,
 * a daily one once every day.
 */
export function addExpense(input: Omit<Expense, 'id'>): Expense {
  const e: Expense = { ...input, id: uid('x') };
  commit({ ...state, expenses: [...state.expenses, e] });
  if (LIVE) remote.insertExpense(e).catch(oops);
  return e;
}

export function removeExpense(id: string): void {
  commit({ ...state, expenses: state.expenses.filter((e) => e.id !== id) });
  if (LIVE) remote.deleteExpense(id).catch(oops);
}

/**
 * Stops a cost that repeats (she moved shop, the helper left, she drives in now). A monthly bill still counts this
 * month and not after; a daily cost still counts today and not from tomorrow. If it only started in that same
 * month (or day), it is simply removed.
 */
export function stopCost(id: string, now = new Date()): void {
  const e = state.expenses.find((x) => x.id === id);
  if (!e) return;
  const until = e.daily ? dayKey(now) : dayKey(new Date(now.getFullYear(), now.getMonth() + 1, 0));
  if (e.daily ? e.at >= until : e.at.slice(0, 7) >= until.slice(0, 7)) return removeExpense(id);
  commit({ ...state, expenses: state.expenses.map((x) => (x.id === id ? { ...x, until } : x)) });
  if (LIVE) remote.updateExpense(id, { until }).catch(oops);
}

/* ---------- home banner ---------- */

let bannerTimer: number | undefined;
/** The banner is saved whole, a moment after the last change (headlines are typed). */
function saveBanner(): void {
  if (!LIVE) return;
  window.clearTimeout(bannerTimer);
  bannerTimer = window.setTimeout(() => remote.saveBanner(state.banner).catch(oops), 600);
}

export function updateSlide(id: string, patch: Partial<Omit<BannerSlide, 'id' | 'kind'>>): void {
  commit({ ...state, banner: state.banner.map((s) => (s.id === id ? { ...s, ...patch } : s)) });
  saveBanner();
}

/** Moves a slide one place earlier (-1) or later (+1) in the banner. */
export function moveSlide(id: string, by: -1 | 1): void {
  const i = state.banner.findIndex((s) => s.id === id);
  const j = i + by;
  if (i < 0 || j < 0 || j >= state.banner.length) return;
  const banner = state.banner.slice();
  [banner[i], banner[j]] = [banner[j], banner[i]];
  commit({ ...state, banner });
  saveBanner();
}

/** Features one product on the banner, at the front so it shows first. */
export function featureProduct(productId: string): void {
  if (state.banner.some((s) => s.kind === 'product' && s.productId === productId)) return;
  commit({ ...state, banner: [{ id: uid('b'), kind: 'product', productId, active: true }, ...state.banner] });
  saveBanner();
}

export function removeSlide(id: string): void {
  commit({ ...state, banner: state.banner.filter((s) => s.id !== id) });
  saveBanner();
}

/* ---------- phone alerts ---------- */

/*
 * Where each of her phones can be reached for alerts. In demo mode this only remembers it in this browser
 * (nothing can send to it yet). With Supabase it becomes an upsert into push_subscriptions, which the
 * notify-owner function reads to send an alert for each new order and chat message.
 */
const PUSH_KEY = 'liana:push-subscriptions';

export async function savePushSubscription(sub: PushSubscriptionJSON): Promise<void> {
  if (LIVE) return remote.savePush(sub);
  try {
    const all = (JSON.parse(localStorage.getItem(PUSH_KEY) ?? '[]') as PushSubscriptionJSON[]).filter((s) => s.endpoint !== sub.endpoint);
    localStorage.setItem(PUSH_KEY, JSON.stringify([...all, sub]));
  } catch {
    /* private mode: nothing to keep */
  }
}

export async function removePushSubscription(endpoint: string): Promise<void> {
  if (LIVE) return remote.deletePush(endpoint).catch(() => undefined);
  try {
    const all = JSON.parse(localStorage.getItem(PUSH_KEY) ?? '[]') as PushSubscriptionJSON[];
    localStorage.setItem(PUSH_KEY, JSON.stringify(all.filter((s) => s.endpoint !== endpoint)));
  } catch {
    /* nothing kept */
  }
}
