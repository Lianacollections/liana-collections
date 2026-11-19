import { PHOTO_CREDITS } from '../lib/demoPhotos';
import { usePageTitle } from '../lib/hooks';

/** CC BY photos must be credited wherever they appear, so the demo lists every stand-in photo and where it came from. */
export default function Credits() {
  usePageTitle('Photo credits');
  return (
    <div className="mx-auto max-w-2xl px-[18px] pb-16 pt-8 md:pt-14">
      <h1 className="text-[22px] font-extrabold tracking-tight md:text-[26px]">Photo credits</h1>
      <p className="mt-2 text-[13px] leading-relaxed text-muted">
        The product photos in this demo are stand-ins from Wikimedia Commons. They show the kind of item, not the shop’s own stock.
      </p>
      <ul className="mt-6 divide-y divide-line border-y border-line">
        {PHOTO_CREDITS.map((c) => (
          <li key={c.file}>
            <a href={c.page} target="_blank" rel="noreferrer" className="flex items-center gap-3 py-3">
              <img src={c.file} alt="" loading="lazy" decoding="async" className="h-11 w-11 shrink-0 rounded-lg bg-ph object-cover" />
              <span className="min-w-0">
                <span className="block truncate text-[13px] font-semibold">{c.title}</span>
                <span className="block truncate text-xs text-muted-2">
                  {c.author} · {c.licence}
                </span>
              </span>
            </a>
          </li>
        ))}
      </ul>
    </div>
  );
}
