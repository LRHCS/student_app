-- Add user_basic_info column to profiles table
ALTER TABLE profiles ADD COLUMN IF NOT EXISTS user_basic_info JSONB DEFAULT '{}'::jsonb;

-- Update existing profiles to have an empty user_basic_info object if null
UPDATE profiles SET user_basic_info = '{}'::jsonb WHERE user_basic_info IS NULL; 