import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import bcrypt from 'bcryptjs';
import mysql from 'mysql2/promise';
import { env } from '../config/env.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const TABLES_DDL = `
CREATE TABLE IF NOT EXISTS users (
  id INT UNSIGNED NOT NULL AUTO_INCREMENT,
  name VARCHAR(120) NOT NULL,
  email VARCHAR(160) NOT NULL,
  phone VARCHAR(20) NOT NULL,
  password_hash VARCHAR(255) NOT NULL,
  role ENUM('customer', 'admin') NOT NULL DEFAULT 'customer',
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  UNIQUE KEY uq_users_email (email)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS categories (
  id INT UNSIGNED NOT NULL AUTO_INCREMENT,
  name VARCHAR(100) NOT NULL,
  slug VARCHAR(120) NOT NULL,
  description VARCHAR(300) DEFAULT NULL,
  image_url VARCHAR(500) DEFAULT NULL,
  display_order INT NOT NULL DEFAULT 0,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  UNIQUE KEY uq_categories_slug (slug)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS products (
  id INT UNSIGNED NOT NULL AUTO_INCREMENT,
  category_id INT UNSIGNED NOT NULL,
  name VARCHAR(160) NOT NULL,
  slug VARCHAR(180) NOT NULL,
  description TEXT NOT NULL,
  price DECIMAL(10, 2) NOT NULL,
  compare_at_price DECIMAL(10, 2) DEFAULT NULL,
  weight VARCHAR(60) NOT NULL,
  stock INT NOT NULL DEFAULT 50,
  image_url VARCHAR(500) NOT NULL,
  badge VARCHAR(60) DEFAULT NULL,
  shelf_life VARCHAR(80) DEFAULT NULL,
  ingredients VARCHAR(400) DEFAULT NULL,
  is_featured TINYINT(1) NOT NULL DEFAULT 0,
  is_available TINYINT(1) NOT NULL DEFAULT 1,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  UNIQUE KEY uq_products_slug (slug),
  KEY idx_products_category (category_id),
  KEY idx_products_featured (is_featured, is_available),
  CONSTRAINT fk_products_category
    FOREIGN KEY (category_id) REFERENCES categories(id)
    ON UPDATE CASCADE
    ON DELETE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS addresses (
  id INT UNSIGNED NOT NULL AUTO_INCREMENT,
  user_id INT UNSIGNED NOT NULL,
  label VARCHAR(40) NOT NULL DEFAULT 'Home',
  full_name VARCHAR(120) NOT NULL,
  phone VARCHAR(20) NOT NULL,
  street VARCHAR(255) NOT NULL,
  landmark VARCHAR(160) DEFAULT NULL,
  city VARCHAR(100) NOT NULL,
  state VARCHAR(100) NOT NULL,
  pincode VARCHAR(12) NOT NULL,
  is_default TINYINT(1) NOT NULL DEFAULT 0,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  KEY idx_addresses_user (user_id),
  CONSTRAINT fk_addresses_user
    FOREIGN KEY (user_id) REFERENCES users(id)
    ON UPDATE CASCADE
    ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS cart (
  id INT UNSIGNED NOT NULL AUTO_INCREMENT,
  user_id INT UNSIGNED NOT NULL,
  product_id INT UNSIGNED NOT NULL,
  quantity INT UNSIGNED NOT NULL DEFAULT 1,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  UNIQUE KEY uq_cart_user_product (user_id, product_id),
  KEY idx_cart_product (product_id),
  CONSTRAINT fk_cart_user
    FOREIGN KEY (user_id) REFERENCES users(id)
    ON UPDATE CASCADE
    ON DELETE CASCADE,
  CONSTRAINT fk_cart_product
    FOREIGN KEY (product_id) REFERENCES products(id)
    ON UPDATE CASCADE
    ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS orders (
  id INT UNSIGNED NOT NULL AUTO_INCREMENT,
  order_number VARCHAR(32) NOT NULL,
  invoice_number VARCHAR(36) DEFAULT NULL,
  user_id INT UNSIGNED NOT NULL,
  address_id INT UNSIGNED DEFAULT NULL,
  shipping_name VARCHAR(120) NOT NULL,
  shipping_phone VARCHAR(20) NOT NULL,
  shipping_address VARCHAR(500) NOT NULL,
  subtotal DECIMAL(10, 2) NOT NULL,
  taxable_amount DECIMAL(10, 2) NOT NULL DEFAULT 0.00,
  cgst_amount DECIMAL(10, 2) NOT NULL DEFAULT 0.00,
  sgst_amount DECIMAL(10, 2) NOT NULL DEFAULT 0.00,
  gst_rate DECIMAL(5, 2) NOT NULL DEFAULT 5.00,
  delivery_fee DECIMAL(10, 2) NOT NULL DEFAULT 0.00,
  total_amount DECIMAL(10, 2) NOT NULL,
  payment_method ENUM('COD', 'UPI_QR', 'RAZORPAY') NOT NULL DEFAULT 'COD',
  payment_status ENUM('PENDING', 'PAID', 'FAILED') NOT NULL DEFAULT 'PENDING',
  razorpay_order_id VARCHAR(120) DEFAULT NULL,
  razorpay_payment_id VARCHAR(120) DEFAULT NULL,
  status ENUM('PLACED', 'CONFIRMED', 'PREPARING', 'OUT_FOR_DELIVERY', 'DELIVERED', 'CANCELLED') NOT NULL DEFAULT 'PLACED',
  estimated_minutes INT NOT NULL DEFAULT 35,
  estimated_delivery_text VARCHAR(100) DEFAULT NULL,
  notes VARCHAR(300) DEFAULT NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  UNIQUE KEY uq_orders_number (order_number),
  KEY idx_orders_user (user_id),
  KEY idx_orders_status (status),
  CONSTRAINT fk_orders_user
    FOREIGN KEY (user_id) REFERENCES users(id)
    ON UPDATE CASCADE
    ON DELETE RESTRICT,
  CONSTRAINT fk_orders_address
    FOREIGN KEY (address_id) REFERENCES addresses(id)
    ON UPDATE CASCADE
    ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS order_items (
  id INT UNSIGNED NOT NULL AUTO_INCREMENT,
  order_id INT UNSIGNED NOT NULL,
  product_id INT UNSIGNED DEFAULT NULL,
  product_name VARCHAR(160) NOT NULL,
  product_image VARCHAR(500) NOT NULL,
  weight VARCHAR(60) NOT NULL,
  quantity INT UNSIGNED NOT NULL,
  unit_price DECIMAL(10, 2) NOT NULL,
  total_price DECIMAL(10, 2) NOT NULL,
  PRIMARY KEY (id),
  KEY idx_order_items_order (order_id),
  KEY idx_order_items_product (product_id),
  CONSTRAINT fk_order_items_order
    FOREIGN KEY (order_id) REFERENCES orders(id)
    ON UPDATE CASCADE
    ON DELETE CASCADE,
  CONSTRAINT fk_order_items_product
    FOREIGN KEY (product_id) REFERENCES products(id)
    ON UPDATE CASCADE
    ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
`;

async function ensureOrderExtraColumns(connection) {
  const columnsToAdd = [
    ['invoice_number', 'VARCHAR(36) DEFAULT NULL AFTER order_number'],
    ['taxable_amount', 'DECIMAL(10, 2) NOT NULL DEFAULT 0.00 AFTER subtotal'],
    ['cgst_amount', 'DECIMAL(10, 2) NOT NULL DEFAULT 0.00 AFTER taxable_amount'],
    ['sgst_amount', 'DECIMAL(10, 2) NOT NULL DEFAULT 0.00 AFTER cgst_amount'],
    ['gst_rate', 'DECIMAL(5, 2) NOT NULL DEFAULT 5.00 AFTER sgst_amount'],
    ['estimated_minutes', 'INT NOT NULL DEFAULT 35 AFTER status'],
    ['estimated_delivery_text', 'VARCHAR(100) DEFAULT NULL AFTER estimated_minutes'],
  ];

  const [rows] = await connection.query(
    `SELECT COLUMN_NAME FROM INFORMATION_SCHEMA.COLUMNS
     WHERE TABLE_SCHEMA = ? AND TABLE_NAME = 'orders'`,
    [env.db.name]
  );
  const existing = new Set(rows.map((r) => r.COLUMN_NAME));

  for (const [col, def] of columnsToAdd) {
    if (!existing.has(col)) {
      await connection.query(`ALTER TABLE orders ADD COLUMN ${col} ${def}`);
    }
  }
}

export async function initDatabase({ reset = false } = {}) {
  const connection = await mysql.createConnection({
    host: env.db.host,
    port: env.db.port,
    user: env.db.user,
    password: env.db.password,
    multipleStatements: true,
    decimalNumbers: true,
    ssl: env.db.ssl ? { rejectUnauthorized: false } : undefined,
  });

  try {
    if (reset) {
      const schemaSql = await fs.readFile(
        path.resolve(__dirname, '../../../database/schema.sql'),
        'utf8'
      );
      await connection.query(schemaSql);
    } else {
      try {
        await connection.query(`USE \`${env.db.name}\``);
      } catch {
        await connection.query(
          `CREATE DATABASE IF NOT EXISTS \`${env.db.name}\` CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci`
        );
        await connection.query(`USE \`${env.db.name}\``);
      }
      await connection.query(TABLES_DDL);
      await ensureOrderExtraColumns(connection);
    }

    const [[catCount]] = await connection.query('SELECT COUNT(*) AS cnt FROM categories');
    if (catCount.cnt === 0) {
      const categories = [
        [
          'Festive Sweets',
          'festive-sweets',
          'Steamed modaks, ghee-brushed puran poli, and traditional festival delicacies made fresh daily.',
          '/images/modak.jpg',
          1,
        ],
        [
          'Ghee Mithai',
          'ghee-mithai',
          'Slow-roasted besan ladoo, farm khoya pedas, and silky cashew katli crafted with A2 cow ghee.',
          '/images/besan-ladoo.jpg',
          2,
        ],
        [
          'Crunchy Namkeen',
          'crunchy-namkeen',
          'Crisp multigrain bhajani chakli, light-roast Nashik poha chivda, and spiced Pune bhakarwadi.',
          '/images/chakli.jpg',
          3,
        ],
        [
          'Dryfruit & Fasting',
          'fasting-specials',
          'Upvas-friendly makhana dryfruit mixes, Ratnagiri mango barfi, and organic jaggery tilgul.',
          '/images/makhana-chivda.jpg',
          4,
        ],
      ];

      await connection.query(
        'INSERT INTO categories (name, slug, description, image_url, display_order) VALUES ?',
        [categories]
      );

      const [catRows] = await connection.query('SELECT id, slug FROM categories');
      const catBySlug = Object.fromEntries(catRows.map((r) => [r.slug, r.id]));

      const products = [
        [
          catBySlug['festive-sweets'],
          'Ukadiche Modak',
          'ukadiche-modak',
          'Hand-pleated steamed rice-flour dumplings filled with freshly grated coconut, organic Kolhapur jaggery, green cardamom, and nutmeg.',
          280.0,
          320.0,
          '250g (6 pcs)',
          45,
          '/images/modak.jpg',
          'Bestseller',
          '3 days refrigerated',
          'Ambemohar rice flour, fresh coconut, organic jaggery, A2 cow ghee, cardamom',
          1,
          1,
        ],
        [
          catBySlug['festive-sweets'],
          'Shahi Puran Poli',
          'shahi-puran-poli',
          'Soft paper-thin whole wheat flatbreads stuffed with slow-cooked chana dal & jaggery puran, fragrant with nutmeg and brushed with pure ghee.',
          240.0,
          275.0,
          '320g (4 pcs)',
          40,
          '/images/puran-poli.jpg',
          'Fresh Today',
          '5 days ambient / 10 days chilled',
          'Chana dal, organic jaggery, Sharbati wheat flour, nutmeg, cardamom, A2 ghee',
          1,
          1,
        ],
        [
          catBySlug['festive-sweets'],
          'Karwar Coconut Karanji',
          'karwar-coconut-karanji',
          'Flaky golden pastry crescents bursting with roasted dry coconut, poppy seeds, cashews, and crushed green cardamom.',
          260.0,
          null,
          '250g',
          36,
          '/images/karanji.jpg',
          'Festive Pick',
          '15 days airtight',
          'Fine maida, dry coconut, khus-khus, cashews, cane sugar, pure cow ghee',
          0,
          1,
        ],
        [
          catBySlug['ghee-mithai'],
          'Dink Besan Ladoo',
          'dink-besan-ladoo',
          'Coarse-ground chana besan slow-roasted over iron kadhai for 90 minutes in pure A2 cow ghee with edible gum crystals and toasted pistachios.',
          320.0,
          360.0,
          '250g',
          55,
          '/images/besan-ladoo.jpg',
          'Pure Ghee',
          '30 days',
          'Stone-ground chana besan, A2 cow ghee, bura sugar, almonds, pistachios, cardamom',
          1,
          1,
        ],
        [
          catBySlug['ghee-mithai'],
          'Goa Kaju Katli',
          'goa-kaju-katli',
          'Velvety diamond-cut cashew fudge ground from W180 Goa cashews with minimal sugar syrup and finished with pure edible silver leaf.',
          490.0,
          540.0,
          '250g',
          38,
          '/images/kaju-katli.jpg',
          'Gift Favorite',
          '25 days',
          'Whole W180 Goa cashews, sulphur-free sugar, rose water, pure chandi vark',
          1,
          1,
        ],
        [
          catBySlug['ghee-mithai'],
          'Kashmiri Kesar Peda',
          'kashmiri-kesar-peda',
          'Rich farm-milk khoya pedas gently simmered with Pampore saffron strands and hand-stamped with roasted pistachio slivers.',
          290.0,
          null,
          '250g',
          32,
          '/images/kesar-peda.jpg',
          'Farm Khoya',
          '10 days chilled',
          'Buffalo milk khoya, Kashmiri Mongra saffron, sugar, green cardamom, pistachios',
          0,
          1,
        ],
        [
          catBySlug['crunchy-namkeen'],
          'Bhajani Masala Chakli',
          'bhajani-masala-chakli',
          'Crisp ribbed spirals made from 10-grain roasted bhajani flour, white sesame seeds, ajwain, and mild Byadagi chilli — zero palm oil.',
          180.0,
          210.0,
          '250g',
          80,
          '/images/chakli.jpg',
          'Crispy Batch',
          '45 days airtight',
          'Roasted rice, chana dal, moong dal, urad dal, poha, sesame, ajwain, groundnut oil',
          1,
          1,
        ],
        [
          catBySlug['crunchy-namkeen'],
          'Nashik Poha Chivda',
          'nashik-poha-chivda',
          'Feather-light roasted thin dagdi poha tossed in tempered curry leaves, crunchy peanuts, cashews, and sweet Kishmish raisins.',
          160.0,
          190.0,
          '250g',
          90,
          '/images/chivda.jpg',
          'Light Roast',
          '45 days airtight',
          'Thin poha, peanuts, cashews, raisins, curry leaves, turmeric, green chilli, rock salt',
          1,
          1,
        ],
        [
          catBySlug['crunchy-namkeen'],
          'Pune Crispy Bhakarwadi',
          'pune-crispy-bhakarwadi',
          'Bite-sized golden spirals packed with tangy-sweet tamarind, toasted coconut, coriander, fennel, and sesame spice filling.',
          195.0,
          null,
          '250g',
          64,
          '/images/bhakarwadi.jpg',
          'Tea-Time Hit',
          '30 days airtight',
          'Besan, wheat flour, dry coconut, sesame, poppy seeds, tamarind, fennel, chilli',
          0,
          1,
        ],
        [
          catBySlug['fasting-specials'],
          'Makhana Dryfruit Chivda',
          'makhana-dryfruit-chivda',
          'Ghee-roasted Himalayan lotus seeds mixed with crunchy almonds, golden cashews, pistachios, and pink sendha namak for fasting days.',
          310.0,
          350.0,
          '200g',
          42,
          '/images/makhana-chivda.jpg',
          'Upvas Special',
          '40 days airtight',
          'Phool makhana, A2 cow ghee, almonds, cashews, black pepper, sendha namak',
          1,
          1,
        ],
        [
          catBySlug['fasting-specials'],
          'Ratnagiri Amba Barfi',
          'ratnagiri-amba-barfi',
          'Sun-ripened Ratnagiri Alphonso mango pulp slow-cooked with fresh khoya into bright aromatic fudge squares.',
          340.0,
          null,
          '250g',
          28,
          '/images/amba-barfi.jpg',
          'Seasonal',
          '14 days chilled',
          'Ratnagiri Alphonso mango pulp, milk mawa, sugar, cardamom, almond slivers',
          0,
          1,
        ],
        [
          catBySlug['fasting-specials'],
          'Kolhapur Tilgul Ladoo',
          'kolhapur-tilgul-ladoo',
          'Crisp winter-special roasted white sesame and peanut spheres bound in warm organic Kolhapur chikki jaggery.',
          210.0,
          240.0,
          '250g',
          60,
          '/images/tilgul-ladoo.jpg',
          'Organic Jaggery',
          '60 days',
          'Unpolished white sesame, roasted peanuts, Kolhapur jaggery, cardamom, cow ghee',
          0,
          1,
        ],
      ];

      await connection.query(
        `INSERT INTO products
         (category_id, name, slug, description, price, compare_at_price, weight, stock, image_url, badge, shelf_life, ingredients, is_featured, is_available)
         VALUES ?`,
        [products]
      );
    }

    const [[userCount]] = await connection.query('SELECT COUNT(*) AS cnt FROM users');
    if (userCount.cnt === 0) {
      const adminHash = await bcrypt.hash('Admin@123', 10);
      const customerHash = await bcrypt.hash('Sweet@123', 10);

      const [adminRes] = await connection.query(
        'INSERT INTO users (name, email, phone, password_hash, role) VALUES (?, ?, ?, ?, ?)',
        ['Maati Ka Kitchen Admin', 'admin@maatika.in', '9820011223', adminHash, 'admin']
      );

      const [custRes] = await connection.query(
        'INSERT INTO users (name, email, phone, password_hash, role) VALUES (?, ?, ?, ?, ?)',
        ['Aarav Kulkarni', 'aarav@maatika.in', '9876543210', customerHash, 'customer']
      );

      const customerId = custRes.insertId;

      const [addrRes] = await connection.query(
        `INSERT INTO addresses (user_id, label, full_name, phone, street, landmark, city, state, pincode, is_default)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          customerId,
          'Home',
          'Aarav Kulkarni',
          '9876543210',
          '402 Gulmohar Residency, Bhandarkar Road',
          'Near Deccan Gymkhana',
          'Pune',
          'Maharashtra',
          '411004',
          1,
        ]
      );

      // Seed 2 realistic sample orders for immediate order history & tracking demo
      const [prodRows] = await connection.query(
        'SELECT id, name, image_url, weight, price FROM products WHERE slug IN (?, ?, ?, ?)',
        ['ukadiche-modak', 'bhajani-masala-chakli', 'shahi-puran-poli', 'nashik-poha-chivda']
      );
      const prodMap = Object.fromEntries(prodRows.map((p) => [p.name, p]));

      const modak = prodMap['Ukadiche Modak'];
      const chakli = prodMap['Bhajani Masala Chakli'];
      const poli = prodMap['Shahi Puran Poli'];
      const chivda = prodMap['Nashik Poha Chivda'];

      if (modak && chakli) {
        const sub1 = Number(modak.price) * 2 + Number(chakli.price);
        const del1 = sub1 >= 499 ? 0 : 40;
        const taxable1 = Number((sub1 / 1.05).toFixed(2));
        const gst1 = Number((sub1 - taxable1).toFixed(2));
        const cgst1 = Number((gst1 / 2).toFixed(2));
        const sgst1 = Number((gst1 - cgst1).toFixed(2));
        const [ord1] = await connection.query(
          `INSERT INTO orders
           (order_number, invoice_number, user_id, address_id, shipping_name, shipping_phone, shipping_address,
            subtotal, taxable_amount, cgst_amount, sgst_amount, gst_rate, delivery_fee, total_amount,
            payment_method, payment_status, status, estimated_minutes, estimated_delivery_text, notes)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
          [
            'MK-261205-1001',
            'INV-261205-1001',
            customerId,
            addrRes.insertId,
            'Aarav Kulkarni',
            '9876543210',
            '402 Gulmohar Residency, Bhandarkar Road, Near Deccan Gymkhana, Pune, Maharashtra - 411004',
            sub1.toFixed(2),
            taxable1.toFixed(2),
            cgst1.toFixed(2),
            sgst1.toFixed(2),
            5.0,
            del1.toFixed(2),
            (sub1 + del1).toFixed(2),
            'COD',
            'PENDING',
            'OUT_FOR_DELIVERY',
            25,
            '20-30 mins',
            'Pack extra ghee sachet with Modaks please.',
          ]
        );
        await connection.query(
          `INSERT INTO order_items (order_id, product_id, product_name, product_image, weight, quantity, unit_price, total_price)
           VALUES ?`,
          [
            [
              [ord1.insertId, modak.id, modak.name, modak.image_url, modak.weight, 2, Number(modak.price), (Number(modak.price) * 2).toFixed(2)],
              [ord1.insertId, chakli.id, chakli.name, chakli.image_url, chakli.weight, 1, Number(chakli.price), Number(chakli.price).toFixed(2)],
            ],
          ]
        );
      }

      if (poli && chivda) {
        const sub2 = Number(poli.price) + Number(chivda.price);
        const del2 = sub2 >= 499 ? 0 : 40;
        const taxable2 = Number((sub2 / 1.05).toFixed(2));
        const gst2 = Number((sub2 - taxable2).toFixed(2));
        const cgst2 = Number((gst2 / 2).toFixed(2));
        const sgst2 = Number((gst2 - cgst2).toFixed(2));
        const [ord2] = await connection.query(
          `INSERT INTO orders
           (order_number, invoice_number, user_id, address_id, shipping_name, shipping_phone, shipping_address,
            subtotal, taxable_amount, cgst_amount, sgst_amount, gst_rate, delivery_fee, total_amount,
            payment_method, payment_status, status, estimated_minutes, estimated_delivery_text, notes)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
          [
            'MK-261204-0942',
            'INV-261204-0942',
            customerId,
            addrRes.insertId,
            'Aarav Kulkarni',
            '9876543210',
            '402 Gulmohar Residency, Bhandarkar Road, Near Deccan Gymkhana, Pune, Maharashtra - 411004',
            sub2.toFixed(2),
            taxable2.toFixed(2),
            cgst2.toFixed(2),
            sgst2.toFixed(2),
            5.0,
            del2.toFixed(2),
            (sub2 + del2).toFixed(2),
            'RAZORPAY',
            'PAID',
            'DELIVERED',
            30,
            'Delivered',
            null,
          ]
        );
        await connection.query(
          `INSERT INTO order_items (order_id, product_id, product_name, product_image, weight, quantity, unit_price, total_price)
           VALUES ?`,
          [
            [
              [ord2.insertId, poli.id, poli.name, poli.image_url, poli.weight, 1, Number(poli.price), Number(poli.price).toFixed(2)],
              [ord2.insertId, chivda.id, chivda.name, chivda.image_url, chivda.weight, 1, Number(chivda.price), Number(chivda.price).toFixed(2)],
            ],
          ]
        );
      }

      console.log(`[DB] Seeded admin (${adminRes.insertId}) & customer (${customerId}) + catalog + orders.`);
    }

    console.log('[DB] Initialization completed cleanly.');
  } finally {
    await connection.end();
  }
}

const isCli = process.argv[1] && path.resolve(process.argv[1]) === __filename;
if (isCli) {
  const reset = process.argv.includes('--reset');
  initDatabase({ reset })
    .then(() => process.exit(0))
    .catch((err) => {
      console.error('[DB Init Failed]', err);
      process.exit(1);
    });
}
