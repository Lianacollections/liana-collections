import { MONTHS, monthKey } from './format';
import type { CostKind, Expense, Product, Sale } from './types';

export const saleProfit = (s: Sale): number => s.qty * (s.price - s.cost);
export const saleTotal = (s: Sale): number => s.qty * s.price;

/* ---------- business costs ---------- */

export const COST_KINDS: { id: CostKind; label: string }[] = [
  { id: 'rent', label: 'Rent' },
  { id: 'transport', label: 'Transport' },
  { id: 'daily', label: 'Food & daily' },
  { id: 'bills', label: 'Bills' },
  { id: 'wages', label: 'Wages' },
  { id: 'packaging', label: 'Packaging' },
  { id: 'other', label: 'Other' },
];
export const costLabel = (k: CostKind): string => COST_KINDS.find((c) => c.id === k)?.label ?? 'Other';
/** What to call one cost: an "Other" goes by what she typed for it ("Phone credit"), the rest by their type. */
export const costName = (e: Expense): string => (e.kind === 'other' && e.note ? e.note : costLabel(e.kind));

/** A day as YYYY-MM-DD in her own time (Nairobi on her phone), the form costs are kept in. */
export const dayKey = (d: Date): string => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

/** Whether a monthly bill counts in the month `key` (YYYY-MM): from its first month until it was stopped. */
export const billCounts = (e: Expense, key: string): boolean =>
  !!e.monthly && e.at.slice(0, 7) <= key && (!e.until || e.until.slice(0, 7) >= key);

/** Whether a daily cost counts on the day `key` (YYYY-MM-DD): from its first day until it was stopped. */
export const runsOn = (e: Expense, key: string): boolean => !!e.daily && e.at <= key && (!e.until || e.until >= key);

const dayNumber = (key: string) => Date.UTC(Number(key.slice(0, 4)), Number(key.slice(5, 7)) - 1, Number(key.slice(8, 10))) / 86_400_000;

/**
 * How many days a daily cost counts in the month `key` (YYYY-MM). Only days up to `today` count: tomorrow's fare
 * hasn't been paid yet.
 */
export function daysInMonth(e: Expense, key: string, today: string): number {
  if (!e.daily) return 0;
  const last = dayKey(new Date(Number(key.slice(0, 4)), Number(key.slice(5, 7)), 0));
  const from = [`${key}-01`, e.at].sort()[1];
  const to = [last, e.until ?? last, today].sort()[0];
  return from > to ? 0 : dayNumber(to) - dayNumber(from) + 1;
}

/** What one cost adds up to in the month `key` (YYYY-MM): once for a one-off or a monthly bill, once a day for a daily one. */
export function costInMonth(e: Expense, key: string, today: string): number {
  if (e.monthly) return billCounts(e, key) ? e.amount : 0;
  if (e.daily) return e.amount * daysInMonth(e, key, today);
  return e.at.slice(0, 7) === key ? e.amount : 0;
}

/** The costs that count in one month (YYYY-MM), each with what it came to that month. */
export function costsInMonth(expenses: Expense[], key: string, today: string): { e: Expense; total: number }[] {
  return expenses.map((e) => ({ e, total: costInMonth(e, key, today) })).filter((c) => c.total > 0);
}

const sum = (xs: Expense[]) => xs.reduce((a, e) => a + e.amount, 0);
const sumTotals = (xs: { total: number }[]) => xs.reduce((a, c) => a + c.total, 0);

/* ---------- months ---------- */

export interface MonthRow {
  key: string;
  label: string;
  year: number;
  sales: number;
  /** What the goods sold cost her (buying price). */
  cost: number;
  /** Profit on sales: sales minus buying price, before business costs. */
  profit: number;
  items: number;
  margin: number;
  /** Business costs that month: rent, transport, food, bills and the rest. */
  expenses: number;
  /** What is really left: profit on sales minus business costs. */
  net: number;
  /** The month still in progress. */
  live: boolean;
}

/**
 * Sales, profit, costs and what's left per month, newest first, for the `count` months up to `now`'s. Daily costs
 * count only up to `today` (YYYY-MM-DD), which is `now` unless a past month is the starting point.
 */
export function monthlyReport(sales: Sale[], count = 6, now = new Date(), expenses: Expense[] = [], today = dayKey(now)): MonthRow[] {
  const rows: MonthRow[] = [];
  for (let back = 0; back < count; back++) {
    const d = new Date(now.getFullYear(), now.getMonth() - back, 1);
    rows.push({ key: monthKey(d), label: MONTHS[d.getMonth()], year: d.getFullYear(), sales: 0, cost: 0, profit: 0, items: 0, margin: 0, expenses: 0, net: 0, live: back === 0 });
  }
  const byKey = new Map(rows.map((r) => [r.key, r]));
  for (const s of sales) {
    const row = byKey.get(monthKey(new Date(s.at)));
    if (!row) continue;
    row.sales += saleTotal(s);
    row.cost += s.qty * s.cost;
    row.items += s.qty;
  }
  for (const r of rows) {
    r.profit = r.sales - r.cost;
    r.margin = r.sales > 0 ? (r.profit / r.sales) * 100 : 0;
    r.expenses = sumTotals(costsInMonth(expenses, r.key, today));
    r.net = r.profit - r.expenses;
  }
  return rows;
}

/* ---------- one day ---------- */

export interface DayRow {
  /** Profit on today's sales. */
  profit: number;
  /** Costs paid today: one-off spending plus every daily cost (fare, lunch) running today. */
  spent: number;
  /** Today's share of this month's monthly bills (rent and the like), spread evenly over the month's days. */
  billsShare: number;
  /** What today really left. */
  net: number;
}

/**
 * One day's picture. Rent is paid once a month but earned every day, so each day carries its share of the monthly
 * bills. Without that, a day's profit looks bigger than what the shop really kept.
 */
export function dayReport(sales: Sale[], expenses: Expense[], day = new Date()): DayRow {
  const key = dayKey(day);
  const profit = sales.filter((s) => dayKey(new Date(s.at)) === key).reduce((a, s) => a + saleProfit(s), 0);
  const spent = sum(expenses.filter((e) => (e.daily ? runsOn(e, key) : !e.monthly && e.at === key)));
  const daysInMonth = new Date(day.getFullYear(), day.getMonth() + 1, 0).getDate();
  const billsShare = Math.round(sum(expenses.filter((e) => billCounts(e, key.slice(0, 7)))) / daysInMonth);
  return { profit, spent, billsShare, net: profit - spent - billsShare };
}

/* ---------- years ---------- */

export interface YearRow {
  year: number;
  sales: number;
  profit: number;
  expenses: number;
  net: number;
  items: number;
  /** The year still in progress. */
  live: boolean;
  /** Costs by what they were for, biggest first. */
  byKind: { kind: CostKind; total: number }[];
}

/** One row per year with any sales or costs (always including this year), newest first. Only months so far count. */
export function yearlyReport(sales: Sale[], expenses: Expense[], now = new Date()): YearRow[] {
  const thisYear = now.getFullYear();
  const today = dayKey(now);
  const first = Math.min(
    thisYear,
    ...sales.map((s) => new Date(s.at).getFullYear()),
    ...expenses.map((e) => Number(e.at.slice(0, 4))),
  );
  const rows: YearRow[] = [];
  for (let y = thisYear; y >= first; y--) {
    const lastMonth = y === thisYear ? now.getMonth() : 11;
    const months = monthlyReport(sales, lastMonth + 1, new Date(y, lastMonth, 1), expenses, today);
    const kinds = new Map<CostKind, number>();
    for (const m of months) for (const { e, total } of costsInMonth(expenses, m.key, today)) kinds.set(e.kind, (kinds.get(e.kind) ?? 0) + total);
    rows.push({
      year: y,
      sales: months.reduce((a, m) => a + m.sales, 0),
      profit: months.reduce((a, m) => a + m.profit, 0),
      expenses: months.reduce((a, m) => a + m.expenses, 0),
      net: months.reduce((a, m) => a + m.net, 0),
      items: months.reduce((a, m) => a + m.items, 0),
      live: y === thisYear,
      byKind: [...kinds].map(([kind, total]) => ({ kind, total })).sort((a, b) => b.total - a.total),
    });
  }
  return rows;
}

/* ---------- stock ---------- */

export function stockTotals(products: Product[]) {
  let atCost = 0;
  let atPrice = 0;
  for (const p of products) {
    atCost += p.stock * p.cost;
    atPrice += p.stock * p.price;
  }
  return { atCost, atPrice, profit: atPrice - atCost };
}

export const isLow = (p: Product): boolean => p.stock > 0 && p.stock <= 3;

/** Price needed to reach a target margin on a given cost, rounded up to the next KSh 5. */
export function priceForMargin(cost: number, marginPct: number): number {
  if (cost <= 0) return 0;
  const m = Math.min(90, Math.max(0, marginPct));
  return Math.ceil(cost / (1 - m / 100) / 5) * 5;
}
