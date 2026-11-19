import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { resolveBanner } from '../lib/banner';
import { onOffer, percentOff, usePublicProducts } from '../lib/catalog';
import { SHOP, waLink } from '../lib/config';
import { fmt, ksh } from '../lib/format';
import { useData } from '../lib/store';
import type { PublicProduct } from '../lib/types';
import { Icon } from './Icon';
import { ProductImage } from './ProductImage';

/* Unhurried on purpose: long enough to read the price, with a slow crossfade between slides. */
const ROTATE_MS = 6500;
const RESUME_MS = 9000;

/*
 * Colours mean the same thing on the phone and the computer layouts:
 * ink for headlines and the main button, sunset yellow for the price, red for anything on clearance.
 */

/**
 * "New this week" becomes heavy capitals "NEW THIS" with "week" in script, like the inspiration's "JUST FOR you".
 * Long headlines (a product's full name) stay all capitals, smaller, and wrap.
 */
function splitHeadline(title: string): { lead: string; script: string } {
  const words = title.trim().split(/\s+/);
  if (words.length < 2 || words.length > 4) return { lead: title.trim(), script: '' };
  return { lead: words.slice(0, -1).join(' '), script: words[words.length - 1] };
}

const LEAD_MAX = 120;

/**
 * Sizes the capitals so their one line runs exactly the width of the text block, like a set poster line:
 * measures the line at 100px, then scales. The block itself narrows on short screens (HeroLayout), so the headline
 * shrinks with it and every edge still lines up. Re-fits when the window changes size or the font finishes loading.
 */
function useFitLine(enabled: boolean) {
  const box = useRef<HTMLDivElement>(null);
  const line = useRef<HTMLSpanElement>(null);
  const [size, setSize] = useState<number | null>(null);
  useLayoutEffect(() => {
    const b = box.current;
    const l = line.current;
    if (!enabled || !b || !l) return;
    const fit = () => {
      const w = b.clientWidth;
      if (!w) return; // hidden (phone layout)
      // Two measurements: letters don't grow exactly in step with the size, so the second pass lands on the edge.
      l.style.fontSize = '100px';
      const natural = l.getBoundingClientRect().width;
      if (!natural) return void (l.style.fontSize = '');
      const first = (100 * w) / natural;
      l.style.fontSize = `${first}px`;
      const measured = l.getBoundingClientRect().width;
      l.style.fontSize = '';
      const exact = measured ? first * (w / measured) * 0.998 : first * 0.99;
      setSize(Math.min(LEAD_MAX, Math.floor(exact * 10) / 10));
    };
    fit();
    const ro = new ResizeObserver(fit);
    ro.observe(b);
    window.addEventListener('resize', fit);
    document.fonts?.ready.then(fit).catch(() => undefined);
    return () => {
      ro.disconnect();
      window.removeEventListener('resize', fit);
    };
  }, [enabled]);
  return { box, line, size };
}

/**
 * The computer headline: heavy capitals on one line the width of the block, with the last word in script tucked
 * under its end. Everything in the block shares the same left and right edges.
 */
export function HeroHeadline({ title, clearance = false }: { title: string; clearance?: boolean }) {
  const { lead, script } = splitHeadline(title);
  const { box, line, size } = useFitLine(!!script);
  const tone = clearance ? 'text-bad-ink' : 'text-ink';
  if (!script) {
    return (
      <div ref={box}>
        <h1 className={`m-0 text-[54px] font-extrabold uppercase leading-[0.98] tracking-[-0.02em] ${tone}`}>{lead}</h1>
      </div>
    );
  }
  return (
    <div ref={box}>
      <h1 className={`m-0 w-fit font-extrabold uppercase leading-[0.9] tracking-[-0.025em] ${tone}`} style={{ fontSize: size ?? 96 }}>
        <span ref={line} className="inline-block whitespace-nowrap">{lead}</span>
        <span className="-mt-[0.3em] block -rotate-[6deg] whitespace-nowrap pr-[0.02em] text-right font-script text-[max(0.78em,64px)] font-normal normal-case leading-[1.1] tracking-normal text-sun [font-variant-ligatures:none] [text-shadow:0_2px_0_rgb(20_20_31/0.12)]">
          {' '}
          {script}
        </span>
      </h1>
    </div>
  );
}

/** The two-part bar under the computer headline, as wide as the headline block: what it is, then the price. */
export function HeroTag({ to, href, left, right, tabIndex }: { to?: string; href?: string; left: ReactNode; right: ReactNode; tabIndex?: number }) {
  const cls = 'mt-8 flex w-full items-stretch';
  const inner = (
    <>
      <span className="flex min-w-0 flex-1 items-center bg-ink px-6 py-4 text-[15px] font-extrabold uppercase leading-[1.25] tracking-[0.04em] text-white">
        <span className="line-clamp-2">{left}</span>
      </span>
      <span className="flex w-[124px] shrink-0 flex-col items-center justify-center bg-sun text-center font-extrabold uppercase leading-none text-badge-ink">{right}</span>
    </>
  );
  if (href) {
    return <a href={href} target="_blank" rel="noopener noreferrer" tabIndex={tabIndex} className={cls}>{inner}</a>;
  }
  return <Link to={to ?? '/shop'} tabIndex={tabIndex} className={cls}>{inner}</Link>;
}

/**
 * The soft round shape behind the computer picture. As wide as its column allows, up to 560px, and never taller than
 * the window minus the header and dots, so the whole picture shows without scrolling (320px at the very least).
 * - bare: just the space, no circle (the banner's slides, whose circle sits in the still layer behind them)
 * - decor: the small shapes around it (see HeroShapes)
 */
export function HeroCircle({ children, bare = false, decor = false }: { children?: ReactNode; bare?: boolean; decor?: boolean }) {
  return (
    <span className="relative mx-auto block aspect-square w-[min(100%,560px,max(320px,calc(100svh_-_170px)))]">
      {bare ? null : <span aria-hidden="true" className="absolute inset-[5%] rounded-full bg-brand/40" />}
      {decor ? <CircleShapes /> : null}
      {children}
    </span>
  );
}

/*
 * The abstract shapes that fill the space around the computer banner. They borrow the page's own forms (the circle,
 * the L's rounded blocks) and colours, sit still, and stay behind the photo and the words.
 */

/** Around the circle: a yellow sun behind the photo's top corner, a thin ring behind its foot, a small grid of dots. */
function CircleShapes() {
  return (
    <span aria-hidden="true" className="pointer-events-none absolute inset-0">
      <span className="absolute right-[4%] top-[2%] h-[21%] w-[21%] rounded-full bg-sun" />
      <span className="absolute -left-[5%] bottom-[5%] h-[30%] w-[30%] rounded-full border-[1.5px] border-ink/20" />
      {/* Exactly 5 × 5 dots (14px apart), so no dot is ever cut in half. */}
      <span className="absolute left-[1%] top-[5%] h-[70px] w-[70px] bg-[radial-gradient(circle,rgb(117_112_232/0.5)_2.2px,transparent_2.7px)] bg-[length:14px_14px]" />
    </span>
  );
}

/** Around the words: a tilted periwinkle pill in the top corner and a soft wave in the bottom corner. */
function CopyShapes() {
  return (
    <span aria-hidden="true" className="pointer-events-none absolute inset-y-0 left-[calc(50%_+_16px)] right-0">
      <span className="absolute right-[3%] top-[5%] h-[18px] w-[48px] -rotate-[24deg] rounded-full bg-brand/45" />
      <span className="absolute left-[4%] top-[9%] h-[10px] w-[10px] rounded-full bg-sun" />
      <svg className="absolute bottom-[6%] right-[5%] w-[92px] text-ink/20" viewBox="0 0 92 16" fill="none">
        <path d="M2 8 q 11 -12 22 0 t 22 0 t 22 0 t 22 0" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
      </svg>
    </span>
  );
}

/** Small round links, as on the inspiration page (the phone has WhatsApp in its tab bar instead). */
export function HeroSocials({ tabIndex }: { tabIndex?: number }) {
  const cls = 'flex h-9 w-9 items-center justify-center rounded-full bg-white text-ink shadow-[0_4px_12px_var(--wash-shadow)] hover:bg-ink hover:text-white';
  return (
    <div className="flex items-center gap-2.5">
      <a href={SHOP.tiktok.url} target="_blank" rel="noopener noreferrer" aria-label="TikTok" tabIndex={tabIndex} className={cls}><Icon name="tiktok" size={15} stroke={2} /></a>
      <a href={SHOP.instagram.url} target="_blank" rel="noopener noreferrer" aria-label="Instagram" tabIndex={tabIndex} className={cls}><Icon name="instagram" size={15} stroke={2} /></a>
      <a href={waLink()} target="_blank" rel="noopener noreferrer" aria-label="WhatsApp" tabIndex={tabIndex} className={cls}><Icon name="whatsapp" size={15} stroke={2} /></a>
    </div>
  );
}

/** The last row of the text block: the link on its left edge, the round links on its right edge. */
export function HeroFoot({ children }: { children: ReactNode }) {
  return <div className="mt-7 flex items-center justify-between gap-6">{children}</div>;
}

/**
 * The computer layout: picture on the left, words on the right. The words' block is up to 540px wide and narrows on
 * short screens (with the picture, see HeroCircle), so the whole banner fits the window's height without scrolling.
 */
export function HeroLayout({ visual, copy, decor = false }: { visual: ReactNode; copy: ReactNode; decor?: boolean }) {
  return (
    <div className="relative grid grid-cols-2 items-center gap-8">
      {decor ? <CopyShapes /> : null}
      <div>{visual}</div>
      <div className="w-full max-w-[min(540px,max(330px,calc((100svh_-_170px)*0.9)))] justify-self-center py-6">{copy}</div>
    </div>
  );
}

/** The price on the phone photo: sunset yellow, like the price block on a computer, with the old price crossed out on offer. */
function PricePill({ p, className = '' }: { p: PublicProduct; className?: string }) {
  return (
    <span className={`flex items-baseline gap-1.5 rounded-full bg-sun px-3.5 py-1.5 text-[13px] font-extrabold text-badge-ink shadow-[0_6px_18px_var(--wash-shadow)] ${className}`}>
      {ksh(p.price)}
      {onOffer(p) ? <s className="text-[11px] font-semibold text-badge-ink/60">{fmt(p.wasPrice!)}</s> : null}
    </span>
  );
}

/**
 * The home page's opening screen.
 * - Phone: one short headline, two pill buttons, and the product large in a card with one big rounded "leaf" corner.
 * - Computer: laid out like the inspiration landing page, with the product in front of a round shape, a heavy headline
 *   with its last word in script, and a two-part price block.
 *
 * The owner chooses the slides, their order and the product in each (admin > Home banner).
 * Auto-rotates every ~6.5s with a slow crossfade, pauses while the shopper is interacting, resumes after a short idle.
 */
export function HeroCarousel() {
  const products = usePublicProducts();
  const { banner } = useData();
  const slides = useMemo(() => resolveBanner(banner, products), [banner, products]);
  const [raw, setIndex] = useState(0);
  const [paused, setPaused] = useState(false);
  const resume = useRef<number | undefined>(undefined);
  const touchX = useRef<number | null>(null);
  const reduced = typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const count = slides.length;
  const index = count ? raw % count : 0;

  useEffect(() => {
    if (paused || reduced || count < 2) return;
    const t = window.setInterval(() => setIndex((i) => (i + 1) % count), ROTATE_MS);
    return () => window.clearInterval(t);
  }, [paused, reduced, count]);

  useEffect(() => () => window.clearTimeout(resume.current), []);

  const hold = useCallback(() => {
    window.clearTimeout(resume.current);
    setPaused(true);
  }, []);
  const release = useCallback((delay = RESUME_MS) => {
    window.clearTimeout(resume.current);
    resume.current = window.setTimeout(() => setPaused(false), delay);
  }, []);
  const go = (i: number) => {
    setIndex((i + count) % count);
    hold();
    release();
  };

  if (count === 0) return null;

  return (
    <div
      className="relative"
      onMouseEnter={hold}
      onMouseLeave={() => release(800)}
      onFocus={hold}
      onBlur={() => release(800)}
      onTouchStart={(e) => { touchX.current = e.touches[0].clientX; hold(); }}
      onTouchEnd={(e) => {
        if (touchX.current !== null) {
          const dx = e.changedTouches[0].clientX - touchX.current;
          if (Math.abs(dx) > 40) go(index + (dx < 0 ? 1 : -1));
        }
        touchX.current = null;
        release();
      }}
      role="region"
      aria-roledescription="carousel"
      aria-label="Featured"
    >
      <div className="grid">
        {/* Computer: the circle and the shapes stay still in one layer behind the slides, which fade in front of it. */}
        <div aria-hidden="true" className="pointer-events-none col-start-1 row-start-1 hidden flex-col justify-center md:flex">
          <HeroLayout decor visual={<HeroCircle decor />} copy={null} />
        </div>
        {slides.map((s, i) => {
          const active = i === index;
          const p = s.product;
          const tab = active ? 0 : -1;
          const clearance = s.kind === 'clearance';
          // The photo settles from a touch larger as its slide fades in: a slow ease-out, with no movement under reduced motion.
          const settle = `[&_img]:transition-[scale] [&_img]:duration-[1600ms] [&_img]:ease-[var(--ease-out-strong)] motion-reduce:[&_img]:scale-100 ${
            active ? '[&_img]:scale-100' : '[&_img]:scale-[1.04]'
          }`;
          return (
            <div
              key={s.id}
              aria-hidden={!active}
              className={`col-start-1 row-start-1 transition-[opacity,filter] duration-[900ms] ease-[var(--ease-in-out-soft)] motion-reduce:duration-300 motion-reduce:filter-none ${
                active ? 'opacity-100 blur-0' : 'pointer-events-none opacity-0 blur-[2px]'
              }`}
            >
              {/* phone */}
              <div className="flex flex-col gap-7 md:hidden">
                <div>
                  {/* One short headline, a few words only. */}
                  <h1 className={`m-0 pb-1 text-[40px] font-extrabold leading-[1.05] tracking-[-0.025em] ${clearance ? 'text-bad-ink' : 'text-ink'}`}>{s.title}</h1>
                  <div className="mt-6 flex gap-3">
                    <Link to={s.to} tabIndex={tab} className="whitespace-nowrap rounded-full bg-ink px-6 py-3 text-sm font-bold text-white shadow-[0_8px_22px_var(--wash-shadow)]">
                      {s.cta}
                    </Link>
                    <Link to="/shop" tabIndex={tab} className="whitespace-nowrap rounded-full bg-white/60 px-6 py-3 text-sm font-semibold text-ink">
                      Shop all
                    </Link>
                  </div>
                </div>
                {/* The product, large, in a card with one big rounded corner. */}
                <Link
                  to={`/product/${p.slug}`}
                  tabIndex={tab}
                  aria-label={p.name}
                  className={`relative block overflow-hidden rounded-[24px] rounded-tr-[72px] bg-white shadow-[0_24px_48px_var(--wash-shadow)] ${settle}`}
                >
                  {/* On a short phone the photo gets a little shorter, so the dots stay above the tab bar. */}
                  <ProductImage images={p.images} name={p.name} eager={i === 0} className="aspect-[5/4] max-h-[max(190px,calc(100svh_-_450px))] w-full" iconSize={44} />
                  <PricePill p={p} className="absolute bottom-3.5 left-3.5" />
                </Link>
              </div>

              {/* computer */}
              <div className="hidden md:block">
                <HeroLayout
                  visual={
                    <Link to={`/product/${p.slug}`} tabIndex={tab} aria-label={p.name} className={`block ${settle}`}>
                      <HeroCircle bare>
                        {/* The product stands in front of the circle and runs past its bottom edge, like the figure in the inspiration. */}
                        <span className="absolute bottom-0 left-1/2 w-[64%] -translate-x-1/2 overflow-hidden rounded-[30px] rounded-tr-[100px] bg-white shadow-[0_24px_48px_var(--wash-shadow)]">
                          <ProductImage images={p.images} name={p.name} eager={i === 0} className="aspect-[4/5] w-full" iconSize={44} />
                        </span>
                      </HeroCircle>
                    </Link>
                  }
                  copy={
                    <>
                      <HeroHeadline title={s.title} clearance={clearance} />
                      <HeroTag
                        to={`/product/${p.slug}`}
                        tabIndex={tab}
                        left={p.name}
                        right={
                          onOffer(p) ? (
                            <>
                              <span className="text-[30px]">{percentOff(p)}%</span>
                              <span className="mt-0.5 text-[18px]">off</span>
                            </>
                          ) : (
                            <>
                              <span className="text-[13px] normal-case">KSh</span>
                              <span className="mt-0.5 text-[24px] tabular-nums">{fmt(p.price)}</span>
                            </>
                          )
                        }
                      />
                      <HeroFoot>
                        <Link to={s.to} tabIndex={tab} className="text-[15px] font-bold text-ink underline decoration-ink/25 decoration-2 underline-offset-[7px] hover:decoration-ink">
                          {s.cta}
                        </Link>
                        <HeroSocials tabIndex={tab} />
                      </HeroFoot>
                    </>
                  }
                />
              </div>
            </div>
          );
        })}
      </div>

      {/* One ink pill slides between the dots: transform only, nothing resizes. It moves as slowly as the slides fade. */}
      {count > 1 ? (
        <div className="mt-5 flex justify-center md:mt-6">
          <div className="relative flex gap-1">
            {slides.map((s, i) => (
              <button
                key={s.id}
                type="button"
                aria-label={`Show slide ${i + 1}: ${s.eyebrow}`}
                aria-current={i === index}
                onClick={() => go(i)}
                className="flex h-4 w-5 items-center justify-center"
              >
                <span className="h-1.5 w-1.5 rounded-full bg-ink/15" />
              </button>
            ))}
            <span
              aria-hidden="true"
              className="pointer-events-none absolute left-0 top-[5px] h-1.5 w-5 rounded-full bg-ink transition-transform duration-700 ease-[var(--ease-in-out-soft)] motion-reduce:duration-200"
              style={{ transform: `translateX(${index * 24}px)` }}
            />
          </div>
        </div>
      ) : null}
    </div>
  );
}
