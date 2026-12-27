CREATE TABLE career_worlds (
  id TEXT PRIMARY KEY,
  sort INTEGER NOT NULL,
  name TEXT NOT NULL,
  title TEXT NOT NULL,
  start_day TEXT NOT NULL,
  end_day TEXT NOT NULL,
  ready_when TEXT NOT NULL,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  deleted_at TEXT
);

CREATE INDEX idx_career_worlds_updated_at ON career_worlds(updated_at);

CREATE TABLE career_phases (
  id TEXT PRIMARY KEY,
  world_id TEXT NOT NULL,
  sort INTEGER NOT NULL,
  title TEXT NOT NULL,
  due_day TEXT NOT NULL,
  tasks TEXT NOT NULL,
  exchange TEXT CHECK (exchange IN ('interviews', 'accepted')),
  exchange_max INTEGER NOT NULL DEFAULT 0,
  progress TEXT NOT NULL DEFAULT '{}',
  compensated INTEGER NOT NULL DEFAULT 0,
  review TEXT NOT NULL DEFAULT '[]',
  reviewed_on TEXT,
  done_on TEXT,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  deleted_at TEXT
);

CREATE INDEX idx_career_phases_updated_at ON career_phases(updated_at);

CREATE TABLE career_jobs (
  id TEXT PRIMARY KEY,
  company TEXT NOT NULL,
  role TEXT NOT NULL,
  score REAL,
  deadline TEXT,
  mode TEXT NOT NULL DEFAULT '',
  reason TEXT NOT NULL DEFAULT '',
  url TEXT NOT NULL DEFAULT '',
  requirement_ids TEXT NOT NULL DEFAULT '[]',
  stage TEXT NOT NULL DEFAULT 'want' CHECK (stage IN ('want', 'sent', 'interview', 'offer', 'closed')),
  sent_on TEXT,
  interviewed_on TEXT,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  deleted_at TEXT
);

CREATE INDEX idx_career_jobs_updated_at ON career_jobs(updated_at);

CREATE TABLE career_requirements (
  id TEXT PRIMARY KEY,
  title TEXT NOT NULL,
  jobs INTEGER NOT NULL,
  level INTEGER NOT NULL DEFAULT 0 CHECK (level IN (0, 1, 2)),
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  deleted_at TEXT
);

CREATE INDEX idx_career_requirements_updated_at ON career_requirements(updated_at);

CREATE TABLE career_goals (
  id TEXT PRIMARY KEY,
  kind TEXT NOT NULL CHECK (kind IN ('weekly', 'interviews', 'certificate')),
  title TEXT NOT NULL,
  value INTEGER NOT NULL,
  sort INTEGER NOT NULL,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  deleted_at TEXT
);

CREATE INDEX idx_career_goals_updated_at ON career_goals(updated_at);
