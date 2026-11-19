/*
 * A soft two-note chime for a new order or customer message while the owner app is open.
 *
 * - Made with Web Audio, so there is no sound file to load.
 * - Browsers only allow sound once the page has been tapped, so her first tap unlocks it.
 * - It stays quiet on a phone that has alerts turned on, because that phone already rings with its own alert sound
 *   (a web app can't choose that sound). So it is mostly for a computer or tablet left open at the shop.
 */

let ctx: AudioContext | null = null;
let armed = false;

type WithWebkit = Window & { webkitAudioContext?: typeof AudioContext };

/** Waits for her first tap or key press, then makes sound possible for the rest of the visit. */
export function unlockChime(): void {
  if (typeof window === 'undefined' || armed) return;
  const AC = window.AudioContext ?? (window as WithWebkit).webkitAudioContext;
  if (!AC) return;
  armed = true;
  const wake = () => {
    if (!ctx) ctx = new AC();
    void ctx.resume().catch(() => undefined);
  };
  window.addEventListener('pointerdown', wake, { capture: true });
  window.addEventListener('keydown', wake, { capture: true });
}

/** Two soft bell notes, rising (A5 then E6), about a second long. */
export function playChime(): void {
  if (!ctx || ctx.state !== 'running') return;
  const start = ctx.currentTime;
  for (const [freq, at] of [
    [880, 0],
    [1318.5, 0.14],
  ] as const) {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.value = freq;
    gain.gain.setValueAtTime(0.0001, start + at);
    gain.gain.exponentialRampToValueAtTime(0.2, start + at + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.0001, start + at + 0.9);
    osc.connect(gain).connect(ctx.destination);
    osc.start(start + at);
    osc.stop(start + at + 0.95);
  }
}

/** Whether this device gets the phone alerts (the same switch as Dashboard > On this phone). */
function alertsOnHere(): boolean {
  try {
    return 'Notification' in window && Notification.permission === 'granted' && localStorage.getItem('liana:alerts') === '1';
  } catch {
    return false;
  }
}

/** Called for each new order or customer message while she is signed in. */
export function chimeForNew(): void {
  if (typeof document === 'undefined' || document.visibilityState !== 'visible' || alertsOnHere()) return;
  playChime();
}
