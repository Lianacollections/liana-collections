import { SHOP } from '../lib/config';
import { Icon, type IconName } from './Icon';

interface Row { icon: IconName; name: string; meta: string; href: string; external?: boolean }

function Rows({ rows }: { rows: Row[] }) {
  return (
    <div className="mt-4 divide-y divide-line border-y border-line">
      {rows.map((r) => (
        <a key={r.name} href={r.href} {...(r.external === false ? {} : { target: '_blank', rel: 'noopener noreferrer' })} className="flex items-center gap-3.5 py-4">
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-ink text-white">
            <Icon name={r.icon} size={17} />
          </span>
          <span className="min-w-0 grow">
            <span className="block text-sm font-bold">{r.name}</span>
            <span className="block truncate text-xs text-muted-2">{r.meta}</span>
          </span>
          <Icon name="arrowUpRight" size={16} stroke={2} className="shrink-0 text-muted-3" />
        </a>
      ))}
    </div>
  );
}

/**
 * TikTok is where most customers first see the products, so it gets a place on the home page.
 * Two plain rows that open her profiles; no fake post tiles until real posts can be shown.
 */
export function FollowAlong() {
  const rows: Row[] = [
    { icon: 'tiktok', name: 'TikTok', meta: `${SHOP.tiktok.handle} · ${SHOP.tiktok.followers} followers`, href: SHOP.tiktok.url },
    { icon: 'instagram', name: 'Instagram', meta: `${SHOP.instagram.handle} · ${SHOP.instagram.followers} followers`, href: SHOP.instagram.url },
  ];
  return (
    <section>
      <h2 className="text-lg font-extrabold tracking-tight md:text-2xl">See it in action</h2>
      <p className="mt-1 text-[13px] text-muted">Unboxings, tests and new stock, every week.</p>
      <Rows rows={rows} />
    </section>
  );
}

/** The real shop in town: where it is, and a number to call. Sits beside the social links on the home page. */
export function VisitShop() {
  const rows: Row[] = [
    { icon: 'pin', name: 'Dynamic Mall, 5th Flr, ML213', meta: 'Tom Mboya St, opp. Ambassador Hotel · Directions', href: `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent('Dynamic Mall, Tom Mboya Street, Nairobi')}` },
    { icon: 'phone', name: 'Call or WhatsApp', meta: SHOP.phoneDisplay, href: `tel:+${SHOP.whatsappNumber}`, external: false },
  ];
  return (
    <section>
      <h2 className="text-lg font-extrabold tracking-tight md:text-2xl">Visit the shop</h2>
      <p className="mt-1 text-[13px] text-muted">See it in person in Nairobi CBD.</p>
      <Rows rows={rows} />
    </section>
  );
}
