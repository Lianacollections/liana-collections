/**
 * The monthly report Liana can download as a PDF (Money > By month, and on the Dashboard in a month's first week).
 *
 * Page 1 is the month at a glance: profit after costs against the month before, where the money from sales went,
 * sales each day, and profit month by month. After it come the details: a summary, costs by type, best sellers,
 * where sales came from, and every cost. Loaded only when she taps Download, so it adds nothing to the app's first load.
 */
import { SHOP } from './config';
import { fmt, ksh, MONTHS as SHORT_MONTH, MONTHS_LONG } from './format';
import { PAGE_H, PAGE_W, PdfDoc } from './pdf';
import { costLabel, costName, costsInMonth, dayKey, daysInMonth, monthlyReport, saleProfit, saleTotal } from './reports';
import type { CostKind, Expense, Order, Sale, SaleChannel } from './types';

const CHANNEL: Record<SaleChannel, string> = { shop: 'In the shop', whatsapp: 'WhatsApp', website: 'Website' };
const WEEKDAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];

export interface MonthReport {
  key: string;
  month: string;
  year: number;
  /** The month still in progress: figures are "so far". */
  live: boolean;
  range: string;
  sales: number;
  items: number;
  orders: number;
  cost: number;
  profit: number;
  margin: number;
  expenses: number;
  net: number;
  /** The month before, when it had anything in it. */
  before?: { month: string; sales: number; net: number };
  byKind: { kind: CostKind; total: number }[];
  costs: { name: string; when: string; total: number }[];
  best: { name: string; qty: number; sales: number; profit: number }[];
  channels: { label: string; items: number; sales: number }[];
  /**
   * Average sales on each day of the week, Monday first. An average, not a total, because a month can have five
   * Saturdays and four Mondays. Empty until the month has a full week in it.
   */
  weekdays: { day: string; average: number }[];
  /** Profit after costs for up to six months ending with this one, oldest first, from the first month with anything in it. */
  recent: { label: string; net: number; current: boolean }[];
}

/** Everything in the report for the month `key` (YYYY-MM). */
export function buildMonthReport(key: string, sales: Sale[], expenses: Expense[], orders: Order[], now = new Date()): MonthReport {
  const today = dayKey(now);
  const year = Number(key.slice(0, 4));
  const m = Number(key.slice(5, 7)) - 1;
  const [row, prev] = monthlyReport(sales, 2, new Date(year, m, 1), expenses, today);
  const live = key === today.slice(0, 7);
  const monthDays = new Date(year, m + 1, 0).getDate();
  const lastDay = live ? now.getDate() : monthDays;

  const inMonth = sales.filter((s) => dayKey(new Date(s.at)).slice(0, 7) === key);

  const daySales = new Array<number>(lastDay).fill(0);
  for (const s of inMonth) {
    const d = new Date(s.at).getDate() - 1;
    if (d < lastDay) daySales[d] += saleTotal(s);
  }
  const totals = new Array<number>(7).fill(0);
  const counts = new Array<number>(7).fill(0);
  daySales.forEach((v, i) => {
    const w = (new Date(year, m, i + 1).getDay() + 6) % 7; // Monday = 0
    totals[w] += v;
    counts[w] += 1;
  });
  const weekdays = lastDay >= 7 ? WEEKDAYS.map((day, w) => ({ day, average: Math.round(totals[w] / counts[w]) })) : [];

  const six = monthlyReport(sales, 6, new Date(year, m, 1), expenses, today).reverse();
  const firstUsed = six.findIndex((r) => r.sales > 0 || r.expenses > 0);
  const recent = (firstUsed < 0 ? six.slice(-1) : six.slice(firstUsed)).map((r) => ({ label: r.label, net: r.net, current: r.key === key }));

  const products = new Map<string, MonthReport['best'][number]>();
  for (const s of inMonth) {
    const p = products.get(s.productId) ?? { name: s.name, qty: 0, sales: 0, profit: 0 };
    p.qty += s.qty;
    p.sales += saleTotal(s);
    p.profit += saleProfit(s);
    products.set(s.productId, p);
  }

  const channels = new Map<SaleChannel, { items: number; sales: number }>();
  for (const s of inMonth) {
    const c = channels.get(s.channel) ?? { items: 0, sales: 0 };
    c.items += s.qty;
    c.sales += saleTotal(s);
    channels.set(s.channel, c);
  }

  const counted = costsInMonth(expenses, key, today);
  const kinds = new Map<CostKind, number>();
  for (const { e, total } of counted) kinds.set(e.kind, (kinds.get(e.kind) ?? 0) + total);
  const order = (e: Expense) => (e.daily ? 0 : e.monthly ? 1 : 2);
  const costs = [...counted]
    .sort((a, b) => order(a.e) - order(b.e) || a.e.at.localeCompare(b.e.at))
    .map(({ e, total }) => {
      const note = e.kind !== 'other' && e.note ? ` · ${e.note}` : '';
      const days = daysInMonth(e, key, today);
      const when = e.daily
        ? `${days} ${days === 1 ? 'day' : 'days'} × ${ksh(e.amount)}`
        : e.monthly
          ? 'Every month'
          : `${Number(e.at.slice(8, 10))} ${SHORT_MONTH[Number(e.at.slice(5, 7)) - 1]}`;
      return { name: `${costName(e)}${note}`, when, total };
    });

  return {
    key,
    month: MONTHS_LONG[m],
    year,
    live,
    range: `1–${lastDay} ${MONTHS_LONG[m]} ${year}${live ? ', so far' : ''}`,
    sales: row.sales,
    items: row.items,
    orders: orders.filter((o) => o.status !== 'cancelled' && dayKey(new Date(o.at)).slice(0, 7) === key).length,
    cost: row.cost,
    profit: row.profit,
    margin: row.margin,
    expenses: row.expenses,
    net: row.net,
    // A month still going is only part of a month, so setting it against a whole one would mislead.
    before: !live && (prev.sales > 0 || prev.expenses > 0) ? { month: MONTHS_LONG[new Date(year, m - 1, 1).getMonth()], sales: prev.sales, net: prev.net } : undefined,
    byKind: [...kinds].map(([kind, total]) => ({ kind, total })).sort((a, b) => b.total - a.total),
    costs,
    best: [...products.values()].sort((a, b) => b.qty - a.qty || b.sales - a.sales).slice(0, 5),
    channels: (['shop', 'whatsapp', 'website'] as SaleChannel[])
      .filter((c) => channels.has(c))
      .map((c) => ({ label: CHANNEL[c], ...channels.get(c)! })),
    weekdays,
    recent,
  };
}

/* ---------- the page ---------- */

const INK = '#14141f';
const MUTED = '#6e6e80';
const FAINT = '#8a8a9c';
const LINE = '#e6e4f4';
const SUN = '#ffc15e';
const OK = '#137a3e';
const BAD = '#c4342b';

// Chart colours. The three parts of sales (goods, costs, profit) passed the dataviz palette check against white;
// every part also carries its name and amount in words, so colour is never the only way to tell them apart.
const GOODS = '#8d89f0';
const COSTS = '#d98e1f';
const PROFIT = '#14945a';
const PROFIT_SOFT = '#a9d9bf'; // the other months beside this one
const LOSS_SOFT = '#f0b3ae';
const SALES = '#9896b0'; // sales are one series, so a quiet neutral
const SALES_SOFT = '#cdcbdc'; // the days beside the busiest one, which is in ink

const L = 48;
const R = PAGE_W - 48;
const BOTTOM = PAGE_H - 64;
const ROW = 20;

const signed = (n: number) => `${n < 0 ? '−' : '+'}${ksh(Math.abs(n))}`;
/** An amount that can be below zero, with a minus in front: −KSh 4,000. */
const money = (n: number) => `${n < 0 ? '−' : ''}${ksh(Math.abs(n))}`;

export function reportPdf(r: MonthReport, now = new Date()): Blob {
  const pdf = new PdfDoc();
  const loss = r.net < 0;
  let y = 0;

  const room = (h: number) => {
    if (y + h <= BOTTOM) return;
    pdf.addPage();
    y = 64;
  };
  // A short table starts on a new page rather than split; a long one (every cost) runs on.
  const section = (title: string, rows: number) => {
    room(34 + ROW * (rows <= 8 ? rows : 3));
    y += 30;
    pdf.text(title, L, y, { size: 12, bold: true });
    y += 8;
  };
  /** One table row: cells are [text, x, align, style], with a hairline under it. */
  const row = (cells: [string, number, 'left' | 'right', { bold?: boolean; color?: string; maxWidth?: number }?][]) => {
    room(ROW);
    for (const [text, x, align, style] of cells) pdf.text(text, x, y + 14, { size: 10, align, ...style });
    y += ROW;
    pdf.line(L, y, R, y, LINE);
  };
  /** A chart's heading, with an optional note on the right. */
  const chartTitle = (title: string, note?: string) => {
    y += 34;
    pdf.text(title, L, y, { size: 12, bold: true });
    if (note) pdf.text(note, R, y, { size: 9, color: MUTED, align: 'right' });
    y += 14;
  };
  /** A column: rounded at its free end, square where it meets the baseline. */
  const column = (x: number, top: number, w: number, h: number, fill: string, up = true) => {
    if (h < 0.5) return;
    const rad = Math.min(2, w / 2);
    if (h <= rad * 2) return pdf.box(x, top, w, h, fill);
    pdf.box(x, top, w, h, fill, rad);
    pdf.box(x, up ? top + h - rad : top, w, rad, fill);
  };
  /** A bar running right from x: rounded at its free end only. */
  const hbar = (x: number, top: number, w: number, h: number, fill: string) => {
    if (w < 0.5) return;
    const rad = Math.min(2, h / 2);
    if (w <= rad * 2) return pdf.box(x, top, w, h, fill);
    pdf.box(x, top, w, h, fill, rad);
    pdf.box(x, top, rad, h, fill);
  };

  /* ---- page 1: the month at a glance ---- */

  pdf.circle(L + 12, 54, 12, SUN);
  pdf.text('L', L + 12, 58.5, { size: 13, bold: true, align: 'center' });
  pdf.text(SHOP.name, L + 32, 58.5, { size: 12, bold: true });
  pdf.text('Monthly report', R, 58.5, { size: 10, color: MUTED, align: 'right' });

  pdf.text(`${r.month} ${r.year}`, L, 112, { size: 26, bold: true });
  pdf.text(r.range, L, 131, { size: 10, color: MUTED });

  // The figure that matters: profit after rent and the rest, against the month before.
  pdf.box(L, 150, R - L, 92, loss ? '#fdeae8' : '#e9f9ef', 14);
  pdf.text(loss ? 'Loss after costs' : 'Profit after costs', L + 20, 176, { size: 10, bold: true, color: loss ? BAD : OK });
  pdf.text(ksh(Math.abs(r.net)), L + 20, 210, { size: 28, bold: true, color: loss ? BAD : OK });
  pdf.text(`${ksh(r.profit)} profit on sales − ${ksh(r.expenses)} costs`, L + 20, 229, { size: 9.5, color: MUTED });
  if (r.before) {
    pdf.text(`Against ${r.before.month}`, R - 20, 176, { size: 9.5, color: MUTED, align: 'right' });
    const change = r.net - r.before.net;
    pdf.text(signed(change), R - 20, 200, { size: 14, bold: true, color: change < 0 ? BAD : OK, align: 'right' });
    pdf.text(`${ksh(Math.abs(r.before.net))} ${r.before.net < 0 ? 'loss' : 'profit'} in ${r.before.month}`, R - 20, 216, { size: 9.5, color: MUTED, align: 'right' });
  }
  y = 242;

  // 1. Where the money from sales went: one bar in up to three parts, each named with its amount and share.
  const parts = [
    { label: 'Buying price of goods', value: r.cost, color: GOODS },
    { label: 'Business costs', value: r.expenses, color: COSTS },
    ...(loss ? [] : [{ label: 'Profit after costs', value: r.net, color: PROFIT }]),
  ].filter((p) => p.value > 0);
  const whole = parts.reduce((a, p) => a + p.value, 0);
  if (whole > 0) {
    chartTitle('Where the money from sales went');
    const h = 16;
    const gap = 2;
    let x = L;
    parts.forEach((p, i) => {
      const first = i === 0;
      const last = i === parts.length - 1;
      const w = (p.value / whole) * (R - L) - (last ? 0 : gap);
      if (first && last) pdf.box(x, y, w, h, p.color, 4);
      else if (first || last) {
        pdf.box(x, y, w, h, p.color, Math.min(4, w / 2));
        if (w > 4) pdf.box(first ? x + 4 : x, y, w - 4, h, p.color); // square the inner end
      } else pdf.box(x, y, w, h, p.color);
      x += w + gap;
    });
    y += h + 20;
    const shown = loss ? [...parts, { label: 'Loss after costs', value: -r.net, color: '' }] : parts;
    const col = (R - L) / 3;
    shown.forEach((p, i) => {
      const x0 = L + i * col + 13;
      if (p.color) pdf.circle(x0 - 9, y - 3.2, 4, p.color);
      pdf.text(p.label, x0, y, { size: 9, color: MUTED });
      pdf.text(ksh(p.value), x0, y + 15, { size: 11, bold: true, color: p.color ? INK : BAD });
      if (r.sales > 0) {
        pdf.text(`${Math.round((p.value / r.sales) * 100)}% of sales`, x0 + pdf.width(ksh(p.value), 11, true) + 5, y + 15, { size: 8.5, color: MUTED });
      }
    });
    y += 20;
  }

  // 2. Busiest days of the week: seven bars, each with its amount; the busiest in ink, the rest soft.
  if (r.weekdays.some((d) => d.average > 0)) {
    const max = Math.max(...r.weekdays.map((d) => d.average));
    const busiest = r.weekdays.findIndex((d) => d.average === max);
    chartTitle('Busiest days of the week', 'Average sales on each day');
    const h = 80;
    const base = y + 14 + h;
    const slot = (R - L) / 7;
    const w = 34;
    pdf.line(L, base, R, base, '#cfcde6', 0.6);
    r.weekdays.forEach((d, i) => {
      const cx = L + i * slot + slot / 2;
      const bh = (d.average / max) * h;
      const top = i === busiest;
      column(cx - w / 2, base - bh, w, bh, top ? INK : SALES_SOFT);
      pdf.text(ksh(d.average), cx, base - bh - 5, { size: 8, bold: top, color: top ? INK : MUTED, align: 'center' });
      pdf.text(d.day.slice(0, 3), cx, base + 14, { size: 8.5, bold: top, color: top ? INK : FAINT, align: 'center' });
    });
    y = base + 18;
  }

  // 3. Profit after costs, month by month: this month in full colour, the ones before it softer.
  if (r.recent.length > 1) {
    chartTitle('Profit after costs, month by month');
    const h = 88;
    const up = Math.max(0, ...r.recent.map((m) => m.net));
    const down = Math.max(0, ...r.recent.map((m) => -m.net));
    const scale = h / Math.max(1, up + down);
    const zero = y + 12 + up * scale;
    const slot = (R - L) / 6;
    const w = 34;
    // Fewer than six months sit in the middle rather than bunched at the left.
    const start = L + ((6 - r.recent.length) * slot) / 2;
    const centre = (i: number) => start + i * slot + slot / 2;
    pdf.line(L, zero, R, zero, '#cfcde6', 0.6);
    r.recent.forEach((m, i) => {
      const cx = centre(i);
      const bh = Math.abs(m.net) * scale;
      const fill = m.net < 0 ? (m.current ? BAD : LOSS_SOFT) : m.current ? PROFIT : PROFIT_SOFT;
      if (m.net >= 0) column(cx - w / 2, zero - bh, w, bh, fill, true);
      else column(cx - w / 2, zero, w, bh, fill, false);
      const labelY = m.net >= 0 ? zero - bh - 5 : zero + bh + 11;
      pdf.text(money(m.net), cx, labelY, { size: 8, bold: m.current, color: m.current ? INK : MUTED, align: 'center' });
    });
    const below = zero + down * scale + (down > 0 ? 14 : 0) + 14;
    r.recent.forEach((m, i) => {
      const cx = centre(i);
      const name = m.current && r.live ? `${m.label}, so far` : m.label;
      pdf.text(name, cx, below, { size: 8.5, bold: m.current, color: m.current ? INK : FAINT, align: 'center' });
    });
    y = below + 4;
  }

  /* ---- the details ---- */

  pdf.addPage();
  y = 34;

  section('Summary', 8);
  row([['Sales', L, 'left'], [ksh(r.sales), R, 'right']]);
  if (r.before && r.before.sales > 0) {
    const pct = Math.round(((r.sales - r.before.sales) / r.before.sales) * 100);
    row([[`Sales against ${r.before.month}`, L, 'left'], [`${pct >= 0 ? '+' : '−'}${Math.abs(pct)}%`, R, 'right', { color: pct < 0 ? BAD : OK }]]);
  }
  row([['Items sold', L, 'left'], [fmt(r.items), R, 'right']]);
  row([['Website and WhatsApp orders', L, 'left'], [fmt(r.orders), R, 'right']]);
  row([['What the goods cost (buying price)', L, 'left'], [ksh(r.cost), R, 'right']]);
  row([[`Profit on sales (${r.margin.toFixed(1)}% margin)`, L, 'left'], [ksh(r.profit), R, 'right']]);
  row([['Business costs', L, 'left'], [ksh(r.expenses), R, 'right']]);
  row([
    [loss ? 'Loss after costs' : 'Profit after costs', L, 'left', { bold: true }],
    [ksh(Math.abs(r.net)), R, 'right', { bold: true, color: loss ? BAD : OK }],
  ]);

  // Bars beside the amounts, so the biggest stand out at once. A note (like "251 items") gets its own column.
  const barRows = (items: { label: string; value: number; note?: string }[], color: string) => {
    const max = Math.max(1, ...items.map((i) => i.value));
    const bx = L + 150;
    const span = R - (items.some((i) => i.note) ? 160 : 90) - bx;
    for (const it of items) {
      room(ROW);
      pdf.text(it.label, L, y + 14, { size: 10, maxWidth: 140 });
      hbar(bx, y + 7, Math.max(2, (it.value / max) * span), 9, color);
      if (it.note) pdf.text(it.note, R - 84, y + 14, { size: 9, color: MUTED, align: 'right' });
      pdf.text(ksh(it.value), R, y + 14, { size: 10, align: 'right' });
      y += ROW;
    }
  };

  // Sales first, then costs, so a long list of costs runs on at the end.
  if (r.channels.length) {
    section('Where sales came from', r.channels.length);
    y += 4;
    barRows(r.channels.map((c) => ({ label: c.label, value: c.sales, note: `${fmt(c.items)} ${c.items === 1 ? 'item' : 'items'}` })), SALES);
  }

  if (r.best.length) {
    section('Best sellers', r.best.length + 1);
    row([
      ['Item', L, 'left', { color: FAINT }],
      ['Sold', L + 320, 'right', { color: FAINT }],
      ['Sales', L + 410, 'right', { color: FAINT }],
      ['Profit', R, 'right', { color: FAINT }],
    ]);
    for (const b of r.best) {
      row([
        [b.name, L, 'left', { maxWidth: 260 }],
        [fmt(b.qty), L + 320, 'right'],
        [ksh(b.sales), L + 410, 'right'],
        [ksh(b.profit), R, 'right'],
      ]);
    }
  }

  if (r.byKind.length) {
    section('Costs by type', r.byKind.length);
    y += 4;
    barRows(r.byKind.map((k) => ({ label: costLabel(k.kind), value: k.total })), COSTS);
  }

  if (r.costs.length) {
    section('Every cost', r.costs.length);
    for (const c of r.costs) {
      row([[c.name, L, 'left', { maxWidth: 270 }], [c.when, L + 410, 'right', { color: MUTED }], [ksh(c.total), R, 'right']]);
    }
  }

  // Footers, now that the number of pages is known.
  const made = `${now.getDate()} ${SHORT_MONTH[now.getMonth()]} ${now.getFullYear()}`;
  for (let i = 0; i < pdf.pageCount; i++) {
    pdf.onPage(i, () => {
      pdf.text(`${SHOP.name} · ${r.month} ${r.year} report · made ${made}`, L, PAGE_H - 34, { size: 8.5, color: FAINT });
      pdf.text(`Page ${i + 1} of ${pdf.pageCount}`, R, PAGE_H - 34, { size: 8.5, color: FAINT, align: 'right' });
    });
  }

  return pdf.blob(`${SHOP.name}: ${r.month} ${r.year} report`);
}

/** Builds the month's report and saves it to the phone or computer as a PDF. Returns the month's name. */
export function downloadMonthReport(key: string, sales: Sale[], expenses: Expense[], orders: Order[]): string {
  const r = buildMonthReport(key, sales, expenses, orders);
  const blob = reportPdf(r);
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `${SHOP.name.replace(/\s+/g, '-')}-${r.month}-${r.year}.pdf`;
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 30_000);
  return r.month;
}
