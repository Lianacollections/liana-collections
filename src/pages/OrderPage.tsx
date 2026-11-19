import { useState, type FormEvent } from 'react';
import { Link, useParams } from 'react-router-dom';
import { Icon } from '../components/Icon';
import { PAY_ONLINE, SHOP, waLink } from '../lib/config';
import { ksh } from '../lib/format';
import { orderMessage } from '../lib/orderMessage';
import { normalizeMpesaCode, paybillDetails } from '../lib/payments';
import { submitPaymentCode, useData, useLoaded } from '../lib/store';
import type { Order } from '../lib/types';
import { usePageTitle } from '../lib/hooks';

/** Tapping a value copies it, since customers type these into M-Pesa on the same phone. */
function CopyRow({ label, value, copyValue }: { label: string; value: string; copyValue?: string }) {
  const [copied, setCopied] = useState(false);
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(copyValue ?? value);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1400);
    } catch {
      /* clipboard blocked: the value is still visible to type */
    }
  };
  return (
    <button type="button" onClick={copy} className="flex w-full items-center justify-between gap-4 py-3 text-left">
      <span className="text-[13px] text-muted">{label}</span>
      <span className="flex items-center gap-2">
        <span className="text-[15px] font-extrabold tabular-nums">{value}</span>
        <span className={`w-12 text-right text-[11px] font-semibold ${copied ? 'text-ok' : 'text-muted-3'}`}>{copied ? 'Copied' : 'Copy'}</span>
      </span>
    </button>
  );
}

/** Pay by Paybill, then hand over the M-Pesa code so Liana can match the payment in her bank statement. */
function PayStep({ order }: { order: Order }) {
  const [code, setCode] = useState('');
  const [error, setError] = useState('');
  const submit = (e: FormEvent) => {
    e.preventDefault();
    const c = normalizeMpesaCode(code);
    if (!c) return setError('That doesn’t look like an M-Pesa code. It has 10 letters and numbers, like SGH7K2L9QX.');
    setError('');
    submitPaymentCode(order.id, c);
  };

  const pb = paybillDetails();
  if (!pb) {
    return (
      <a href={waLink(`Hi ${SHOP.name}, I'd like to pay for order ${order.number} (${ksh(order.total)}).`)} target="_blank" rel="noreferrer" className="flex items-center justify-center gap-2 rounded-full bg-wa py-3.5 text-sm font-bold text-white">
        <Icon name="whatsapp" size={16} stroke={2} /> Get the payment details on WhatsApp
      </a>
    );
  }

  return (
    <div>
      <div className="divide-y divide-line border-y border-line">
        <CopyRow label="Paybill number" value={pb.businessNumber} />
        <CopyRow label="Account number" value={pb.accountNumber} />
        <CopyRow label="Amount" value={ksh(order.total)} copyValue={String(order.total)} />
      </div>
      <p className="mt-2 text-xs text-muted-2">M-Pesa › Lipa na M-Pesa › Paybill. It goes to {pb.accountName}.</p>

      <form onSubmit={submit} className="mt-5">
        <label className="text-[13px] font-extrabold" htmlFor="mpesa-code">Then enter the code from the M-Pesa message</label>
        <input
          id="mpesa-code"
          className="field mt-2 uppercase tracking-wider"
          value={code}
          onChange={(e) => setCode(e.target.value)}
          placeholder="e.g. SGH7K2L9QX"
          autoCapitalize="characters"
          autoCorrect="off"
          spellCheck={false}
          enterKeyHint="done"
        />
        {error ? <div role="alert" className="rise mt-2 text-xs font-semibold text-bad-ink">{error}</div> : null}
        <button type="submit" disabled={code.trim().length < 10} className="mt-3 w-full rounded-full bg-ink py-3.5 text-sm font-bold text-white disabled:bg-line disabled:text-muted-2">
          I've paid
        </button>
      </form>
    </div>
  );
}

export default function OrderPage() {
  const loaded = useLoaded();
  usePageTitle('Your order');
  const { id } = useParams();
  const { orders } = useData();
  const order = orders.find((o) => o.id === id);

  // Live, the shop loads a moment after the page; wait rather than say it is missing.
  if (!loaded) return <div className="min-h-[60vh]" aria-busy="true" />;
  if (!order) {
    return (
      <div className="mx-auto flex max-w-xl flex-col items-center gap-2 px-6 py-24 text-center">
        <h1 className="text-xl font-extrabold">We couldn't find that order</h1>
        <Link to="/shop" className="text-[13px] font-bold text-accent">Back to the shop</Link>
      </div>
    );
  }

  const paid = order.status === 'paid' || order.status === 'fulfilled';
  const open = order.status === 'pending' && !order.paymentRef;
  const needsPayment = PAY_ONLINE && open && order.channel === 'website';
  // With online payment off, an open order is finished on WhatsApp (the button reopens the message in case it wasn't sent),
  // or in the website chat if that is where it was sent.
  const inChat = open && !PAY_ONLINE && order.channel === 'website';
  const sendOnWhatsApp = open && !needsPayment && !inChat;
  const checking = order.status === 'pending' && !!order.paymentRef;
  const first = order.customer.name.trim().split(/\s+/)[0];

  const heading = paid
    ? 'Paid, thank you'
    : checking
      ? 'Thanks, we’re checking your payment'
      : order.status === 'cancelled'
        ? 'This order was cancelled'
        : needsPayment
          ? `Pay ${ksh(order.total)} to complete your order`
          : first
            ? `Thanks, ${first}`
            : 'Order received';
  const sub = paid
    ? 'We’ll be in touch to arrange delivery or pickup.'
    : checking
      ? `M-Pesa code ${order.paymentRef}. We’ll confirm on WhatsApp once it shows in our account.`
      : sendOnWhatsApp
        ? 'Send the message in WhatsApp and we’ll confirm the order, delivery and payment with you there.'
        : inChat
          ? 'We’ll reply in the chat to confirm the order, delivery and payment.'
          : null;

  return (
    <div className="mx-auto flex max-w-md flex-col px-[18px] pb-16 pt-8 md:pt-14">
      {paid || checking ? (
        <span className="done-ring mb-4 flex h-12 w-12 items-center justify-center rounded-full bg-ok-tint text-ok">
          <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <polyline className="done-check" points="5 12.5 10 17.5 19 7.5" />
          </svg>
        </span>
      ) : null}
      <div className="text-xs font-semibold text-muted-2">Order {order.number}</div>
      <h1 className="mt-1 text-[22px] font-extrabold leading-tight tracking-tight md:text-[26px]">{heading}</h1>
      {sub ? <p className="mt-2 text-[13px] leading-relaxed text-muted">{sub}</p> : null}

      {needsPayment ? (
        <div className="mt-6">
          <PayStep order={order} />
        </div>
      ) : null}

      {sendOnWhatsApp ? (
        <a
          href={waLink(orderMessage(order))}
          target="_blank"
          rel="noreferrer"
          className="mt-6 flex items-center justify-center gap-2 rounded-full bg-wa py-3.5 text-sm font-bold text-white hover:bg-wa-deep"
        >
          <Icon name="whatsapp" size={16} stroke={2} /> Open WhatsApp
        </a>
      ) : null}

      {inChat ? (
        <Link to="/chat" className="mt-6 flex items-center justify-center gap-2 rounded-full bg-ink py-3.5 text-sm font-bold text-white hover:bg-ink-2">
          <Icon name="chat" size={16} stroke={2} /> Open the chat
        </Link>
      ) : null}

      <section className="mt-8">
        <h2 className="text-[13px] font-extrabold">Your order</h2>
        <div className="mt-2 divide-y divide-line border-y border-line text-[13px]">
          {order.items.map((i) => (
            <div key={`${i.productId}-${i.kit ?? ''}`} className="flex justify-between gap-3 py-2.5">
              <span>
                {i.name} <span className="text-muted-2">× {i.qty}</span>
                {i.kit ? <span className="block text-xs text-accent">{i.kit}</span> : null}
              </span>
              <span className="font-semibold tabular-nums">{ksh(i.qty * i.price)}</span>
            </div>
          ))}
          <div className="flex justify-between gap-3 py-2.5 text-muted">
            <span>
              {order.fulfilment === 'pickup'
                ? `Pickup, ${SHOP.addressShort}`
                : order.fee > 0
                  ? `Delivery by ${order.feeLabel}`
                  : `Delivery${order.area ? ` to ${order.area}` : ''}`}
            </span>
            <span className="tabular-nums">{order.fulfilment === 'pickup' ? 'Free' : order.fee > 0 ? ksh(order.fee) : 'To be quoted'}</span>
          </div>
          <div className="flex justify-between py-2.5 text-[15px] font-extrabold">
            <span>Total</span>
            <span className="tabular-nums">{ksh(order.total)}</span>
          </div>
        </div>
      </section>

      <div className="mt-6 flex justify-center gap-6 text-[13px] font-semibold">
        {sendOnWhatsApp || inChat ? null : (
          <a href={waLink(`Hi ${SHOP.name}, about my order ${order.number}.`)} target="_blank" rel="noreferrer" className="flex items-center gap-1.5 text-ok">
            <Icon name="whatsapp" size={14} stroke={2} /> Message us
          </a>
        )}
        <Link to="/shop" className="text-muted">Keep shopping</Link>
      </div>
    </div>
  );
}
