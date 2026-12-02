CREATE TABLE assistant_usage (
  visitor_id TEXT PRIMARY KEY,
  window_start INTEGER NOT NULL,
  requests INTEGER NOT NULL
);
