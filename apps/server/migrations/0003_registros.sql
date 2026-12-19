CREATE TABLE registros (
  id TEXT PRIMARY KEY,
  kind TEXT NOT NULL,
  value REAL,
  unit TEXT,
  notes TEXT NOT NULL DEFAULT '',
  day TEXT NOT NULL,
  recorded_at TEXT,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  deleted_at TEXT,
  CHECK (kind IN ('agua')),
  CHECK (value IS NULL OR value >= 0)
);

CREATE INDEX idx_registros_updated_at ON registros(updated_at);

CREATE INDEX idx_registros_kind_day ON registros(kind, day) WHERE deleted_at IS NULL;

CREATE TABLE registro_metas (
  id TEXT PRIMARY KEY,
  kind TEXT NOT NULL UNIQUE,
  goal REAL NOT NULL,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  deleted_at TEXT,
  CHECK (kind IN ('agua')),
  CHECK (goal >= 0)
);

CREATE INDEX idx_registro_metas_updated_at ON registro_metas(updated_at);
