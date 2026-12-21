-- Token health tracking for connected channels.
--
-- Publishing used to be the only thing that ever touched a token, so an
-- expired token stayed invisible until a post failed. These columns let a
-- daily refresh job record what happened and let the dashboard warn the
-- user *before* a scheduled post dies.

ALTER TABLE channels
  ADD COLUMN IF NOT EXISTS needs_reconnect BOOLEAN NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS last_refresh_at TIMESTAMP,
  ADD COLUMN IF NOT EXISTS last_refresh_error TEXT;

-- The refresh job scans for tokens nearing expiry; without this it is a
-- full table scan on every run.
CREATE INDEX IF NOT EXISTS channels_token_expiry_idx
  ON channels (token_expires_at)
  WHERE connected = true;
