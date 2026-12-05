import { Router } from 'express';
import bcrypt from 'bcryptjs';
import { pool } from '../config/db.js';
import { requireAuth, signToken } from '../middleware/auth.js';
import { asyncHandler, HttpError } from '../middleware/errorHandler.js';

const router = Router();

// Constant-time dummy hash used when email does not exist to prevent timing-based user enumeration
const DUMMY_BCRYPT_HASH = '$2a$10$N9qo8uLOickgx2ZMRZoMyeIjZAgcfl7p92ldGxad68LJZdL17lhWy';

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
    if (
      typeof req.body.name !== 'string' ||
      typeof req.body.email !== 'string' ||
      typeof req.body.phone !== 'string' ||
      typeof req.body.password !== 'string'
    ) {
      throw new HttpError(400, 'Invalid field types provided.');
    }

    const name = req.body.name.trim();
    const email = req.body.email.trim().toLowerCase();
    const phone = req.body.phone.trim();
    const password = req.body.password;

    if (!name || name.length < 2 || name.length > 120) {
      throw new HttpError(400, 'Please enter your full name (2 to 120 characters).');
    }
    if (!email || email.length > 160 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      throw new HttpError(400, 'Please enter a valid email address.');
    }
    if (!phone || !/^[0-9+\-\s]{8,15}$/.test(phone)) {
      throw new HttpError(400, 'Please enter a valid phone number.');
    }
    if (!password || password.length < 6 || password.length > 128) {
      throw new HttpError(400, 'Password must be between 6 and 128 characters.');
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
    if (typeof req.body.email !== 'string' || typeof req.body.password !== 'string') {
      throw new HttpError(400, 'Email and password are required.');
    }
    const email = req.body.email.trim().toLowerCase();
    const password = req.body.password;

    if (!email || !password || password.length > 128) {
      throw new HttpError(400, 'Email and password are required.');
    }

    const [rows] = await pool.query('SELECT * FROM users WHERE email = ?', [email]);
    const userRow = rows[0] || null;
    const matches = await bcrypt.compare(password, userRow ? userRow.password_hash : DUMMY_BCRYPT_HASH);
    if (!userRow || !matches) {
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
    if (typeof req.body.email !== 'string' || typeof req.body.password !== 'string') {
      throw new HttpError(400, 'Admin email and password are required.');
    }
    const email = req.body.email.trim().toLowerCase();
    const password = req.body.password;

    if (!email || !password || password.length > 128) {
      throw new HttpError(400, 'Admin email and password are required.');
    }

    const [rows] = await pool.query('SELECT * FROM users WHERE email = ?', [email]);
    const userRow = rows[0] || null;
    const matches = await bcrypt.compare(password, userRow ? userRow.password_hash : DUMMY_BCRYPT_HASH);
    if (!userRow || !matches) {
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
