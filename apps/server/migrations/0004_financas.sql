CREATE TABLE accounts (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  sort INTEGER NOT NULL DEFAULT 0,
  archived INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  deleted_at TEXT,
  CHECK (archived IN (0, 1))
);

CREATE INDEX idx_accounts_updated_at ON accounts(updated_at);

CREATE TABLE categories (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  icon TEXT,
  color TEXT,
  sort INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  deleted_at TEXT
);

CREATE INDEX idx_categories_updated_at ON categories(updated_at);

CREATE TABLE transactions (
  id TEXT PRIMARY KEY,
  account_id TEXT NOT NULL,
  category_id TEXT,
  kind TEXT NOT NULL,
  amount_cents INTEGER NOT NULL,
  description TEXT NOT NULL,
  notes TEXT NOT NULL DEFAULT '',
  day TEXT NOT NULL,
  source TEXT NOT NULL DEFAULT 'manual',
  recurring_id TEXT,
  recurring_period TEXT,
  reimbursable_by TEXT,
  reimbursed_on TEXT,
  card_statement TEXT,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  deleted_at TEXT,
  CHECK (kind IN ('income', 'expense')),
  CHECK (source IN ('manual', 'bank', 'recurring')),
  CHECK (amount_cents > 0)
);

CREATE INDEX idx_transactions_updated_at ON transactions(updated_at);

CREATE INDEX idx_transactions_day ON transactions(day) WHERE deleted_at IS NULL;

CREATE UNIQUE INDEX idx_transactions_recorrencia ON transactions(recurring_id, recurring_period);

CREATE TABLE budgets (
  id TEXT PRIMARY KEY,
  category_id TEXT NOT NULL UNIQUE,
  monthly_limit_cents INTEGER NOT NULL,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  deleted_at TEXT,
  CHECK (monthly_limit_cents > 0)
);

CREATE INDEX idx_budgets_updated_at ON budgets(updated_at);

CREATE TABLE recurring_transactions (
  id TEXT PRIMARY KEY,
  description TEXT NOT NULL,
  amount_cents INTEGER NOT NULL,
  kind TEXT NOT NULL,
  account_id TEXT NOT NULL,
  category_id TEXT,
  frequency TEXT NOT NULL DEFAULT 'monthly',
  day_of_month INTEGER,
  day_of_week INTEGER,
  month INTEGER,
  start_day TEXT NOT NULL,
  end_day TEXT,
  active INTEGER NOT NULL DEFAULT 1,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  deleted_at TEXT,
  CHECK (kind IN ('income', 'expense')),
  CHECK (frequency IN ('monthly', 'weekly', 'yearly')),
  CHECK (amount_cents > 0),
  CHECK (active IN (0, 1))
);

CREATE INDEX idx_recurring_transactions_updated_at ON recurring_transactions(updated_at);

CREATE TABLE balance_adjustments (
  id TEXT PRIMARY KEY,
  account_id TEXT NOT NULL,
  day TEXT NOT NULL,
  amount_cents INTEGER NOT NULL,
  note TEXT NOT NULL DEFAULT '',
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  deleted_at TEXT
);

CREATE INDEX idx_balance_adjustments_updated_at ON balance_adjustments(updated_at);
