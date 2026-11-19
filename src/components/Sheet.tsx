import { useEffect, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { useMountTransition } from '../lib/hooks';
import { Icon } from './Icon';

/**
 * The one overlay in the app: a bottom sheet on phones, a centred panel on larger screens.
 * `children` gets `close`, so an action inside can close it with the exit animation.
 */
export function Sheet({ title, onClose, children }: { title: ReactNode; onClose: () => void; children: (close: () => void) => ReactNode }) {
  const [state, close] = useMountTransition(onClose);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && close();
    window.addEventListener('keydown', onKey);
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      window.removeEventListener('keydown', onKey);
      document.body.style.overflow = prev;
    };
  }, [close]);

  // Portalled: pages animate in with a transform, which would otherwise anchor this fixed layer to the page.
  return createPortal(
    <div className="fixed inset-0 z-50 flex items-end justify-center sm:items-center sm:p-6">
      <div data-state={state} className="backdrop absolute inset-0 bg-ink/40" onMouseDown={close} />
      <div
        role="dialog"
        aria-modal="true"
        data-state={state}
        className="sheet relative flex max-h-[90dvh] w-full max-w-lg flex-col overflow-hidden rounded-t-[24px] bg-white pb-[env(safe-area-inset-bottom,0px)] sm:rounded-[24px]"
      >
        <div className="flex items-start justify-between gap-4 px-5 pb-1 pt-5">
          <div className="min-w-0 text-[15px] font-extrabold">{title}</div>
          <button type="button" onClick={close} aria-label="Close" className="-mr-1 -mt-1 flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-muted-2 hover:bg-cream">
            <Icon name="x" size={16} stroke={2} />
          </button>
        </div>
        <div className="scroll-y px-5 pb-6 pt-3">{children(close)}</div>
      </div>
    </div>,
    document.body,
  );
}
