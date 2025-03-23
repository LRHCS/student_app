-- Function to search lessons using embeddings
CREATE OR REPLACE FUNCTION search_lessons(
  query_embedding vector,
  similarity_threshold float,
  match_count int,
  search_content boolean DEFAULT true,
  search_summary boolean DEFAULT true,
  search_prestudy boolean DEFAULT false
) 
RETURNS TABLE (
  id uuid,
  topic_id uuid,
  title text,
  content text,
  summary text,
  prestudy text,
  similarity float
)
LANGUAGE plpgsql
AS $$
BEGIN
  IF search_content AND search_summary AND search_prestudy THEN
    -- Search all three embedding types
    RETURN QUERY
    SELECT 
      l.id,
      l.topic_id,
      l.title,
      l.content,
      l.summary,
      l.prestudy,
      (l.content_embedding <=> query_embedding + l.summary_embedding <=> query_embedding + l.prestudy_embedding <=> query_embedding) / 3 AS similarity
    FROM 
      public.lessons l
    WHERE
      l.content_embedding IS NOT NULL OR
      l.summary_embedding IS NOT NULL OR
      l.prestudy_embedding IS NOT NULL
    ORDER BY 
      similarity ASC
    LIMIT match_count;
  ELSIF search_content AND search_summary THEN
    -- Search content and summary embeddings
    RETURN QUERY
    SELECT 
      l.id,
      l.topic_id,
      l.title,
      l.content,
      l.summary,
      l.prestudy,
      (l.content_embedding <=> query_embedding + l.summary_embedding <=> query_embedding) / 2 AS similarity
    FROM 
      public.lessons l
    WHERE
      l.content_embedding IS NOT NULL OR
      l.summary_embedding IS NOT NULL
    ORDER BY 
      similarity ASC
    LIMIT match_count;
  ELSIF search_content AND search_prestudy THEN
    -- Search content and prestudy embeddings
    RETURN QUERY
    SELECT 
      l.id,
      l.topic_id,
      l.title,
      l.content,
      l.summary,
      l.prestudy,
      (l.content_embedding <=> query_embedding + l.prestudy_embedding <=> query_embedding) / 2 AS similarity
    FROM 
      public.lessons l
    WHERE
      l.content_embedding IS NOT NULL OR
      l.prestudy_embedding IS NOT NULL
    ORDER BY 
      similarity ASC
    LIMIT match_count;
  ELSIF search_summary AND search_prestudy THEN
    -- Search summary and prestudy embeddings
    RETURN QUERY
    SELECT 
      l.id,
      l.topic_id,
      l.title,
      l.content,
      l.summary,
      l.prestudy,
      (l.summary_embedding <=> query_embedding + l.prestudy_embedding <=> query_embedding) / 2 AS similarity
    FROM 
      public.lessons l
    WHERE
      l.summary_embedding IS NOT NULL OR
      l.prestudy_embedding IS NOT NULL
    ORDER BY 
      similarity ASC
    LIMIT match_count;
  ELSIF search_content THEN
    -- Search only content embeddings
    RETURN QUERY
    SELECT 
      l.id,
      l.topic_id,
      l.title,
      l.content,
      l.summary,
      l.prestudy,
      l.content_embedding <=> query_embedding AS similarity
    FROM 
      public.lessons l
    WHERE
      l.content_embedding IS NOT NULL
    ORDER BY 
      similarity ASC
    LIMIT match_count;
  ELSIF search_summary THEN
    -- Search only summary embeddings
    RETURN QUERY
    SELECT 
      l.id,
      l.topic_id,
      l.title,
      l.content,
      l.summary,
      l.prestudy,
      l.summary_embedding <=> query_embedding AS similarity
    FROM 
      public.lessons l
    WHERE
      l.summary_embedding IS NOT NULL
    ORDER BY 
      similarity ASC
    LIMIT match_count;
  ELSE
    -- Default to prestudy embeddings
    RETURN QUERY
    SELECT 
      l.id,
      l.topic_id,
      l.title,
      l.content,
      l.summary,
      l.prestudy,
      l.prestudy_embedding <=> query_embedding AS similarity
    FROM 
      public.lessons l
    WHERE
      l.prestudy_embedding IS NOT NULL
    ORDER BY 
      similarity ASC
    LIMIT match_count;
  END IF;
END;
$$;

-- Function to search exams using embeddings
CREATE OR REPLACE FUNCTION search_exams(
  query_embedding vector,
  similarity_threshold float,
  match_count int
) 
RETURNS TABLE (
  id uuid,
  title text,
  flashcards jsonb,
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
    e.flashcards_embedding <=> query_embedding AS similarity
  FROM 
    public.exams e
  WHERE
    e.flashcards_embedding IS NOT NULL
  ORDER BY 
    similarity ASC
  LIMIT match_count;
END;
$$; 