import { Link, useParams } from 'react-router-dom';
import { CartButton } from '../components/CartButton';
import { KitCollage, kitItems, useAddKit } from '../components/Kits';
import { ProductImage } from '../components/ProductImage';
import { usePublicProducts } from '../lib/catalog';
import { ksh } from '../lib/format';
import { kitAvailable, kitFullPrice } from '../lib/kits';
import { useData, useLoaded } from '../lib/store';
import { usePageTitle } from '../lib/hooks';

/** Laid out like a product page: what's in the kit, what it costs apart, and one button. */
export default function KitPage() {
  const loaded = useLoaded();
  const { slug } = useParams();
  const { kits } = useData();
  const products = usePublicProducts();
  const addKit = useAddKit();
  const kit = kits.find((k) => k.slug === slug && k.active);
  usePageTitle(kit ? kit.name : loaded ? 'Kit not found' : null);

  // Live, the shop loads a moment after the page; wait rather than say it is missing.
  if (!loaded) return <div className="min-h-[60vh]" aria-busy="true" />;
  if (!kit) {
    return (
      <div className="mx-auto flex max-w-xl flex-col items-center gap-2 px-6 py-24 text-center">
        <h1 className="text-xl font-extrabold">This kit isn't available</h1>
        <Link to="/shop" className="text-[13px] font-bold text-accent">Back to the shop</Link>
      </div>
    );
  }

  const items = kitItems(kit, products);
  const full = kitFullPrice(kit, products);
  const available = kitAvailable(kit, products);
  const missing = items.filter((p) => p.stock <= 0);

  return (
    <div className="mx-auto max-w-[1312px] pb-16 md:px-16 md:pt-10">
      <div className="md:grid md:grid-cols-2 md:gap-14 lg:gap-20">
        <KitCollage items={items} leaf rounded="rounded-[20px] md:rounded-[26px]" className="px-[18px] pt-4 md:sticky md:top-6 md:self-start md:px-0 md:pt-0" />

        <div className="px-[18px] pt-5 md:px-0 md:pt-2">
          <p className="text-xs font-semibold text-muted-2">Kit, {items.length} items</p>
          <h1 className="mt-1 text-[22px] font-extrabold leading-tight tracking-tight md:text-[34px]">{kit.name}</h1>
          <div className="mt-3 flex items-baseline gap-3">
            <span className="text-2xl font-extrabold md:text-[28px]">{ksh(kit.price)}</span>
            <span className="text-[15px] font-semibold text-muted-3 line-through">{ksh(full)}</span>
          </div>
          <div className="mt-1.5"><span className="inline-block rounded-full bg-sun px-2.5 py-0.5 text-[13px] font-bold text-badge-ink">You save {ksh(full - kit.price)}</span></div>
          <p className="mt-4 max-w-prose text-sm leading-relaxed text-muted">{kit.blurb}</p>

          <CartButton
            price={ksh(kit.price)}
            label={`Add the ${kit.name} to cart, ${ksh(kit.price)}`}
            disabled={!available}
            disabledText="Not available right now"
            onPress={() => addKit(kit, items)}
            className="mt-7 flex w-full max-w-sm rounded-full bg-ink py-3.5 text-sm font-bold text-white hover:bg-ink-2 disabled:bg-line disabled:text-muted-2"
          />
          {missing.length > 0 ? (
            <p className="mt-2 text-xs font-semibold text-bad-ink">{missing.map((p) => p.name).join(', ')} is sold out, so the kit is paused.</p>
          ) : (
            <p className="mt-2 text-xs text-muted-2">The kit price shows in your cart while all {items.length} items are in it.</p>
          )}

          <section className="mt-9">
            <h2 className="text-sm font-extrabold">In the kit</h2>
            <ul className="mt-2 divide-y divide-line border-y border-line">
              {items.map((p) => (
                <li key={p.id}>
                  <Link to={`/product/${p.slug}`} className="flex items-center gap-3.5 py-3">
                    <ProductImage images={p.images} name={p.name} className="h-14 w-14 shrink-0 rounded-xl" />
                    <span className="min-w-0 grow text-[13px] font-semibold leading-snug">{p.name}</span>
                    <span className="shrink-0 text-[13px] font-semibold text-muted tabular-nums">{ksh(p.price)}</span>
                  </Link>
                </li>
              ))}
            </ul>
          </section>
        </div>
      </div>
    </div>
  );
}
