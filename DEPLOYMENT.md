# Amazona deployment and checks

## Running the project

Use Node.js 24, npm and MongoDB 8. From the repository root, install the locked dependencies once with `npm ci` and `npm --prefix frontend ci`. The project uses npm lockfiles for both packages.

- For development, start the API with `npm start`. In a second terminal run `npm --prefix frontend start`. Vite serves the existing interface on port 3000 and proxies API, upload and support chat traffic to port 5000. Stop an older React Scripts process before starting Vite.
- For a local production build, use `npm run build` and `npm run serve`. Open http://localhost:5000. The Express server also serves the mobile interface. For phone testing use the computer's LAN address on a trusted network.
- For a production host, set the environment variables below in the hosting service. Run `npm ci`, `npm --prefix frontend ci` and `npm run build` during the build stage. Run `npm run start:production` from the repository root. Set the readiness path to `/healthz`. The endpoint returns 200 when connected to MongoDB and 503 otherwise.

## Configuration

Keep secrets in the hosting service or a local ignored environment file. The root `.env.example` lists the variable names. Existing local `.env` files can stay in place. No credentials belong in frontend files.

| Variable | Purpose |
| --- | --- |
| MONGODB_URL | Production connection string. Use a separate database for staging and an account limited to the store database. |
| JWT_SECRET | Use an independent random value per environment. Production requires 32 or more characters. Generate a value with `node -e "console.log(require('node:crypto').randomBytes(48).toString('base64url'))"`. Without this variable, development creates an ignored signing key in `.local`. Rotating the signing key invalidates previous sessions. |
| STOREFRONT_URL | Exact external origin, including HTTPS in production. Used by support chat, payment redirects and order email links. |
| PORT | HTTP port, default 5000. Place the service behind an HTTPS reverse proxy with WebSocket forwarding. |
| TRUST_PROXY_HOPS | Defaults to 0. Configure only for a known number of trusted proxy hops with direct access to the application port blocked. |
| CLOUDINARY_CLOUD_NAME, CLOUDINARY_API_KEY, CLOUDINARY_API_SECRET | Set all three to upload new images to Cloudinary. Leave all three blank to store files in `uploads/`. Maintain persistent storage for any existing local files. |
| STRIPE_SECRET_KEY, STRIPE_WEBHOOK_SECRET | Set together for Stripe and register the signed webhook at `/api/orders/stripe/webhook` for checkout.session.completed. |
| PAYPAL_CLIENT_ID, PAYPAL_CLIENT_SECRET, PAYPAL_MODE | Use sandbox during verification. Set mode to live only for a production account. |
| MAILGUN_DOMAIN, MAILGUN_API_KEY, MAILGUN_FROM | Configure order email delivery with the existing US Mailgun API. |
| GOOGLE_API_KEY | Browser key for Maps. Restrict by API and storefront origin. |

The demo seed endpoints are disabled by default. They require `ALLOW_DEMO_SEED=true` in development and are disabled in production. Keep demo users out of live databases. For a fresh production database, register the intended owner, verify their identity and grant the administrator role using authorized database administration access.

## Containers

1. Create the ignored root file `.env.production` using the example variable names. Use a database address reachable from the container, the public storefront origin, a generated secret, and port 5000.
2. Run `docker compose up --build -d`. Compose binds the service to the host's loopback address on port 5000 and mounts a persistent uploads volume. Import any existing local uploads into that volume before switching traffic.
3. Check `docker compose ps` and `http://localhost:5000/healthz`. Verify account access, storefront images, the seller dashboard and a sandbox order before routing public traffic.
4. Use `docker compose down` to stop the service while preserving the volume. Back up the database and uploaded files before switching versions. Retain the previous image for rollback.

Start with a single application instance. Request limits and chat presence use process memory. For horizontal scaling, add a shared rate-limit store, shared chat state and a compatible Socket.IO adapter. Use shared image storage. A replica set enables checkout transactions. Standalone MongoDB keeps the existing stock rollback logic.

## Operational changes

- API responses include request IDs. The server writes JSON failure records to standard error. Configure the hosting service to collect these logs and alert on repeated errors or failed health checks.
- Limits per IP are 600 API calls per minute, 15 unsuccessful sign-ins per 15 minutes, 12 registration attempts per 15 minutes, 30 uploads per minute and 20 payment-session requests per minute. The API returns 429 with retry information when a limit is reached.
- Sellers and administrators can upload one image per request, up to 8 MB and 32 megapixels. New uploads are decoded, resized to fit 2400 × 2400 without enlargement and stored as WebP. Existing images and product URLs are left intact.
- New and changed passwords require at least eight characters and at most 72 UTF-8 bytes. Existing passwords continue to work. Changing a password invalidates prior sessions.
- The application initializes additional indexes without dropping existing indexes. Allow time for initial index creation on a large database.

## Verification

Run `npm run lint` and `npm test`. Run `npm run test:integration` with a local MongoDB process on port 27017 or set `TEST_MONGO_PORT` to its loopback port. The integration suite creates and removes its own randomly named test database. It ignores the configured storefront database.

The GitHub Actions workflow installs locked dependencies, checks code, runs unit and MongoDB tests, audits runtime packages and builds the Docker image. It does not publish an image or release a public site.
