import { useState } from 'react';
import { digits, ksh, num } from '../../lib/format';
import { addKit, removeKit, updateKit, useData } from '../../lib/store';
import { toast } from '../../lib/toast';
import type { Kit } from '../../lib/types';
import { Icon } from '../Icon';
import { ProductImage } from '../ProductImage';
import { Sheet } from '../Sheet';

/**
 * A kit is a few products sold together for less. The profit line updates as she types the price,
 * so she can see straight away whether the saving she offers still leaves her a margin.
 */
export function KitSheet({ kitId, onClose }: { kitId: string | 'new'; onClose: () => void }) {
  const { kits, products } = useData();
  const existing = kitId === 'new' ? undefined : kits.find((k) => k.id === kitId);
  const [name, setName] = useState(existing?.name ?? '');
  const [blurb, setBlurb] = useState(existing?.blurb ?? '');
  const [ids, setIds] = useState<string[]>(existing?.productIds ?? []);
  const [price, setPrice] = useState(existing ? String(existing.price) : '');
  const [active, setActive] = useState(existing?.active ?? true);
  const [search, setSearch] = useState('');
  const [error, setError] = useState('');

  const chosen = ids.map((id) => products.find((p) => p.id === id)).filter((p) => !!p);
  const full = chosen.reduce((a, p) => a + p!.price, 0);
  const cost = chosen.reduce((a, p) => a + p!.cost, 0);
  const each = num(price);
  const q = search.trim().toLowerCase();
  const list = products
    .filter((p) => p.active && (!q || p.name.toLowerCase().includes(q)))
    .sort((a, b) => Number(!ids.includes(a.id)) - Number(!ids.includes(b.id)) || a.rank - b.rank);
  const toggle = (id: string) => setIds((cur) => (cur.includes(id) ? cur.filter((x) => x !== id) : [...cur, id]));

  const save = (close: () => void) => {
    setError('');
    if (!name.trim()) return setError('Give the kit a name.');
    if (ids.length < 2) return setError('Choose at least two items.');
    if (each <= 0 || each >= full) return setError(`The kit price should be below ${ksh(full)}, what the items cost apart.`);
    const data: Omit<Kit, 'id' | 'slug'> = { name: name.trim(), blurb: blurb.trim(), productIds: ids, price: each, active };
    if (existing) updateKit(existing.id, data);
    else addKit(data);
    toast(existing ? 'Kit saved' : 'Kit added', { detail: name.trim() });
    close();
  };

  return (
    <Sheet onClose={onClose} title={existing ? existing.name : 'New kit'}>
      {(close) => (
        <div className="flex flex-col gap-4">
          <div>
            <label className="label" htmlFor="kit-name">Name</label>
            <input id="kit-name" className="field" value={name} onChange={(e) => setName(e.target.value)} placeholder="TikTok Creator Kit" />
          </div>
          <div>
            <label className="label" htmlFor="kit-blurb">One line on who it’s for</label>
            <input id="kit-blurb" className="field" value={blurb} onChange={(e) => setBlurb(e.target.value)} placeholder="Light, stand and mic for filming at home." />
          </div>

          <div>
            <div className="label">Items {ids.length > 0 ? <span className="font-semibold text-muted-2">({ids.length} chosen)</span> : null}</div>
            <input type="search" className="field mb-2" value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search products" aria-label="Search products" />
            <div className="scroll-y max-h-56 divide-y divide-line rounded-xl border border-line bg-white">
              {list.map((p) => {
                const on = ids.includes(p.id);
                return (
                  <button key={p.id} type="button" onClick={() => toggle(p.id)} aria-pressed={on} className="flex w-full items-center gap-3 px-3 py-2 text-left">
                    <span className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-md border ${on ? 'border-ink bg-ink text-white' : 'border-ph-icon'}`}>
                      {on ? <Icon name="check" size={12} stroke={3} /> : null}
                    </span>
                    <ProductImage images={p.images} name={p.name} className="h-9 w-9 shrink-0 rounded-lg" iconSize={13} />
                    <span className="min-w-0 grow truncate text-[13px] font-semibold">{p.name}</span>
                    <span className="shrink-0 text-xs text-muted-2 tabular-nums">{ksh(p.price)}</span>
                  </button>
                );
              })}
            </div>
          </div>

          <div>
            <label className="label" htmlFor="kit-price">Kit price</label>
            <input id="kit-price" className="field" inputMode="numeric" value={price} onChange={(e) => setPrice(digits(e.target.value))} placeholder={full ? String(Math.round((full * 0.9) / 50) * 50) : ''} />
            {chosen.length >= 2 ? (
              <p className="mt-2 text-xs leading-relaxed text-muted">
                Apart: {ksh(full)}.
                {each > 0 && each < full ? (
                  <>
                    {' '}Customer saves <span className="font-bold text-accent">{ksh(full - each)}</span>, you make{' '}
                    <span className={`font-bold ${each - cost < 0 ? 'text-bad-ink' : 'text-ok-ink'}`}>{ksh(each - cost)}</span> on the kit.
                  </>
                ) : null}
              </p>
            ) : null}
          </div>

          <button type="button" role="switch" aria-checked={active} onClick={() => setActive((a) => !a)} className="flex items-center justify-between py-1 text-left text-[13px] font-semibold">
            Show in the shop
            <span className={`relative h-6 w-10 shrink-0 rounded-full transition-colors duration-200 ${active ? 'bg-ink' : 'bg-line'}`}>
              <span className="switch-knob absolute left-[3px] top-[3px] h-[18px] w-[18px] rounded-full bg-white shadow-sm" style={{ transform: active ? 'translateX(16px)' : 'none' }} />
            </span>
          </button>

          {error ? <div role="alert" className="rise text-xs font-semibold text-bad-ink">{error}</div> : null}
          <button type="button" onClick={() => save(close)} className="rounded-xl bg-ink py-3.5 text-sm font-bold text-white">
            {existing ? 'Save kit' : 'Add kit'}
          </button>
          {existing ? (
            <button
              type="button"
              onClick={() => {
                removeKit(existing.id);
                toast('Kit deleted', { detail: existing.name });
                close();
              }}
              className="py-1 text-[13px] font-semibold text-bad-ink"
            >
              Delete kit
            </button>
          ) : null}
        </div>
      )}
    </Sheet>
  );
}
