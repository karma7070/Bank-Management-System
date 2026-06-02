/**
 * routes/accounts.js
 * GET  /api/accounts           — List all accounts
 * GET  /api/accounts/:id       — Single account details
 * POST /api/accounts           — Open a new account
 * PUT  /api/accounts/:id/status — Activate / deactivate
 */

const router = require('express').Router();
const pool   = require('../config/db');
const auth   = require('../middleware/auth');

// GET all accounts
router.get('/', auth, async (req, res) => {
  try {
    const result = await pool.query(
      `SELECT a.*, c.first_name, c.full_name
       FROM public."Account" a
       JOIN public."AccountHolder" ah ON ah.account_id = a.account_id
       JOIN public."Customer" c ON c.customer_id = ah.customer_id
       ORDER BY a.account_id DESC`
    );
    res.json(result.rows);
  } catch (err) {
    console.error(err.message);
    res.status(500).json({ message: 'Could not fetch accounts.' });
  }
});

// GET single account
router.get('/:id', auth, async (req, res) => {
  try {
    const result = await pool.query(
      `SELECT a.*, c.first_name, c.full_name
       FROM public."Account" a
       JOIN public."AccountHolder" ah ON ah.account_id = a.account_id
       JOIN public."Customer" c ON c.customer_id = ah.customer_id
       WHERE a.account_id = $1`,
      [req.params.id]
    );
    if (!result.rows.length) return res.status(404).json({ message: 'Account not found.' });
    res.json(result.rows[0]);
  } catch (err) {
    console.error(err.message);
    res.status(500).json({ message: 'Could not fetch account.' });
  }
});

// POST open new account
router.post('/', auth, async (req, res) => {
  const { customerId, accountType, initialDeposit, accountNumber, currencyCode } = req.body;
  const deposit = parseFloat(initialDeposit) || 0;
  if (!customerId || !accountType) {
    return res.status(400).json({ message: 'customerId and accountType are required.' });
  }
  try {
    const accountResult = await pool.query(
      `INSERT INTO public."Account" (account_number, account_name, currency_code, account_type, available_balance, balance, account_status, open_date)
       VALUES ($1, $2, $3, $4, $5, $5, 'active', CURRENT_DATE) RETURNING *`,
      [accountNumber, accountType + ' Account', currencyCode || 'XAF', accountType, deposit]
    );

    const account = accountResult.rows[0];

    // Link account to customer
    await pool.query(
      `INSERT INTO public."AccountHolder" (account_id, account_number, customer_id)
       VALUES ($1, $2, $3)`,
      [account.account_id, account.account_number, customerId]
    );

    // Record initial deposit if any
    if (deposit > 0) {
      await pool.query(
        `INSERT INTO public."Transaction" (transaction_reference, transaction_type_id, destination_account_id, amount, transaction_status, description, transaction_date)
         VALUES ($1, 2, $2, $3, 'completed', 'Initial Deposit', CURRENT_TIMESTAMP)`,
        ['DEP' + Date.now(), account.account_id, deposit]
      );
    }

    res.status(201).json(account);
  } catch (err) {
    console.error('POST /accounts:', err.message);
    res.status(500).json({ message: 'Could not create account.' });
  }
});

// PUT update account status
router.put('/:id/status', auth, async (req, res) => {
  const { status } = req.body;
  if (!['active', 'inactive', 'suspended'].includes(status.toLowerCase())) {
    return res.status(400).json({ message: 'Invalid status value.' });
  }
  try {
    const result = await pool.query(
      `UPDATE public."Account" SET account_status = $1 WHERE account_id = $2 RETURNING *`,
      [status.toLowerCase(), req.params.id]
    );
    if (!result.rows.length) return res.status(404).json({ message: 'Account not found.' });
    res.json(result.rows[0]);
  } catch (err) {
    console.error(err.message);
    res.status(500).json({ message: 'Could not update account.' });
  }
});

module.exports = router;