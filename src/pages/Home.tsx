import { Link } from 'react-router-dom';
import { HeroCarousel, HeroCircle, HeroFoot, HeroHeadline, HeroLayout, HeroSocials, HeroTag } from '../components/HeroCarousel';
import { LogoMark } from '../components/Logo';
import { KitsSection } from '../components/Kits';
import { ProductCard } from '../components/ProductCard';
import { FollowAlong, VisitShop } from '../components/Social';
import { usePublicProducts } from '../lib/catalog';
import { waLink } from '../lib/config';
import { usePageTitle } from '../lib/hooks';
import { useLoaded } from '../lib/store';

export default function Home() {
  const products = usePublicProducts();
  const loaded = useLoaded();
  usePageTitle();

  return (
    <div className="mx-auto max-w-[1312px] px-[18px] md:px-16">
      <section className="pb-2 pt-3 md:pt-4">
        <HeroCarousel />
      </section>

      {/* A brand-new shop has nothing to list yet; the section appears with the first product. */}
      {products.length > 0 ? (
        <section className="pb-12 pt-6 md:pb-20 md:pt-12">
          <div className="mb-4 flex items-baseline justify-between md:mb-6">
            <h2 className="text-lg font-extrabold tracking-tight md:text-2xl">Trending now</h2>
            <Link to="/shop" className="text-[13px] font-bold text-accent">See all</Link>
          </div>
          <div className="stagger grid grid-cols-2 gap-x-3 gap-y-6 md:grid-cols-4 md:gap-x-6 md:gap-y-10">
            {products.slice(0, 8).map((p) => (
              <div key={p.id} className="flex flex-col">
                <ProductCard product={p} />
              </div>
            ))}
          </div>
        </section>
      ) : loaded ? (
        // Nothing listed yet (or everything sold out and hidden): a plain headline and a way to ask on a phone;
        // on a computer, the same opening screen with her logo in the circle.
        <section className="pb-10 pt-6 md:pb-16 md:pt-4">
          <div className="md:hidden">
            <h1 className="m-0 pb-1 text-[40px] font-extrabold leading-[1.05] tracking-[-0.025em]">New stock is coming</h1>
            <p className="mt-3 text-[15px] text-muted">Ask us on WhatsApp what is in the shop today.</p>
            <a
              href={waLink('Hi Liana, what do you have in the shop today?')}
              target="_blank"
              rel="noopener noreferrer"
              className="mt-6 inline-block whitespace-nowrap rounded-full bg-ink px-6 py-3 text-sm font-bold text-white shadow-[0_8px_22px_var(--wash-shadow)]"
            >
              Chat on WhatsApp
            </a>
          </div>
          <div className="hidden md:block">
          <HeroLayout
            decor
            visual={
              <HeroCircle decor>
                <LogoMark className="absolute left-1/2 top-1/2 w-[36%] -translate-x-1/2 -translate-y-1/2 drop-shadow-[0_18px_30px_var(--wash-shadow)]" />
              </HeroCircle>
            }
            copy={
              <>
                <HeroHeadline title="Stock coming soon" />
                <HeroTag
                  href={waLink('Hi Liana, what do you have in the shop today?')}
                  left="Ask what's in today"
                  right={<span className="text-[17px]">WhatsApp</span>}
                />
                <HeroFoot>
                  {/* One line at any width: the full address is in the footer and the Visit the shop block. */}
                  <span className="truncate whitespace-nowrap text-[15px] text-muted">Dynamic Mall, Nairobi CBD</span>
                  <HeroSocials />
                </HeroFoot>
              </>
            }
          />
          </div>
        </section>
      ) : null}

      <KitsSection />

      {/* Side by side on a computer, so the end of the page is not one narrow column. */}
      <div className="grid grid-cols-1 gap-10 pb-14 pt-2 md:grid-cols-2 md:gap-16 md:pb-16">
        <FollowAlong />
        <VisitShop />
      </div>
    </div>
  );
}
