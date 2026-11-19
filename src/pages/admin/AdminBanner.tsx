import { useState } from 'react';
import { Link } from 'react-router-dom';
import { PageHead } from '../../components/admin/AdminLayout';
import { HeroCarousel } from '../../components/HeroCarousel';
import { Icon } from '../../components/Icon';
import { ProductImage } from '../../components/ProductImage';
import { Sheet } from '../../components/Sheet';
import { resolveBanner, slideName, slidePool, slideProblem, slideProduct } from '../../lib/banner';
import { usePublicProducts } from '../../lib/catalog';
import { ksh } from '../../lib/format';
import { featureProduct, moveSlide, removeSlide, updateSlide, useData } from '../../lib/store';
import type { BannerSlide, PublicProduct } from '../../lib/types';

/** Only said when a slide has nothing to show: why, and how to fill it. */
const EMPTY: Partial<Record<BannerSlide['kind'], string>> = {
  new: 'Nothing is labelled New, so the slide is skipped. Set the label on an item in Inventory.',
  offer: 'Nothing has a was price, so the slide is skipped.',
  clearance: 'Nothing is labelled Clearance, so the slide is skipped.',
};

function Toggle({ on, onChange, label }: { on: boolean; onChange: () => void; label: string }) {
  return (
    <button type="button" role="switch" aria-checked={on} aria-label={label} onClick={onChange} className={`relative h-6 w-10 shrink-0 rounded-full transition-colors duration-200 ${on ? 'bg-ink' : 'bg-line'}`}>
      <span className="switch-knob absolute left-[3px] top-[3px] h-[18px] w-[18px] rounded-full bg-white shadow-sm" style={{ transform: on ? 'translateX(16px)' : 'none' }} />
    </button>
  );
}

/** One slide: her headline, and which product is in the picture. */
function SlideSheet({ slide, products, onClose }: { slide: BannerSlide; products: PublicProduct[]; onClose: () => void }) {
  const pool = slidePool(slide, products);
  const shown = slideProduct(slide, products);
  const standard = resolveBanner([{ ...slide, title: undefined, active: true }], products)[0];

  return (
    <Sheet title={slideName(slide, products)} onClose={onClose}>
      {(close) => (
        <div className="flex flex-col gap-5">
          <label className="flex flex-col gap-1.5 text-[11px] font-semibold text-muted-2">
            Headline
            <input
              className="field"
              value={slide.title ?? ''}
              maxLength={28}
              placeholder={standard?.title ?? "Your headline"}
              onChange={(e) => updateSlide(slide.id, { title: e.target.value || undefined })}
            />
          </label>

          {slide.kind !== 'product' ? (
            <div>
              <div className="text-[11px] font-semibold text-muted-2">Product in the picture</div>
              {pool.length === 0 ? (
                <p className="mt-2 rounded-xl bg-cream px-4 py-3 text-[13px] text-muted">{EMPTY[slide.kind] ?? 'Nothing can show here right now, so the slide is skipped.'}</p>
              ) : (
                <div className="mt-2 divide-y divide-line">
                  <button type="button" onClick={() => updateSlide(slide.id, { productId: undefined })} className="flex w-full items-center justify-between gap-3 py-3 text-left text-[13px] font-semibold">
                    Choose for me
                    {!slide.productId || !pool.some((p) => p.id === slide.productId) ? <Icon name="check" size={16} stroke={2.4} className="text-ok" /> : null}
                  </button>
                  {pool.map((p) => (
                    <button key={p.id} type="button" onClick={() => updateSlide(slide.id, { productId: p.id })} className="flex w-full items-center gap-3 py-2.5 text-left">
                      <ProductImage images={p.images} name={p.name} className="h-10 w-10 shrink-0 rounded-lg" iconSize={14} />
                      <span className="min-w-0 grow">
                        <span className="block truncate text-[13px] font-semibold">{p.name}</span>
                        <span className="block text-xs text-muted-2">{ksh(p.price)}</span>
                      </span>
                      {slide.productId === p.id ? <Icon name="check" size={16} stroke={2.4} className="shrink-0 text-ok" /> : null}
                    </button>
                  ))}
                </div>
              )}
            </div>
          ) : (
            <div className="flex flex-col gap-3">
              {shown ? null : <p className="rounded-xl bg-cream px-4 py-3 text-[13px] text-muted">It’s sold out or hidden, so the slide is skipped until it’s back.</p>}
              <button
                type="button"
                onClick={() => {
                  removeSlide(slide.id);
                  close();
                }}
                className="self-start text-[13px] font-bold text-bad-ink"
              >
                Remove from the banner
              </button>
            </div>
          )}
        </div>
      )}
    </Sheet>
  );
}

/** Pick any product to give it its own slide. */
function FeatureSheet({ products, taken, onClose }: { products: PublicProduct[]; taken: Set<string>; onClose: () => void }) {
  const [q, setQ] = useState('');
  const list = products.filter((p) => p.stock > 0 && !taken.has(p.id) && (!q.trim() || p.name.toLowerCase().includes(q.trim().toLowerCase())));
  return (
    <Sheet title="Feature a product" onClose={onClose}>
      {(close) => (
        <div>
          <input className="field" type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search" aria-label="Search products" />
          <div className="mt-2 divide-y divide-line">
            {list.map((p) => (
              <button
                key={p.id}
                type="button"
                onClick={() => {
                  featureProduct(p.id);
                  close();
                }}
                className="flex w-full items-center gap-3 py-2.5 text-left"
              >
                <ProductImage images={p.images} name={p.name} className="h-10 w-10 shrink-0 rounded-lg" iconSize={14} />
                <span className="min-w-0 grow">
                  <span className="block truncate text-[13px] font-semibold">{p.name}</span>
                  <span className="block text-xs text-muted-2">{ksh(p.price)}</span>
                </span>
                <Icon name="plus" size={16} stroke={2.2} className="shrink-0 text-muted-2" />
              </button>
            ))}
            {list.length === 0 ? <p className="py-6 text-center text-[13px] text-muted-2">Nothing to add.</p> : null}
          </div>
        </div>
      )}
    </Sheet>
  );
}

/**
 * The big card at the top of the home page. She decides which slides play, in what order,
 * the product in each and its headline. A slide with nothing to show is skipped, and says why here.
 */
export default function AdminBanner() {
  const { banner } = useData();
  const products = usePublicProducts();
  const [openId, setOpenId] = useState<string | null>(null);
  const [adding, setAdding] = useState(false);
  const open = banner.find((s) => s.id === openId);
  const taken = new Set(banner.filter((s) => s.kind === 'product').map((s) => s.productId ?? ''));
  const playing = resolveBanner(banner, products);

  return (
    <>
      <PageHead title="Home banner" />
      <div className="mx-auto w-full max-w-3xl px-[18px] py-5 lg:px-10 lg:py-8">
        <div>
          {playing.length ? <HeroCarousel /> : <p className="rounded-[20px] bg-cream px-5 py-8 text-center text-[13px] text-muted">The banner is empty, so the home page starts with Trending now.</p>}
        </div>

        <div className="mt-8 flex items-baseline justify-between">
          <h2 className="text-[13px] font-extrabold">Slides, in order</h2>
          <Link to="/" className="text-xs font-semibold text-muted-2">View the shop</Link>
        </div>
        <div className="mt-2 divide-y divide-line border-y border-line">
          {banner.map((s, i) => {
            const p = slideProduct(s, products);
            const problem = s.active ? slideProblem(s, products) : null;
            const name = slideName(s, products);
            const shown = playing.find((r) => r.id === s.id)?.title;
            // The headline only shows under the name when it says something different.
            const words = shown && shown.toLowerCase() !== name.toLowerCase() ? shown : null;
            return (
              <div key={s.id} className="flex items-center gap-3 py-3">
                <button type="button" onClick={() => setOpenId(s.id)} className="flex min-w-0 grow items-center gap-3 text-left">
                  <ProductImage images={p?.images ?? []} name={p?.name ?? ''} className={`h-11 w-11 shrink-0 rounded-xl ${s.active && p ? '' : 'opacity-40'}`} iconSize={15} />
                  <span className="min-w-0 grow">
                    <span className="block truncate text-[13px] font-semibold">{name}</span>
                    {!s.active || problem || words ? (
                      <span className={`block truncate text-xs ${problem ? 'text-accent' : 'text-muted-2'}`}>{!s.active ? 'Off' : problem ?? words}</span>
                    ) : null}
                  </span>
                </button>
                <span className="flex shrink-0 items-center">
                  <button type="button" aria-label="Move earlier" disabled={i === 0} onClick={() => moveSlide(s.id, -1)} className="flex h-8 w-8 items-center justify-center rounded-full text-muted disabled:text-line">
                    <Icon name="chevronDown" size={16} stroke={2.2} className="rotate-180" />
                  </button>
                  <button type="button" aria-label="Move later" disabled={i === banner.length - 1} onClick={() => moveSlide(s.id, 1)} className="flex h-8 w-8 items-center justify-center rounded-full text-muted disabled:text-line">
                    <Icon name="chevronDown" size={16} stroke={2.2} />
                  </button>
                </span>
                <Toggle on={s.active} onChange={() => updateSlide(s.id, { active: !s.active })} label={`Show ${slideName(s, products)}`} />
              </div>
            );
          })}
        </div>
        <button type="button" onClick={() => setAdding(true)} className="mt-3 flex items-center gap-1.5 text-[13px] font-bold text-accent">
          <Icon name="plus" size={14} stroke={2.4} /> Feature a product
        </button>
      </div>

      {open ? <SlideSheet key={open.id} slide={open} products={products} onClose={() => setOpenId(null)} /> : null}
      {adding ? <FeatureSheet products={products} taken={taken} onClose={() => setAdding(false)} /> : null}
    </>
  );
}
