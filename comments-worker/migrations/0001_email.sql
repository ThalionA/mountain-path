-- 2026-10-09: optional commenter email for new-comment notifications.
ALTER TABLE comments ADD COLUMN email TEXT;
