INSERT INTO app_role(name) VALUES ('CONSUMER');
CREATE UNIQUE INDEX app_user_email_normalized ON app_user(lower(email));
CREATE TABLE resident_report (
 id uuid PRIMARY KEY,
 owner_id uuid NOT NULL REFERENCES app_user(id),
 location varchar(180) NOT NULL,
 description varchar(1200) NOT NULL,
 image text,
 asset varchar(100) NOT NULL DEFAULT '',
 history jsonb NOT NULL,
 created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX resident_report_owner_time ON resident_report(owner_id,created_at DESC);
