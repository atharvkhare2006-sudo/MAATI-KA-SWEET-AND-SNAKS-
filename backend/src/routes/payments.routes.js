import crypto from 'node:crypto';
import { Router } from 'express';
import QRCode from 'qrcode';
import Razorpay from 'razorpay';
import { pool } from '../config/db.js';
import { env } from '../config/env.js';
import { requireAuth } from '../middleware/auth.js';
import { asyncHandler, HttpError } from '../middleware/errorHandler.js';
import { calculateDeliveryFee, safeTimingEqualHex } from '../utils/helpers.js';

const router = Router();

export function createSandboxSignature(userId, orderId, amountInPaise) {
  return crypto
    .createHmac('sha256', env.jwt.secret)
    .update(`sandbox:${userId}:${orderId}:${amountInPaise}`)
    .digest('hex');
}

export function verifySandboxSignature(userId, orderId, amountInPaise, signature) {
  const expected = createSandboxSignature(userId, orderId, amountInPaise);
  return safeTimingEqualHex(expected, String(signature || ''));
}

function getRazorpayClient() {
  if (!env.razorpay.keyId || !env.razorpay.keySecret) {
    return null;
  }
  return new Razorpay({
    key_id: env.razorpay.keyId,
    key_secret: env.razorpay.keySecret,
  });
}

async function computeAuthoritativeCartTotal(userId) {
  const [cartRows] = await pool.query(
    `SELECT ci.quantity, p.price, p.name, p.stock, p.is_available
     FROM cart ci
     JOIN products p ON p.id = ci.product_id
     WHERE ci.user_id = ?`,
    [userId]
  );

  if (cartRows.length === 0) {
    throw new HttpError(400, 'Your cart is empty.');
  }

  const subtotal = cartRows.reduce((sum, item) => sum + Number(item.price) * item.quantity, 0);
  const deliveryFee = calculateDeliveryFee(subtotal);
  const totalAmount = Number((subtotal + deliveryFee).toFixed(2));
  const amountInPaise = Math.round(totalAmount * 100);

  return { subtotal, deliveryFee, totalAmount, amountInPaise };
}

router.get('/config', (_req, res) => {
  const configured = Boolean(env.razorpay.keyId && env.razorpay.keySecret);
  res.json({
    codEnabled: true,
    upiQrEnabled: true,
    merchantUpiId: env.upi.merchantId,
    razorpayConfigured: configured,
    razorpayKeyId: configured ? env.razorpay.keyId : null,
    mode: configured ? 'razorpay' : env.nodeEnv === 'production' ? 'disabled' : 'sandbox_demo',
  });
});

router.post(
  '/upi/create-qr',
  requireAuth,
  asyncHandler(async (req, res) => {
    const { subtotal, deliveryFee, totalAmount, amountInPaise } = await computeAuthoritativeCartTotal(
      req.user.id
    );

    const referenceId = `MKUPI${Date.now()}${crypto.randomBytes(2).toString('hex').toUpperCase()}`;
    const exactAmountStr = totalAmount.toFixed(2);

    const params = new URLSearchParams({
      pa: env.upi.merchantId,
      pn: env.upi.merchantName,
      tr: referenceId,
      tn: `Maati Ka Order ${referenceId}`,
      am: exactAmountStr,
      cu: 'INR',
    });

    const upiUri = `upi://pay?${params.toString()}`;
    const qrDataUrl = await QRCode.toDataURL(upiUri, {
      width: 280,
      margin: 2,
      color: {
        dark: '#1E1713',
        light: '#FFFFFF',
      },
    });

    const upiProofToken = createSandboxSignature(req.user.id, referenceId, amountInPaise);

    res.json({
      referenceId,
      subtotal,
      deliveryFee,
      amount: totalAmount,
      amountInPaise,
      merchantUpiId: env.upi.merchantId,
      merchantName: env.upi.merchantName,
      upiUri,
      qrDataUrl,
      upiProofToken,
    });
  })
);

router.post(
  '/razorpay/create-order',
  requireAuth,
  asyncHandler(async (req, res) => {
    const { amountInPaise } = await computeAuthoritativeCartTotal(req.user.id);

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

    if (env.nodeEnv === 'production') {
      throw new HttpError(503, 'Online payments are not configured on this server.');
    }

    const demoOrderId = `order_demo_${Date.now()}_${crypto.randomBytes(3).toString('hex')}`;
    const sandboxToken = createSandboxSignature(req.user.id, demoOrderId, amountInPaise);

    return res.json({
      simulated: true,
      keyId: 'rzp_test_sandbox_demo',
      orderId: demoOrderId,
      amount: amountInPaise,
      currency: 'INR',
      sandboxToken,
    });
  })
);

router.post(
  '/razorpay/verify',
  requireAuth,
  asyncHandler(async (req, res) => {
    const { razorpay_order_id, razorpay_payment_id, razorpay_signature, sandboxToken } = req.body;

    if (!razorpay_order_id || !razorpay_payment_id) {
      throw new HttpError(400, 'Missing Razorpay payment details.');
    }

    const configured = Boolean(env.razorpay.keyId && env.razorpay.keySecret);
    if (configured) {
      const generatedSignature = crypto
        .createHmac('sha256', env.razorpay.keySecret)
        .update(`${razorpay_order_id}|${razorpay_payment_id}`)
        .digest('hex');

      if (!safeTimingEqualHex(generatedSignature, String(razorpay_signature || ''))) {
        throw new HttpError(400, 'Payment signature verification failed.');
      }
      return res.json({ verified: true, mode: 'razorpay' });
    }

    if (env.nodeEnv === 'production') {
      throw new HttpError(503, 'Online payment verification unavailable.');
    }

    const { amountInPaise } = await computeAuthoritativeCartTotal(req.user.id);
    if (!verifySandboxSignature(req.user.id, razorpay_order_id, amountInPaise, sandboxToken)) {
      throw new HttpError(403, 'Invalid or expired sandbox payment proof.');
    }

    return res.json({ verified: true, mode: 'sandbox_demo' });
  })
);

export default router;
