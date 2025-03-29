import { createClientComponentClient } from "@supabase/auth-helpers-nextjs";

/**
 * Ensures a question has a valid UUID and learning progress fields
 * @param {Object} question - The question object to validate
 * @returns {Object} - The validated and potentially migrated question
 */
export const validateQuestionFormat = (question) => {
  // If the question already has a UUID format, return as is
  if (isValidUUID(question.id)) {
    return ensureLearningFields(question);
  }

  // Generate a new UUID while preserving the old ID in metadata
  return {
    ...ensureLearningFields(question),
    id: crypto.randomUUID(),
    metadata: {
      ...question.metadata,
      originalId: question.id
    }
  };
};

/**
 * Ensures a question has all required learning progress fields
 * @param {Object} question - The question object to validate
 * @returns {Object} - The question with all required fields
 */
export const ensureLearningFields = (question) => {
  return {
    ...question,
    state: question.state || "new",
    easeFactor: question.easeFactor || 2.5,
    interval: question.interval || 0,
    repetitions: question.repetitions || 0,
    lapses: question.lapses || 0,
    nextReview: question.nextReview || null,
    lastReviewed: question.lastReviewed || null,
    history: question.history || []
  };
};

/**
 * Checks if a string is a valid UUID
 * @param {string} str - The string to check
 * @returns {boolean} - Whether the string is a valid UUID
 */
export const isValidUUID = (str) => {
  const uuidRegex = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
  return uuidRegex.test(str);
};

/**
 * Migrates all questions in a lesson to use UUIDs and include learning progress fields
 * @param {string} lessonId - The ID of the lesson to migrate
 * @returns {Promise<void>}
 */
export const migrateLessonQuestions = async (lessonId) => {
  const supabase = createClientComponentClient();
  
  try {
    // Fetch the lesson's questions
    const { data: lesson, error: fetchError } = await supabase
      .from("lessons")
      .select("practice_question")
      .eq("id", lessonId)
      .single();
      
    if (fetchError) throw fetchError;
    
    if (!lesson?.practice_question?.questions) return;
    
    // Migrate each question
    const migratedQuestions = lesson.practice_question.questions.map(validateQuestionFormat);
    
    // Update the lesson with migrated questions
    const { error: updateError } = await supabase
      .from("lessons")
      .update({
        practice_question: { 
          ...lesson.practice_question,
          questions: migratedQuestions,
          version: 2 // Add version tracking
        }
      })
      .eq("id", lessonId);
      
    if (updateError) throw updateError;
    
  } catch (error) {
    console.error("Error migrating lesson questions:", error);
    throw error;
  }
};