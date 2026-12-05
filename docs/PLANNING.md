# Maati Ka Sweets & Snacks — Step 1: Planning & Architecture

## 1. Product Catalog Plan (12 Signature Items)

| # | Name | Category | Price (INR) | Weight | Badge | Shelf Life | Image |
|---|------|----------|-------------|--------|-------|------------|-------|
| 1 | Ukadiche Modak | Festive Sweets | ₹280 | 250g (6 pcs) | Bestseller | 3 days | `/images/modak.png` |
| 2 | Shahi Puran Poli | Festive Sweets | ₹240 | 320g (4 pcs) | Fresh Today | 5 days | `/images/puran-poli.png` |
| 3 | Karwar Coconut Karanji | Festive Sweets | ₹260 | 250g | Festive Pick | 15 days | `/images/karanji.png` |
| 4 | Dink Besan Ladoo | Ghee Mithai | ₹320 | 250g | Pure Ghee | 30 days | `/images/besan-ladoo.png` |
| 5 | Goa Kaju Katli | Ghee Mithai | ₹490 | 250g | Gift Favorite | 25 days | `/images/kaju-katli.png` |
| 6 | Kashmiri Kesar Peda | Ghee Mithai | ₹290 | 250g | Farm Khoya | 10 days | `/images/kesar-peda.png` |
| 7 | Bhajani Masala Chakli | Crunchy Namkeen | ₹180 | 250g | Crispy Batch | 45 days | `/images/chakli.png` |
| 8 | Nashik Poha Chivda | Crunchy Namkeen | ₹160 | 250g | Light Roast | 45 days | `/images/chivda.png` |
| 9 | Pune Crispy Bhakarwadi | Crunchy Namkeen | ₹195 | 250g | Tea-Time Hit | 30 days | `/images/bhakarwadi.png` |
| 10 | Makhana Dryfruit Chivda | Dryfruit & Fasting | ₹310 | 200g | Upvas Special | 40 days | `/images/makhana-chivda.png` |
| 11 | Ratnagiri Amba Barfi | Dryfruit & Fasting | ₹340 | 250g | Seasonal | 14 days | `/images/amba-barfi.png` |
| 12 | Kolhapur Tilgul Ladoo | Dryfruit & Fasting | ₹210 | 250g | Organic Jaggery | 60 days | `/images/tilgul-ladoo.png` |

---

## 2. Page Wireframes & User Journeys

### Customer Storefront (`frontend/` — Port 5173)
1. **Home (`/`)**:
   - Sticky Navigation: Brand wordmark (`Maati Ka`), Menu, Track Order, My Orders, Cart Drawer/Count badge, Login / Account pill.
   - Editorial Hero: Signature mithai showcase with direct **Explore Menu** & **Quick Add** actions + live kitchen batch badge.
   - Category Strip: Filter pills jumping straight into `Festive Sweets`, `Ghee Mithai`, `Crunchy Namkeen`, `Dryfruit & Fasting`.
   - Featured Bestsellers Grid: Interactive cards with Weight badge, Price, Quick Add to Cart with instant quantity stepper.
   - Brand Story ("Why Maati Ka"): Small-batch A2 cow ghee, stone-ground flours, transparent shelf life, zero preservatives.
   - Order Tracking Spotlight: Instant order number lookup bar right on the landing page.
2. **Menu (`/menu`)**:
   - Real-time search input, category tabs, dietary/badge filters, price sorting (Popular, Price Low->High, High->Low).
   - Responsive product grid with live stock indicators and one-click Add to Cart / Quantity controls.
3. **Product Detail (`/product/:slug`)**:
   - High-resolution product photography, weight, shelf life, key ingredients list, freshness guarantee, quantity selector, Add to Cart + Buy Now, and related items from the same category.
4. **Cart (`/cart`)**:
   - Persistent DB-synced cart (with seamless local guest preview & post-login merge), quantity +/- buttons, remove item, order summary (Subtotal, Free Delivery threshold ₹499 else ₹40, Total), and Checkout CTA.
5. **Checkout (`/checkout`)**:
   - Protected route (prompts Login/Signup if unauthenticated, preserves redirect back to `/checkout`).
   - Saved Addresses selector + inline "Add New Delivery Address" form (Full Name, Phone, Street, Landmark, City, State, Pincode).
   - Payment Method selector: **Cash on Delivery (COD)** & **Razorpay Online (UPI / Cards / Netbanking)** with real Razorpay checkout + test-mode interactive verification modal when keys are in sandbox mode.
6. **Login (`/login`) & Sign Up (`/signup`)**:
   - Clean split authentication experience with client validation, inline error states, and JWT persistence.
7. **My Orders (`/orders`)**:
   - Order history list showing Order Number (`MK-...`), date, items thumbnail strip, total paid, payment method/status, current status badge, and "Track Live" link.
8. **Order Tracking (`/track` & `/track/:orderNumber`)**:
   - Search by Order Number (`MK-...`) + interactive 5-step visual progress tracker driven directly by `orders.status` (`PLACED` -> `CONFIRMED` -> `PREPARING` -> `OUT_FOR_DELIVERY` -> `DELIVERED`, plus `CANCELLED` handling), itemized receipt, and delivery address snapshot.

### Dedicated Admin Portal (`admin/` — Port 5174)
1. **Admin Login (`/login`)**:
   - Dedicated dark-slate/terracotta operator sign-in verifying `role === 'admin'` via JWT.
2. **Operations Overview (`/`)**:
   - Live KPIs (Total Revenue, Active Orders, Pending Preparation, Catalog Items), Recent Orders quick-status actions.
3. **Catalog & Menu Manager (`/products`)**:
   - Searchable product table, Add New Sweet/Snack modal/form, Edit Price/Weight/Stock/Description/Availability/Image, Delete item, and Category management (`/categories`).
4. **Orders & Fulfillment (`/orders`)**:
   - Filter orders by status (`ALL`, `PLACED`, `CONFIRMED`, `PREPARING`, `OUT_FOR_DELIVERY`, `DELIVERED`, `CANCELLED`), inspect customer address & line items, and advance order status with one click (updating MySQL `orders.status` in real time for Customer Tracking).

---

## 3. Database Schema (7 MySQL Tables)

```mermaid
erDiagram
    users ||--o{ addresses : has
    users ||--o{ cart : owns
    users ||--o{ orders : places
    categories ||--o{ products : contains
    products ||--o{ cart : in
    products ||--o{ order_items : ordered_as
    orders ||--|{ order_items : includes
    addresses ||--o{ orders : ships_to
```

- `users`: `id`, `name`, `email`, `phone`, `password_hash`, `role`
- `categories`: `id`, `name`, `slug`, `description`, `image_url`, `display_order`
- `products`: `id`, `category_id`, `name`, `slug`, `description`, `price`, `compare_at_price`, `weight`, `stock`, `image_url`, `badge`, `shelf_life`, `ingredients`, `is_featured`, `is_available`
- `addresses`: `id`, `user_id`, `label`, `full_name`, `phone`, `street`, `landmark`, `city`, `state`, `pincode`, `is_default`
- `cart`: `id`, `user_id`, `product_id`, `quantity`
- `orders`: `id`, `order_number`, `user_id`, `address_id`, `shipping_name`, `shipping_phone`, `shipping_address`, `subtotal`, `delivery_fee`, `total_amount`, `payment_method`, `payment_status`, `razorpay_order_id`, `razorpay_payment_id`, `status`, `notes`
- `order_items`: `id`, `order_id`, `product_id`, `product_name`, `product_image`, `weight`, `quantity`, `unit_price`, `total_price`
