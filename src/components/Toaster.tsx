import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { useCurrentToast, type ToastData } from '../lib/toast';
import { Icon } from './Icon';

type Item = { t: ToastData; state: 'entering' | 'open' | 'leaving' };
const SHOW_MS = 3200;
const UNDO_MS = 6500;

export function Toaster() {
  const latest = useCurrentToast();
  const [items, setItems] = useState<Item[]>([]);
  const [paused, setPaused] = useState(false);
  const timer = useRef<number | undefined>(undefined);

  // A new toast pushes the old one out and slides in.
  useEffect(() => {
    if (!latest) return;
    setItems((cur) => [...cur.filter((i) => i.state !== 'leaving').map((i) => ({ ...i, state: 'leaving' as const })), { t: latest, state: 'entering' }]);
    let inner = 0;
    const outer = requestAnimationFrame(() => {
      inner = requestAnimationFrame(() => setItems((cur) => cur.map((i) => (i.t.id === latest.id ? { ...i, state: 'open' } : i))));
    });
    return () => {
      cancelAnimationFrame(outer);
      cancelAnimationFrame(inner);
    };
  }, [latest]);

  // Leaving toasts are removed once their exit has played.
  useEffect(() => {
    if (!items.some((i) => i.state === 'leaving')) return;
    const id = window.setTimeout(() => setItems((cur) => cur.filter((i) => i.state !== 'leaving')), 220);
    return () => window.clearTimeout(id);
  }, [items]);

  // Auto-dismiss, paused while hovered or while the tab is hidden.
  const openItem = items.find((i) => i.state === 'open');
  const openId = openItem?.t.id;
  // A notice with Undo stays longer, so there is time to read it and change her mind.
  const showMs = openItem?.t.action?.onClick ? UNDO_MS : SHOW_MS;
  useEffect(() => {
    window.clearTimeout(timer.current);
    if (!openId || paused) return;
    const start = () => {
      window.clearTimeout(timer.current);
      timer.current = window.setTimeout(() => setItems((cur) => cur.map((i) => (i.t.id === openId ? { ...i, state: 'leaving' } : i))), showMs);
    };
    const onVis = () => (document.hidden ? window.clearTimeout(timer.current) : start());
    start();
    document.addEventListener('visibilitychange', onVis);
    return () => {
      window.clearTimeout(timer.current);
      document.removeEventListener('visibilitychange', onVis);
    };
  }, [openId, paused, showMs]);

  const dismiss = (id: number) => setItems((cur) => cur.map((i) => (i.t.id === id ? { ...i, state: 'leaving' } : i)));

  return (
    <div
      aria-live="polite"
      className="pointer-events-none fixed inset-x-0 z-[60] flex justify-center px-4 bottom-[calc(92px+env(safe-area-inset-bottom,0px))] md:bottom-6"
    >
      <div className="relative w-full max-w-[420px]">
        {items.map(({ t, state }) => (
          <div
            key={t.id}
            data-state={state}
            onMouseEnter={() => setPaused(true)}
            onMouseLeave={() => setPaused(false)}
            className="toast pointer-events-auto absolute inset-x-0 bottom-0 flex items-center gap-3 rounded-2xl bg-ink px-3.5 py-3 text-white shadow-[0_14px_34px_rgba(20,20,31,0.28)]"
          >
            {t.image ? (
              <img src={t.image} alt="" className="h-10 w-10 shrink-0 rounded-[10px] bg-ph object-cover" />
            ) : (
              <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-white/10 text-brand">
                <Icon name="check" size={15} stroke={2.6} />
              </span>
            )}
            <div className="min-w-0 grow">
              <div className="text-[13px] font-bold">{t.message}</div>
              {t.detail ? <div className="truncate text-xs text-[#b4b2c2]">{t.detail}</div> : null}
            </div>
            {t.action?.to ? (
              <Link to={t.action.to} onClick={() => dismiss(t.id)} className="shrink-0 rounded-full bg-sun px-3.5 py-2 text-xs font-bold text-ink">
                {t.action.label}
              </Link>
            ) : t.action?.onClick ? (
              <button
                type="button"
                onClick={() => {
                  t.action?.onClick?.();
                  dismiss(t.id);
                }}
                className="shrink-0 rounded-full bg-white/10 px-3.5 py-2 text-xs font-bold text-white"
              >
                {t.action.label}
              </button>
            ) : (
              <button type="button" aria-label="Dismiss" onClick={() => dismiss(t.id)} className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-[#b4b2c2]">
                <Icon name="x" size={14} stroke={2} />
              </button>
            )}
          </div>
        ))}
      </div>
    </div>
  );
}
