import crypto from 'node:crypto';
import { Router } from 'express';
import Razorpay from 'razorpay';
import { pool } from '../config/db.js';
import { env } from '../config/env.js';
import { optionalAuth, requireAuth } from '../middleware/auth.js';
import { asyncHandler, HttpError } from '../middleware/errorHandler.js';
import {
  calculateDeliveryFee,
  computeDynamicEta,
  computeGstBreakdown,
  computeTrackingMap,
  generateInvoiceNumber,
  generateOrderNumber,
  parsePositiveIntId,
  safeTimingEqualHex,
} from '../utils/helpers.js';
import { verifySandboxSignature } from './payments.routes.js';

const router = Router();

function enrichOrderMeta(order, items) {
  const gst = computeGstBreakdown(order.subtotal, Number(order.gst_rate || 5));
  return {
    ...order,
    invoice_number: order.invoice_number || generateInvoiceNumber(order.order_number),
    taxable_amount: Number(order.taxable_amount || gst.taxableAmount),
    cgst_amount: Number(order.cgst_amount || gst.cgstAmount),
    sgst_amount: Number(order.sgst_amount || gst.sgstAmount),
    gst_rate: Number(order.gst_rate || 5),
    estimated_minutes: Number(order.estimated_minutes || 35),
    estimated_delivery_text: order.estimated_delivery_text || '30-40 mins',
    trackingMap: computeTrackingMap(order),
    storeMeta: {
      name: 'Maati Ka Sweets & Snacks',
      gstin: env.store.gstin,
      address: env.store.address,
      adminWhatsapp: env.store.adminWhatsapp,
    },
    items,
  };
}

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

  return orders.map((order) => enrichOrderMeta(order, grouped.get(order.id) || []));
}

router.post(
  '/',
  requireAuth,
  asyncHandler(async (req, res) => {
    const rawMethod = String(req.body.paymentMethod || 'COD').toUpperCase();
    const paymentMethod = ['COD', 'UPI_QR', 'RAZORPAY'].includes(rawMethod) ? rawMethod : 'COD';
    const notes = String(req.body.notes || '').trim().slice(0, 300) || null;
    const addressId = req.body.addressId ? parsePositiveIntId(req.body.addressId, 'address ID') : null;
    const inlineAddress = req.body.address || null;
    const razorpayOrderId = req.body.razorpayOrderId ? String(req.body.razorpayOrderId).trim() : null;
    const razorpayPaymentId = req.body.razorpayPaymentId ? String(req.body.razorpayPaymentId).trim() : null;
    const razorpaySignature = req.body.razorpaySignature ? String(req.body.razorpaySignature).trim() : null;
    const sandboxToken = req.body.sandboxToken ? String(req.body.sandboxToken).trim() : null;
    const upiReferenceId = req.body.upiReferenceId ? String(req.body.upiReferenceId).trim() : null;
    const upiTransactionId = req.body.upiTransactionId ? String(req.body.upiTransactionId).trim() : null;
    const upiProofToken = req.body.upiProofToken ? String(req.body.upiProofToken).trim() : null;

    const razorpayConfigured = Boolean(env.razorpay.keyId && env.razorpay.keySecret);

    if (paymentMethod === 'UPI_QR') {
      if (!upiReferenceId || !upiProofToken || !upiTransactionId || upiTransactionId.length < 6) {
        throw new HttpError(400, 'Please scan the UPI QR code and enter a valid UPI UTR / Transaction ID (min 6 characters).');
      }
    }

    if (paymentMethod === 'RAZORPAY') {
      if (!razorpayOrderId || !razorpayPaymentId) {
        throw new HttpError(400, 'Online payment verification details are required.');
      }
      if (razorpayConfigured) {
        if (!razorpaySignature) {
          throw new HttpError(400, 'Razorpay payment signature is required.');
        }
        const expected = crypto
          .createHmac('sha256', env.razorpay.keySecret)
          .update(`${razorpayOrderId}|${razorpayPaymentId}`)
          .digest('hex');
        if (!safeTimingEqualHex(expected, razorpaySignature)) {
          throw new HttpError(403, 'Invalid Razorpay signature.');
        }
      } else if (env.nodeEnv === 'production') {
        throw new HttpError(503, 'Online payments are disabled in production until Razorpay keys are configured.');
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
      const expectedPaise = Math.round(totalAmount * 100);

      if (paymentMethod === 'UPI_QR') {
        if (!verifySandboxSignature(req.user.id, upiReferenceId, expectedPaise, upiProofToken)) {
          throw new HttpError(403, 'UPI QR amount expired or cart changed. Please regenerate QR code.');
        }
      }

      if (paymentMethod === 'RAZORPAY') {
        if (razorpayConfigured) {
          const rzpClient = new Razorpay({
            key_id: env.razorpay.keyId,
            key_secret: env.razorpay.keySecret,
          });
          const gatewayOrder = await rzpClient.orders.fetch(razorpayOrderId);
          if (!gatewayOrder || Number(gatewayOrder.amount) !== expectedPaise) {
            throw new HttpError(403, 'Paid Razorpay order amount does not match cart total.');
          }
        } else if (!verifySandboxSignature(req.user.id, razorpayOrderId, expectedPaise, sandboxToken)) {
          throw new HttpError(403, 'Payment verification failed or cart changed during checkout.');
        }
      }

      const orderNumber = generateOrderNumber();
      const invoiceNumber = generateInvoiceNumber(orderNumber);
      const gst = computeGstBreakdown(subtotal, 5);

      const [[pendingRow]] = await conn.query(
        "SELECT COUNT(*) AS cnt FROM orders WHERE status IN ('PLACED', 'CONFIRMED', 'PREPARING')"
      );
      const eta = computeDynamicEta(pendingRow.cnt);

      const shippingAddressText = [
        resolvedAddress.street,
        resolvedAddress.landmark,
        `${resolvedAddress.city}, ${resolvedAddress.state} - ${resolvedAddress.pincode}`,
      ]
        .filter(Boolean)
        .join(', ');

      const paymentStatus =
        paymentMethod === 'RAZORPAY' || paymentMethod === 'UPI_QR' ? 'PAID' : 'PENDING';
      const initialStatus =
        paymentMethod === 'RAZORPAY' || paymentMethod === 'UPI_QR' ? 'CONFIRMED' : 'PLACED';
      const storedOrderRef = paymentMethod === 'UPI_QR' ? upiReferenceId : razorpayOrderId;
      const storedPaymentRef = paymentMethod === 'UPI_QR' ? upiTransactionId : razorpayPaymentId;

      const [orderResult] = await conn.query(
        `INSERT INTO orders
         (order_number, invoice_number, user_id, address_id, shipping_name, shipping_phone, shipping_address,
          subtotal, taxable_amount, cgst_amount, sgst_amount, gst_rate, delivery_fee, total_amount,
          payment_method, payment_status, razorpay_order_id, razorpay_payment_id,
          status, estimated_minutes, estimated_delivery_text, notes)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          orderNumber,
          invoiceNumber,
          req.user.id,
          resolvedAddress.id,
          resolvedAddress.full_name,
          resolvedAddress.phone,
          shippingAddressText,
          subtotal.toFixed(2),
          gst.taxableAmount.toFixed(2),
          gst.cgstAmount.toFixed(2),
          gst.sgstAmount.toFixed(2),
          gst.gstRate,
          deliveryFee.toFixed(2),
          totalAmount.toFixed(2),
          paymentMethod,
          paymentStatus,
          storedOrderRef,
          storedPaymentRef,
          initialStatus,
          eta.estimatedMinutes,
          eta.estimatedDeliveryText,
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
      return res.json({ order: enrichOrderMeta(order, items) });
    }

    // Public order lookup reveals status timeline, live map route, & pack summary while masking full phone/street PII
    const publicOrder = enrichOrderMeta(
      {
        ...order,
        shipping_name: order.shipping_name.split(' ')[0],
        shipping_phone: undefined,
        shipping_address: 'Pune Delivery Zone (sign in for street details)',
      },
      items.map((i) => ({
        id: i.id,
        product_name: i.product_name,
        product_image: i.product_image,
        weight: i.weight,
        quantity: i.quantity,
        unit_price: i.unit_price,
        total_price: i.total_price,
      }))
    );
    delete publicOrder.razorpay_order_id;
    delete publicOrder.razorpay_payment_id;
    delete publicOrder.notes;
    return res.json({ order: publicOrder });
  })
);

router.post(
  '/:id/cancel',
  requireAuth,
  asyncHandler(async (req, res) => {
    const id = parsePositiveIntId(req.params.id, 'order ID');
    const conn = await pool.getConnection();
    try {
      await conn.beginTransaction();
      const [rows] = await conn.query('SELECT * FROM orders WHERE id = ? FOR UPDATE', [id]);
      if (rows.length === 0) {
        throw new HttpError(404, 'Order not found.');
      }

      const order = rows[0];
      if (order.user_id !== req.user.id && req.user.role !== 'admin') {
        throw new HttpError(403, 'You do not have permission to cancel this order.');
      }

      if (!['PLACED', 'CONFIRMED'].includes(order.status)) {
        throw new HttpError(400, `Cannot cancel order once it is ${order.status.replaceAll('_', ' ')}.`);
      }

      const [items] = await conn.query('SELECT product_id, quantity FROM order_items WHERE order_id = ?', [id]);
      for (const item of items) {
        if (item.product_id) {
          await conn.query('UPDATE products SET stock = stock + ? WHERE id = ?', [
            item.quantity,
            item.product_id,
          ]);
        }
      }

      await conn.query("UPDATE orders SET status = 'CANCELLED' WHERE id = ?", [id]);
      await conn.commit();

      const [updated] = await pool.query('SELECT * FROM orders WHERE id = ?', [id]);
      const [enriched] = await attachItemsToOrders(updated);
      res.json({ order: enriched });
    } catch (error) {
      await conn.rollback();
      throw error;
    } finally {
      conn.release();
    }
  })
);

router.get(
  '/:id',
  requireAuth,
  asyncHandler(async (req, res) => {
    const id = parsePositiveIntId(req.params.id, 'order ID');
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
