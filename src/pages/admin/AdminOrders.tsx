import { useState } from 'react';
import { PageHead } from '../../components/admin/AdminLayout';
import { Icon } from '../../components/Icon';
import { Segmented } from '../../components/Segmented';
import { Sheet } from '../../components/Sheet';
import { dayLabel, ksh, timeLabel } from '../../lib/format';
import { normalizePhone, orderStage, STAGE_CLASS } from '../../lib/payments';
import { setOrderStatus, useData } from '../../lib/store';
import { toast } from '../../lib/toast';
import type { Order, OrderStatus } from '../../lib/types';

type View = 'open' | 'done';

/** The single next step for an order. Everything else is a quiet link. */
function nextStep(o: Order): { to: OrderStatus; label: string } | null {
  if (o.status === 'pending') return { to: 'paid', label: o.paymentRef ? 'Payment received' : 'Mark as paid' };
  if (o.status === 'paid') return { to: 'fulfilled', label: 'Delivered or collected' };
  return null;
}

const itemCount = (o: Order) => {
  const n = o.items.reduce((a, i) => a + i.qty, 0);
  return `${n} ${n === 1 ? "item" : "items"}`;
};

function act(o: Order, status: OrderStatus) {
  const counted = o.salesRecorded;
  setOrderStatus(o.id, status);
  const detail =
    (status === 'paid' || status === 'fulfilled') && !counted
      ? 'Added to this month’s sales'
      : (status === 'cancelled' || status === 'pending') && counted
        ? 'Taken off sales, stock put back'
        : undefined;
  const verb = { pending: 'reopened', paid: 'marked as paid', fulfilled: 'completed', cancelled: 'cancelled' }[status];
  toast(`${o.number} ${verb}`, { detail });
}

function OrderSheet({ order: o, onClose }: { order: Order; onClose: () => void }) {
  const next = nextStep(o);
  const stage = orderStage(o);
  const msisdn = o.sample ? null : normalizePhone(o.customer.phone); // sample orders carry made-up numbers
  return (
    <Sheet
      onClose={onClose}
      title={
        <div>
          {o.number} · {o.customer.name}
          <div className="text-xs font-semibold text-muted-2">
            {dayLabel(o.at)}, {timeLabel(o.at)} · {o.channel === 'whatsapp' ? 'WhatsApp' : 'Website'} · <span className={STAGE_CLASS[stage.tone]}>{stage.label}</span>
          </div>
        </div>
      }
    >
      {(close) => (
        <div className="flex flex-col">
          <div className="divide-y divide-line border-y border-line text-[13px]">
            {o.items.map((i) => (
              <div key={`${i.productId}-${i.kit ?? ''}`} className="flex justify-between gap-3 py-2.5">
                <span>
                  {i.name} <span className="text-muted-2">× {i.qty}</span>
                  {i.kit ? <span className="block text-xs text-accent">{i.kit}</span> : null}
                </span>
                <span className="font-semibold tabular-nums">{ksh(i.qty * i.price)}</span>
              </div>
            ))}
            <div className="flex justify-between gap-3 py-2.5 text-muted">
              <span>{o.fulfilment === 'pickup' ? 'Pickup' : `Delivery, ${o.feeLabel}${o.area ? `, ${o.area}` : ''}`}</span>
              <span className="tabular-nums">{o.fulfilment === 'pickup' ? 'Free' : o.fee > 0 ? ksh(o.fee) : 'Not quoted'}</span>
            </div>
            <div className="flex justify-between py-2.5 text-[15px] font-extrabold">
              <span>Total</span>
              <span className="tabular-nums">{ksh(o.total)}</span>
            </div>
          </div>
          {o.paymentRef ? (
            <p className="mt-4 text-[13px] leading-relaxed text-muted">
              M-Pesa code <span className="font-bold tracking-wide text-ink">{o.paymentRef}</span>
              {o.status === 'pending' ? ` · find it in the bank statement for ${ksh(o.total)} before confirming.` : null}
            </p>
          ) : null}

          {next ? (
            <button type="button" onClick={() => { act(o, next.to); close(); }} className="mt-5 rounded-xl bg-ink py-3.5 text-sm font-bold text-white">
              {next.label}
            </button>
          ) : null}
          <div className="mt-3 flex flex-wrap justify-center gap-x-6 gap-y-2 text-[13px] font-semibold">
            {msisdn ? (
              <a href={`https://wa.me/${msisdn}`} target="_blank" rel="noreferrer" className="flex items-center gap-1.5 text-ok">
                <Icon name="whatsapp" size={14} stroke={2} /> Message {o.customer.name.split(' ')[0]}
              </a>
            ) : null}
            {o.status === 'pending' || o.status === 'paid' ? (
              <button type="button" onClick={() => { act(o, 'cancelled'); close(); }} className="text-bad-ink">Cancel order</button>
            ) : (
              <button type="button" onClick={() => { act(o, 'pending'); close(); }} className="text-muted">Reopen</button>
            )}
          </div>
        </div>
      )}
    </Sheet>
  );
}

/** Two views: what still needs doing, and what's finished. Tap an order to act on it. */
export default function AdminOrders() {
  const { orders } = useData();
  const [view, setView] = useState<View>('open');
  const [openId, setOpenId] = useState<string | null>(null);
  const isOpen = (o: Order) => o.status === 'pending' || o.status === 'paid';
  const list = orders.filter((o) => (view === 'open' ? isOpen(o) : !isOpen(o)));
  const openOrder = orders.find((o) => o.id === openId);

  return (
    <>
      <PageHead title="Orders" />
      <div className="mx-auto w-full max-w-3xl px-[18px] py-5 lg:px-10 lg:py-8">
        <div className="max-w-xs">
          <Segmented
            label="Orders"
            value={view}
            onChange={setView}
            options={[
              { id: 'open', label: `To do · ${orders.filter(isOpen).length}` },
              { id: 'done', label: 'Done' },
            ]}
          />
        </div>

        <div className="mt-4 divide-y divide-line">
          {list.length === 0 ? (
            <p className="py-10 text-center text-[13px] text-muted-2">{view === 'open' ? 'All caught up.' : 'No finished orders yet.'}</p>
          ) : null}
          {list.map((o) => (
            <button key={o.id} type="button" onClick={() => setOpenId(o.id)} className="flex w-full items-center gap-3 py-3.5 text-left">
              <span className="min-w-0 grow">
                <span className="block truncate text-[13px] font-semibold">
                  {o.customer.name} <span className="font-normal text-muted-3">{o.number}</span>
                </span>
                <span className="block text-xs text-muted-2">
                  {dayLabel(o.at)} · {itemCount(o)} · {o.channel === 'whatsapp' ? 'WhatsApp' : 'Website'}
                </span>
              </span>
              <span className="shrink-0 text-right">
                <span className="block text-[13px] font-bold tabular-nums">{ksh(o.total)}</span>
                <span className={`block text-xs font-semibold ${STAGE_CLASS[orderStage(o).tone]}`}>{orderStage(o).label}</span>
              </span>
            </button>
          ))}
        </div>
      </div>
      {openOrder ? <OrderSheet key={openOrder.id} order={openOrder} onClose={() => setOpenId(null)} /> : null}
    </>
  );
}
