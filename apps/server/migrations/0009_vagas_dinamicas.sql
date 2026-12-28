ALTER TABLE career_jobs ADD COLUMN source TEXT NOT NULL DEFAULT '';
ALTER TABLE career_jobs ADD COLUMN area TEXT NOT NULL DEFAULT 'infra';
ALTER TABLE career_jobs ADD COLUMN level TEXT NOT NULL DEFAULT '';
ALTER TABLE career_jobs ADD COLUMN place TEXT NOT NULL DEFAULT '';
ALTER TABLE career_jobs ADD COLUMN certs TEXT NOT NULL DEFAULT '';
ALTER TABLE career_jobs ADD COLUMN posted_on TEXT;
ALTER TABLE career_jobs ADD COLUMN seen_on TEXT NOT NULL DEFAULT '2026-12-27';
ALTER TABLE career_jobs ADD COLUMN closed_on TEXT;
ALTER TABLE career_jobs ADD COLUMN confirmed INTEGER NOT NULL DEFAULT 0;
ALTER TABLE career_jobs ADD COLUMN target_id TEXT;
ALTER TABLE career_jobs ADD COLUMN resume_ready INTEGER NOT NULL DEFAULT 0;
ALTER TABLE career_jobs ADD COLUMN skipped_on TEXT;
ALTER TABLE career_jobs ADD COLUMN later_on TEXT;
ALTER TABLE career_jobs ADD COLUMN source_key TEXT;
ALTER TABLE career_jobs ADD COLUMN slug TEXT;
ALTER TABLE career_jobs ADD COLUMN fingerprint TEXT;
ALTER TABLE career_jobs ADD COLUMN checked_at TEXT;

CREATE INDEX idx_career_jobs_source_key ON career_jobs(source_key);
CREATE INDEX idx_career_jobs_fingerprint ON career_jobs(fingerprint);

ALTER TABLE career_requirements ADD COLUMN terms TEXT NOT NULL DEFAULT '[]';
ALTER TABLE career_requirements ADD COLUMN proof TEXT NOT NULL DEFAULT '';

CREATE TABLE career_targets (
  id TEXT PRIMARY KEY,
  company TEXT NOT NULL,
  role TEXT NOT NULL DEFAULT '',
  sort INTEGER NOT NULL,
  names TEXT NOT NULL DEFAULT '[]',
  requirement_ids TEXT NOT NULL DEFAULT '[]',
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  deleted_at TEXT
);

CREATE INDEX idx_career_targets_updated_at ON career_targets(updated_at);

CREATE TABLE career_search (
  id TEXT PRIMARY KEY,
  cities TEXT NOT NULL DEFAULT '[]',
  day TEXT,
  step INTEGER NOT NULL DEFAULT 0,
  position INTEGER NOT NULL DEFAULT 0,
  found INTEGER NOT NULL DEFAULT 0,
  added INTEGER NOT NULL DEFAULT 0,
  closed INTEGER NOT NULL DEFAULT 0,
  infra INTEGER NOT NULL DEFAULT 0,
  finished_at TEXT,
  last_day TEXT,
  error TEXT,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  deleted_at TEXT
);

CREATE INDEX idx_career_search_updated_at ON career_search(updated_at);
