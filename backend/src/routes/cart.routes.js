import { Router } from 'express';
import { pool } from '../config/db.js';
import { requireAuth } from '../middleware/auth.js';
import { asyncHandler, HttpError } from '../middleware/errorHandler.js';
import { calculateDeliveryFee } from '../utils/helpers.js';

const router = Router();

async function getFormattedCart(userId) {
  const [items] = await pool.query(
    `SELECT ci.id, ci.product_id, ci.quantity,
            p.name, p.slug, p.price, p.compare_at_price, p.weight, p.image_url, p.stock, p.is_available,
            c.name AS category_name
     FROM cart ci
     JOIN products p ON p.id = ci.product_id
     JOIN categories c ON c.id = p.category_id
     WHERE ci.user_id = ?
     ORDER BY ci.created_at ASC`,
    [userId]
  );

  const subtotal = items.reduce((sum, item) => sum + Number(item.price) * item.quantity, 0);
  const deliveryFee = items.length > 0 ? calculateDeliveryFee(subtotal) : 0;
  const totalAmount = subtotal + deliveryFee;
  const itemCount = items.reduce((sum, item) => sum + item.quantity, 0);

  return {
    items: items.map((item) => ({
      ...item,
      lineTotal: Number((Number(item.price) * item.quantity).toFixed(2)),
    })),
    subtotal: Number(subtotal.toFixed(2)),
    deliveryFee: Number(deliveryFee.toFixed(2)),
    freeDeliveryThreshold: 499,
    totalAmount: Number(totalAmount.toFixed(2)),
    itemCount,
  };
}

router.use(requireAuth);

router.get(
  '/',
  asyncHandler(async (req, res) => {
    const cart = await getFormattedCart(req.user.id);
    res.json(cart);
  })
);

router.post(
  '/',
  asyncHandler(async (req, res) => {
    const productId = Number(req.body.productId || req.body.product_id);
    const quantity = Math.max(1, Number(req.body.quantity || 1));

    if (!productId) {
      throw new HttpError(400, 'Product ID is required.');
    }

    const [products] = await pool.query(
      'SELECT id, name, stock, is_available FROM products WHERE id = ?',
      [productId]
    );
    if (products.length === 0 || !products[0].is_available) {
      throw new HttpError(404, 'This item is currently unavailable.');
    }

    const product = products[0];
    const [existing] = await pool.query(
      'SELECT id, quantity FROM cart WHERE user_id = ? AND product_id = ?',
      [req.user.id, productId]
    );

    const newQuantity = existing.length > 0 ? existing[0].quantity + quantity : quantity;
    if (newQuantity > product.stock) {
      throw new HttpError(400, `Only ${product.stock} pack(s) of ${product.name} left in stock.`);
    }

    if (existing.length > 0) {
      await pool.query('UPDATE cart SET quantity = ? WHERE id = ?', [newQuantity, existing[0].id]);
    } else {
      await pool.query('INSERT INTO cart (user_id, product_id, quantity) VALUES (?, ?, ?)', [
        req.user.id,
        productId,
        newQuantity,
      ]);
    }

    const cart = await getFormattedCart(req.user.id);
    res.status(201).json(cart);
  })
);

router.post(
  '/sync',
  asyncHandler(async (req, res) => {
    const guestItems = Array.isArray(req.body.items) ? req.body.items : [];

    for (const entry of guestItems) {
      const productId = Number(entry.productId || entry.product_id);
      const qty = Math.max(1, Number(entry.quantity || 1));
      if (!productId) continue;

      const [products] = await pool.query(
        'SELECT id, stock, is_available FROM products WHERE id = ?',
        [productId]
      );
      if (products.length === 0 || !products[0].is_available || products[0].stock <= 0) continue;

      const [existing] = await pool.query(
        'SELECT id, quantity FROM cart WHERE user_id = ? AND product_id = ?',
        [req.user.id, productId]
      );

      const targetQty = Math.min(
        products[0].stock,
        existing.length > 0 ? existing[0].quantity + qty : qty
      );

      if (existing.length > 0) {
        await pool.query('UPDATE cart SET quantity = ? WHERE id = ?', [targetQty, existing[0].id]);
      } else {
        await pool.query('INSERT INTO cart (user_id, product_id, quantity) VALUES (?, ?, ?)', [
          req.user.id,
          productId,
          targetQty,
        ]);
      }
    }

    const cart = await getFormattedCart(req.user.id);
    res.json(cart);
  })
);

router.put(
  '/:itemId',
  asyncHandler(async (req, res) => {
    const itemId = Number(req.params.itemId);
    const quantity = Number(req.body.quantity);

    const [rows] = await pool.query(
      `SELECT ci.id, ci.product_id, p.name, p.stock
       FROM cart ci
       JOIN products p ON p.id = ci.product_id
       WHERE ci.id = ? AND ci.user_id = ?`,
      [itemId, req.user.id]
    );

    if (rows.length === 0) {
      throw new HttpError(404, 'Cart item not found.');
    }

    if (!Number.isFinite(quantity) || quantity <= 0) {
      await pool.query('DELETE FROM cart WHERE id = ? AND user_id = ?', [itemId, req.user.id]);
    } else {
      if (quantity > rows[0].stock) {
        throw new HttpError(400, `Only ${rows[0].stock} pack(s) of ${rows[0].name} available.`);
      }
      await pool.query('UPDATE cart SET quantity = ? WHERE id = ? AND user_id = ?', [
        Math.floor(quantity),
        itemId,
        req.user.id,
      ]);
    }

    const cart = await getFormattedCart(req.user.id);
    res.json(cart);
  })
);

router.delete(
  '/:itemId',
  asyncHandler(async (req, res) => {
    const itemId = Number(req.params.itemId);
    await pool.query('DELETE FROM cart WHERE id = ? AND user_id = ?', [itemId, req.user.id]);
    const cart = await getFormattedCart(req.user.id);
    res.json(cart);
  })
);

router.delete(
  '/',
  asyncHandler(async (req, res) => {
    await pool.query('DELETE FROM cart WHERE user_id = ?', [req.user.id]);
    const cart = await getFormattedCart(req.user.id);
    res.json(cart);
  })
);

export default router;
