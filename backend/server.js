/**
 * server.js — Bankroll Express Backend
 * ─────────────────────────────────────
 * Start: node server.js
 * Dev:   npx nodemon server.js
 */

require('dotenv').config();
const express = require('express');
const cors    = require('cors');

const app = express();

// ── MIDDLEWARE ───────────────────────────────────────────
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// CORS — allow your frontend origin
app.use(cors({
  origin: [
    process.env.FRONTEND_URL || 'http://localhost:3000',
    'http://127.0.0.1:5500',   // VS Code Live Server default
    'http://localhost:5500',
    'null'                      // file:// protocol (opening HTML directly)
  ],
  methods: ['GET','POST','PUT','DELETE','OPTIONS'],
  allowedHeaders: ['Content-Type','Authorization'],
  credentials: true,
}));

// ── ROUTES ───────────────────────────────────────────────
app.use('/api/auth',         require('./routes/auth'));
app.use('/api/customers',    require('./routes/customers'));
app.use('/api/accounts',     require('./routes/accounts'));
app.use('/api/transactions', require('./routes/transactions'));
app.use('/api/loans',        require('./routes/loans'));

// ── HEALTH CHECK ─────────────────────────────────────────
app.get('/api/health', (req, res) => {
  res.json({
    status:  'OK',
    message: 'Bankroll API is running',
    time:    new Date().toISOString(),
    version: '1.0.0'
  });
});

// ── REPORTS ENDPOINT ─────────────────────────────────────
app.get('/api/reports/summary', require('./middleware/auth'), async (req, res) => {
  const pool = require('./config/db');
  try {
    const [customers, accounts, transactions, loans] = await Promise.all([
      pool.query('SELECT COUNT(*) FROM customers'),
      pool.query('SELECT COUNT(*), SUM(balance) FROM accounts WHERE status=$1', ['Active']),
      pool.query("SELECT COUNT(*), SUM(CASE WHEN transaction_type='credit' THEN amount ELSE 0 END) AS total_credits, SUM(CASE WHEN transaction_type='debit' THEN amount ELSE 0 END) AS total_debits FROM transactions"),
      pool.query("SELECT COUNT(*) FILTER (WHERE status='Active') AS active, COUNT(*) FILTER (WHERE status='Pending') AS pending FROM loans"),
    ]);
    res.json({
      customers:    parseInt(customers.rows[0].count),
      accounts:     parseInt(accounts.rows[0].count),
      totalFunds:   parseFloat(accounts.rows[0].sum || 0),
      transactions: parseInt(transactions.rows[0].count),
      totalCredits: parseFloat(transactions.rows[0].total_credits || 0),
      totalDebits:  parseFloat(transactions.rows[0].total_debits  || 0),
      activeLoans:  parseInt(loans.rows[0].active),
      pendingLoans: parseInt(loans.rows[0].pending),
    });
  } catch (err) {
    res.status(500).json({ message: 'Could not generate report.' });
  }
});

// ── 404 FALLBACK ─────────────────────────────────────────
app.use((req, res) => {
  res.status(404).json({ message: `Route ${req.method} ${req.url} not found.` });
});

// ── GLOBAL ERROR HANDLER ─────────────────────────────────
app.use((err, req, res, next) => {
  console.error('Unhandled error:', err.message);
  res.status(500).json({ message: 'Internal server error.' });
});

// ── START ────────────────────────────────────────────────
const PORT = process.env.PORT || 5000;
app.listen(PORT, () => {
  console.log('');
  console.log('  ██████████████████████████████████████');
  console.log('  ██  Bankroll API Server Started      ██');
  console.log('  ██████████████████████████████████████');
  console.log(`  🏦  Running on  : http://localhost:${PORT}`);
  console.log(`  📋  Health check: http://localhost:${PORT}/api/health`);
  console.log(`  🌍  Environment : ${process.env.NODE_ENV || 'development'}`);
  console.log('');
});

module.exports = app;
