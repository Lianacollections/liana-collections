import { useMemo, useState, type ReactNode } from 'react';
import { PageHead } from '../../components/admin/AdminLayout';
import { Icon } from '../../components/Icon';
import { Segmented } from '../../components/Segmented';
import { Sheet } from '../../components/Sheet';
import { digits, fmt, ksh, MONTHS_LONG } from '../../lib/format';
import { COST_KINDS, costLabel, costName, costsInMonth, dayKey, dayReport, daysInMonth, monthlyReport, yearlyReport } from '../../lib/reports';
import { downloadReport } from '../../lib/reportDownload';
import { addExpense, removeExpense, stopCost, useData } from '../../lib/store';
import { toast } from '../../lib/toast';
import type { CostKind, Expense } from '../../lib/types';

type Tab = 'costs' | 'months' | 'years';
type Often = 'once' | 'day' | 'month';

/** A sum that can go below zero, with a real minus sign in front: −KSh 2,000. Where the label already says "Short", pass Math.abs. */
const money = (n: number) => `${n < 0 ? '−' : ''}KSh ${fmt(Math.abs(n))}`;
const tone = (n: number) => (n < 0 ? 'text-bad-ink' : 'text-ok-ink');
const SHORT_MONTH = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

/** "Tue 18 Nov" for a YYYY-MM-DD day. */
function dayName(key: string, today: string): string {
  if (key === today) return 'Today';
  const d = new Date(`${key}T12:00:00`);
  return `${d.toLocaleDateString('en-GB', { weekday: 'short' })} ${d.getDate()} ${SHORT_MONTH[d.getMonth()]}`;
}

/** One line of a small money breakdown. The label says what it is (spent, short), so the amount carries no sign. */
function Line({ label, value, strong = false }: { label: ReactNode; value: number; strong?: boolean }) {
  return (
    <div className={`flex items-baseline justify-between gap-3 ${strong ? 'pt-1.5 text-[13px] font-extrabold' : 'text-xs text-muted'}`}>
      <span>{label}</span>
      <span className={`tabular-nums ${strong ? tone(value) : ''}`}>{ksh(Math.abs(value))}</span>
    </div>
  );
}

/**
 * Money: what the shop really keeps. Profit on sales (selling price minus buying price) is only part of it; rent,
 * transport, food, bills and wages come out of that profit. Costs are added here, and every figure after that is
 * "profit after costs".
 */
export default function AdminMoney() {
  const { sales, expenses, orders } = useData();
  const now = useMemo(() => new Date(), []);
  const today = dayKey(now);
  const [tab, setTab] = useState<Tab>('costs');
  const [adding, setAdding] = useState(false);

  const months = useMemo(() => monthlyReport(sales, 12, now, expenses), [sales, now, expenses]);
  const month = months[0];
  const day = useMemo(() => dayReport(sales, expenses, now), [sales, expenses, now]);
  const years = useMemo(() => yearlyReport(sales, expenses, now), [sales, expenses, now]);

  const saveReport = (key: string) => downloadReport(key, sales, expenses, orders);

  const monthName = MONTHS_LONG[now.getMonth()];
  const thisMonth =costsInMonth(expenses, today.slice(0, 7), today).map((c) => c.e);
  const everyDay = thisMonth.filter((e) => e.daily).sort((a, b) => b.amount - a.amount);
  const bills = thisMonth.filter((e) => e.monthly).sort((a, b) => b.amount - a.amount);
  const spent = thisMonth.filter((e) => !e.monthly && !e.daily).sort((a, b) => b.at.localeCompare(a.at));
  const maxNet = Math.max(1, ...months.map((m) => Math.abs(m.net)));

  // "Other" costs go by her own words; the note is only extra detail for the rest.
  const detail = (e: Expense) => (e.kind !== 'other' && e.note ? e.note : null);
  const named = (e: Expense) => `${costName(e)}${detail(e) ? ` (${detail(e)})` : ''}`;
  const remove = (e: Expense) => {
    if (!window.confirm(`Remove ${named(e)}, ${ksh(e.amount)}?`)) return;
    removeExpense(e.id);
    toast('Cost removed');
  };
  const stop = (e: Expense) => {
    const ask = e.daily
      ? `Stop ${named(e)}, ${ksh(e.amount)} a day? It still counts today, and not from tomorrow.`
      : `Stop ${named(e)}, ${ksh(e.amount)} a month? It still counts this month, and not from next month.`;
    if (!window.confirm(ask)) return;
    stopCost(e.id, now);
    toast(e.daily ? 'Stopped from tomorrow' : 'Stopped from next month');
  };
  // Every row ends in the same width (Stop, ×, or nothing once stopped), so the amounts line up down the page.
  const end = 'flex w-12 shrink-0 justify-center';
  const stopButton = (e: Expense) =>
    e.until ? (
      <span className={end} />
    ) : (
      <span className={end}>
        <button type="button" onClick={() => stop(e)} className="rounded-full px-2.5 py-1.5 text-xs font-semibold text-muted-2 hover:bg-cream">
          Stop
        </button>
      </span>
    );
  const what = (e: Expense) => (
    <div className="truncate text-[13px] font-semibold">
      {costName(e)}
      {detail(e) ? <span className="font-normal text-muted-2"> · {detail(e)}</span> : null}
    </div>
  );

  return (
    <>
      <PageHead title="Money">
        <button type="button" onClick={() => setAdding(true)} className="flex shrink-0 items-center gap-1.5 rounded-full bg-ink py-2 pl-3 pr-4 text-xs font-bold text-white hover:bg-ink-2">
          <Icon name="plus" size={14} stroke={2.4} /> Add a cost
        </button>
      </PageHead>

      <div className="mx-auto w-full max-w-3xl px-[18px] py-5 lg:px-10 lg:py-8">
        {/* The one figure that matters: this month's profit after rent and the rest. */}
        <div className={`rounded-[20px] p-5 lg:p-7 ${month.net < 0 ? 'bg-bad-tint text-bad-ink' : 'bg-ok-tint text-ok-ink'}`}>
          <div className="text-xs font-bold">{month.net < 0 ? 'Loss' : 'Profit'} after costs in {MONTHS_LONG[now.getMonth()]} so far</div>
          <div className="mt-1 text-[32px] font-extrabold leading-none tracking-tight lg:text-[40px]">{ksh(Math.abs(month.net))}</div>
          <div className="mt-3 text-xs font-semibold text-ink/70">
            {ksh(month.profit)} profit on sales − {ksh(month.expenses)} costs
          </div>
        </div>

        {/* Today, with its share of the monthly bills: rent is paid once but earned every day. */}
        <section className="mt-4 rounded-2xl bg-white p-4 shadow-card-sm">
          <div className="mb-1.5 text-[13px] font-extrabold">Today</div>
          <Line label="Profit on today's sales" value={day.profit} />
          <Line label="Spent today" value={day.spent} />
          <Line label="Share of rent and bills" value={day.billsShare} />
          <div className="mt-1.5 border-t border-line">
            <Line label={day.net < 0 ? 'Loss after costs' : 'Profit after costs'} value={day.net} strong />
          </div>
        </section>

        <div className="mt-6">
          <Segmented
            label="View"
            value={tab}
            onChange={setTab}
            options={[
              { id: 'costs', label: 'Costs' },
              { id: 'months', label: 'By month' },
              { id: 'years', label: 'By year' },
            ]}
          />
        </div>

        {tab === 'costs' ? (
          <section className="mt-4">
            {everyDay.length === 0 && bills.length === 0 && spent.length === 0 ? (
              <p className="py-10 text-center text-[13px] leading-relaxed text-muted-2">
                No costs yet this month. Add rent, fare, lunch and other spending, and the figures above will show your real profit.
              </p>
            ) : null}

            {everyDay.length > 0 ? (
              <>
                <h2 className="m-0 text-xs font-bold text-muted-2">Every day</h2>
                <div className="mb-5 mt-1 divide-y divide-line">
                  {everyDay.map((e) => {
                    const days = daysInMonth(e, today.slice(0, 7), today);
                    return (
                      <div key={e.id} className="flex items-center gap-3 py-3">
                        <div className="min-w-0 grow">
                          {what(e)}
                          <div className="truncate text-xs text-muted-2">
                            {days} {days === 1 ? 'day' : 'days'} in {monthName}: {ksh(days * e.amount)}
                            {e.until ? ` · last day ${e.until === today ? 'today' : dayName(e.until, today)}` : null}
                          </div>
                        </div>
                        <div className="shrink-0 text-[13px] font-bold tabular-nums">
                          {ksh(e.amount)}
                          <span className="font-semibold text-muted-2"> a day</span>
                        </div>
                        {stopButton(e)}
                      </div>
                    );
                  })}
                </div>
              </>
            ) : null}

            {bills.length > 0 ? (
              <>
                <h2 className="m-0 text-xs font-bold text-muted-2">Every month</h2>
                <div className="mb-5 mt-1 divide-y divide-line">
                  {bills.map((e) => (
                    <div key={e.id} className="flex items-center gap-3 py-3">
                      <div className="min-w-0 grow">
                        {what(e)}
                        {e.until ? <div className="text-xs text-muted-2">Stops after {MONTHS_LONG[Number(e.until.slice(5, 7)) - 1]}</div> : null}
                      </div>
                      <div className="shrink-0 text-[13px] font-bold tabular-nums">{ksh(e.amount)}</div>
                      {stopButton(e)}
                    </div>
                  ))}
                </div>
              </>
            ) : null}

            {spent.length > 0 ? (
              <>
                <h2 className="m-0 text-xs font-bold text-muted-2">Spent in {monthName}</h2>
                <div className="mt-1 divide-y divide-line">
                  {spent.map((e) => (
                    <div key={e.id} className="flex items-center gap-3 py-3">
                      <div className="min-w-0 grow">
                        {what(e)}
                        <div className="text-xs text-muted-2">{dayName(e.at, today)}</div>
                      </div>
                      <div className="shrink-0 text-[13px] font-bold tabular-nums">{ksh(e.amount)}</div>
                      <span className={end}>
                        <button type="button" aria-label={`Remove ${costName(e)} ${ksh(e.amount)}`} onClick={() => remove(e)} className="flex h-8 w-8 items-center justify-center rounded-full text-muted-3 hover:bg-cream hover:text-bad-ink">
                          <Icon name="x" size={14} stroke={2.2} />
                        </button>
                      </span>
                    </div>
                  ))}
                </div>
              </>
            ) : null}
          </section>
        ) : null}

        {tab === 'months' ? (
          <section className="mt-4 divide-y divide-line">
            {months.map((m) => (
              <div key={m.key} className="flex items-center gap-2 py-3.5">
                <div className="min-w-0 grow">
                  <div className="flex items-baseline justify-between gap-3 text-[13px]">
                    <span className="font-bold">
                      {m.label} {m.year !== now.getFullYear() ? m.year : null}
                      {m.live ? <span className="ml-1.5 text-xs font-semibold text-muted-3">so far</span> : null}
                    </span>
                    <span className={`font-extrabold tabular-nums ${tone(m.net)}`}>{money(m.net)}</span>
                  </div>
                  <div className="mt-0.5 truncate text-xs text-muted-2">
                    {ksh(m.profit)} profit on sales − {ksh(m.expenses)} costs
                  </div>
                  <div className="mt-2 h-1 overflow-hidden rounded-full bg-line">
                    <div className={`h-1 rounded-full ${m.net < 0 ? 'bg-bad' : m.live ? 'bg-sun' : 'bg-ok'}`} style={{ width: `${Math.max(2, Math.round((Math.abs(m.net) / maxNet) * 100))}%` }} />
                  </div>
                </div>
                {/* The month's report as a PDF. A month with nothing in it has no report; the space keeps rows aligned. */}
                {m.sales > 0 || m.expenses > 0 ? (
                  <button
                    type="button"
                    aria-label={`Download the ${m.label} ${m.year} report`}
                    onClick={() => void saveReport(m.key)}
                    className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-muted-2 hover:bg-cream hover:text-ink"
                  >
                    <Icon name="download" size={17} stroke={2} />
                  </button>
                ) : (
                  <span className="w-9 shrink-0" />
                )}
              </div>
            ))}
          </section>
        ) : null}

        {tab === 'years' ? (
          <section className="mt-4 flex flex-col gap-3">
            {years.map((y) => (
              <div key={y.year} className="rounded-2xl bg-white p-4 shadow-card-sm">
                <div className="flex items-baseline justify-between gap-3">
                  <span className="text-[15px] font-extrabold">
                    {y.year}
                    {y.live ? <span className="ml-1.5 text-xs font-semibold text-muted-3">so far</span> : null}
                  </span>
                  <span className={`text-[15px] font-extrabold tabular-nums ${tone(y.net)}`}>{ksh(Math.abs(y.net))}</span>
                </div>
                <div className="mt-0.5 text-xs text-muted-2">{y.net < 0 ? 'loss' : 'profit'} after costs</div>
                <div className="mt-3 flex flex-col gap-1 border-t border-line pt-3">
                  <Line label={`Sales (${fmt(y.items)} items)`} value={y.sales} />
                  <Line label={y.profit < 0 ? 'Loss on sales' : 'Profit on sales'} value={y.profit} />
                  <Line label="Costs" value={y.expenses} />
                </div>
                {y.byKind.length > 0 ? (
                  <div className="mt-3 flex flex-wrap gap-x-4 gap-y-1 border-t border-line pt-3 text-xs text-muted-2">
                    {y.byKind.map((k) => (
                      <span key={k.kind}>
                        {costLabel(k.kind)} <span className="font-semibold text-ink">{ksh(k.total)}</span>
                      </span>
                    ))}
                  </div>
                ) : null}
              </div>
            ))}
          </section>
        ) : null}
      </div>

      {adding ? <AddCost today={today} onClose={() => setAdding(false)} /> : null}
    </>
  );
}

const EVERY: Record<Often, string> = { once: '', day: ' every day', month: ' every month' };

/** The note's example matches what the cost is for. Transport gets a daily example when it comes every day. */
const NOTE_EXAMPLE: Record<CostKind, string> = {
  rent: 'Shop ML213',
  transport: 'Boda to Gikomba',
  daily: 'Lunch',
  bills: 'Electricity',
  wages: 'Shop helper',
  packaging: 'Bags and tape',
  other: 'Phone credit',
};
const noteExample = (kind: CostKind, often: Often) => (kind === 'transport' && often === 'day' ? 'Fare to town and back' : NOTE_EXAMPLE[kind]);

/** Adding a cost: how much, what for, how often (once, every day like fare, every month like rent) and from when. */
function AddCost({ today, onClose }: { today: string; onClose: () => void }) {
  const [amount, setAmount] = useState('');
  const [kind, setKind] = useState<CostKind>('daily');
  const [note, setNote] = useState('');
  const [at, setAt] = useState(today);
  const [often, setOften] = useState<Often>('once');
  const value = Number(amount) || 0;
  // "Other" means nothing until she says what it was, so it needs those words; for the rest a note is optional.
  const other = kind === 'other';
  const ready = value > 0 && (!other || note.trim() !== '');

  const pick = (k: CostKind) => {
    setKind(k);
    // Rent nearly always comes every month. Moving off rent drops that again; other choices she made stay.
    if (k === 'rent') setOften('month');
    else if (kind === 'rent' && often === 'month') setOften('once');
  };
  const save = (close: () => void) => {
    if (!ready) return;
    const e = addExpense({
      at: at || today, amount: value, kind, note: note.trim() || undefined,
      monthly: often === 'month' || undefined, daily: often === 'day' || undefined,
    });
    toast(`${costName(e)} added: ${ksh(value)}${EVERY[often]}`);
    close();
  };

  const label = 'flex min-w-0 flex-col gap-1.5 text-[11px] font-semibold text-muted-2';
  return (
    <Sheet title="Add a cost" onClose={onClose}>
      {(close) => (
        <div className="flex flex-col gap-4">
          <label className={label}>
            How much (KSh)
            <input autoFocus className="field" inputMode="numeric" value={amount} onChange={(e) => setAmount(digits(e.target.value))} placeholder="e.g. 300" />
          </label>

          <div className={label}>
            What for
            <div role="radiogroup" aria-label="What for" className="flex flex-wrap gap-1.5">
              {COST_KINDS.map((k) => (
                <button
                  key={k.id}
                  type="button"
                  role="radio"
                  aria-checked={kind === k.id}
                  onClick={() => pick(k.id)}
                  className={`rounded-full px-3 py-2 text-xs font-bold ${kind === k.id ? 'bg-ink text-white' : 'bg-cream text-ink hover:bg-tint'}`}
                >
                  {k.label}
                </button>
              ))}
            </div>
            {other ? (
              <input
                autoFocus
                aria-label="What is it?"
                className="field mt-1.5"
                value={note}
                onChange={(e) => setNote(e.target.value.slice(0, 60))}
                placeholder={`What is it? e.g. ${NOTE_EXAMPLE.other}`}
              />
            ) : null}
          </div>

          <div className={label}>
            How often
            <Segmented
              label="How often"
              value={often}
              onChange={setOften}
              options={[
                { id: 'once', label: 'Once' },
                { id: 'day', label: 'Every day' },
                { id: 'month', label: 'Every month' },
              ]}
            />
          </div>

          {other ? null : (
            <label className={label}>
              Note (optional)
              <input
                className="field"
                value={note}
                onChange={(e) => setNote(e.target.value.slice(0, 60))}
                placeholder={`e.g. ${noteExample(kind, often)}`}
              />
            </label>
          )}

          <label className={label}>
            {often === 'once' ? 'Day' : 'From'}
            <input type="date" className="field" value={at} max={today} onChange={(e) => setAt(e.target.value)} />
          </label>

          <button type="button" disabled={!ready} onClick={() => save(close)} className="mt-1 rounded-full bg-ink py-3.5 text-sm font-bold text-white disabled:bg-line disabled:text-muted-2">
            {value <= 0 ? 'Add cost' : !ready ? 'Type what it is' : `Add ${ksh(value)}${often === 'day' ? ' a day' : often === 'month' ? ' a month' : ''}`}
          </button>
        </div>
      )}
    </Sheet>
  );
}
