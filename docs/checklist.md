# Project checklist

## Phase 0 - Environment audit

- [x] Workspace inspected
- [x] Node.js and npm detected
- [x] Git detected
- [x] Docker detected
- [x] Docker Compose detected
- [x] Stripe CLI detected
- [x] Production build verified
- [x] Secrets are not tracked
- [x] MongoDB Atlas credentials configured locally (ignored by Git)
- [ ] Stripe credentials configured

## Phase 1 - Architecture

- [x] Root npm monorepo initialized
- [x] Backend and frontend workspaces configured
- [x] Shared root development scripts configured
- [x] Backend and frontend TypeScript configured
- [x] Environment templates present
- [x] Node and npm lockfile generated
- [x] Phase 1 lint scripts finalized
- [x] Frontend HTTP smoke check verified
- [x] Backend health HTTP smoke check verified

## Phase 2 - Backend data

- [x] Product Mongoose model
- [x] Cart Mongoose model with TTL
- [x] Order Mongoose model and payment intent unique index
- [x] User Mongoose model
- [x] MongoDB connection helper
- [x] Seed script with 18 products across 8 categories
- [x] Mongoose model tests in MongoDB Memory Server
- [x] Backend build, lint and typecheck
- [x] MongoDB Atlas connection and ping verified
- [x] Real MongoDB Atlas CRUD verification (temporary product removed)
- [x] `backend/.env` confirmed ignored by Git
- [x] Seed made non-destructive; not run against Atlas to preserve existing data

## Phase 3 - Frontend foundation

- [x] React Router and application layout
- [x] Responsive design system
- [x] Route rendering tests
- [x] Frontend lint, typecheck and production build
- [x] Browser smoke test at desktop and mobile widths

## Phase 4 - Product catalog

- [x] Product list API with search, category, price range, sorting and pagination
- [x] Product categories API from MongoDB data
- [x] Product detail API with invalid/missing ID handling
- [x] Frontend API client connected to backend
- [x] Catalog search, category and price filters, sorting and pagination
- [x] Product detail page, stock information and product images
- [x] Empty, loading and error states
- [x] Atlas seeded with 18 products across 8 categories
- [x] Confirmed Atlas-backed API filters and browser search flow
- [x] Backend and frontend tests, lint, typecheck and production build

## Phase 5 - Shopping cart

- [x] Guest cart API with read, add, update, remove and clear operations
- [x] Server-side totals and stock validation
- [x] Persistent guest cart ID in the frontend and shared cart state
- [x] Product-page add-to-cart controls, cart count and cart management view
- [x] Empty, loading, stock-conflict and API-error states
- [x] Backend and frontend cart tests
- [x] Real MongoDB Atlas cart CRUD verification with temporary cart cleanup
- [x] Backend and frontend lint, typecheck and production build
- [x] `backend/.env` confirmed ignored by Git

## Phase 6 - Authentication

- [x] Registration with normalized email and validated customer details
- [x] Password hashing with bcrypt and duplicate-email protection
- [x] JWT login with one-hour signed access tokens
- [x] Protected current-user profile endpoint and role returned from the database
- [x] Frontend login, registration, account page and logout
- [x] Token attached to API requests and expired sessions cleared
- [x] Backend API and frontend authentication tests
- [x] Real Atlas-backed registration/login/profile smoke test and cleanup
- [x] Browser registration, profile, logout and login flow against the live API
- [x] Mobile registration form verified with no horizontal overflow
- [x] Backend and frontend lint, typecheck and production build
- [x] `backend/.env` confirmed ignored by Git

## Phase 6 - Administrator bootstrap and access control

- [x] Explicit initial-admin script reads `ADMIN_NAME`, `ADMIN_EMAIL`, `ADMIN_PASSWORD`
- [x] Admin password validation and bcrypt hashing
- [x] Existing-admin and existing-customer safeguards
- [x] Concurrent bootstrap protection with a database lock
- [x] Public registration rejects role selection
- [x] Admin API requires JWT and current database role
- [x] Admin login route and protected dashboard summary
- [x] Tests cover bootstrap safety and customer/admin route access
- [x] Atlas-backed customer token denied from admin dashboard; temporary user cleaned up
- [x] Product creation and stock update APIs/UI
- [x] Admin-only order and customer listings, without sensitive payment/password fields
- [x] First administrator created in Atlas with a strong locally stored password
- [x] Admin login and protected dashboard verified against Atlas
- [x] Paid-order fulfillment controls, customer access toggles, and product editing/deletion (Phase 12)

## Phase 7 - Orders and Stripe checkout

- [x] Server creates a pending order from the current cart and database prices
- [x] Server validates stock and Stripe's minimum payment amount
- [x] PaymentIntent uses a stable idempotency key and stores no card details
- [x] Checkout page integrates Stripe Payment Element when test keys are configured
- [x] Missing Stripe credentials produce an explicit unavailable response
- [x] Backend order-service and checkout API tests pass
- [x] Frontend checkout navigation/fallback, lint, typecheck, tests and production build pass
- [x] Backend lint, typecheck, tests and production build pass
- [x] Stripe test keys configured locally; checkout Payment Element initialized in browser
- [ ] Stripe test-mode payment verified with configured test keys
- [x] Payment webhook and stock decrement (Phase 8)

## Phase 8 - Stripe webhooks and inventory

- [x] Stripe webhook endpoint reads raw JSON and verifies the signature
- [x] Successful PaymentIntent validates amount/currency before confirming an order
- [x] Payment failure and cancellation update eligible pending/failed orders
- [x] Successful order status and inventory decrement run in one MongoDB transaction
- [x] Persistent Stripe event IDs and order inventory marker prevent duplicate deductions
- [x] Tests cover signatures, missing configuration, success, retries, duplicates, failures, cancellations, mismatch and insufficient stock
- [x] Stripe CLI signing secret configured in ignored local `backend/.env`
- [x] Backend reloaded and rejects an invalid signature (HTTP 400)
- [x] Stripe CLI test event forwarded to the local webhook and received HTTP 200
- [ ] Keep Stripe CLI forwarding active and verify an actual Stripe test payment

## Phase 9 - Customer features

- [x] Authenticated order history and status tracking
- [x] Per-account wishlist API and storefront page
- [x] Public product reviews with paid-order eligibility and one-review-per-customer enforcement
- [x] Server-validated fixed and percentage coupons, with admin-only coupon management
- [x] Private in-app order notifications and read acknowledgement
- [x] Backend API tests cover order history, reviews, wishlist, coupons and notifications
- [x] Frontend tests, lint, typecheck, and production build
- [x] Backend tests, lint, typecheck, and production build
- [ ] Full payment/customer lifecycle verified in Stripe test mode with a real test transaction

## Phase 10 - Tests and corrections

- [x] Backend unit and API suites run with Jest, MongoDB Memory Server and Supertest
- [x] Frontend pages and forms tested with Vitest and React Testing Library
- [x] Authentication, cart, checkout/payment, coupon, wishlist and order flows covered
- [x] Stripe webhook signature, retry, duplicate, success/failure and stock cases covered
- [x] Dedicated checkout tests cover quote, coupon errors, PaymentIntent initialization and confirmation UI
- [x] Paid webhook clears an unchanged checkout cart; cart edits made during payment are preserved
- [x] Checkout polls an order status scoped to its cart/idempotency identity and refreshes the UI after webhook confirmation
- [x] Dedicated wishlist tests cover loading, removal success and failure
- [x] Disabled customer is denied login, protected APIs and optional-auth checkout
- [x] Root `npm run test:coverage` generates backend and frontend reports
- [x] Coverage: backend statements 78.32%, branches 70.85%, functions 95.00%, lines 78.77%
- [x] Coverage: frontend statements 70.83%, branches 63.06%, functions 69.36%, lines 73.20%
- [x] Full suites pass: 61 backend tests and 28 frontend tests
- [x] Lint, typecheck, production build and `git diff --check` pass
- [ ] Full Stripe test payment tied to a real Nexora order and resulting stock update verified

## Phase 11 - Docker and CI/CD

- [x] Multi-stage Dockerfile for the Node.js backend
- [x] Multi-stage frontend Dockerfile and Nginx SPA/API proxy configuration
- [x] Docker Compose is configured to connect frontend and backend to external MongoDB Atlas (no local database service)
- [x] Required JWT secret is configured through an ignored local environment file; Stripe settings are optional
- [x] Health checks and service startup dependencies configured
- [x] GitHub Actions workflow configured for commit checks, lint, typecheck, tests, builds, and both Docker images
- [ ] GitHub-hosted CI run verified (requires push; no push was made)
- [x] No secrets are copied into Docker images or committed
- [x] Backend and frontend production images build locally
- [x] Docker Compose creates both services; frontend health check passes
- [x] Backend and proxied Atlas health checks return HTTP 200 with `database: connected`
- [x] Read-only product catalog API smoke test returns HTTP 200 from Atlas
- [ ] First GitHub Actions run on the target repository and required branch-protection checks enabled

## Phase 13 - Production deployment

- [x] Render Blueprint prepared for the backend and required secret environment variables
- [x] Vercel configuration prepared for the frontend build and SPA routes
- [x] Production deployment steps documented without storing credentials
- [ ] Production MongoDB Atlas database/user and restricted network access configured
- [ ] Backend deployed on Render; health endpoint returns HTTP 200 with database connected
- [ ] Frontend deployed on Vercel with production API URL and Stripe publishable key
- [ ] CORS configured for the exact Vercel production origin
- [ ] Stripe live-mode webhook configured and signature verified
- [ ] Production administrator initialized securely
- [ ] Public storefront and end-to-end payment flow verified
- [ ] Custom domain connected (optional; none selected yet)

## Phase 12 - Admin management

- [x] Administrators can edit product catalog details with strict server-side validation
- [x] Product deletion is denied when order history references that product
- [x] Administrators can progress paid-order fulfillment one step at a time
- [x] Payment state remains webhook-controlled; unpaid orders cannot be fulfilled
- [x] Administrators can disable/reactivate customer accounts, without changing admin accounts
- [x] Disabled customers are denied login and protected API access
- [x] Customer order tracking displays fulfillment progress, including legacy orders
- [x] API and dashboard tests cover these management and access-control rules
- [ ] Full Stripe test payment and resulting shipment lifecycle verified end-to-end
