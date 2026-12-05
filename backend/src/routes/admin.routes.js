import { Router } from 'express';
import { pool } from '../config/db.js';
import { requireAdmin, requireAuth } from '../middleware/auth.js';
import { asyncHandler, HttpError } from '../middleware/errorHandler.js';
import { ORDER_STATUSES, parsePositiveIntId } from '../utils/helpers.js';

const router = Router();

router.use(requireAuth, requireAdmin);

router.get(
  '/stats',
  asyncHandler(async (_req, res) => {
    const [[revenueStats]] = await pool.query(
      `SELECT
         COUNT(*) AS totalOrders,
         COALESCE(SUM(CASE WHEN status != 'CANCELLED' THEN total_amount ELSE 0 END), 0) AS totalRevenue,
         SUM(CASE WHEN status IN ('PLACED', 'CONFIRMED', 'PREPARING', 'OUT_FOR_DELIVERY') THEN 1 ELSE 0 END) AS activeOrders,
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

    if (orders.length === 0) {
      return res.json({ orders: [] });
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
      orders: orders.map((o) => ({
        ...o,
        items: itemMap.get(o.id) || [],
      })),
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

    await pool.query('UPDATE orders SET status = ?, payment_status = ? WHERE id = ?', [
      status,
      paymentStatus,
      id,
    ]);

    const [updatedRows] = await pool.query(
      `SELECT o.*, u.name AS customer_name, u.email AS customer_email
       FROM orders o
       JOIN users u ON u.id = o.user_id
       WHERE o.id = ?`,
      [id]
    );
    const [items] = await pool.query('SELECT * FROM order_items WHERE order_id = ?', [id]);

    res.json({ order: { ...updatedRows[0], items } });
  })
);

export default router;
