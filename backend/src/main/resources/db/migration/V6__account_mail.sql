CREATE TABLE account_mail (
    id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    applicant uuid NOT NULL REFERENCES app_user(id) ON DELETE CASCADE,
    recipient uuid NOT NULL REFERENCES app_user(id) ON DELETE CASCADE,
    kind text NOT NULL CHECK (kind IN ('Consumer','Engineer','Approval')),
    attempts int NOT NULL DEFAULT 0,
    next_try timestamptz NOT NULL DEFAULT now(),
    UNIQUE(applicant,recipient,kind)
);
CREATE INDEX idx_account_mail_due ON account_mail(next_try);

