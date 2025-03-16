import { supabase } from './supabase/client';

/**
 * Update the flashcard usage count for a user
 * @param {string} userId - The user's ID
 * @param {string} resourceId - Optional lesson or exam ID to update updated_at timestamp
 * @param {string} resourceType - Optional type of resource ('lesson' or 'exam')
 * @returns {Promise<void>}
 */
export async function updateFlashcardUsage(userId, resourceId = null, resourceType = null) {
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

    // If resourceId is provided, update the resource's updated_at timestamp
    if (resourceId) {
      // Determine the table to update based on resourceType
      const table = resourceType === 'exam' ? 'exams' : 'lessons';
      
      const { error: resourceError } = await supabase
        .from(table)
        .update({ updated_at: timestamp })
        .eq('id', resourceId);

      if (resourceError) {
        console.error(`Error updating ${table} timestamp:`, resourceError);
      } else {
        console.log(`Updated ${table} ${resourceId} timestamp to record flashcard usage`);
      }
    }
  } catch (error) {
    console.error('Error in updateFlashcardUsage:', error);
  }
}

/**
 * Update the practice question usage count for a user
 * @param {string} userId - The user's ID
 * @param {string} resourceId - Optional lesson or exam ID to update updated_at timestamp
 * @param {string} resourceType - Optional type of resource ('lesson' or 'exam')
 * @returns {Promise<void>}
 */
export async function updatePracticeQuestionUsage(userId, resourceId = null, resourceType = null) {
  try {
    if (!userId) {
      console.error('No user ID provided to updatePracticeQuestionUsage');
      return;
    }

    // Get today's date in ISO format (YYYY-MM-DD)
    const today = new Date().toISOString().split('T')[0];
    const timestamp = new Date().toISOString();

    // Get current practice question usage count and daily activity
    const { data, error } = await supabase
      .from('profiles')
      .select('practice_question_usage, daily_activity')
      .eq('id', userId)
      .single();
      
    if (error) {
      console.error('Error fetching practice question usage:', error);
      return;
    }
    
    // Initialize or update values
    const currentCount = data?.practice_question_usage || 0;
    const newCount = currentCount + 1;
    
    // Initialize or update daily activity
    const dailyActivity = data?.daily_activity || {};
    if (!dailyActivity[today]) {
      dailyActivity[today] = { practice_question_usage: 0 };
    } else if (!dailyActivity[today].practice_question_usage) {
      dailyActivity[today].practice_question_usage = 0;
    }
    
    dailyActivity[today].practice_question_usage = (dailyActivity[today].practice_question_usage || 0) + 1;
    
    // Update in profiles database
    const { error: updateError } = await supabase
      .from('profiles')
      .update({ 
        practice_question_usage: newCount,
        daily_activity: dailyActivity
      })
      .eq('id', userId);
      
    if (updateError) {
      console.error('Error updating practice question usage:', updateError);
    } else {
      console.log(`Updated practice question usage for user ${userId} to ${newCount} for today (${today})`);
    }

    // If resourceId is provided, update the resource's updated_at timestamp
    if (resourceId) {
      // Determine the table to update based on resourceType
      const table = resourceType === 'exam' ? 'exams' : 'lessons';
      
      const updateData = { updated_at: timestamp };
      
      // Only add last_practice_questions_update for lessons
      if (table === 'lessons') {
        updateData.last_practice_questions_update = timestamp;
      }
      
      const { error: resourceError } = await supabase
        .from(table)
        .update(updateData)
        .eq('id', resourceId);

      if (resourceError) {
        console.error(`Error updating ${table} timestamp:`, resourceError);
      } else {
        console.log(`Updated ${table} ${resourceId} timestamp to record practice question usage`);
      }
    }
  } catch (error) {
    console.error('Error in updatePracticeQuestionUsage:', error);
  }
} 