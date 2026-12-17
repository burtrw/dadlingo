CREATE TABLE sessions (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  kid TEXT NOT NULL,
  topic TEXT, unit INTEGER, unit_name TEXT, lesson INTEGER,
  mode TEXT, outcome TEXT,
  right_n INTEGER, wrong_n INTEGER, xp INTEGER, best_combo INTEGER, hearts INTEGER,
  started_at INTEGER, ended_at INTEGER, duration_s INTEGER,
  day TEXT, tz TEXT, misses TEXT, emailed INTEGER DEFAULT 0,
  created_at TEXT DEFAULT (datetime('now'))
);
CREATE INDEX sessions_kid_day ON sessions (kid, day);
