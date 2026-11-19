import { Link } from 'react-router-dom';
import { ksh } from '../lib/format';
import type { PublicProduct } from '../lib/types';
import { ProductImage } from './ProductImage';

/** A card has one job: get you to the product. Picture, name, price. The whole thing is the link. */
export function ProductCard({ product: p }: { product: PublicProduct }) {
  const soldOut = p.stock <= 0;
  const onSale = p.wasPrice !== undefined && p.wasPrice > p.price;
  const label = soldOut ? 'Sold out' : p.badge;

  return (
    <Link to={`/product/${p.slug}`} className="hover-zoom flex flex-col">
      <ProductImage
        images={p.images}
        name={p.name}
        className={`aspect-square w-full rounded-[18px] rounded-tr-[36px] md:rounded-[22px] md:rounded-tr-[52px] ${soldOut ? 'opacity-50' : ''}`}
        iconSize={24}
      />
      <div className="pt-2.5 md:pt-3">
        {label ? (
          <div className="mb-1">
            <span className={`inline-block rounded-full px-2 py-0.5 text-[10px] font-bold uppercase tracking-[0.06em] ${soldOut ? 'bg-line text-muted-2' : p.badge === 'Clearance' ? 'bg-bad-ink text-white' : 'bg-sun text-badge-ink'}`}>{label}</span>
          </div>
        ) : null}
        <div className="text-[13px] font-semibold leading-snug md:text-sm">{p.name}</div>
        <div className="mt-1 flex items-baseline gap-2">
          <span className="text-[13px] font-extrabold md:text-[15px]">{ksh(p.price)}</span>
          {onSale ? <span className="text-[11px] font-semibold text-muted-3 line-through md:text-xs">{ksh(p.wasPrice!)}</span> : null}
        </div>
      </div>
    </Link>
  );
}
