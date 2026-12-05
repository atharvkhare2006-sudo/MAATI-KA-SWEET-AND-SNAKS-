import crypto from 'node:crypto';
import { Router } from 'express';
import Razorpay from 'razorpay';
import { pool } from '../config/db.js';
import { env } from '../config/env.js';
import { requireAuth } from '../middleware/auth.js';
import { asyncHandler, HttpError } from '../middleware/errorHandler.js';
import { calculateDeliveryFee } from '../utils/helpers.js';

const router = Router();

function getRazorpayClient() {
  if (!env.razorpay.keyId || !env.razorpay.keySecret) {
    return null;
  }
  return new Razorpay({
    key_id: env.razorpay.keyId,
    key_secret: env.razorpay.keySecret,
  });
}

router.get('/config', (_req, res) => {
  const configured = Boolean(env.razorpay.keyId && env.razorpay.keySecret);
  res.json({
    codEnabled: true,
    razorpayConfigured: configured,
    razorpayKeyId: configured ? env.razorpay.keyId : null,
    mode: configured ? 'razorpay' : 'sandbox_demo',
  });
});

router.post(
  '/razorpay/create-order',
  requireAuth,
  asyncHandler(async (req, res) => {
    const [cartRows] = await pool.query(
      `SELECT ci.quantity, p.price, p.name, p.stock, p.is_available
       FROM cart ci
       JOIN products p ON p.id = ci.product_id
       WHERE ci.user_id = ?`,
      [req.user.id]
    );

    if (cartRows.length === 0) {
      throw new HttpError(400, 'Your cart is empty.');
    }

    const subtotal = cartRows.reduce((sum, item) => sum + Number(item.price) * item.quantity, 0);
    const deliveryFee = calculateDeliveryFee(subtotal);
    const totalAmount = subtotal + deliveryFee;
    const amountInPaise = Math.round(totalAmount * 100);

    const client = getRazorpayClient();
    if (client) {
      const order = await client.orders.create({
        amount: amountInPaise,
        currency: 'INR',
        receipt: `mk_rcpt_${req.user.id}_${Date.now()}`,
      });
      return res.json({
        simulated: false,
        keyId: env.razorpay.keyId,
        orderId: order.id,
        amount: order.amount,
        currency: order.currency,
      });
    }

    const demoOrderId = `order_demo_${Date.now()}_${crypto.randomBytes(3).toString('hex')}`;
    return res.json({
      simulated: true,
      keyId: 'rzp_test_sandbox_demo',
      orderId: demoOrderId,
      amount: amountInPaise,
      currency: 'INR',
    });
  })
);

router.post(
  '/razorpay/verify',
  requireAuth,
  asyncHandler(async (req, res) => {
    const { razorpay_order_id, razorpay_payment_id, razorpay_signature, simulated } = req.body;

    if (!razorpay_order_id || !razorpay_payment_id) {
      throw new HttpError(400, 'Missing Razorpay payment details.');
    }

    const configured = Boolean(env.razorpay.keyId && env.razorpay.keySecret);
    if (configured && !simulated) {
      const generatedSignature = crypto
        .createHmac('sha256', env.razorpay.keySecret)
        .update(`${razorpay_order_id}|${razorpay_payment_id}`)
        .digest('hex');

      if (generatedSignature !== razorpay_signature) {
        throw new HttpError(400, 'Payment signature verification failed.');
      }
      return res.json({ verified: true, mode: 'razorpay' });
    }

    return res.json({ verified: true, mode: 'sandbox_demo' });
  })
);

export default router;
