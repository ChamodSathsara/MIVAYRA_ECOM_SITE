# MIVAYRA

Online shop and admin for MIVAYRA, in one Next.js project: storefront (English and Sinhala), checkout, gift box builder, blog, and a full back office.

## Run it on your computer

You need [Node.js](https://nodejs.org) 20.19 or newer and a free [Neon](https://neon.tech) database.

1. In Neon, create a project. Under **Connection details**, copy the **pooled** connection string and the **direct** one.
2. Open `.env` (copy `.env.example` if it isn't there) and fill in `DATABASE_URL` (pooled), `DIRECT_URL` (direct), `SEED_ADMIN_EMAIL` and `SEED_ADMIN_PASSWORD`. `AUTH_SECRET` must be a long random string.
3. In a terminal in this folder:

   ```
   npm install
   npm run db:migrate
   npm run db:seed
   npm run dev
   ```

4. Shop: http://localhost:3000. Admin: http://localhost:3000/admin.

`db:seed` adds the sample catalogue once. Running it again never overwrites your content.

## Before you open the shop

The dashboard lists what is still missing. In order of importance:

- **Settings → Store settings**: WhatsApp number, phone, email, social links. WhatsApp buttons stay hidden until the number is set.
- **Settings → Store settings → Checkout & orders**: bank details. Bank transfer stays hidden until they are filled in.
- **Settings → Delivery charges**: the sample charges are Rs. 350 and Rs. 450, free over Rs. 15,000. If you change the free limit, change the announcement bar text too.
- **Catalogue → Products**: replace the sample products, prices, costs, stock and pictures. The pictures are illustrations made for this project, not photographs.
- **Catalogue → Size guides**: replace the sample measurements with your supplier's.
- **Website → Pages**: read the returns, privacy and terms pages and make them match how you work. They are starting points, not legal advice.
- **Sinhala text**: have a fluent writer read it. Everything can be edited in the admin; buttons and messages are under **Settings → Wording**.

## Put it online with Vercel

1. Push this folder to a private GitHub repository. `.env` is ignored, so your passwords stay on your computer.
2. In Vercel, import the repository. Set the **Build Command** to `npm run vercel-build`, which also applies database migrations.
3. Add the environment variables from `.env.example`. These are required: `DATABASE_URL`, `DIRECT_URL`, `AUTH_SECRET`, `NEXT_PUBLIC_SITE_URL` (your real address, such as `https://mivayra.lk`), the three `CLOUDINARY_…` keys, and `CRON_SECRET`.
4. Deploy, then add your domain in Vercel. The build reads the database, so run `db:migrate` and `db:seed` once first.

Vercel's free Hobby plan is for non-commercial use; check its current terms before you sell.

### Services

| Service | What for | Without it |
|---|---|---|
| Cloudinary | Pictures, video, bank slips | Uploads work on your computer only |
| PayHere | Card payments | Cash on delivery and bank transfer still work |
| SMTP email | Order confirmations, password resets | No emails are sent |
| Google sign-in | Faster customer sign-in | Email and password only |

**PayHere:** add the merchant ID and secret, keep `PAYHERE_SANDBOX="true"` while testing, then turn on cards under Checkout & orders. PayHere must be able to reach `https://your-domain/api/payhere/notify`, so test it on the deployed site, not on localhost. Set `PAYHERE_SANDBOX="false"` to take real money.

**Google:** paste the Search Console code, Analytics ID and Meta Pixel ID under **Store settings → Search & analytics**, then submit `https://your-domain/sitemap.xml` in Search Console. Analytics only loads after a visitor accepts cookies.

## How it behaves

- **Money** is stored in whole rupees. The server works out every price again at checkout.
- **Stock** is taken when an order is placed and returned if it is cancelled. Unpaid card orders are released by the daily clean-up after the hours set in Checkout & orders.
- **Profit** = sales, less refunds, cost of goods and expenses. Each order keeps the cost it had on the day.
- **Caching:** pages are cached for speed. Saving in the admin refreshes them, along with SEO tags and the sitemap. Changes made directly in the database can take five minutes.
- **Scheduled** articles, banners and promotions start by themselves within about five minutes.
- **Changed web addresses** redirect permanently. Next.js uses status 308, which Google treats the same as 301.
- **Search and filters** run on an in-memory index, which suits a catalogue of up to a couple of thousand products.
- **Refunds** are recorded in the admin. You send the money yourself, through your bank or PayHere.

## Tests

```
npm test                      # rules: prices, coupons, sizes, search, payments
npx playwright install chromium
npm run build && npm run test:e2e   # real browser; places orders in the database in .env
```

To include the order and stock tests, set `TEST_DATABASE_URL` to a separate, migrated database with "test" in its name. **Its data is deleted.**

## Where things are

```
prisma/            schema, migrations, sample data
src/app/(store)    public pages          src/app/(admin)   admin pages
src/app/api        sign-in, PayHere, reports, uploads, clean-up
src/admin          admin screens described as data: add a field here and to the schema
src/server         database, orders, prices, permissions, SEO, storage
src/lib            pure rules, covered by unit tests
src/i18n           built-in English and Sinhala wording
```

After changing `prisma/schema.prisma`, run `npm run db:dev -- --name what-changed`.
