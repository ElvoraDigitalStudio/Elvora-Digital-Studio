CREATE TABLE support_threads (
  id TEXT PRIMARY KEY,
  visitor_id TEXT NOT NULL,
  visitor_email TEXT NOT NULL,
  subject TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'open' CHECK (status IN ('open', 'resolved')),
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX support_one_open ON support_threads (visitor_id) WHERE status = 'open';
--> statement-breakpoint
CREATE INDEX support_threads_updated ON support_threads (updated_at DESC);
--> statement-breakpoint
CREATE TABLE support_messages (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  thread_id TEXT NOT NULL REFERENCES support_threads(id),
  sender TEXT NOT NULL CHECK (sender IN ('visitor', 'staff')),
  body TEXT NOT NULL,
  created_at INTEGER NOT NULL,
  client_id TEXT NOT NULL,
  UNIQUE (thread_id, sender, client_id)
);
--> statement-breakpoint
CREATE INDEX support_messages_thread ON support_messages (thread_id, id);
--> statement-breakpoint
CREATE TABLE consultations (
  id TEXT PRIMARY KEY,
  visitor_id TEXT NOT NULL,
  visitor_email TEXT NOT NULL,
  slot TEXT NOT NULL,
  topic TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'confirmed', 'declined', 'cancelled')),
  created_at INTEGER NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX consultation_active_request ON consultations (visitor_id, slot) WHERE status IN ('pending', 'confirmed');
--> statement-breakpoint
CREATE UNIQUE INDEX consultation_confirmed_slot ON consultations (slot) WHERE status = 'confirmed';
--> statement-breakpoint
CREATE INDEX consultation_visitor_history ON consultations (visitor_id, created_at DESC);
