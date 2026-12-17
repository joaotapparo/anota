CREATE TABLE areas (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  sort INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  deleted_at TEXT
);

CREATE TABLE projects (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  area_id TEXT,
  notes TEXT NOT NULL DEFAULT '',
  archived INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  deleted_at TEXT
);

CREATE TABLE tasks (
  id TEXT PRIMARY KEY,
  title TEXT NOT NULL,
  notes TEXT NOT NULL DEFAULT '',
  area_id TEXT,
  project_id TEXT,
  inbox INTEGER NOT NULL DEFAULT 1,
  pinned INTEGER NOT NULL DEFAULT 0,
  due_at TEXT,
  recurrence TEXT,
  series_id TEXT,
  series_idx INTEGER,
  status TEXT NOT NULL DEFAULT 'open' CHECK (status IN ('open', 'done')),
  completed_at TEXT,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  deleted_at TEXT,
  CHECK (recurrence IS NULL OR (series_id IS NOT NULL AND series_idx IS NOT NULL)),
  CHECK (recurrence IS NOT NULL OR (series_id IS NULL AND series_idx IS NULL)),
  CHECK ((status = 'done') = (completed_at IS NOT NULL))
);

CREATE UNIQUE INDEX tasks_series_ocorrencia ON tasks (series_id, series_idx) WHERE series_id IS NOT NULL;
CREATE INDEX tasks_updated_at ON tasks (updated_at);
CREATE INDEX tasks_due_at ON tasks (due_at) WHERE deleted_at IS NULL;
CREATE INDEX tasks_projeto ON tasks (project_id);
CREATE INDEX tasks_area ON tasks (area_id);
CREATE INDEX projects_updated_at ON projects (updated_at);
CREATE INDEX areas_updated_at ON areas (updated_at);

INSERT INTO areas (id, name, sort, created_at, updated_at, deleted_at) VALUES
  ('01a283df-9e00-7000-8000-000000000001', 'Trabalho', 1, '2026-12-17T12:00:00.000Z', '2026-12-17T12:00:00.000Z', NULL),
  ('01a283df-9e00-7000-8000-000000000002', 'Pessoal', 2, '2026-12-17T12:00:00.000Z', '2026-12-17T12:00:00.000Z', NULL),
  ('01a283df-9e00-7000-8000-000000000003', 'Compras', 3, '2026-12-17T12:00:00.000Z', '2026-12-17T12:00:00.000Z', NULL),
  ('01a283df-9e00-7000-8000-000000000004', 'Aprendizado', 4, '2026-12-17T12:00:00.000Z', '2026-12-17T12:00:00.000Z', NULL);

INSERT INTO projects (id, name, area_id, notes, archived, created_at, updated_at, deleted_at) VALUES
  ('01a283df-9e00-7000-8000-000000000005', 'Metas 2026', NULL, '', 0, '2026-12-17T12:00:00.000Z', '2026-12-17T12:00:00.000Z', NULL);

INSERT INTO tasks (id, title, notes, area_id, project_id, inbox, pinned, due_at, recurrence, series_id, series_idx, status, completed_at, created_at, updated_at, deleted_at) VALUES
  ('01a283df-9e00-7000-8000-000000000006', 'Revisão semanal', '', NULL, NULL, 0, 0, '2026-12-20T12:00:00.000Z', 'weekly:SUN', '01a283df-9e00-7000-8000-000000000006', 0, 'open', NULL, '2026-12-17T12:00:00.000Z', '2026-12-17T12:00:00.000Z', NULL);
