-- Add permissions JSONB column if it doesn't exist
DO $$ 
BEGIN
    IF NOT EXISTS (
        SELECT FROM information_schema.columns 
        WHERE table_name = 'lessons' AND column_name = 'permissions'
    ) THEN
        ALTER TABLE public.lessons ADD COLUMN permissions JSONB DEFAULT '{}'::jsonb;
    END IF;
END $$;

-- Drop existing policies
DROP POLICY IF EXISTS "Users can update shared notes" ON public.lessons;

-- Create a policy that allows users with edit permission to update notes shared with them
CREATE POLICY "Users with edit permission can update shared notes"
    ON public.lessons
    FOR UPDATE
    USING (
        auth.uid()::text = ANY(shared_list) 
        AND 
        (permissions->(auth.uid()::text))::text = '"edit"'
    ); 