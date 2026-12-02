PRAGMA foreign_keys = ON;

-- Weekly reports: the treasurer's summary numbers for one week plus redacted page images
-- (stored in R2, see weekly_report_pages.file_key). Drafts can be changed; published
-- reports are permanent. A mistake is fixed by publishing a new report that points at
-- the old one through corrects_report_id.
CREATE TABLE weekly_reports (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  start_date TEXT NOT NULL CHECK (start_date GLOB '[0-9][0-9][0-9][0-9]-[0-9][0-9]-[0-9][0-9]'),
  end_date TEXT NOT NULL CHECK (end_date GLOB '[0-9][0-9][0-9][0-9]-[0-9][0-9]-[0-9][0-9]'),
  opening_balance INTEGER NOT NULL CHECK (typeof(opening_balance) = 'integer'),
  closing_balance INTEGER NOT NULL CHECK (typeof(closing_balance) = 'integer'),
  total_income INTEGER NOT NULL CHECK (typeof(total_income) = 'integer' AND total_income >= 0),
  total_expense INTEGER NOT NULL CHECK (typeof(total_expense) = 'integer' AND total_expense >= 0),
  note TEXT CHECK (note IS NULL OR length(note) <= 300),
  page_count INTEGER NOT NULL DEFAULT 0 CHECK (page_count BETWEEN 0 AND 10),
  status TEXT NOT NULL DEFAULT 'draft' CHECK (status IN ('draft', 'published')),
  corrects_report_id INTEGER REFERENCES weekly_reports(id) ON DELETE RESTRICT,
  created_by INTEGER NOT NULL REFERENCES admins(telegram_id) ON DELETE RESTRICT,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  published_at TEXT,
  CHECK (end_date >= start_date),
  CHECK ((status = 'published') = (published_at IS NOT NULL)),
  CHECK (status = 'draft' OR page_count >= 1),
  CHECK (corrects_report_id IS NULL OR length(trim(COALESCE(note, ''))) > 0)
);

CREATE TABLE weekly_report_pages (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  report_id INTEGER NOT NULL REFERENCES weekly_reports(id) ON DELETE RESTRICT,
  page_number INTEGER NOT NULL CHECK (page_number BETWEEN 1 AND 10),
  file_key TEXT NOT NULL UNIQUE,
  UNIQUE (report_id, page_number)
);

CREATE INDEX weekly_reports_status_dates_idx ON weekly_reports(status, end_date, start_date);
CREATE INDEX weekly_reports_corrects_idx ON weekly_reports(corrects_report_id);

-- New reports always start as drafts, so every publish goes through the checks below.
CREATE TRIGGER weekly_reports_insert_draft_only
BEFORE INSERT ON weekly_reports
WHEN NEW.status <> 'draft' OR NEW.published_at IS NOT NULL
BEGIN
  SELECT RAISE(ABORT, 'Weekly reports must be created as drafts');
END;

-- Overlap rule: a report may not share any day with another published report, unless
-- that report is the one being corrected, or it has already been replaced by a
-- published correction. The same check runs when a draft is created and when it is
-- published (another report may have been published in between).
CREATE TRIGGER weekly_reports_validate_insert
BEFORE INSERT ON weekly_reports
BEGIN
  SELECT CASE WHEN EXISTS (
    SELECT 1 FROM weekly_reports r
    WHERE r.status = 'published'
      AND r.start_date <= NEW.end_date AND r.end_date >= NEW.start_date
      AND r.id IS NOT NEW.corrects_report_id
      AND NOT EXISTS (
        SELECT 1 FROM weekly_reports c WHERE c.corrects_report_id = r.id AND c.status = 'published'
      )
  ) THEN RAISE(ABORT, 'Weekly report dates overlap a published report') END;
  SELECT CASE WHEN NEW.corrects_report_id IS NOT NULL AND NOT EXISTS (
    SELECT 1 FROM weekly_reports r
    WHERE r.id = NEW.corrects_report_id AND r.status = 'published'
      AND NOT EXISTS (
        SELECT 1 FROM weekly_reports c WHERE c.corrects_report_id = r.id AND c.status = 'published'
      )
  ) THEN RAISE(ABORT, 'Only a published, uncorrected report can be corrected') END;
END;

-- Published reports are permanent.
CREATE TRIGGER weekly_reports_published_no_update
BEFORE UPDATE ON weekly_reports
WHEN OLD.status = 'published'
BEGIN
  SELECT RAISE(ABORT, 'Published weekly reports cannot be changed');
END;

CREATE TRIGGER weekly_reports_published_no_delete
BEFORE DELETE ON weekly_reports
WHEN OLD.status = 'published'
BEGIN
  SELECT RAISE(ABORT, 'Published weekly reports cannot be deleted');
END;

-- Drafts may only change their page count or be published; the numbers a reader sees
-- are exactly the numbers the draft was created with.
CREATE TRIGGER weekly_reports_draft_fields_fixed
BEFORE UPDATE ON weekly_reports
WHEN OLD.status = 'draft' AND (
  NEW.start_date IS NOT OLD.start_date OR NEW.end_date IS NOT OLD.end_date
  OR NEW.opening_balance IS NOT OLD.opening_balance OR NEW.closing_balance IS NOT OLD.closing_balance
  OR NEW.total_income IS NOT OLD.total_income OR NEW.total_expense IS NOT OLD.total_expense
  OR NEW.note IS NOT OLD.note OR NEW.corrects_report_id IS NOT OLD.corrects_report_id
  OR NEW.created_by IS NOT OLD.created_by OR NEW.created_at IS NOT OLD.created_at
  OR NEW.id IS NOT OLD.id
)
BEGIN
  SELECT RAISE(ABORT, 'Draft details cannot be changed; create a new draft');
END;

CREATE TRIGGER weekly_reports_validate_publish
BEFORE UPDATE OF status ON weekly_reports
WHEN OLD.status = 'draft' AND NEW.status = 'published'
BEGIN
  SELECT CASE WHEN NEW.page_count < 1 OR NEW.page_count <> (
    SELECT COUNT(*) FROM weekly_report_pages p WHERE p.report_id = NEW.id
  ) THEN RAISE(ABORT, 'Upload the report pages before publishing') END;
  SELECT CASE WHEN EXISTS (
    SELECT 1 FROM weekly_reports r
    WHERE r.status = 'published' AND r.id <> NEW.id
      AND r.start_date <= NEW.end_date AND r.end_date >= NEW.start_date
      AND r.id IS NOT NEW.corrects_report_id
      AND NOT EXISTS (
        SELECT 1 FROM weekly_reports c WHERE c.corrects_report_id = r.id AND c.status = 'published'
      )
  ) THEN RAISE(ABORT, 'Weekly report dates overlap a published report') END;
  SELECT CASE WHEN NEW.corrects_report_id IS NOT NULL AND NOT EXISTS (
    SELECT 1 FROM weekly_reports r
    WHERE r.id = NEW.corrects_report_id AND r.status = 'published'
      AND NOT EXISTS (
        SELECT 1 FROM weekly_reports c WHERE c.corrects_report_id = r.id AND c.status = 'published'
      )
  ) THEN RAISE(ABORT, 'Only a published, uncorrected report can be corrected') END;
END;

-- Pages can only be added to or removed from drafts, and never edited in place.
CREATE TRIGGER weekly_report_pages_draft_insert_only
BEFORE INSERT ON weekly_report_pages
WHEN NOT EXISTS (SELECT 1 FROM weekly_reports r WHERE r.id = NEW.report_id AND r.status = 'draft')
BEGIN
  SELECT RAISE(ABORT, 'Pages can only be added to a draft report');
END;

CREATE TRIGGER weekly_report_pages_no_update
BEFORE UPDATE ON weekly_report_pages
BEGIN
  SELECT RAISE(ABORT, 'Report pages cannot be changed');
END;

CREATE TRIGGER weekly_report_pages_published_no_delete
BEFORE DELETE ON weekly_report_pages
WHEN EXISTS (SELECT 1 FROM weekly_reports r WHERE r.id = OLD.report_id AND r.status = 'published')
BEGIN
  SELECT RAISE(ABORT, 'Pages of a published report cannot be deleted');
END;
