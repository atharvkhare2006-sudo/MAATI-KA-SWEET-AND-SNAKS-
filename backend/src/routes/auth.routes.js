import { Router } from 'express';
import bcrypt from 'bcryptjs';
import { pool } from '../config/db.js';
import { requireAuth, signToken } from '../middleware/auth.js';
import { asyncHandler, HttpError } from '../middleware/errorHandler.js';

const router = Router();

function sanitizeUser(row) {
  return {
    id: row.id,
    name: row.name,
    email: row.email,
    phone: row.phone,
    role: row.role,
    createdAt: row.created_at,
  };
}

router.post(
  '/signup',
  asyncHandler(async (req, res) => {
    const name = String(req.body.name || '').trim();
    const email = String(req.body.email || '').trim().toLowerCase();
    const phone = String(req.body.phone || '').trim();
    const password = String(req.body.password || '');

    if (!name || name.length < 2) {
      throw new HttpError(400, 'Please enter your full name (at least 2 characters).');
    }
    if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      throw new HttpError(400, 'Please enter a valid email address.');
    }
    if (!phone || !/^[0-9+\-\s]{8,15}$/.test(phone)) {
      throw new HttpError(400, 'Please enter a valid phone number.');
    }
    if (!password || password.length < 6) {
      throw new HttpError(400, 'Password must be at least 6 characters long.');
    }

    const [existing] = await pool.query('SELECT id FROM users WHERE email = ?', [email]);
    if (existing.length > 0) {
      throw new HttpError(409, 'An account with this email already exists.');
    }

    const passwordHash = await bcrypt.hash(password, 10);
    const [result] = await pool.query(
      'INSERT INTO users (name, email, phone, password_hash, role) VALUES (?, ?, ?, ?, ?)',
      [name, email, phone, passwordHash, 'customer']
    );

    const [rows] = await pool.query('SELECT * FROM users WHERE id = ?', [result.insertId]);
    const user = sanitizeUser(rows[0]);
    const token = signToken(user);

    res.status(201).json({ token, user });
  })
);

router.post(
  '/login',
  asyncHandler(async (req, res) => {
    const email = String(req.body.email || '').trim().toLowerCase();
    const password = String(req.body.password || '');

    if (!email || !password) {
      throw new HttpError(400, 'Email and password are required.');
    }

    const [rows] = await pool.query('SELECT * FROM users WHERE email = ?', [email]);
    if (rows.length === 0) {
      throw new HttpError(401, 'Invalid email or password.');
    }

    const userRow = rows[0];
    const matches = await bcrypt.compare(password, userRow.password_hash);
    if (!matches) {
      throw new HttpError(401, 'Invalid email or password.');
    }

    const user = sanitizeUser(userRow);
    const token = signToken(user);

    res.json({ token, user });
  })
);

router.post(
  '/admin-login',
  asyncHandler(async (req, res) => {
    const email = String(req.body.email || '').trim().toLowerCase();
    const password = String(req.body.password || '');

    if (!email || !password) {
      throw new HttpError(400, 'Admin email and password are required.');
    }

    const [rows] = await pool.query('SELECT * FROM users WHERE email = ?', [email]);
    if (rows.length === 0) {
      throw new HttpError(401, 'Invalid admin credentials.');
    }

    const userRow = rows[0];
    const matches = await bcrypt.compare(password, userRow.password_hash);
    if (!matches) {
      throw new HttpError(401, 'Invalid admin credentials.');
    }

    if (userRow.role !== 'admin') {
      throw new HttpError(403, 'This account does not have admin privileges.');
    }

    const user = sanitizeUser(userRow);
    const token = signToken(user);

    res.json({ token, user });
  })
);

router.get(
  '/me',
  requireAuth,
  asyncHandler(async (req, res) => {
    const [rows] = await pool.query('SELECT * FROM users WHERE id = ?', [req.user.id]);
    if (rows.length === 0) {
      throw new HttpError(404, 'User not found.');
    }
    res.json({ user: sanitizeUser(rows[0]) });
  })
);

export default router;
