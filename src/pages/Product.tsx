import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { Link, useParams } from 'react-router-dom';
import { CartButton } from '../components/CartButton';
import { Icon } from '../components/Icon';
import { ProductCard } from '../components/ProductCard';
import { ProductImage } from '../components/ProductImage';
import { categoryName, usePublicProducts } from '../lib/catalog';
import { waLink } from '../lib/config';
import { ksh } from '../lib/format';
import { kitAvailable, kitFullPrice } from '../lib/kits';
import { useData, useLoaded } from '../lib/store';
import { useAddToCart } from '../lib/useAddToCart';
import { trackProduct } from '../lib/analytics';
import { usePageTitle } from '../lib/hooks';

/**
 * One main action: the cart button (a cart icon and the price; the cart rolls across it when tapped). Quantity is changed in the cart, where the total is visible.
 * WhatsApp is the alternative, so it is a link, not a second big button.
 */
export default function ProductPage() {
  const loaded = useLoaded();
  const { slug } = useParams();
  const products = usePublicProducts();
  const { kits } = useData();
  const addToCart = useAddToCart();
  const [shot, setShot] = useState(0);

  const p = products.find((x) => x.slug === slug);
  usePageTitle(p ? p.name : loaded ? 'Product not found' : null);
  // Counted for the owner's "most viewed" list.
  useEffect(() => {
    if (p?.id) trackProduct(p.id);
  }, [p?.id]);
  // Live, the shop loads a moment after the page; wait rather than say it is missing.
  if (!loaded) return <div className="min-h-[60vh]" aria-busy="true" />;
  if (!p) {
    return (
      <div className="mx-auto flex max-w-xl flex-col items-center gap-2 px-6 py-24 text-center">
        <h1 className="text-xl font-extrabold">This product isn't available</h1>
        <Link to="/shop" className="text-[13px] font-bold text-accent">Back to the shop</Link>
      </div>
    );
  }

  const soldOut = p.stock <= 0;
  const onSale = p.wasPrice !== undefined && p.wasPrice > p.price;
  const stock = soldOut
    ? { text: 'Sold out', cls: 'text-bad-ink' }
    : p.stock <= 3
      ? { text: `Only ${p.stock} left`, cls: 'inline-block rounded-full bg-bad-tint px-2.5 py-0.5 text-bad-ink' }
      : { text: 'In stock', cls: 'text-ok' };
  const kit = kits.find((k) => k.productIds.includes(p.id) && kitAvailable(k, products));
  const related = [...products.filter((x) => x.category === p.category), ...products.filter((x) => x.category !== p.category)]
    .filter((x) => x.id !== p.id && x.stock > 0)
    .slice(0, 4);
  const message = `Hi Liana Collections, I'd like to order: ${p.name} (${ksh(p.price)})`;
  const onAdd = () => addToCart(p, 1);
  const addLabel = `Add ${p.name} to cart, ${ksh(p.price)}`;

  return (
    <div className="mx-auto max-w-[1312px] pb-28 md:px-16 md:pb-20 md:pt-10">
      <div className="md:grid md:grid-cols-2 md:gap-14 lg:gap-20">
        <div className="px-[18px] pt-2 md:sticky md:top-6 md:self-start md:px-0 md:pt-0">
          <ProductImage images={p.images[shot] ? [p.images[shot]] : []} name={p.name} eager className="aspect-square w-full rounded-[24px] rounded-tr-[72px] bg-white shadow-[0_18px_40px_var(--wash-shadow)] md:rounded-[30px] md:rounded-tr-[100px]" iconSize={44} />
          {p.images.length > 1 ? (
            <div className="mt-3 flex gap-2">
              {p.images.map((src, i) => (
                <button
                  key={src}
                  type="button"
                  onClick={() => setShot(i)}
                  aria-label={`Photo ${i + 1}`}
                  aria-pressed={i === shot}
                  className={`h-14 w-14 overflow-hidden rounded-xl transition-opacity duration-200 ${i === shot ? 'opacity-100 ring-2 ring-ink ring-offset-2 ring-offset-cream' : 'opacity-60 hover:opacity-100'}`}
                >
                  <img src={src} alt="" className="h-full w-full object-cover" />
                </button>
              ))}
            </div>
          ) : null}
        </div>

        <div className="px-[18px] pt-5 md:px-0 md:pt-2">
          <Link to={`/shop?filter=${p.category}`} className="text-xs font-semibold text-muted-2 hover:text-ink">
            {categoryName(p.category)}
          </Link>
          <h1 className="mt-1 text-[22px] font-extrabold leading-tight tracking-tight md:text-[34px]">{p.name}</h1>
          <div className="mt-3 flex items-baseline gap-3">
            <span className="text-2xl font-extrabold md:text-[28px]">{ksh(p.price)}</span>
            {onSale ? <span className="text-[15px] font-semibold text-muted-3 line-through">{ksh(p.wasPrice!)}</span> : null}
          </div>
          <div className={`mt-1 text-[13px] font-semibold ${stock.cls}`}>{stock.text}</div>
          <p className="mt-4 max-w-prose text-sm leading-relaxed text-muted">{p.description}</p>

          <CartButton
            price={ksh(p.price)}
            label={addLabel}
            disabled={soldOut}
            disabledText="Sold out"
            onPress={onAdd}
            className="mt-7 hidden w-full max-w-sm rounded-full bg-ink py-3.5 text-sm font-bold text-white hover:bg-ink-2 disabled:bg-line disabled:text-muted-2 md:flex"
          />
          <div className="mt-4 flex flex-wrap gap-x-5 gap-y-2 text-[13px] font-semibold">
            <a href={waLink(message)} target="_blank" rel="noreferrer" className="hidden items-center gap-1.5 text-ok md:flex">
              <Icon name="whatsapp" size={15} stroke={2} /> Order on WhatsApp
            </a>
            <Link to="/chat" className="flex items-center gap-1 text-accent md:text-muted md:hover:text-ink">
              Questions? Chat with us <Icon name="chevronRight" size={13} stroke={2.2} />
            </Link>
          </div>

          {kit ? (
            <Link to={`/kit/${kit.slug}`} className="mt-6 flex max-w-sm items-center gap-3 rounded-2xl bg-tint px-4 py-3.5">
              <Icon name="layers" size={18} stroke={2} className="shrink-0 text-accent" />
              <span className="min-w-0 grow text-[13px] leading-snug">
                <span className="font-bold">Part of the {kit.name}.</span>{' '}
                <span className="text-muted">All {kit.productIds.length} for {ksh(kit.price)}, save {ksh(kitFullPrice(kit, products) - kit.price)}.</span>
              </span>
              <Icon name="chevronRight" size={15} stroke={2} className="shrink-0 text-muted-3" />
            </Link>
          ) : null}

          {p.specs.length > 0 ? (
            <section className="mt-9">
              <h2 className="text-sm font-extrabold">Details</h2>
              <dl className="mt-2 divide-y divide-line border-y border-line text-[13px]">
                {p.specs.map((s) => (
                  <div key={s.label} className="flex justify-between gap-6 py-3">
                    <dt className="text-muted-2">{s.label}</dt>
                    <dd className="text-right font-semibold">{s.value}</dd>
                  </div>
                ))}
              </dl>
            </section>
          ) : null}
        </div>
      </div>

      {related.length > 0 ? (
        <section className="mt-14 px-[18px] md:mt-24 md:px-0">
          <h2 className="mb-4 text-lg font-extrabold tracking-tight md:mb-6 md:text-2xl">You may also like</h2>
          <div className="stagger grid grid-cols-2 gap-x-3 gap-y-6 md:grid-cols-4 md:gap-x-6">
            {related.map((r) => (
              <div key={r.id} className="flex flex-col">
                <ProductCard product={r} />
              </div>
            ))}
          </div>
        </section>
      ) : null}

      {/* Phone actions. Portalled: the page's enter animation would otherwise pin this bar to the page. */}
      {createPortal(
        <div className="fixed inset-x-0 bottom-0 z-40 flex gap-2.5 border-t border-line bg-white px-[18px] pb-[max(16px,env(safe-area-inset-bottom))] pt-3 md:hidden">
          <a
            href={waLink(message)}
            target="_blank"
            rel="noreferrer"
            aria-label="Order on WhatsApp"
            className="flex w-[52px] shrink-0 items-center justify-center rounded-full bg-ok-tint text-ok"
          >
            <Icon name="whatsapp" size={20} stroke={2} />
          </a>
          <CartButton
            price={ksh(p.price)}
            label={addLabel}
            disabled={soldOut}
            disabledText="Sold out"
            onPress={onAdd}
            className="flex flex-1 rounded-full bg-ink py-3.5 text-sm font-bold text-white disabled:bg-line disabled:text-muted-2"
          />
        </div>,
        document.body,
      )}
    </div>
  );
}
