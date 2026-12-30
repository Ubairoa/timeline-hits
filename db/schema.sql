-- Timeline Hits - Neon PostgreSQL Schema
-- Import this file into your Neon database (Lakebase Postgres)

CREATE TABLE IF NOT EXISTS rooms (
  code VARCHAR(8) PRIMARY KEY,
  room_state JSONB,
  lobby_players JSONB NOT NULL DEFAULT '[]'::jsonb,
  version INTEGER NOT NULL DEFAULT 1,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS room_actions (
  id BIGSERIAL PRIMARY KEY,
  room_code VARCHAR(8) NOT NULL REFERENCES rooms(code) ON DELETE CASCADE,
  action JSONB NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Index for fast polling of new controller actions per room
CREATE INDEX IF NOT EXISTS idx_room_actions_room_id
  ON room_actions (room_code, id);

-- Index for fast cleanup of expired/inactive rooms (e.g. older than 24 hours)
CREATE INDEX IF NOT EXISTS idx_rooms_updated_at
  ON rooms (updated_at);
