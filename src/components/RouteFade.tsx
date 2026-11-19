import type { ReactNode } from 'react';
import { useLocation } from 'react-router-dom';

/**
 * Each new page settles in with a short fade and rise. Keyed by path, so filters and
 * search on the same page don't replay it. Anything position:fixed inside a page must be
 * portalled to <body>, because the transform would otherwise anchor it to this wrapper.
 */
export function RouteFade({ children, className = '' }: { children: ReactNode; className?: string }) {
  const { pathname } = useLocation();
  return (
    <div key={pathname} className={`page-enter ${className}`}>
      {children}
    </div>
  );
}
