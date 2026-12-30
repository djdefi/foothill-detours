CREATE TABLE IF NOT EXISTS scores (
  day INTEGER NOT NULL,
  browser_key TEXT NOT NULL,
  score INTEGER NOT NULL CHECK (score BETWEEN 0 AND 500 AND score % 25 = 0),
  PRIMARY KEY (day, browser_key)
) WITHOUT ROWID;
