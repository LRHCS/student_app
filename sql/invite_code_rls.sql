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

-- Create a policy to allow only database admins to delete codes
CREATE POLICY "Database admins can delete invite codes" 
ON public.invite_code
FOR DELETE 
TO authenticated
USING (auth.uid() IN (
  SELECT id FROM auth.users WHERE is_super_admin = true
));

-- Example of how to add a new invite code using SQL (run this in Supabase SQL editor)
-- INSERT INTO public.invite_code (code) VALUES ('BETATESTERS2024');
-- INSERT INTO public.invite_code (code) VALUES ('LEARNINDOO2024'); 