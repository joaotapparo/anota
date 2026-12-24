ALTER TABLE recurring_transactions ADD COLUMN as_task INTEGER NOT NULL DEFAULT 0 CHECK (as_task IN (0, 1));

CREATE TABLE bill_tasks (
  task_id TEXT PRIMARY KEY,
  recurring_id TEXT NOT NULL,
  period TEXT NOT NULL,
  transaction_id TEXT NOT NULL,
  launched INTEGER NOT NULL DEFAULT 0,
  CHECK (launched IN (0, 1)),
  UNIQUE (recurring_id, period)
);

CREATE TABLE shopping_items (
  id TEXT PRIMARY KEY,
  title TEXT NOT NULL,
  quantity TEXT NOT NULL DEFAULT '',
  checked_at TEXT,
  closed_at TEXT,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  deleted_at TEXT
);

CREATE INDEX idx_shopping_items_updated_at ON shopping_items(updated_at);
