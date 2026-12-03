CREATE TABLE contact_requests (
  id TEXT PRIMARY KEY NOT NULL,
  name TEXT NOT NULL,
  email TEXT NOT NULL,
  phone TEXT NOT NULL,
  plan TEXT NOT NULL,
  message TEXT NOT NULL,
  created_at INTEGER NOT NULL
);
--> statement-breakpoint
CREATE INDEX contact_recent ON contact_requests (created_at DESC, id);
--> statement-breakpoint
CREATE INDEX contact_email_recent ON contact_requests (email, created_at DESC);
