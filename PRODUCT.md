# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Stack

delegated-with-user-constraints: Node.js + Express + MySQL (backend API with JWT & bcrypt), React + Vite (separate customer storefront and admin dashboard applications), Cash on Delivery + Razorpay-ready payments, Git repository structured for Vercel (frontends), Render (backend), and Cloud MySQL deployment.

## Users

- **Customer (Primary):** Sweet and snack buyers looking to browse authentic Indian festive sweets and snacks (Modak, Puran Poli, Chakli, Chivda, Ladoo, Namkeen), inspect weights and prices, manage their cart and delivery addresses, place orders via Cash on Delivery or online payment, and track live preparation and delivery status.
- **Shop Admin / Kitchen Manager:** Store owner or operator signing into a separate admin application to add or edit products and pricing, manage categories and stock, and monitor and advance customer order statuses from Placed through Delivered.

## Product Purpose

Maati Ka Sweet and Snacks ("MAATI KA SWEET AND SNAKS") is a full-stack e-commerce storefront and kitchen-to-door order management platform for traditional, handcrafted Indian mithai and namkeen. Success means a customer can discover items effortlessly, check weight/ingredients/shelf-life, place an order in seconds, and track it accurately, while the store team controls inventory and fulfillment from a dedicated admin workspace.

## Positioning

Rooted in "Maati" — earthen, homestyle, small-batch Maharashtrian and Indian sweets and crunchy snacks crafted without shortcuts, giving each traditional item transparent weight, shelf-life, ingredient honesty, and live kitchen-to-doorstep status tracking.

## Operating Context

- Customer flow: Browse Home / Menu -> Inspect Product Detail (weight, price, shelf life, ingredients) -> Add to Cart -> Sign Up / Login (JWT) -> Select/Add Address & Choose COD or Razorpay -> Place Order -> Track Order Status (`PLACED` -> `CONFIRMED` -> `PREPARING` -> `OUT_FOR_DELIVERY` -> `DELIVERED`).
- Admin flow: Sign in on dedicated Admin app -> View summary stats & incoming orders -> Add/Update/Toggle menu items & categories -> Update order statuses in real time so customer tracking updates immediately.
- Portfolio / placement readiness: Clean modular repo (`backend/`, `frontend/`, `admin/`, `database/`, `docs/`), reproducible SQL schema/seed, automated backend tests, and deployable configs for Vercel, Render, and Cloud MySQL.

## Capabilities and Constraints

- Confirmed items required in catalog: Modak, Puran Poli, Chakli, Chivda (expanded `[inferred]` with complementary traditional sweets and snacks so every category feels complete).
- Database must run on MySQL with 7 core tables: `users`, `products`, `categories`, `cart`, `orders` (with `status` column for tracking), `order_items`, and `addresses`.
- Security: Passwords must be hashed (`bcryptjs`), authentication via JWT, role-protected admin endpoints, parameterized SQL queries.
- Payments: Cash on Delivery active immediately; Razorpay integration structured for test/live keys (`[inferred]` includes a safe local Razorpay sandbox simulation when live keys are omitted).
- Aesthetic commitment: Highly interactive, modern, refined storefront and crisp operational admin UI (`[inferred]` user requested modern, interactive visual craft without specifying a fixed color hex or font family).

## Brand Commitments

- Brand Name: **Maati Ka** (Maati Ka Sweets & Snacks)
- Signature specialties featured prominently: Ukadiche Modak, Puran Poli, Bhajani Chakli, Poha Chivda.
- Language & tone: Clear, warm English product UI with authentic Indian culinary names (`[inferred]`).

## Evidence on Hand

- Local environment verified: Node.js v20.18.0, npm 10.8.2, Git 2.56.0, local MariaDB/MySQL 10.4.32 running on `127.0.0.1:3306`.
- Product photography will be freshly generated as studio assets under `backend/public/images/` for each catalog item and hero vignette (`[inferred]` synthetic showcase brand assets; replace with actual kitchen photography before live store launch).

## Product Principles

1. **Craft meets clarity:** Traditional Indian sweets deserve clean modern merchandising—weight, freshness, price, and dietary cues visible without visual clutter.
2. **Zero-friction ordering:** Adding to cart, signing in, choosing a saved address, and checking out with COD or Razorpay must feel crisp and responsive across mobile and desktop.
3. **Truthful state everywhere:** Cart counts, stock availability, and order tracking stages always reflect live MySQL state—never stale client-only mocks.
4. **Placement-grade engineering:** Clean separation of concerns across `database/`, `backend/`, `frontend/`, and `admin/`, with runnable tests and deployment guides.

## Accessibility & Inclusion

- Semantic HTML landmarks, keyboard-accessible controls, visible focus states, WCAG AA contrast across light/dark surfaces, and screen-reader status labels for live cart/order tracking updates (`[inferred]`).
