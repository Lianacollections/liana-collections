export type CategoryId = 'accessories' | 'electronics' | 'health-home';

export interface Category {
  id: CategoryId;
  name: string;
  short: string;
}

export interface Product {
  id: string;
  slug: string;
  name: string;
  category: CategoryId;
  description: string;
  specs: { label: string; value: string }[];
  /** Selling price, KSh. */
  price: number;
  /** Struck-through "was" price, KSh. */
  wasPrice?: number;
  /** Buying price, KSh. Owner only: never shown on the storefront. */
  cost: number;
  stock: number;
  /** Clearance: last pieces being sold off, shown in the home banner's clearance slide. */
  badge?: 'Bestseller' | 'New' | 'Clearance';
  /** Image URLs. Empty means the camera placeholder is shown. */
  images: string[];
  /** Lower is more popular. */
  rank: number;
  createdAt: string;
  active: boolean;
}

/** What the storefront is allowed to see. */
export type PublicProduct = Omit<Product, 'cost'>;

export type SaleChannel = 'shop' | 'website' | 'whatsapp';

export interface Sale {
  id: string;
  at: string;
  productId: string;
  name: string;
  qty: number;
  /** Price each, KSh, as actually sold. */
  price: number;
  /** Buying price each at the time of the sale, so later edits never rewrite history. */
  cost: number;
  channel: SaleChannel;
  orderId?: string;
}

export interface OrderItem {
  productId: string;
  name: string;
  qty: number;
  /** Price each as charged. Items bought as part of a kit carry their share of the kit price. */
  price: number;
  /** Name of the kit this line was bought in, if any. */
  kit?: string;
}

export type OrderStatus = 'pending' | 'paid' | 'fulfilled' | 'cancelled';

export interface Order {
  id: string;
  number: string;
  at: string;
  customer: { name: string; phone: string };
  items: OrderItem[];
  subtotal: number;
  fee: number;
  feeLabel: string;
  fulfilment: 'delivery' | 'pickup';
  area?: string;
  total: number;
  channel: 'website' | 'whatsapp';
  status: OrderStatus;
  /** M-Pesa confirmation code the customer typed in after paying by Paybill. */
  paymentRef?: string;
  salesRecorded: boolean;
  /** Made-up order from the demo data. */
  sample?: boolean;
}

export interface ChatMessage {
  id: string;
  at: string;
  from: 'customer' | 'owner';
  kind: 'text' | 'proposal';
  text: string;
  amount?: number;
  transport?: string;
  status?: 'open' | 'accepted' | 'countered';
}

export interface AgreedDelivery {
  fee: number;
  transport: string;
  area: string;
}

/** A conversation started on the website, for customers who would rather not use WhatsApp. */
export interface Chat {
  id: string;
  createdAt: string;
  updatedAt: string;
  /** The customer's name, as they gave it. */
  name?: string;
  /** Where they are, once known (empty for a general question). */
  area: string;
  /** How they asked for it to travel (empty for a general question). */
  transport: string;
  messages: ChatMessage[];
  agreed?: AgreedDelivery;
  unreadOwner: number;
  unreadCustomer: number;
}

/** Several products sold together for less, e.g. a ring light, tripod and mic for TikTok. */
export interface Kit {
  id: string;
  slug: string;
  name: string;
  /** One line saying who it is for. */
  blurb: string;
  productIds: string[];
  /** Price for the whole kit, KSh. */
  price: number;
  active: boolean;
}

/**
 * One slide of the home banner, chosen by the owner.
 * new / offer / clearance pick from the matching products; category shows a department; product features one item.
 */
export type BannerKind = 'new' | 'offer' | 'clearance' | 'category' | 'product';

export interface BannerSlide {
  id: string;
  kind: BannerKind;
  /** The product whose photo and price show. Empty means picked for her (newest, biggest discount...). */
  productId?: string;
  /** For a category slide. */
  category?: CategoryId;
  /** Her own headline. Empty uses the standard one. */
  title?: string;
  active: boolean;
}

/** What a business cost was for. */
export type CostKind = 'rent' | 'transport' | 'daily' | 'bills' | 'wages' | 'packaging' | 'other';

/**
 * Money the business spends that isn't stock: rent, transport, food, bills, wages.
 * Profit on sales minus these is what is really left.
 */
export interface Expense {
  id: string;
  /** The day it was paid, YYYY-MM-DD. For a cost that repeats, the first day (daily) or month (monthly) it counts in. */
  at: string;
  /** KSh. For a daily cost, what one day costs. */
  amount: number;
  kind: CostKind;
  note?: string;
  /** Rent and other bills that come every month: counted once in each month from `at` on, until stopped. */
  monthly?: boolean;
  /** Fare, lunch and the like that come every day: counted once each day from `at` on, until stopped. */
  daily?: boolean;
  /** A stopped cost: the last day it counts in, YYYY-MM-DD (for a monthly bill, the last day of its last month). */
  until?: string;
}

export interface DataState {
  v: 6;
  products: Product[];
  sales: Sale[];
  orders: Order[];
  chats: Chat[];
  kits: Kit[];
  /** The home banner, in the order it plays. */
  banner: BannerSlide[];
  /** Business costs (owner only; a shopper's copy is always empty). */
  expenses: Expense[];
}
