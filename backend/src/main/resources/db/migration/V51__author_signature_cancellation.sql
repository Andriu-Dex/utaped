-- Cancelled author signatures stay as history; only active rows count toward the signing sequence.
ALTER TABLE signed_document_artifact ADD COLUMN cancelled_at timestamptz;
ALTER TABLE signed_document_artifact ADD COLUMN cancelled_by uuid REFERENCES app_user(id);
ALTER TABLE signed_document_artifact ADD CONSTRAINT signed_document_artifact_cancellation_check
    CHECK ((cancelled_at IS NULL) = (cancelled_by IS NULL));

ALTER TABLE personal_notification DROP CONSTRAINT personal_notification_kind_check;
ALTER TABLE personal_notification ADD CONSTRAINT personal_notification_kind_check CHECK(kind IN
 ('MEMBERSHIP_ASSIGNED','MEMBERSHIP_REMOVED','T1_PREVIEW_GENERATED','T2_PREVIEW_GENERATED','REVIEW_TASK_ASSIGNED','DOCUMENT_RETURNED','DOCUMENT_APPROVED','DOCUMENT_VALIDATED','ACTIVITY_EXTENSION_GRANTED','DOCUMENT_ARCHIVED','ACTIVITY_DEADLINE_NEAR','EVIDENCE_MISSING','ADMIN_PASSWORD_RESET','COORDINATOR_PASSWORD_RESET','AUTHOR_SIGNATURE_REQUESTED','AUTHOR_SIGNATURES_CANCELLED'));
