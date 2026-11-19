import { useEffect, useState, type FormEvent, type ReactNode } from 'react';
import { Link, NavLink, Outlet, useLocation } from 'react-router-dom';
import { DEMO, SHOP } from '../../lib/config';
import { markOwnerDevice } from '../../lib/analytics';
import { usePageTitle } from '../../lib/hooks';
import { toast } from '../../lib/toast';
import { addOwnerAppHead, ownerWorker } from '../../lib/pwa';
import { adminSignIn, adminSignOut, useIsAdmin } from '../../lib/session';
import { cameFromResetLink, ownerSendReset, ownerSetPassword, resetDemoData, useData, useLoaded } from '../../lib/store';
import { Icon, type IconName } from '../Icon';
import { RouteFade } from '../RouteFade';

const NAV: { to: string; label: string; short: string; icon: IconName; end?: boolean }[] = [
  { to: '/admin', label: 'Dashboard', short: 'Dashboard', icon: 'grid', end: true },
  { to: '/admin/inventory', label: 'Inventory', short: 'Inventory', icon: 'box' },
  { to: '/admin/money', label: 'Money & costs', short: 'Money', icon: 'chart' },
  { to: '/admin/orders', label: 'Orders', short: 'Orders', icon: 'receipt' },
  { to: '/admin/chats', label: 'Chats', short: 'Chats', icon: 'chat' },
  { to: '/admin/banner', label: 'Home banner', short: 'Banner', icon: 'image' },
];

const label = 'flex flex-col gap-1.5 text-[13px] font-semibold text-[#4a4a5a]';

function Alert({ text, ok }: { text: string; ok?: boolean }) {
  return (
    <div role={ok ? 'status' : 'alert'} className={`rounded-[10px] px-3.5 py-2.5 text-xs font-semibold ${ok ? 'bg-ok-tint text-ok-ink' : 'bg-bad-tint text-bad-ink'}`}>
      {text}
    </div>
  );
}

function Login() {
  const [mode, setMode] = useState<'sign-in' | 'forgot'>('sign-in');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [sent, setSent] = useState(false);
  const [busy, setBusy] = useState(false);
  const forgot = mode === 'forgot';
  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (!email.trim() || (!forgot && !password)) return setError(forgot ? 'Enter your email.' : 'Enter your email and password.');
    setBusy(true);
    setError('');
    const problem = forgot ? await ownerSendReset(email) : await adminSignIn(email, password);
    setBusy(false);
    if (problem) setError(problem);
    else if (forgot) setSent(true);
  };
  const switchTo = (m: typeof mode) => {
    setMode(m);
    setError('');
    setSent(false);
  };
  return (
    <div className="flex min-h-dvh items-center justify-center bg-cream px-[18px]">
      <form onSubmit={submit} className="card flex w-full max-w-sm flex-col gap-4 p-7">
        <div>
          <div className="text-xl font-extrabold tracking-tight">{SHOP.name}</div>
          <div className="mt-1 text-[13px] text-muted">{forgot ? 'Reset your password' : 'Owner sign in'}</div>
        </div>
        <label className={label}>
          Email
          <input className="field" type="email" value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="username" autoCapitalize="none" />
        </label>
        {forgot ? null : (
          <label className={label}>
            Password
            <input className="field" type="password" value={password} onChange={(e) => setPassword(e.target.value)} autoComplete="current-password" />
          </label>
        )}
        {error ? <Alert text={error} /> : null}
        {sent ? <Alert ok text="Check your email for a link to choose a new password." /> : null}
        <button type="submit" disabled={busy} className="rounded-full bg-ink py-3.5 text-sm font-bold text-white disabled:opacity-70">
          {forgot ? (busy ? 'Sending…' : 'Email me a link') : busy ? 'Signing in…' : 'Sign in'}
        </button>
        {DEMO ? (
          <p className="m-0 rounded-[10px] bg-tint px-3.5 py-2.5 text-[11px] leading-relaxed text-accent">
            Demo mode: any email and password works. Real sign-in comes with Supabase.
          </p>
        ) : (
          <button type="button" onClick={() => switchTo(forgot ? 'sign-in' : 'forgot')} className="text-center text-xs font-semibold text-accent">
            {forgot ? 'Back to sign in' : 'Forgot your password?'}
          </button>
        )}
        <Link to="/" className="text-center text-xs font-semibold text-muted-2">← Back to the shop</Link>
      </form>
    </div>
  );
}

/** After the reset email's link: she is signed in, and chooses the new password before anything else. */
function NewPassword({ onDone }: { onDone: () => void }) {
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (password.length < 8) return setError('Use at least 8 characters.');
    setBusy(true);
    setError('');
    const problem = await ownerSetPassword(password);
    setBusy(false);
    if (problem) setError(problem);
    else onDone();
  };
  return (
    <div className="flex min-h-dvh items-center justify-center bg-cream px-[18px]">
      <form onSubmit={submit} className="card flex w-full max-w-sm flex-col gap-4 p-7">
        <div>
          <div className="text-xl font-extrabold tracking-tight">{SHOP.name}</div>
          <div className="mt-1 text-[13px] text-muted">Choose a new password</div>
        </div>
        <label className={label}>
          New password
          <input className="field" type="password" value={password} onChange={(e) => setPassword(e.target.value)} autoComplete="new-password" autoFocus />
        </label>
        {error ? <Alert text={error} /> : null}
        <button type="submit" disabled={busy} className="rounded-full bg-ink py-3.5 text-sm font-bold text-white disabled:opacity-70">{busy ? 'Saving…' : 'Save password'}</button>
      </form>
    </div>
  );
}

export function PageHead({ title, children }: { title: string; children?: ReactNode }) {
  return (
    <div className="flex items-center justify-between gap-4 px-[18px] pt-6 lg:px-10 lg:pt-10">
      <h1 className="min-w-0 truncate text-xl font-extrabold tracking-tight lg:text-[28px]">{title}</h1>
      {children}
    </div>
  );
}

export function AdminLayout() {
  const isAdmin = useIsAdmin();
  const loaded = useLoaded();
  const { pathname } = useLocation();
  const page = NAV.find((n) => (n.end ? pathname === n.to : pathname.startsWith(n.to)))?.short;
  usePageTitle(isAdmin ? page ?? 'Owner' : 'Sign in', 'Liana');
  const { chats, orders } = useData();
  // The number on the app icon, where the phone or computer supports it: chats waiting plus orders still to handle.
  const waiting = isAdmin ? chats.filter((c) => c.unreadOwner > 0).length + orders.filter((o) => o.status === 'pending').length : 0;
  useEffect(() => {
    const nav = navigator as Navigator & { setAppBadge?: (n?: number) => Promise<void>; clearAppBadge?: () => Promise<void> };
    if (waiting > 0) void nav.setAppBadge?.(waiting).catch(() => undefined);
    else void nav.clearAppBadge?.().catch(() => undefined);
  }, [waiting]);
  const [resetting, setResetting] = useState(cameFromResetLink && !DEMO);
  // The owner area is the installable owner app: its manifest, icons and alert worker load here, sign-in page included.
  useEffect(() => {
    addOwnerAppHead();
    void ownerWorker();
  }, []);
  // Her own visits to the shop are not counted as visitors.
  useEffect(() => {
    if (isAdmin) markOwnerDevice();
  }, [isAdmin]);
  // Live, the first moment is spent checking who is signed in; a plain screen beats flashing the sign-in form.
  if (!loaded) return <div className="min-h-dvh bg-cream" />;
  if (!isAdmin) return <Login />;
  if (resetting) return <NewPassword onDone={() => { setResetting(false); toast('New password saved'); }} />;

  const unread = chats.reduce((a, c) => a + (c.unreadOwner > 0 ? 1 : 0), 0);
  const pending = orders.filter((o) => o.status === 'pending').length;
  const badge = (to: string) => (to === '/admin/chats' ? unread : to === '/admin/orders' ? pending : 0);

  return (
    <div className="flex min-h-dvh bg-cream tabular-nums">
      <aside className="sticky top-0 hidden h-screen w-60 shrink-0 flex-col bg-ink py-7 lg:flex">
        <Link to="/admin" className="px-6 pb-7 text-[19px] font-extrabold text-white">{SHOP.name}</Link>
        <nav className="flex flex-col gap-0.5 px-3">
          {NAV.map((n) => (
            <NavLink
              key={n.to}
              to={n.to}
              end={n.end}
              className={({ isActive }) =>
                `flex items-center gap-3 rounded-[10px] px-3.5 py-3 text-sm font-bold ${isActive ? 'bg-sun text-ink' : 'text-[#a9a7bc] hover:bg-ink-2'}`
              }
            >
              <Icon name={n.icon} size={18} />
              {n.label}
              {badge(n.to) > 0 ? <span className="ml-auto rounded-full bg-badge px-2 py-0.5 text-[10px] font-extrabold text-badge-ink">{badge(n.to)}</span> : null}
            </NavLink>
          ))}
        </nav>
        <div className="mt-auto flex flex-col gap-3 border-t border-ink-2 px-6 pt-4">
          <div className="flex items-center gap-2.5">
            <div className="flex h-8 w-8 items-center justify-center rounded-full bg-sun text-xs font-extrabold text-ink">L</div>
            <div>
              <div className="text-xs font-bold text-white">Liana</div>
              <div className="text-[11px] text-[#8e8ca0]">Owner</div>
            </div>
          </div>
          <div className="flex flex-col gap-1.5 text-xs font-semibold text-[#a9a7bc]">
            <Link to="/" className="hover:text-white">View the shop</Link>
            {DEMO ? (
              <button type="button" onClick={() => window.confirm('Put the sample products and sales back, and clear orders and chats?') && resetDemoData()} className="text-left hover:text-white">
                Reset demo data
              </button>
            ) : null}
            <button type="button" onClick={adminSignOut} className="flex items-center gap-1.5 text-left hover:text-white"><Icon name="logout" size={13} /> Sign out</button>
          </div>
        </div>
      </aside>

      <div className="flex min-w-0 grow flex-col pb-24 lg:pb-0">
        <RouteFade className="flex grow flex-col">
          <Outlet />
        </RouteFade>
      </div>

      <nav className="fixed inset-x-0 bottom-0 z-30 flex items-center justify-around bg-ink pb-[max(18px,env(safe-area-inset-bottom))] pt-3 lg:hidden">
        {NAV.map((n) => (
          <NavLink key={n.to} to={n.to} end={n.end} className={({ isActive }) => `relative flex min-w-0 flex-1 flex-col items-center gap-1 ${isActive ? 'text-white' : 'text-[#8e8ca0]'}`}>
            <Icon name={n.icon} size={19} stroke={2} />
            <span className="text-[9px] font-bold">{n.short}</span>
            {badge(n.to) > 0 ? (
              <span className="absolute -top-[3px] right-2.5 flex h-[13px] min-w-[13px] items-center justify-center rounded-full bg-badge px-0.5 text-[8px] font-extrabold text-badge-ink">{badge(n.to)}</span>
            ) : null}
          </NavLink>
        ))}
      </nav>
    </div>
  );
}
