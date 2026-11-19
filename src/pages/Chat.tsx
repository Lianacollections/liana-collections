import { useEffect, useRef, useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { Icon } from '../components/Icon';
import { waLink } from '../lib/config';
import { digits, ksh, num } from '../lib/format';
import { getMyChatId, setMyChatId, useMyChat } from '../lib/session';
import { customerMessage, markChatRead, respondToProposal, startChat, useLoaded } from '../lib/store';
import { problem } from '../lib/supabase';
import { toast } from '../lib/toast';
import type { ChatMessage } from '../lib/types';
import { usePageTitle } from '../lib/hooks';

/** A delivery quote from the shop, if she sends one here: accept it, or suggest another price. */
function Quote({ chatId, m }: { chatId: string; m: ChatMessage }) {
  const [countering, setCountering] = useState(false);
  const [amount, setAmount] = useState('');
  const open = m.status === 'open';

  return (
    <div className={`w-full max-w-[300px] rounded-2xl bg-white p-4 shadow-card ${open ? '' : 'opacity-60'}`}>
      <div className="text-[11px] font-semibold text-muted-2">Delivery</div>
      <div className="flex items-baseline justify-between gap-3">
        <span className="text-xl font-extrabold tabular-nums">{m.amount ? ksh(m.amount) : 'Free'}</span>
        <span className="text-xs font-semibold text-muted-2">{m.transport}</span>
      </div>
      {!open ? (
        <div className={`mt-2 text-xs font-bold ${m.status === 'accepted' ? 'text-ok' : 'text-muted-3'}`}>{m.status === 'accepted' ? 'Accepted' : 'Replaced'}</div>
      ) : countering ? (
        <form
          className="mt-3 flex gap-2"
          onSubmit={(e: FormEvent) => {
            e.preventDefault();
            if (num(amount) > 0) respondToProposal(chatId, m.id, 'counter', num(amount));
          }}
        >
          <input autoFocus className="field !py-2.5" inputMode="numeric" value={amount} onChange={(e) => setAmount(digits(e.target.value, 5))} placeholder="Your price, KSh" aria-label="Your price in shillings" />
          <button type="submit" disabled={num(amount) < 1} className="shrink-0 rounded-full bg-ink px-4 text-xs font-bold text-white disabled:bg-line disabled:text-muted-2">Send</button>
        </form>
      ) : (
        <>
          <button type="button" onClick={() => respondToProposal(chatId, m.id, 'accept')} className="mt-3 w-full rounded-full bg-ink py-2.5 text-[13px] font-bold text-white">
            Accept
          </button>
          <button type="button" onClick={() => setCountering(true)} className="mt-1.5 w-full py-1.5 text-xs font-semibold text-muted">
            Suggest another price
          </button>
        </>
      )}
    </div>
  );
}

/**
 * For customers who would rather not use WhatsApp: ask anything, or send the order from checkout,
 * and the shop replies here.
 */
export default function Chat() {
  const chat = useMyChat();
  usePageTitle('Chat with us');
  const [name, setName] = useState('');
  const [first, setFirst] = useState('');
  const [text, setText] = useState('');
  const endRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (chat && chat.unreadCustomer > 0) markChatRead(chat.id, 'customer');
    endRef.current?.scrollIntoView({ block: 'end', behavior: 'smooth' });
  }, [chat, chat?.messages.length]);

  const [busy, setBusy] = useState(false);
  const loaded = useLoaded();

  const begin = async (e: FormEvent) => {
    e.preventDefault();
    if (!first.trim() || busy) return;
    setBusy(true);
    try {
      setMyChatId(await startChat({ name, text: first }));
    } catch (err) {
      toast(problem(err));
    } finally {
      setBusy(false);
    }
  };

  const send = (e: FormEvent) => {
    e.preventDefault();
    if (!chat || !text.trim()) return;
    customerMessage(chat.id, text);
    setText('');
  };

  // Live, their chat loads a moment after the page: wait for it rather than offering to start a second one.
  if (!chat && getMyChatId() && !loaded) {
    return <div className="mx-auto max-w-md px-[18px] pb-16 pt-14 text-center text-[13px] text-muted-3">Loading your chat…</div>;
  }

  if (!chat) {
    return (
      <form onSubmit={begin} className="mx-auto flex max-w-md flex-col gap-4 px-[18px] pb-16 pt-8 md:pt-14">
        <div>
          <h1 className="text-xl font-extrabold tracking-tight md:text-[28px]">Chat with us</h1>
          <p className="mt-1.5 text-[13px] leading-relaxed text-muted">Ask about stock, delivery or anything else. We reply here, usually within minutes.</p>
        </div>
        <input className="field" value={name} onChange={(e) => setName(e.target.value)} placeholder="Your name" aria-label="Your name" autoComplete="given-name" />
        <textarea className="field min-h-28 resize-none !font-medium" value={first} onChange={(e) => setFirst(e.target.value)} placeholder="Your message" aria-label="Your message" />
        <button type="submit" disabled={!first.trim() || busy} className="rounded-full bg-ink py-3.5 text-sm font-bold text-white disabled:bg-line disabled:text-muted-2">
          {busy ? 'Sending…' : 'Send'}
        </button>
        <a href={waLink()} target="_blank" rel="noreferrer" className="text-center text-xs font-semibold text-muted-2">
          Prefer WhatsApp?
        </a>
      </form>
    );
  }

  return (
    <div className="mx-auto flex w-full max-w-2xl flex-col px-[18px] pb-24 pt-5 md:px-6 md:pb-12 md:pt-10">
      <div className="flex items-start justify-between gap-4">
        <div className="min-w-0">
          <h1 className="text-xl font-extrabold tracking-tight md:text-[28px]">Chat with us</h1>
          <div className="mt-0.5 text-[13px] text-muted-2">We usually reply within minutes.</div>
        </div>
        <a href={waLink()} target="_blank" rel="noreferrer" className="shrink-0 pt-1 text-xs font-semibold text-ok">
          WhatsApp
        </a>
      </div>

      {chat.agreed ? (
        <div className="rise mt-5 flex items-center gap-3 rounded-2xl bg-ok-tint p-4">
          <div className="min-w-0 grow">
            <div className="text-[13px] font-bold text-ok-ink">Delivery agreed: {chat.agreed.fee ? ksh(chat.agreed.fee) : 'free'} by {chat.agreed.transport}</div>
            <div className="text-xs text-ok-ink/80">It's added to your checkout.</div>
          </div>
          <Link to="/checkout" className="shrink-0 rounded-full bg-ok px-4 py-2.5 text-xs font-bold text-white">Checkout</Link>
        </div>
      ) : null}

      <div className="flex flex-col gap-3 py-6" aria-live="polite">
        {chat.messages.map((m) =>
          m.from === 'customer' ? (
            <div key={m.id} className="rise flex justify-end">
              <div className="max-w-[80%] whitespace-pre-line rounded-2xl rounded-br-[6px] bg-ink px-4 py-3 text-[13px] text-white">{m.text}</div>
            </div>
          ) : m.kind === 'proposal' ? (
            <div key={m.id} className="rise">
              <Quote chatId={chat.id} m={m} />
            </div>
          ) : (
            <div key={m.id} className="rise flex">
              <div className="max-w-[80%] whitespace-pre-line rounded-2xl rounded-bl-[6px] bg-white px-4 py-3 text-[13px] shadow-card-sm">{m.text}</div>
            </div>
          ),
        )}
        {!chat.messages.some((m) => m.from === 'owner') ? <div className="text-center text-xs text-muted-3">We'll reply here shortly.</div> : null}
        <div ref={endRef} />
      </div>

      <form onSubmit={send} className="flex items-center gap-2 rounded-full bg-white p-1.5 pl-4 shadow-card-sm focus-within:shadow-[0_0_0_1.5px_var(--color-brand)]">
        <input
          value={text}
          onChange={(e) => setText(e.target.value)}
          placeholder="Message"
          aria-label="Message"
          enterKeyHint="send"
          className="min-w-0 flex-1 bg-transparent py-2 text-[13px] outline-none"
        />
        <button type="submit" aria-label="Send" disabled={!text.trim()} className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-ink text-white disabled:bg-line disabled:text-muted-2">
          <Icon name="send" size={15} stroke={2} />
        </button>
      </form>
    </div>
  );
}
