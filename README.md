# DineSlot

[Browse Hyderabad restaurants](https://dineslot-hyd-67.dressyjay16.chatgpt.site) · [Try the separate demo](https://dineslot-hyd-67.dressyjay16.chatgpt.site/demo)

DineSlot takes reservations against an allocation of tables managed by a single operator. The public catalogue contains only published venues. The fictional demo uses a separate table and cannot consume live availability.

## Diners

Browse without an account. Sign in with ChatGPT, choose a restaurant, select a date, time and party size, and optionally preorder dishes. A confirmed reference appears in **My bookings**. Show it on arrival. Future bookings can be cancelled there. There are no online payments, emails or SMS notifications.

## Operator

Sign in and use **Owner setup** once with the private activation code. The database binds management to the first signed-in account presenting the correct code. After activation, open **Manage** to publish restaurants you are authorised to represent. Specify an address, daily seating times in IST, number of dedicated tables per sitting, maximum guests per table and optional menu prices in rupees.

Keep those tables separate from phone bookings and walk-ins. The schedule repeats daily for a rolling 14-day window. Allow enough time between sittings for service. Pause a venue to stop new reservations while retaining existing bookings. Monitor the reservation list and match guest references at arrival. Cancellations appear on the website. The dashboard excludes cancelled reservations from guest counts and preorder value.

## How it works

The Worker serves the interface and JSON API. The hosted version relies on trusted identity headers from ChatGPT Sites. Anonymous visitors cannot submit bookings. Customer requests only return their own bookings. The operator can view all reservations. Records contain a site-specific account ID, booking reference, venue, date, time, party size, menu quantities and amount. No customer phone numbers or emails are needed.

The UI polls every ten seconds while visible. A conditional SQL insert checks capacity at confirmation. The server computes menu totals. A partial unique index prevents duplicate active bookings at the same time for one account. Each account can hold five upcoming reservations.

## Local development

Use Node.js 24 or newer.

```sh
git clone https://github.com/kantamani67/DineSlot.git
cd DineSlot
npm test
npm run dev
```

Open http://127.0.0.1:3000. The local server simulates a single owner with a local SQLite file. Never expose this development server publicly. Tests use isolated in-memory databases.

## Deployment

Run `npm run build` to generate the Worker in dist/server/index.js. Use the Sites identity gateway, a D1 binding named DB, the ordered SQL migrations under drizzle and a private high-entropy SETUP_CODE environment secret. Never commit the code. The hosted database is independent of local SQLite. The app has no external restaurant integrations.
