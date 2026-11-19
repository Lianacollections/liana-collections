import { useRef, useState, type ReactNode } from 'react';
import { CATEGORIES } from '../../lib/config';
import { digits, ksh, num, uid } from '../../lib/format';
import { fileToDataUrl } from '../../lib/image';
import { priceForMargin } from '../../lib/reports';
import { addProduct, storePhoto } from '../../lib/store';
import { toast } from '../../lib/toast';
import type { CategoryId } from '../../lib/types';
import { Icon } from '../Icon';
import { Segmented } from '../Segmented';
import { Sheet } from '../Sheet';

function Field({ label, children }: { label: string; children: ReactNode }) {
  return (
    <label className="flex min-w-0 flex-col gap-1.5 text-[11px] font-semibold text-muted-2">
      {label}
      {children}
    </label>
  );
}

/**
 * Everything a new item needs in one go: name, category, how many, the two prices, and (if she has them)
 * photos and a few words. With a photo she chooses: show it in the shop now, or keep it for stock only.
 * Without one it goes to stock, hidden, and she is asked again when its first photo is added.
 */
export function AddItemSheet({ onClose, onAdded }: { onClose: () => void; onAdded: (id: string, needsPhoto: boolean) => void }) {
  // The id is made now so photos can be saved under it before the item itself is.
  const [id] = useState(() => uid('p'));
  const [name, setName] = useState('');
  const [category, setCategory] = useState<CategoryId>('electronics');
  const [qty, setQty] = useState('');
  const [buy, setBuy] = useState('');
  const [sell, setSell] = useState('');
  const [target, setTarget] = useState('35');
  const [description, setDescription] = useState('');
  const [photos, setPhotos] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);
  const b = num(buy);
  const s = num(sell);
  const each = s - b;
  const both = b > 0 && s > 0;
  const ok = name.trim().length > 0 && both && !busy;
  const suggested = priceForMargin(b, num(target));

  const addPhotos = async (files: FileList | null) => {
    if (!files) return;
    setBusy(true);
    try {
      const added: string[] = [];
      for (const f of Array.from(files).slice(0, 4 - photos.length)) added.push(await storePhoto(await fileToDataUrl(f), id));
      setPhotos((cur) => [...cur, ...added].slice(0, 4));
    } catch (e) {
      toast(e instanceof Error ? e.message : 'Could not add that photo.');
    } finally {
      setBusy(false);
      if (fileRef.current) fileRef.current.value = '';
    }
  };

  const save = (show: boolean, close: () => void) => {
    addProduct({
      id, name: name.trim(), category, price: s, cost: b, stock: num(qty),
      description: description.trim(), images: photos, active: show && photos.length > 0,
    });
    toast(show && photos.length > 0 ? 'Added, and showing in the shop' : 'Added to stock', {
      detail: show && photos.length > 0 ? name.trim() : photos.length ? 'Hidden from the shop' : 'Hidden from the shop until it has a photo',
      image: photos[0],
    });
    close();
    onAdded(id, photos.length === 0);
  };

  return (
    <Sheet title="Add an item" onClose={onClose}>
      {(close) => (
        <div className="flex flex-col gap-4">
          <Field label="Name">
            <input autoFocus className="field" value={name} onChange={(e) => setName(e.target.value.slice(0, 60))} placeholder="e.g. Ring Light 10 inch" />
          </Field>

          <div className="flex flex-col gap-1.5 text-[11px] font-semibold text-muted-2">
            Photos
            <div className="flex flex-wrap gap-2">
              {photos.map((src, i) => (
                <div key={src.slice(-32) + i} className="relative h-16 w-16 overflow-hidden rounded-xl bg-ph">
                  <img src={src} alt="" className="h-full w-full object-cover" />
                  {i > 0 ? (
                    <button type="button" onClick={() => setPhotos([src, ...photos.filter((_, j) => j !== i)])} className="absolute inset-x-0 bottom-0 bg-ink/70 py-0.5 text-[9px] font-bold text-white">
                      Make cover
                    </button>
                  ) : null}
                  <button type="button" aria-label="Remove photo" onClick={() => setPhotos(photos.filter((_, j) => j !== i))} className="absolute right-1 top-1 flex h-5 w-5 items-center justify-center rounded-full bg-white/90 text-ink">
                    <Icon name="x" size={11} stroke={2.4} />
                  </button>
                </div>
              ))}
              {photos.length < 4 ? (
                <button
                  type="button"
                  onClick={() => fileRef.current?.click()}
                  disabled={busy}
                  className="flex h-16 min-w-16 items-center justify-center gap-1.5 rounded-xl border border-dashed border-ph-icon px-3 text-muted-2 disabled:opacity-50"
                >
                  <Icon name={busy ? 'camera' : 'plus'} size={16} stroke={1.8} />
                  {photos.length === 0 ? <span className="text-xs font-semibold">{busy ? 'Adding…' : 'Add photos'}</span> : null}
                </button>
              ) : null}
            </div>
            <input ref={fileRef} type="file" accept="image/*" multiple hidden onChange={(e) => addPhotos(e.target.files)} />
          </div>

          <Segmented label="Category" value={category} onChange={setCategory} options={CATEGORIES.map((c) => ({ id: c.id, label: c.short }))} />
          <div className="grid grid-cols-3 gap-2.5">
            <Field label="How many">
              <input className="field" inputMode="numeric" value={qty} onChange={(e) => setQty(digits(e.target.value, 5))} placeholder="0" />
            </Field>
            <Field label="Buying price">
              <input className="field" inputMode="numeric" value={buy} onChange={(e) => setBuy(digits(e.target.value))} placeholder="KSh" />
            </Field>
            <Field label="Selling price">
              <input className="field" inputMode="numeric" value={sell} onChange={(e) => setSell(digits(e.target.value))} placeholder="KSh" />
            </Field>
          </div>

          {/* Shows once there's a price to work from. */}
          {both ? (
            <div className="text-xs text-muted-2">
              Profit each <span className={`font-bold ${each < 0 ? 'text-bad-ink' : 'text-ok-ink'}`}>{ksh(each)}</span> · {((each / s) * 100).toFixed(0)}% margin
              {num(qty) > 0 ? <> · {ksh(each * num(qty))} if all sell</> : null}
            </div>
          ) : b > 0 ? (
            <div className="text-xs text-muted-2">
              For a{' '}
              <input
                aria-label="Target margin percent"
                inputMode="numeric"
                value={target}
                onChange={(e) => setTarget(digits(e.target.value, 2))}
                className="w-8 rounded-md bg-cream py-0.5 text-center font-bold text-ink outline-none focus:shadow-[0_0_0_1.5px_var(--color-brand)]"
              />
              % margin, sell at{' '}
              <button type="button" onClick={() => setSell(String(suggested))} className="font-bold text-accent underline underline-offset-2">
                {ksh(suggested)}
              </button>
            </div>
          ) : null}

          <Field label="Description (optional)">
            <textarea
              className="field min-h-20 resize-y !font-medium"
              value={description}
              onChange={(e) => setDescription(e.target.value.slice(0, 600))}
              placeholder="What it is, sizes or colours, what's in the box"
            />
          </Field>

          {/* With a photo, she says whether it goes in the shop now. Without one it waits in stock. */}
          {photos.length > 0 ? (
            <div className="mt-1 flex flex-col gap-2">
              <button type="button" disabled={!ok} onClick={() => save(true, close)} className="rounded-full bg-ink py-3.5 text-sm font-bold text-white disabled:bg-line disabled:text-muted-2">
                Add and show in the shop
              </button>
              <button type="button" disabled={!ok} onClick={() => save(false, close)} className="py-2 text-[13px] font-semibold text-muted disabled:text-muted-3">
                Add to stock only
              </button>
            </div>
          ) : (
            <button type="button" disabled={!ok} onClick={() => save(false, close)} className="mt-1 rounded-full bg-ink py-3.5 text-sm font-bold text-white disabled:bg-line disabled:text-muted-2">
              Add to stock
            </button>
          )}
        </div>
      )}
    </Sheet>
  );
}
