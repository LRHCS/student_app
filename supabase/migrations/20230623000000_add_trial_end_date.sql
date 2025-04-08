-- Add trial_end_date column to profiles table
ALTER TABLE public.profiles 
ADD COLUMN IF NOT EXISTS trial_end_date timestamp with time zone;

-- Create an index to speed up trial expiration queries
CREATE INDEX IF NOT EXISTS profiles_trial_end_date_idx ON public.profiles (trial_end_date);

-- Comment on the column
COMMENT ON COLUMN public.profiles.trial_end_date IS 'The date when the user''s free trial expires'; 