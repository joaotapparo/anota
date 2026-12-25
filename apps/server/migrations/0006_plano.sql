CREATE TABLE task_details (
  id TEXT PRIMARY KEY,
  minutes INTEGER,
  kind TEXT NOT NULL DEFAULT 'do' CHECK (kind IN ('do', 'session', 'decide')),
  place TEXT CHECK (place IN ('work', 'home', 'any')),
  next_step TEXT NOT NULL DEFAULT '',
  steps TEXT NOT NULL DEFAULT '[]',
  occurrence TEXT,
  step INTEGER NOT NULL DEFAULT 0,
  wait_until TEXT,
  postponed INTEGER NOT NULL DEFAULT 0,
  postponed_on TEXT,
  hidden_until TEXT,
  sessions INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  deleted_at TEXT
);

CREATE INDEX idx_task_details_updated_at ON task_details(updated_at);

CREATE TABLE day_plans (
  id TEXT PRIMARY KEY,
  day TEXT NOT NULL UNIQUE,
  task_ids TEXT NOT NULL DEFAULT '[]',
  accepted_at TEXT,
  closed_at TEXT,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  deleted_at TEXT
);

CREATE INDEX idx_day_plans_updated_at ON day_plans(updated_at);
