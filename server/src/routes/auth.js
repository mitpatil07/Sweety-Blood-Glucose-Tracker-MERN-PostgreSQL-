const express = require('express');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const config = require('../config/env');
const authenticate = require('../middleware/auth');
const { validateRegisterInput, validateLoginInput } = require('../utils/validation');

function signToken(user) {
  return jwt.sign(
    { sub: user.id, email: user.email, name: user.name },
    config.jwtSecret,
    { expiresIn: config.jwtExpiresIn }
  );
}

function createAuthRouter(db) {
  const router = express.Router();

  // POST /api/auth/register
  router.post('/register', async (req, res, next) => {
    try {
      const { error, data } = validateRegisterInput(req.body);
      if (error) {
        return res.status(400).json({ error });
      }

      const existing = await db.query(
        'SELECT id FROM users WHERE email = $1',
        [data.email]
      );
      if (existing.rows.length > 0) {
        return res.status(409).json({ error: 'An account with this email already exists.' });
      }

      const passwordHash = await bcrypt.hash(data.password, 10);

      const result = await db.query(
        `INSERT INTO users (name, email, password_hash)
         VALUES ($1, $2, $3)
         RETURNING id, name, email, created_at`,
        [data.name, data.email, passwordHash]
      );

      const user = result.rows[0];
      const token = signToken(user);

      return res.status(201).json({
        token,
        user: {
          id: user.id,
          name: user.name,
          email: user.email,
          createdAt: user.created_at,
        },
      });
    } catch (err) {
      if (err.code === '23505') {
        return res.status(409).json({ error: 'An account with this email already exists.' });
      }
      return next(err);
    }
  });

  // POST /api/auth/login
  router.post('/login', async (req, res, next) => {
    try {
      const { error, data } = validateLoginInput(req.body);
      if (error) {
        return res.status(400).json({ error });
      }

      const result = await db.query(
        'SELECT id, name, email, password_hash, created_at FROM users WHERE email = $1',
        [data.email]
      );

      if (result.rows.length === 0) {
        return res.status(401).json({ error: 'Invalid email or password.' });
      }

      const user = result.rows[0];
      const isMatch = await bcrypt.compare(data.password, user.password_hash);
      if (!isMatch) {
        return res.status(401).json({ error: 'Invalid email or password.' });
      }

      const token = signToken(user);
      return res.json({
        token,
        user: {
          id: user.id,
          name: user.name,
          email: user.email,
          createdAt: user.created_at,
        },
      });
    } catch (err) {
      return next(err);
    }
  });

  // GET /api/auth/me
  router.get('/me', authenticate, async (req, res, next) => {
    try {
      const result = await db.query(
        'SELECT id, name, email, created_at FROM users WHERE id = $1',
        [req.user.id]
      );
      if (result.rows.length === 0) {
        return res.status(404).json({ error: 'User account not found.' });
      }
      const user = result.rows[0];
      return res.json({
        user: {
          id: user.id,
          name: user.name,
          email: user.email,
          createdAt: user.created_at,
        },
      });
    } catch (err) {
      return next(err);
    }
  });

  return router;
}

module.exports = createAuthRouter;
