import { useState, type ReactNode } from 'react';

/*
 * Small, plain charts for the owner's dashboard, drawn with HTML so they stay light.
 * One series each, in the brand periwinkle (passes 3:1 on white), so no legend: the heading says
 * what is shown. Thin bars with 4px rounded data-ends, square at the baseline, a 2px gap between
 * columns, hairline gridlines. Tap or hover a column for its numbers; every chart has a table view.
 */

const niceMax = (v: number) => {
  if (v <= 5) return 5;
  const step = Math.pow(10, Math.floor(Math.log10(v)));
  const n = v / step;
  return (n <= 2 ? 2 : n <= 5 ? 5 : 10) * step;
};
const fmt = (n: number) => n.toLocaleString('en-US');

export interface Column {
  key: string;
  /** Short label under the axis, e.g. "4 Nov". */
  label: string;
  value: number;
  /** Shown in the tooltip under the value, e.g. "Tue 4 Nov · 120 page views". */
  detail: string;
}

/** Columns over time (one per day). The value leads the tooltip; the day follows. */
export function ColumnChart({ columns, unit, height = 132 }: { columns: Column[]; unit: string; height?: number }) {
  const [active, setActive] = useState<number | null>(null);
  const max = niceMax(Math.max(1, ...columns.map((c) => c.value)));
  // The readout above the plot shows the tapped day, or the latest day when none is tapped.
  const shown = columns[active ?? columns.length - 1];
  const ticks = [max, max / 2, 0];
  // Labels for the first, middle and last columns only, so they never collide.
  const labelAt = new Set([0, Math.floor((columns.length - 1) / 2), columns.length - 1]);

  return (
    <div className="relative" onMouseLeave={() => setActive(null)}>
      {shown ? (
        <div aria-live="polite" className="mb-3 flex items-baseline gap-2">
          <span className="text-[20px] font-extrabold leading-none">{fmt(shown.value)}</span>
          <span className="text-xs text-muted-2">
            {unit} · {shown.detail}
          </span>
        </div>
      ) : null}
      <div className="flex">
        {/* Recessive y-axis: three clean ticks. */}
        <div className="flex w-8 shrink-0 flex-col justify-between pr-1.5 text-right text-[10px] tabular-nums text-muted-3" style={{ height }}>
          {ticks.map((t) => (
            <span key={t} className="-translate-y-1/2 leading-none first:translate-y-0 last:translate-y-0">{fmt(t)}</span>
          ))}
        </div>
        <div className="relative grow" style={{ height }}>
          {ticks.map((t, i) => (
            <div key={t} className="pointer-events-none absolute inset-x-0 h-px bg-line" style={{ top: `${(i / (ticks.length - 1)) * 100}%` }} />
          ))}
          <div className="absolute inset-0 flex items-end gap-[2px]">
            {columns.map((c, i) => (
              <button
                key={c.key}
                type="button"
                aria-label={`${c.detail.split(' · ')[0]}: ${fmt(c.value)} ${unit}`}
                onPointerEnter={() => setActive(i)}
                onFocus={() => setActive(i)}
                onBlur={() => setActive(null)}
                onClick={() => setActive(i)}
                className="flex h-full min-w-0 flex-1 items-end justify-center"
              >
                <span
                  className={`block w-full max-w-[24px] rounded-t-[4px] transition-colors duration-150 ${active === i ? 'bg-brand-deep' : 'bg-brand'}`}
                  style={{ height: `${Math.max(c.value > 0 ? 3 : 0, (c.value / max) * 100)}%` }}
                />
              </button>
            ))}
          </div>
        </div>
      </div>
      <div className="ml-8 mt-1.5 flex text-[10px] text-muted-3">
        {columns.map((c, i) => (
          <span key={c.key} className="min-w-0 flex-1 text-center">
            {labelAt.has(i) ? <span className="whitespace-nowrap">{c.label}</span> : null}
          </span>
        ))}
      </div>
    </div>
  );
}

export interface BarRow {
  key: string;
  label: string;
  value: number;
  /** Shown after the value, e.g. "9 added to cart". */
  note?: string;
  lead?: ReactNode;
}

/** Ranked horizontal bars: name and value on a line, a thin bar under it. */
export function BarList({ rows, unit }: { rows: BarRow[]; unit: string }) {
  const max = Math.max(1, ...rows.map((r) => r.value));
  return (
    <ul className="m-0 flex list-none flex-col gap-3.5 p-0">
      {rows.map((r) => (
        <li key={r.key} className="flex items-center gap-3">
          {r.lead}
          <div className="min-w-0 grow">
            <div className="flex items-baseline justify-between gap-3 text-[13px]">
              <span className="min-w-0 truncate font-semibold">{r.label}</span>
              <span className="shrink-0 tabular-nums text-muted">
                <span className="font-bold text-ink">{fmt(r.value)}</span> {unit}
              </span>
            </div>
            <div className="mt-1.5 h-2 rounded-r-[4px] bg-tint">
              <div className="h-2 rounded-r-[4px] bg-brand" style={{ width: `${Math.max(2, (r.value / max) * 100)}%` }} />
            </div>
            {/* The extra number sits under the bar, so the name keeps its room. */}
            {r.note ? <div className="mt-1 text-[11px] text-muted-2">{r.note}</div> : null}
          </div>
        </li>
      ))}
    </ul>
  );
}

/** The same numbers as a plain table for screen readers. Hidden on screen, where the charts already show the numbers. */
export function TableView({ head, rows }: { head: string[]; rows: (string | number)[][] }) {
  // sr-only goes on a wrapper: a table ignores the 1px box and overflow that hide it.
  return (
    <div className="sr-only">
      <table>
        <thead>
          <tr>
            {head.map((h) => <th key={h}>{h}</th>)}
          </tr>
        </thead>
        <tbody>
          {rows.map((r) => (
            <tr key={String(r[0])}>
              {r.map((cell, i) => <td key={i}>{typeof cell === 'number' ? fmt(cell) : cell}</td>)}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
