import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { BarList, ColumnChart, TableView } from '../../components/admin/Charts';
import { PageHead } from '../../components/admin/AdminLayout';
import { LogSaleSheet } from '../../components/admin/LogSaleSheet';
import { OwnerApp, useOwnerAppReady } from '../../components/admin/OwnerApp';
import { Icon, type IconName } from '../../components/Icon';
import { ProductImage } from '../../components/ProductImage';
import { Segmented } from '../../components/Segmented';
import { loadSiteStats, SOURCE_NAME, type SiteStats } from '../../lib/analytics';
import { PAY_ONLINE } from '../../lib/config';
import { fmt, ksh, MONTHS_LONG } from '../../lib/format';
import { dayKey, dayReport, isLow, monthlyReport, saleTotal, stockTotals } from '../../lib/reports';
import { downloadReport } from '../../lib/reportDownload';
import { adminSignOut } from '../../lib/session';
import { useData } from '../../lib/store';
import { toast } from '../../lib/toast';

const LINKS: { from: string; label: string; icon: IconName; where: string }[] = [
  { from: 'tiktok', label: 'TikTok', icon: 'tiktok', where: 'your TikTok bio' },
  { from: 'instagram', label: 'Instagram', icon: 'instagram', where: 'your Instagram bio' },
  { from: 'whatsapp', label: 'WhatsApp', icon: 'whatsapp', where: 'your WhatsApp status or business profile' },
];

/**
 * Her shop link for each app, ready to paste: the shop address plus /tiktok, /instagram or /whatsapp. That ending tells
 * the "Where visitors come from" chart which app a visit came from (TikTok and Instagram hide it otherwise), then the
 * shop opens on its home page (lib/analytics.ts, takeShortLink).
 */
function ShopLinks() {
  const copy = async (l: (typeof LINKS)[number]) => {
    const url = `${location.origin}/${l.from}`;
    try {
      await navigator.clipboard.writeText(url);
      toast(`${l.label} link copied. Paste it in ${l.where}.`);
    } catch {
      toast(`Couldn't copy. Your ${l.label} link is ${url}`);
    }
  };
  return (
    <div className="mt-4 border-t border-line pt-4">
      <div className="text-xs font-semibold text-muted-2">Links for your bios</div>
      <div className="mt-2.5 flex flex-wrap gap-2">
        {LINKS.map((l) => (
          <button key={l.from} type="button" onClick={() => void copy(l)} className="flex items-center gap-1.5 rounded-full bg-cream px-3.5 py-2 text-xs font-bold text-ink hover:bg-tint">
            <Icon name={l.icon} size={14} stroke={2} /> Copy {l.label} link
          </button>
        ))}
      </div>
    </div>
  );
}

const DAY_SHORT = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const MONTH_SHORT = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

/** A change against an earlier period, in a small white pill: green and pointing up, or red and pointing down. */
function Change({ pct, against }: { pct: number; against: string }) {
  return (
    <span className={`flex items-center gap-1 rounded-full bg-white/85 px-2 py-0.5 text-xs font-semibold ${pct >= 0 ? 'text-ok-ink' : 'text-bad-ink'}`}>
      <Icon name="chevronDown" size={13} stroke={2.6} className={pct >= 0 ? 'rotate-180' : ''} />
      {pct >= 0 ? '+' : ''}
      {pct}% {against}
    </span>
  );
}

/** A plain number with a label: the dashboard's supporting figures. With `to`, the whole tile is a link. */
function Tile({ label, value, tone, to }: { label: string; value: string; tone?: 'good' | 'bad'; to?: string }) {
  const inner = (
    <>
      <div className="text-xs font-semibold text-muted-2">{label}</div>
      <div className={`mt-1 text-[22px] font-extrabold leading-tight tracking-tight ${tone === 'good' ? 'text-ok-ink' : tone === 'bad' ? 'text-bad-ink' : ''}`}>{value}</div>
    </>
  );
  const box = 'block rounded-2xl bg-white p-4 shadow-card-sm';
  return to ? <Link to={to} className={box}>{inner}</Link> : <div className={box}>{inner}</div>;
}

/**
 * The owner's first screen. Money first (sales this month, in one big figure), then what needs her,
 * then how the shop is doing online: visitors by day, the most viewed products and where people come from.
 */
export default function AdminDashboard() {
  const { products, sales, orders, chats, expenses } = useData();
  const now = useMemo(() => new Date(), []);
  const [month, lastMonth] = useMemo(() => monthlyReport(sales, 2, now, expenses), [sales, now, expenses]);
  // In a month's first week, last month's report waits here (once there was anything in it). Any month's is on Money.
  const reportDue = now.getDate() <= 7 && (lastMonth.sales > 0 || lastMonth.expenses > 0);
  // Rent and the other costs come out of profit, so "profit" here is always after costs (see Money).
  const day = useMemo(() => dayReport(sales, expenses, now), [sales, expenses, now]);
  const stock = useMemo(() => stockTotals(products), [products]);
  const ready = useOwnerAppReady();
  const [logging, setLogging] = useState(false);

  // Sales so far this month against the same days of last month, so a half-month isn't compared with a whole one.
  const lastSoFar = useMemo(() => {
    const from = new Date(now.getFullYear(), now.getMonth() - 1, 1);
    const to = new Date(now.getFullYear(), now.getMonth() - 1, now.getDate(), now.getHours(), now.getMinutes());
    return sales.filter((s) => { const t = new Date(s.at); return t >= from && t <= to; }).reduce((a, s) => a + saleTotal(s), 0);
  }, [sales, now]);
  const change = lastSoFar > 0 ? Math.round(((month.sales - lastSoFar) / lastSoFar) * 100) : null;
  const lastMonthName = MONTHS_LONG[(now.getMonth() + 11) % 12];

  // Today: sales, items and orders so far, against the same weekday last week up to the same time of day,
  // so a morning isn't compared with a whole day.
  const today = useMemo(() => {
    const key = dayKey(now);
    const mine = sales.filter((s) => dayKey(new Date(s.at)) === key);
    const start = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    const weekAgo = new Date(now.getFullYear(), now.getMonth(), now.getDate() - 7);
    const weekAgoNow = new Date(weekAgo.getTime() + (now.getTime() - start.getTime()));
    const before = sales.filter((s) => { const t = new Date(s.at); return t >= weekAgo && t <= weekAgoNow; }).reduce((a, s) => a + saleTotal(s), 0);
    const total = mine.reduce((a, s) => a + saleTotal(s), 0);
    return {
      total,
      items: mine.reduce((a, s) => a + s.qty, 0),
      orders: orders.filter((o) => o.status !== 'cancelled' && dayKey(new Date(o.at)) === key).length,
      change: before > 0 ? Math.round(((total - before) / before) * 100) : null,
      weekday: now.toLocaleDateString('en-GB', { weekday: 'long' }),
    };
  }, [sales, orders, now]);

  const toCheck = orders.filter((o) => o.status === 'pending' && o.paymentRef).length;
  // With paying on the site off, every open order (WhatsApp or website chat) is waiting for her to confirm it.
  const fresh = orders.filter((o) => o.status === 'pending' && !o.paymentRef && (o.channel === 'whatsapp' || !PAY_ONLINE)).length;
  const toSend = orders.filter((o) => o.status === 'paid').length;
  const waiting = chats.filter((c) => c.unreadOwner > 0 || c.messages.every((m) => m.from === 'customer')).length;
  const low = products.filter((p) => p.active && (p.stock === 0 || isLow(p)));
  const todo = [
    toCheck > 0 && { to: '/admin/orders', text: `${toCheck} ${toCheck === 1 ? 'payment' : 'payments'} to check in the bank` },
    fresh > 0 && { to: '/admin/orders', text: `${fresh} new ${fresh === 1 ? 'order' : 'orders'} to confirm` },
    toSend > 0 && { to: '/admin/orders', text: `${toSend} paid ${toSend === 1 ? 'order' : 'orders'} to deliver` },
    waiting > 0 && { to: '/admin/chats', text: `${waiting} ${waiting === 1 ? 'chat' : 'chats'} waiting for your reply` },
    low.length > 0 && { to: '/admin/inventory', text: `${low.length} ${low.length === 1 ? 'product' : 'products'} low or sold out`, warn: true },
  ].filter(Boolean) as { to: string; text: string; warn?: boolean }[];

  /* ---- the shop online: one period control scopes everything in that section ---- */
  const [range, setRange] = useState<'7' | '30'>('7');
  const [stats, setStats] = useState<SiteStats | null>(null);
  const [loading, setLoading] = useState(true);
  const [failed, setFailed] = useState(false);
  const ids = useMemo(() => products.filter((p) => p.active).sort((a, b) => a.rank - b.rank).map((p) => p.id).join(','), [products]);
  useEffect(() => {
    let on = true;
    setLoading(true);
    setFailed(false);
    loadSiteStats(Number(range), ids ? ids.split(',') : [])
      .then((s) => on && setStats(s), () => on && setFailed(true))
      .finally(() => on && setLoading(false));
    return () => {
      on = false;
    };
  }, [range, ids]);

  const byId = new Map(products.map((p) => [p.id, p]));
  const carts = stats?.products.reduce((a, p) => a + p.carts, 0) ?? 0;
  const columns = (stats?.days ?? []).map((d) => {
    const t = new Date(`${d.day}T12:00:00`);
    const label = `${t.getDate()} ${MONTH_SHORT[t.getMonth()]}`;
    return { key: d.day, label, value: d.visitors, detail: `${DAY_SHORT[t.getDay()]} ${label} · ${fmt(d.views)} page views` };
  });
  const viewed = (stats?.products ?? []).filter((r) => byId.has(r.productId)).slice(0, 5);
  const sourceTotal = Math.max(1, (stats?.sources ?? []).reduce((a, s) => a + s.visitors, 0));
  const share = (v: number) => `${Math.round((v / sourceTotal) * 100)}%`;
  const sectionTitle = 'text-[13px] font-extrabold';
  const card = 'rounded-2xl bg-white p-4 shadow-card-sm';

  return (
    <>
      <PageHead title="Dashboard">
        <button type="button" onClick={adminSignOut} className="text-xs font-semibold text-muted-2 lg:hidden">Sign out</button>
      </PageHead>
      <div className="mx-auto flex w-full max-w-3xl flex-col gap-6 px-[18px] py-5 lg:px-10 lg:py-8">
        {/* The big figure is today's sales, the one she checks through the day; the month so far sits under it. */}
        {/* The whole card opens the sales history; the Log sale button sits above that link. */}
        <div className="relative rounded-[24px] bg-sun p-5 lg:p-7">
          <Link to="/admin/inventory?tab=sales" aria-label="Sales history" className="absolute inset-0 rounded-[24px]" />
          <div className="flex items-center justify-between gap-3">
            <div className="text-xs font-bold text-badge-ink">Sales today</div>
            <button
              type="button"
              onClick={() => setLogging(true)}
              className="relative z-10 -my-1 flex items-center gap-1 rounded-full bg-ink px-3 py-1.5 text-xs font-bold text-white"
            >
              <Icon name="plus" size={12} stroke={2.6} /> Log sale
            </button>
          </div>
          <div className="mt-1 text-[40px] font-extrabold leading-none tracking-tight lg:text-[52px]">{ksh(today.total)}</div>
          <div className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs font-semibold text-badge-ink">
            {today.change !== null ? <Change pct={today.change} against={`on last ${today.weekday} by this time`} /> : null}
            <span>
              {fmt(today.items)} {today.items === 1 ? 'item' : 'items'} sold · {fmt(today.orders)} {today.orders === 1 ? 'order' : 'orders'}
            </span>
          </div>
          <div className="mt-4 border-t border-badge-ink/15 pt-3.5">
            <div className="flex items-baseline justify-between gap-3">
              <span className="text-xs font-bold text-badge-ink">{MONTHS_LONG[now.getMonth()]} so far</span>
              <span className="text-lg font-extrabold tracking-tight">{ksh(month.sales)}</span>
            </div>
            {change !== null ? (
              <div className="mt-1.5 flex">
                <Change pct={change} against={`on the same days of ${lastMonthName}`} />
              </div>
            ) : null}
          </div>
        </div>

        <div className="grid grid-cols-2 gap-3">
          <Tile
            to="/admin/money"
            label={month.net < 0 ? 'Loss this month' : 'Profit this month'}
            value={ksh(Math.abs(month.net))}
            tone={month.net < 0 ? 'bad' : 'good'}
          />
          <Tile
            to="/admin/money"
            label={day.net < 0 ? 'Loss today' : 'Profit today'}
            value={ksh(Math.abs(day.net))}
            tone={day.net < 0 ? 'bad' : 'good'}
          />
        </div>

        {reportDue ? (
          <button
            type="button"
            onClick={() => void downloadReport(lastMonth.key, sales, expenses, orders)}
            className="-mt-3 flex items-center justify-between gap-3 rounded-2xl bg-white p-4 text-left shadow-card-sm"
          >
            <span className="text-[13px] font-bold">{MONTHS_LONG[Number(lastMonth.key.slice(5, 7)) - 1]} report is ready</span>
            <span className="flex shrink-0 items-center gap-1.5 rounded-full bg-ink px-4 py-2 text-xs font-bold text-white">
              <Icon name="download" size={14} stroke={2.2} /> Download
            </span>
          </button>
        ) : null}

        {/* Until the app is installed with alerts on, setting that up sits near the top; after, it moves to the bottom. */}
        {ready ? null : <OwnerApp />}

        <section>
          <h2 className={`mb-2 ${sectionTitle}`}>Needs you</h2>
          {todo.length === 0 ? (
            <p className="text-[13px] text-muted-2">Nothing right now.</p>
          ) : (
            <div className="divide-y divide-line border-y border-line">
              {todo.map((t) => (
                <Link key={t.text} to={t.to} className={`flex items-center justify-between gap-3 py-3.5 text-[13px] font-semibold ${t.warn ? 'text-bad-ink' : ''}`}>
                  {t.text}
                  <Icon name="chevronRight" size={14} stroke={2.2} className="text-muted-3" />
                </Link>
              ))}
            </div>
          )}
        </section>

        <section className="flex flex-col gap-5">
          <div className="flex items-center justify-between gap-4">
            <h2 className={sectionTitle}>Your shop online</h2>
            <div className="w-44">
              <Segmented label="Period" value={range} onChange={setRange} options={[{ id: '7', label: '7 days' }, { id: '30', label: '30 days' }]} />
            </div>
          </div>

          {failed && !stats ? (
            <p className="text-[13px] text-muted-2">Visitor numbers couldn’t load. Check the connection and open the dashboard again.</p>
          ) : stats ? (
            <div className={`flex flex-col gap-5 transition-opacity duration-200 ${loading ? 'opacity-60' : ''}`}>
              {stats.sample ? (
                <p className="m-0 rounded-xl bg-tint px-3.5 py-2.5 text-xs text-muted">Sample numbers for the demo. Real visitors are counted once the shop is live.</p>
              ) : null}

              <div className="grid grid-cols-3 gap-3">
                <Tile label="Visitors" value={fmt(stats.visitors)} />
                <Tile label="Page views" value={fmt(stats.views)} />
                <Tile label="Cart adds" value={fmt(carts)} />
              </div>

              <div className={card}>
                <h3 className="m-0 mb-2 text-[13px] font-bold">Visitors each day</h3>
                {stats.visitors === 0 ? (
                  <p className="m-0 py-6 text-center text-[13px] text-muted-2">No visitors counted yet in this period.</p>
                ) : (
                  <>
                    <ColumnChart columns={columns} unit="visitors" />
                    <TableView head={["Day", "Visitors", "Page views"]} rows={columns.map((c, i) => [c.detail.split(' · ')[0], c.value, stats.days[i].views])} />
                  </>
                )}
              </div>

              <div className={card}>
                <h3 className="m-0 mb-4 text-[13px] font-bold">Most viewed products</h3>
                {viewed.length === 0 ? (
                  <p className="m-0 py-4 text-center text-[13px] text-muted-2">No product views yet in this period.</p>
                ) : (
                  <>
                    <BarList
                      unit="views"
                      rows={viewed.map((r) => {
                        const p = byId.get(r.productId)!;
                        return {
                          key: r.productId,
                          label: p.name,
                          value: r.views,
                          note: `${fmt(r.carts)} added to cart`,
                          lead: <ProductImage images={p.images} name={p.name} className="h-10 w-10 shrink-0 rounded-xl" iconSize={14} />,
                        };
                      })}
                    />
                    <TableView head={['Product', 'Views', 'Added to cart']} rows={viewed.map((r) => [byId.get(r.productId)!.name, r.views, r.carts])} />
                  </>
                )}
              </div>

              <div className={card}>
                <h3 className="m-0 mb-4 text-[13px] font-bold">Where visitors come from</h3>
                {stats.sources.length === 0 ? (
                  <p className="m-0 py-4 text-center text-[13px] text-muted-2">Nothing counted yet in this period.</p>
                ) : (
                  <>
                    <BarList unit="visitors" rows={stats.sources.map((s) => ({ key: s.source, label: SOURCE_NAME[s.source], value: s.visitors, note: share(s.visitors) }))} />
                    <TableView head={['From', 'Visitors', 'Share']} rows={stats.sources.map((s) => [SOURCE_NAME[s.source], s.visitors, share(s.visitors)])} />
                  </>
                )}
                <ShopLinks />
              </div>
            </div>
          ) : (
            <div className="h-40" aria-busy="true" />
          )}
        </section>

        <section className="grid grid-cols-2 gap-6 text-[13px]">
          <div>
            <div className="text-muted-2">Stock at buying price</div>
            <div className="mt-0.5 text-base font-extrabold">{ksh(stock.atCost)}</div>
          </div>
          <div>
            <div className="text-muted-2">Orders today</div>
            <div className="mt-0.5 text-base font-extrabold">{orders.filter((o) => new Date(o.at).toDateString() === now.toDateString()).length}</div>
          </div>
        </section>

        {ready ? <OwnerApp /> : null}
      </div>

      {logging ? <LogSaleSheet onClose={() => setLogging(false)} /> : null}
    </>
  );
}
