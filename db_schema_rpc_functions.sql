-- Function to add a user to an exam's shared_list array
CREATE OR REPLACE FUNCTION add_user_to_exam_shared_list(
  p_exam_id UUID,
  p_user_id UUID
)
RETURNS BOOLEAN
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_success BOOLEAN;
  v_owner_id UUID;
BEGIN
  -- Check if the exam exists
  SELECT uid INTO v_owner_id FROM exams WHERE id = p_exam_id;
  
  IF v_owner_id IS NULL THEN
    RETURN FALSE;
  END IF;
  
  -- Update shared_list to include the user if not already there
  UPDATE exams
  SET shared_list = ARRAY(
    SELECT DISTINCT unnest(
      CASE
        WHEN shared_list IS NULL THEN ARRAY[p_user_id::text]
        ELSE array_append(shared_list, p_user_id::text)
      END
    )
  )
  WHERE id = p_exam_id
  AND (shared_list IS NULL OR NOT shared_list @> ARRAY[p_user_id::text]);
  
  -- Check if update was successful
  GET DIAGNOSTICS v_success = ROW_COUNT;
  
  RETURN v_success > 0;
END;
$$; 