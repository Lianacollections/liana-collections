import { useMemo, useState } from 'react';
import { ksh } from '../../lib/format';
import { useData } from '../../lib/store';
import { Icon } from '../Icon';
import { ProductImage } from '../ProductImage';
import { Sheet } from '../Sheet';
import { Sell } from './ProductSheet';

/**
 * "Log sale" from the sales history: pick what sold, then the same quantity, price and where-it-sold form as on a
 * product. The items she sells most often this month come first, so the usual ones are a tap away.
 */
export function LogSaleSheet({ onClose }: { onClose: () => void }) {
  const { products, sales } = useData();
  const [search, setSearch] = useState('');
  const [pickedId, setPickedId] = useState<string | null>(null);
  const picked = products.find((p) => p.id === pickedId);

  const list = useMemo(() => {
    const since = Date.now() - 30 * 86_400_000;
    const sold = new Map<string, number>();
    for (const s of sales) if (new Date(s.at).getTime() >= since) sold.set(s.productId, (sold.get(s.productId) ?? 0) + s.qty);
    const q = search.trim().toLowerCase();
    return products
      .filter((p) => !q || p.name.toLowerCase().includes(q))
      .sort((a, b) => Number(b.stock > 0) - Number(a.stock > 0) || (sold.get(b.id) ?? 0) - (sold.get(a.id) ?? 0) || a.name.localeCompare(b.name));
  }, [products, sales, search]);

  return (
    <Sheet title="Log a sale" onClose={onClose}>
      {(close) =>
        picked ? (
          <div className="flex flex-col gap-4">
            <div className="flex items-center gap-3">
              <ProductImage images={picked.images} name={picked.name} className="h-12 w-12 shrink-0 rounded-xl" iconSize={16} />
              <div className="min-w-0 grow">
                <div className="truncate text-[13px] font-bold">{picked.name}</div>
                <div className="text-xs text-muted-2">{picked.stock} in stock</div>
              </div>
              <button type="button" onClick={() => setPickedId(null)} className="shrink-0 rounded-full px-2.5 py-1.5 text-xs font-semibold text-accent hover:bg-cream">
                Change
              </button>
            </div>
            {/* Keyed, so switching to another item starts its form afresh at that item's price. */}
            <Sell key={picked.id} p={picked} done={close} />
          </div>
        ) : (
          <div className="flex flex-col gap-2">
            <label className="flex items-center gap-2 rounded-[10px] bg-cream px-3.5">
              <Icon name="search" size={16} className="shrink-0 text-muted-2" />
              <input
                autoFocus
                aria-label="Find the item"
                className="h-[46px] min-w-0 grow bg-transparent text-base outline-none placeholder:text-muted-3"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="What sold?"
              />
            </label>
            <div className="divide-y divide-line">
              {list.map((p) => (
                <button
                  key={p.id}
                  type="button"
                  disabled={p.stock === 0}
                  onClick={() => setPickedId(p.id)}
                  className="flex w-full items-center gap-3 py-2.5 text-left disabled:opacity-45"
                >
                  <ProductImage images={p.images} name={p.name} className="h-10 w-10 shrink-0 rounded-lg" iconSize={14} />
                  <span className="min-w-0 grow">
                    <span className="block truncate text-[13px] font-semibold">{p.name}</span>
                    <span className="block text-xs text-muted-2">{p.stock === 0 ? 'Sold out' : `${ksh(p.price)} · ${p.stock} in stock`}</span>
                  </span>
                </button>
              ))}
              {list.length === 0 ? <p className="py-6 text-center text-[13px] text-muted-2">Nothing called “{search.trim()}”.</p> : null}
            </div>
          </div>
        )
      }
    </Sheet>
  );
}
