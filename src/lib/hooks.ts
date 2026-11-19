import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from 'react';

export function useMediaQuery(query: string): boolean {
  return useSyncExternalStore(
    (cb) => {
      const mq = window.matchMedia(query);
      mq.addEventListener('change', cb);
      return () => mq.removeEventListener('change', cb);
    },
    () => window.matchMedia(query).matches,
    () => false,
  );
}

export type MountState = 'entering' | 'open' | 'leaving';

/**
 * Enter/exit states for something that mounts open and animates out before it unmounts
 * (sheets, dialogs). Pair `state` with a CSS transition on [data-state].
 */
export function useMountTransition(onClosed: () => void, exitMs = 220): [MountState, () => void] {
  const [state, setState] = useState<MountState>('entering');
  const timer = useRef<number | undefined>(undefined);
  useEffect(() => {
    // Two frames so the browser paints the starting style before the transition begins.
    let inner = 0;
    const outer = requestAnimationFrame(() => {
      inner = requestAnimationFrame(() => setState('open'));
    });
    return () => {
      cancelAnimationFrame(outer);
      cancelAnimationFrame(inner);
      window.clearTimeout(timer.current);
    };
  }, []);
  const close = useCallback(() => {
    setState('leaving');
    window.clearTimeout(timer.current);
    timer.current = window.setTimeout(onClosed, exitMs);
  }, [onClosed, exitMs]);
  return [state, close];
}

const SHOP_NAME = 'Liana Collections';
const HOME_TITLE = `${SHOP_NAME} · Gadgets, accessories and home essentials in Nairobi`;

/**
 * Sets the browser tab's title for the page, e.g. "Wireless Lapel Microphone · Liana Collections".
 * No title gives the home page's. Shows in tabs, history, bookmarks and search results.
 */
export function usePageTitle(title?: string | null, suffix = SHOP_NAME): void {
  useEffect(() => {
    document.title = title ? `${title} · ${suffix}` : HOME_TITLE;
  }, [title, suffix]);
}
