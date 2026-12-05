import crypto from 'node:crypto';
import { Router } from 'express';
import { pool } from '../config/db.js';
import { env } from '../config/env.js';
import { optionalAuth, requireAuth } from '../middleware/auth.js';
import { asyncHandler, HttpError } from '../middleware/errorHandler.js';
import { calculateDeliveryFee, generateOrderNumber } from '../utils/helpers.js';

const router = Router();

async function attachItemsToOrders(orders) {
  if (orders.length === 0) return [];
  const orderIds = orders.map((o) => o.id);
  const [items] = await pool.query(
    `SELECT * FROM order_items WHERE order_id IN (?) ORDER BY id ASC`,
    [orderIds]
  );

  const grouped = new Map();
  for (const item of items) {
    if (!grouped.has(item.order_id)) grouped.set(item.order_id, []);
    grouped.get(item.order_id).push(item);
  }

  return orders.map((order) => ({
    ...order,
    items: grouped.get(order.id) || [],
  }));
}

router.post(
  '/',
  requireAuth,
  asyncHandler(async (req, res) => {
    const paymentMethod = req.body.paymentMethod === 'RAZORPAY' ? 'RAZORPAY' : 'COD';
    const notes = String(req.body.notes || '').trim() || null;
    const addressId = req.body.addressId ? Number(req.body.addressId) : null;
    const inlineAddress = req.body.address || null;
    const razorpayOrderId = req.body.razorpayOrderId || null;
    const razorpayPaymentId = req.body.razorpayPaymentId || null;
    const razorpaySignature = req.body.razorpaySignature || null;

    if (paymentMethod === 'RAZORPAY') {
      if (!razorpayOrderId || !razorpayPaymentId) {
        throw new HttpError(400, 'Online payment verification details are required.');
      }
      if (env.razorpay.keyId && env.razorpay.keySecret && razorpaySignature) {
        const expected = crypto
          .createHmac('sha256', env.razorpay.keySecret)
          .update(`${razorpayOrderId}|${razorpayPaymentId}`)
          .digest('hex');
        if (expected !== razorpaySignature) {
          throw new HttpError(400, 'Invalid Razorpay signature.');
        }
      }
    }

    const conn = await pool.getConnection();
    try {
      await conn.beginTransaction();

      // Resolve shipping address
      let resolvedAddress = null;
      if (addressId) {
        const [addrRows] = await conn.query(
          'SELECT * FROM addresses WHERE id = ? AND user_id = ?',
          [addressId, req.user.id]
        );
        if (addrRows.length === 0) {
          throw new HttpError(404, 'Selected delivery address was not found.');
        }
        resolvedAddress = addrRows[0];
      } else if (inlineAddress) {
        const {
          label = 'Home',
          full_name,
          fullName,
          phone,
          street,
          landmark = null,
          city,
          state,
          pincode,
        } = inlineAddress;

        const nameVal = String(full_name || fullName || '').trim();
        const phoneVal = String(phone || '').trim();
        const streetVal = String(street || '').trim();
        const cityVal = String(city || '').trim();
        const stateVal = String(state || '').trim();
        const pinVal = String(pincode || '').trim();

        if (!nameVal || !phoneVal || !streetVal || !cityVal || !stateVal || !/^\d{6}$/.test(pinVal)) {
          throw new HttpError(400, 'Complete delivery address with 6-digit pincode is required.');
        }

        const [addrRes] = await conn.query(
          `INSERT INTO addresses (user_id, label, full_name, phone, street, landmark, city, state, pincode, is_default)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 0)`,
          [req.user.id, label, nameVal, phoneVal, streetVal, landmark, cityVal, stateVal, pinVal]
        );
        const [inserted] = await conn.query('SELECT * FROM addresses WHERE id = ?', [addrRes.insertId]);
        resolvedAddress = inserted[0];
      } else {
        throw new HttpError(400, 'Please select or enter a delivery address.');
      }

      // Lock cart items and verify live DB product price and stock
      const [cartItems] = await conn.query(
        `SELECT ci.id AS cart_id, ci.product_id, ci.quantity,
                p.name, p.image_url, p.weight, p.price, p.stock, p.is_available
         FROM cart ci
         JOIN products p ON p.id = ci.product_id
         WHERE ci.user_id = ?
         FOR UPDATE`,
        [req.user.id]
      );

      if (cartItems.length === 0) {
        throw new HttpError(400, 'Your cart is empty. Add sweets or snacks before checking out.');
      }

      let subtotal = 0;
      for (const item of cartItems) {
        if (!item.is_available) {
          throw new HttpError(400, `${item.name} is currently unavailable.`);
        }
        if (item.quantity > item.stock) {
          throw new HttpError(400, `Insufficient stock for ${item.name} (${item.stock} available).`);
        }
        subtotal += Number(item.price) * item.quantity;
      }

      const deliveryFee = calculateDeliveryFee(subtotal);
      const totalAmount = subtotal + deliveryFee;
      const orderNumber = generateOrderNumber();

      const shippingAddressText = [
        resolvedAddress.street,
        resolvedAddress.landmark,
        `${resolvedAddress.city}, ${resolvedAddress.state} - ${resolvedAddress.pincode}`,
      ]
        .filter(Boolean)
        .join(', ');

      const paymentStatus = paymentMethod === 'RAZORPAY' ? 'PAID' : 'PENDING';
      const initialStatus = paymentMethod === 'RAZORPAY' ? 'CONFIRMED' : 'PLACED';

      const [orderResult] = await conn.query(
        `INSERT INTO orders
         (order_number, user_id, address_id, shipping_name, shipping_phone, shipping_address,
          subtotal, delivery_fee, total_amount, payment_method, payment_status,
          razorpay_order_id, razorpay_payment_id, status, notes)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          orderNumber,
          req.user.id,
          resolvedAddress.id,
          resolvedAddress.full_name,
          resolvedAddress.phone,
          shippingAddressText,
          subtotal.toFixed(2),
          deliveryFee.toFixed(2),
          totalAmount.toFixed(2),
          paymentMethod,
          paymentStatus,
          razorpayOrderId,
          razorpayPaymentId,
          initialStatus,
          notes,
        ]
      );

      const orderId = orderResult.insertId;

      for (const item of cartItems) {
        const lineTotal = Number(item.price) * item.quantity;
        await conn.query(
          `INSERT INTO order_items
           (order_id, product_id, product_name, product_image, weight, quantity, unit_price, total_price)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
          [
            orderId,
            item.product_id,
            item.name,
            item.image_url,
            item.weight,
            item.quantity,
            Number(item.price).toFixed(2),
            lineTotal.toFixed(2),
          ]
        );

        await conn.query('UPDATE products SET stock = GREATEST(0, stock - ?) WHERE id = ?', [
          item.quantity,
          item.product_id,
        ]);
      }

      await conn.query('DELETE FROM cart WHERE user_id = ?', [req.user.id]);
      await conn.commit();

      const [orderRows] = await pool.query('SELECT * FROM orders WHERE id = ?', [orderId]);
      const [createdOrder] = await attachItemsToOrders(orderRows);

      res.status(201).json({ order: createdOrder });
    } catch (error) {
      await conn.rollback();
      throw error;
    } finally {
      conn.release();
    }
  })
);

router.get(
  '/my',
  requireAuth,
  asyncHandler(async (req, res) => {
    const [orders] = await pool.query(
      'SELECT * FROM orders WHERE user_id = ? ORDER BY created_at DESC, id DESC',
      [req.user.id]
    );
    const enriched = await attachItemsToOrders(orders);
    res.json({ orders: enriched });
  })
);

router.get(
  '/track/:orderNumber',
  optionalAuth,
  asyncHandler(async (req, res) => {
    const orderNumber = String(req.params.orderNumber || '').trim().toUpperCase();
    const [rows] = await pool.query('SELECT * FROM orders WHERE order_number = ?', [orderNumber]);

    if (rows.length === 0) {
      throw new HttpError(404, `No order found with code ${orderNumber}.`);
    }

    const order = rows[0];
    const [items] = await pool.query('SELECT * FROM order_items WHERE order_id = ?', [order.id]);

    const isOwnerOrAdmin =
      req.user && (req.user.id === order.user_id || req.user.role === 'admin');

    if (isOwnerOrAdmin) {
      return res.json({ order: { ...order, items } });
    }

    // Public order lookup reveals status timeline & itemized pack summary while protecting full street/phone PII
    return res.json({
      order: {
        id: order.id,
        order_number: order.order_number,
        status: order.status,
        payment_method: order.payment_method,
        payment_status: order.payment_status,
        subtotal: order.subtotal,
        delivery_fee: order.delivery_fee,
        total_amount: order.total_amount,
        shipping_name: order.shipping_name.split(' ')[0],
        shipping_address: 'Verified delivery destination (sign in to view full address)',
        created_at: order.created_at,
        updated_at: order.updated_at,
        items: items.map((i) => ({
          id: i.id,
          product_name: i.product_name,
          product_image: i.product_image,
          weight: i.weight,
          quantity: i.quantity,
          unit_price: i.unit_price,
          total_price: i.total_price,
        })),
      },
    });
  })
);

router.get(
  '/:id',
  requireAuth,
  asyncHandler(async (req, res) => {
    const id = Number(req.params.id);
    const [rows] = await pool.query('SELECT * FROM orders WHERE id = ?', [id]);
    if (rows.length === 0) {
      throw new HttpError(404, 'Order not found.');
    }

    const order = rows[0];
    if (order.user_id !== req.user.id && req.user.role !== 'admin') {
      throw new HttpError(403, 'You do not have permission to view this order.');
    }

    const [enriched] = await attachItemsToOrders([order]);
    res.json({ order: enriched });
  })
);

export default router;
