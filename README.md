# Workshop E-commerce

Monorepo React/TypeScript and Node.js/Express/TypeScript e-commerce workshop.

## Setup

```powershell
npm install
Copy-Item backend/.env.example backend/.env
Copy-Item frontend/.env.example frontend/.env
npm run dev
```

Before starting the backend, set `JWT_SECRET` in the ignored `backend/.env` to a
random value of at least 32 bytes. Generate one locally with
`node -e "console.log(require('node:crypto').randomBytes(48).toString('base64url'))"`
and do not share or commit it. The API refuses the example placeholder.

## Docker and CI

For the local Docker stack (frontend and backend connected to MongoDB Atlas),
copy the Docker environment template:

```powershell
Copy-Item .env.docker.example .env.docker
node -e "console.log(require('node:crypto').randomBytes(48).toString('base64url'))"
```

In the ignored `.env.docker`, set `JWT_SECRET` to the generated value and
`MONGODB_URI` to the Atlas URI from your local backend configuration. Do not
display or share either value. MongoDB remains external; Compose does not create
a local database. Then validate and start the stack:

```powershell
docker compose --env-file .env.docker config --quiet
docker compose --env-file .env.docker build
docker compose --env-file .env.docker up -d
docker compose --env-file .env.docker ps
```

Open the application at `http://localhost:5173`; the API health endpoint is
available at `http://localhost:5000/api/health`. Nginx serves the SPA, supports
React Router routes, and proxies browser `/api` requests to the backend
container. The frontend starts as soon as the backend container starts, so the
UI remains accessible if Atlas is unavailable; the backend health check still
requires a successful Atlas connection.
For logs and shutdown:

```powershell
docker compose --env-file .env.docker logs -f
docker compose --env-file .env.docker down
```

`down` does not remove MongoDB Atlas data. No local database volume is created.
The backend runs as a non-root user. Docker build contexts exclude local
environment files; the frontend's `VITE_STRIPE_PUBLISHABLE_KEY` is a public
key embedded into the browser bundle, never a secret key.

Stripe is optional for local startup. To enable test checkout, configure
`STRIPE_SECRET_KEY` and, for webhook verification, `STRIPE_WEBHOOK_SECRET` in
`.env.docker`. Set `VITE_STRIPE_PUBLISHABLE_KEY` to your publishable test key;
it is public and embedded into the browser bundle at build time. Rebuild the
frontend and restart the stack after changing these values. Never pass secret
values as Docker build arguments or put them in the frontend.

GitHub Actions runs lint, typecheck, tests, production builds and Conventional
Commit subject validation on pushes and pull requests targeting `main`,
`master` or `develop`. It also builds both Docker images without publishing
them. Configure GitHub branch protection to require the `quality` and `docker`
checks before merging. See the repository's **Actions** tab for results after
the workflow runs.

## Production deployment (Render + Vercel)

Deployment configuration is prepared in `render.yaml` and `vercel.json`. The
Render Blueprint uses the free web-service plan by default; free services may
sleep when idle, so choose a paid always-on plan in Render if the shop must
respond without a cold start.
The Render build installs development dependencies for TypeScript compilation,
builds the backend, then prunes development dependencies from the deployed
service.

1. In MongoDB Atlas, create or select a production database and a dedicated
   database user. Add the Render service's outbound IP ranges to the Atlas
   Network Access list; do not allow access from `0.0.0.0/0`. Keep production
   data separate from development data where possible.
2. In Render, create a Blueprint from this repository and select the `master`
   branch. Set the environment variables when prompted; keep sensitive values
   private:
   `MONGODB_URI`, `JWT_SECRET`, `FRONTEND_URL`, `STRIPE_SECRET_KEY`, and
   `STRIPE_WEBHOOK_SECRET`. Generate a unique production JWT secret locally;
   enter secrets only in Render's dashboard. Use your production Atlas URI.
3. Deploy the API. Confirm its `/api/health` endpoint returns HTTP 200 and
   `database: connected`; save the Render service URL.
4. In Vercel, import the repository with the repository root as the project
   root. `vercel.json` sets the frontend build and SPA fallback. Configure
   `VITE_API_URL` as the Render API URL ending in `/api`, and
   `VITE_STRIPE_PUBLISHABLE_KEY` with your Stripe **live-mode publishable key**.
   Redeploy after setting these build-time variables.
5. Copy the Vercel production URL (origin only, without a path) into Render's
   `FRONTEND_URL`, then redeploy the API. This exact origin is allowed by CORS.
6. For production payments, use Stripe live-mode keys. Add a webhook endpoint
   at `https://<render-service-url>/api/webhooks/stripe` for
   `payment_intent.succeeded`, `payment_intent.payment_failed`, and
   `payment_intent.canceled`. Store the generated signing secret only in
   Render's `STRIPE_WEBHOOK_SECRET`, then redeploy the API. Never put secret
   Stripe keys in Vercel or frontend variables.
7. Initialize the first production administrator against the production
   database using the documented bootstrap command and one-time environment
   variables. Keep its password in a password manager; do not expose the
   production database URI or admin credentials in logs or source control.
8. Verify the Vercel home page and `/admin/login`, the frontend API connection,
   and the Render health endpoint. Test checkout with Stripe test-mode keys
   against a staging database/environment first; only then configure live-mode
   keys for production and run a controlled live payment before opening the
   shop to customers.

The public deployment is not considered complete until both services are
deployed, Atlas is reachable from Render, CORS is verified, and the Stripe
webhook signature and payment flow have been tested. Do not copy production
secrets into this repository or send them in chat.

Local test commands:

```powershell
npm test
npm run test:coverage
npm run lint
npm run typecheck
npm run build
```

## Workspace structure

- `backend/`: Express REST API, Mongoose models and Stripe integration.
- `frontend/`: React, Vite and Stripe Elements interface.
- `docs/`: project journal, decisions and verification checklist.

## Tests and coverage

Run the complete backend and frontend test suites with `npm test`, or generate
coverage reports for both workspaces with `npm run test:coverage`. Backend tests
use Jest and Supertest; frontend tests use Vitest and React Testing Library.
Coverage output is generated locally and is excluded from Git.

## Product catalog API

- `GET /api/products`: search with `search`, filter with `category`, `minPrice` and `maxPrice`, sort with `sort`, and paginate with `page` and `limit`.
- `GET /api/products/categories`: list categories present in MongoDB.
- `GET /api/products/:id`: fetch a product detail.
- `npm run seed -w backend`: add any missing seed products without deleting existing products or changing their stock.

## Checkout and Stripe test mode

The checkout route creates a pending order and a Stripe PaymentIntent from the
current database cart. The API recalculates the total from current product
prices and stock; the browser never supplies the amount. Configure
`STRIPE_SECRET_KEY` in the ignored `backend/.env` and
`VITE_STRIPE_PUBLISHABLE_KEY` in `frontend/.env` with Stripe **test-mode**
keys from your Stripe account, then restart both workspaces. Never put real
keys in `.env.example`, source control, or logs.

Without valid Stripe keys, checkout reports that online payment is unavailable.
Payment confirmation is handled by the signed webhook; a successful browser
confirmation alone does not mark an order as paid.
Once the webhook confirms payment, the matching checkout cart is cleared. If
the customer changed the cart while payment was in progress, those newer cart
contents are preserved. The checkout page checks the server-side order status
and refreshes its cart after webhook confirmation.

For local webhook testing, start Stripe CLI forwarding in a separate terminal:

```powershell
stripe listen --forward-to http://localhost:5000/api/webhooks/stripe
```

Copy the CLI's printed signing secret into `STRIPE_WEBHOOK_SECRET` in the
ignored `backend/.env`, then restart the backend. Keep the signing secret
private and never put it in `.env.example` or source control. The webhook
endpoint verifies Stripe signatures and processes successful, failed and
canceled PaymentIntent events. A successful payment and its inventory
decrement are committed together in MongoDB; duplicate events cannot decrement
stock twice. MongoDB must support transactions (as MongoDB Atlas does).

## Customer authentication API

- `POST /api/auth/register`: create a customer account; email addresses are normalized and passwords are hashed with bcrypt.
- `POST /api/auth/login`: validate credentials and return a one-hour JWT access token.
- `GET /api/auth/me`: return the current profile; requires `Authorization: Bearer <token>`.
- `npm run db:verify-auth -w backend`: run a temporary registration/login/profile check against the configured MongoDB and remove its test account afterward.

The storefront stores the access token in browser local storage and sends it as a
Bearer token. Logging out removes the local token; access tokens expire after one
hour.

## Initial administrator bootstrap

The public registration endpoint only creates customer accounts; it rejects a
submitted `role` field. Create the first administrator explicitly:

1. In the ignored `backend/.env` file, set `ADMIN_NAME`, `ADMIN_EMAIL` and
   `ADMIN_PASSWORD`. Use a unique password of at least 12 characters (maximum
   72 UTF-8 bytes). Generate one locally, for example with
   `node -e "console.log(require('node:crypto').randomBytes(24).toString('base64url'))"`.
2. From the repository root, run `npm run create-admin -w backend`.
3. Verify with `npm run db:verify-admin -w backend`, then sign in at `/admin/login`.
   The API refuses a second bootstrap, and refuses
   to convert an existing customer with the configured email.

Keep the admin password only in the ignored local `backend/.env` or a password
manager. Never put it in this README, `.env.example`, source control, or logs.
The bootstrap command uses a short-lived database lock so concurrent invocations
cannot create multiple initial administrators.

Admin API routes are mounted under `/api/admin` and require both a valid JWT and
an administrator role loaded from MongoDB for each request. The `GET /api/admin/dashboard` endpoint reports product, customer, order, and
low-stock counts. The dashboard can create, edit and delete products; deletion
is refused when a product is referenced by an order. Administrators can update
stock, inspect orders and customers, and advance fulfillment for paid orders
from preparation to shipping to delivery. Payment status remains controlled by
the signed Stripe webhook. Customer access can be disabled or re-enabled; a
disabled customer cannot log in or use authenticated endpoints.

## Customer features

- Signed-in customers can view their order history and status at `/account/activity`.
- `/wishlist` stores products per account.
- Product reviews are public to read; only a customer with a paid order containing
  that product may submit one, and each customer may review a product once.
- Checkout can validate a coupon through the API. Coupon eligibility and discounts
  are recalculated server-side from current database prices; administrators create
  percentage or fixed-amount coupons in the dashboard.
- In-app order notifications are private to the owning account and can be marked
  as read.

These features are backed by authenticated routes under `/api/orders/mine`,
`/api/wishlist`, and `/api/notifications`, product review routes under
`/api/products/:productId/reviews`, and administrator-only coupon routes under
`/api/admin/coupons`.
