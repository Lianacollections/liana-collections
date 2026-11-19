import { useSyncExternalStore } from 'react';
import { VAPID_PUBLIC_KEY } from './config';
import { removePushSubscription, savePushSubscription } from './store';

/*
 * The owner app: the owner area (/admin) can be installed on her phone like an app,
 * and can show an alert for each new order or chat, even with the app closed.
 *
 * Installing and alerts need a secure address (https, or localhost while testing).
 * On iPhone, alerts only work once the app has been added to the home screen.
 */

/* ---------- install ---------- */

interface InstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

let deferred: InstallPromptEvent | null = null;
const listeners = new Set<() => void>();
const emit = () => listeners.forEach((l) => l());
const subscribe = (l: () => void) => {
  listeners.add(l);
  return () => listeners.delete(l);
};

if (typeof window !== 'undefined') {
  // Chrome on Android offers the install only once, early: keep it for her "Install" button.
  window.addEventListener('beforeinstallprompt', (e) => {
    e.preventDefault();
    deferred = e as InstallPromptEvent;
    emit();
  });
  window.addEventListener('appinstalled', () => {
    deferred = null;
    emit();
  });
}

export const isInstalled = (): boolean =>
  typeof window !== 'undefined' &&
  (window.matchMedia('(display-mode: standalone)').matches || (navigator as Navigator & { standalone?: boolean }).standalone === true);

export const isIOS = (): boolean => typeof navigator !== 'undefined' && /iphone|ipad|ipod/i.test(navigator.userAgent);

/** Whether this browser can show the install dialog right now (Chrome, Edge, Samsung Internet). */
export function useCanInstall(): boolean {
  return useSyncExternalStore(subscribe, () => !!deferred && !isInstalled(), () => false);
}

export async function install(): Promise<boolean> {
  if (!deferred) return false;
  await deferred.prompt();
  const { outcome } = await deferred.userChoice;
  deferred = null;
  emit();
  return outcome === 'accepted';
}

/**
 * Points the page at the owner app's manifest and icons. Only the owner area does this,
 * so customers in the shop are never offered the owner app.
 */
export function addOwnerAppHead(): void {
  if (typeof document === 'undefined' || document.querySelector('link[rel="manifest"]')) return;
  const add = (tag: string, attrs: Record<string, string>) => {
    const el = document.createElement(tag);
    Object.entries(attrs).forEach(([k, v]) => el.setAttribute(k, v));
    document.head.appendChild(el);
  };
  add('link', { rel: 'manifest', href: '/admin.webmanifest' });
  add('link', { rel: 'apple-touch-icon', href: '/icons/owner-apple-180.png' });
  add('meta', { name: 'apple-mobile-web-app-capable', content: 'yes' });
  add('meta', { name: 'apple-mobile-web-app-title', content: 'Liana' });
  add('meta', { name: 'mobile-web-app-capable', content: 'yes' });
  // The owner area is private: search engines should never list it.
  add('meta', { name: 'robots', content: 'noindex, nofollow' });
}

/* ---------- service worker ---------- */

let registration: Promise<ServiceWorkerRegistration | null> | null = null;

export function ownerWorker(): Promise<ServiceWorkerRegistration | null> {
  if (!registration) {
    registration =
      typeof navigator !== 'undefined' && 'serviceWorker' in navigator && window.isSecureContext
        ? navigator.serviceWorker.register('/sw.js', { scope: '/admin' }).catch(() => null)
        : Promise.resolve(null);
  }
  return registration;
}

/* ---------- alerts ---------- */

export type AlertState = 'unsupported' | 'needs-install' | 'blocked' | 'off' | 'on';

const ALERTS_KEY = 'liana:alerts';
const readOn = () => {
  try {
    return localStorage.getItem(ALERTS_KEY) === '1';
  } catch {
    return false;
  }
};
const writeOn = (on: boolean) => {
  try {
    if (on) localStorage.setItem(ALERTS_KEY, '1');
    else localStorage.removeItem(ALERTS_KEY);
  } catch {
    /* private mode: the switch just won't remember */
  }
  emit();
};

function alertState(): AlertState {
  if (typeof window === 'undefined' || !window.isSecureContext || !('serviceWorker' in navigator) || !('Notification' in window)) {
    // iPhone Safari only offers alerts to apps on the home screen.
    return isIOS() && !isInstalled() ? 'needs-install' : 'unsupported';
  }
  if (!('PushManager' in window)) return isIOS() && !isInstalled() ? 'needs-install' : 'unsupported';
  if (Notification.permission === 'denied') return 'blocked';
  return Notification.permission === 'granted' && readOn() ? 'on' : 'off';
}

export function useAlertState(): AlertState {
  return useSyncExternalStore(subscribe, alertState, () => 'unsupported');
}

const toBytes = (b64url: string): Uint8Array => {
  const b64 = b64url.replace(/-/g, '+').replace(/_/g, '/') + '==='.slice((b64url.length + 3) % 4);
  return Uint8Array.from(atob(b64), (c) => c.charCodeAt(0));
};

/** Asks for permission, subscribes this phone to pushes and saves the subscription. Returns a problem in her words, or null. */
export async function turnOnAlerts(): Promise<string | null> {
  const reg = await ownerWorker();
  if (!reg) return 'Alerts need the secure (https) address of the shop.';
  const permission = await Notification.requestPermission();
  if (permission !== 'granted') {
    emit();
    return permission === 'denied' ? 'Alerts are blocked for this site. Allow them in the phone’s settings for the browser.' : 'Alerts were not allowed.';
  }
  try {
    const sub =
      (await reg.pushManager.getSubscription()) ??
      (await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: toBytes(VAPID_PUBLIC_KEY) }));
    await savePushSubscription(sub.toJSON());
    writeOn(true);
    return null;
  } catch {
    return 'This phone could not sign up for alerts. Check the connection and try again.';
  }
}

export async function turnOffAlerts(): Promise<void> {
  const reg = await ownerWorker();
  const sub = await reg?.pushManager.getSubscription();
  if (sub) {
    await removePushSubscription(sub.endpoint);
    await sub.unsubscribe().catch(() => undefined);
  }
  writeOn(false);
}

/** Shows an alert straight away on this phone, so she can see what one looks like. */
export async function testAlert(): Promise<void> {
  const reg = await ownerWorker();
  await reg?.showNotification('New order LC-1024 · KSh 2,800', {
    body: 'Test alert: this is how a new order will look.',
    icon: '/icons/owner-192.png',
    badge: '/icons/badge-96.png',
    tag: 'test',
    data: { url: '/admin/orders' },
  });
}
