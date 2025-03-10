import { supabase } from './supabase/client';

/**
 * Update the flashcard usage count for a user
 * @param {string} userId - The user's ID
 * @param {string} lessonId - Optional lesson ID to update updated_at timestamp
 * @returns {Promise<void>}
 */
export async function updateFlashcardUsage(userId, lessonId = null) {
  try {
    if (!userId) {
      console.error('No user ID provided to updateFlashcardUsage');
      return;
    }

    // Get today's date in ISO format (YYYY-MM-DD)
    const today = new Date().toISOString().split('T')[0];
    const timestamp = new Date().toISOString();

    // Get current flashcard usage count and daily activity
    const { data, error } = await supabase
      .from('profiles')
      .select('flashcard_usage, daily_activity')
      .eq('id', userId)
      .single();
      
    if (error) {
      console.error('Error fetching flashcard usage:', error);
      return;
    }
    
    // Initialize or update values
    const currentCount = data?.flashcard_usage || 0;
    const newCount = currentCount + 1;
    
    // Initialize or update daily activity
    const dailyActivity = data?.daily_activity || {};
    if (!dailyActivity[today]) {
      dailyActivity[today] = { flashcard_usage: 0 };
    }
    dailyActivity[today].flashcard_usage = (dailyActivity[today].flashcard_usage || 0) + 1;
    
    // Update in profiles database
    const { error: updateError } = await supabase
      .from('profiles')
      .update({ 
        flashcard_usage: newCount,
        daily_activity: dailyActivity
      })
      .eq('id', userId);
      
    if (updateError) {
      console.error('Error updating flashcard usage:', updateError);
    } else {
      console.log(`Updated flashcard usage for user ${userId} to ${newCount} for today (${today})`);
    }

    // If lessonId is provided, update the lesson's updated_at timestamp
    if (lessonId) {
      const { error: lessonError } = await supabase
        .from('lessons')
        .update({ updated_at: timestamp })
        .eq('id', lessonId);

      if (lessonError) {
        console.error('Error updating lesson timestamp:', lessonError);
      } else {
        console.log(`Updated lesson ${lessonId} timestamp to record flashcard usage`);
      }
    }
  } catch (error) {
    console.error('Error in updateFlashcardUsage:', error);
  }
} 