import { useEffect, useRef, useState, type FormEvent } from 'react';
import { PageHead } from '../../components/admin/AdminLayout';
import { Icon } from '../../components/Icon';
import { Segmented } from '../../components/Segmented';
import { TRANSPORTS } from '../../lib/config';
import { dayLabel, digits, ksh, num, timeLabel } from '../../lib/format';
import { markChatRead, ownerMessage, sendProposal, useData } from '../../lib/store';
import type { Chat } from '../../lib/types';

const who = (c: Chat) => c.name || c.area || 'Customer';

/**
 * Website chats, for customers who would rather not use WhatsApp. Replying is the main control;
 * a delivery quote they can accept is one tap away for when they ask about delivery.
 */
function Thread({ chat, onBack }: { chat: Chat; onBack: () => void }) {
  const [text, setText] = useState('');
  const [quoting, setQuoting] = useState(false);
  const [fee, setFee] = useState('');
  const [transport, setTransport] = useState<string>(chat.transport || TRANSPORTS[0]);
  const endRef = useRef<HTMLDivElement>(null);
  const pickup = transport === 'Pickup';

  useEffect(() => {
    if (chat.unreadOwner > 0) markChatRead(chat.id, 'owner');
    endRef.current?.scrollIntoView({ block: 'end' });
  }, [chat.id, chat.unreadOwner, chat.messages.length]);

  const reply = (e: FormEvent) => {
    e.preventDefault();
    if (!text.trim()) return;
    ownerMessage(chat.id, text);
    setText('');
  };
  const quote = (e: FormEvent) => {
    e.preventDefault();
    if (!pickup && num(fee) < 1) return;
    sendProposal(chat.id, pickup ? 0 : num(fee), transport);
    setFee('');
    setQuoting(false);
  };

  return (
    <div className="flex min-w-0 grow flex-col">
      <div className="flex items-center gap-3 pb-3">
        <button type="button" onClick={onBack} aria-label="Back to chats" className="-ml-1 flex h-9 w-9 shrink-0 items-center justify-center rounded-full lg:hidden">
          <Icon name="chevronLeft" size={18} stroke={2} />
        </button>
        <div className="min-w-0">
          <div className="truncate text-[15px] font-extrabold">{who(chat)}</div>
          <div className="text-xs text-muted-2">
            {chat.agreed ? <span className="font-semibold text-ok">Delivery agreed {chat.agreed.fee ? ksh(chat.agreed.fee) : 'free'} · </span> : null}
            {chat.name && chat.area ? `${chat.area} · ` : null}
            {dayLabel(chat.createdAt)}, {timeLabel(chat.createdAt)}
          </div>
        </div>
      </div>

      <div className="flex flex-col gap-2.5 border-t border-line py-4" aria-live="polite">
        {chat.messages.map((m) =>
          m.from === 'owner' ? (
            <div key={m.id} className="rise flex justify-end">
              <div className="max-w-[80%] whitespace-pre-line rounded-2xl rounded-br-[6px] bg-ink px-4 py-2.5 text-[13px] text-white">
                {m.kind === 'proposal' ? (
                  <>
                    Delivery quote: <b>{m.amount ? ksh(m.amount) : 'free'}</b> by {m.transport}
                    <span className="block text-[11px] text-white/60">{m.status === 'accepted' ? 'Accepted' : m.status === 'open' ? 'Waiting for them' : 'Replaced'}</span>
                  </>
                ) : (
                  m.text
                )}
              </div>
            </div>
          ) : (
            <div key={m.id} className="rise flex">
              <div className="max-w-[80%] whitespace-pre-line rounded-2xl rounded-bl-[6px] bg-white px-4 py-2.5 text-[13px] shadow-card-sm">{m.text}</div>
            </div>
          ),
        )}
        <div ref={endRef} />
      </div>

      <form onSubmit={reply} className="flex items-center gap-2 rounded-full bg-white p-1.5 pl-4 shadow-card-sm focus-within:shadow-[0_0_0_1.5px_var(--color-brand)]">
        <input value={text} onChange={(e) => setText(e.target.value)} placeholder="Reply" aria-label="Reply" enterKeyHint="send" className="min-w-0 flex-1 bg-transparent py-2 text-[13px] outline-none" />
        <button type="submit" aria-label="Send reply" disabled={!text.trim()} className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-ink text-white disabled:bg-line disabled:text-muted-2">
          <Icon name="send" size={15} stroke={2} />
        </button>
      </form>

      {quoting ? (
        <form onSubmit={quote} className="rise mt-3 flex flex-col gap-2.5">
          <Segmented label="Transport" value={transport} onChange={setTransport} options={TRANSPORTS.map((t) => ({ id: t, label: t === 'Courier / Matatu' ? 'Courier' : t }))} />
          <div className="flex gap-2">
            {pickup ? (
              <div className="field flex items-center !bg-transparent !px-1 text-muted-2">No fee for pickup</div>
            ) : (
              <input autoFocus className="field" inputMode="numeric" value={fee} onChange={(e) => setFee(digits(e.target.value, 5))} placeholder="Delivery fee, KSh" aria-label="Delivery fee in shillings" />
            )}
            <button type="submit" disabled={!pickup && num(fee) < 1} className="shrink-0 rounded-xl bg-ink px-5 text-[13px] font-bold text-white disabled:bg-line disabled:text-muted-2">
              Send quote
            </button>
          </div>
          <button type="button" onClick={() => setQuoting(false)} className="self-start text-xs font-semibold text-muted-2">Cancel</button>
        </form>
      ) : (
        <button type="button" onClick={() => setQuoting(true)} className="mt-3 flex items-center gap-1.5 self-start text-xs font-bold text-accent">
          <Icon name="truck" size={14} stroke={2} /> Send a delivery quote
        </button>
      )}
    </div>
  );
}

export default function AdminChats() {
  const { chats } = useData();
  const [openId, setOpenId] = useState<string | null>(null);
  const open = chats.find((c) => c.id === openId) ?? null;
  const sorted = chats.slice().sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));

  return (
    <>
      <PageHead title="Chats" />
      <div className="mx-auto flex w-full max-w-5xl gap-10 px-[18px] py-5 lg:px-10 lg:py-8">
        <div className={`${open ? 'hidden lg:block' : 'block'} w-full shrink-0 lg:w-72`}>
          {sorted.length === 0 ? (
            <p className="py-10 text-[13px] leading-relaxed text-muted-2">No chats yet.</p>
          ) : (
            <div className="divide-y divide-line">
              {sorted.map((c) => {
                const last = c.messages[c.messages.length - 1];
                return (
                  <button key={c.id} type="button" onClick={() => setOpenId(c.id)} className={`flex w-full items-start gap-3 py-3.5 text-left ${open?.id === c.id ? 'lg:opacity-100' : 'lg:opacity-80 lg:hover:opacity-100'}`}>
                    <span className="min-w-0 grow">
                      <span className="flex items-baseline justify-between gap-2">
                        <span className="truncate text-[13px] font-semibold">{who(c)}</span>
                        <span className="shrink-0 text-[11px] text-muted-3">{timeLabel(c.updatedAt)}</span>
                      </span>
                      <span className="block truncate text-xs text-muted-2">{last?.kind === 'proposal' ? 'Delivery quote sent' : last?.text}</span>
                    </span>
                    {c.unreadOwner > 0 ? <span className="mt-1.5 h-2 w-2 shrink-0 rounded-full bg-sun" aria-label="Unread" /> : null}
                  </button>
                );
              })}
            </div>
          )}
        </div>
        {open ? (
          <Thread key={open.id} chat={open} onBack={() => setOpenId(null)} />
        ) : (
          <div className="hidden grow items-center justify-center text-[13px] text-muted-3 lg:flex">Choose a chat</div>
        )}
      </div>
    </>
  );
}
