import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Icon } from '../components/Icon';
import { ProductImage } from '../components/ProductImage';
import { Segmented } from '../components/Segmented';
import { useCart } from '../lib/cart';
import { PAY_ONLINE, SHOP, waLink } from '../lib/config';
import { ksh } from '../lib/format';
import { orderMessage } from '../lib/orderMessage';
import { normalizePhone } from '../lib/payments';
import { setMyChatId, useMyChat } from '../lib/session';
import { createOrder, customerMessage, startChat, useLoaded } from '../lib/store';
import { usePageTitle } from '../lib/hooks';

/**
 * For now (PAY_ONLINE off) the one button sends the order on WhatsApp: delivery fee and payment are agreed there.
 * With PAY_ONLINE on, it gets a delivery quote or places the order, and payment is the Paybill step on the order page.
 */
export default function Checkout() {
  const loaded = useLoaded();
  usePageTitle('Cart');
  const { lines, itemsTotal, deals, savings, subtotal, setQty, clear } = useCart();
  const chat = useMyChat();
  const navigate = useNavigate();
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [area, setArea] = useState('');
  const [mode, setMode] = useState<'delivery' | 'pickup'>('delivery');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const agreed = chat?.agreed;
  const fee = mode === 'pickup' ? 0 : agreed?.fee ?? 0;
  const total = subtotal + fee;
  const needsQuote = mode === 'delivery' && !agreed;

  // Live, the shop loads a moment after the page; wait rather than say it is missing.
  if (!loaded) return <div className="min-h-[60vh]" aria-busy="true" />;
  if (lines.length === 0) {
    return (
      <div className="mx-auto flex max-w-xl flex-col items-center gap-2 px-6 py-24 text-center">
        <h1 className="text-xl font-extrabold">Your cart is empty</h1>
        <Link to="/shop" className="text-[13px] font-bold text-accent">Browse the shop</Link>
      </div>
    );
  }

  const base = () => ({
    items: lines.map((l) => ({ productId: l.product.id, qty: l.qty })),
    fulfilment: mode,
    fee,
    feeLabel: mode === 'pickup' ? 'Pickup' : agreed ? agreed.transport : 'to be quoted',
    area: mode === 'delivery' ? agreed?.area ?? (area.trim() || undefined) : undefined,
    chatId: agreed && mode === 'delivery' ? chat?.id : undefined,
  });

  const placeOrder = async () => {
    setError('');
    if (!name.trim()) return setError('Add your name.');
    if (!normalizePhone(phone)) return setError('Add a phone number, like 0712 345 678.');
    setBusy(true);
    const res = await createOrder({ ...base(), customer: { name: name.trim(), phone }, channel: 'website' });
    setBusy(false);
    if (!res.ok) return setError(res.error);
    clear();
    navigate(`/order/${res.order.id}`);
  };

  const viaWhatsApp = async () => {
    setError('');
    if (!name.trim()) return setError('Add your name so we know who the order is for.');
    // Phones only allow a new window straight from the tap, so it opens now and is pointed at WhatsApp once the
    // order has its number. If the browser refuses, the order page has an "Open WhatsApp" button.
    const win = window.open('', '_blank');
    setBusy(true);
    const res = await createOrder({ ...base(), customer: { name: name.trim(), phone: phone.trim() }, channel: 'whatsapp' });
    setBusy(false);
    if (!res.ok) {
      win?.close();
      return setError(res.error);
    }
    if (win) {
      win.opener = null;
      win.location.href = waLink(orderMessage(res.order));
    }
    clear();
    navigate(`/order/${res.order.id}`);
  };

  /** For customers not on WhatsApp: the same order, sent into the website chat, where Liana replies. */
  const viaChat = async () => {
    setError('');
    if (!name.trim()) return setError('Add your name so we know who the order is for.');
    setBusy(true);
    const res = await createOrder({ ...base(), customer: { name: name.trim(), phone: phone.trim() }, channel: 'website' });
    if (!res.ok) {
      setBusy(false);
      return setError(res.error);
    }
    const text = orderMessage(res.order);
    try {
      if (chat) customerMessage(chat.id, text);
      else setMyChatId(await startChat({ name, text, area: res.order.area }));
    } catch {
      setBusy(false);
      clear();
      // The order is saved either way; the order page shows it and how to reach the shop.
      return navigate(`/order/${res.order.id}`);
    }
    setBusy(false);
    clear();
    navigate('/chat');
  };

  const sectionTitle = 'mb-3 text-[13px] font-extrabold';

  return (
    <div className="mx-auto max-w-[1080px] px-[18px] pb-16 pt-5 md:px-10 md:pt-10">
      <h1 className="text-xl font-extrabold tracking-tight md:text-[28px]">Checkout</h1>

      <div className="mt-5 grid gap-8 md:mt-8 md:grid-cols-[minmax(0,1fr)_340px] md:gap-12">
        <div className="divide-y divide-line">
          <section className="pb-6">
            <h2 className={sectionTitle}>Your cart</h2>
            <div className="flex flex-col gap-4">
              {lines.map((l) => (
                <div key={l.product.id} className="flex items-center gap-3">
                  <ProductImage images={l.product.images} name={l.product.name} className="h-14 w-14 shrink-0 rounded-xl" iconSize={18} />
                  <div className="min-w-0 grow">
                    <Link to={`/product/${l.product.slug}`} className="block text-[13px] font-semibold leading-snug">{l.product.name}</Link>
                    <div className="mt-0.5 text-[13px] font-extrabold tabular-nums">{ksh(l.total)}</div>
                  </div>
                  <div className="flex items-center rounded-full bg-white shadow-card-sm">
                    <button
                      type="button"
                      aria-label={l.qty === 1 ? `Remove ${l.product.name}` : 'One fewer'}
                      onClick={() => setQty(l.product.id, l.qty - 1)}
                      className="flex h-8 w-8 items-center justify-center rounded-full text-muted"
                    >
                      <Icon name={l.qty === 1 ? 'trash' : 'minus'} size={13} stroke={2.2} />
                    </button>
                    <span className="w-5 text-center text-[13px] font-bold tabular-nums">{l.qty}</span>
                    <button
                      type="button"
                      aria-label="One more"
                      disabled={l.qty >= l.product.stock}
                      onClick={() => setQty(l.product.id, l.qty + 1)}
                      className="flex h-8 w-8 items-center justify-center rounded-full text-muted disabled:opacity-30"
                    >
                      <Icon name="plus" size={13} stroke={2.2} />
                    </button>
                  </div>
                </div>
              ))}
            </div>
            {deals.map((d) => (
              <p key={d.kit.id} className="rise mt-4 flex items-center gap-2 text-[13px] font-semibold text-accent">
                <Icon name="layers" size={15} stroke={2} />
                {d.kit.name} price applied{d.sets > 1 ? ` ×${d.sets}` : ''}, you save {ksh(d.saving)}
              </p>
            ))}
          </section>

          <section className="py-6">
            <h2 className={sectionTitle}>Your details</h2>
            <div className="grid gap-3 sm:grid-cols-2">
              <input className="field" value={name} onChange={(e) => setName(e.target.value)} placeholder="Full name" aria-label="Full name" autoComplete="name" />
              {/* On WhatsApp the shop already sees the customer's number, so it isn't asked for. */}
              {PAY_ONLINE ? (
                <input className="field" value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="Phone number" aria-label="Phone number" inputMode="tel" autoComplete="tel" />
              ) : null}
            </div>
          </section>

          <section className="pt-6">
            <h2 className={sectionTitle}>Delivery</h2>
            <div className="max-w-xs">
              <Segmented
                label="Delivery or pickup"
                value={mode}
                onChange={setMode}
                options={[
                  { id: 'delivery', label: 'Delivery' },
                  { id: 'pickup', label: 'Pickup' },
                ]}
              />
            </div>
            {mode === 'delivery' && !agreed && !PAY_ONLINE ? (
              <input
                className="field mt-3 max-w-md"
                value={area}
                onChange={(e) => setArea(e.target.value)}
                placeholder="Where to? e.g. Roysambu, near TRM"
                aria-label="Delivery area"
                autoComplete="address-level2"
                enterKeyHint="done"
              />
            ) : null}
            <p className="mt-3 text-[13px] leading-relaxed text-muted">
              {mode === 'pickup' ? (
                <>Free. Collect from {SHOP.addressShort}, opposite Ambassador Hotel.</>
              ) : agreed ? (
                <>
                  <span className="font-bold text-ink">{ksh(agreed.fee)}</span> by {agreed.transport} to {agreed.area}.{' '}
                  <Link to="/chat" className="font-semibold text-accent">Change</Link>
                </>
              ) : PAY_ONLINE ? (
                <>The fee depends on where you are, so we agree it with you in a short chat first.</>
              ) : (
                <>The fee depends on where you are. We’ll tell you on WhatsApp.</>
              )}
            </p>
          </section>
        </div>

        <aside className="md:sticky md:top-6 md:self-start">
          <div className="card p-5 md:p-6">
            <div className="flex flex-col gap-2 text-[13px] text-muted">
              <div className="flex justify-between"><span>Items</span><span className="tabular-nums">{ksh(itemsTotal)}</span></div>
              {savings > 0 ? (
                <div className="flex justify-between font-semibold text-accent"><span>Kit saving</span><span className="tabular-nums">−{ksh(savings)}</span></div>
              ) : null}
              <div className="flex justify-between">
                <span>Delivery</span>
                <span className="tabular-nums">{mode === 'pickup' ? 'Free' : agreed ? ksh(agreed.fee) : PAY_ONLINE ? 'Not quoted yet' : 'On WhatsApp'}</span>
              </div>
              <div className="mt-1 flex justify-between border-t border-line pt-3 text-base font-extrabold text-ink">
                <span>Total</span><span className="tabular-nums">{ksh(total)}</span>
              </div>
            </div>

            {error ? <div role="alert" className="rise mt-4 text-xs font-semibold text-bad-ink">{error}</div> : null}

            {!PAY_ONLINE ? (
              <>
                <button type="button" onClick={viaWhatsApp} disabled={busy} className="mt-5 flex w-full items-center justify-center gap-2 rounded-full bg-wa py-3.5 text-sm font-bold text-white hover:bg-wa-deep disabled:opacity-70">
                  <Icon name="whatsapp" size={16} stroke={2} /> Order on WhatsApp
                </button>
                <p className="mt-2 text-center text-[11px] text-muted-2">Opens WhatsApp with your order written out. You pay once we confirm it.</p>
                <button type="button" onClick={viaChat} disabled={busy} className="mt-3 w-full py-1.5 text-center text-xs font-semibold text-muted disabled:opacity-60">
                  Not on WhatsApp? <span className="text-accent">Send it in a chat here</span>
                </button>
              </>
            ) : (
              <>
                {needsQuote ? (
                  <Link to="/chat" className="mt-5 block rounded-full bg-ink py-3.5 text-center text-sm font-bold text-white hover:bg-ink-2">
                    Get a delivery quote
                  </Link>
                ) : (
                  <>
                    <button type="button" onClick={placeOrder} disabled={busy} className="mt-5 w-full rounded-full bg-ink py-3.5 text-sm font-bold text-white hover:bg-ink-2 disabled:opacity-70">
                      Place order
                    </button>
                    <p className="mt-2 text-center text-[11px] text-muted-2">You pay by M-Pesa Paybill on the next step.</p>
                  </>
                )}
                <button type="button" onClick={viaWhatsApp} className="mt-3 flex w-full items-center justify-center gap-1.5 py-1.5 text-[13px] font-semibold text-ok">
                  <Icon name="whatsapp" size={14} stroke={2} /> Order on WhatsApp instead
                </button>
              </>
            )}
          </div>
        </aside>
      </div>
    </div>
  );
}
