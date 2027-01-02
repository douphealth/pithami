-- wrangler d1 execute pithami-orders --remote --file functions/schema.sql
CREATE TABLE IF NOT EXISTS orders (ref TEXT PRIMARY KEY, code TEXT NOT NULL UNIQUE, session TEXT NOT NULL UNIQUE, intent TEXT, status TEXT NOT NULL, amount INTEGER NOT NULL, currency TEXT NOT NULL, live INTEGER NOT NULL, who TEXT, created INTEGER NOT NULL, paid INTEGER, delivered INTEGER, refunded INTEGER, restored INTEGER, note TEXT);
CREATE INDEX IF NOT EXISTS orders_intent ON orders (intent);
CREATE TABLE IF NOT EXISTS events (id TEXT PRIMARY KEY, type TEXT NOT NULL, at INTEGER NOT NULL);
CREATE TABLE IF NOT EXISTS refunds (intent TEXT PRIMARY KEY, at INTEGER NOT NULL);
