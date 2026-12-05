import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { Router } from 'express';
import multer from 'multer';
import { pool } from '../config/db.js';
import { optionalAuth, requireAdmin, requireAuth } from '../middleware/auth.js';
import { asyncHandler, HttpError } from '../middleware/errorHandler.js';
import { hasValidImageMagicBytes, isSafeImageUrl, parsePositiveIntId, slugify } from '../utils/helpers.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const uploadsDir = path.resolve(__dirname, '../../public/images/uploads');
fs.mkdirSync(uploadsDir, { recursive: true });

const ALLOWED_IMAGE_MIME = new Set(['image/jpeg', 'image/png', 'image/webp']);
const ALLOWED_IMAGE_EXT = new Set(['.jpg', '.jpeg', '.png', '.webp']);

const storage = multer.diskStorage({
  destination: (_req, _file, cb) => cb(null, uploadsDir),
  filename: (_req, file, cb) => {
    const rawExt = path.extname(file.originalname || '').toLowerCase();
    const ext = ALLOWED_IMAGE_EXT.has(rawExt) ? rawExt : '.jpg';
    const base = slugify(path.basename(file.originalname || 'item', rawExt)) || 'item';
    cb(null, `${base}-${Date.now()}${ext}`);
  },
});

const upload = multer({
  storage,
  limits: { fileSize: 5 * 1024 * 1024 },
  fileFilter: (_req, file, cb) => {
    const ext = path.extname(file.originalname || '').toLowerCase();
    if (!ALLOWED_IMAGE_MIME.has(file.mimetype) || !ALLOWED_IMAGE_EXT.has(ext)) {
      return cb(new HttpError(400, 'Only JPG, PNG, and WebP images are allowed.'));
    }
    return cb(null, true);
  },
});

const router = Router();

router.get(
  '/',
  optionalAuth,
  asyncHandler(async (req, res) => {
    const { category, search, featured, sort, includeUnavailable } = req.query;
    const isAdmin = req.user?.role === 'admin';

    const conditions = [];
    const params = [];

    if (!(isAdmin && includeUnavailable === 'true')) {
      conditions.push('p.is_available = 1');
    }

    if (category && category !== 'all') {
      if (/^\d+$/.test(String(category))) {
        conditions.push('p.category_id = ?');
        params.push(Number(category));
      } else {
        conditions.push('c.slug = ?');
        params.push(String(category));
      }
    }

    if (featured === 'true') {
      conditions.push('p.is_featured = 1');
    }

    if (search && String(search).trim()) {
      const term = `%${String(search).trim()}%`;
      conditions.push('(p.name LIKE ? OR p.description LIKE ? OR p.ingredients LIKE ? OR c.name LIKE ?)');
      params.push(term, term, term, term);
    }

    const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';

    let orderBy = 'p.is_featured DESC, p.id ASC';
    if (sort === 'price_asc') orderBy = 'p.price ASC';
    if (sort === 'price_desc') orderBy = 'p.price DESC';
    if (sort === 'newest') orderBy = 'p.created_at DESC, p.id DESC';

    const [rows] = await pool.query(
      `SELECT p.*, c.name AS category_name, c.slug AS category_slug
       FROM products p
       JOIN categories c ON c.id = p.category_id
       ${whereClause}
       ORDER BY ${orderBy}`,
      params
    );

    res.json({ products: rows });
  })
);

router.get(
  '/:idOrSlug',
  optionalAuth,
  asyncHandler(async (req, res) => {
    const key = req.params.idOrSlug;
    const isNumeric = /^\d+$/.test(key);

    const [rows] = await pool.query(
      `SELECT p.*, c.name AS category_name, c.slug AS category_slug
       FROM products p
       JOIN categories c ON c.id = p.category_id
       WHERE ${isNumeric ? 'p.id = ?' : 'p.slug = ?'}`,
      [isNumeric ? Number(key) : key]
    );

    if (rows.length === 0) {
      throw new HttpError(404, 'Product not found.');
    }

    const product = rows[0];
    const [related] = await pool.query(
      `SELECT p.*, c.name AS category_name, c.slug AS category_slug
       FROM products p
       JOIN categories c ON c.id = p.category_id
       WHERE p.category_id = ? AND p.id != ? AND p.is_available = 1
       ORDER BY p.is_featured DESC, p.id ASC
       LIMIT 4`,
      [product.category_id, product.id]
    );

    res.json({ product, related });
  })
);

router.post(
  '/upload-image',
  requireAuth,
  requireAdmin,
  upload.single('image'),
  asyncHandler(async (req, res) => {
    if (!req.file) {
      throw new HttpError(400, 'Please choose an image file to upload.');
    }
    const headerBuf = fs.readFileSync(req.file.path).subarray(0, 12);
    if (!hasValidImageMagicBytes(headerBuf)) {
      fs.unlinkSync(req.file.path);
      throw new HttpError(400, 'Uploaded file content does not match a valid JPG, PNG, or WebP image.');
    }
    res.status(201).json({ imageUrl: `/images/uploads/${req.file.filename}` });
  })
);

router.post(
  '/',
  requireAuth,
  requireAdmin,
  asyncHandler(async (req, res) => {
    const name = String(req.body.name || '').trim();
    const categoryId = Number(req.body.category_id);
    const description = String(req.body.description || '').trim();
    const price = Number(req.body.price);
    const compareAtPrice =
      req.body.compare_at_price !== undefined && req.body.compare_at_price !== '' && req.body.compare_at_price !== null
        ? Number(req.body.compare_at_price)
        : null;
    const weight = String(req.body.weight || '').trim();
    const stock = Number(req.body.stock ?? 50);
    const imageUrl = String(req.body.image_url || '').trim() || '/images/modak.jpg';
    const badge = String(req.body.badge || '').trim() || null;
    const shelfLife = String(req.body.shelf_life || '').trim() || null;
    const ingredients = String(req.body.ingredients || '').trim() || null;
    const isFeatured = req.body.is_featured ? 1 : 0;
    const isAvailable = req.body.is_available === false || req.body.is_available === 0 ? 0 : 1;

    if (!name || !categoryId || !description || !Number.isFinite(price) || price <= 0 || !weight) {
      throw new HttpError(400, 'Name, category, description, valid price, and weight are required.');
    }
    if (compareAtPrice !== null && (!Number.isFinite(compareAtPrice) || compareAtPrice <= 0)) {
      throw new HttpError(400, 'Compare-at price must be a positive number.');
    }
    if (!Number.isInteger(stock) || stock < 0) {
      throw new HttpError(400, 'Stock must be a non-negative integer.');
    }
    if (!isSafeImageUrl(imageUrl)) {
      throw new HttpError(400, 'Image URL must be a safe /images/ path or HTTP(S) URL.');
    }

    const [catRows] = await pool.query('SELECT id FROM categories WHERE id = ?', [categoryId]);
    if (catRows.length === 0) {
      throw new HttpError(400, 'Selected category does not exist.');
    }

    let slug = slugify(req.body.slug || name);
    const [existingSlug] = await pool.query('SELECT id FROM products WHERE slug = ?', [slug]);
    if (existingSlug.length > 0) {
      slug = `${slug}-${Date.now().toString().slice(-4)}`;
    }

    const [result] = await pool.query(
      `INSERT INTO products
       (category_id, name, slug, description, price, compare_at_price, weight, stock, image_url, badge, shelf_life, ingredients, is_featured, is_available)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        categoryId,
        name,
        slug,
        description,
        price,
        compareAtPrice,
        weight,
        stock,
        imageUrl,
        badge,
        shelfLife,
        ingredients,
        isFeatured,
        isAvailable,
      ]
    );

    const [rows] = await pool.query(
      `SELECT p.*, c.name AS category_name, c.slug AS category_slug
       FROM products p
       JOIN categories c ON c.id = p.category_id
       WHERE p.id = ?`,
      [result.insertId]
    );

    res.status(201).json({ product: rows[0] });
  })
);

router.put(
  '/:id',
  requireAuth,
  requireAdmin,
  asyncHandler(async (req, res) => {
    const id = parsePositiveIntId(req.params.id, 'product ID');
    const [existing] = await pool.query('SELECT * FROM products WHERE id = ?', [id]);
    if (existing.length === 0) {
      throw new HttpError(404, 'Product not found.');
    }

    const cur = existing[0];
    const name = req.body.name !== undefined ? String(req.body.name).trim() : cur.name;
    const categoryId = req.body.category_id !== undefined ? Number(req.body.category_id) : cur.category_id;
    const description =
      req.body.description !== undefined ? String(req.body.description).trim() : cur.description;
    const price = req.body.price !== undefined ? Number(req.body.price) : cur.price;
    const compareAtPrice =
      req.body.compare_at_price !== undefined
        ? req.body.compare_at_price === '' || req.body.compare_at_price === null
          ? null
          : Number(req.body.compare_at_price)
        : cur.compare_at_price;
    const weight = req.body.weight !== undefined ? String(req.body.weight).trim() : cur.weight;
    const stock = req.body.stock !== undefined ? Number(req.body.stock) : cur.stock;
    const imageUrl = req.body.image_url !== undefined ? String(req.body.image_url).trim() : cur.image_url;

    if (!name || !description || !Number.isFinite(price) || price <= 0 || !weight) {
      throw new HttpError(400, 'Invalid product details.');
    }
    if (compareAtPrice !== null && (!Number.isFinite(compareAtPrice) || compareAtPrice <= 0)) {
      throw new HttpError(400, 'Compare-at price must be a positive number.');
    }
    if (!Number.isInteger(stock) || stock < 0) {
      throw new HttpError(400, 'Stock must be a non-negative integer.');
    }
    if (!isSafeImageUrl(imageUrl)) {
      throw new HttpError(400, 'Image URL must be a safe /images/ path or HTTP(S) URL.');
    }
    if (categoryId !== cur.category_id) {
      const [catRows] = await pool.query('SELECT id FROM categories WHERE id = ?', [categoryId]);
      if (catRows.length === 0) {
        throw new HttpError(400, 'Selected category does not exist.');
      }
    }
    const badge = req.body.badge !== undefined ? String(req.body.badge).trim() || null : cur.badge;
    const shelfLife =
      req.body.shelf_life !== undefined ? String(req.body.shelf_life).trim() || null : cur.shelf_life;
    const ingredients =
      req.body.ingredients !== undefined ? String(req.body.ingredients).trim() || null : cur.ingredients;
    const isFeatured =
      req.body.is_featured !== undefined ? (req.body.is_featured ? 1 : 0) : cur.is_featured;
    const isAvailable =
      req.body.is_available !== undefined ? (req.body.is_available ? 1 : 0) : cur.is_available;

    await pool.query(
      `UPDATE products
       SET category_id = ?, name = ?, description = ?, price = ?, compare_at_price = ?,
           weight = ?, stock = ?, image_url = ?, badge = ?, shelf_life = ?, ingredients = ?,
           is_featured = ?, is_available = ?
       WHERE id = ?`,
      [
        categoryId,
        name,
        description,
        price,
        compareAtPrice,
        weight,
        stock,
        imageUrl,
        badge,
        shelfLife,
        ingredients,
        isFeatured,
        isAvailable,
        id,
      ]
    );

    const [rows] = await pool.query(
      `SELECT p.*, c.name AS category_name, c.slug AS category_slug
       FROM products p
       JOIN categories c ON c.id = p.category_id
       WHERE p.id = ?`,
      [id]
    );

    res.json({ product: rows[0] });
  })
);

router.delete(
  '/:id',
  requireAuth,
  requireAdmin,
  asyncHandler(async (req, res) => {
    const id = parsePositiveIntId(req.params.id, 'product ID');
    const [result] = await pool.query('DELETE FROM products WHERE id = ?', [id]);
    if (result.affectedRows === 0) {
      throw new HttpError(404, 'Product not found.');
    }
    res.json({ message: 'Product deleted successfully.' });
  })
);

export default router;
