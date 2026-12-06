import { Router } from 'express';
import { pool } from '../config/db.js';
import { env } from '../config/env.js';
import { requireAdmin, requireAuth } from '../middleware/auth.js';
import { asyncHandler, HttpError } from '../middleware/errorHandler.js';
import {
  computeDynamicEta,
  computeGstBreakdown,
  generateInvoiceNumber,
  ORDER_STATUSES,
  parsePositiveIntId,
} from '../utils/helpers.js';

const router = Router();

router.use(requireAuth, requireAdmin);

async function getPendingWorkload() {
  const [[row]] = await pool.query(
    "SELECT COUNT(*) AS cnt FROM orders WHERE status IN ('PLACED', 'CONFIRMED', 'PREPARING')"
  );
  return computeDynamicEta(row.cnt);
}

router.get(
  '/stats',
  asyncHandler(async (_req, res) => {
    const [[revenueStats]] = await pool.query(
      `SELECT
         COUNT(*) AS totalOrders,
         COALESCE(SUM(CASE WHEN status != 'CANCELLED' THEN total_amount ELSE 0 END), 0) AS totalRevenue,
         SUM(CASE WHEN status IN ('PLACED', 'CONFIRMED', 'PREPARING', 'OUT_FOR_DELIVERY') THEN 1 ELSE 0 END) AS activeOrders,
         SUM(CASE WHEN status IN ('PLACED', 'CONFIRMED', 'PREPARING') THEN 1 ELSE 0 END) AS pendingKitchenOrders,
         SUM(CASE WHEN status = 'DELIVERED' THEN 1 ELSE 0 END) AS deliveredOrders
       FROM orders`
    );

    const [[productStats]] = await pool.query(
      `SELECT
         COUNT(*) AS totalProducts,
         SUM(CASE WHEN stock <= 10 THEN 1 ELSE 0 END) AS lowStockProducts
       FROM products`
    );

    const [[customerStats]] = await pool.query(
      `SELECT COUNT(*) AS totalCustomers FROM users WHERE role = 'customer'`
    );

    const workload = computeDynamicEta(revenueStats.pendingKitchenOrders || 0);

    const [recentOrders] = await pool.query(
      `SELECT o.*, u.email AS customer_email
       FROM orders o
       JOIN users u ON u.id = o.user_id
       ORDER BY o.created_at DESC, o.id DESC
       LIMIT 6`
    );

    res.json({
      stats: {
        ...revenueStats,
        ...productStats,
        ...customerStats,
        suggestedEtaMinutes: workload.estimatedMinutes,
        suggestedEtaText: workload.estimatedDeliveryText,
      },
      recentOrders,
    });
  })
);

router.get(
  '/orders',
  asyncHandler(async (req, res) => {
    const { status, search } = req.query;
    const conditions = [];
    const params = [];

    if (status && status !== 'ALL') {
      conditions.push('o.status = ?');
      params.push(status);
    }

    if (search && String(search).trim()) {
      const term = `%${String(search).trim()}%`;
      conditions.push('(o.order_number LIKE ? OR o.shipping_name LIKE ? OR o.shipping_phone LIKE ? OR u.email LIKE ?)');
      params.push(term, term, term, term);
    }

    const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';
    const [orders] = await pool.query(
      `SELECT o.*, u.name AS customer_name, u.email AS customer_email
       FROM orders o
       JOIN users u ON u.id = o.user_id
       ${whereClause}
       ORDER BY o.created_at DESC, o.id DESC`,
      params
    );

    const workload = await getPendingWorkload();

    if (orders.length === 0) {
      return res.json({ orders: [], workload });
    }

    const orderIds = orders.map((o) => o.id);
    const [items] = await pool.query('SELECT * FROM order_items WHERE order_id IN (?) ORDER BY id ASC', [
      orderIds,
    ]);
    const itemMap = new Map();
    for (const item of items) {
      if (!itemMap.has(item.order_id)) itemMap.set(item.order_id, []);
      itemMap.get(item.order_id).push(item);
    }

    return res.json({
      workload,
      storeMeta: {
        name: 'Maati Ka Sweets & Snacks',
        gstin: env.store.gstin,
        address: env.store.address,
      },
      orders: orders.map((o) => {
        const gst = computeGstBreakdown(o.subtotal, Number(o.gst_rate || 5));
        return {
          ...o,
          invoice_number: o.invoice_number || generateInvoiceNumber(o.order_number),
          taxable_amount: Number(o.taxable_amount || gst.taxableAmount),
          cgst_amount: Number(o.cgst_amount || gst.cgstAmount),
          sgst_amount: Number(o.sgst_amount || gst.sgstAmount),
          gst_rate: Number(o.gst_rate || 5),
          items: itemMap.get(o.id) || [],
        };
      }),
    });
  })
);

router.patch(
  '/orders/:id/status',
  asyncHandler(async (req, res) => {
    const id = parsePositiveIntId(req.params.id, 'order ID');
    const status = String(req.body.status || '').trim().toUpperCase();

    if (!ORDER_STATUSES.includes(status)) {
      throw new HttpError(400, `Invalid order status. Allowed: ${ORDER_STATUSES.join(', ')}`);
    }

    const [existing] = await pool.query('SELECT * FROM orders WHERE id = ?', [id]);
    if (existing.length === 0) {
      throw new HttpError(404, 'Order not found.');
    }

    const current = existing[0];
    let paymentStatus = current.payment_status;
    if (status === 'DELIVERED' && current.payment_method === 'COD') {
      paymentStatus = 'PAID';
    }

    const workload = await getPendingWorkload();
    let estimatedMinutes =
      req.body.estimatedMinutes !== undefined
        ? Math.max(5, Number(req.body.estimatedMinutes) || workload.estimatedMinutes)
        : current.estimated_minutes || workload.estimatedMinutes;
    let estimatedDeliveryText =
      req.body.estimatedDeliveryText !== undefined
        ? String(req.body.estimatedDeliveryText).trim().slice(0, 100)
        : current.estimated_delivery_text || workload.estimatedDeliveryText;

    if (status === 'CONFIRMED' && req.body.estimatedDeliveryText === undefined) {
      estimatedMinutes = workload.estimatedMinutes;
      estimatedDeliveryText = workload.estimatedDeliveryText;
    } else if (status === 'OUT_FOR_DELIVERY' && req.body.estimatedDeliveryText === undefined) {
      estimatedMinutes = 20;
      estimatedDeliveryText = '15-25 mins (Out for Delivery)';
    } else if (status === 'DELIVERED') {
      estimatedDeliveryText = 'Delivered';
    }

    await pool.query(
      'UPDATE orders SET status = ?, payment_status = ?, estimated_minutes = ?, estimated_delivery_text = ? WHERE id = ?',
      [status, paymentStatus, estimatedMinutes, estimatedDeliveryText, id]
    );

    const [updatedRows] = await pool.query(
      `SELECT o.*, u.name AS customer_name, u.email AS customer_email
       FROM orders o
       JOIN users u ON u.id = o.user_id
       WHERE o.id = ?`,
      [id]
    );
    const [items] = await pool.query('SELECT * FROM order_items WHERE order_id = ?', [id]);

    res.json({ order: { ...updatedRows[0], items }, workload });
  })
);

export default router;
