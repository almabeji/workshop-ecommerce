# Workshop E-commerce

Monorepo React/TypeScript and Node.js/Express/TypeScript e-commerce workshop.

## Setup

```powershell
npm install
Copy-Item backend/.env.example backend/.env
Copy-Item frontend/.env.example frontend/.env
npm run dev
```

## Workspace structure

- `backend/`: Express REST API, Mongoose models and Stripe integration.
- `frontend/`: React, Vite and Stripe Elements interface.
- `docs/`: project journal, decisions and verification checklist.

## Product catalog API

- `GET /api/products`: search with `search`, filter with `category`, `minPrice` and `maxPrice`, sort with `sort`, and paginate with `page` and `limit`.
- `GET /api/products/categories`: list categories present in MongoDB.
- `GET /api/products/:id`: fetch a product detail.
- `npm run seed -w backend`: add any missing seed products without deleting existing products or changing their stock.
