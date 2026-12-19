const jwt = require('jsonwebtoken');
const db = require('../db');

const isProduction = process.env.NODE_ENV === 'production' || !!process.env.VERCEL;

/**
 * Retrieves JWT signing secret.
 * Strictly requires process.env.JWT_SECRET in production with no hardcoded fallback.
 */
function getJwtSecret() {
  if (process.env.JWT_SECRET) {
    return process.env.JWT_SECRET;
  }
  if (isProduction) {
    console.error('FATAL CONFIGURATION ERROR: JWT_SECRET environment variable is missing in production!');
    const err = new Error(
      'JWT_SECRET environment variable is missing in production. Add JWT_SECRET in Vercel Project Settings > Environment Variables, then redeploy.'
    );
    err.status = 500;
    throw err;
  }
  return 'egg-trade-secret-key-super-secure-2026';
}

async function verifyToken(req, res, next) {
  const authHeader = req.headers['authorization'];
  if (!authHeader) {
    return res.status(401).json({ error: 'Access token required' });
  }

  const parts = authHeader.split(' ');
  if (parts.length !== 2 || parts[0] !== 'Bearer') {
    return res.status(401).json({ error: 'Invalid token format. Format must be: Bearer <token>' });
  }

  const token = parts[1];
  let secret;
  try {
    secret = getJwtSecret();
  } catch (err) {
    return next(err);
  }

  try {
    const decoded = jwt.verify(token, secret);
    const user = await db.prepare('SELECT id, name, phone, email, address, role FROM users WHERE id = ?').get(decoded.id);
    if (!user) {
      return res.status(401).json({ error: 'User associated with token no longer exists' });
    }
    req.user = user;
    next();
  } catch (err) {
    return res.status(401).json({ error: 'Invalid or expired token' });
  }
}

function requireOwner(req, res, next) {
  if (!req.user || req.user.role !== 'owner') {
    return res.status(403).json({ error: 'Access denied: Owner privileges required' });
  }
  next();
}

function requireUser(req, res, next) {
  if (!req.user || req.user.role !== 'user') {
    return res.status(403).json({ error: 'Access denied: Customer user role required' });
  }
  next();
}

module.exports = {
  getJwtSecret,
  verifyToken,
  requireOwner,
  requireUser
};
