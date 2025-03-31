-- Step 1: Create the junction table
CREATE TABLE IF NOT EXISTS public.topic_exams (
    topic_id uuid NOT NULL,
    exam_id uuid NOT NULL,
    created_at timestamp with time zone DEFAULT now(),
    CONSTRAINT topic_exams_pkey PRIMARY KEY (topic_id, exam_id),
    CONSTRAINT topic_exams_topic_id_fkey FOREIGN KEY (topic_id) REFERENCES topics(id) ON DELETE CASCADE,
    CONSTRAINT topic_exams_exam_id_fkey FOREIGN KEY (exam_id) REFERENCES exams(id) ON DELETE CASCADE
);

-- Step 2: Migrate existing data from topics.exam_list to the junction table
INSERT INTO topic_exams (topic_id, exam_id)
SELECT 
    t.id as topic_id,
    unnest(t.exam_list) as exam_id
FROM topics t
WHERE t.exam_list IS NOT NULL
ON CONFLICT DO NOTHING;

-- Step 3: Drop the exam_list column from topics table
ALTER TABLE public.topics 
DROP COLUMN IF EXISTS exam_list;

-- Create the tables with updated structure
CREATE TABLE IF NOT EXISTS public.topics (
    id uuid NOT NULL DEFAULT gen_random_uuid(),
    uid uuid NULL DEFAULT gen_random_uuid(),
    course_id uuid NULL DEFAULT gen_random_uuid(),
    title text NULL,
    updated_at timestamp with time zone NULL DEFAULT now(),
    title_embedding public.vector NULL,
    CONSTRAINT topics_pkey PRIMARY KEY (id),
    CONSTRAINT topics_course_id_fkey FOREIGN KEY (course_id) REFERENCES courses(id) ON UPDATE CASCADE ON DELETE CASCADE,
    CONSTRAINT topics_uid_fkey FOREIGN KEY (uid) REFERENCES profiles(id) ON UPDATE CASCADE ON DELETE CASCADE
);

CREATE INDEX IF NOT EXISTS topics_title_embedding_idx 
ON public.topics 
USING ivfflat (title_embedding vector_cosine_ops) 
TABLESPACE pg_default;

CREATE TRIGGER topics_embedding_trigger 
BEFORE INSERT OR UPDATE OF title ON topics 
FOR EACH ROW 
EXECUTE FUNCTION update_topic_embeddings();

CREATE TABLE IF NOT EXISTS public.exams (
    id uuid NOT NULL DEFAULT gen_random_uuid(),
    uid uuid NULL DEFAULT gen_random_uuid(),
    date date NULL,
    title text NULL,
    status smallint NULL DEFAULT '0'::smallint,
    shared_list text[] NULL,
    flashcards jsonb NULL,
    updated_at timestamp with time zone NULL DEFAULT now(),
    practice_exam_count integer NULL DEFAULT 0,
    matching_rank jsonb NULL,
    timed_challenge_rank jsonb NULL,
    flashcards_embedding public.vector NULL,
    title_embedding public.vector NULL,
    CONSTRAINT exams_pkey PRIMARY KEY (id),
    CONSTRAINT exams_uid_fkey FOREIGN KEY (uid) REFERENCES profiles(id) ON UPDATE CASCADE ON DELETE CASCADE
);

CREATE INDEX IF NOT EXISTS exams_flashcards_embedding_idx 
ON public.exams 
USING ivfflat (flashcards_embedding vector_cosine_ops) 
TABLESPACE pg_default;

CREATE INDEX IF NOT EXISTS exams_title_embedding_idx 
ON public.exams 
USING ivfflat (title_embedding vector_cosine_ops) 
TABLESPACE pg_default;

CREATE TRIGGER exams_embedding_trigger 
BEFORE INSERT OR UPDATE OF title, flashcards ON exams 
FOR EACH ROW 
EXECUTE FUNCTION update_exam_embeddings(); 