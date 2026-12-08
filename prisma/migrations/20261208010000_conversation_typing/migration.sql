-- Ephemeral typing marker for direct chats. Clients stamp this while composing;
-- chats show a typing indicator while it is recent.
ALTER TABLE "conversation_participants" ADD COLUMN "typing_at" TIMESTAMPTZ(6);
