import { DEMO_PHOTOS } from './demoPhotos';
import { dayKey } from './reports';
import type { BannerSlide, Chat, ChatMessage, DataState, Expense, Kit, Order, OrderItem, OrderStatus, Product, Sale } from './types';

/**
 * Dummy data so the whole site has something to show before Supabase is connected:
 * 24 products with stand-in photos (src/lib/demoPhotos.ts), sample orders, sample
 * delivery chats and six months of sales. Names, prices and people are made up.
 * Liana replaces all of it with real stock; nothing here goes to the database.
 */

const HOUR = 3_600_000;
const ago = (hours: number): string => new Date(Date.now() - hours * HOUR).toISOString();

type P = Omit<Product, 'images' | 'createdAt' | 'active' | 'rank'> & { days: number };

const raw: P[] = [
  { id: 'p1', slug: 'handheld-bidet-sprayer-kit', name: 'Handheld Bidet Sprayer Kit', category: 'health-home', days: 90, badge: 'Bestseller',
    description: 'Handheld toilet sprayer with hose and holder. Easy to fit on most toilets, no tools needed.',
    specs: [{ label: 'Includes', value: 'Sprayer, hose, holder' }, { label: 'Fits', value: 'Standard toilets' }], price: 1850, cost: 1150, stock: 3 },
  { id: 'p2', slug: 'wireless-lapel-microphone', name: 'Wireless Lapel Microphone', category: 'electronics', days: 80, badge: 'Bestseller',
    description: 'Clip-on dual wireless microphone with noise reduction, ideal for interviews, TikTok, live streams and vlogging. Includes charging case.',
    specs: [{ label: 'Connectivity', value: '2.4GHz Wireless' }, { label: 'Battery', value: '8 hours' }], price: 2400, cost: 1700, stock: 14 },
  { id: 'p3', slug: 'adjustable-phone-stand', name: 'Adjustable Phone Stand', category: 'accessories', days: 70, wasPrice: 800,
    description: 'Foldable desk stand that holds any phone or small tablet at the angle you like.',
    specs: [{ label: 'Material', value: 'Aluminium alloy' }, { label: 'Fits', value: 'Phones and small tablets' }], price: 650, cost: 380, stock: 42 },
  { id: 'p4', slug: 'digital-blood-pressure-monitor', name: 'Digital Blood Pressure Monitor', category: 'health-home', days: 60,
    description: 'Upper-arm automatic blood pressure monitor with a large display and memory for past readings.',
    specs: [{ label: 'Type', value: 'Upper arm' }, { label: 'Power', value: 'Batteries or USB' }], price: 3200, cost: 2300, stock: 2 },
  { id: 'p5', slug: '10000mah-power-bank', name: '10,000mAh Power Bank', category: 'electronics', days: 5, badge: 'New',
    description: 'Slim 10,000mAh power bank with two USB outputs and a Type-C input.',
    specs: [{ label: 'Capacity', value: '10,000mAh' }, { label: 'Ports', value: '2 USB out, 1 Type-C in' }], price: 1950, cost: 1250, stock: 21 },
  { id: 'p6', slug: 'portable-bluetooth-speaker', name: 'Portable Bluetooth Speaker', category: 'electronics', days: 55,
    description: 'Pocket-size Bluetooth speaker with strong bass and a built-in mic for calls.',
    specs: [{ label: 'Connectivity', value: 'Bluetooth 5.0' }, { label: 'Battery', value: 'Up to 6 hours' }], price: 2800, cost: 1900, stock: 0 },
  { id: 'p7', slug: 'wireless-earbuds-pro', name: 'Wireless Earbuds Pro', category: 'electronics', days: 45,
    description: 'True wireless earbuds with a charging case, touch controls and clear calls.',
    specs: [{ label: 'Connectivity', value: 'Bluetooth 5.x' }, { label: 'Case', value: 'USB-C charging' }], price: 2200, cost: 1400, stock: 17 },
  { id: 'p8', slug: 'adjustable-laptop-stand', name: 'Adjustable Laptop Stand', category: 'accessories', days: 40, wasPrice: 1900,
    description: 'Foldable, height-adjustable laptop stand that lifts your screen to eye level.',
    specs: [{ label: 'Material', value: 'Aluminium alloy' }, { label: 'Fits', value: 'Laptops up to 15.6"' }], price: 1600, cost: 1050, stock: 9 },
  { id: 'p9', slug: 'glass-teapot-set', name: 'Glass Teapot Set', category: 'health-home', days: 3, badge: 'New',
    description: 'Heat-resistant glass teapot with an infuser and a warmer base.',
    specs: [{ label: 'Material', value: 'Heat-resistant glass' }, { label: 'Capacity', value: '1 litre' }], price: 1400, cost: 850, stock: 11 },
  { id: 'p10', slug: 'oil-filter-pot', name: 'Oil Filter Pot', category: 'health-home', days: 30,
    description: 'Stainless steel pot with a fine strainer for filtering and storing cooking oil.',
    specs: [{ label: 'Material', value: 'Stainless steel' }, { label: 'Capacity', value: '1.5 litres' }], price: 1550, cost: 1000, stock: 15 },
  { id: 'p11', slug: 'ring-light-10-inch-with-tripod', name: 'Ring Light 10 inch with Tripod', category: 'accessories', days: 2, badge: 'New',
    description: 'Dimmable 10 inch LED ring light with an adjustable tripod and a phone holder. Great for selfies, videos and TikTok.',
    specs: [{ label: 'Size', value: '10 inch ring' }, { label: 'Stand', value: 'Tripod, up to 1.6 m' }], price: 1800, cost: 1150, stock: 12 },
  { id: 'p12', slug: 'usb-c-fast-charging-cable', name: 'USB-C Fast Charging Cable', category: 'accessories', days: 25,
    description: 'Braided 1 metre USB-C cable that charges quickly and syncs data.',
    specs: [{ label: 'Length', value: '1 metre' }, { label: 'Type', value: 'USB-A to USB-C' }], price: 450, cost: 220, stock: 60 },
  { id: 'p13', slug: '20w-fast-wall-charger', name: '20W Fast Wall Charger', category: 'accessories', days: 25,
    description: 'Compact 20W wall charger for fast charging most phones. Three-pin plug.',
    specs: [{ label: 'Output', value: '20W' }, { label: 'Plug', value: 'UK three-pin' }], price: 900, cost: 550, stock: 34 },
  { id: 'p14', slug: 'car-phone-holder', name: 'Car Phone Holder', category: 'accessories', days: 35, wasPrice: 950,
    description: 'Dashboard phone holder with a strong suction cup and an adjustable clamp.',
    specs: [{ label: 'Mount', value: 'Dashboard suction' }, { label: 'Fits', value: 'Phones 4 to 7 inch' }], price: 750, cost: 420, stock: 28 },
  { id: 'p15', slug: 'phone-tripod-stand', name: 'Phone Tripod Stand', category: 'accessories', days: 28,
    description: 'Lightweight flexible tripod with a phone clamp, for filming and photos.',
    specs: [{ label: 'Height', value: 'Up to 1.2 m' }, { label: 'Fits', value: 'Phones' }], price: 1100, cost: 650, stock: 19 },
  { id: 'p16', slug: 'laptop-sleeve-15-inch', name: 'Laptop Sleeve 15 inch', category: 'accessories', days: 50, badge: 'Clearance', wasPrice: 1700,
    description: 'Padded water-resistant sleeve with a front pocket for your charger.',
    specs: [{ label: 'Fits', value: 'Laptops up to 15.6"' }, { label: 'Material', value: 'Padded fabric' }], price: 1300, cost: 800, stock: 16 },
  { id: 'p17', slug: 'wireless-mouse', name: 'Wireless Mouse', category: 'electronics', days: 50,
    description: 'Quiet 2.4GHz wireless mouse with a USB receiver and adjustable speed.',
    specs: [{ label: 'Connectivity', value: '2.4GHz wireless' }, { label: 'Power', value: '1 AA battery' }], price: 1200, cost: 750, stock: 23 },
  { id: 'p18', slug: 'smart-fitness-band', name: 'Smart Fitness Band', category: 'electronics', days: 20, badge: 'Bestseller',
    description: 'Fitness band that tracks steps, heart rate and sleep, and shows phone notifications.',
    specs: [{ label: 'Battery', value: 'Up to 7 days' }, { label: 'Water', value: 'Splash resistant' }], price: 2900, cost: 1900, stock: 8 },
  { id: 'p19', slug: 'usb-mini-desk-fan', name: 'USB Mini Desk Fan', category: 'electronics', days: 22, badge: 'Clearance', wasPrice: 1150,
    description: 'Quiet rechargeable desk fan with three speeds. Powered by USB or battery.',
    specs: [{ label: 'Speeds', value: '3' }, { label: 'Power', value: 'USB or battery' }], price: 850, cost: 480, stock: 31 },
  { id: 'p20', slug: 'wrist-blood-pressure-monitor', name: 'Wrist Blood Pressure Monitor', category: 'health-home', days: 18, badge: 'Bestseller',
    description: 'Compact wrist blood pressure monitor, easy to carry and use at home.',
    specs: [{ label: 'Type', value: 'Wrist' }, { label: 'Memory', value: '60 readings' }], price: 1499, cost: 1000, stock: 10 },
  { id: 'p21', slug: 'electric-bidet-seat', name: 'Electric Bidet Seat', category: 'health-home', days: 15,
    description: 'Electric bidet seat with a warm water wash and adjustable pressure.',
    specs: [{ label: 'Wash', value: 'Warm water' }, { label: 'Fits', value: 'Most toilets' }], price: 1999, cost: 1300, stock: 7 },
  { id: 'p22', slug: 'digital-kitchen-scale', name: 'Digital Kitchen Scale', category: 'health-home', days: 14,
    description: 'Accurate digital scale up to 5 kg with a clear display and a tare button.',
    specs: [{ label: 'Capacity', value: '5 kg' }, { label: 'Accuracy', value: '1 g' }], price: 1100, cost: 650, stock: 13 },
  { id: 'p23', slug: 'infrared-thermometer', name: 'Infrared Thermometer', category: 'health-home', days: 12, wasPrice: 1900,
    description: 'Non-contact infrared thermometer with a fast reading and a backlit display.',
    specs: [{ label: 'Reading', value: '1 second' }, { label: 'Type', value: 'No contact' }], price: 1600, cost: 1050, stock: 2 },
  { id: 'p24', slug: 'stainless-water-bottle', name: 'Stainless Water Bottle 750ml', category: 'health-home', days: 8, badge: 'New',
    description: 'Double-wall insulated bottle that keeps drinks cold or hot for hours.',
    specs: [{ label: 'Capacity', value: '750 ml' }, { label: 'Material', value: 'Stainless steel' }], price: 1200, cost: 700, stock: 25 },
];

const products: Product[] = raw.map(({ days, ...p }, i) => ({
  ...p, images: DEMO_PHOTOS[p.slug] ?? [], rank: i + 1, createdAt: ago(days * 24), active: true,
}));

const byId = (id: string): Product => products.find((p) => p.id === id)!;

/** Small deterministic generator so the demo looks the same every time it is reset. */
function lcg(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

/** About six months of walk-in, WhatsApp and website sales, so the monthly report has something to add up. */
function seedSales(now = new Date()): Sale[] {
  const rnd = lcg(7);
  const early = [1, 2, 4, 1, 2, 1, 2, 1, 1, 1];
  const weights = products.map((_, i) => early[i] ?? 1);
  const total = weights.reduce((a, b) => a + b, 0);
  const sales: Sale[] = [];
  for (let back = 5; back >= 0; back--) {
    const first = new Date(now.getFullYear(), now.getMonth() - back, 1);
    const lastDay = back === 0 ? now.getDate() : new Date(first.getFullYear(), first.getMonth() + 1, 0).getDate();
    const perDay = 5 + (5 - back); // a quietly growing shop
    for (let day = 1; day <= lastDay; day++) {
      const count = perDay + Math.floor(rnd() * 4);
      for (let k = 0; k < count; k++) {
        const r = rnd() * total;
        let acc = 0;
        let idx = 0;
        for (let w = 0; w < weights.length; w++) {
          acc += weights[w];
          if (r < acc) { idx = w; break; }
        }
        const p = products[idx];
        const qty = p.price < 1000 ? 1 + Math.floor(rnd() * 3) : rnd() < 0.18 ? 2 : 1;
        const discount = [0, 0, 0, 0, 0, 50, 100][Math.floor(rnd() * 7)];
        const at = new Date(first.getFullYear(), first.getMonth(), day, 8 + Math.floor(rnd() * 11), Math.floor(rnd() * 60));
        if (at.getTime() > now.getTime()) continue;
        sales.push({
          id: `seed-${back}-${day}-${k}`, at: at.toISOString(), productId: p.id, name: p.name, qty,
          price: p.price - discount, cost: p.cost,
          channel: rnd() < 0.55 ? 'shop' : rnd() < 0.6 ? 'whatsapp' : 'website',
        });
      }
    }
  }
  return sales;
}

/* ---------- sample orders (newest first, numbered to match) ---------- */

interface OrderSeed {
  hoursAgo: number; name: string; phone: string; items: [string, number][];
  fulfilment: 'delivery' | 'pickup'; fee?: number; feeLabel?: string; area?: string;
  channel: 'website' | 'whatsapp'; status: OrderStatus; ref?: string;
}

const orderSeeds: OrderSeed[] = [
  { hoursAgo: 2, name: 'Faith Njeri', phone: '0700 000 001', items: [['p2', 1], ['p5', 1]], fulfilment: 'delivery', fee: 350, feeLabel: 'Boda Boda', area: 'Kasarani, near Sunton', channel: 'whatsapp', status: 'pending' },
  { hoursAgo: 5, name: 'Brian Otieno', phone: '0700 000 002', items: [['p1', 1]], fulfilment: 'delivery', fee: 0, feeLabel: 'to be quoted', channel: 'whatsapp', status: 'pending' },
  { hoursAgo: 20, name: 'Amina Yusuf', phone: '0700 000 003', items: [['p4', 1], ['p20', 1]], fulfilment: 'pickup', channel: 'whatsapp', status: 'fulfilled' },
  { hoursAgo: 27, name: 'Kevin Mwangi', phone: '0700 000 004', items: [['p7', 2]], fulfilment: 'delivery', fee: 300, feeLabel: 'Boda Boda', area: 'Roysambu', channel: 'whatsapp', status: 'paid' },
  { hoursAgo: 52, name: 'Grace Wambui', phone: '0700 000 005', items: [['p11', 1], ['p15', 1]], fulfilment: 'delivery', fee: 450, feeLabel: 'Courier / Matatu', area: 'Nakuru town', channel: 'whatsapp', status: 'fulfilled' },
  { hoursAgo: 75, name: 'Peter Kamau', phone: '0700 000 006', items: [['p3', 3]], fulfilment: 'pickup', channel: 'whatsapp', status: 'cancelled' },
  { hoursAgo: 100, name: 'Mercy Achieng', phone: '0700 000 007', items: [['p9', 1], ['p10', 1]], fulfilment: 'delivery', fee: 250, feeLabel: 'Boda Boda', area: 'Kilimani', channel: 'whatsapp', status: 'paid' },
  { hoursAgo: 146, name: 'Dennis Kiprop', phone: '0700 000 008', items: [['p18', 1]], fulfilment: 'delivery', fee: 500, feeLabel: 'Courier / Matatu', area: 'Eldoret', channel: 'whatsapp', status: 'fulfilled' },
];

function seedOrders(): { orders: Order[]; sales: Sale[] } {
  const orders: Order[] = [];
  const sales: Sale[] = [];
  orderSeeds.forEach((s, i) => {
    const number = `LC-${1000 + orderSeeds.length - i}`;
    const items: OrderItem[] = s.items.map(([id, qty]) => ({ productId: id, name: byId(id).name, qty, price: byId(id).price }));
    const subtotal = items.reduce((a, it) => a + it.qty * it.price, 0);
    const fee = s.fulfilment === 'pickup' ? 0 : s.fee ?? 0;
    const at = ago(s.hoursAgo);
    const counted = s.status === 'paid' || s.status === 'fulfilled';
    const order: Order = {
      id: `seed-order-${number}`, number, at, customer: { name: s.name, phone: s.phone }, items, subtotal, fee,
      feeLabel: s.fulfilment === 'pickup' ? 'Pickup' : s.feeLabel ?? '', fulfilment: s.fulfilment, area: s.area,
      total: subtotal + fee, channel: s.channel, status: s.status, paymentRef: s.ref, salesRecorded: counted, sample: true,
    };
    orders.push(order);
    if (counted) {
      for (const it of items) {
        sales.push({
          id: `seed-sale-${number}-${it.productId}`, at, productId: it.productId, name: it.name, qty: it.qty,
          price: it.price, cost: byId(it.productId).cost, channel: s.channel, orderId: order.id,
        });
      }
    }
  });
  return { orders, sales };
}

/* ---------- sample website chats ---------- */

function msg(id: string, hoursAgo: number, from: 'customer' | 'owner', text: string, extra: Partial<ChatMessage> = {}): ChatMessage {
  return { id, at: ago(hoursAgo), from, kind: 'text', text, ...extra };
}

function seedChats(): Chat[] {
  const [first, second, third] = chatSeeds();
  return [second, first, third]; // newest activity first
}

function chatSeeds(): Chat[] {
  return [
    {
      id: 'seed-chat-1', createdAt: ago(1.2), updatedAt: ago(0.4), name: 'Brian', area: 'Roysambu, near TRM', transport: 'Boda Boda', unreadOwner: 0, unreadCustomer: 1,
      messages: [
        msg('c1m1', 1.2, 'customer', "Hi, I'm in Roysambu, near TRM. How much is delivery by boda?"),
        msg('c1m2', 0.4, 'owner', 'Here is our delivery quote for Roysambu, near TRM:', { kind: 'proposal', amount: 300, transport: 'Boda Boda', status: 'open' }),
      ],
    },
    {
      id: 'seed-chat-2', createdAt: ago(0.3), updatedAt: ago(0.3), name: 'Wanjiru', area: '', transport: '', unreadOwner: 1, unreadCustomer: 0,
      messages: [msg('c2m1', 0.3, 'customer', 'Hi, is the 10 inch ring light still in stock? Does it come with the phone holder?')],
    },
    {
      id: 'seed-chat-3', createdAt: ago(30), updatedAt: ago(29), name: 'Otieno', area: 'South B, Mombasa Road', transport: 'Boda Boda', unreadOwner: 0, unreadCustomer: 0,
      agreed: { fee: 350, transport: 'Boda Boda', area: 'South B, Mombasa Road' },
      messages: [
        msg('c3m1', 30, 'customer', "Hi, I'm in South B, Mombasa Road. Can I get my order by Boda Boda?"),
        msg('c3m2', 29.6, 'owner', 'Here is our delivery quote for South B, Mombasa Road:', { kind: 'proposal', amount: 400, transport: 'Boda Boda', status: 'countered' }),
        msg('c3m3', 29.4, 'customer', 'Could you do KSh 350 instead?'),
        msg('c3m4', 29.2, 'owner', 'Okay, KSh 350 works. Here is the new quote:', { kind: 'proposal', amount: 350, transport: 'Boda Boda', status: 'accepted' }),
        msg('c3m5', 29, 'customer', 'That works for me: KSh 350 via Boda Boda.'),
      ],
    },
  ];
}

/* ---------- kits ---------- */

export function seedKits(): Kit[] {
  return [
    { id: 'k1', slug: 'tiktok-creator-kit', name: 'TikTok Creator Kit', blurb: 'Light, stand and mic for filming at home.', productIds: ['p11', 'p15', 'p2'], price: 4700, active: true },
    { id: 'k2', slug: 'home-health-kit', name: 'Home Health Kit', blurb: 'Check blood pressure and temperature at home.', productIds: ['p4', 'p23'], price: 4300, active: true },
  ];
}

/* ---------- home banner ---------- */

/** The banner she starts with: what's new, on offer and on clearance, then two departments. All of it can be changed. */
export function seedBanner(): BannerSlide[] {
  return [
    { id: 'b-new', kind: 'new', active: true },
    { id: 'b-offer', kind: 'offer', active: true },
    { id: 'b-clearance', kind: 'clearance', active: true },
    { id: 'b-electronics', kind: 'category', category: 'electronics', productId: 'p2', active: true },
    { id: 'b-health', kind: 'category', category: 'health-home', productId: 'p9', active: true },
  ];
}

/** The demo's daily fare. Kept apart so demo data saved before daily costs existed can be given it (see store.ts). */
export const seedFare = (now = new Date()): Expense => ({
  id: 'x-fare', at: dayKey(new Date(now.getFullYear(), now.getMonth() - 5, 1)), amount: 200, kind: 'transport', note: 'Fare to town and back', daily: true,
});

/** Sample business costs for the demo: rent every month, fare every day, plus spending spread over the recent weeks. */
export function seedExpenses(now = new Date()): Expense[] {
  const day = (back: number) => dayKey(new Date(now.getFullYear(), now.getMonth(), now.getDate() - back));
  const firstOf = (back: number) => dayKey(new Date(now.getFullYear(), now.getMonth() - back, 1));
  return [
    { id: 'x-rent', at: firstOf(5), amount: 18000, kind: 'rent', note: 'Shop ML213', monthly: true },
    { id: 'x-power', at: firstOf(5), amount: 1200, kind: 'bills', note: 'Electricity and Wi-Fi', monthly: true },
    seedFare(now),
    { id: 'x1', at: day(0), amount: 250, kind: 'daily', note: 'Lunch' },
    { id: 'x2', at: day(0), amount: 300, kind: 'transport', note: 'Boda to Gikomba' },
    { id: 'x3', at: day(2), amount: 900, kind: 'packaging', note: 'Bags and tape' },
    { id: 'x4', at: day(4), amount: 1500, kind: 'transport', note: 'Stock pickup, Eastleigh' },
    { id: 'x5', at: day(9), amount: 600, kind: 'daily' },
    { id: 'x6', at: day(33), amount: 2000, kind: 'wages', note: 'Helper, Saturday' },
    { id: 'x7', at: day(40), amount: 1100, kind: 'transport' },
  ];
}

export function seedState(): DataState {
  const { orders, sales: orderSales } = seedOrders();
  return {
    v: 6, products: products.map((p) => ({ ...p })), sales: [...seedSales(), ...orderSales], orders, chats: seedChats(),
    kits: seedKits(), banner: seedBanner(), expenses: seedExpenses(),
  };
}
