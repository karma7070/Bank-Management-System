/**
 * routes/loans.js
 * GET  /api/loans          — All loans
 * POST /api/loans          — Apply for a loan
 * PUT  /api/loans/:id      — Approve / reject
 */

const router = require('express').Router();
const pool   = require('../config/db');
const auth   = require('../middleware/auth');

// GET all loans
router.get('/', auth, async (req, res) => {
  try {
    const result = await pool.query(
      `SELECT l.*, c.full_name AS customer_name
       FROM public."Loan" l
       JOIN public."Customer" c ON c.customer_id = l.customer_id
       ORDER BY l.loan_id DESC`
    );
    res.json(result.rows);
  } catch (err) {
    res.status(500).json({ message: 'Could not fetch loans.' });
  }
});

// POST apply for loan
router.post('/', auth, async (req, res) => {
  const { customerId, loanType, amount, durationMonths, purpose } = req.body;
  const amt = parseFloat(amount);

  if (!customerId || !loanType || !amt || !durationMonths) {
    return res.status(400).json({ message: 'customerId, loanType, amount and durationMonths are required.' });
  }

  const rateMap = { 'Personal Loan': 12, 'Mortgage': 8, 'Business Loan': 10, 'Auto Loan': 11 };
  const rate = rateMap[loanType] || 12;

  try {
    const loanResult = await pool.query(
      `INSERT INTO public."Loan" (customer_id, principal_amount, interest_rate, status)
       VALUES ($1,$2,$3,'active') RETURNING *`,
      [customerId, amt, rate]
    );
    const loan = loanResult.rows[0];

    // Generate repayment schedule
    const monthlyPayment = (amt / durationMonths) * (1 + rate / 100);
    const principalPerMonth = amt / durationMonths;

    for (let i = 1; i <= durationMonths; i++) {
      const scheduledDate = new Date();
      scheduledDate.setMonth(scheduledDate.getMonth() + i);
      await pool.query(
        `INSERT INTO public."LoanPayment" (loan_id, payment_date, payment_amount, remaining_balance, payment_status, fee_paid)
         VALUES ($1,$2,$3,$4,'pending',0.00)`,
        [loan.loan_id, scheduledDate, monthlyPayment.toFixed(2), (amt - principalPerMonth * i).toFixed(2)]
      );
    }

    res.status(201).json(loan);
  } catch (err) {
    console.error('POST /loans:', err.message);
    res.status(500).json({ message: 'Could not submit loan application.' });
  }
});

// PUT approve/reject loan
router.put('/:id', auth, async (req, res) => {
  const { status } = req.body;
  if (!['active', 'rejected', 'closed'].includes(status.toLowerCase())) {
    return res.status(400).json({ message: 'status must be active, rejected, or closed.' });
  }
  try {
    const result = await pool.query(
      `UPDATE public."Loan" SET status=$1 WHERE loan_id=$2 RETURNING *`,
      [status.toLowerCase(), req.params.id]
    );
    if (!result.rows.length) return res.status(404).json({ message: 'Loan not found.' });
    res.json(result.rows[0]);
  } catch (err) {
    res.status(500).json({ message: 'Could not update loan.' });
  }
});

module.exports = router;