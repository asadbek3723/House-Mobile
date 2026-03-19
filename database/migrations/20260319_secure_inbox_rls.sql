-- Migration: Secure Admin Inbox and Notifications
-- This migration enforces Row Level Security (RLS) to prevent data leaking.

-- 1. Secure Notifications Table
ALTER TABLE notifications ENABLE ROW LEVEL SECURITY;

-- Drop existing policies if they conflict (example)
DROP POLICY IF EXISTS "Users can view their own and global notifications" ON notifications;

-- Create strict policy: User can only see their targeted notifications or global ones
CREATE POLICY "Users can only see directed and global notifications" ON notifications
    FOR SELECT
    USING (
        user_id = auth.uid() OR
        target = 'all' OR
        (target = 'seller' AND EXISTS (SELECT 1 FROM profiles WHERE id = auth.uid() AND role = 'seller')) OR
        (target = 'admin' AND EXISTS (SELECT 1 FROM profiles WHERE id = auth.uid() AND role = 'super_admin'))
    );

-- Users should not be able to insert notifications directly
CREATE POLICY "Only admins can insert notifications" ON notifications
    FOR INSERT
    WITH CHECK (
        EXISTS (SELECT 1 FROM profiles WHERE id = auth.uid() AND role = 'super_admin')
    );

-- 2. Secure Messages and Conversations
ALTER TABLE conversations ENABLE ROW LEVEL SECURITY;
ALTER TABLE messages ENABLE ROW LEVEL SECURITY;

-- Users can only view conversations they are participants in
DROP POLICY IF EXISTS "Users can view conversations they are part of" ON conversations;
CREATE POLICY "Users can view conversations they are part of" ON conversations
    FOR SELECT
    USING (
        EXISTS (
            SELECT 1 FROM conversation_participants 
            WHERE conversation_participants.conversation_id = id 
            AND conversation_participants.user_id = auth.uid()
        )
    );

DROP POLICY IF EXISTS "Users can view messages of their conversations" ON messages;
CREATE POLICY "Users can view messages of their conversations" ON messages
    FOR SELECT
    USING (
        EXISTS (
            SELECT 1 FROM conversation_participants 
            WHERE conversation_participants.conversation_id = messages.conversation_id 
            AND conversation_participants.user_id = auth.uid()
        )
    );
