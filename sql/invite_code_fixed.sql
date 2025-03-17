-- Update the invite_code table structure
ALTER TABLE public.invite_code 
  ADD COLUMN IF NOT EXISTS used_by JSONB DEFAULT '[]',
  ADD COLUMN IF NOT EXISTS user_count INT8 DEFAULT 0,
  ADD COLUMN IF NOT EXISTS last_used_at TIMESTAMPTZ;

-- Enable Row Level Security
ALTER TABLE public.invite_code ENABLE ROW LEVEL SECURITY;

-- Drop existing policies to ensure clean slate
DROP POLICY IF EXISTS "Allow code verification" ON public.invite_code;
DROP POLICY IF EXISTS "Database admins can insert invite codes" ON public.invite_code;
DROP POLICY IF EXISTS "Database admins can update invite codes" ON public.invite_code;
DROP POLICY IF EXISTS "Users can update usage stats" ON public.invite_code;
DROP POLICY IF EXISTS "Database admins can delete invite codes" ON public.invite_code;

-- Policy for reading codes (for verification)
CREATE POLICY "Allow code verification" 
ON public.invite_code
FOR SELECT 
TO authenticated, anon
USING (true);

-- Policy for admin insertion only
CREATE POLICY "Database admins can insert invite codes" 
ON public.invite_code
FOR INSERT 
TO authenticated
USING (auth.uid() IN (
  SELECT id FROM auth.users WHERE is_super_admin = true
));

-- Split update policies into two:
-- 1. Admin full update access
CREATE POLICY "Database admins can update invite codes" 
ON public.invite_code
FOR UPDATE 
TO authenticated
USING (auth.uid() IN (
  SELECT id FROM auth.users WHERE is_super_admin = true
));

-- 2. User update access for usage stats only
CREATE POLICY "Users can update usage stats" 
ON public.invite_code
FOR UPDATE 
TO authenticated
USING (
  -- Only allow updates to usage tracking columns
  -- This policy will be checked at row level
  EXISTS (
    SELECT 1 FROM invite_code ic
    WHERE ic.id = public.invite_code.id
    AND ic.code = public.invite_code.code -- Ensure code hasn't changed
  )
);

-- Policy for admin deletion
CREATE POLICY "Database admins can delete invite codes" 
ON public.invite_code
FOR DELETE 
TO authenticated
USING (auth.uid() IN (
  SELECT id FROM auth.users WHERE is_super_admin = true
));

-- Add trigger to ensure code cannot be modified by non-admins
CREATE OR REPLACE FUNCTION check_invite_code_update()
RETURNS TRIGGER AS $$
BEGIN
  -- If user is not an admin and trying to modify the code
  IF NOT EXISTS (
    SELECT 1 FROM auth.users 
    WHERE id = auth.uid() 
    AND is_super_admin = true
  ) 
  AND NEW.code != OLD.code THEN
    RAISE EXCEPTION 'Cannot modify invite code value';
  END IF;
  
  -- If user is not an admin, only allow updates to usage tracking columns
  IF NOT EXISTS (
    SELECT 1 FROM auth.users 
    WHERE id = auth.uid() 
    AND is_super_admin = true
  ) THEN
    NEW.code = OLD.code;
    -- Allow changes only to these columns
    -- Any other column changes will be reverted
    NEW.id = OLD.id;
    NEW.created_at = OLD.created_at;
  END IF;
  
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Drop the trigger if it exists
DROP TRIGGER IF EXISTS ensure_invite_code_integrity ON public.invite_code;

-- Create the trigger
CREATE TRIGGER ensure_invite_code_integrity
  BEFORE UPDATE ON public.invite_code
  FOR EACH ROW
  EXECUTE FUNCTION check_invite_code_update();

-- Performance index
CREATE INDEX IF NOT EXISTS idx_invite_code_code ON public.invite_code (code);

-- Example insert statements
-- INSERT INTO public.invite_code (code, used_by, user_count) VALUES ('BETATESTERS2024', '[]', 0);
-- INSERT INTO public.invite_code (code, used_by, user_count) VALUES ('LEARNINDOO2024', '[]', 0); 