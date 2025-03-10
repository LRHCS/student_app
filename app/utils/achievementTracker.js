import { supabase } from './supabase/client';

/**
 * Updates achievement progress for a user
 * @param {string} userId - The user's ID
 * @param {Object} progressUpdate - The achievement progress update data
 * @returns {Promise<Object>} - The result of the update operation
 */
export async function updateAchievementProgress(userId, progressUpdate) {
  try {
    // Fetch current user achievements
    const { data, error } = await supabase
      .from('profiles')
      .select('achievement')
      .eq('id', userId)
      .single();
    
    if (error) throw error;
    
    // Current achievements or empty array if none exist
    const currentAchievements = data?.achievement || [];
    
    // Find if achievement already exists in user's data
    const achievementIndex = currentAchievements.findIndex(a => a.id === progressUpdate.id);
    
    let updatedAchievements;
    
    if (achievementIndex >= 0) {
      // Update existing achievement
      updatedAchievements = [...currentAchievements];
      
      // For streak achievements, always update based on current streak
      if (progressUpdate.currentStreak !== undefined && progressUpdate.requiredStreak !== undefined) {
        // Only mark as completed if current streak meets or exceeds required streak
        const isCompleted = progressUpdate.currentStreak >= progressUpdate.requiredStreak;
        
        // Calculate progress with precise decimal calculation, then round to 2 decimal places for storage
        // This ensures we get exact percentages like 28.57% for 2/7
        const rawProgress = (progressUpdate.currentStreak / progressUpdate.requiredStreak) * 100;
        const progress = isCompleted ? 100 : Math.min(rawProgress, 99.99);
        
        // Force update streak achievements based on current streak
        updatedAchievements[achievementIndex] = {
          ...updatedAchievements[achievementIndex],
          ...progressUpdate,
          progress: Math.round(progress * 100) / 100, // Round to 2 decimal places
          completed: isCompleted,
          lastUpdated: new Date().toISOString()
        };
      } else {
        // For non-streak achievements, use standard logic
        // If the achievement is already completed, don't update unless force is true
        if (updatedAchievements[achievementIndex].completed && !progressUpdate.force) {
          return { data: updatedAchievements, updated: false };
        }
        
        // Update the achievement with new progress
        updatedAchievements[achievementIndex] = {
          ...updatedAchievements[achievementIndex],
          ...progressUpdate,
          lastUpdated: new Date().toISOString()
        };
      }
    } else {
      // Add new achievement to track
      updatedAchievements = [
        ...currentAchievements,
        {
          id: progressUpdate.id,
          progress: progressUpdate.progress || 0,
          completed: progressUpdate.completed || false,
          startedAt: new Date().toISOString(),
          lastUpdated: new Date().toISOString()
        }
      ];
    }
    
    // Update the profile with new achievements data
    const { data: updateData, error: updateError } = await supabase
      .from('profiles')
      .update({ achievement: updatedAchievements })
      .eq('id', userId);
    
    if (updateError) throw updateError;
    
    return { data: updatedAchievements, updated: true };
  } catch (error) {
    console.error('Error updating achievement progress:', error);
    return { error };
  }
}

/**
 * Checks if a user has completed a streak achievement
 * @param {string} userId - The user's ID
 * @param {number} streakDays - Current streak days
 */
export async function checkStreakAchievements(userId, streakDays) {
  try {
    // Fetch streak achievements
    const { data: achievements, error } = await supabase
      .from('achievements')
      .select('*')
      .eq('category', 'study_consistency')
      .like('name', '%Streak Master%');
    
    if (error) throw error;
    
    console.log(`Checking streak achievements for ${streakDays} days streak`);
    
    // Check each achievement
    for (const achievement of achievements) {
      const requiredStreak = achievement.criteria?.streak_days || 0;
      
      // Update the achievement with current streak data
      // Our enhanced updateAchievementProgress will handle setting progress and completed status
      await updateAchievementProgress(userId, {
        id: achievement.id,
        currentStreak: streakDays,
        requiredStreak: requiredStreak,
        lastChecked: new Date().toISOString()
      });
      
      console.log(`Updated streak progress: ${achievement.name} (${streakDays}/${requiredStreak} days)`);
    }
  } catch (error) {
    console.error('Error checking streak achievements:', error);
  }
}

/**
 * Track Pomodoro session completion and update relevant achievements
 * @param {string} userId - The user's ID
 * @param {number} sessionCount - Number of sessions completed today
 * @param {number} totalMinutes - Total minutes in focus mode
 * @param {boolean} isPerfect - Whether the session was completed without pauses
 * @param {string} timeOfDay - 'morning', 'afternoon', or 'evening'
 */
export async function trackPomodoroAchievements(userId, sessionCount, totalMinutes, isPerfect, timeOfDay) {
  try {
    // Fetch the user's profile to get current achievement data
    const { data: profileData, error: profileError } = await supabase
      .from('profiles')
      .select('achievement')
      .eq('id', userId)
      .single();
    
    if (profileError) throw profileError;
    
    const currentAchievements = profileData?.achievement || [];
    
    // Fetch all Pomodoro timer achievements
    const { data: achievements, error } = await supabase
      .from('achievements')
      .select('*')
      .eq('category', 'pomodoro_timer');
    
    if (error) throw error;
    
    // Process each achievement
    for (const achievement of achievements) {
      // Focus Champion (Complete 10 full Pomodoro sessions)
      if (achievement.name === "Focus Champion") {
        const currentProgress = currentAchievements.find(a => a.id === achievement.id)?.progress || 0;
        const sessionsCompleted = currentProgress / 10; // Convert percentage to sessions
        const newSessionsCompleted = Math.min(sessionsCompleted + 1, 10);
        const newProgress = Math.min(newSessionsCompleted * 10, 100);
        
        await updateAchievementProgress(userId, {
          id: achievement.id,
          progress: newProgress,
          completed: newProgress >= 100
        });
      }
      
      // Perfect Timer (Complete a Pomodoro session without pausing)
      if (achievement.name === "Perfect Timer" && isPerfect) {
        await updateAchievementProgress(userId, {
          id: achievement.id,
          progress: 100,
          completed: true
        });
      }
      
      // Marathon Student (Complete 4 Pomodoro sessions in one day)
      if (achievement.name === "Marathon Student" && sessionCount >= 4) {
        await updateAchievementProgress(userId, {
          id: achievement.id,
          progress: 100,
          completed: true
        });
      } else if (achievement.name === "Marathon Student") {
        const progress = Math.min(Math.floor((sessionCount / 4) * 100), 99);
        await updateAchievementProgress(userId, {
          id: achievement.id,
          progress,
          completed: false
        });
      }
      
      // Pomodoro Master (Accumulate 50 hours of focused study time)
      if (achievement.name === "Pomodoro Master") {
        const currentProgress = currentAchievements.find(a => a.id === achievement.id)?.progress || 0;
        const hoursCompleted = (currentProgress / 100) * 50; // Convert percentage to hours
        const newHoursCompleted = hoursCompleted + (totalMinutes / 60);
        const newProgress = Math.min(Math.floor((newHoursCompleted / 50) * 100), 100);
        
        await updateAchievementProgress(userId, {
          id: achievement.id,
          progress: newProgress,
          completed: newProgress >= 100
        });
      }
      
      // Early Bird (Start 5 study sessions before 9 AM)
      if (achievement.name === "Early Bird" && timeOfDay === 'morning') {
        const currentAchievement = currentAchievements.find(a => a.id === achievement.id);
        const earlySessionsCompleted = currentAchievement?.earlySessionsCount || 0;
        const newEarlySessionsCount = earlySessionsCompleted + 1;
        const progress = Math.min(Math.floor((newEarlySessionsCount / 5) * 100), 100);
        
        await updateAchievementProgress(userId, {
          id: achievement.id,
          progress,
          earlySessionsCount: newEarlySessionsCount,
          completed: progress >= 100
        });
      }
      
      // Night Owl (Complete 5 study sessions after 8 PM)
      if (achievement.name === "Night Owl" && timeOfDay === 'evening') {
        const currentAchievement = currentAchievements.find(a => a.id === achievement.id);
        const nightSessionsCompleted = currentAchievement?.nightSessionsCount || 0;
        const newNightSessionsCount = nightSessionsCompleted + 1;
        const progress = Math.min(Math.floor((newNightSessionsCount / 5) * 100), 100);
        
        await updateAchievementProgress(userId, {
          id: achievement.id,
          progress,
          nightSessionsCount: newNightSessionsCount,
          completed: progress >= 100
        });
      }
    }
  } catch (error) {
    console.error('Error tracking Pomodoro achievements:', error);
  }
}

/**
 * Track flashcard completion and update relevant achievements
 * @param {string} userId - The user's ID
 * @param {number} correctAnswers - Number of correct answers
 * @param {number} totalCards - Total number of cards in the session
 * @param {number} previousSuccessRate - Previous success rate for the topic (%)
 * @param {string} topicId - The ID of the topic/deck
 */
export async function trackFlashcardAchievements(userId, correctAnswers, totalCards, previousSuccessRate, topicId) {
  try {
    // Calculate success rate for this session
    const successRate = totalCards > 0 ? (correctAnswers / totalCards) * 100 : 0;
    const improvementRate = successRate - previousSuccessRate;
    
    // Fetch user's profile to get current achievement data
    const { data: profileData, error: profileError } = await supabase
      .from('profiles')
      .select('achievement')
      .eq('id', userId)
      .single();
    
    if (profileError) throw profileError;
    
    const currentAchievements = profileData?.achievement || [];
    
    // Fetch flashcard achievements
    const { data: achievements, error } = await supabase
      .from('achievements')
      .select('*')
      .eq('category', 'flashcard_mastery');
    
    if (error) throw error;
    
    // Track session data for consecutive perfect scores
    let perfectScoreCount = currentAchievements.find(a => a.id === achievements.find(a => a.name === "Perfect Recall")?.id)?.perfectScoreCount || 0;
    
    if (successRate === 100 && totalCards >= 5) { // Consider it a valid session if it has at least 5 cards
      perfectScoreCount++;
    } else {
      perfectScoreCount = 0; // Reset if not perfect
    }
    
    // Process each achievement
    for (const achievement of achievements) {
      // Memory Master (Achieve 100% correct answers in a flashcard session)
      if (achievement.name === "Memory Master" && successRate === 100 && totalCards >= 5) {
        await updateAchievementProgress(userId, {
          id: achievement.id,
          progress: 100,
          completed: true
        });
      }
      
      // Improvement King/Queen (Improve success rate by 20% in a topic)
      if (achievement.name === "Improvement King/Queen" && improvementRate >= 20) {
        await updateAchievementProgress(userId, {
          id: achievement.id,
          progress: 100,
          completed: true
        });
      } else if (achievement.name === "Improvement King/Queen") {
        const progress = Math.min(Math.floor((improvementRate / 20) * 100), 99);
        await updateAchievementProgress(userId, {
          id: achievement.id,
          progress: Math.max(progress, 0), // Ensure progress is not negative
          completed: false
        });
      }
      
      // Review Warrior (Review 100 flashcards in a single day)
      if (achievement.name === "Review Warrior") {
        // Get the current date in YYYY-MM-DD format
        const today = new Date().toISOString().split('T')[0];
        
        // Check if we have a record for today
        const currentAchievement = currentAchievements.find(a => a.id === achievement.id);
        const dailyStats = currentAchievement?.dailyStats || {};
        
        // Update today's count
        const todayCount = (dailyStats[today] || 0) + totalCards;
        dailyStats[today] = todayCount;
        
        const progress = Math.min(Math.floor((todayCount / 100) * 100), 100);
        
        await updateAchievementProgress(userId, {
          id: achievement.id,
          progress,
          dailyStats,
          completed: progress >= 100
        });
      }
      
      // Perfect Recall (Achieve 3 perfect flashcard scores in a row)
      if (achievement.name === "Perfect Recall") {
        if (perfectScoreCount >= 3) {
          await updateAchievementProgress(userId, {
            id: achievement.id,
            progress: 100,
            perfectScoreCount,
            completed: true
          });
        } else {
          const progress = Math.floor((perfectScoreCount / 3) * 100);
          await updateAchievementProgress(userId, {
            id: achievement.id,
            progress,
            perfectScoreCount,
            completed: false
          });
        }
      }
    }
  } catch (error) {
    console.error('Error tracking flashcard achievements:', error);
  }
}

/**
 * Track daily study streak and update achievements
 * @param {string} userId - The user's ID
 */
export async function trackDailyStudyStreak(userId) {
  try {
    // Get the current date in YYYY-MM-DD format
    const today = new Date().toISOString().split('T')[0];
    
    // Fetch user profile including pomodoro_sessions
    const { data: profileData, error: profileError } = await supabase
      .from('profiles')
      .select('achievement, pomodoro_sessions')
      .eq('id', userId)
      .single();
    
    if (profileError) throw profileError;
    
    const currentAchievements = profileData?.achievement || [];
    const pomodoroSessions = profileData?.pomodoro_sessions || {};
    
    // Find the Daily Scholar achievement
    const { data: dailyScholarAchievement, error } = await supabase
      .from('achievements')
      .select('*')
      .eq('name', 'Daily Scholar')
      .single();
    
    if (error) throw error;
    
    // Get achievement data if it exists
    const achievementData = currentAchievements.find(a => a.id === dailyScholarAchievement.id) || {
      id: dailyScholarAchievement.id,
      streak: 0,
      lastStudyDate: null,
      progress: 0,
      completed: false,
      studyDays: {}
    };
    
    // Calculate the actual streak from pomodoro_sessions data
    let streak = 0;
    let currentDate = new Date();
    
    // Start counting from today backwards
    while (true) {
      const dateStr = currentDate.toISOString().split('T')[0];
      if (pomodoroSessions[dateStr]) {
        streak++;
        currentDate.setDate(currentDate.getDate() - 1);
      } else {
        break;
      }
    }
    
    // Mark today as a study day
    const studyDays = achievementData.studyDays || {};
    studyDays[today] = true;
    
    // Update Daily Scholar achievement with current streak data
    // For this achievement, the required streak is 7 days
    await updateAchievementProgress(userId, {
      id: dailyScholarAchievement.id,
      streak,
      currentStreak: streak,           // Use the same parameter names as our streak achievements
      requiredStreak: 7,               // Daily Scholar requires 7 consecutive days
      lastStudyDate: today,
      studyDays
    });
    
    // Also check streak master achievements
    await checkStreakAchievements(userId, streak);
    
  } catch (error) {
    console.error('Error tracking daily study streak:', error);
  }
}

// Export a function to get achievement progress for a specific user
export async function getUserAchievementProgress(userId) {
  try {
    const { data, error } = await supabase
      .from('profiles')
      .select('achievement')
      .eq('id', userId)
      .single();
    
    if (error) throw error;
    
    return data?.achievement || [];
  } catch (error) {
    console.error('Error getting user achievement progress:', error);
    return [];
  }
} 