import { useEffect, useRef, useState } from 'react';
import { Icon } from './Icon';

const SINE_IN = 'cubic-bezier(0.32, 0, 0.67, 0)'; // easeInSine-ish: the cart picks up speed gently as it leaves
const SINE_OUT = 'cubic-bezier(0.33, 1, 0.68, 1)'; // easeOutSine: and settles softly when it comes back
const OUT_MS = 720;
const HOLD_MS = 900;
const BACK_MS = 640;

type Phase = 'idle' | 'leaving' | 'done' | 'back';

/**
 * The cart button: a cart icon and the price. When tapped, the cart rolls across the button and out of
 * sight, a tick shows for a moment, and the cart rolls back in. The cart only rolls once at a time;
 * extra taps while it is away still add to the cart.
 */
export function CartButton({
  price,
  label,
  disabled,
  disabledText,
  className,
  onPress,
}: {
  price: string;
  /** What a screen reader says, e.g. "Add Ring Light to cart, KSh 1,800". */
  label: string;
  disabled?: boolean;
  disabledText: string;
  className: string;
  /** Adds to the cart; the button does the rolling. */
  onPress: () => void;
}) {
  const button = useRef<HTMLButtonElement>(null);
  const cart = useRef<HTMLSpanElement>(null);
  const [phase, setPhase] = useState<Phase>('idle');
  const rolling = useRef(false);
  const timers = useRef<number[]>([]);
  useEffect(() => () => timers.current.forEach((t) => window.clearTimeout(t)), []);
  const later = (fn: () => void, ms: number) => timers.current.push(window.setTimeout(fn, ms));

  const roll = () => {
    const el = cart.current;
    const box = button.current;
    if (!el || !box || rolling.current) return;
    rolling.current = true;
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (reduce || typeof el.animate !== 'function') {
      // No rolling: the tick shows for a moment, then the price comes back.
      setPhase('done');
      later(() => setPhase('idle'), HOLD_MS + 400);
      later(() => (rolling.current = false), HOLD_MS + 400);
      return;
    }
    const b = box.getBoundingClientRect();
    const i = el.getBoundingClientRect();
    const out = b.right - i.left + 12; // fully past the right edge
    const from = b.left - i.right - 12; // waiting just past the left edge
    setPhase('leaving');
    // A slight bob on the way, as if on wheels.
    const roll = el.animate(
      [
        { transform: 'translate(0, 0)' },
        { transform: `translate(${out * 0.3}px, -1.5px)`, offset: 0.3 },
        { transform: `translate(${out * 0.6}px, 0)`, offset: 0.6 },
        { transform: `translate(${out * 0.85}px, -1.5px)`, offset: 0.85 },
        { transform: `translate(${out}px, 0)` },
      ],
      { duration: OUT_MS, easing: SINE_IN, fill: 'forwards' },
    );
    roll.onfinish = () => {
      setPhase('done');
      later(() => {
        setPhase('back');
        const back = el.animate(
          [{ transform: `translate(${from}px, 0)` }, { transform: `translate(${from * 0.5}px, -1.5px)`, offset: 0.5 }, { transform: 'translate(0, 0)' }],
          { duration: BACK_MS, easing: SINE_OUT, fill: 'forwards' },
        );
        back.onfinish = () => {
          roll.cancel();
          back.cancel();
          setPhase('idle');
          rolling.current = false;
        };
      }, HOLD_MS);
    };
  };

  const fade = 'transition-[opacity,translate] duration-300 ease-[var(--ease-in-out-soft)]';
  const showPrice = phase === 'idle' || phase === 'back';

  return (
    <button
      ref={button}
      type="button"
      disabled={disabled}
      aria-label={disabled ? undefined : label}
      onClick={() => {
        onPress();
        roll();
      }}
      className={`relative items-center justify-center gap-2.5 overflow-hidden ${className}`}
    >
      {disabled ? (
        disabledText
      ) : (
        <>
          <span ref={cart} aria-hidden="true" className="inline-flex shrink-0">
            <Icon name="cartPlus" size={20} stroke={2} />
          </span>
          <span aria-hidden="true" className={`tabular-nums ${fade} ${showPrice ? 'opacity-100' : 'opacity-0'}`}>
            {price}
          </span>
          <span
            aria-hidden="true"
            className={`pointer-events-none absolute inset-0 flex items-center justify-center ${fade} ${
              phase === 'done' ? 'translate-y-0 opacity-100' : 'translate-y-1 opacity-0'
            }`}
          >
            <Icon name="check" size={22} stroke={2.6} />
          </span>
        </>
      )}
    </button>
  );
}
