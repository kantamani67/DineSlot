CREATE TABLE IF NOT EXISTS manager (singleton INTEGER PRIMARY KEY CHECK(singleton=1), account TEXT NOT NULL);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS restaurants (
 id TEXT PRIMARY KEY, name TEXT NOT NULL, area TEXT NOT NULL, style TEXT NOT NULL,
 slots TEXT NOT NULL, capacity INTEGER NOT NULL, seats INTEGER NOT NULL,
 menu TEXT NOT NULL, active INTEGER NOT NULL DEFAULT 1
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS reservations (
 id TEXT PRIMARY KEY, venue TEXT NOT NULL REFERENCES restaurants(id), account TEXT NOT NULL,
 day TEXT NOT NULL, slot TEXT NOT NULL, guests INTEGER NOT NULL, items TEXT NOT NULL,
 total INTEGER NOT NULL, cancelled INTEGER NOT NULL DEFAULT 0,
 created TEXT DEFAULT CURRENT_TIMESTAMP
);
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS occupancy ON reservations(venue,day,slot,cancelled);
--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS one_sitting ON reservations(account,day,slot) WHERE cancelled=0;
