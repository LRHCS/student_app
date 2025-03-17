-- Update the invite_code table structure (if it doesn't already include these columns)
ALTER TABLE public.invite_code 
  ADD COLUMN IF NOT EXISTS used_by JSONB DEFAULT '[]',
  ADD COLUMN IF NOT EXISTS user_count INT8 DEFAULT 0,
  ADD COLUMN IF NOT EXISTS last_used_at TIMESTAMPTZ;

-- Enable Row Level Security on the invite_code table
ALTER TABLE public.invite_code ENABLE ROW LEVEL SECURITY;

-- Create a policy to allow reading codes by anyone (for verification purposes)
CREATE POLICY "Allow code verification" 
ON public.invite_code
FOR SELECT 
TO authenticated, anon
USING (true);

-- Create a policy to allow only database admins to insert new codes
-- This prevents users from creating their own invite codes
CREATE POLICY "Database admins can insert invite codes" 
ON public.invite_code
FOR INSERT 
TO authenticated
USING (auth.uid() IN (
  SELECT id FROM auth.users WHERE is_super_admin = true
));

-- Create a policy to allow only database admins to modify codes
CREATE POLICY "Database admins can update invite codes" 
ON public.invite_code
FOR UPDATE 
TO authenticated
USING (auth.uid() IN (
  SELECT id FROM auth.users WHERE is_super_admin = true
))
WITH CHECK (auth.uid() IN (
  SELECT id FROM auth.users WHERE is_super_admin = true
));

-- Create a policy to allow users to update their usage of a code
-- This allows updating user_count and used_by fields
CREATE POLICY "Users can update usage stats" 
ON public.invite_code
FOR UPDATE 
TO authenticated
USING (true)
WITH CHECK (
  -- Only allow updating specific columns
  (
    (OLD.used_by IS DISTINCT FROM NEW.used_by) OR
    (OLD.user_count IS DISTINCT FROM NEW.user_count) OR
    (OLD.last_used_at IS DISTINCT FROM NEW.last_used_at)
  )
  -- And don't allow modifying the code itself or other sensitive fields
  AND (OLD.code = NEW.code)
);

-- Create a policy to allow only database admins to delete codes
CREATE POLICY "Database admins can delete invite codes" 
ON public.invite_code
FOR DELETE 
TO authenticated
USING (auth.uid() IN (
  SELECT id FROM auth.users WHERE is_super_admin = true
));

-- Add an index to improve query performance for invite code lookups
CREATE INDEX IF NOT EXISTS idx_invite_code_code ON public.invite_code (code);

-- Example of how to add a new invite code using SQL (run this in Supabase SQL editor)
-- INSERT INTO public.invite_code (code, used_by, user_count) VALUES ('BETATESTERS2024', '[]', 0);
-- INSERT INTO public.invite_code (code, used_by, user_count) VALUES ('LEARNINDOO2024', '[]', 0); 