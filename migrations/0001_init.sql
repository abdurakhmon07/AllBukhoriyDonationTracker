PRAGMA foreign_keys = ON;

CREATE TABLE admins (
  telegram_id INTEGER PRIMARY KEY,
  name TEXT NOT NULL,
  role TEXT NOT NULL CHECK (role IN ('owner', 'treasurer', 'viewer')),
  active INTEGER NOT NULL DEFAULT 1 CHECK (active IN (0, 1)),
  added_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE funds (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  name_uz TEXT NOT NULL,
  name_ru TEXT NOT NULL,
  name_en TEXT NOT NULL,
  is_zakat INTEGER NOT NULL DEFAULT 0 CHECK (is_zakat IN (0, 1)),
  active INTEGER NOT NULL DEFAULT 1 CHECK (active IN (0, 1))
);

CREATE TABLE campaigns (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  fund_id INTEGER NOT NULL REFERENCES funds(id) ON DELETE RESTRICT,
  title_uz TEXT NOT NULL,
  title_ru TEXT NOT NULL,
  title_en TEXT NOT NULL,
  goal_amount INTEGER NOT NULL CHECK (goal_amount > 0),
  start_date TEXT NOT NULL,
  end_date TEXT,
  status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'completed', 'closed'))
);

CREATE TABLE zakat_recipients (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  label TEXT NOT NULL,
  eligible INTEGER NOT NULL DEFAULT 1 CHECK (eligible IN (0, 1)),
  active INTEGER NOT NULL DEFAULT 1 CHECK (active IN (0, 1)),
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE transactions (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  type TEXT NOT NULL CHECK (type IN ('income', 'expense')),
  fund_id INTEGER NOT NULL REFERENCES funds(id) ON DELETE RESTRICT,
  campaign_id INTEGER REFERENCES campaigns(id) ON DELETE RESTRICT,
  amount INTEGER NOT NULL CHECK (amount > 0),
  method TEXT CHECK (method IN ('cash', 'bank')),
  purpose TEXT,
  note TEXT,
  recipient_id INTEGER REFERENCES zakat_recipients(id) ON DELETE RESTRICT,
  corrects_id INTEGER REFERENCES transactions(id) ON DELETE RESTRICT,
  created_by INTEGER NOT NULL REFERENCES admins(telegram_id) ON DELETE RESTRICT,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  CHECK (corrects_id IS NULL OR campaign_id IS NULL)
);

CREATE INDEX transactions_fund_date_idx ON transactions(fund_id, created_at);
CREATE INDEX transactions_campaign_idx ON transactions(campaign_id);
CREATE INDEX transactions_correction_idx ON transactions(corrects_id);
CREATE INDEX campaigns_status_idx ON campaigns(status, start_date);

CREATE TRIGGER transactions_no_update
BEFORE UPDATE ON transactions
BEGIN
  SELECT RAISE(ABORT, 'Transactions are immutable');
END;

CREATE TRIGGER transactions_no_delete
BEFORE DELETE ON transactions
BEGIN
  SELECT RAISE(ABORT, 'Transactions cannot be deleted');
END;

CREATE TRIGGER transactions_validate_correction
BEFORE INSERT ON transactions
WHEN NEW.corrects_id IS NOT NULL
BEGIN
  SELECT CASE WHEN NOT EXISTS (
    SELECT 1 FROM transactions original
    WHERE original.id = NEW.corrects_id
      AND original.corrects_id IS NULL
      AND original.fund_id = NEW.fund_id
      AND original.amount = NEW.amount
      AND original.type <> NEW.type
  ) THEN RAISE(ABORT, 'Invalid correction entry') END;
  SELECT CASE WHEN EXISTS (
    SELECT 1 FROM transactions prior WHERE prior.corrects_id = NEW.corrects_id
  ) THEN RAISE(ABORT, 'Transaction already corrected') END;
END;

CREATE TRIGGER transactions_validate_zakat
BEFORE INSERT ON transactions
WHEN NEW.type = 'expense' AND NEW.corrects_id IS NULL
BEGIN
  SELECT CASE WHEN EXISTS (
    SELECT 1 FROM funds f WHERE f.id = NEW.fund_id AND f.is_zakat = 1
  ) AND NOT EXISTS (
    SELECT 1 FROM zakat_recipients r WHERE r.id = NEW.recipient_id AND r.eligible = 1 AND r.active = 1
  ) THEN RAISE(ABORT, 'Zakat expenses require an eligible recipient') END;
  SELECT CASE WHEN EXISTS (
    SELECT 1 FROM funds f WHERE f.id = NEW.fund_id AND f.is_zakat = 0
  ) AND NEW.recipient_id IS NOT NULL
    THEN RAISE(ABORT, 'Zakat recipient cannot be used for this fund') END;
END;

INSERT INTO funds (name_uz, name_ru, name_en, is_zakat) VALUES
  ('Zakot', 'Закят', 'Zakat', 1),
  ('Umumiy sadaqa', 'Общие пожертвования', 'General donations', 0),
  ('Ijara va kommunal', 'Аренда и коммунальные услуги', 'Rent and utilities', 0),
  ('Bino va ta’mirlash', 'Здание и ремонт', 'Building and repairs', 0),
  ('Ramazon', 'Рамадан', 'Ramadan', 0);