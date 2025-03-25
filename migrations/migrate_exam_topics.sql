-- Migrate data from exam_topics to topics.exam_list
WITH exam_data AS (
  SELECT 
    et.topic_id,
    jsonb_agg(
      jsonb_build_object(
        'id', e.id,
        'title', e.title,
        'description', e.description,
        'created_at', e.created_at
      )
    ) as exam_list
  FROM exam_topics et
  JOIN exams e ON et.exam_id = e.id
  GROUP BY et.topic_id
)
UPDATE topics t
SET exam_list = COALESCE(exam_data.exam_list, '[]'::jsonb)
FROM exam_data
WHERE t.id = exam_data.topic_id;

-- Drop the exam_topics table after successful migration
DROP TABLE exam_topics; 