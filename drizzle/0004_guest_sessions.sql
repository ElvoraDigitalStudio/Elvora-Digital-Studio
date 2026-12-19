CREATE TABLE guest_sessions (
  token_hash TEXT PRIMARY KEY,
  visitor_id TEXT NOT NULL UNIQUE,
  name TEXT NOT NULL,
  email TEXT NOT NULL,
  source_hash TEXT NOT NULL,
  created_at INTEGER NOT NULL,
  expires_at INTEGER NOT NULL
);
--> statement-breakpoint
CREATE INDEX guest_rate ON guest_sessions(source_hash, created_at);
--> statement-breakpoint
CREATE INDEX guest_expiry ON guest_sessions(expires_at);
