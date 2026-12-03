-- Profile photo, stored already re-encoded (square JPEG) so no uploaded bytes or metadata are kept.
CREATE TABLE user_avatar (
    user_id UUID PRIMARY KEY REFERENCES app_user(id) ON DELETE CASCADE,
    image BYTEA NOT NULL,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
