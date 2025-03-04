-- Create a table to store cursor positions
CREATE TABLE IF NOT EXISTS public.cursor_positions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID REFERENCES auth.users(id) ON DELETE CASCADE,
  page_path TEXT NOT NULL,
  position_x FLOAT NOT NULL,
  position_y FLOAT NOT NULL,
  block_id TEXT,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT now()
);

-- Add RLS policies for the cursor_positions table
ALTER TABLE public.cursor_positions ENABLE ROW LEVEL SECURITY;

-- Create a policy to allow users to insert their own cursor position
CREATE POLICY "Users can insert their own cursor position"
  ON public.cursor_positions
  FOR INSERT
  WITH CHECK (auth.uid() = user_id);

-- Create a policy to allow users to update their own cursor position
CREATE POLICY "Users can update their own cursor position"
  ON public.cursor_positions
  FOR UPDATE
  USING (auth.uid() = user_id);

-- Create a policy to allow users to delete their own cursor position
CREATE POLICY "Users can delete their own cursor position"
  ON public.cursor_positions
  FOR DELETE
  USING (auth.uid() = user_id);

-- Create a policy to allow all authenticated users to view cursor positions
CREATE POLICY "All users can view cursor positions"
  ON public.cursor_positions
  FOR SELECT
  USING (auth.role() = 'authenticated');

-- Enable real-time subscriptions for the cursor_positions table
ALTER PUBLICATION supabase_realtime ADD TABLE public.cursor_positions;

-- Create a function to update the updated_at field
CREATE OR REPLACE FUNCTION update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
   NEW.updated_at = now();
   RETURN NEW;
END;
$$ language 'plpgsql';

-- Create a trigger to automatically update the updated_at column
CREATE TRIGGER update_cursor_positions_updated_at
BEFORE UPDATE ON public.cursor_positions
FOR EACH ROW
EXECUTE FUNCTION update_updated_at_column(); 