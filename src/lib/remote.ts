import { getSupabase } from './supabase';
import type { BannerSlide, Chat, ChatMessage, DataState, Expense, Kit, Order, Product, Sale, SaleChannel } from './types';

/*
 * Everything that talks to the live database. store.ts calls these when the site is live;
 * components never do. Rows are mapped to the same shapes the demo uses, so screens don't change.
 */

const db = getSupabase;

// Database rows arrive untyped; each is mapped to a typed shape right below.
type Row = Record<string, any>;

/* ---------- the customer's private links to their own orders and chat ---------- */

const TOKENS_KEY = 'liana:tokens';
interface Tokens {
  orders: Record<string, string>;
  chats: Record<string, string>;
}
function tokens(): Tokens {
  try {
    const t = JSON.parse(localStorage.getItem(TOKENS_KEY) ?? '{}');
    return { orders: t.orders ?? {}, chats: t.chats ?? {} };
  } catch {
    return { orders: {}, chats: {} };
  }
}
function keepToken(kind: keyof Tokens, id: string, token: string) {
  const t = tokens();
  t[kind][id] = token;
  try {
    localStorage.setItem(TOKENS_KEY, JSON.stringify(t));
  } catch {
    /* private mode: the link lasts for this visit only */
  }
}

/* ---------- rows to the shapes the screens use ---------- */

const toProduct = (r: Row, cost = 0): Product => ({
  id: r.id, slug: r.slug, name: r.name, category: r.category, description: r.description ?? '', specs: r.specs ?? [],
  price: r.price, wasPrice: r.was_price ?? undefined, cost, stock: r.stock, badge: r.badge ?? undefined,
  images: r.images ?? [], rank: r.rank, createdAt: r.created_at, active: r.active,
});

const toSale = (r: Row): Sale => ({
  id: r.id, at: r.at, productId: r.product_id ?? '', name: r.name, qty: r.qty, price: r.price, cost: r.cost,
  channel: r.channel as SaleChannel, orderId: r.order_id ?? undefined,
});

const toExpense = (r: Row): Expense => ({
  id: r.id, at: r.at, amount: r.amount, kind: r.kind, note: r.note ?? undefined, monthly: !!r.monthly, daily: !!r.daily, until: r.until ?? undefined,
});

const toOrder = (r: Row): Order => ({
  id: r.id, number: r.number, at: r.at,
  customer: { name: r.customer_name, phone: r.customer_phone ?? '' },
  items: ((r.order_items ?? r.items ?? []) as Row[]).map((i) => ({ productId: i.product_id ?? '', name: i.name, qty: i.qty, price: i.price, kit: i.kit ?? undefined })),
  subtotal: r.subtotal, fee: r.fee, feeLabel: r.fee_label ?? '', fulfilment: r.fulfilment, area: r.area ?? undefined,
  total: r.total, channel: r.channel, status: r.status, paymentRef: r.payment_ref ?? undefined, salesRecorded: !!r.sales_recorded,
});

const toMessage = (m: Row): ChatMessage => ({
  id: m.id, at: m.at, from: m.sender, kind: m.kind, text: m.body ?? '', amount: m.amount ?? undefined,
  transport: m.transport ?? undefined, status: m.status ?? undefined,
});

const toChat = (r: Row): Chat => ({
  id: r.id, createdAt: r.created_at, updatedAt: r.updated_at, name: r.name ?? undefined, area: r.area ?? '', transport: r.transport ?? '',
  messages: ((r.chat_messages ?? r.messages ?? []) as Row[]).map(toMessage).sort((a, b) => a.at.localeCompare(b.at)),
  agreed: r.agreed_fee != null ? { fee: r.agreed_fee, transport: r.agreed_transport ?? '', area: r.area ?? '' } : undefined,
  unreadOwner: r.unread_owner ?? 0, unreadCustomer: r.unread_customer ?? 0,
});

const toKit = (r: Row): Kit => ({ id: r.id, slug: r.slug, name: r.name, blurb: r.blurb ?? '', productIds: r.product_ids ?? [], price: r.price, active: r.active });

const toSlide = (r: Row): BannerSlide => ({
  id: r.id, kind: r.kind, productId: r.product_id ?? undefined, category: r.category ?? undefined, title: r.title ?? undefined, active: r.active,
});

/* ---------- reading ---------- */

/** Products, kits and the banner. The owner also gets hidden items and buying prices. */
export async function fetchCatalog(owner: boolean): Promise<Pick<DataState, 'products' | 'kits' | 'banner'>> {
  const [p, k, b, c] = await Promise.all([
    (await db()).from('products').select('*').order('rank'),
    (await db()).from('kits').select('*').order('created_at'),
    (await db()).from('banner_slides').select('*').order('position'),
    owner ? (await db()).from('product_costs').select('*') : Promise.resolve({ data: [] as Row[], error: null }),
  ]);
  const err = p.error ?? k.error ?? b.error ?? c.error;
  if (err) throw err;
  const costs = new Map((c.data ?? []).map((x: Row) => [x.product_id, x.cost as number]));
  return {
    products: (p.data ?? []).map((r: Row) => toProduct(r, costs.get(r.id) ?? 0)),
    kits: (k.data ?? []).map(toKit),
    banner: (b.data ?? []).map(toSlide),
  };
}

/** Everything only the owner sees: every sale, order and chat. */
export async function fetchOwnerData(): Promise<Pick<DataState, 'sales' | 'orders' | 'chats' | 'expenses'>> {
  const [s, o, c, x] = await Promise.all([
    (await db()).from('sales').select('*').order('at').limit(20000),
    (await db()).from('orders').select('*, order_items(*)').order('at', { ascending: false }).limit(2000),
    (await db()).from('delivery_chats').select('*, chat_messages(*)').order('updated_at', { ascending: false }).limit(500),
    (await db()).from('expenses').select('*').order('at').limit(20000),
  ]);
  const err = s.error ?? o.error ?? c.error;
  if (err) throw err;
  // Until the costs table exists (supabase/updates/2026-11-19-expenses.sql), the rest still loads; costs show as none.
  const expenses = x.error ? [] : (x.data ?? []).map(toExpense);
  return { sales: (s.data ?? []).map(toSale), orders: (o.data ?? []).map(toOrder), chats: (c.data ?? []).map(toChat), expenses };
}

/* ---------- business costs ---------- */

export async function insertExpense(e: Expense): Promise<void> {
  fail(await (await db()).from('expenses').insert({ id: e.id, at: e.at, amount: e.amount, kind: e.kind, note: e.note ?? null, monthly: !!e.monthly, daily: !!e.daily, until: e.until ?? null }));
}
export async function updateExpense(id: string, patch: Partial<Expense>): Promise<void> {
  const r: Row = {};
  if (patch.at !== undefined) r.at = patch.at;
  if (patch.amount !== undefined) r.amount = patch.amount;
  if (patch.kind !== undefined) r.kind = patch.kind;
  if (patch.note !== undefined) r.note = patch.note || null;
  if (patch.monthly !== undefined) r.monthly = patch.monthly;
  if (patch.daily !== undefined) r.daily = patch.daily;
  if ('until' in patch) r.until = patch.until ?? null;
  fail(await (await db()).from('expenses').update(r).eq('id', id));
}
export async function deleteExpense(id: string): Promise<void> {
  fail(await (await db()).from('expenses').delete().eq('id', id));
}

/** A customer's own orders and chat, through the private links kept in this browser. */
export async function fetchCustomerData(): Promise<Pick<DataState, 'orders' | 'chats'>> {
  const t = tokens();
  const orders = await Promise.all(Object.entries(t.orders).map(([id, token]) => getOrder(id, token).catch(() => null)));
  const chats = await Promise.all(Object.entries(t.chats).map(([id, token]) => getChat(id, token).catch(() => null)));
  return { orders: orders.filter((o): o is Order => !!o), chats: chats.filter((c): c is Chat => !!c) };
}

async function getOrder(id: string, token: string): Promise<Order | null> {
  const { data, error } = await (await db()).rpc('get_order', { p_id: id, p_token: token });
  if (error) throw error;
  return data ? toOrder(data as Row) : null;
}

export async function getChat(id: string, token = tokens().chats[id]): Promise<Chat | null> {
  if (!token) return null;
  const { data, error } = await (await db()).rpc('get_chat', { p_id: id, p_token: token });
  if (error) throw error;
  return data ? toChat(data as Row) : null;
}

/* ---------- customer actions ---------- */

export async function placeOrder(input: {
  items: { productId: string; qty: number }[];
  name: string;
  phone: string;
  fulfilment: 'delivery' | 'pickup';
  channel: 'website' | 'whatsapp';
  area?: string;
  chatId?: string;
}): Promise<Order> {
  const chatToken = input.chatId ? tokens().chats[input.chatId] : undefined;
  const { data, error } = await (await db()).rpc('place_order', {
    p_items: input.items.map((i) => ({ product_id: i.productId, qty: i.qty })),
    p_name: input.name,
    p_phone: input.phone,
    p_fulfilment: input.fulfilment,
    p_channel: input.channel,
    p_chat_id: chatToken ? input.chatId : null,
    p_chat_token: chatToken ?? null,
    p_area: input.area ?? null,
  });
  if (error) throw error;
  const placed = data as Row;
  keepToken('orders', placed.id, placed.token);
  const order = await getOrder(placed.id, placed.token);
  if (!order) throw new Error('The order was placed, but could not be loaded. Please message us on WhatsApp.');
  return order;
}

export async function startChat(name: string, text: string, area?: string): Promise<Chat> {
  const { data, error } = await (await db()).rpc('start_chat', { p_name: name, p_text: text, p_area: area ?? null });
  if (error) throw error;
  const made = data as Row;
  keepToken('chats', made.id, made.token);
  const chat = await getChat(made.id, made.token);
  if (!chat) throw new Error('The chat could not be opened. Please try again.');
  return chat;
}

export async function customerMessage(chatId: string, text: string): Promise<void> {
  const { error } = await (await db()).rpc('chat_customer_message', { p_id: chatId, p_token: tokens().chats[chatId], p_text: text });
  if (error) throw error;
}

export async function respondToQuote(chatId: string, messageId: string, action: 'accept' | 'counter', amount?: number): Promise<void> {
  const { error } = await (await db()).rpc('chat_respond', {
    p_id: chatId, p_token: tokens().chats[chatId], p_message_id: messageId, p_action: action, p_amount: amount ?? null,
  });
  if (error) throw error;
}

export async function customerRead(chatId: string): Promise<void> {
  const { error } = await (await db()).rpc('chat_mark_read', { p_id: chatId, p_token: tokens().chats[chatId] });
  if (error) throw error;
}

export async function submitPayment(orderId: string, code: string): Promise<void> {
  const { error } = await (await db()).rpc('submit_payment', { p_id: orderId, p_token: tokens().orders[orderId], p_code: code });
  if (error) throw error;
}

/* ---------- owner actions ---------- */

const fail = (r: { error: unknown }) => {
  if (r.error) throw r.error;
};

const productRow = (p: Partial<Product>): Row => {
  const r: Row = {};
  if (p.slug !== undefined) r.slug = p.slug;
  if (p.name !== undefined) r.name = p.name;
  if (p.category !== undefined) r.category = p.category;
  if (p.description !== undefined) r.description = p.description;
  if (p.specs !== undefined) r.specs = p.specs;
  if (p.price !== undefined) r.price = p.price;
  if ('wasPrice' in p) r.was_price = p.wasPrice ?? null;
  if (p.stock !== undefined) r.stock = p.stock;
  if ('badge' in p) r.badge = p.badge ?? null;
  if (p.images !== undefined) r.images = p.images;
  if (p.rank !== undefined) r.rank = p.rank;
  if (p.active !== undefined) r.active = p.active;
  return r;
};

export async function insertProduct(p: Product): Promise<void> {
  fail(await (await db()).from('products').insert({ id: p.id, created_at: p.createdAt, ...productRow(p) }));
  fail(await (await db()).from('product_costs').upsert({ product_id: p.id, cost: p.cost }));
}

export async function updateProduct(id: string, patch: Partial<Product>): Promise<void> {
  const row = productRow(patch);
  if (Object.keys(row).length) fail(await (await db()).from('products').update(row).eq('id', id));
  if (patch.cost !== undefined) fail(await (await db()).from('product_costs').upsert({ product_id: id, cost: patch.cost }));
}

/** A sale logged on an earlier day carries its day (p_at, supabase/updates/2026-12-23-sale-day.sql); one made now doesn't. */
export async function recordSale(s: Sale, earlierDay = false): Promise<void> {
  const args = { p_product_id: s.productId, p_qty: s.qty, p_price: s.price, p_channel: s.channel, p_id: s.id };
  fail(await (await db()).rpc('record_sale', earlierDay ? { ...args, p_at: s.at } : args));
}

export async function undoSale(id: string): Promise<void> {
  fail(await (await db()).rpc('undo_sale', { p_sale_id: id }));
}

export async function setOrderStatus(id: string, status: Order['status']): Promise<void> {
  fail(await (await db()).rpc('set_order_status', { p_id: id, p_status: status }));
}

export async function ownerMessage(chatId: string, text: string): Promise<void> {
  fail(await (await db()).rpc('owner_message', { p_chat_id: chatId, p_text: text }));
}

export async function sendQuote(chatId: string, amount: number, transport: string): Promise<void> {
  fail(await (await db()).rpc('owner_send_quote', { p_chat_id: chatId, p_amount: amount, p_transport: transport }));
}

export async function ownerRead(chatId: string): Promise<void> {
  fail(await (await db()).from('delivery_chats').update({ unread_owner: 0 }).eq('id', chatId));
}

const kitRow = (k: Partial<Kit>): Row => {
  const r: Row = {};
  if (k.slug !== undefined) r.slug = k.slug;
  if (k.name !== undefined) r.name = k.name;
  if (k.blurb !== undefined) r.blurb = k.blurb;
  if (k.productIds !== undefined) r.product_ids = k.productIds;
  if (k.price !== undefined) r.price = k.price;
  if (k.active !== undefined) r.active = k.active;
  return r;
};

export async function insertKit(k: Kit): Promise<void> {
  fail(await (await db()).from('kits').insert({ id: k.id, ...kitRow(k) }));
}
export async function updateKit(id: string, patch: Partial<Kit>): Promise<void> {
  fail(await (await db()).from('kits').update(kitRow(patch)).eq('id', id));
}
export async function deleteKit(id: string): Promise<void> {
  fail(await (await db()).from('kits').delete().eq('id', id));
}

/** The banner is a handful of rows, so it is saved whole: every slide with its place, and removed ones deleted. */
export async function saveBanner(slides: BannerSlide[]): Promise<void> {
  const rows = slides.map((s, i) => ({
    id: s.id, position: i + 1, kind: s.kind, product_id: s.productId ?? null, category: s.category ?? null, title: s.title ?? null, active: s.active,
  }));
  if (rows.length) fail(await (await db()).from('banner_slides').upsert(rows));
  const keep = slides.map((s) => s.id);
  const del = (await db()).from('banner_slides').delete();
  fail(await (keep.length ? del.not('id', 'in', `(${keep.map((id) => `"${id}"`).join(',')})`) : del.neq('id', '')));
}

export async function savePush(sub: PushSubscriptionJSON): Promise<void> {
  if (!sub.endpoint || !sub.keys?.p256dh || !sub.keys?.auth) throw new Error('This phone gave an incomplete alert address.');
  fail(await (await db()).from('push_subscriptions').upsert({ endpoint: sub.endpoint, p256dh: sub.keys.p256dh, auth: sub.keys.auth }));
}
export async function deletePush(endpoint: string): Promise<void> {
  fail(await (await db()).from('push_subscriptions').delete().eq('endpoint', endpoint));
}

/**
 * Turns the resized photo (a data: address) into a file to send. Done by hand, not with fetch(dataUrl): the site's
 * security header (public/_headers, connect-src) only lets the page fetch from itself and the database, so a fetch of a
 * data: address is blocked and the upload never starts.
 */
function dataUrlToBlob(dataUrl: string): Blob {
  const comma = dataUrl.indexOf(',');
  const type = /^data:([^;,]+)/.exec(dataUrl)?.[1] ?? 'image/jpeg';
  const bin = atob(dataUrl.slice(comma + 1));
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  return new Blob([bytes], { type });
}

/** Uploads a resized photo to the product-images bucket and returns its public address. */
export async function uploadPhoto(dataUrl: string, productId: string): Promise<string> {
  const blob = dataUrlToBlob(dataUrl);
  const path = `${productId}/${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}.jpg`;
  fail(await (await db()).storage.from('product-images').upload(path, blob, { contentType: 'image/jpeg', cacheControl: '31536000', upsert: false }));
  return (await db()).storage.from('product-images').getPublicUrl(path).data.publicUrl;
}

/* ---------- owner sign-in ---------- */

export async function signIn(email: string, password: string): Promise<string | null> {
  const { error } = await (await db()).auth.signInWithPassword({ email: email.trim(), password });
  if (error) return /invalid/i.test(error.message) ? 'That email and password don’t match.' : error.message;
  if (!(await isAdmin())) {
    await (await db()).auth.signOut();
    return 'This account isn’t the shop owner’s.';
  }
  return null;
}

/** Emails her a link to choose a new password. It opens the owner area, which then asks for the new one. */
export async function sendPasswordReset(email: string): Promise<string | null> {
  const { error } = await (await db()).auth.resetPasswordForEmail(email.trim(), { redirectTo: `${location.origin}/admin` });
  return error ? error.message : null;
}

export async function setPassword(password: string): Promise<string | null> {
  const { error } = await (await db()).auth.updateUser({ password });
  return error ? error.message : null;
}

export async function deleteProduct(id: string): Promise<void> {
  fail(await (await db()).from('products').delete().eq('id', id));
}

export async function signOut(): Promise<void> {
  await (await db()).auth.signOut();
}

export async function isAdmin(): Promise<boolean> {
  const { data: s } = await (await db()).auth.getSession();
  if (!s.session) return false;
  const { data, error } = await (await db()).rpc('is_admin');
  return !error && data === true;
}

/** Calls back when someone signs in or out on this phone (not for the first check or token refreshes). */
export function onAuthChange(cb: () => void): void {
  void db().then((c) =>
    c.auth.onAuthStateChange((event) => {
      if (event === 'SIGNED_IN' || event === 'SIGNED_OUT' || event === 'PASSWORD_RECOVERY') cb();
    }),
  );
}

/**
 * Live updates for the owner's screens: a new order or message refreshes her lists.
 * onNew runs only for something new from a customer (a new order, or a customer's message), not for her own changes.
 */
export function watchOwner(onChange: () => void, onNew?: () => void): () => void {
  let stop = () => {};
  void db().then((c) => {
    const ch = c
      .channel('owner')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'orders' }, onChange)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'delivery_chats' }, onChange)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'chat_messages' }, onChange)
      .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'orders' }, () => onNew?.())
      .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'chat_messages', filter: 'sender=eq.customer' }, () => onNew?.())
      .subscribe();
    stop = () => void c.removeChannel(ch);
  });
  return () => stop();
}
