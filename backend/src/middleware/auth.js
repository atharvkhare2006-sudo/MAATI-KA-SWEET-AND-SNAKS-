import jwt from 'jsonwebtoken';
import { pool } from '../config/db.js';
import { env } from '../config/env.js';

export function signToken(user) {
  return jwt.sign(
    {
      id: user.id,
      email: user.email,
      role: user.role,
      name: user.name,
    },
    env.jwt.secret,
    { algorithm: 'HS256', expiresIn: env.jwt.expiresIn }
  );
}

export async function requireAuth(req, res, next) {
  const authHeader = req.headers.authorization || '';
  if (!authHeader.startsWith('Bearer ')) {
    return res.status(401).json({ error: 'Authentication required. Please sign in.' });
  }

  const token = authHeader.slice(7).trim();
  try {
    const payload = jwt.verify(token, env.jwt.secret, { algorithms: ['HS256'] });
    const [rows] = await pool.query('SELECT id, name, email, phone, role FROM users WHERE id = ?', [
      payload.id,
    ]);
    if (rows.length === 0) {
      return res.status(401).json({ error: 'Account no longer exists. Please sign in again.' });
    }
    req.user = rows[0];
    return next();
  } catch {
    return res.status(401).json({ error: 'Session expired or invalid token. Please sign in again.' });
  }
}

export async function optionalAuth(req, _res, next) {
  const authHeader = req.headers.authorization || '';
  if (authHeader.startsWith('Bearer ')) {
    const token = authHeader.slice(7).trim();
    try {
      const payload = jwt.verify(token, env.jwt.secret, { algorithms: ['HS256'] });
      const [rows] = await pool.query('SELECT id, name, email, phone, role FROM users WHERE id = ?', [
        payload.id,
      ]);
      if (rows.length > 0) {
        req.user = rows[0];
      }
    } catch {
      // Ignore invalid optional token
    }
  }
  return next();
}

export function requireAdmin(req, res, next) {
  if (!req.user || req.user.role !== 'admin') {
    return res.status(403).json({ error: 'Admin access required.' });
  }
  return next();
}
