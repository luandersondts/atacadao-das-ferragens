-- Atacadão das Ferragens — esquema inicial

CREATE TABLE categories (
  id           INTEGER PRIMARY KEY AUTOINCREMENT,
  slug         TEXT    NOT NULL UNIQUE,
  name         TEXT    NOT NULL,
  family       TEXT    NOT NULL,
  description  TEXT    NOT NULL DEFAULT '',
  sort_order   INTEGER NOT NULL DEFAULT 0,
  created_at   TEXT    NOT NULL DEFAULT (datetime('now')),
  updated_at   TEXT    NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE products (
  id           INTEGER PRIMARY KEY AUTOINCREMENT,
  slug         TEXT    NOT NULL UNIQUE,
  name         TEXT    NOT NULL,
  code         TEXT,
  category_id  INTEGER NOT NULL REFERENCES categories(id) ON DELETE RESTRICT,
  colors       TEXT    NOT NULL DEFAULT '[]',   -- JSON: ["Branco","Preto"]
  description  TEXT    NOT NULL DEFAULT '',
  specs        TEXT    NOT NULL DEFAULT '[]',   -- JSON: [{"label":"Medidas","value":"..."}]
  image_url    TEXT,
  is_new       INTEGER NOT NULL DEFAULT 0,
  is_active    INTEGER NOT NULL DEFAULT 1,
  sort_order   INTEGER NOT NULL DEFAULT 0,
  search_text  TEXT    NOT NULL DEFAULT '',     -- texto normalizado (minúsculo, sem acentos)
  created_at   TEXT    NOT NULL DEFAULT (datetime('now')),
  updated_at   TEXT    NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX idx_products_category ON products(category_id, is_active, sort_order);
CREATE INDEX idx_products_new ON products(is_new, is_active);

CREATE TABLE stores (
  id            INTEGER PRIMARY KEY AUTOINCREMENT,
  slug          TEXT    NOT NULL UNIQUE,
  name          TEXT    NOT NULL,
  city          TEXT    NOT NULL,
  state         TEXT    NOT NULL DEFAULT 'BA',
  neighborhood  TEXT    NOT NULL DEFAULT '',
  address       TEXT    NOT NULL DEFAULT '',
  postal_code   TEXT    NOT NULL DEFAULT '',
  phone         TEXT    NOT NULL DEFAULT '',
  whatsapp      TEXT    NOT NULL DEFAULT '',
  email         TEXT    NOT NULL DEFAULT '',
  hours         TEXT    NOT NULL DEFAULT '',
  maps_url      TEXT    NOT NULL DEFAULT '',
  is_active     INTEGER NOT NULL DEFAULT 1,
  sort_order    INTEGER NOT NULL DEFAULT 0,
  updated_at    TEXT    NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE settings (
  key    TEXT PRIMARY KEY,
  value  TEXT NOT NULL
);

CREATE TABLE messages (
  id           INTEGER PRIMARY KEY AUTOINCREMENT,
  name         TEXT    NOT NULL,
  email        TEXT    NOT NULL DEFAULT '',
  phone        TEXT    NOT NULL DEFAULT '',
  store_id     INTEGER REFERENCES stores(id) ON DELETE SET NULL,
  product_id   INTEGER REFERENCES products(id) ON DELETE SET NULL,
  subject      TEXT    NOT NULL,
  message      TEXT    NOT NULL,
  ip_hash      TEXT    NOT NULL DEFAULT '',
  read_at      TEXT,
  created_at   TEXT    NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX idx_messages_created ON messages(created_at DESC);

CREATE TABLE admin_users (
  id             INTEGER PRIMARY KEY AUTOINCREMENT,
  email          TEXT    NOT NULL UNIQUE COLLATE NOCASE,
  name           TEXT    NOT NULL,
  password_hash  TEXT    NOT NULL,
  last_login_at  TEXT,
  created_at     TEXT    NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE sessions (
  id          TEXT    PRIMARY KEY,               -- SHA-256 do token do cookie
  user_id     INTEGER NOT NULL REFERENCES admin_users(id) ON DELETE CASCADE,
  expires_at  INTEGER NOT NULL,                  -- epoch (s)
  created_at  INTEGER NOT NULL
);
CREATE INDEX idx_sessions_user ON sessions(user_id);

CREATE TABLE rate_limits (
  key       TEXT    PRIMARY KEY,
  count     INTEGER NOT NULL,
  reset_at  INTEGER NOT NULL                     -- epoch (s)
);
