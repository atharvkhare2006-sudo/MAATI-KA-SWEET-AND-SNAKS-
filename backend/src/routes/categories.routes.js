import { Router } from 'express';
import { pool } from '../config/db.js';
import { requireAdmin, requireAuth } from '../middleware/auth.js';
import { asyncHandler, HttpError } from '../middleware/errorHandler.js';
import { parsePositiveIntId, slugify } from '../utils/helpers.js';

const router = Router();

router.get(
  '/',
  asyncHandler(async (_req, res) => {
    const [rows] = await pool.query(
      `SELECT c.*, COUNT(p.id) AS product_count
       FROM categories c
       LEFT JOIN products p ON p.category_id = c.id AND p.is_available = 1
       GROUP BY c.id
       ORDER BY c.display_order ASC, c.id ASC`
    );
    res.json({ categories: rows });
  })
);

router.post(
  '/',
  requireAuth,
  requireAdmin,
  asyncHandler(async (req, res) => {
    const name = String(req.body.name || '').trim();
    const description = String(req.body.description || '').trim();
    const imageUrl = String(req.body.image_url || '').trim() || null;
    const displayOrder = Number(req.body.display_order || 0);

    if (!name) {
      throw new HttpError(400, 'Category name is required.');
    }

    const slug = slugify(req.body.slug || name);
    const [existing] = await pool.query('SELECT id FROM categories WHERE slug = ?', [slug]);
    if (existing.length > 0) {
      throw new HttpError(409, 'A category with this slug already exists.');
    }

    const [result] = await pool.query(
      'INSERT INTO categories (name, slug, description, image_url, display_order) VALUES (?, ?, ?, ?, ?)',
      [name, slug, description || null, imageUrl, displayOrder]
    );
    const [rows] = await pool.query('SELECT * FROM categories WHERE id = ?', [result.insertId]);
    res.status(201).json({ category: rows[0] });
  })
);

router.put(
  '/:id',
  requireAuth,
  requireAdmin,
  asyncHandler(async (req, res) => {
    const id = parsePositiveIntId(req.params.id, 'category ID');
    const [existing] = await pool.query('SELECT * FROM categories WHERE id = ?', [id]);
    if (existing.length === 0) {
      throw new HttpError(404, 'Category not found.');
    }

    const current = existing[0];
    const name = req.body.name !== undefined ? String(req.body.name).trim() : current.name;
    const slug = req.body.slug !== undefined ? slugify(req.body.slug) : current.slug;
    const description =
      req.body.description !== undefined ? String(req.body.description).trim() : current.description;
    const imageUrl =
      req.body.image_url !== undefined ? String(req.body.image_url).trim() : current.image_url;
    const displayOrder =
      req.body.display_order !== undefined ? Number(req.body.display_order) : current.display_order;

    await pool.query(
      'UPDATE categories SET name = ?, slug = ?, description = ?, image_url = ?, display_order = ? WHERE id = ?',
      [name, slug, description, imageUrl, displayOrder, id]
    );
    const [rows] = await pool.query('SELECT * FROM categories WHERE id = ?', [id]);
    res.json({ category: rows[0] });
  })
);

router.delete(
  '/:id',
  requireAuth,
  requireAdmin,
  asyncHandler(async (req, res) => {
    const id = parsePositiveIntId(req.params.id, 'category ID');
    const [products] = await pool.query('SELECT COUNT(*) AS cnt FROM products WHERE category_id = ?', [id]);
    if (products[0].cnt > 0) {
      throw new HttpError(
        409,
        'Cannot delete category that still contains products. Reassign or remove its products first.'
      );
    }

    const [result] = await pool.query('DELETE FROM categories WHERE id = ?', [id]);
    if (result.affectedRows === 0) {
      throw new HttpError(404, 'Category not found.');
    }
    res.json({ message: 'Category deleted.' });
  })
);

export default router;
