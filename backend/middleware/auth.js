/**
 * routes/auth.js
 * POST /api/auth/register  — Create a new customer account
 * POST /api/auth/login     — Sign in and receive a JWT
 */

const router   = require('express').Router();
const bcrypt   = require('bcryptjs');
const jwt      = require('jsonwebtoken');
const pool     = require('../config/db');
require('dotenv').config();

const JWT_SECRET  = process.env.JWT_SECRET  || 'bankroll_secret';
const JWT_EXPIRES = process.env.JWT_EXPIRES_IN || '7d';

// ── REGISTER ─────────────────────────────────────────────
router.post('/register', async (req, res) => {
  const { firstName, lastName, email, phone, accountType, password } = req.body;

  if (!firstName || !lastName || !email || !password) {
    return res.status(400).json({ message: 'firstName, lastName, email and password are required.' });
  }

  try {
    // Check duplicate
    const exists = await pool.query('SELECT customer_id FROM customers WHERE email = $1', [email]);
    if (exists.rows.length > 0) {
      return res.status(409).json({ message: 'Email is already registered.' });
    }

    // Hash password
    const salt         = await bcrypt.genSalt(10);
    const passwordHash = await bcrypt.hash(password, salt);

    // Insert customer
    const result = await pool.query(
      `INSERT INTO customers (first_name, last_name, email, phone, account_type, password_hash)
       VALUES ($1,$2,$3,$4,$5,$6) RETURNING customer_id, first_name, last_name, email, account_type, created_at`,
      [firstName, lastName, email, phone || null, accountType || 'Savings', passwordHash]
    );
    const customer = result.rows[0];

    // Create default account
    await pool.query(
      `INSERT INTO accounts (customer_id, account_type, balance) VALUES ($1,$2,0)`,
      [customer.customer_id, accountType || 'Savings']
    );

    // Issue JWT
    const token = jwt.sign(
      { customer_id: customer.customer_id, email: customer.email },
      JWT_SECRET,
      { expiresIn: JWT_EXPIRES }
    );

    res.status(201).json({ token, customer: { ...customer, balance: 0 } });
  } catch (err) {
    console.error('Register error:', err.message);
    res.status(500).json({ message: 'Server error during registration.' });
  }
});

// ── LOGIN ────────────────────────────────────────────────
router.post('/login', async (req, res) => {
  const { email, password } = req.body;

  if (!email || !password) {
    return res.status(400).json({ message: 'Email and password are required.' });
  }

  try {
    const result = await pool.query(
      `SELECT c.*, a.balance
       FROM customers c
       LEFT JOIN accounts a ON a.customer_id = c.customer_id AND a.status = 'Active'
       WHERE c.email = $1
       ORDER BY a.created_at DESC LIMIT 1`,
      [email]
    );

    if (result.rows.length === 0) {
      return res.status(401).json({ message: 'Invalid email or password.' });
    }

    const customer = result.rows[0];
    const isMatch  = await bcrypt.compare(password, customer.password_hash);
    if (!isMatch) {
      return res.status(401).json({ message: 'Invalid email or password.' });
    }

    const token = jwt.sign(
      { customer_id: customer.customer_id, email: customer.email },
      JWT_SECRET,
      { expiresIn: JWT_EXPIRES }
    );

    // Don't send password hash to client
    delete customer.password_hash;

    res.json({ token, customer });
  } catch (err) {
    console.error('Login error:', err.message);
    res.status(500).json({ message: 'Server error during login.' });
  }
});

module.exports = router;
