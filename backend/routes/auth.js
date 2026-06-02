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

// REGISTER
router.post('/register', async (req, res) => {
  const { firstName, lastName, email, phone, accountType, password } = req.body;

  if (!firstName || !lastName || !email || !password) {
    return res.status(400).json({ message: 'firstName, lastName, email and password are required.' });
  }

  try {
    const exists = await pool.query('SELECT customer_id FROM public."Customer" WHERE full_name = $1', [email]);
    if (exists.rows.length > 0) {
      return res.status(409).json({ message: 'Email is already registered.' });
    }

    const salt         = await bcrypt.genSalt(10);
    const passwordHash = await bcrypt.hash(password, salt);

    // Insert User
    const userResult = await pool.query(
      `INSERT INTO public."User" (username, password_hash, salt, failed_login_attempts, account_lock_status, "MFA_enabled", status, role_id)
       VALUES ($1,$2,$3,0,'unlocked',false,'active',6) RETURNING *`,
      [email, passwordHash, salt]
    );
    const user = userResult.rows[0];

    // Insert Customer
    const customerResult = await pool.query(
      `INSERT INTO public."Customer" (user_id, first_name, full_name)
       VALUES ($1,$2,$3) RETURNING *`,
      [user.user_id, firstName, firstName + ' ' + lastName]
    );
    const customer = customerResult.rows[0];

    // Create default account
    const accNumber = 'ACC' + Date.now();
    const accResult = await pool.query(
      `INSERT INTO public."Account" (account_number, account_name, currency_code, account_type, available_balance, balance, account_status, open_date)
       VALUES ($1,$2,'XAF',$3,0,0,'active',CURRENT_DATE) RETURNING *`,
      [accNumber, accountType || 'Savings', accountType || 'Savings']
    );
    const account = accResult.rows[0];

    await pool.query(
      `INSERT INTO public."AccountHolder" (account_id, account_number, customer_id) VALUES ($1,$2,$3)`,
      [account.account_id, account.account_number, customer.customer_id]
    );

    const token = jwt.sign(
      { customer_id: customer.customer_id, email },
      JWT_SECRET,
      { expiresIn: JWT_EXPIRES }
    );

    res.status(201).json({ token, customer: { ...customer, balance: 0 } });
  } catch (err) {
    console.error('Register error:', err.message);
    res.status(500).json({ message: 'Server error during registration.' });
  }
});

// LOGIN
router.post('/login', async (req, res) => {
  const { email, password } = req.body;

  if (!email || !password) {
    return res.status(400).json({ message: 'Email and password are required.' });
  }

  try {
    const result = await pool.query(
      `SELECT u.*, c.customer_id, c.first_name, c.full_name
       FROM public."User" u
       JOIN public."Customer" c ON c.user_id = u.user_id
       WHERE u.username = $1`,
      [email]
    );

    if (result.rows.length === 0) {
      return res.status(401).json({ message: 'Invalid email or password.' });
    }

    const user = result.rows[0];

    if (user.account_lock_status === 'locked') {
      return res.status(403).json({ message: 'Account is locked. Contact support.' });
    }

    const isMatch = await bcrypt.compare(password, user.password_hash);
    if (!isMatch) {
      await pool.query(
        `INSERT INTO public."FailedLoginAttempt" (user_id, attempt_time, failure_reason, status)
         VALUES ($1,CURRENT_TIMESTAMP,'Invalid password','failed')`,
        [user.user_id]
      );
      return res.status(401).json({ message: 'Invalid email or password.' });
    }

    await pool.query(
      `UPDATE public."User" SET failed_login_attempts=0, last_login=CURRENT_TIMESTAMP WHERE user_id=$1`,
      [user.user_id]
    );

    const token = jwt.sign(
      { customer_id: user.customer_id, email },
      JWT_SECRET,
      { expiresIn: JWT_EXPIRES }
    );

    delete user.password_hash;
    delete user.salt;

    res.json({ token, customer: user });
  } catch (err) {
    console.error('Login error:', err.message);
    res.status(500).json({ message: 'Server error during login.' });
  }
});

module.exports = router;