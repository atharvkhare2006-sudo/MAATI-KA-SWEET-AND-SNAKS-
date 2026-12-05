# Maati Ka Sweets & Snacks — Full-Stack E-Commerce Platform

A complete full-stack e-commerce storefront, kitchen admin workspace, and MySQL order-tracking platform for **Maati Ka Sweets & Snacks** (handcrafted Ukadiche Modak, Shahi Puran Poli, Bhajani Chakli, Nashik Poha Chivda, and traditional mithai).

## Architecture Overview

| Folder | Purpose | Tech Stack |
|---|---|---|
| [`database/`](database/) | Relational MySQL schema & seed scripts | MySQL 8 / MariaDB (`7` normalized tables) |
| [`backend/`](backend/) | REST API, JWT auth, transactions, Razorpay/COD | Node.js, Express, `mysql2/promise`, `bcryptjs`, `jsonwebtoken`, `razorpay` |
| [`frontend/`](frontend/) | Customer storefront (9 pages + slide-over bag) | React 18, React Router, Vite, Lucide Icons |
| [`admin/`](admin/) | Dedicated kitchen operator & label studio portal | React 18, React Router, Vite |
| [`docs/`](docs/) | Step 1 wireframes & Step 8 deployment guide | Markdown + Mermaid |

## Database Tables (`database/schema.sql`)

1. `users` — Customers and admins with `bcryptjs` password hashes (`role`: `customer` | `admin`)
2. `categories` — Product collections (`Festive Sweets`, `Ghee Mithai`, `Crunchy Namkeen`, `Dryfruit & Fasting`)
3. `products` — Item catalog with weights, pricing, stock, shelf life, ingredients, and studio photography
4. `addresses` — Customer saved shipping addresses
5. `cart` — Persistent shopping bag synced per authenticated user
6. `orders` — Checkout records with `status` column (`PLACED`, `CONFIRMED`, `PREPARING`, `OUT_FOR_DELIVERY`, `DELIVERED`, `CANCELLED`) powering live tracking
7. `order_items` — Line-item price & weight snapshots per order

## Local Setup & Run Instructions

### 1. Start MySQL & Initialize Database
Ensure local MySQL is running on `127.0.0.1:3306` (configured in `backend/.env`), then run:
```bash
cd backend
npm install
npm run db:init -- --reset
```

### 2. Run Backend API (`http://localhost:5000`)
```bash
cd backend
npm run dev
```

### 3. Run Customer Storefront (`http://localhost:5173`)
```bash
cd frontend
npm install
npm run dev
```

### 4. Run Admin Portal (`http://localhost:5174`)
```bash
cd admin
npm install
npm run dev
```

## Demo Credentials
- **Customer:** `aarav@maatika.in` / `Sweet@123` (Sample Order: `MK-261205-1001`)
- **Admin:** `admin@maatika.in` / `Admin@123`

## Automated Backend Verification
```bash
cd backend
npm test
```

## Deployment
See [docs/DEPLOYMENT.md](docs/DEPLOYMENT.md) for step-by-step instructions to deploy to **Cloud MySQL**, **Render** (Backend), and **Vercel** (Customer Frontend & Admin Portal).
