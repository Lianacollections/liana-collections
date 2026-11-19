import { categoryName, onOffer, percentOff } from './catalog';
import type { BannerSlide, CategoryId, PublicProduct } from './types';

/** A banner slide ready to show: one short headline, a link and the product in the picture. */
export interface ResolvedSlide {
  id: string;
  kind: BannerSlide['kind'];
  /** What kind of slide it is, for screen readers and the owner's list (not shown on the banner). */
  eyebrow: string;
  /** The headline: a few words only. Her own, if she wrote one. */
  title: string;
  to: string;
  cta: string;
  product: PublicProduct;
}

const byDiscount = (a: PublicProduct, b: PublicProduct) => percentOff(b) - percentOff(a);
const newestFirst = (a: PublicProduct, b: PublicProduct) => b.createdAt.localeCompare(a.createdAt);

/**
 * Standard headline for each department, used until she writes her own. Kept to a few words, and at least two, so the
 * computer banner can set the last word in script and stretch the rest across the line.
 */
const DEPARTMENT: Record<CategoryId, string> = {
  electronics: 'Electronics & gadgets',
  'health-home': 'Health & home essentials',
  accessories: 'Everyday accessories',
};

/** What a slide can show, best first. Only products in stock, so the banner never offers what she can't sell. */
export function slidePool(slide: BannerSlide, products: PublicProduct[]): PublicProduct[] {
  const live = products.filter((p) => p.stock > 0);
  switch (slide.kind) {
    case 'new':
      return live.filter((p) => p.badge === 'New').sort(newestFirst);
    case 'offer':
      return live.filter((p) => onOffer(p) && p.badge !== 'Clearance').sort(byDiscount);
    case 'clearance':
      return live.filter((p) => p.badge === 'Clearance').sort(byDiscount);
    case 'category':
      return live.filter((p) => p.category === slide.category);
    case 'product':
      return live.filter((p) => p.id === slide.productId);
  }
}

/** The product in the picture: her choice while it still qualifies, otherwise the best one. */
export function slideProduct(slide: BannerSlide, products: PublicProduct[]): PublicProduct | undefined {
  const pool = slidePool(slide, products);
  return pool.find((p) => p.id === slide.productId) ?? pool[0];
}

/** The slide's name in the owner's list. */
export function slideName(slide: BannerSlide, products: PublicProduct[]): string {
  if (slide.kind === 'new') return 'New in';
  if (slide.kind === 'offer') return 'On offer';
  if (slide.kind === 'clearance') return 'Clearance sale';
  if (slide.kind === 'category') return slide.category ? categoryName(slide.category) : 'Department';
  return products.find((p) => p.id === slide.productId)?.name ?? 'A product';
}

/** Why a switched-on slide is not showing, in her words. */
export function slideProblem(slide: BannerSlide, products: PublicProduct[]): string | null {
  if (slideProduct(slide, products)) return null;
  if (slide.kind === 'new') return 'Hidden: nothing labelled New is in stock';
  if (slide.kind === 'offer') return 'Hidden: nothing has an old price right now';
  if (slide.kind === 'clearance') return 'Hidden: nothing labelled Clearance is in stock';
  if (slide.kind === 'category') return 'Hidden: nothing in stock here';
  return 'Hidden: sold out or not shown in the shop';
}

function resolve(slide: BannerSlide, products: PublicProduct[]): ResolvedSlide | null {
  const product = slideProduct(slide, products);
  if (!slide.active || !product) return null;
  const pool = [product, ...slidePool(slide, products).filter((p) => p.id !== product.id)];
  const own = slide.title?.trim();
  const headline = (standard: string) => own || standard;

  switch (slide.kind) {
    case 'new':
      return { id: slide.id, kind: slide.kind, eyebrow: 'New in', title: headline('New this week'), to: '/shop?filter=new', cta: 'See new in', product };
    case 'offer': {
      const most = Math.max(...pool.map(percentOff));
      return { id: slide.id, kind: slide.kind, eyebrow: 'On offer', title: headline(`Up to ${most}% off`), to: '/shop?filter=deals', cta: 'See offers', product };
    }
    case 'clearance':
      return { id: slide.id, kind: slide.kind, eyebrow: 'Clearance', title: headline('Clearance sale'), to: '/shop?filter=clearance', cta: 'Shop clearance', product };
    case 'category': {
      const category = slide.category ?? product.category;
      return { id: slide.id, kind: slide.kind, eyebrow: categoryName(category), title: headline(DEPARTMENT[category]), to: `/shop?filter=${category}`, cta: 'Shop now', product };
    }
    case 'product':
      return { id: slide.id, kind: slide.kind, eyebrow: 'Featured', title: headline(product.name), to: `/product/${product.slug}`, cta: 'Shop now', product };
  }
}

/** The slides that play, in her order. A slide with nothing to show is skipped, so the words are always true. */
export function resolveBanner(banner: BannerSlide[], products: PublicProduct[]): ResolvedSlide[] {
  return banner.map((s) => resolve(s, products)).filter((s): s is ResolvedSlide => !!s);
}
