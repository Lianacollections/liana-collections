import { useSyncExternalStore } from 'react';
import { DEMO } from './config';
import { ownerSignIn, ownerSignOut, useData, useOwner } from './store';
import type { Chat } from './types';

/* ---- the customer's own website chat (kept by id in this browser) ---- */

const CHAT_KEY = 'liana:my-chat';
const chatListeners = new Set<() => void>();

export const getMyChatId = (): string | null => {
  try { return localStorage.getItem(CHAT_KEY); } catch { return null; }
};

export const setMyChatId = (id: string | null): void => {
  try {
    if (id) localStorage.setItem(CHAT_KEY, id);
    else localStorage.removeItem(CHAT_KEY);
  } catch { /* ignore */ }
  chatListeners.forEach((l) => l());
};

export function useMyChat(): Chat | undefined {
  const { chats } = useData();
  const id = useSyncExternalStore(
    (l) => { chatListeners.add(l); return () => chatListeners.delete(l); },
    getMyChatId,
    () => null,
  );
  return id ? chats.find((c) => c.id === id) : undefined;
}

/* ---- owner sign-in: Supabase Auth when live, any email and password in demo ---- */

const ADMIN_KEY = 'liana:admin';
const adminListeners = new Set<() => void>();

const readAdmin = () => {
  try { return localStorage.getItem(ADMIN_KEY) === '1'; } catch { return false; }
};

/** Returns a problem in her words, or null when she is in. */
export async function adminSignIn(email: string, password: string): Promise<string | null> {
  if (!DEMO) return ownerSignIn(email, password);
  try { localStorage.setItem(ADMIN_KEY, '1'); } catch { /* ignore */ }
  adminListeners.forEach((l) => l());
  return null;
}

export function adminSignOut(): void {
  if (!DEMO) {
    void ownerSignOut();
    return;
  }
  try { localStorage.removeItem(ADMIN_KEY); } catch { /* ignore */ }
  adminListeners.forEach((l) => l());
}

function useDemoAdmin(): boolean {
  return useSyncExternalStore(
    (l) => { adminListeners.add(l); return () => adminListeners.delete(l); },
    readAdmin,
    () => false,
  );
}

// DEMO never changes while the site runs, so each build always calls the same hook.
export const useIsAdmin: () => boolean = DEMO ? useDemoAdmin : useOwner;
