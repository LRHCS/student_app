-- Create enum type for invitation status
CREATE TYPE invitation_status AS ENUM ('pending', 'accepted', 'declined', 'canceled');

-- Create game_invitations table
CREATE TABLE IF NOT EXISTS game_invitations (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  sender_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  receiver_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  status invitation_status NOT NULL DEFAULT 'pending',
  game_type TEXT NOT NULL,
  sent_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  sender_name TEXT,
  metadata JSONB DEFAULT '{}', -- Contains: exam_id, sender_ready, receiver_ready, etc.
  
  -- Timestamps
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Example metadata format for flashcard_race:
-- {
--   "exam_id": "123e4567-e89b-12d3-a456-426614174000",
--   "sender_ready": true,
--   "receiver_ready": false
-- }

-- Create indexes for faster lookups
CREATE INDEX IF NOT EXISTS game_invitations_sender_id_idx ON game_invitations(sender_id);
CREATE INDEX IF NOT EXISTS game_invitations_receiver_id_idx ON game_invitations(receiver_id);
CREATE INDEX IF NOT EXISTS game_invitations_status_idx ON game_invitations(status);
CREATE INDEX IF NOT EXISTS game_invitations_metadata_exam_id_idx ON game_invitations((metadata->>'exam_id')); -- Index for exam_id in metadata

-- Add updated_at trigger
CREATE OR REPLACE FUNCTION update_modified_column()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER update_game_invitations_updated_at
BEFORE UPDATE ON game_invitations
FOR EACH ROW
EXECUTE FUNCTION update_modified_column();

-- Setup Row Level Security
ALTER TABLE game_invitations ENABLE ROW LEVEL SECURITY;

-- RLS Policies - Only allow access to invitations you sent or received
CREATE POLICY game_invitations_sender_policy ON game_invitations 
  FOR ALL USING (auth.uid() = sender_id);
  
CREATE POLICY game_invitations_receiver_policy ON game_invitations 
  FOR ALL USING (auth.uid() = receiver_id);

-- Add realtime publication for listening to changes
ALTER PUBLICATION supabase_realtime ADD TABLE game_invitations;

-- Comment
COMMENT ON TABLE game_invitations IS 'Stores game invitations between users for different game types'; 