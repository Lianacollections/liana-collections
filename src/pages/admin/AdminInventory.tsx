import { useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { AddItemSheet } from '../../components/admin/AddItemSheet';
import { KitSheet } from '../../components/admin/KitSheet';
import { LogSaleSheet } from '../../components/admin/LogSaleSheet';
import { PageHead } from '../../components/admin/AdminLayout';
import { ProductSheet } from '../../components/admin/ProductSheet';
import { Icon } from '../../components/Icon';
import { ProductImage } from '../../components/ProductImage';
import { Segmented } from '../../components/Segmented';
import { dayLabel, fmt, ksh, MONTHS_LONG, timeLabel } from '../../lib/format';
import { dayKey, isLow, monthlyReport, saleProfit, saleTotal, stockTotals } from '../../lib/reports';
import { recordSale, undoSale, useData } from '../../lib/store';
import { toast } from '../../lib/toast';
import type { Product, Sale } from '../../lib/types';

interface SalesDay {
  key: string;
  label: string;
  total: number;
  items: number;
  profit: number;
  sales: Sale[];
}

/**
 * The sales history, a day at a time, newest first, going back `span` days. Today is always there, even before
 * its first sale, so she can see at once how the day is going.
 */
function salesByDay(sales: Sale[], now: Date, span: number): SalesDay[] {
  const today = dayKey(now);
  const from = dayKey(new Date(now.getFullYear(), now.getMonth(), now.getDate() - (span - 1)));
  const days = new Map<string, SalesDay>([[today, { key: today, label: 'Today', total: 0, items: 0, profit: 0, sales: [] }]]);
  for (const s of sales) {
    const key = dayKey(new Date(s.at));
    if (key < from || key > today) continue;
    let d = days.get(key);
    if (!d) {
      const plain = dayLabel(s.at, now);
      const weekday = new Date(s.at).toLocaleDateString('en-GB', { weekday: 'short' });
      d = { key, label: plain === 'Yesterday' ? plain : `${weekday} ${plain}`, total: 0, items: 0, profit: 0, sales: [] };
      days.set(key, d);
    }
    d.total += saleTotal(s);
    d.items += s.qty;
    d.profit += saleProfit(s);
    d.sales.push(s);
  }
  for (const d of days.values()) d.sales.sort((a, b) => b.at.localeCompare(a.at));
  return [...days.values()].sort((a, b) => b.key.localeCompare(a.key));
}

// Profit by month lives on the Money page now, where rent and other costs are taken off too.
type Tab = 'stock' | 'kits' | 'sales';
type Show = 'all' | 'offer' | 'low' | 'hidden';
const signed = (n: number) => `${n < 0 ? '-' : ''}${fmt(Math.abs(n))}`;
const onOffer = (p: Product) => !!p.wasPrice && p.wasPrice > p.price;

function stockNote(p: Product): { text: string; cls: string } {
  if (!p.active && p.images.length === 0) return { text: 'Hidden until it has a photo', cls: 'text-muted-3' };
  if (!p.active) return { text: 'Hidden from the shop', cls: 'text-muted-3' };
  if (p.stock === 0) return { text: 'Sold out', cls: 'text-bad-ink' };
  if (isLow(p)) return { text: `Only ${p.stock} left`, cls: 'text-bad-ink' };
  return { text: `${p.stock} in stock`, cls: 'text-muted-2' };
}

/** What the customer sees on the card, so she can check it from the list. */
function tags(p: Product, featured: boolean): string[] {
  const t: string[] = [];
  if (onOffer(p)) t.push(`${Math.round(((p.wasPrice! - p.price) / p.wasPrice!) * 100)}% off`);
  if (p.badge) t.push(p.badge === 'Bestseller' ? 'Best' : p.badge);
  if (featured) t.push('On banner');
  return t;
}

/** One tap for the usual walk-in sale: one piece at today's price. Undo is on the notice, in case of a slip. */
function quickSell(p: Product) {
  const sale = recordSale({ productId: p.id, qty: 1, price: p.price });
  if (!sale) return;
  toast(`Sold 1 ${p.name}`, {
    detail: `You made KSh ${signed(saleProfit(sale))} · ${p.stock - 1} left`,
    image: p.images[0],
    action: { label: 'Undo', onClick: () => undoSale(sale.id) },
  });
}

/**
 * Lists are for reading; "Sold" records a sale in one tap and tapping a row opens the product to edit it.
 * The month's profit is the number she cares about, so it is the one big figure.
 */
export default function AdminInventory() {
  const { products, sales, kits, banner, expenses } = useData();
  // The Dashboard's sales card opens this page straight on Sales.
  const [params] = useSearchParams();
  const [tab, setTab] = useState<Tab>(params.get('tab') === 'sales' ? 'sales' : 'stock');
  const [kitOpen, setKitOpen] = useState<string | null>(null); // kit id, or 'new'
  const [openId, setOpenId] = useState<string | null>(null);
  const [adding, setAdding] = useState(false);
  const [logging, setLogging] = useState(false);
  const [search, setSearch] = useState('');
  const [show, setShow] = useState<Show>('all');
  const now = useMemo(() => new Date(), []);

  const month = useMemo(() => monthlyReport(sales, 1, now, expenses)[0], [sales, now, expenses]);
  const stock = useMemo(() => stockTotals(products), [products]);
  // The history goes back 30 days at a time, as far as she wants to look.
  const [span, setSpan] = useState(30);
  const days = useMemo(() => salesByDay(sales, now, span), [sales, now, span]);
  const oldestShown = dayKey(new Date(now.getFullYear(), now.getMonth(), now.getDate() - (span - 1)));
  /** The newest day before the ones shown that has a sale, if any. */
  const nextOlder = useMemo(() => {
    let best = '';
    for (const s of sales) {
      const k = dayKey(new Date(s.at));
      if (k < oldestShown && k > best) best = k;
    }
    return best || null;
  }, [sales, oldestShown]);
  // 30 more days, and always far enough to reach the next day that had sales, so a quiet spell never looks empty.
  const showEarlier = () => {
    if (!nextOlder) return;
    const back = Math.round((new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime() - new Date(`${nextOlder}T00:00:00`).getTime()) / 86_400_000) + 1;
    setSpan((n) => Math.max(n + 30, back));
  };
  const [openDays, setOpenDays] = useState<Set<string>>(() => new Set([dayKey(now)]));
  const toggleDay = (key: string) =>
    setOpenDays((was) => {
      const next = new Set(was);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });
  const featured = new Set(banner.filter((s) => s.kind === 'product' && s.active).map((s) => s.productId));

  const counts: Record<Show, number> = {
    all: products.length,
    offer: products.filter(onOffer).length,
    low: products.filter((p) => p.stock === 0 || isLow(p)).length,
    hidden: products.filter((p) => !p.active).length,
  };
  const SHOWS: { id: Show; label: string }[] = [
    { id: 'all', label: 'All' },
    { id: 'offer', label: 'On offer' },
    { id: 'low', label: 'Low or sold out' },
    { id: 'hidden', label: 'Hidden' },
  ];

  const q = search.trim().toLowerCase();
  // Problems first: sold out and low stock float to the top so they get seen.
  const rows = products
    .filter((p) => !q || p.name.toLowerCase().includes(q))
    .filter((p) => (show === 'offer' ? onOffer(p) : show === 'low' ? p.stock === 0 || isLow(p) : show === 'hidden' ? !p.active : true))
    .slice()
    .sort((a, b) => Number(!(a.stock === 0 || isLow(a))) - Number(!(b.stock === 0 || isLow(b))) || a.rank - b.rank);

  return (
    <>
      <PageHead title="Inventory">
        <button type="button" onClick={() => setAdding(true)} className="flex shrink-0 items-center gap-1.5 rounded-full bg-ink py-2 pl-3 pr-4 text-xs font-bold text-white hover:bg-ink-2">
          <Icon name="plus" size={14} stroke={2.4} /> Add item
        </button>
      </PageHead>

      <div className="mx-auto w-full max-w-3xl px-[18px] py-5 lg:px-10 lg:py-8">
        <div className={`rounded-[20px] p-5 lg:p-7 ${month.profit < 0 ? 'bg-bad-tint text-bad-ink' : 'bg-ok-tint text-ok-ink'}`}>
          <div className="text-xs font-bold">{month.profit < 0 ? 'Loss' : 'Profit'} on sales in {MONTHS_LONG[now.getMonth()]} so far</div>
          <div className="mt-1 text-[32px] font-extrabold leading-none tracking-tight lg:text-[40px]">KSh {signed(month.profit)}</div>
          <div className="mt-3 text-xs font-semibold text-ink/70">
            {ksh(month.sales)} in sales · {fmt(month.items)} items · {month.margin.toFixed(1)}% margin
          </div>
          {/* Before rent and the other costs; the profit after them is on the Money page. */}
          <Link to="/admin/money" className="mt-3 flex items-center justify-between gap-3 border-t border-current/15 pt-3 text-xs font-bold">
            <span>
              {month.net < 0 ? 'Loss' : 'Profit'} after rent and other costs: KSh {fmt(Math.abs(month.net))}
            </span>
            <Icon name="chevronRight" size={14} stroke={2.2} />
          </Link>
        </div>
        <p className="mt-3 text-xs text-muted-2">
          On the shelf: {ksh(stock.atCost)} at buying price, {ksh(stock.profit)} profit if it all sells.
        </p>

        <div className="mt-6">
          <Segmented
            label="View"
            value={tab}
            onChange={setTab}
            options={[
              { id: 'stock', label: 'Stock' },
              { id: 'kits', label: 'Kits' },
              { id: 'sales', label: 'Sales' },
            ]}
          />
        </div>

        {tab === 'stock' ? (
          <section className="mt-4">
            {products.length > 8 ? (
              <label className="mb-2 flex items-center gap-2 rounded-full bg-white px-4 shadow-card-sm focus-within:shadow-[0_0_0_1.5px_var(--color-brand)]">
                <Icon name="search" size={15} className="text-muted-2" />
                <input type="search" value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search" aria-label="Search products" className="min-w-0 flex-1 bg-transparent py-2.5 text-[13px] outline-none" />
              </label>
            ) : null}
            <div className="scroll-x -mx-[18px] flex gap-1.5 px-[18px] pb-1 lg:mx-0 lg:px-0" role="group" aria-label="Show">
              {SHOWS.map((s) => (
                <button
                  key={s.id}
                  type="button"
                  aria-pressed={show === s.id}
                  onClick={() => setShow(s.id)}
                  className={`shrink-0 whitespace-nowrap rounded-full px-3 py-1.5 text-xs font-bold ${show === s.id ? 'bg-ink text-white' : 'text-muted'}`}
                >
                  {s.label}
                  {s.id !== 'all' && counts[s.id] > 0 ? <span className={show === s.id ? 'text-white/60' : 'text-muted-3'}> {counts[s.id]}</span> : null}
                </button>
              ))}
            </div>
            <div className="divide-y divide-line">
              {rows.map((p) => {
                const note = stockNote(p);
                const each = p.price - p.cost;
                const t = tags(p, featured.has(p.id));
                return (
                  <div key={p.id} className="flex items-center gap-3 py-3">
                    <button type="button" onClick={() => setOpenId(p.id)} className="flex min-w-0 grow items-center gap-3 text-left">
                      <ProductImage images={p.images} name={p.name} className="h-11 w-11 shrink-0 rounded-xl" iconSize={15} />
                      <span className="min-w-0 grow">
                        <span className="block truncate text-[13px] font-semibold">{p.name}</span>
                        <span className="block truncate text-xs">
                          <span className={note.cls}>{note.text}</span>
                          {t.length ? <span className="text-accent"> · {t.join(' · ')}</span> : null}
                        </span>
                      </span>
                      <span className="shrink-0 text-right">
                        <span className="block text-[13px] font-bold">{ksh(p.price)}</span>
                        <span className={`block text-xs ${each < 0 ? 'text-bad-ink' : 'text-ok-ink'}`}>{signed(each)} profit</span>
                      </span>
                    </button>
                    <button
                      type="button"
                      onClick={() => quickSell(p)}
                      disabled={p.stock === 0}
                      aria-label={`Sold one ${p.name}`}
                      className="shrink-0 rounded-full bg-white px-3.5 py-2 text-xs font-bold shadow-card-sm disabled:bg-transparent disabled:text-muted-3 disabled:shadow-none"
                    >
                      Sold
                    </button>
                  </div>
                );
              })}
              {rows.length === 0 ? (
                <p className="py-10 text-center text-[13px] text-muted-2">{q ? `Nothing called “${search}”.` : 'Nothing here right now.'}</p>
              ) : null}
            </div>
          </section>
        ) : null}

        {tab === 'kits' ? (
          <section className="mt-4">
            <div className="divide-y divide-line">
              {kits.map((k) => {
                const items = k.productIds.map((id) => products.find((p) => p.id === id)).filter((p): p is Product => !!p);
                const full = items.reduce((a, p) => a + p.price, 0);
                const profit = k.price - items.reduce((a, p) => a + p.cost, 0);
                const paused = items.some((p) => p.stock <= 0 || !p.active);
                return (
                  <button key={k.id} type="button" onClick={() => setKitOpen(k.id)} className="flex w-full items-center gap-3 py-3 text-left">
                    <span className="flex shrink-0 -space-x-3">
                      {items.slice(0, 3).map((p) => (
                        <ProductImage key={p.id} images={p.images} name={p.name} className="h-11 w-11 rounded-xl ring-2 ring-cream" iconSize={14} />
                      ))}
                    </span>
                    <span className="min-w-0 grow">
                      <span className="block truncate text-[13px] font-semibold">{k.name}</span>
                      <span className={`block text-xs ${!k.active ? 'text-muted-3' : paused ? 'text-accent' : 'text-muted-2'}`}>
                        {!k.active ? 'Hidden from the shop' : paused ? 'Paused: an item is sold out' : `${items.length} items, saves ${ksh(full - k.price)}`}
                      </span>
                    </span>
                    <span className="shrink-0 text-right">
                      <span className="block text-[13px] font-bold">{ksh(k.price)}</span>
                      <span className={`block text-xs ${profit < 0 ? 'text-bad-ink' : 'text-ok-ink'}`}>{signed(profit)} profit</span>
                    </span>
                  </button>
                );
              })}
            </div>
            {kits.length === 0 ? <p className="py-6 text-[13px] text-muted-2">No kits yet.</p> : null}
            <button type="button" onClick={() => setKitOpen('new')} className="mt-3 flex items-center gap-1.5 text-[13px] font-bold text-accent">
              <Icon name="plus" size={14} stroke={2.4} /> New kit
            </button>
          </section>
        ) : null}

        {tab === 'sales' ? (
          // A day at a time: each day's total, and what sold when she opens it. Today starts open.
          <>
            <div className="mt-4 flex justify-end">
              <button type="button" onClick={() => setLogging(true)} className="flex items-center gap-1 rounded-full bg-ink px-3 py-1.5 text-xs font-bold text-white">
                <Icon name="plus" size={12} stroke={2.6} /> Log sale
              </button>
            </div>
            <section className="mt-1 divide-y divide-line">
              {days.map((d) => {
                const open = openDays.has(d.key);
                return (
                  <div key={d.key}>
                    <button
                      type="button"
                      aria-expanded={open}
                      onClick={() => toggleDay(d.key)}
                      disabled={d.sales.length === 0}
                      className="flex w-full items-center gap-3 py-3.5 text-left"
                    >
                      <span className="min-w-0 grow">
                        <span className="block text-[13px] font-bold">{d.label}</span>
                        <span className="block text-xs text-muted-2">
                          {d.sales.length === 0
                            ? 'No sales yet'
                            : `${fmt(d.items)} ${d.items === 1 ? 'item' : 'items'} · ${signed(d.profit)} profit on sales`}
                        </span>
                      </span>
                      <span className="shrink-0 text-[15px] font-extrabold tabular-nums">{ksh(d.total)}</span>
                      {d.sales.length ? (
                        <Icon name="chevronDown" size={16} stroke={2.2} className={`shrink-0 text-muted-3 transition-transform duration-200 ${open ? 'rotate-180' : ''}`} />
                      ) : (
                        <span className="w-4 shrink-0" />
                      )}
                    </button>
                    {open && d.sales.length ? (
                      <div className="mb-3 divide-y divide-line rounded-2xl bg-white px-4 shadow-card-sm">
                        {d.sales.map((s) => {
                          const pr = saleProfit(s);
                          return (
                            <div key={s.id} className="flex items-center gap-3 py-2.5">
                              <div className="min-w-0 grow">
                                <div className="truncate text-[13px] font-semibold">{s.name}</div>
                                <div className="text-xs text-muted-2">
                                  {timeLabel(s.at)} · {s.qty} × {ksh(s.price)}
                                </div>
                              </div>
                              <div className="shrink-0 text-right">
                                <div className="text-[13px] font-bold tabular-nums">{fmt(saleTotal(s))}</div>
                                <div className={`text-xs tabular-nums ${pr < 0 ? 'text-bad-ink' : 'text-ok-ink'}`}>{signed(pr)} profit</div>
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    ) : null}
                  </div>
                );
              })}
              {nextOlder ? (
                <button type="button" onClick={showEarlier} className="w-full py-4 text-center text-[13px] font-bold text-accent">
                  Show earlier days
                </button>
              ) : null}
            </section>
          </>
        ) : null}

      </div>

      {openId ? <ProductSheet key={openId} productId={openId} onClose={() => setOpenId(null)} /> : null}
      {kitOpen ? <KitSheet key={kitOpen} kitId={kitOpen} onClose={() => setKitOpen(null)} /> : null}
      {logging ? <LogSaleSheet onClose={() => setLogging(false)} /> : null}
      {adding ? (
        <AddItemSheet
          onClose={() => setAdding(false)}
          onAdded={(id, needsPhoto) => {
            setTab('stock');
            setSearch('');
            setShow('all');
            // Added without a photo: open it once the add sheet has gone, so a photo is the obvious next step.
            if (needsPhoto) window.setTimeout(() => setOpenId(id), 280);
          }}
        />
      ) : null}
    </>
  );
}
