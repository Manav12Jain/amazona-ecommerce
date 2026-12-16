# Amazona

An Amazon-inspired, multi-vendor fashion marketplace built with MongoDB, Express, React and Node.js. Shoppers can compare products, place a single order across multiple sellers and track each purchase. Sellers manage their own inventory and fulfillment, while admins oversee the marketplace.

[Run locally](#run-locally) · [Try the demo](#try-the-demo) · [Features](#features) · [Tests](#tests) · [Project structure](#project-structure)

![Amazona desktop storefront with the featured fashion collection, search, wishlist and cart](docs/screenshots/storefront.png)

## Features

| Area | What you can do |
| --- | --- |
| Product discovery | Browse collections, filter by price, brand, size, rating or availability, zoom in on images and compare variants. |
| Shopping assistant | Ask questions about the catalog, compare results, find similar products from a photo or use voice input in supported browsers. |
| Shopping lists | Save items to a wishlist, move them between the cart and Save for Later, revisit recent products and watch for price drops. |
| Checkout | Use Buy Now without clearing the cart, save addresses, choose shipping, add gift wrap, apply coupons or redeem rewards. |
| Orders | Track delivery, download PDF invoices, cancel eligible orders, request returns or replacements, buy again and review products. |
| Seller tools | Apply to sell, upload listings by CSV, manage variants and stock, schedule flash sales, fulfill orders and export sales reports. |
| Administration | Approve sellers and listings, manage accounts, moderate reviews, configure promotions, handle refunds and answer support chats. |

### Mobile preview

| Sign in | Shopping cart | Order confirmation |
| :---: | :---: | :---: |
| ![Mobile sign-in form](docs/screenshots/sign-in.png) | ![Cart with quantity and Save for Later controls](docs/screenshots/cart.png) | ![Order confirmation with delivery details](docs/screenshots/order.png) |

## Run locally

You’ll need Git, Node.js 24 or later, npm and a running MongoDB instance. The steps below use MongoDB 8 on port `27017`. Docker and payment credentials are optional.

### 1. Install dependencies

```bash
git clone https://github.com/Manav12Jain/amazona-ecommerce.git
cd amazona-ecommerce
npm ci
npm --prefix frontend ci
```

### 2. Configure a local database

For a fresh clone, copy [`.env.example`](.env.example) to `.env` in the repository root. To try the sample catalog, choose an **empty local database** and set these values in `.env`.

```dotenv
MONGODB_URL=mongodb://127.0.0.1:27017/amazona_demo
STOREFRONT_URL=http://localhost:3000
PORT=5000
ALLOW_DEMO_SEED=true
```

If you already have a database with products, keep your existing connection string, leave `ALLOW_DEMO_SEED=false` and skip step 4. Development creates a local signing key in `.local/` when `JWT_SECRET` is blank. Keep both `.env` and `.local/` out of Git.

### 3. Start the API

Run the following command from the repository root.

```bash
npm start
```

Wait for [the health check](http://localhost:5000/healthz) to return `{"ready":true}`. If the API fails to start, check that MongoDB is running and that `MONGODB_URL` points to it.

### 4. Load sample data once

Only run this step against the empty demo database. In a second terminal, run the following commands **in order**. The product importer needs the seller created by the first request.

```bash
curl -fsS http://localhost:5000/api/users/seed
curl -fsS http://localhost:5000/api/products/seed
```

On Windows PowerShell, use `curl.exe` in place of `curl`. Once both requests succeed, set `ALLOW_DEMO_SEED=false` in `.env`. Stop the API with Ctrl+C and restart it with `npm start` to disable the seed routes. The sample data stays in MongoDB.

### 5. Start the storefront

From the repository root in the second terminal, run the following command.

```bash
npm --prefix frontend start
```

Open [http://localhost:3000](http://localhost:3000). Vite forwards API, image upload and Socket.IO requests to the backend on port `5000`.

## Try the demo

The two accounts below exist only after loading the sample data. Use them only in an isolated local demo.

| Role | Email | Demo password |
| --- | --- | --- |
| Shopper | `user@example.com` | `1234` |
| Admin and seller | `admin@example.com` | `1234` |

1. **Find a product.** Open the [shopping assistant](http://localhost:3000/assistant), enter `shirts under $150` and select **Ask**. Choose **Compare these** to see the price difference between the two matches.
2. **Place an order.** Sign in as the shopper, add an item to the cart, enter a delivery address and select **Cash on Delivery**. Open [My Orders](http://localhost:3000/orderhistory) to check its status.
3. **Manage the sale.** Sign in with the admin and seller account in a separate browser profile. Open [Seller Orders](http://localhost:3000/orderlist/seller) to update fulfillment, then check the order from the shopper’s account.
4. **Try seller onboarding.** Open **Sell on Amazona** in the shopper’s profile. Review the application under **Approvals** on the [admin dashboard](http://localhost:3000/dashboard).

## Optional integrations

Cash on delivery, manual addresses and local image uploads work without third-party credentials. Configure optional services in the root `.env` and restart the API after changes.

| Service | Environment variables |
| --- | --- |
| Stripe checkout and webhooks | `STRIPE_SECRET_KEY`, `STRIPE_WEBHOOK_SECRET` |
| PayPal sandbox | `PAYPAL_CLIENT_ID`, `PAYPAL_CLIENT_SECRET`, `PAYPAL_MODE=sandbox` |
| Google Maps address picker | `GOOGLE_API_KEY` |
| Cloudinary image storage | `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY`, `CLOUDINARY_API_SECRET` |
| Mailgun order emails | `MAILGUN_API_KEY`, `MAILGUN_DOMAIN`, `MAILGUN_FROM` |

## Tests

Run these commands from the repository root.

| Command | What it checks |
| --- | --- |
| `npm run lint` | ESLint checks for frontend, backend, scripts and tests |
| `npm test` | Node.js backend tests and frontend Vitest suites |
| `npm run test:integration` | API behavior against a temporary, isolated MongoDB database |
| `npm run build` | Vite build of the storefront in `frontend/build/` |

Integration tests use a local MongoDB process on port `27017` by default. Set `TEST_MONGO_PORT` to use another local port. The suite removes its temporary database after each test.

The [Store checks workflow](.github/workflows/checks.yml) runs on pushes and pull requests. It also audits runtime dependencies and builds the Docker image. It does not publish or deploy the application.

## Project structure

| Path | Responsibility |
| --- | --- |
| [`frontend/src/`](frontend/src/) | React, Redux and React Router screens, shared components, shopping tools and CSS |
| [`backend/routers/`](backend/routers/) | Express routes for users, products, lists, orders and uploads |
| [`backend/models/`](backend/models/) | Mongoose schemas for the marketplace |
| [`backend/checkout/`](backend/checkout/) | Address book, pricing, coupons and payments |
| [`backend/orders/`](backend/orders/) | Fulfillment, stock updates, refunds and notifications |
| [`backend/business/`](backend/business/) | Seller and admin tools, listing approvals and reports |
| [`backend/shopping/`](backend/shopping/) | Recommendations, product matching, scheduled sales and rewards |
| [`tests/`](tests/) | Database integration tests |

See the [frontend guide](frontend/README.md) for development commands and the [configuration guide](DEPLOYMENT.md) for more on storage, environment variables and containers.

## Credits

Maintained by [Manav Jain](https://github.com/Manav12Jain) as an educational project.