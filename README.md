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
