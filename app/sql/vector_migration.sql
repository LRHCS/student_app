-- Enable the vector extension if not already enabled
CREATE EXTENSION IF NOT EXISTS vector;

-- Modify lessons table
ALTER TABLE lessons 
DROP COLUMN IF EXISTS content_embedding,
DROP COLUMN IF EXISTS summary_embedding,
DROP COLUMN IF EXISTS prestudy_embedding;

ALTER TABLE lessons
ADD COLUMN content_embedding vector(1536),
ADD COLUMN summary_embedding vector(1536),
ADD COLUMN prestudy_embedding vector(1536);

-- Modify exams table
ALTER TABLE exams
DROP COLUMN IF EXISTS flashcards_embedding,
DROP COLUMN IF EXISTS title_embedding;

ALTER TABLE exams
ADD COLUMN flashcards_embedding vector(1536),
ADD COLUMN title_embedding vector(1536);

-- Modify courses table
ALTER TABLE courses
DROP COLUMN IF EXISTS title_embedding;

ALTER TABLE courses
ADD COLUMN title_embedding vector(1536);

-- Modify topics table
ALTER TABLE topics
DROP COLUMN IF EXISTS title_embedding;

ALTER TABLE topics
ADD COLUMN title_embedding vector(1536);

-- Create indexes for faster similarity search
CREATE INDEX IF NOT EXISTS lessons_content_embedding_idx ON lessons USING ivfflat (content_embedding vector_cosine_ops);
CREATE INDEX IF NOT EXISTS lessons_summary_embedding_idx ON lessons USING ivfflat (summary_embedding vector_cosine_ops);
CREATE INDEX IF NOT EXISTS lessons_prestudy_embedding_idx ON lessons USING ivfflat (prestudy_embedding vector_cosine_ops);
CREATE INDEX IF NOT EXISTS exams_flashcards_embedding_idx ON exams USING ivfflat (flashcards_embedding vector_cosine_ops);
CREATE INDEX IF NOT EXISTS exams_title_embedding_idx ON exams USING ivfflat (title_embedding vector_cosine_ops);
CREATE INDEX IF NOT EXISTS courses_title_embedding_idx ON courses USING ivfflat (title_embedding vector_cosine_ops);
CREATE INDEX IF NOT EXISTS topics_title_embedding_idx ON topics USING ivfflat (title_embedding vector_cosine_ops); 