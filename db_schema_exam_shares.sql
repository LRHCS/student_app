-- Create exam_shares table for tracking exam access permissions
CREATE TABLE IF NOT EXISTS public.exam_shares (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  exam_id UUID NOT NULL REFERENCES public.exams(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  role TEXT NOT NULL DEFAULT 'viewer', -- viewer, editor, admin
  source TEXT NULL, -- where the share came from (e.g., game_invitation)
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  created_by UUID NULL REFERENCES public.profiles(id) ON DELETE SET NULL,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  expires_at TIMESTAMPTZ NULL -- NULL means no expiration
);

-- Indexes for faster lookups
CREATE INDEX IF NOT EXISTS exam_shares_exam_id_idx ON public.exam_shares(exam_id);
CREATE INDEX IF NOT EXISTS exam_shares_user_id_idx ON public.exam_shares(user_id);

-- Add updated_at trigger
CREATE OR REPLACE FUNCTION update_exam_shares_updated_at()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER update_exam_shares_updated_at
BEFORE UPDATE ON public.exam_shares
FOR EACH ROW
EXECUTE FUNCTION update_exam_shares_updated_at();

-- Row Level Security
ALTER TABLE public.exam_shares ENABLE ROW LEVEL SECURITY;

-- RLS Policies
-- Users can see shares related to their own exams or shared with them
CREATE POLICY exam_shares_select_policy ON public.exam_shares 
  FOR SELECT USING (
    auth.uid() = user_id OR 
    EXISTS (SELECT 1 FROM public.exams WHERE exams.id = exam_shares.exam_id AND exams.uid = auth.uid())
  );

-- Users can create shares for exams they own
CREATE POLICY exam_shares_insert_policy ON public.exam_shares 
  FOR INSERT WITH CHECK (
    EXISTS (SELECT 1 FROM public.exams WHERE exams.id = exam_shares.exam_id AND exams.uid = auth.uid())
  );

-- Users can update/delete their own exam shares
CREATE POLICY exam_shares_modify_policy ON public.exam_shares 
  FOR ALL USING (
    EXISTS (SELECT 1 FROM public.exams WHERE exams.id = exam_shares.exam_id AND exams.uid = auth.uid())
  );

-- Add realtime publication for listening to changes
ALTER PUBLICATION supabase_realtime ADD TABLE public.exam_shares;

-- Comment
COMMENT ON TABLE public.exam_shares IS 'Stores who has access to which exams'; 