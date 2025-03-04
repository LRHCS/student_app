-- Enable Row Level Security for courses table
ALTER TABLE IF EXISTS public.courses ENABLE ROW LEVEL SECURITY;


-- Create a policy that allows users to insert their own courses
CREATE POLICY "Users can insert their own courses"
    ON public.courses
    FOR INSERT
    WITH CHECK (auth.uid() = uid);

-- Create a policy that allows users to update only the courses they own
CREATE POLICY "Users can update their own courses"
    ON public.courses
    FOR UPDATE
    USING (auth.uid() = uid);

-- Create a policy that allows users to delete only the courses they own
CREATE POLICY "Users can delete their own courses"
    ON public.courses
    FOR DELETE
    USING (auth.uid() = uid);

-- Create a policy that allows users to select their own courses
CREATE POLICY "Users can select their own courses"
    ON public.courses
    FOR SELECT
    USING (auth.uid() = uid);