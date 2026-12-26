ALTER TABLE recurring_transactions ADD COLUMN variable INTEGER NOT NULL DEFAULT 0 CHECK (variable IN (0, 1));
ALTER TABLE task_details ADD COLUMN bill_id TEXT;
ALTER TABLE task_details ADD COLUMN paid_cents INTEGER;
