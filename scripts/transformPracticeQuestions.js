import { createClient } from '@supabase/supabase-js';

// Supabase credentials
const SUPABASE_URL = 'https://siglbwbluylsmskszxza.supabase.co';
const SUPABASE_KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InNpZ2xid2JsdXlsc21za3N6eHphIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NDI0NjUxOTgsImV4cCI6MjA1ODA0MTE5OH0.9Sbgryk9MK5MosBXLWFCBoytGBD8eZcr1zO_y6z1JvE'; // Ensure this key has write access

const supabase = createClient(SUPABASE_URL, SUPABASE_KEY);

async function transformPracticeQuestions() {
  // Fetch all lessons
  const { data: lessons, error } = await supabase.from('lessons').select('*');

  if (error) {
    console.error('Error fetching lessons:', error);
    return;
  }

  for (const lesson of lessons) {
    if (!lesson.practice_questions) continue; // Skip if no practice questions

    // Convert practice_questions to match flashcards structure
    const transformedFlashcards = {
      questions: lesson.practice_questions.questions.map((q) => ({
        id: q.id,
        state: q.state === 'new' ? 'Learning' : q.state, // Convert state names if needed
        answer: q.answer,
        lapses: q.lapses,
        rating: 'Learning', // Set default rating
        interval: q.interval || 0,
        question: q.question,
        lastRated: new Date().toISOString(), // Add timestamp for tracking
        easeFactor: q.easeFactor || 2.5,
        nextReview: q.nextReview || new Date().toISOString(), // Set default next review
        repetitions: q.repetitions || 0,
        lastReviewed: q.lastReviewed || new Date().toISOString()
      }))
    };

    // Update lesson with the new structure
    const { error: updateError } = await supabase
      .from('lessons')
      .update({ practice_questions: transformedFlashcards })
      .eq('id', lesson.id);

    if (updateError) {
      console.error(`Error updating lesson ${lesson.id}:`, updateError);
    } else {
      console.log(`Successfully updated lesson ${lesson.id}`);
    }
  }
}

// Run the transformation
transformPracticeQuestions();
