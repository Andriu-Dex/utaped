-- Functions an account may perform; they only narrow candidate lists. Per-document incompatibility is enforced separately.
-- Existing and imported accounts keep every function so current assignments remain valid.
ALTER TABLE app_user ADD COLUMN can_elaborate boolean NOT NULL DEFAULT true;
ALTER TABLE app_user ADD COLUMN can_review boolean NOT NULL DEFAULT true;
ALTER TABLE app_user ADD COLUMN can_validate boolean NOT NULL DEFAULT true;
ALTER TABLE app_user ADD COLUMN can_approve boolean NOT NULL DEFAULT true;
ALTER TABLE app_user ADD CONSTRAINT app_user_capability_check CHECK (can_elaborate OR can_review OR can_validate OR can_approve);
