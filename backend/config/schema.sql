-- ═══════════════════════════════════════════════════════
-- BankRoll — PostgreSQL Database Schema
-- Run this in pgAdmin Query Tool on your Bankroll_db
-- ═══════════════════════════════════════════════════════

-- Create the database (run this separately as superuser)
-- CREATE DATABASE Bankroll_db;

-- ── 1. CUSTOMERS TABLE ──────────────────────────────────
CREATE TABLE IF NOT EXISTS customers (
  customer_id   SERIAL        PRIMARY KEY,
  first_name    VARCHAR(100)  NOT NULL,
  last_name     VARCHAR(100)  NOT NULL,
  email         VARCHAR(255)  UNIQUE NOT NULL,
  phone         VARCHAR(20),
  account_type  VARCHAR(50)   NOT NULL DEFAULT 'Savings',
  password_hash VARCHAR(255)  NOT NULL,
  created_at    TIMESTAMP     DEFAULT CURRENT_TIMESTAMP,
  updated_at    TIMESTAMP     DEFAULT CURRENT_TIMESTAMP
);

-- ── 2. ACCOUNTS TABLE ───────────────────────────────────
CREATE TABLE IF NOT EXISTS accounts (
  account_id    SERIAL        PRIMARY KEY,
  customer_id   INT           NOT NULL REFERENCES customers(customer_id) ON DELETE CASCADE,
  account_type  VARCHAR(50)   NOT NULL DEFAULT 'Savings',
  balance       NUMERIC(15,2) NOT NULL DEFAULT 0.00,
  status        VARCHAR(20)   NOT NULL DEFAULT 'Active',
  created_at    TIMESTAMP     DEFAULT CURRENT_TIMESTAMP,
  updated_at    TIMESTAMP     DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT balance_non_negative CHECK (balance >= 0)
);

-- ── 3. TRANSACTIONS TABLE ───────────────────────────────
CREATE TABLE IF NOT EXISTS transactions (
  transaction_id   SERIAL          PRIMARY KEY,
  account_id       INT             NOT NULL REFERENCES accounts(account_id),
  description      VARCHAR(255)    NOT NULL,
  transaction_type VARCHAR(10)     NOT NULL CHECK (transaction_type IN ('credit','debit')),
  amount           NUMERIC(15,2)   NOT NULL CHECK (amount > 0),
  balance_after    NUMERIC(15,2)   NOT NULL,
  status           VARCHAR(20)     NOT NULL DEFAULT 'Completed',
  transaction_date TIMESTAMP       DEFAULT CURRENT_TIMESTAMP
);

-- ── 4. TRANSFERS TABLE ──────────────────────────────────
CREATE TABLE IF NOT EXISTS transfers (
  transfer_id      SERIAL        PRIMARY KEY,
  from_account_id  INT           NOT NULL REFERENCES accounts(account_id),
  to_account_id    INT           NOT NULL REFERENCES accounts(account_id),
  amount           NUMERIC(15,2) NOT NULL CHECK (amount > 0),
  description      VARCHAR(255),
  status           VARCHAR(20)   NOT NULL DEFAULT 'Completed',
  transfer_date    TIMESTAMP     DEFAULT CURRENT_TIMESTAMP
);

-- ── 5. LOANS TABLE ──────────────────────────────────────
CREATE TABLE IF NOT EXISTS loans (
  loan_id          SERIAL        PRIMARY KEY,
  customer_id      INT           NOT NULL REFERENCES customers(customer_id),
  loan_type        VARCHAR(100)  NOT NULL,
  amount           NUMERIC(15,2) NOT NULL CHECK (amount > 0),
  interest_rate    NUMERIC(5,2)  NOT NULL DEFAULT 12.00,
  duration_months  INT           NOT NULL,
  purpose          TEXT,
  status           VARCHAR(20)   NOT NULL DEFAULT 'Pending',
  applied_at       TIMESTAMP     DEFAULT CURRENT_TIMESTAMP,
  approved_at      TIMESTAMP
);

-- ── INDEXES ─────────────────────────────────────────────
CREATE INDEX IF NOT EXISTS idx_accounts_customer      ON accounts(customer_id);
CREATE INDEX IF NOT EXISTS idx_transactions_account   ON transactions(account_id);
CREATE INDEX IF NOT EXISTS idx_transactions_date      ON transactions(transaction_date);
CREATE INDEX IF NOT EXISTS idx_loans_customer         ON loans(customer_id);

-- ── AUTO-UPDATE updated_at ───────────────────────────────
CREATE OR REPLACE FUNCTION update_timestamp()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = CURRENT_TIMESTAMP;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER trg_customers_updated
  BEFORE UPDATE ON customers
  FOR EACH ROW EXECUTE FUNCTION update_timestamp();

CREATE TRIGGER trg_accounts_updated
  BEFORE UPDATE ON accounts
  FOR EACH ROW EXECUTE FUNCTION update_timestamp();

-- ── SAMPLE DATA ─────────────────────────────────────────
-- Password for all demo users is: password123
-- Hash generated with bcrypt rounds=10
INSERT INTO customers (first_name, last_name, email, phone, account_type, password_hash)
VALUES
  ('John',  'Doe',   'john@Bankroll.com', '+237 677 234 567', 'Savings',       '$2b$10$92IXUNpkjO0rOQ5byMi.Ye4oKoEa3Ro9llC/.og/at2.uheWG/igi'),
  ('Marie', 'Ngono', 'marie@example.com', '+237 699 876 543', 'Current',       '$2b$10$92IXUNpkjO0rOQ5byMi.Ye4oKoEa3Ro9llC/.og/at2.uheWG/igi'),
  ('Paul',  'Ateba', 'paul@example.com',  '+237 655 321 098', 'Fixed Deposit', '$2b$10$92IXUNpkjO0rOQ5byMi.Ye4oKoEa3Ro9llC/.og/at2.uheWG/igi')
ON CONFLICT (email) DO NOTHING;

INSERT INTO accounts (customer_id, account_type, balance, status)
SELECT c.customer_id, c.account_type,
  CASE c.email
    WHEN 'john@Bankroll.com' THEN 1250000
    WHEN 'marie@example.com' THEN 890000
    ELSE 3200000
  END, 'Active'
FROM customers c
WHERE c.email IN ('john@Bankroll.com','marie@example.com','paul@example.com')
ON CONFLICT DO NOTHING;

INSERT INTO transactions (account_id, description, transaction_type, amount, balance_after)
SELECT a.account_id, 'Initial Deposit', 'credit', a.balance, a.balance
FROM accounts a
ON CONFLICT DO NOTHING;
