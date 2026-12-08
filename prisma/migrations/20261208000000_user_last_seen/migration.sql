-- Presence marker: updated by an authenticated heartbeat while a person is
-- using the web or mobile app, so chats can show active/offline status.
ALTER TABLE "users" ADD COLUMN "last_seen_at" TIMESTAMPTZ(6);
