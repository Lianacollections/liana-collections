import { useSyncExternalStore } from 'react';

export interface ToastData {
  id: number;
  message: string;
  detail?: string;
  image?: string;
  /** A link (`to`) or a button (`onClick`, e.g. Undo). */
  action?: { label: string; to?: string; onClick?: () => void };
}

let current: ToastData | null = null;
let next = 1;
const listeners = new Set<() => void>();

/** Show a short notice at the bottom of the screen. A new one replaces the old. */
export function toast(message: string, opts: Omit<ToastData, 'id' | 'message'> = {}): void {
  current = { id: next++, message, ...opts };
  listeners.forEach((l) => l());
}

export function useCurrentToast(): ToastData | null {
  return useSyncExternalStore(
    (l) => { listeners.add(l); return () => listeners.delete(l); },
    () => current,
    () => null,
  );
}
