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
