import { Link } from 'react-router-dom';
import { useCart } from '../lib/cart';
import { usePublicProducts } from '../lib/catalog';
import { trackCart } from '../lib/analytics';
import { bumpCart } from '../lib/fly';
import { ksh } from '../lib/format';
import { kitAvailable, kitFullPrice } from '../lib/kits';
import { useData } from '../lib/store';
import { toast } from '../lib/toast';
import type { Kit, PublicProduct } from '../lib/types';
import { ProductImage } from './ProductImage';

/**
 * The kit's items as one picture: a big one and the rest stacked beside it.
 * With `leaf`, the photo in the top-right corner gets the big rounded corner, like the other photo cards.
 */
export function KitCollage({ items, className = '', rounded = 'rounded-2xl', leaf = false }: { items: PublicProduct[]; className?: string; rounded?: string; leaf?: boolean }) {
  const [lead, ...rest] = items;
  if (!lead) return null;
  const corner = leaf ? ' rounded-tr-[56px] md:rounded-tr-[84px]' : '';
  return (
    <div className={`grid aspect-square gap-1.5 md:gap-2 ${rest.length > 0 ? 'grid-cols-[1.35fr_1fr]' : ''} ${className}`}>
      <ProductImage images={lead.images} name={lead.name} className={`h-full w-full ${rounded}${rest.length ? '' : corner}`} />
      {rest.length > 0 ? (
        <div className="grid min-h-0 gap-1.5 md:gap-2" style={{ gridTemplateRows: `repeat(${rest.length}, minmax(0, 1fr))` }}>
          {rest.map((p, i) => (
            <ProductImage key={p.id} images={p.images} name={p.name} className={`h-full min-h-0 w-full ${rounded}${i === 0 ? corner : ''}`} />
          ))}
        </div>
      ) : null}
    </div>
  );
}

/** Adds one more complete kit, pops the cart count and offers the way to checkout. The button rolls its cart. */
export function useAddKit() {
  const { addKit } = useCart();
  return (kit: Kit, items: PublicProduct[]) => {
    addKit(kit);
    bumpCart();
    kit.productIds.forEach(trackCart);
    toast('Kit added', { detail: kit.name, image: items[0]?.images[0], action: { label: 'View cart', to: '/checkout' } });
  };
}

export const kitItems = (kit: Kit, products: PublicProduct[]): PublicProduct[] =>
  kit.productIds.map((id) => products.find((p) => p.id === id)).filter((p): p is PublicProduct => !!p);

/** Kits sell a few items together for less. Each card is one link to the kit. */
export function KitsSection() {
  const { kits } = useData();
  const products = usePublicProducts();
  const live = kits.filter((k) => kitAvailable(k, products));
  if (live.length === 0) return null;

  return (
    <section className="pb-12 md:pb-20">
      <h2 className="mb-4 text-lg font-extrabold tracking-tight md:mb-6 md:text-2xl">Kits</h2>
      <div className="grid gap-3 md:grid-cols-2 md:gap-6">
        {live.map((k) => {
          const items = kitItems(k, products);
          const full = kitFullPrice(k, products);
          return (
            <Link key={k.id} to={`/kit/${k.slug}`} className="hover-zoom card flex items-center gap-4 p-3.5 md:gap-5 md:p-5">
              <KitCollage items={items} rounded="rounded-xl" className="w-[128px] shrink-0 md:w-[168px]" />
              <div className="min-w-0">
                <div className="text-[15px] font-extrabold leading-snug md:text-lg">{k.name}</div>
                <p className="mt-1 text-xs leading-relaxed text-muted md:text-[13px]">{k.blurb}</p>
                <div className="mt-2.5 flex flex-wrap items-baseline gap-x-2">
                  <span className="text-[15px] font-extrabold">{ksh(k.price)}</span>
                  <span className="text-xs font-semibold text-muted-3 line-through">{ksh(full)}</span>
                </div>
                <div className="mt-1"><span className="inline-block rounded-full bg-sun px-2 py-0.5 text-[11px] font-bold text-badge-ink">Save {ksh(full - k.price)}</span></div>
              </div>
            </Link>
          );
        })}
      </div>
    </section>
  );
}
