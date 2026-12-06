import test from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import { createApp } from '../src/app.js';
import { initDatabase } from '../src/db/initDb.js';
import { pool } from '../src/config/db.js';

let server;
let baseUrl;

async function api(path, { method = 'GET', token, body } = {}) {
  const res = await fetch(`${baseUrl}${path}`, {
    method,
    headers: {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
    body: body ? JSON.stringify(body) : undefined,
  });
  const data = await res.json();
  return { status: res.status, data };
}

test.before(async () => {
  await initDatabase({ reset: true });
  const app = createApp();
  server = http.createServer(app);
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  const addr = server.address();
  baseUrl = `http://127.0.0.1:${addr.port}`;
});

test.after(async () => {
  if (server) {
    await new Promise((resolve) => server.close(resolve));
  }
  await pool.end();
});

test('Health check & seeded catalog endpoints work', async () => {
  const health = await api('/api/health');
  assert.equal(health.status, 200);
  assert.equal(health.data.ok, true);
  assert.equal(health.data.database, 'connected');

  const cats = await api('/api/categories');
  assert.equal(cats.status, 200);
  assert.equal(cats.data.categories.length, 4);

  const products = await api('/api/products');
  assert.equal(products.status, 200);
  assert.equal(products.data.products.length, 12);

  const modak = await api('/api/products/ukadiche-modak');
  assert.equal(modak.status, 200);
  assert.equal(modak.data.product.name, 'Ukadiche Modak');
});

test('Full customer flow: signup -> cart -> address -> COD order -> track -> admin status update', async () => {
  const uniqueEmail = `test.${Date.now()}@maatika.in`;

  // 1. Customer signup
  const signup = await api('/api/auth/signup', {
    method: 'POST',
    body: {
      name: 'Meera Joshi',
      email: uniqueEmail,
      phone: '9822334455',
      password: 'Password@123',
    },
  });
  assert.equal(signup.status, 201);
  assert.ok(signup.data.token);
  const customerToken = signup.data.token;

  // 2. Get Modak & Chakli IDs
  const listRes = await api('/api/products');
  const modak = listRes.data.products.find((p) => p.slug === 'ukadiche-modak');
  const chakli = listRes.data.products.find((p) => p.slug === 'bhajani-masala-chakli');

  // 3. Add to cart
  const addCart = await api('/api/cart', {
    method: 'POST',
    token: customerToken,
    body: { productId: modak.id, quantity: 2 },
  });
  assert.equal(addCart.status, 201);
  assert.equal(addCart.data.itemCount, 2);

  await api('/api/cart', {
    method: 'POST',
    token: customerToken,
    body: { productId: chakli.id, quantity: 1 },
  });

  // 4. Add delivery address
  const addrRes = await api('/api/addresses', {
    method: 'POST',
    token: customerToken,
    body: {
      label: 'Home',
      full_name: 'Meera Joshi',
      phone: '9822334455',
      street: '14 Prabhat Road',
      city: 'Pune',
      state: 'Maharashtra',
      pincode: '411004',
      is_default: true,
    },
  });
  assert.equal(addrRes.status, 201);

  // 5. Place COD order
  const orderRes = await api('/api/orders', {
    method: 'POST',
    token: customerToken,
    body: {
      addressId: addrRes.data.address.id,
      paymentMethod: 'COD',
      notes: 'Ring bell once',
    },
  });
  assert.equal(orderRes.status, 201);
  assert.equal(orderRes.data.order.status, 'PLACED');
  assert.equal(orderRes.data.order.items.length, 2);
  assert.ok(orderRes.data.order.invoice_number.startsWith('INV-'));
  assert.equal(Number(orderRes.data.order.gst_rate), 5);
  assert.ok(Number(orderRes.data.order.taxable_amount) > 0);
  assert.ok(Number(orderRes.data.order.cgst_amount) > 0);
  assert.ok(Number(orderRes.data.order.sgst_amount) > 0);
  assert.ok(Number(orderRes.data.order.estimated_minutes) >= 25);
  assert.ok(orderRes.data.order.estimated_delivery_text);
  assert.equal(orderRes.data.order.storeMeta?.adminWhatsapp, '919238393961');

  // Cart should now be empty
  const cartAfter = await api('/api/cart', { token: customerToken });
  assert.equal(cartAfter.data.items.length, 0);

  // 6. Customer tries admin login -> must fail with 403
  const customerAdminAttempt = await api('/api/auth/admin-login', {
    method: 'POST',
    body: { email: uniqueEmail, password: 'Password@123' },
  });
  assert.equal(customerAdminAttempt.status, 403);

  // 7. Real Admin login -> update order status -> verify customer tracking reflects update
  const adminLogin = await api('/api/auth/admin-login', {
    method: 'POST',
    body: { email: 'admin@maatika.in', password: 'Admin@123' },
  });
  assert.equal(adminLogin.status, 200);
  const adminToken = adminLogin.data.token;

  const statusUpdate = await api(`/api/admin/orders/${orderRes.data.order.id}/status`, {
    method: 'PATCH',
    token: adminToken,
    body: { status: 'OUT_FOR_DELIVERY', estimatedMinutes: 22, estimatedDeliveryText: '18-22 mins' },
  });
  assert.equal(statusUpdate.status, 200);
  assert.equal(statusUpdate.data.order.status, 'OUT_FOR_DELIVERY');
  assert.equal(statusUpdate.data.order.estimated_minutes, 22);
  assert.equal(statusUpdate.data.order.estimated_delivery_text, '18-22 mins');

  const adminOrders = await api('/api/admin/orders', { token: adminToken });
  assert.equal(adminOrders.status, 200);
  assert.ok(typeof adminOrders.data.workload?.pendingCount === 'number');
  assert.ok(adminOrders.data.storeMeta?.gstin);

  const trackRes = await api(`/api/orders/track/${orderRes.data.order.order_number}`, {
    token: customerToken,
  });
  assert.equal(trackRes.status, 200);
  assert.equal(trackRes.data.order.status, 'OUT_FOR_DELIVERY');
  assert.equal(trackRes.data.order.trackingMap?.rider?.progressPct, 74);
  assert.ok(trackRes.data.order.trackingMap?.kitchen?.lat);
  assert.ok(trackRes.data.order.trackingMap?.destination?.lng);
});

test('Razorpay sandbox checkout and Admin product CRUD work end-to-end', async () => {
  const adminLogin = await api('/api/auth/admin-login', {
    method: 'POST',
    body: { email: 'admin@maatika.in', password: 'Admin@123' },
  });
  const adminToken = adminLogin.data.token;

  const cats = await api('/api/categories');
  const firstCatId = cats.data.categories[0].id;

  // Admin creates a seasonal item
  const created = await api('/api/products', {
    method: 'POST',
    token: adminToken,
    body: {
      category_id: firstCatId,
      name: 'Kesar Anarsa',
      description: 'Crisp fermented rice & jaggery festive sweet',
      price: 295,
      weight: '250g',
      stock: 20,
      image_url: '/images/modak.jpg',
    },
  });
  assert.equal(created.status, 201);
  const prodId = created.data.product.id;

  // Admin updates price
  const updated = await api(`/api/products/${prodId}`, {
    method: 'PUT',
    token: adminToken,
    body: { price: 315 },
  });
  assert.equal(updated.status, 200);
  assert.equal(Number(updated.data.product.price), 315);

  // Customer adds item and checks out via Razorpay sandbox
  const custLogin = await api('/api/auth/login', {
    method: 'POST',
    body: { email: 'aarav@maatika.in', password: 'Sweet@123' },
  });
  const custToken = custLogin.data.token;

  await api('/api/cart', {
    method: 'POST',
    token: custToken,
    body: { productId: prodId, quantity: 1 },
  });

  const rzpOrder = await api('/api/payments/razorpay/create-order', {
    method: 'POST',
    token: custToken,
  });
  assert.equal(rzpOrder.status, 200);
  assert.equal(rzpOrder.data.simulated, true);

  const verify = await api('/api/payments/razorpay/verify', {
    method: 'POST',
    token: custToken,
    body: {
      razorpay_order_id: rzpOrder.data.orderId,
      razorpay_payment_id: 'pay_demo_test_1',
      sandboxToken: rzpOrder.data.sandboxToken,
      simulated: true,
    },
  });
  assert.equal(verify.data.verified, true);

  const addrs = await api('/api/addresses', { token: custToken });
  const rzpCheckout = await api('/api/orders', {
    method: 'POST',
    token: custToken,
    body: {
      addressId: addrs.data.addresses[0].id,
      paymentMethod: 'RAZORPAY',
      razorpayOrderId: rzpOrder.data.orderId,
      razorpayPaymentId: 'pay_demo_test_1',
      sandboxToken: rzpOrder.data.sandboxToken,
    },
  });
  assert.equal(rzpCheckout.status, 201);
  assert.equal(rzpCheckout.data.order.payment_status, 'PAID');
  assert.equal(rzpCheckout.data.order.status, 'CONFIRMED');

  // Admin cleans up temporary test product
  const del = await api(`/api/products/${prodId}`, {
    method: 'DELETE',
    token: adminToken,
  });
  assert.equal(del.status, 200);
});

test('Dynamic UPI QR generates exact locked bill amount and completes order cleanly', async () => {
  const login = await api('/api/auth/login', {
    method: 'POST',
    body: { email: 'aarav@maatika.in', password: 'Sweet@123' },
  });
  const token = login.data.token;

  const prodRes = await api('/api/products');
  const puranPoli = prodRes.data.products.find((p) => p.slug === 'shahi-puran-poli');
  assert.ok(puranPoli);

  await api('/api/cart', {
    method: 'POST',
    token,
    body: { productId: puranPoli.id, quantity: 1 },
  });

  // 240 + 40 delivery = 280.00 exact
  const qrRes = await api('/api/payments/upi/create-qr', {
    method: 'POST',
    token,
  });
  assert.equal(qrRes.status, 200);
  assert.equal(qrRes.data.amount, 280);
  assert.ok(qrRes.data.upiUri.includes('am=280.00'));
  assert.ok(qrRes.data.qrDataUrl.startsWith('data:image/png;base64,'));

  const addrs = await api('/api/addresses', { token });
  const orderRes = await api('/api/orders', {
    method: 'POST',
    token,
    body: {
      addressId: addrs.data.addresses[0].id,
      paymentMethod: 'UPI_QR',
      upiReferenceId: qrRes.data.referenceId,
      upiTransactionId: 'UTR433912884501',
      upiProofToken: qrRes.data.upiProofToken,
    },
  });
  assert.equal(orderRes.status, 201);
  assert.equal(orderRes.data.order.payment_method, 'UPI_QR');
  assert.equal(orderRes.data.order.payment_status, 'PAID');
  assert.equal(Number(orderRes.data.order.total_amount), 280);
  assert.equal(orderRes.data.order.razorpay_payment_id, 'UTR433912884501');
});

test('AI Concierge responds with grounded product suggestions', async () => {
  const aiRes = await api('/api/ai/chat', {
    method: 'POST',
    body: { message: 'Best sweets for Diwali gifting under 300?' },
  });
  assert.equal(aiRes.status, 200);
  assert.ok(typeof aiRes.data.reply === 'string' && aiRes.data.reply.length > 10);
  assert.ok(Array.isArray(aiRes.data.suggestedProducts) && aiRes.data.suggestedProducts.length > 0);
  assert.ok(aiRes.data.poweredBy);
});
