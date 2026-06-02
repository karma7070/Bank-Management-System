/**
 * routes/customers.js
 * GET    /api/customers        — List all customers
 * GET    /api/customers/:id    — Get one customer
 * POST   /api/customers        — Add a new customer (admin)
 * PUT    /api/customers/:id    — Update customer info
 * DELETE /api/customers/:id    — Delete a customer
 */
const router = require('express').Router();
const pool   = require('../config/db');
const auth   = require('../middleware/auth');

// GET all customers
router.get('/', auth, async (req, res) => {
  try {
    const result = await pool.query(
      `SELECT c.customer_id, c.first_name, c.full_name, u.username AS email,
              COALESCE(a.balance, 0) AS balance
       FROM public."Customer" c
       JOIN public."User" u ON u.user_id = c.user_id
       LEFT JOIN public."AccountHolder" ah ON ah.customer_id = c.customer_id
       LEFT JOIN public."Account" a ON a.account_id = ah.account_id AND a.account_status = 'active'
       ORDER BY c.customer_id DESC`
    );
    res.json(result.rows);
  } catch (err) {
    console.error('GET /customers:', err.message);
    res.status(500).json({ message: 'Could not fetch customers.' });
  }
});

// GET single customer
router.get('/:id', auth, async (req, res) => {
  try {
    const result = await pool.query(
      `SELECT c.*, u.username AS email, COALESCE(a.balance, 0) AS balance
       FROM public."Customer" c
       JOIN public."User" u ON u.user_id = c.user_id
       LEFT JOIN public."AccountHolder" ah ON ah.customer_id = c.customer_id
       LEFT JOIN public."Account" a ON a.account_id = ah.account_id
       WHERE c.customer_id = $1`,
      [req.params.id]
    );
    if (result.rows.length === 0) return res.status(404).json({ message: 'Customer not found.' });
    res.json(result.rows[0]);
  } catch (err) {
    res.status(500).json({ message: 'Could not fetch customer.' });
  }
});

// PUT update customer
router.put('/:id', auth, async (req, res) => {
  const { firstName, fullName, nationality, employmentStatus, incomeRange } = req.body;
  try {
    const result = await pool.query(
      `UPDATE public."Customer"
       SET first_name=$1, full_name=$2, nationality=$3, employment_status=$4, income_range=$5
       WHERE customer_id=$6 RETURNING *`,
      [firstName, fullName, nationality, employmentStatus, incomeRange, req.params.id]
    );
    if (result.rows.length === 0) return res.status(404).json({ message: 'Customer not found.' });
    res.json(result.rows[0]);
  } catch (err) {
    res.status(500).json({ message: 'Could not update customer.' });
  }
});

// DELETE customer
router.delete('/:id', auth, async (req, res) => {
  try {
    const result = await pool.query(
      'DELETE FROM public."Customer" WHERE customer_id=$1 RETURNING customer_id',
      [req.params.id]
    );
    if (result.rows.length === 0) return res.status(404).json({ message: 'Customer not found.' });
    res.json({ message: 'Customer deleted.', customer_id: req.params.id });
  } catch (err) {
    res.status(500).json({ message: 'Could not delete customer.' });
  }
});

module.exports = router;