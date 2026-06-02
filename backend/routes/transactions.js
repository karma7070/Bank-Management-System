/**
 * routes/transactions.js
 * GET  /api/transactions              — All transactions
 * GET  /api/transactions/:id          — Single transaction
 * POST /api/transactions              — Record deposit / withdrawal
 * POST /api/transactions/transfer     — Transfer between accounts (atomic)
 */

const router = require('express').Router();
const pool   = require('../config/db');
const auth   = require('../middleware/auth');

// GET all transactions
router.get('/', auth, async (req, res) => {
  try {
    const result = await pool.query(
      `SELECT t.*, tt.type_name, c.full_name AS customer_name
       FROM public."Transaction" t
       JOIN public."TransactionType" tt ON tt.transaction_type_id = t.transaction_type_id
       JOIN public."Account" a ON a.account_id = t.source_account_id OR a.account_id = t.destination_account_id
       JOIN public."AccountHolder" ah ON ah.account_id = a.account_id
       JOIN public."Customer" c ON c.customer_id = ah.customer_id
       ORDER BY t.transaction_date DESC
       LIMIT 200`
    );
    res.json(result.rows);
  } catch (err) {
    res.status(500).json({ message: 'Could not fetch transactions.' });
  }
});

// GET single transaction
router.get('/:id', auth, async (req, res) => {
  try {
    const result = await pool.query(
      'SELECT * FROM public."Transaction" WHERE transaction_id = $1',
      [req.params.id]
    );
    if (!result.rows.length) return res.status(404).json({ message: 'Transaction not found.' });
    res.json(result.rows[0]);
  } catch (err) {
    res.status(500).json({ message: 'Could not fetch transaction.' });
  }
});

// POST deposit or withdrawal
router.post('/', auth, async (req, res) => {
  const { accountId, description, transactionType, amount } = req.body;
  const amt = parseFloat(amount);

  if (!accountId || !transactionType || !amt || amt <= 0) {
    return res.status(400).json({ message: 'accountId, transactionType and a positive amount are required.' });
  }

  const client = await pool.connect();
  try {
    await client.query('BEGIN');

    const accResult = await client.query(
      'SELECT * FROM public."Account" WHERE account_id=$1 FOR UPDATE',
      [accountId]
    );
    if (!accResult.rows.length) {
      await client.query('ROLLBACK');
      return res.status(404).json({ message: 'Account not found.' });
    }

    const account = accResult.rows[0];

    if (account.account_status !== 'active') {
      await client.query('ROLLBACK');
      return res.status(400).json({ message: 'Account is not active.' });
    }
    if (transactionType === 'debit' && account.balance < amt) {
      await client.query('ROLLBACK');
      return res.status(400).json({ message: 'Insufficient balance.' });
    }

    const newBalance = transactionType === 'credit'
      ? parseFloat(account.balance) + amt
      : parseFloat(account.balance) - amt;

    await client.query(
      `UPDATE public."Account" SET balance=$1, available_balance=$1 WHERE account_id=$2`,
      [newBalance, accountId]
    );

    const typeId = transactionType === 'credit' ? 2 : 3;
    const ref = (transactionType === 'credit' ? 'DEP' : 'WTH') + Date.now();

    const txnResult = await client.query(
      `INSERT INTO public."Transaction" (transaction_reference, transaction_type_id, destination_account_id, source_account_id, amount, transaction_status, description, transaction_date)
       VALUES ($1,$2,$3,$4,$5,'completed',$6,CURRENT_TIMESTAMP) RETURNING *`,
      [ref, typeId, transactionType === 'credit' ? accountId : null, transactionType === 'debit' ? accountId : null, amt, description || '']
    );

    await client.query('COMMIT');
    res.status(201).json(txnResult.rows[0]);
  } catch (err) {
    await client.query('ROLLBACK');
    console.error('POST /transactions:', err.message);
    res.status(500).json({ message: 'Transaction failed.' });
  } finally {
    client.release();
  }
});

// POST transfer
router.post('/transfer', auth, async (req, res) => {
  const { fromAccountId, toAccountId, amount, description } = req.body;
  const amt = parseFloat(amount);

  if (!fromAccountId || !toAccountId || !amt || amt <= 0) {
    return res.status(400).json({ message: 'fromAccountId, toAccountId and a positive amount are required.' });
  }
  if (fromAccountId === toAccountId) {
    return res.status(400).json({ message: 'Cannot transfer to the same account.' });
  }

  const client = await pool.connect();
  try {
    await client.query('BEGIN');

    const [minId, maxId] = [fromAccountId, toAccountId].sort((a, b) => a - b);
    const accs = await client.query(
      'SELECT * FROM public."Account" WHERE account_id IN ($1,$2) ORDER BY account_id FOR UPDATE',
      [minId, maxId]
    );
    if (accs.rows.length !== 2) {
      await client.query('ROLLBACK');
      return res.status(404).json({ message: 'One or both accounts not found.' });
    }

    const fromAcc = accs.rows.find(a => a.account_id == fromAccountId);
    const toAcc   = accs.rows.find(a => a.account_id == toAccountId);

    if (fromAcc.account_status !== 'active' || toAcc.account_status !== 'active') {
      await client.query('ROLLBACK');
      return res.status(400).json({ message: 'Both accounts must be active.' });
    }
    if (parseFloat(fromAcc.balance) < amt) {
      await client.query('ROLLBACK');
      return res.status(400).json({ message: 'Insufficient balance in source account.' });
    }

    const fromNew = parseFloat(fromAcc.balance) - amt;
    const toNew   = parseFloat(toAcc.balance) + amt;

    await client.query(
      'UPDATE public."Account" SET balance=$1, available_balance=$1 WHERE account_id=$2',
      [fromNew, fromAccountId]
    );
    await client.query(
      'UPDATE public."Account" SET balance=$1, available_balance=$1 WHERE account_id=$2',
      [toNew, toAccountId]
    );

    const ref = 'TRF' + Date.now();
    await client.query(
      `INSERT INTO public."Transaction" (transaction_reference, transaction_type_id, source_account_id, destination_account_id, amount, transaction_status, description, transaction_date)
       VALUES ($1,1,$2,$3,$4,'completed',$5,CURRENT_TIMESTAMP)`,
      [ref, fromAccountId, toAccountId, amt, description || '']
    );

    await client.query('COMMIT');
    res.status(201).json({ message: 'Transfer successful.', amount: amt, fromBalance: fromNew, toBalance: toNew });
  } catch (err) {
    await client.query('ROLLBACK');
    console.error('POST /transactions/transfer:', err.message);
    res.status(500).json({ message: 'Transfer failed.' });
  } finally {
    client.release();
  }
});

module.exports = router;