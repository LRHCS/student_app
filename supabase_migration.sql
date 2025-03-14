-- Add friends column to profiles table
ALTER TABLE profiles ADD COLUMN IF NOT EXISTS friends UUID[] DEFAULT '{}';

-- Update existing profiles to have an empty friends array if null
UPDATE profiles SET friends = '{}' WHERE friends IS NULL; 

-- Alter achievements table to change name and description columns to jsonb type
ALTER TABLE achievements 
  ALTER COLUMN name TYPE jsonb USING name::jsonb,
  ALTER COLUMN description TYPE jsonb USING description::jsonb; 