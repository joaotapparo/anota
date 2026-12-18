CREATE TABLE habits (
  id TEXT PRIMARY KEY,
  title TEXT NOT NULL,
  notes TEXT NOT NULL DEFAULT '',
  area_id TEXT,
  frequency TEXT NOT NULL DEFAULT 'daily',
  archived INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  deleted_at TEXT
);

CREATE TABLE habit_checks (
  id TEXT PRIMARY KEY,
  habit_id TEXT NOT NULL,
  day TEXT NOT NULL,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  deleted_at TEXT,
  UNIQUE (habit_id, day)
);

CREATE INDEX habit_checks_habit ON habit_checks (habit_id, day) WHERE deleted_at IS NULL;
