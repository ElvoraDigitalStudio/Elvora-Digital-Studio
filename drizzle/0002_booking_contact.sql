ALTER TABLE consultations ADD COLUMN contact_type TEXT CHECK (contact_type IN ('email', 'phone'));
--> statement-breakpoint
ALTER TABLE consultations ADD COLUMN contact_value TEXT;
