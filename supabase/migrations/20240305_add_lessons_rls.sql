-- Enable Row Level Security for lessons table
ALTER TABLE IF EXISTS public.lessons ENABLE ROW LEVEL SECURITY;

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

-- Create a policy that allows users to view only the notes they own or are shared with them
CREATE POLICY "Users can view their own notes or notes shared with them"
    ON public.lessons
    FOR SELECT
    USING (
        -- Owner can access (auth.uid() matches the note owner's uid)
        auth.uid() = uid 
        OR 
        -- User is in the shared_list array
        auth.uid()::text = ANY(shared_list)
    );

-- Create a policy that allows users to insert their own notes
CREATE POLICY "Users can insert their own notes"
    ON public.lessons
    FOR INSERT
    WITH CHECK (auth.uid() = uid);

-- Create a policy that allows users to update the notes they own
CREATE POLICY "Users can update their own notes"
    ON public.lessons
    FOR UPDATE
    USING (auth.uid() = uid);

-- Create a policy that allows users with edit permission to update notes shared with them
CREATE POLICY "Users with edit permission can update shared notes"
    ON public.lessons
    FOR UPDATE
    USING (
        auth.uid()::text = ANY(shared_list) 
        AND 
        (permissions->(auth.uid()::text))::text = '"edit"'
    );

-- Create a policy that allows users to delete only the notes they own
CREATE POLICY "Users can delete their own notes"
    ON public.lessons
    FOR DELETE
    USING (auth.uid() = uid);

-- Create a policy that allows users to update shared_list on notes they own
CREATE POLICY "Users can share their own notes"
    ON public.lessons
    FOR UPDATE
    USING (auth.uid() = uid)
    WITH CHECK (auth.uid() = uid); 