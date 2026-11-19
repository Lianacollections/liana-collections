/**
 * A small PDF writer for the owner's reports: A4 pages of text, filled boxes, lines and circles.
 *
 * No library. It uses Helvetica and Helvetica-Bold, which every PDF reader has built in, so nothing is embedded
 * and a report is a few KB. Positions are in points from the top-left corner (A4 is 595 × 842), and a text's
 * y is its baseline.
 */

export const PAGE_W = 595.28;
export const PAGE_H = 841.89;

type Rgb = [number, number, number];
const rgb = (hex: string): Rgb => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255) as Rgb;
const n = (v: number) => (Math.round(v * 100) / 100).toString();
const color = (hex: string, op: 'rg' | 'RG') => `${rgb(hex).map(n).join(' ')} ${op}`;

// Character widths in 1/1000 of the font size for ASCII 32–126 (Adobe's metrics for the two fonts).
// prettier-ignore
const REGULAR = [
  278, 278, 355, 556, 556, 889, 667, 191, 333, 333, 389, 584, 278, 333, 278, 278,
  556, 556, 556, 556, 556, 556, 556, 556, 556, 556, 278, 278, 584, 584, 584, 556, 1015,
  667, 667, 722, 722, 667, 611, 778, 722, 278, 500, 667, 556, 833, 722, 778, 667, 778, 722, 667, 611, 722, 667, 944, 667, 667, 611,
  278, 278, 278, 469, 556, 333,
  556, 556, 500, 556, 556, 278, 556, 556, 222, 222, 500, 222, 833, 556, 556, 556, 556, 333, 500, 278, 556, 500, 722, 500, 500, 500,
  334, 260, 334, 584,
];
// prettier-ignore
const BOLD = [
  278, 333, 474, 556, 556, 889, 722, 238, 333, 333, 389, 584, 278, 333, 278, 278,
  556, 556, 556, 556, 556, 556, 556, 556, 556, 556, 333, 333, 584, 584, 584, 611, 975,
  722, 722, 722, 722, 667, 611, 778, 722, 278, 556, 722, 611, 833, 722, 778, 667, 778, 722, 667, 611, 722, 667, 944, 667, 667, 611,
  333, 278, 333, 584, 556, 333,
  556, 611, 556, 611, 556, 333, 611, 611, 278, 278, 556, 278, 889, 611, 611, 611, 611, 389, 556, 333, 611, 556, 778, 556, 556, 500,
  389, 280, 389, 584,
];

/** Typographic characters outside Latin-1, as the fonts' WinAnsi codes. */
const WIN_ANSI: Record<string, number> = { '–': 0x96, '—': 0x97, '‘': 0x91, '’': 0x92, '“': 0x93, '”': 0x94, '…': 0x85, '•': 0x95, '€': 0x80 };
const SPECIAL_WIDTH: Record<number, [number, number]> = {
  0x96: [556, 556], 0x97: [1000, 1000], 0x91: [222, 278], 0x92: [222, 278], 0x93: [333, 500], 0x94: [333, 500],
  0x85: [1000, 1000], 0x95: [350, 350], 0xb7: [278, 278], 0xd7: [584, 584],
};

/** One byte per character, in the fonts' encoding. A minus sign becomes an en dash (the fonts have no minus); anything unknown becomes "?". */
function encode(text: string): number[] {
  return [...text.replace(/−/g, '–')].map((ch) => {
    const code = ch.codePointAt(0) ?? 63;
    if (code < 128 || (code >= 160 && code < 256)) return code;
    return WIN_ANSI[ch] ?? 63;
  });
}

function charWidth(code: number, bold: boolean): number {
  if (code >= 32 && code <= 126) return (bold ? BOLD : REGULAR)[code - 32];
  const special = SPECIAL_WIDTH[code];
  return special ? special[bold ? 1 : 0] : 556;
}

const escape = (codes: number[]) =>
  codes.map((c) => (c === 0x28 || c === 0x29 || c === 0x5c ? `\\${String.fromCharCode(c)}` : String.fromCharCode(c))).join('');

export interface TextStyle {
  size?: number;
  bold?: boolean;
  color?: string;
  align?: 'left' | 'right' | 'center';
  /** Cut the text with "…" to fit this width. */
  maxWidth?: number;
}

export class PdfDoc {
  private pages: string[][] = [[]];
  private current = 0;

  private get ops(): string[] {
    return this.pages[this.current];
  }

  get pageCount(): number {
    return this.pages.length;
  }

  addPage(): void {
    this.pages.push([]);
    this.current = this.pages.length - 1;
  }

  /** Draw on page `index` (from 0), e.g. page numbers once the count is known. */
  onPage(index: number, draw: () => void): void {
    const was = this.current;
    this.current = index;
    try {
      draw();
    } finally {
      this.current = was;
    }
  }

  width(text: string, size = 10, bold = false): number {
    return (encode(text).reduce((a, c) => a + charWidth(c, bold), 0) * size) / 1000;
  }

  /** The text, shortened with "…" if it is wider than `max`. */
  fit(text: string, max: number, size = 10, bold = false): string {
    if (this.width(text, size, bold) <= max) return text;
    let t = text;
    while (t.length > 1 && this.width(`${t}…`, size, bold) > max) t = t.slice(0, -1);
    return `${t.trimEnd()}…`;
  }

  text(text: string, x: number, y: number, style: TextStyle = {}): void {
    const { size = 10, bold = false, color: c = '#14141f', align = 'left', maxWidth } = style;
    const shown = maxWidth ? this.fit(text, maxWidth, size, bold) : text;
    const w = this.width(shown, size, bold);
    const left = align === 'right' ? x - w : align === 'center' ? x - w / 2 : x;
    this.ops.push(`BT /${bold ? 'F2' : 'F1'} ${n(size)} Tf ${color(c, 'rg')} ${n(left)} ${n(PAGE_H - y)} Td (${escape(encode(shown))}) Tj ET`);
  }

  /** A filled box, with rounded corners when `radius` is given. */
  box(x: number, y: number, w: number, h: number, fill: string, radius = 0): void {
    const top = PAGE_H - y;
    const bottom = top - h;
    if (!radius) {
      this.ops.push(`${color(fill, 'rg')} ${n(x)} ${n(bottom)} ${n(w)} ${n(h)} re f`);
      return;
    }
    const r = Math.min(radius, w / 2, h / 2);
    const k = r * 0.5523; // how far the curve's handles reach, for a quarter circle
    const right = x + w;
    this.ops.push(
      [
        color(fill, 'rg'),
        `${n(x + r)} ${n(top)} m`,
        `${n(right - r)} ${n(top)} l`,
        `${n(right - r + k)} ${n(top)} ${n(right)} ${n(top - r + k)} ${n(right)} ${n(top - r)} c`,
        `${n(right)} ${n(bottom + r)} l`,
        `${n(right)} ${n(bottom + r - k)} ${n(right - r + k)} ${n(bottom)} ${n(right - r)} ${n(bottom)} c`,
        `${n(x + r)} ${n(bottom)} l`,
        `${n(x + r - k)} ${n(bottom)} ${n(x)} ${n(bottom + r - k)} ${n(x)} ${n(bottom + r)} c`,
        `${n(x)} ${n(top - r)} l`,
        `${n(x)} ${n(top - r + k)} ${n(x + r - k)} ${n(top)} ${n(x + r)} ${n(top)} c`,
        'f',
      ].join(' '),
    );
  }

  circle(cx: number, cy: number, r: number, fill: string): void {
    this.box(cx - r, cy - r, r * 2, r * 2, fill, r);
  }

  line(x1: number, y1: number, x2: number, y2: number, stroke: string, width = 0.6): void {
    this.ops.push(`${n(width)} w ${color(stroke, 'RG')} ${n(x1)} ${n(PAGE_H - y1)} m ${n(x2)} ${n(PAGE_H - y2)} l S`);
  }

  /** The finished file. */
  blob(title: string): Blob {
    const objects: string[] = [];
    const add = (body: string) => objects.push(body); // the new length is the object's number (they start at 1)
    const catalog = add(''); // filled in below, once the pages object exists
    const pagesObj = add('');
    const regular = add('<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>');
    const bold = add('<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>');
    const kids: number[] = [];
    for (const ops of this.pages) {
      const content = ops.join('\n');
      const stream = add(`<< /Length ${content.length} >>\nstream\n${content}\nendstream`);
      kids.push(
        add(
          `<< /Type /Page /Parent ${pagesObj} 0 R /MediaBox [0 0 ${n(PAGE_W)} ${n(PAGE_H)}] ` +
            `/Resources << /Font << /F1 ${regular} 0 R /F2 ${bold} 0 R >> >> /Contents ${stream} 0 R >>`,
        ),
      );
    }
    objects[catalog - 1] = `<< /Type /Catalog /Pages ${pagesObj} 0 R >>`;
    objects[pagesObj - 1] = `<< /Type /Pages /Kids [${kids.map((k) => `${k} 0 R`).join(' ')}] /Count ${kids.length} >>`;
    const info = add(`<< /Title (${escape(encode(title))}) /Producer (Liana) >>`);

    let out = '%PDF-1.4\n%\xe2\xe3\xcf\xd3\n';
    const offsets: number[] = [];
    objects.forEach((body, i) => {
      offsets.push(out.length);
      out += `${i + 1} 0 obj\n${body}\nendobj\n`;
    });
    const xref = out.length;
    out += `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n`;
    out += offsets.map((o) => `${String(o).padStart(10, '0')} 00000 n \n`).join('');
    out += `trailer\n<< /Size ${objects.length + 1} /Root ${catalog} 0 R /Info ${info} 0 R >>\nstartxref\n${xref}\n%%EOF\n`;

    // Every character above is one byte (0–255), so lengths and offsets are byte counts.
    const bytes = new Uint8Array(out.length);
    for (let i = 0; i < out.length; i++) bytes[i] = out.charCodeAt(i) & 0xff;
    return new Blob([bytes], { type: 'application/pdf' });
  }
}
