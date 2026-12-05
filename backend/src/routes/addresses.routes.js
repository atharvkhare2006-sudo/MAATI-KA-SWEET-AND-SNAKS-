import { Router } from 'express';
import { pool } from '../config/db.js';
import { requireAuth } from '../middleware/auth.js';
import { asyncHandler, HttpError } from '../middleware/errorHandler.js';
import { parsePositiveIntId } from '../utils/helpers.js';

const router = Router();

router.use(requireAuth);

router.get(
  '/',
  asyncHandler(async (req, res) => {
    const [rows] = await pool.query(
      'SELECT * FROM addresses WHERE user_id = ? ORDER BY is_default DESC, id DESC',
      [req.user.id]
    );
    res.json({ addresses: rows });
  })
);

router.post(
  '/',
  asyncHandler(async (req, res) => {
    const label = String(req.body.label || 'Home').trim();
    const fullName = String(req.body.full_name || req.body.fullName || '').trim();
    const phone = String(req.body.phone || '').trim();
    const street = String(req.body.street || '').trim();
    const landmark = String(req.body.landmark || '').trim() || null;
    const city = String(req.body.city || '').trim();
    const state = String(req.body.state || '').trim();
    const pincode = String(req.body.pincode || '').trim();
    const isDefault = req.body.is_default || req.body.isDefault ? 1 : 0;

    if (!fullName || !phone || !street || !city || !state || !/^\d{6}$/.test(pincode)) {
      throw new HttpError(400, 'Full name, phone, street, city, state, and a 6-digit pincode are required.');
    }

    const conn = await pool.getConnection();
    try {
      await conn.beginTransaction();
      if (isDefault) {
        await conn.query('UPDATE addresses SET is_default = 0 WHERE user_id = ?', [req.user.id]);
      }

      const [existingCount] = await conn.query(
        'SELECT COUNT(*) AS cnt FROM addresses WHERE user_id = ?',
        [req.user.id]
      );
      const effectiveDefault = existingCount[0].cnt === 0 ? 1 : isDefault;

      const [result] = await conn.query(
        `INSERT INTO addresses (user_id, label, full_name, phone, street, landmark, city, state, pincode, is_default)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [req.user.id, label, fullName, phone, street, landmark, city, state, pincode, effectiveDefault]
      );
      await conn.commit();

      const [rows] = await pool.query('SELECT * FROM addresses WHERE id = ?', [result.insertId]);
      res.status(201).json({ address: rows[0] });
    } catch (error) {
      await conn.rollback();
      throw error;
    } finally {
      conn.release();
    }
  })
);

router.put(
  '/:id',
  asyncHandler(async (req, res) => {
    const id = parsePositiveIntId(req.params.id, 'address ID');
    const [rows] = await pool.query('SELECT * FROM addresses WHERE id = ? AND user_id = ?', [
      id,
      req.user.id,
    ]);
    if (rows.length === 0) {
      throw new HttpError(404, 'Address not found.');
    }

    const cur = rows[0];
    const nextName = String(req.body.full_name ?? cur.full_name).trim();
    const nextPhone = String(req.body.phone ?? cur.phone).trim();
    const nextStreet = String(req.body.street ?? cur.street).trim();
    const nextCity = String(req.body.city ?? cur.city).trim();
    const nextState = String(req.body.state ?? cur.state).trim();
    const nextPin = String(req.body.pincode ?? cur.pincode).trim();
    if (!nextName || !nextPhone || !nextStreet || !nextCity || !nextState || !/^\d{6}$/.test(nextPin)) {
      throw new HttpError(400, 'Valid address fields and 6-digit pincode are required.');
    }
    const isDefault = req.body.is_default !== undefined ? (req.body.is_default ? 1 : 0) : cur.is_default;

    const conn = await pool.getConnection();
    try {
      await conn.beginTransaction();
      if (isDefault) {
        await conn.query('UPDATE addresses SET is_default = 0 WHERE user_id = ?', [req.user.id]);
      }

      await conn.query(
        `UPDATE addresses
         SET label = ?, full_name = ?, phone = ?, street = ?, landmark = ?, city = ?, state = ?, pincode = ?, is_default = ?
         WHERE id = ? AND user_id = ?`,
        [
          req.body.label ?? cur.label,
          req.body.full_name ?? cur.full_name,
          req.body.phone ?? cur.phone,
          req.body.street ?? cur.street,
          req.body.landmark !== undefined ? req.body.landmark : cur.landmark,
          req.body.city ?? cur.city,
          req.body.state ?? cur.state,
          req.body.pincode ?? cur.pincode,
          isDefault,
          id,
          req.user.id,
        ]
      );
      await conn.commit();
    } catch (error) {
      await conn.rollback();
      throw error;
    } finally {
      conn.release();
    }

    const [updated] = await pool.query('SELECT * FROM addresses WHERE id = ?', [id]);
    res.json({ address: updated[0] });
  })
);

router.delete(
  '/:id',
  asyncHandler(async (req, res) => {
    const id = parsePositiveIntId(req.params.id, 'address ID');
    const [result] = await pool.query('DELETE FROM addresses WHERE id = ? AND user_id = ?', [
      id,
      req.user.id,
    ]);
    if (result.affectedRows === 0) {
      throw new HttpError(404, 'Address not found.');
    }
    res.json({ message: 'Address removed.' });
  })
);

export default router;
