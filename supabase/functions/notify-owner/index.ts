// notify-owner: sends a phone alert to every phone where Liana turned alerts on.
// Called by the database (supabase/setup.sql, _notify_owner) for each new order and each customer chat message.
//
// Deploy:  npx supabase functions deploy notify-owner --no-verify-jwt --project-ref rzbpjnzyznyvfbcdceen
// Secrets: VAPID_PUBLIC_KEY, VAPID_PRIVATE_KEY, NOTIFY_SECRET (values in supabase/.secrets.local, never committed).
// --no-verify-jwt because the database calls it without a user; the NOTIFY_SECRET header is what lets it in.

import webpush from 'npm:web-push@3.6.7';
import { createClient } from 'npm:@supabase/supabase-js@2';

type Row = Record<string, unknown>;
interface Alert {
  title: string;
  body: string;
  url: string;
  tag: string;
}

const ksh = (n: unknown) => `KSh ${Number(n ?? 0).toLocaleString('en-US')}`;
const clip = (s: string, n: number) => (s.length > n ? `${s.slice(0, n - 1)}…` : s);

// The server key Supabase gives every function: the older service-role key, or the newer secret key
// (SUPABASE_SECRET_KEYS is a JSON list of named keys; "default" is the standard one).
function serverKey(): string {
  const legacy = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');
  if (legacy) return legacy;
  try {
    return JSON.parse(Deno.env.get('SUPABASE_SECRET_KEYS') ?? '{}').default ?? '';
  } catch {
    return '';
  }
}

const db = createClient(Deno.env.get('SUPABASE_URL')!, serverKey(), {
  auth: { persistSession: false },
});

async function alertFor(table: string, r: Row): Promise<Alert | null> {
  if (table === 'orders') {
    const where = r.fulfilment === 'pickup' ? 'pickup' : r.area ? `to ${r.area}` : 'delivery';
    return {
      title: `New order ${r.number} · ${ksh(r.total)}`,
      body: `${r.customer_name}, ${where}${r.channel === 'whatsapp' ? '. Check WhatsApp.' : '.'}`,
      url: '/admin/orders',
      tag: `order-${r.number}`,
    };
  }
  if (table === 'chat_messages' && r.sender === 'customer') {
    const { data: chat } = await db.from('delivery_chats').select('name, area').eq('id', r.chat_id).maybeSingle();
    const who = (chat?.name as string) || (chat?.area as string) || 'A customer';
    return {
      title: `${who} sent a message`,
      body: clip(String(r.body ?? '').replace(/\s+/g, ' '), 120),
      url: '/admin/chats',
      tag: `chat-${r.chat_id}`, // a second message from the same chat replaces the first alert
    };
  }
  return null;
}

Deno.serve(async (req) => {
  const secret = Deno.env.get('NOTIFY_SECRET');
  if (!secret || req.headers.get('x-notify-secret') !== secret) return new Response('Not allowed', { status: 401 });

  let payload: { table?: string; record?: Row };
  try {
    payload = await req.json();
  } catch {
    return new Response('Bad request', { status: 400 });
  }
  const alert = payload.table && payload.record ? await alertFor(payload.table, payload.record) : null;
  if (!alert) return new Response('Nothing to send');

  webpush.setVapidDetails(
    Deno.env.get('VAPID_SUBJECT') ?? 'mailto:lianacollections1@gmail.com',
    Deno.env.get('VAPID_PUBLIC_KEY')!,
    Deno.env.get('VAPID_PRIVATE_KEY')!,
  );

  const { data: subs, error } = await db.from('push_subscriptions').select('endpoint, p256dh, auth');
  if (error) return new Response(error.message, { status: 500 });

  const body = JSON.stringify(alert);
  let sent = 0;
  await Promise.all(
    (subs ?? []).map(async (s) => {
      try {
        await webpush.sendNotification({ endpoint: s.endpoint, keys: { p256dh: s.p256dh, auth: s.auth } }, body, { TTL: 60 * 60 * 24 });
        sent++;
      } catch (e) {
        // The phone uninstalled the app or turned alerts off: forget it.
        const status = (e as { statusCode?: number }).statusCode;
        if (status === 404 || status === 410) await db.from('push_subscriptions').delete().eq('endpoint', s.endpoint);
      }
    }),
  );
  return new Response(JSON.stringify({ sent }), { headers: { 'Content-Type': 'application/json' } });
});
