import type { ReactNode } from 'react';

/** A small set of mutually exclusive choices, with one highlight that slides between them. */
export function Segmented<T extends string>({
  options,
  value,
  onChange,
  label,
}: {
  options: { id: T; label: ReactNode }[];
  value: T;
  onChange: (v: T) => void;
  label?: string;
}) {
  const i = Math.max(0, options.findIndex((o) => o.id === value));
  return (
    <div role="radiogroup" aria-label={label} className="relative flex rounded-[11px] bg-cream p-[3px]">
      <span
        aria-hidden="true"
        className="slide-indicator absolute bottom-[3px] left-[3px] top-[3px] rounded-[9px] bg-white shadow-[0_1px_3px_rgba(20,20,31,0.1)]"
        style={{ width: `calc((100% - 6px) / ${options.length})`, transform: `translateX(${i * 100}%)` }}
      />
      {options.map((o) => (
        <button
          key={o.id}
          type="button"
          role="radio"
          aria-checked={o.id === value}
          onClick={() => onChange(o.id)}
          className={`relative flex-1 whitespace-nowrap rounded-[9px] px-2 py-2 text-[13px] font-bold ${o.id === value ? 'text-ink' : 'text-muted-2'}`}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}
