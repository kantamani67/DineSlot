# DineSlot

A Hyderabad dining simulator for exploring table availability, reserving a time and preordering food. The three venues are fictional. No customer details, real orders or payments are collected.

## Try it locally

Use Node.js 24 or newer. No third-party packages are required.

```sh
git clone https://github.com/kantamani67/DineSlot.git
cd DineSlot
npm test
npm run dev
```

Open http://localhost:3000. Search for **Deccani**, select **View tables**, choose a future time and add two biryanis and a dessert. The confirmation should show ₹810. Open **Analytics** to see the booking counted once. Return to Explore to see the slot disabled.

## Design

- **index.html** contains the responsive interface, CSS illustrations and browser logic.
- **server.js** supplies menu prices and upcoming slots in IST. It validates each order and calculates the amount independently of the client.
- **local.js** runs the API with Node HTTP and SQLite. Data persists in dining.sqlite, excluded from Git.
- **drizzle/0000_reservations.sql** enforces one table per venue, date and time. A competing submission receives HTTP 409.
- **build.js** packages the same API and page as a Worker. Run `npm run build`, bind a D1 database as `DB` and apply the SQL schema before serving the Worker.

## Analytics

The dashboard groups reservations by venue. Booking share is the venue's count divided by total bookings. Guest counts use the sum of party sizes. Preorder value is the sum of menu totals in rupees, including zero for table-only bookings. It does not measure collected revenue.

| Endpoint | Purpose |
| --- | --- |
| GET /api/dining | Menus, available dates and occupied slots |
| POST /api/reserve | Save a party of 1–6 and optional menu quantities |
| GET /api/analytics | All-time counts and preorder totals per venue |

The dashboard is a read-only demo available to anyone who can open the app. It has no separate staff login. A real deployment would need access controls, cancellation handling and a connection to restaurant inventory.
