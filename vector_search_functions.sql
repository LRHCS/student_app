-- Create extension if not already created
CREATE EXTENSION IF NOT EXISTS vector;

-- Function to search lessons using vector similarity
CREATE OR REPLACE FUNCTION search_lessons(
  query_embedding vector,
  similarity_threshold float DEFAULT 0.5,
  match_count int DEFAULT 5
) 
RETURNS TABLE (
  id uuid,
  title text,
  content text,
  summary text,
  prestudy text,
  type text,
  content_similarity float,
  summary_similarity float,
  prestudy_similarity float
)
LANGUAGE plpgsql
AS $$
BEGIN
  RETURN QUERY
  SELECT 
    l.id,
    l.title,
    l.content,
    l.summary,
    l.prestudy,
    'lesson' as type,
    CASE WHEN l.content_embedding IS NOT NULL 
      THEN 1 - (l.content_embedding <=> query_embedding) 
      ELSE 0 
    END AS content_similarity,
    CASE WHEN l.summary_embedding IS NOT NULL 
      THEN 1 - (l.summary_embedding <=> query_embedding) 
      ELSE 0 
    END AS summary_similarity,
    CASE WHEN l.prestudy_embedding IS NOT NULL 
      THEN 1 - (l.prestudy_embedding <=> query_embedding) 
      ELSE 0 
    END AS prestudy_similarity
  FROM 
    lessons l
  WHERE 
    -- At least one embedding exists and exceeds threshold
    (
      (l.content_embedding IS NOT NULL AND (1 - (l.content_embedding <=> query_embedding)) > similarity_threshold) OR
      (l.summary_embedding IS NOT NULL AND (1 - (l.summary_embedding <=> query_embedding)) > similarity_threshold) OR
      (l.prestudy_embedding IS NOT NULL AND (1 - (l.prestudy_embedding <=> query_embedding)) > similarity_threshold)
    )
  ORDER BY 
    GREATEST(
      COALESCE(1 - (l.content_embedding <=> query_embedding), 0),
      COALESCE(1 - (l.summary_embedding <=> query_embedding), 0),
      COALESCE(1 - (l.prestudy_embedding <=> query_embedding), 0)
    ) DESC
  LIMIT match_count;
END;
$$;

-- Function to search exams using vector similarity
CREATE OR REPLACE FUNCTION search_exams(
  query_embedding vector,
  similarity_threshold float DEFAULT 0.5,
  match_count int DEFAULT 3
) 
RETURNS TABLE (
  id uuid,
  title text,
  flashcards jsonb,
  type text,
  similarity float
)
LANGUAGE plpgsql
AS $$
BEGIN
  RETURN QUERY
  SELECT 
    e.id,
    e.title,
    e.flashcards,
    'exam' as type,
    CASE WHEN e.flashcards_embedding IS NOT NULL 
      THEN 1 - (e.flashcards_embedding <=> query_embedding) 
      ELSE 0 
    END AS similarity
  FROM 
    exams e
  WHERE 
    e.flashcards_embedding IS NOT NULL AND
    (1 - (e.flashcards_embedding <=> query_embedding)) > similarity_threshold
  ORDER BY 
    similarity DESC
  LIMIT match_count;
END;
$$; 