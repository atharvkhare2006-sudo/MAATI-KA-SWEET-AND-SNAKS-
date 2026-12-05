import test from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import jwt from 'jsonwebtoken';
import { createApp } from '../src/app.js';
import { initDatabase } from '../src/db/initDb.js';
import { pool } from '../src/config/db.js';
import { env } from '../src/config/env.js';

let server;
let baseUrl;

async function api(path, { method = 'GET', token, body, headers = {} } = {}) {
  const res = await fetch(`${baseUrl}${path}`, {
    method,
    headers: {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...headers,
    },
    body: body !== undefined ? JSON.stringify(body) : undefined,
  });
  const data = await res.json().catch(() => ({}));
  return { status: res.status, headers: res.headers, data };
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

test('Security headers and CORS enforcement block unauthorized origins', async () => {
  const health = await api('/api/health');
  assert.equal(health.headers.get('x-content-type-options'), 'nosniff');
  assert.equal(health.headers.get('x-frame-options'), 'DENY');
  assert.equal(health.headers.get('x-powered-by'), null);

  const evilOrigin = await api('/api/products', {
    headers: { Origin: 'https://evil-attacker.example' },
  });
  assert.equal(evilOrigin.status, 403);
});

test('JWT tampering, alg=none, and customer privilege escalation are blocked', async () => {
  // 1. Signup cannot escalate role even if role: "admin" is injected in body
  const signup = await api('/api/auth/signup', {
    method: 'POST',
    body: {
      name: 'Attacker Probe',
      email: `sec.${Date.now()}@maatika.in`,
      phone: '9988776655',
      password: 'Password@123',
      role: 'admin',
    },
  });
  assert.equal(signup.status, 201);
  assert.equal(signup.data.user.role, 'customer');
  const custToken = signup.data.token;

  // 2. Customer token cannot access admin endpoints or create products
  const adminStats = await api('/api/admin/stats', { token: custToken });
  assert.equal(adminStats.status, 403);

  const createProd = await api('/api/products', {
    method: 'POST',
    token: custToken,
    body: { category_id: 1, name: 'Hack Sweet', description: 'test', price: 1, weight: '10g' },
  });
  assert.equal(createProd.status, 403);

  // 3. Forged / wrong-secret JWT is rejected
  const forged = jwt.sign({ id: 1, role: 'admin' }, 'wrong-secret-key');
  const forgedRes = await api('/api/admin/stats', { token: forged });
  assert.equal(forgedRes.status, 401);

  // 4. Forged JWT pointing to deleted/non-existent user ID even with real secret fails
  const ghostToken = jwt.sign({ id: 999999, role: 'admin' }, env.jwt.secret);
  const ghostRes = await api('/api/admin/stats', { token: ghostToken });
  assert.equal(ghostRes.status, 401);
});

test('Razorpay payment verification & cart tamper bypasses are blocked', async () => {
  const login = await api('/api/auth/login', {
    method: 'POST',
    body: { email: 'aarav@maatika.in', password: 'Sweet@123' },
  });
  const token = login.data.token;

  const prodRes = await api('/api/products');
  const modak = prodRes.data.products.find((p) => p.slug === 'ukadiche-modak');
  const kaju = prodRes.data.products.find((p) => p.slug === 'goa-kaju-katli');

  // Invalid quantities rejected
  const badQty = await api('/api/cart', {
    method: 'POST',
    token,
    body: { productId: modak.id, quantity: -5 },
  });
  assert.equal(badQty.status, 400);

  const floatQty = await api('/api/cart', {
    method: 'POST',
    token,
    body: { productId: modak.id, quantity: 1.5 },
  });
  assert.equal(floatQty.status, 400);

  // Add Modak and create sandbox Razorpay order
  await api('/api/cart', { method: 'POST', token, body: { productId: modak.id, quantity: 1 } });
  const rzpOrder = await api('/api/payments/razorpay/create-order', { method: 'POST', token });
  assert.equal(rzpOrder.status, 200);

  const addrs = await api('/api/addresses', { token });
  const addressId = addrs.data.addresses[0].id;

  // Attempt 1: Forged Razorpay ID without valid sandboxToken must fail
  const fakePay = await api('/api/orders', {
    method: 'POST',
    token,
    body: {
      addressId,
      paymentMethod: 'RAZORPAY',
      razorpayOrderId: 'order_forged_123',
      razorpayPaymentId: 'pay_forged_123',
      sandboxToken: '0000',
    },
  });
  assert.equal(fakePay.status, 403);

  // Attempt 2: Add expensive Kaju Katli AFTER creating Razorpay order for cheaper Modak -> must fail!
  await api('/api/cart', { method: 'POST', token, body: { productId: kaju.id, quantity: 1 } });
  const cartSwitchBypass = await api('/api/orders', {
    method: 'POST',
    token,
    body: {
      addressId,
      paymentMethod: 'RAZORPAY',
      razorpayOrderId: rzpOrder.data.orderId,
      razorpayPaymentId: 'pay_demo_bypass',
      sandboxToken: rzpOrder.data.sandboxToken,
    },
  });
  assert.equal(cartSwitchBypass.status, 403);

  await api('/api/cart', { method: 'DELETE', token });
});

test('IDOR protection prevents accessing or modifying another user addresses or orders', async () => {
  // User B signs up
  const userB = await api('/api/auth/signup', {
    method: 'POST',
    body: {
      name: 'Other Customer',
      email: `idor.${Date.now()}@maatika.in`,
      phone: '9112233445',
      password: 'Password@123',
    },
  });
  const tokenB = userB.data.token;

  // User A (aarav) logs in and checks their seeded address & order
  const userA = await api('/api/auth/login', {
    method: 'POST',
    body: { email: 'aarav@maatika.in', password: 'Sweet@123' },
  });
  const tokenA = userA.data.token;
  const addrsA = await api('/api/addresses', { token: tokenA });
  const ordersA = await api('/api/orders/my', { token: tokenA });
  const targetAddrId = addrsA.data.addresses[0].id;
  const targetOrderId = ordersA.data.orders[0].id;

  // User B cannot view User A's order by ID
  const viewOtherOrder = await api(`/api/orders/${targetOrderId}`, { token: tokenB });
  assert.equal(viewOtherOrder.status, 403);

  // User B cannot update or delete User A's address
  const editOtherAddr = await api(`/api/addresses/${targetAddrId}`, {
    method: 'PUT',
    token: tokenB,
    body: { city: 'HackedCity' },
  });
  assert.equal(editOtherAddr.status, 404);

  const delOtherAddr = await api(`/api/addresses/${targetAddrId}`, {
    method: 'DELETE',
    token: tokenB,
  });
  assert.equal(delOtherAddr.status, 404);

  // User B cannot place an order shipping to User A's addressId
  const prodRes = await api('/api/products');
  await api('/api/cart', {
    method: 'POST',
    token: tokenB,
    body: { productId: prodRes.data.products[0].id, quantity: 1 },
  });
  const stealAddrOrder = await api('/api/orders', {
    method: 'POST',
    token: tokenB,
    body: { addressId: targetAddrId, paymentMethod: 'COD' },
  });
  assert.equal(stealAddrOrder.status, 404);
});

test('XSS javascript: image URLs and unsafe non-image uploads are rejected', async () => {
  const adminLogin = await api('/api/auth/admin-login', {
    method: 'POST',
    body: { email: 'admin@maatika.in', password: 'Admin@123' },
  });
  const adminToken = adminLogin.data.token;

  const badImgUrl = await api('/api/products', {
    method: 'POST',
    token: adminToken,
    body: {
      category_id: 1,
      name: 'XSS Test',
      description: 'Test',
      price: 100,
      weight: '100g',
      image_url: 'javascript:alert(1)',
    },
  });
  assert.equal(badImgUrl.status, 400);

  // Upload SVG with embedded script -> must be rejected
  const fd = new FormData();
  fd.append(
    'image',
    new Blob(['<svg onload="alert(1)"></svg>'], { type: 'image/svg+xml' }),
    'evil.svg'
  );
  const uploadRes = await fetch(`${baseUrl}/api/products/upload-image`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${adminToken}` },
    body: fd,
  });
  assert.equal(uploadRes.status, 400);

  // Spoofed fake JPG containing HTML script -> must be rejected by magic bytes check
  const fakeJpgFd = new FormData();
  fakeJpgFd.append(
    'image',
    new Blob(['<script>alert(1)</script>'], { type: 'image/jpeg' }),
    'shell.jpg'
  );
  const fakeJpgRes = await fetch(`${baseUrl}/api/products/upload-image`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${adminToken}` },
    body: fakeJpgFd,
  });
  assert.equal(fakeJpgRes.status, 400);
});

test('SQLi, alg=none JWT, type confusion, and path traversal attacks are blocked', async () => {
  // 1. SQL injection on login & menu search
  const sqliLogin = await api('/api/auth/login', {
    method: 'POST',
    body: { email: "' OR 1=1 -- ", password: "' OR '1'='1" },
  });
  assert.equal(sqliLogin.status, 401);

  const sqliSearch = await api("/api/products?search=' UNION SELECT password_hash FROM users --");
  assert.equal(sqliSearch.status, 200);
  assert.equal(sqliSearch.data.products.length, 0);

  // 2. Type confusion (NoSQL/object injection shape)
  const typeConfusion = await api('/api/auth/login', {
    method: 'POST',
    body: { email: { $ne: '' }, password: ['pass'] },
  });
  assert.equal(typeConfusion.status, 400);

  // 3. JWT alg=none forgery
  const header = Buffer.from(JSON.stringify({ alg: 'none', typ: 'JWT' })).toString('base64url');
  const payload = Buffer.from(JSON.stringify({ id: 1, role: 'admin' })).toString('base64url');
  const algNoneToken = `${header}.${payload}.`;
  const algNoneRes = await api('/api/admin/stats', { token: algNoneToken });
  assert.equal(algNoneRes.status, 401);

  // 4. Malformed JSON does not leak stack trace
  const badJsonRes = await fetch(`${baseUrl}/api/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: '{"email": bad',
  });
  assert.equal(badJsonRes.status, 400);
  const badJsonBody = await badJsonRes.json();
  assert.equal(badJsonBody.error, 'Malformed JSON request body.');

  // 5. Path traversal on static images route
  const traversalRes = await fetch(`${baseUrl}/images/../../package.json`);
  assert.notEqual(traversalRes.status, 200);
});
