import { supabase } from './supabase/client';

/**
 * Updates the pomodoro_sessions field in user's profile when a session is completed
 * 
 * @param {string} userId - The user's ID
 * @param {number} minutes - Duration of the session in minutes
 * @param {boolean} completed - Whether the session was completed
 * @param {boolean} completedWithoutPause - Whether the session was completed without pauses
 * @returns {Promise<Object>} Result of the operation
 */
export async function recordPomodoroSession(userId, minutes, completed = true, completedWithoutPause = true) {
  if (!userId) return { success: false, error: 'No user ID provided' };
  
  try {
    // Get current timestamp
    const now = new Date();
    const dateStr = now.toISOString().split('T')[0]; // YYYY-MM-DD
    const timeStr = now.toISOString(); // Full ISO timestamp
    
    // Get current pomodoro sessions data
    const { data, error } = await supabase
      .from('profiles')
      .select('pomodoro_sessions')
      .eq('id', userId)
      .single();
    
    if (error) throw error;
    
    // Initialize or get existing pomodoro sessions
    const pomodoroSessions = data?.pomodoro_sessions || {};
    
    // Initialize or update the entry for today
    if (!pomodoroSessions[dateStr]) {
      pomodoroSessions[dateStr] = {
        count: 0,
        minutes: 0,
        periods: []
      };
    }
    
    // Update counts and add new period
    pomodoroSessions[dateStr].count += 1;
    pomodoroSessions[dateStr].minutes += minutes;
    pomodoroSessions[dateStr].periods.push({
      time: timeStr,
      minutes,
      completed,
      completedWithoutPause
    });
    
    // Update the database
    const { error: updateError } = await supabase
      .from('profiles')
      .update({ 
        pomodoro_sessions: pomodoroSessions,
        // Also update last_study_date for streak tracking
        last_study_date: timeStr
      })
      .eq('id', userId);
    
    if (updateError) throw updateError;
    
    // Trigger achievement tracking
    await trackAchievementsAfterPomodoro(userId);
    
    return { success: true, data: pomodoroSessions[dateStr] };
  } catch (error) {
    console.error('Error recording pomodoro session:', error);
    return { success: false, error };
  }
}

/**
 * Triggers relevant achievement tracking after a pomodoro session
 * 
 * @param {string} userId - The user's ID
 * @returns {Promise<void>}
 */
async function trackAchievementsAfterPomodoro(userId) {
  try {
    // Load the AchievementService functions dynamically to avoid circular dependencies
    const { useAchievement } = await import('../components/AchievementService');
    const achievementContext = useAchievement();
    
    if (!achievementContext) {
      console.warn('Achievement context not available, skipping achievement tracking');
      return;
    }
    
    // Track relevant achievements
    await achievementContext.trackDailyStudyStreak(userId);
    await achievementContext.trackPomodoroSessions(userId);
    await achievementContext.trackPomodoroMinutes(userId);
    await achievementContext.trackDailyFocus(userId);
    
  } catch (error) {
    console.error('Error tracking achievements after pomodoro:', error);
  }
}

/**
 * Updates flashcard usage count when a flashcard is reviewed
 * 
 * @param {string} userId - The user's ID
 * @param {number} count - Number of flashcards reviewed (default: 1)
 * @returns {Promise<Object>} Result of the operation
 */
export async function incrementFlashcardUsage(userId, count = 1) {
  if (!userId) return { success: false, error: 'No user ID provided' };
  
  try {
    // Get current flashcard usage
    const { data, error } = await supabase
      .from('profiles')
      .select('flashcard_usage')
      .eq('id', userId)
      .single();
    
    if (error) throw error;
    
    // Calculate new usage count
    const currentUsage = data?.flashcard_usage || 0;
    const newUsage = currentUsage + count;
    
    // Update the database
    const { error: updateError } = await supabase
      .from('profiles')
      .update({ flashcard_usage: newUsage })
      .eq('id', userId);
    
    if (updateError) throw updateError;
    
    // Trigger achievement tracking
    await trackAchievementsAfterFlashcards(userId);
    
    return { success: true, newCount: newUsage };
  } catch (error) {
    console.error('Error incrementing flashcard usage:', error);
    return { success: false, error };
  }
}

/**
 * Triggers relevant achievement tracking after flashcard usage
 * 
 * @param {string} userId - The user's ID
 * @returns {Promise<void>}
 */
async function trackAchievementsAfterFlashcards(userId) {
  try {
    // Load the AchievementService functions dynamically
    const { useAchievement } = await import('../components/AchievementService');
    const achievementContext = useAchievement();
    
    if (!achievementContext) {
      console.warn('Achievement context not available, skipping achievement tracking');
      return;
    }
    
    // Track relevant achievements
    await achievementContext.trackFlashcardUsage(userId);
    
  } catch (error) {
    console.error('Error tracking achievements after flashcard use:', error);
  }
}

/**
 * Adds XP to a user and updates XP history
 * 
 * @param {string} userId - The user's ID
 * @param {number} amount - Amount of XP to add
 * @param {string} description - Description of what the XP was awarded for
 * @returns {Promise<Object>} Result of the operation
 */
export async function addXP(userId, amount, description = 'Activity completed') {
  if (!userId) return { success: false, error: 'No user ID provided' };
  if (amount <= 0) return { success: false, error: 'XP amount must be positive' };
  
  try {
    // Get current XP and history
    const { data, error } = await supabase
      .from('profiles')
      .select('xp, xp_history')
      .eq('id', userId)
      .single();
    
    if (error) throw error;
    
    // Calculate new XP total
    const currentXP = data?.xp || 0;
    const newXP = currentXP + amount;
    
    // Update XP history
    const xpHistory = data?.xp_history || [];
    xpHistory.push({
      timestamp: new Date().toISOString(),
      amount,
      description,
      total: newXP
    });
    
    // Update the database
    const { error: updateError } = await supabase
      .from('profiles')
      .update({ 
        xp: newXP,
        xp_history: xpHistory
      })
      .eq('id', userId);
    
    if (updateError) throw updateError;
    
    // Trigger achievement tracking
    await trackAchievementsAfterXP(userId);
    
    return { success: true, newXP, xpHistory };
  } catch (error) {
    console.error('Error adding XP:', error);
    return { success: false, error };
  }
}

/**
 * Triggers relevant achievement tracking after XP change
 * 
 * @param {string} userId - The user's ID
 * @returns {Promise<void>}
 */
async function trackAchievementsAfterXP(userId) {
  try {
    // Load the AchievementService functions dynamically
    const { useAchievement } = await import('../components/AchievementService');
    const achievementContext = useAchievement();
    
    if (!achievementContext) {
      console.warn('Achievement context not available, skipping achievement tracking');
      return;
    }
    
    // Track relevant achievements
    await achievementContext.trackXP(userId);
    
  } catch (error) {
    console.error('Error tracking achievements after XP change:', error);
  }
}

/**
 * Checks if the user has completed a specific achievement
 * 
 * @param {string} userId - The user's ID
 * @param {string|number} achievementId - ID of the achievement to check
 * @returns {Promise<boolean>} Whether the achievement is completed
 */
export async function hasCompletedAchievement(userId, achievementId) {
  if (!userId || !achievementId) return false;
  
  try {
    // Get user's achievements
    const { data, error } = await supabase
      .from('profiles')
      .select('achievement')
      .eq('id', userId)
      .single();
    
    if (error) throw error;
    
    const achievements = data?.achievement || [];
    const achievement = achievements.find(a => a.id === achievementId);
    
    return achievement?.completed || false;
  } catch (error) {
    console.error('Error checking achievement completion:', error);
    return false;
  }
}

/**
 * Gets the user's progress for a specific achievement
 * 
 * @param {string} userId - The user's ID
 * @param {string|number} achievementId - ID of the achievement to check
 * @returns {Promise<Object|null>} Achievement progress data or null if not found
 */
export async function getAchievementProgress(userId, achievementId) {
  if (!userId || !achievementId) return null;
  
  try {
    // Get user's achievements
    const { data, error } = await supabase
      .from('profiles')
      .select('achievement')
      .eq('id', userId)
      .single();
    
    if (error) throw error;
    
    const achievements = data?.achievement || [];
    return achievements.find(a => a.id === achievementId) || null;
  } catch (error) {
    console.error('Error getting achievement progress:', error);
    return null;
  }
} 