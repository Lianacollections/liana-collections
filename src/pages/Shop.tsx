import { useEffect, useMemo, useRef } from 'react';
import { useLocation, useSearchParams } from 'react-router-dom';
import { Icon } from '../components/Icon';
import { ProductCard } from '../components/ProductCard';
import { matchesFilter, SHOP_FILTERS, usePublicProducts, type ShopFilter } from '../lib/catalog';
import { waLink } from '../lib/config';
import { usePageTitle } from '../lib/hooks';
import { useLoaded } from '../lib/store';

export function NothingYet() {
  return (
    <div className="flex flex-col items-center gap-3 py-20 text-center">
      <div className="text-[15px] font-extrabold">New items are on the way</div>
      <p className="m-0 max-w-xs text-[13px] text-muted">Ask us on WhatsApp what is in the shop today.</p>
      <a href={waLink('Hi Liana, what do you have in the shop today?')} target="_blank" rel="noopener noreferrer" className="mt-1 rounded-full bg-ink px-6 py-3 text-[13px] font-bold text-white">
        Chat on WhatsApp
      </a>
    </div>
  );
}

type Sort = 'popular' | 'new' | 'low' | 'high';
const SORTS: { id: Sort; label: string }[] = [
  { id: 'popular', label: 'Popular' },
  { id: 'new', label: 'Newest' },
  { id: 'low', label: 'Lowest price' },
  { id: 'high', label: 'Highest price' },
];

/** Categories live in the header pills, so this page only adds what they can't: search and order. */
export default function Shop() {
  const products = usePublicProducts();
  const loaded = useLoaded();
  const [params, setParams] = useSearchParams();
  const { hash } = useLocation();
  const searchRef = useRef<HTMLInputElement>(null);

  const filter = (params.get('filter') as ShopFilter) || 'all';
  const q = params.get('q') ?? '';
  const sort = (params.get('sort') as Sort) || 'popular';
  usePageTitle(q ? `Search: ${q}` : filter === 'all' ? 'Shop' : SHOP_FILTERS.find((f) => f.id === filter)?.label ?? 'Shop');

  useEffect(() => {
    if (hash === '#search') searchRef.current?.focus();
  }, [hash]);

  const set = (key: string, value: string) => {
    const next = new URLSearchParams(params);
    if (value) next.set(key, value);
    else next.delete(key);
    setParams(next, { replace: true });
  };

  const list = useMemo(() => {
    const needle = q.trim().toLowerCase();
    const out = products.filter((p) => matchesFilter(p, filter) && (!needle || `${p.name} ${p.description}`.toLowerCase().includes(needle)));
    // Sold-out items go last so the first screen is always things she can sell today.
    const inStockFirst = (a: number, b: number) => a - b;
    if (sort === 'low') out.sort((a, b) => a.price - b.price);
    else if (sort === 'high') out.sort((a, b) => b.price - a.price);
    else if (sort === 'new') out.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
    else out.sort((a, b) => a.rank - b.rank);
    return out.sort((a, b) => inStockFirst(a.stock > 0 ? 0 : 1, b.stock > 0 ? 0 : 1));
  }, [products, filter, q, sort]);

  const title = filter === 'all' ? 'All products' : SHOP_FILTERS.find((f) => f.id === filter)?.label ?? 'Shop';

  return (
    <div className="mx-auto max-w-[1312px] px-[18px] pb-14 pt-5 md:px-16 md:pb-20 md:pt-10">
      <div className="flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
        <div>
          {/* Clearance is red wherever it appears: the pill, the badges, the home banner and this heading. */}
          <h1 className={`text-xl font-extrabold tracking-tight md:text-[28px] ${filter === 'clearance' ? 'text-bad-ink' : ''}`}>{title}</h1>
          <div className={`mt-0.5 text-[13px] text-muted-2 ${loaded ? '' : 'invisible'}`}>{list.length} {list.length === 1 ? 'product' : 'products'}</div>
        </div>
        <div className="flex items-center gap-2">
          <label className="flex min-w-0 flex-1 items-center gap-2 rounded-full bg-white px-4 shadow-card-sm focus-within:shadow-[0_0_0_1.5px_var(--color-brand)] md:w-72 md:flex-none">
            <Icon name="search" size={15} className="shrink-0 text-muted-2" />
            <input
              ref={searchRef}
              type="search"
              enterKeyHint="search"
              value={q}
              onChange={(e) => set('q', e.target.value)}
              placeholder="Search"
              aria-label="Search products"
              className="min-w-0 flex-1 bg-transparent py-2.5 text-[13px] outline-none"
            />
          </label>
          <label className="relative flex shrink-0 items-center">
            <span className="sr-only">Sort</span>
            <select
              value={sort}
              onChange={(e) => set('sort', e.target.value === 'popular' ? '' : e.target.value)}
              className="cursor-pointer appearance-none rounded-full bg-white py-2.5 pl-4 pr-8 text-[13px] font-bold shadow-card-sm outline-none"
            >
              {SORTS.map((s) => <option key={s.id} value={s.id}>{s.label}</option>)}
            </select>
            <Icon name="chevronDown" size={13} stroke={2.2} className="pointer-events-none absolute right-3 text-muted" />
          </label>
        </div>
      </div>

      {!loaded ? (
        <div className="min-h-[50vh]" aria-busy="true" />
      ) : products.length === 0 ? (
        <NothingYet />
      ) : list.length === 0 ? (
        <div className="flex flex-col items-center gap-2 py-24 text-center">
          <div className="text-[15px] font-extrabold">{q ? `Nothing matches “${q}”` : `Nothing in ${title} right now`}</div>
          <button type="button" onClick={() => setParams({}, { replace: true })} className="text-[13px] font-bold text-accent">
            Show everything
          </button>
        </div>
      ) : (
        <div className="stagger mt-6 grid grid-cols-2 gap-x-3 gap-y-6 md:mt-8 md:grid-cols-3 md:gap-x-6 md:gap-y-10 lg:grid-cols-4">
          {list.map((p) => (
            <div key={p.id} className="flex flex-col">
              <ProductCard product={p} />
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
