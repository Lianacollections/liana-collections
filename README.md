# Liana Collections

Online shop for Liana Collections (Dynamic Mall, 5th Flr, Tom Mboya St, Nairobi). Customers browse, fill a cart and send the order on WhatsApp, where delivery and payment are agreed. The owner has a private back office for stock, buying and selling prices, sales, profit and orders.

React + Vite + TypeScript + Tailwind v4 + React Router. Mobile first.

## Run it

```bash
npm install
npm run dev        # http://localhost:5173
npm run build      # typecheck + production build into dist/
```

## What works today (demo mode)

Everything runs in the browser and saves to `localStorage`, so the site is usable before any account exists.

**Shop**
- Home with a banner that rotates every ~6.5 seconds (slow crossfade) and pauses while you touch it. The owner chooses its slides (`/admin/banner`, `src/lib/banner.ts`): new items, what's on offer (biggest % off first), the clearance sale, departments and any product she features, in her order, with her own headline and the product in the picture. A slide with nothing in stock to show is skipped, so the copy is always true. Trending products, kits, TikTok and Instagram sections follow
- Clearance: set the "Clearance" label (and a was price) on a product in Inventory; it appears in the banner's clearance slide and under the Clearance pill in the shop
- Shop with search, category / New / Deals filters, price range, in-stock only, sorting
- Product page, cart, checkout. Checkout asks for a name, delivery or pickup and (for delivery) the area, then "Order on WhatsApp" opens WhatsApp to the shop with the whole order written out (`src/lib/orderMessage.ts`). The order is also saved, so it shows in the owner's Orders as "New on WhatsApp", and the order page can reopen the message
- Paying on the site is switched off for now (`PAY_ONLINE` in `src/lib/config.ts`). Turning it on brings back "Place order" and the M-Pesa Paybill step (`src/lib/payments.ts`, `PayStep` in `src/pages/OrderPage.tsx`), ready for automatic M-Pesa payments later
- Kits (`src/lib/kits.ts`), e.g. the TikTok Creator Kit: items sold together for less, each with its own page. With every item of a kit in the cart, the kit price applies by itself; the same function prices the cart and the order (and `place_order` does the same in the database), so they always agree
- Website chat (`/chat`, "Chat with us") for customers who would rather not use WhatsApp: ask anything, or send the order from checkout ("Not on WhatsApp? Send it in a chat here"). The owner can reply and, if they ask about delivery, send a fee they can accept; an accepted fee carries into checkout

**Owner area (`/admin`, any email and password in demo mode)**
- Dashboard: stock value, orders today, sales and profit this month, orders, running low
- Adding an item keeps it hidden from the shop. When it gets its first photo, she is asked "Show it in the shop?" (or "Keep for stock only", for items kept for her records). The "Show in the shop" switch changes it any time.
- Inventory and profit: "Sold" on each item records one at its price in one tap, with Undo on the notice. Tap an item to sell more (and say where: in the shop or WhatsApp), change stock, buying price and price now, put it on offer (10/20/30% off keeps the old price as the crossed-out was price; "End offer" puts it back), show or hide it, set its label (New, Best, Clearance) and feature it on the home banner. Filters show what's on offer, low or sold out, and hidden; each row says how it shows (% off, label, on banner). Monthly sales and profit add up on their own from the sales log. Add items with a profit and target-margin calculator.
- Home banner: switch slides on or off, reorder them, change a headline or the product in the picture, feature any product. A live preview sits on top, and a slide that can't show says why.
- Orders: mark paid, completed or cancelled. Paid and completed orders are added to sales and profit, and cancelling reverses them.
- Chats: reply to website chats; send a delivery fee when asked
- Kits: Inventory > Kits, with the customer's saving and your profit shown as you type the price
- The owner app: the owner area installs on her phone like an app ("On this phone" on the Dashboard), with alerts for each new order and chat, even when it's closed. See "Phone alerts" below.

To try the chat end to end, open the shop in one tab and `/admin/chats` in another. They share the same browser storage, so replies appear live.

## What is still pretend

| Piece | Today | Real version |
|---|---|---|
| Data | `localStorage` (`src/lib/store.ts`) | Supabase project `rzbpjnzyznyvfbcdceen`: run `supabase/setup.sql`, then switch `store.ts` over |
| Owner sign-in | Any email and password | Supabase Auth. The owner is `lianacollections1@gmail.com`: that account becomes the admin by itself (`setup.sql`) |
| Phone alerts | Install and turn on work; a test alert shows what one looks like | `notify-owner` function sends a real alert for each new order and customer chat message |
| Payment | Agreed on WhatsApp. The Paybill step is built but off (`PAY_ONLINE = false`) | Automatic M-Pesa payments (STK push), then `PAY_ONLINE = true` |
| Photos | Resized in the browser and stored as data URLs | Supabase Storage |
| Kits | Two made-up demo kits | Her own, made under Inventory > Kits |
| Dummy data (`src/lib/seed.ts`) | 24 products with stand-in photos, 8 sample orders (marked "Sample"), 3 delivery chats, six months of invented sales | Real stock entered by Liana. The seed disappears once the data layer points at Supabase. |
| Product pictures | Stand-in photos from Wikimedia Commons in `public/products/` (public domain, CC0 and CC BY), listed with their authors in `src/lib/demoPhotos.ts`. The footer shows a "Photo credits" link (`/credits`) while any of them is on show, because CC BY requires it. | Her own photos, added from Inventory |
| Social tiles | Placeholders linking to the profiles | Latest posts, once embeds are approved |

The buying price never reaches shop pages. `toPublic()` in `src/lib/catalog.ts` removes it, and in the database it sits in a separate owner-only table.

## Going live checklist

Demo and live are the same code. `npm run dev` is the demo (sample data in the browser). A production build reads `.env.production` (`VITE_DEMO=false`) and talks to Supabase through `src/lib/remote.ts`, using the URL and publishable key in `.env.local` (not committed).

1. Accounts: GitHub (`Lianacollections/liana-collections`, set as `origin`), Supabase and Cloudflare.
2. In Supabase > SQL Editor, run `supabase/setup.sql` once (tables, row level security, order and chat functions, photo bucket, alerts). Running it again wipes the shop's data. Don't run `supabase/demo-products.sql` on the live shop; it adds made-up products.
3. Authentication > Users > Add user: `lianacollections1@gmail.com` with a password, "Auto confirm" ticked. It becomes the admin automatically. Then turn off "Allow new users to sign up" (Authentication > Sign In / Providers) so nobody else can make an account.
   Then Authentication > URL Configuration: set Site URL to the live address and add `<live address>/admin` under Redirect URLs, so the "Forgot your password?" email link opens the owner area (where she picks a new password).
4. Phone alerts, see below.
5. Only when paying on the site is turned on (`PAY_ONLINE`): set up the payment details in `src/lib/payments.ts`. Until then checkout goes through WhatsApp and needs nothing here.
6. Hosting is a Cloudflare Worker serving `dist/` as static files (`wrangler.jsonc`; unknown paths get `index.html`, headers in `public/_headers`, including a Content-Security-Policy that names the Supabase address: change it there if the database ever moves). Once: `npx wrangler login`. Every release: `npm run deploy`. Live at https://liana-collections.liana-collections.workers.dev (first published 2026-11-07); a custom domain can be added in Cloudflare later.

**Database updates.** A database that already ran an older `setup.sql` gets new features from `supabase/updates/`, each run once in the SQL Editor. Each file keeps existing data and is safe to run twice. Run them in date order:
- `2026-11-10-visitors.sql`: visitor counting.
- `2026-11-19-expenses.sql`: business costs, used by the Money page.

## Money and costs

Profit on sales (selling price minus buying price) is not what the shop keeps, because rent, transport, food, bills and wages come out of it.

- **Recording costs:** Liana adds them on the Money page (`/admin/money`, `src/pages/admin/AdminMoney.tsx`). The maths is in `src/lib/reports.ts`; costs are kept in the `expenses` table.
- **Monthly bills:** a cost marked "Every month", such as rent, counts once in each month from its date until she taps Stop. It still counts in the month she stops it.
- **Daily costs:** a cost marked "Every day", such as fare, counts once each day from its date until she taps Stop. It still counts on the day she stops it. A month only counts the days so far, never days still to come.
- **Profit figures:** the Dashboard and Money page show what is left after costs, for this month and for today.
- **Today's figure:** today takes its share of the month's monthly bills, spread evenly over the days. Rent is paid once but earned every day.
- **Summaries:** the Money page has Costs, By month (the last 12 months) and By year (sales, profit on sales, costs, what was left, and costs by type).
- **Inventory:** its green card is profit on sales before costs, and links to Money.
- **Sales today:** the Dashboard's yellow card leads with today's sales, items and orders. It compares today with the same weekday last week up to the same time of day, and shows the month so far beneath. Tapping the card opens the sales history.
- **Sales history:** Inventory > Sales lists sales a day at a time, each day with its total. Tapping a day shows what sold and when. Today is open to start with, and "Show earlier days" goes back 30 days at a time, as far as the history goes.
- **Log sale:** a small button in the Dashboard's yellow card, beside "Sales today". Pick the item (this month's best sellers come first, with a search box), then use the same form as on a product (`src/components/admin/LogSaleSheet.tsx`). It takes the sale off stock, and Undo is on the notice that follows.
- **Earlier days:** the sale form (here and on each product) has When: Today, Yesterday or Another day, up to a year back, for a sale she forgot to record. The database takes the day through `record_sale`'s `p_at` (`supabase/updates/2026-12-23-sale-day.sql`), refusing future dates and anything over a year old.
- **Monthly report (PDF):** every month in Money > By month has a download button. In a month's first week the Dashboard also offers last month's report.
  - **Contents:** page 1 is the month at a glance: profit after costs against the month before, a bar showing where the money from sales went (goods, costs, profit), the busiest days of the week (average sales per weekday), and profit month by month. Then a summary, where sales came from, best sellers, costs by type and every cost.
  - **Month in progress:** it is marked "so far" and isn't compared with the month before.
  - **Files:** `src/lib/monthReport.ts` holds the contents and layout. `src/lib/pdf.ts` is a small PDF writer: built-in Helvetica, no library, a few KB per report. The report code loads only when she taps Download.

## Phone alerts and the owner app

How it works: a new order or customer chat message in the database calls the `notify-owner` function (`supabase/functions/notify-owner`), which sends a web push to every phone where she turned alerts on. The phone's service worker (`public/sw.js`, scope `/admin`) shows it; tapping it opens Orders or Chats. The owner app's manifest is `public/admin.webmanifest`; it is only linked inside `/admin`, so shoppers are never offered it. Client side: `src/lib/pwa.ts`, `src/components/admin/OwnerApp.tsx`.

Installing and alerts need the https address (or localhost). On iPhone they need iOS 16.4+ and the app added to the home screen first.

The installed app is called "Liana" (yellow icon).
- **Alerts:** they ring with the phone's own notification sound (a web app can't pick its own sound), buzz twice, and put a dot on the icon.
- **Inside the app:** the dot becomes the count of chats waiting plus orders still to handle.
- **Chime:** a soft chime (`src/lib/chime.ts`) plays for each new order or customer message while the app is open. It only plays on devices without alerts on, so nothing rings twice.
- **Shortcuts:** long-pressing the icon offers Orders, Chats and Inventory.
- **No widget:** home-screen widgets aren't possible for a web app on Android or iPhone. One would need a native app.

One-time server setup, after `setup.sql`:

1. Secrets: Supabase > Edge Functions > Secrets, add `VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY` and `NOTIFY_SECRET` with the values in `supabase/.secrets.local`. That file is git-ignored; never commit it or paste the private key into the site's code. The public key is also in `src/lib/config.ts`; if the keys are ever regenerated, change both.
2. Deploy the function: `npx supabase functions deploy notify-owner --no-verify-jwt --project-ref rzbpjnzyznyvfbcdceen` (after `npx supabase login`).
3. SQL Editor: `select vault.create_secret('<the NOTIFY_SECRET value>', 'notify_secret');` Until this runs, orders work as normal and simply send no alert.

Testing from a computer: its clock must be right. A clock days off makes the push service reject alerts as expired.

## Look

Inspired by a soft-wash shop page the owner liked. Colours are set once in `src/index.css` (`@theme`). The primary colour is Liana's sunset yellow: logos and app icons are yellow, never purple.
- **Periwinkle** `#8D89F0` (`brand`): a supporting colour, for the background wash, focus rings and the home page circle.
- **Pale lavender** `#E9E8F8`: the base of the wash. The page itself is a very light lavender, `#F7F6FC` (`cream`).
- **Sunset yellow** `#FFC15E` (`sun`): highlights. Filled buttons such as "View cart" and the profit card, and small pills such as "Only 3 left", "BESTSELLER" and "You save". Links and small text use a deeper sunset `#A35F00` (`accent`), because the bright yellow can't be read as text.

The logo (`src/components/Logo.tsx`, files in `public/brand/`) is redrawn from her TikTok picture: a black circle with a white "L", and the name stacked beside it. It is also the site icon.

Meaning colours: profit is green and a loss is red (`ok-ink` / `bad-ink`, readable at small sizes). Low stock is red. Clearance is red too: a solid label on cards, the banner headline and the category pill.

Every shop page sits on the wash (`.wash`), with a see-through header. Buttons are pills. Photo cards have one big rounded "leaf" corner. The home banner has one short headline per slide. The footer is a light "Connect with us" heading with short columns.

## Motion

One set of curves in `src/index.css` (`--ease-out-strong`, `--ease-in-out-strong`, `--ease-drawer`). Buttons scale to 0.97 on press, pages fade up on route change, product grids cascade in once, the cart button (a cart icon and the price): when tapped, the cart rolls across and out of the button, a tick shows, and the cart rolls back in (`src/components/CartButton.tsx`), notices arrive as toasts, and the product editor is a bottom sheet on phones. Everything has a gentler version for people who turn on reduced motion.

## Layout

```
src/
  lib/         data store, reports (monthly profit), cart, payments, config
  components/  storefront pieces, admin/ layout and product editor
  pages/       shop pages, admin/ pages
supabase/setup.sql          database, row level security and server functions
supabase/demo-products.sql  optional dummy products
public/products/            stand-in product photos (see /credits)
```
