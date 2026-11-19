import { useEffect, useState } from 'react';
import { Link, NavLink, Outlet, useLocation, useSearchParams } from 'react-router-dom';
import { SHOP_FILTERS, usePublicProducts } from '../lib/catalog';
import { PHOTO_CREDITS } from '../lib/demoPhotos';
import { useCart } from '../lib/cart';
import { SHOP, waLink } from '../lib/config';
import { Icon, type IconName } from './Icon';
import { Logo } from './Logo';
import { trackVisit } from '../lib/analytics';
import { useIsAdmin } from '../lib/session';
import { RouteFade } from './RouteFade';

function ScrollToTop() {
  const { pathname } = useLocation();
  useEffect(() => { window.scrollTo(0, 0); }, [pathname]);
  return null;
}

/** The count pops when something lands in the cart (see lib/fly.ts). */
function CartBadge({ className = '' }: { className?: string }) {
  const { count } = useCart();
  const [bump, setBump] = useState(0);
  useEffect(() => {
    const on = () => setBump((b) => b + 1);
    window.addEventListener('liana:cart-bump', on);
    return () => window.removeEventListener('liana:cart-bump', on);
  }, []);
  if (count === 0) return null;
  return (
    <span key={bump} className={`absolute flex items-center justify-center rounded-full bg-ink font-bold text-white ${bump ? 'bump' : ''} ${className}`}>{count > 9 ? '9+' : count}</span>
  );
}

/** Every shop page sits on the soft wash (.wash in index.css), so the header and pills are see-through. */
function Pills() {
  const { pathname } = useLocation();
  const [params] = useSearchParams();
  const active = pathname === '/shop' ? params.get('filter') ?? 'all' : pathname === '/' ? 'all' : '';
  return (
    // A computer's home page opens straight onto the banner, as on the inspiration page; the menu above leads to the shop.
    <div className={pathname === '/' ? 'md:hidden' : ''}>
      {/* Centred under the centred menu on a computer. Auto margins (not justify-center) so a row too wide to fit
          still scrolls from its first pill instead of cutting it off. Phones keep the row starting at the left edge. */}
      <div className="scroll-x mx-auto flex max-w-[1440px] gap-1.5 px-[18px] pb-3.5 md:gap-2.5 md:px-16 md:pb-5 md:[&>*:first-child]:ml-auto md:[&>*:last-child]:mr-auto">
        {SHOP_FILTERS.map((f) => (
          <Link
            key={f.id}
            to={f.id === 'all' ? '/shop' : `/shop?filter=${f.id}`}
            className={`shrink-0 whitespace-nowrap rounded-full px-3 py-[9px] text-xs font-bold md:px-[18px] md:py-2.5 md:text-[13px] md:font-semibold ${
              `${active === f.id ? 'bg-white shadow-[0_2px_10px_var(--wash-shadow)]' : 'bg-white/40 md:hover:bg-white/70'} ${
                f.id === 'clearance' ? 'text-bad-ink' : active === f.id ? 'text-ink' : 'text-ink/75'
              }`
            }`}
          >
            <span className="md:hidden">{f.short}</span>
            <span className="hidden md:inline">{f.label}</span>
          </Link>
        ))}
      </div>
    </div>
  );
}

/** The computer menu in small spaced capitals; the page you're on is in ink with a thin line under it. */
function Menu() {
  const { pathname } = useLocation();
  const [params] = useSearchParams();
  const filter = params.get('filter');
  const items = [
    { to: '/', label: 'Home', on: pathname === '/' },
    { to: '/shop', label: 'Shop', on: pathname === '/shop' && filter !== 'deals' },
    { to: '/shop?filter=deals', label: 'Deals', on: pathname === '/shop' && filter === 'deals' },
    { to: '/chat', label: 'Contact', on: pathname === '/chat' },
  ];
  return (
    <nav aria-label="Main" className="flex items-center gap-7 lg:gap-10">
      {items.map((m) => (
        <Link
          key={m.label}
          to={m.to}
          aria-current={m.on ? 'page' : undefined}
          className={`py-2 text-[11px] font-bold uppercase tracking-[0.16em] ${
            m.on ? 'text-ink underline decoration-[1.5px] underline-offset-[9px]' : 'text-ink/55 hover:text-ink'
          }`}
        >
          {m.label}
        </Link>
      ))}
    </nav>
  );
}

/**
 * Back to the owner area on a computer. Only Liana sees it: it shows when the shop owner's account is signed in
 * (shoppers can't sign in at all). On a phone it is the Admin tab in the bottom bar instead.
 */
function AdminButton() {
  if (!useIsAdmin()) return null;
  return (
    <Link to="/admin" className="flex items-center gap-1.5 whitespace-nowrap rounded-full bg-ink px-4 py-2 text-xs font-bold text-white">
      <Icon name="chart" size={14} stroke={2.2} /> Admin
    </Link>
  );
}

function Header() {
  return (
    <header>
      {/* phone */}
      <div className="flex items-center justify-between px-[18px] pb-[18px] pt-[22px] md:hidden">
        <Link to="/" aria-label={`${SHOP.name}, home`}><Logo /></Link>
        <div className="flex items-center gap-2.5">
          <Link to="/shop#search" aria-label="Search" className="flex h-10 w-10 items-center justify-center rounded-full bg-white shadow-pop">
            <Icon name="search" size={17} />
          </Link>
          <Link to="/checkout" aria-label="Cart" data-cart-target className="relative flex h-10 w-10 items-center justify-center rounded-full bg-white shadow-pop">
            <Icon name="cart" size={17} stroke={1.8} />
            <CartBadge className="-right-[3px] -top-[3px] h-4 w-4 border-2 border-white text-[9px]" />
          </Link>
        </div>
      </div>
      {/* desktop */}
      <div className="hidden md:block">
        {/* Three quiet parts: logo, the menu in the middle, search and cart. The number is in the footer and on Contact. */}
        <div className="mx-auto grid max-w-[1440px] grid-cols-[1fr_auto_1fr] items-center px-16 py-6">
          <Link to="/" aria-label={`${SHOP.name}, home`} className="justify-self-start"><Logo /></Link>
          <Menu />
          <div className="flex items-center gap-6 justify-self-end">
            <AdminButton />
            <Link to="/shop#search" aria-label="Search" className="flex items-center text-ink/70 hover:text-ink">
              <Icon name="search" size={19} stroke={1.8} />
            </Link>
            <Link to="/checkout" aria-label="Cart" data-cart-target className="relative flex items-center text-ink/80 hover:text-ink">
              <Icon name="cart" size={21} stroke={1.7} />
              <CartBadge className="-right-2.5 -top-2 h-[17px] w-[17px] text-[10px]" />
            </Link>
          </div>
        </div>
      </div>
      <Pills />
    </header>
  );
}

const TABS: { to: string; label: string; icon: IconName; end?: boolean }[] = [
  { to: '/', label: 'Home', icon: 'home', end: true },
  { to: '/shop', label: 'Shop', icon: 'grid' },
  { to: '/checkout', label: 'Cart', icon: 'cart' },
];

function TabBar() {
  const isAdmin = useIsAdmin();
  return (
    <nav className="fixed inset-x-0 bottom-0 z-30 flex items-center justify-around border-t border-line bg-white pb-[max(18px,env(safe-area-inset-bottom))] pt-3 shadow-[0_-6px_20px_rgba(60,54,150,0.06)] md:hidden">
      {TABS.map((t) => (
        <NavLink
          key={t.to}
          to={t.to}
          end={t.end}
          data-cart-target={t.to === '/checkout' ? '' : undefined}
          className={({ isActive }) => `relative flex w-16 flex-col items-center gap-1 ${isActive ? 'text-accent' : 'text-muted-3'}`}
        >
          <Icon name={t.icon} size={20} stroke={2} />
          <span className="text-[9px] font-bold">{t.label}</span>
          {t.to === '/checkout' ? <CartBadge className="-top-1 right-3 h-[13px] w-[13px] text-[8px]" /> : null}
        </NavLink>
      ))}
      <a href={waLink()} target="_blank" rel="noreferrer" className="flex w-16 flex-col items-center gap-1 text-muted-3">
        <Icon name="whatsapp" size={20} stroke={2} />
        <span className="text-[9px] font-bold">WhatsApp</span>
      </a>
      {/* Only when the shop owner is signed in on this phone: straight back to her owner area. */}
      {isAdmin ? (
        <Link to="/admin" className="flex w-16 flex-col items-center gap-1 text-muted-3">
          <Icon name="chart" size={20} stroke={2} />
          <span className="text-[9px] font-bold">Admin</span>
        </Link>
      ) : null}
    </nav>
  );
}

const STAND_IN_FILES = new Set(PHOTO_CREDITS.map((c) => c.file));

/** Who, where and how to reach her. The category links already live in the header. */
function Footer() {
  const products = usePublicProducts();
  const usesStandIns = products.some((p) => p.images.some((i) => STAND_IN_FILES.has(i)));
  const label = 'text-[11px] font-bold uppercase tracking-[0.08em] text-muted-2';
  return (
    <footer className="px-[18px] pb-28 pt-14 md:px-16 md:pb-12 md:pt-24">
      {/* Laid out like the inspiration page: one light heading, then short columns. */}
      <div className="mx-auto grid max-w-[1312px] gap-9 md:grid-cols-[1.3fr_1fr_1fr] md:gap-12">
        <h2 className="m-0 text-[30px] font-light leading-tight tracking-[-0.02em] md:text-[40px]">Connect with us</h2>
        <div>
          <div className={label}>The shop</div>
          <p className="mt-3 text-[13px] leading-relaxed text-muted">
            {SHOP.address}
            <br />
            <a href={`tel:+${SHOP.whatsappNumber}`} className="font-semibold text-ink">{SHOP.phoneDisplay}</a>
          </p>
        </div>
        <nav aria-label="Footer">
          <div className={label}>Follow along</div>
          <ul className="m-0 mt-3 flex list-none flex-col gap-2 p-0 text-[13px] font-semibold text-muted">
            <li><a href={waLink()} target="_blank" rel="noreferrer" className="hover:text-ink">WhatsApp</a></li>
            <li><a href={SHOP.tiktok.url} target="_blank" rel="noreferrer" className="hover:text-ink">TikTok</a></li>
            <li><a href={SHOP.instagram.url} target="_blank" rel="noreferrer" className="hover:text-ink">Instagram</a></li>
            <li><Link to="/chat" className="hover:text-ink">Chat with us</Link></li>
          </ul>
        </nav>
      </div>
      <div className="mx-auto mt-12 flex max-w-[1312px] gap-4 border-t border-line pt-5 text-[11px] text-muted-3">
        <span>© {new Date().getFullYear()} {SHOP.name}</span>
        {/* Some stand-in photos are CC BY and must be credited; the link goes once her own photos replace them all. */}
        {usesStandIns ? <Link to="/credits" className="hover:text-ink">Photo credits</Link> : null}
      </div>
    </footer>
  );
}

export function StoreLayout() {
  const { pathname } = useLocation();
  // One anonymous page view per page opened, for the owner's visitor counts (see lib/analytics.ts).
  useEffect(() => trackVisit(pathname), [pathname]);
  return (
    <div className="wash flex min-h-dvh flex-col">
      <ScrollToTop />
      <Header />
      <main className="grow">
        <RouteFade>
          <Outlet />
        </RouteFade>
      </main>
      <Footer />
      <TabBar />
    </div>
  );
}
