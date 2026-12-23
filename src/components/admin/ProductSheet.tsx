import { useRef, useState, type ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { CATEGORIES } from '../../lib/config';
import { digits, ksh, num } from '../../lib/format';
import { fileToDataUrl } from '../../lib/image';
import { dayKey, saleProfit } from '../../lib/reports';
import { featureProduct, recordSale, removeProduct, removeSlide, storePhoto, undoSale, updateProduct, useData } from '../../lib/store';
import { toast } from '../../lib/toast';
import type { Product, SaleChannel } from '../../lib/types';
import { Icon } from '../Icon';
import { ProductImage } from '../ProductImage';
import { Segmented } from '../Segmented';
import { Sheet } from '../Sheet';

const signed = (n: number) => `${n < 0 ? '-' : ''}KSh ${Math.abs(Math.round(n)).toLocaleString('en-US')}`;
const sectionTitle = 'mb-3 text-[13px] font-extrabold';

function Field({ label, children }: { label: string; children: ReactNode }) {
  return (
    <label className="flex min-w-0 flex-col gap-1.5 text-[11px] font-semibold text-muted-2">
      {label}
      {children}
    </label>
  );
}

function Switch({ on, onChange, label, hint }: { on: boolean; onChange: () => void; label: string; hint?: ReactNode }) {
  return (
    <button type="button" role="switch" aria-checked={on} onClick={onChange} className="flex w-full items-center justify-between gap-4 py-1.5 text-left">
      <span className="min-w-0">
        <span className="block text-[13px] font-semibold">{label}</span>
        {hint ? <span className="block text-xs text-muted-2">{hint}</span> : null}
      </span>
      <span className={`relative h-6 w-10 shrink-0 rounded-full transition-colors duration-200 ${on ? 'bg-ink' : 'bg-line'}`}>
        <span className="switch-knob absolute left-[3px] top-[3px] h-[18px] w-[18px] rounded-full bg-white shadow-sm" style={{ transform: on ? 'translateX(16px)' : 'none' }} />
      </span>
    </button>
  );
}

type When = 'today' | 'yesterday' | 'other';
const MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const daysAgo = (n: number) => {
  const t = new Date();
  return dayKey(new Date(t.getFullYear(), t.getMonth(), t.getDate() - n));
};
/** An earlier day (YYYY-MM-DD) at the current time of day: the day is what counts, the hour is a guess either way. */
function onDay(key: string): string {
  const [y, m, d] = key.split('-').map(Number);
  const t = new Date();
  return new Date(y, m - 1, d, t.getHours(), t.getMinutes()).toISOString();
}

/** Selling is the most common reason to open a product, so it comes first. Also used by "Log sale" on the Dashboard. */
export function Sell({ p, done }: { p: Product; done: () => void }) {
  const [qty, setQty] = useState(1);
  const [price, setPrice] = useState(String(p.price));
  const [channel, setChannel] = useState<SaleChannel>('shop');
  // A sale she forgot to record can go on yesterday, or any day in the last year.
  const [when, setWhen] = useState<When>('today');
  const [otherDay, setOtherDay] = useState('');
  const each = num(price);
  const profit = qty * (each - p.cost);

  if (p.stock === 0) {
    return <p className="rounded-xl bg-cream px-4 py-3 text-[13px] text-muted">Out of stock. Update “In stock” below when new stock arrives.</p>;
  }

  const day = when === 'yesterday' ? daysAgo(1) : when === 'other' ? otherDay : '';
  const ok = qty >= 1 && qty <= p.stock && each > 0 && (when !== 'other' || !!otherDay);
  const record = () => {
    const sale = ok ? recordSale({ productId: p.id, qty, price: each, channel, at: day ? onDay(day) : undefined }) : null;
    if (!sale) return;
    const forDay = when === 'yesterday' ? 'For yesterday · ' : day ? `For ${Number(day.slice(8, 10))} ${MON[Number(day.slice(5, 7)) - 1]} · ` : '';
    toast('Sale recorded', {
      detail: `${forDay}You made ${signed(saleProfit(sale))}`,
      image: p.images[0],
      action: { label: 'Undo', onClick: () => undoSale(sale.id) },
    });
    done();
  };

  return (
    <div className="flex flex-col gap-4">
      <div className="flex items-end gap-3">
        <Field label="Quantity">
          <div className="flex items-center rounded-[10px] bg-cream">
            <button type="button" aria-label="Fewer" onClick={() => setQty((q) => Math.max(1, q - 1))} className="flex h-[46px] w-10 items-center justify-center rounded-[10px] text-ink">
              <Icon name="minus" size={14} stroke={2.2} />
            </button>
            <span className="w-6 text-center text-sm font-extrabold text-ink tabular-nums">{qty}</span>
            <button type="button" aria-label="More" onClick={() => setQty((q) => Math.min(p.stock, q + 1))} className="flex h-[46px] w-10 items-center justify-center rounded-[10px] text-ink">
              <Icon name="plus" size={14} stroke={2.2} />
            </button>
          </div>
        </Field>
        <div className="grow">
          <Field label="Sold at, each">
            <input className="field" inputMode="numeric" value={price} onChange={(e) => setPrice(digits(e.target.value))} />
          </Field>
        </div>
      </div>
      <Segmented
        label="Where it sold"
        value={channel}
        onChange={setChannel}
        options={[
          { id: 'shop', label: 'In the shop' },
          { id: 'whatsapp', label: 'WhatsApp' },
        ]}
      />
      <div className="flex flex-col gap-2">
        <Segmented
          label="When it sold"
          value={when}
          onChange={setWhen}
          options={[
            { id: 'today', label: 'Today' },
            { id: 'yesterday', label: 'Yesterday' },
            { id: 'other', label: 'Another day' },
          ]}
        />
        {when === 'other' ? (
          <input
            type="date"
            aria-label="The day it sold"
            className="field"
            value={otherDay}
            min={daysAgo(365)}
            max={daysAgo(2)}
            onChange={(e) => setOtherDay(e.target.value)}
          />
        ) : null}
      </div>
      <div className="flex items-baseline justify-between text-[13px]">
        <span className="text-muted">Your profit on this sale</span>
        <span className={`text-lg font-extrabold tabular-nums ${profit < 0 ? 'text-bad-ink' : 'text-ok-ink'}`}>{signed(profit)}</span>
      </div>
      <button type="button" onClick={record} disabled={!ok} className="rounded-xl bg-ink py-3.5 text-sm font-bold text-white disabled:bg-line disabled:text-muted-2">
        {when === 'yesterday'
          ? 'Record sale for yesterday'
          : when === 'other'
            ? otherDay
              ? `Record sale for ${Number(otherDay.slice(8, 10))} ${MON[Number(otherDay.slice(5, 7)) - 1]}`
              : 'Choose the day'
            : 'Record sale'}
      </button>
    </div>
  );
}

/**
 * Offers in one place. A quick % off keeps the current price as the crossed-out "was" price;
 * ending the offer puts the old price back.
 */
function Offer({ p }: { p: Product }) {
  const set = (patch: Partial<Product>) => updateProduct(p.id, patch);
  const onOffer = !!p.wasPrice && p.wasPrice > p.price;
  const off = onOffer ? Math.round(((p.wasPrice! - p.price) / p.wasPrice!) * 100) : 0;
  const cut = (pct: number) => set({ wasPrice: p.price, price: Math.max(10, Math.round((p.price * (1 - pct / 100)) / 10) * 10) });

  return (
    <section className="mt-6 border-t border-line pt-5">
      <h3 className={sectionTitle}>Offer</h3>
      {onOffer ? (
        <div className="flex items-center justify-between gap-3 rounded-xl bg-tint px-4 py-3">
          <span className="min-w-0 text-[13px]">
            <span className="font-bold">{off}% off</span>{' '}
            <span className="text-muted">
              now {ksh(p.price)}, was <s>{ksh(p.wasPrice!)}</s>
            </span>
          </span>
          <button type="button" onClick={() => set({ price: p.wasPrice!, wasPrice: undefined })} className="shrink-0 text-xs font-bold text-accent">
            End offer
          </button>
        </div>
      ) : (
        <div className="flex gap-2">
          {[10, 20, 30].map((pct) => (
            <button key={pct} type="button" onClick={() => cut(pct)} className="flex-1 rounded-[10px] bg-cream py-2.5 text-[13px] font-bold">
              {pct}% off
            </button>
          ))}
        </div>
      )}
      {/* "Price now" above is the offer price; this is the one shown crossed out next to it. */}
      <div className="mt-3 grid grid-cols-2 gap-2.5">
        <Field label="Was (crossed out)">
          <input
            className="field"
            inputMode="numeric"
            placeholder="No offer"
            value={p.wasPrice ? String(p.wasPrice) : ''}
            onFocus={(e) => e.target.select()}
            onChange={(e) => set({ wasPrice: num(digits(e.target.value)) || undefined })}
          />
        </Field>
      </div>
      {p.wasPrice && p.wasPrice <= p.price ? <p className="mt-2 text-xs text-accent">The was price must be higher than the price now, or no offer shows.</p> : null}
    </section>
  );
}

/** How the product shows to customers: on or off, its label, and whether it leads the home banner. */
function Showing({ p }: { p: Product }) {
  const { banner } = useData();
  const set = (patch: Partial<Product>) => updateProduct(p.id, patch);
  const slide = banner.find((s) => s.kind === 'product' && s.productId === p.id);

  return (
    <section className="mt-6 border-t border-line pt-5">
      <h3 className={sectionTitle}>In the shop</h3>
      <div className="flex flex-col gap-3">
        <Switch on={p.active} onChange={() => set({ active: !p.active })} label="Show in the shop" hint={!p.active && p.images.length === 0 ? 'Add a photo first' : undefined} />
        <Field label="Label on the card">
          <Segmented
            label="Label"
            value={p.badge ?? 'none'}
            onChange={(b) => set({ badge: b === 'none' ? undefined : b })}
            options={[
              { id: 'none', label: 'None' },
              { id: 'New', label: 'New' },
              { id: 'Bestseller', label: 'Best' },
              { id: 'Clearance', label: 'Clearance' },
            ]}
          />
        </Field>
        <div>
          <Switch
            on={!!slide}
            onChange={() => (slide ? removeSlide(slide.id) : featureProduct(p.id))}
            label="Feature on the home banner"
          />
          <Link to="/admin/banner" className="text-xs font-semibold text-accent">Arrange the home banner</Link>
        </div>
      </div>
    </section>
  );
}

function Details({ p }: { p: Product }) {
  const [busy, setBusy] = useState(false);
  // Asked once, when a hidden item gets its first photo: it may be in stock for her records only.
  const [ask, setAsk] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);
  const set = (patch: Partial<Product>) => updateProduct(p.id, patch);

  const addPhotos = async (files: FileList | null) => {
    if (!files) return;
    const firstPhoto = p.images.length === 0 && !p.active;
    setBusy(true);
    try {
      const added: string[] = [];
      // Shrunk on the phone first, then saved to the shop's photo store (live) so customers load a small file.
      for (const f of Array.from(files).slice(0, 4 - p.images.length)) added.push(await storePhoto(await fileToDataUrl(f), p.id));
      set({ images: [...p.images, ...added].slice(0, 4) });
      if (firstPhoto && added.length > 0) setAsk(true);
    } catch (e) {
      toast(e instanceof Error ? e.message : 'Could not add that photo.');
    } finally {
      setBusy(false);
      if (fileRef.current) fileRef.current.value = '';
    }
  };

  return (
    <div className="flex flex-col gap-4 pt-2">
      <Field label="Name">
        <input className="field" value={p.name} onChange={(e) => set({ name: e.target.value })} />
      </Field>

      <div className="flex flex-col gap-1.5 text-[11px] font-semibold text-muted-2">
        Photos
        <div className="flex flex-wrap gap-2">
          {p.images.map((src, i) => (
            <div key={src.slice(-32) + i} className="group relative h-16 w-16 overflow-hidden rounded-xl bg-ph">
              <img src={src} alt="" className="h-full w-full object-cover" />
              {i > 0 ? (
                <button type="button" onClick={() => set({ images: [src, ...p.images.filter((_, j) => j !== i)] })} className="absolute inset-x-0 bottom-0 bg-ink/70 py-0.5 text-[9px] font-bold text-white">
                  Make cover
                </button>
              ) : null}
              <button type="button" aria-label="Remove photo" onClick={() => set({ images: p.images.filter((_, j) => j !== i) })} className="absolute right-1 top-1 flex h-5 w-5 items-center justify-center rounded-full bg-white/90 text-ink">
                <Icon name="x" size={11} stroke={2.4} />
              </button>
            </div>
          ))}
          {p.images.length < 4 ? (
            <button type="button" onClick={() => fileRef.current?.click()} disabled={busy} aria-label="Add photo" className="flex h-16 w-16 items-center justify-center rounded-xl border border-dashed border-ph-icon text-muted-2 disabled:opacity-50">
              <Icon name={busy ? 'camera' : 'plus'} size={18} stroke={1.8} />
            </button>
          ) : null}
        </div>
        <input ref={fileRef} type="file" accept="image/*" multiple hidden onChange={(e) => addPhotos(e.target.files)} />
      </div>

      {ask && !p.active ? (
        <div className="rise rounded-2xl bg-tint p-4" role="status">
          <p className="m-0 text-[13px] font-bold">It has a photo now. Show it in the shop?</p>
          <div className="mt-3 flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => {
                set({ active: true });
                setAsk(false);
                toast('Now in the shop', { detail: p.name, image: p.images[0] });
              }}
              className="rounded-full bg-ink px-4 py-2 text-xs font-bold text-white"
            >
              Show it in the shop
            </button>
            <button type="button" onClick={() => setAsk(false)} className="px-2 py-2 text-xs font-semibold text-muted">
              Keep for stock only
            </button>
          </div>
        </div>
      ) : null}

      <Field label="Category">
        <Segmented label="Category" value={p.category} onChange={(category) => set({ category })} options={CATEGORIES.map((c) => ({ id: c.id, label: c.short }))} />
      </Field>
      <Field label="Description">
        <textarea className="field min-h-24 resize-y !font-medium" value={p.description} onChange={(e) => set({ description: e.target.value })} />
      </Field>
    </div>
  );
}

/**
 * Everything about one product in one place. Changes save as you type, so there is no Save button.
 * Selling first, then stock and prices, the offer, how it shows in the shop, and rarely-changed details folded away.
 */
export function ProductSheet({ productId, onClose }: { productId: string; onClose: () => void }) {
  const { products } = useData();
  const p = products.find((x) => x.id === productId);
  // A new item has no photos yet: open its details so adding them is the obvious next step.
  const [showDetails, setShowDetails] = useState(() => (p?.images.length ?? 0) === 0);
  if (!p) return null;
  const each = p.price - p.cost;
  const margin = p.price > 0 ? Math.round((each / p.price) * 100) : 0;
  const set = (patch: Partial<Product>) => updateProduct(p.id, patch);

  return (
    <Sheet
      onClose={onClose}
      title={
        <div className="flex items-center gap-3">
          <ProductImage images={p.images} name={p.name} className="h-11 w-11 shrink-0 rounded-xl" iconSize={16} />
          <div className="min-w-0">
            <div className="truncate">{p.name}</div>
            <div className="text-xs font-semibold text-muted-2">{p.stock} in stock</div>
          </div>
        </div>
      }
    >
      {(close) => (
        <div className="flex flex-col">
          {/* Keyed by price so "Sold at" follows a new price or offer. */}
          <Sell key={p.price} p={p} done={close} />

          <section className="mt-6 border-t border-line pt-5">
            <h3 className={sectionTitle}>Stock and price</h3>
            <div className="grid grid-cols-3 gap-2.5">
              <Field label="In stock">
                <input className="field" inputMode="numeric" value={String(p.stock)} onFocus={(e) => e.target.select()} onChange={(e) => set({ stock: num(digits(e.target.value, 5)) })} />
              </Field>
              <Field label="Buying price">
                <input className="field" inputMode="numeric" value={String(p.cost)} onFocus={(e) => e.target.select()} onChange={(e) => set({ cost: num(digits(e.target.value)) })} />
              </Field>
              <Field label="Price now">
                <input className="field" inputMode="numeric" value={String(p.price)} onFocus={(e) => e.target.select()} onChange={(e) => set({ price: num(digits(e.target.value)) })} />
              </Field>
            </div>
            <div className="mt-2.5 text-xs text-muted-2">
              Profit each <span className={`font-bold ${each < 0 ? 'text-bad-ink' : 'text-ok-ink'}`}>{signed(each)}</span> · {margin}% margin
            </div>
          </section>

          <Offer p={p} />
          <Showing p={p} />

          <div className="mt-6 border-t border-line pt-3">
            <button type="button" onClick={() => setShowDetails((s) => !s)} aria-expanded={showDetails} className="flex w-full items-center justify-between py-2 text-[13px] font-semibold">
              Name, photos and description
              <Icon name="chevronDown" size={15} stroke={2.2} className={`text-muted-2 transition-transform duration-200 ${showDetails ? 'rotate-180' : ''}`} />
            </button>
            {showDetails ? <Details p={p} /> : null}
          </div>

          {/* Rare and permanent, so it sits last, small, and asks first. */}
          <button
            type="button"
            onClick={() => {
              if (!window.confirm(`Delete ${p.name}? It leaves the shop and your stock list for good. Past sales stay in your records.`)) return;
              const problem = removeProduct(p.id);
              if (problem) return toast(problem);
              onClose();
              toast('Item deleted');
            }}
            className="mt-6 self-start py-2 text-xs font-semibold text-bad-ink"
          >
            Delete this item
          </button>
        </div>
      )}
    </Sheet>
  );
}
