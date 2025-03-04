-- Enable Row Level Security for topics table
ALTER TABLE IF EXISTS public.topics ENABLE ROW LEVEL SECURITY;


-- Create a policy that allows users to insert their own topics
CREATE POLICY "Users can insert their own topics"
    ON public.topics
    FOR INSERT
    WITH CHECK (auth.uid() = uid);

-- Create a policy that allows users to update only the topics they own
CREATE POLICY "Users can update their own topics"
    ON public.topics
    FOR UPDATE
    USING (auth.uid() = uid);

-- Create a policy that allows users to delete only the topics they own
CREATE POLICY "Users can delete their own topics"
    ON public.topics
    FOR DELETE
    USING (auth.uid() = uid);

-- Create a policy that allows users to select their own topics
CREATE POLICY "Users can select their own topics"
    ON public.topics
    FOR SELECT
    USING (auth.uid() = uid);