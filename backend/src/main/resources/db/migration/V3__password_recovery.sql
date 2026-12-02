ALTER TABLE app_user
    ADD COLUMN reset_hash varchar(64) UNIQUE,
    ADD COLUMN reset_requested_at timestamptz,
    ADD COLUMN password_reset_at timestamptz;
