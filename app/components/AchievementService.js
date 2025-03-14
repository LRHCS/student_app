"use client";

import { useEffect, useCallback } from 'react';
import { useUser } from '../contexts/UserContext';
import { supabase } from '../utils/supabase/client';
import { createContext, useContext } from 'react';

// Create an Achievement context to provide achievement functions to other components
export const AchievementContext = createContext(null);

export const useAchievement = () => useContext(AchievementContext);

/**
 * AchievementService - A background component that tracks user achievements
 * This component doesn't render anything visible but performs background tasks
 * related to tracking achievements.
 */
const AchievementService = ({ children }) => {
  const { user } = useUser();

  // Track achievement progress based on criteria
  const trackAchievementProgress = useCallback(async (achievementId, currentValue) => {
    if (!user?.id) return;
    
    try {
      // Fetch the achievement details
      const { data: achievement, error: achievementError } = await supabase
        .from('achievements')
        .select('*')
        .eq('id', achievementId)
        .single();
        
      if (achievementError) throw achievementError;
      
      // Get criteria from jsonb
      const criteria = achievement.criteria;
      const tiers = criteria.tiers;
      
      // Determine current tier based on progress
      let currentTier = null;
      let nextTier = null;
      let progress = 0;
      let completed = false;
      
      // Check each tier from highest to lowest
      const tierKeys = Object.keys(tiers).sort((a, b) => {
        // Sort tiers in descending order (tier3, tier2, tier1)
        const numA = parseInt(a.replace('tier', ''));
        const numB = parseInt(b.replace('tier', ''));
        return numB - numA;
      });
      
      // Handle period type achievements differently
      if (criteria.type === 'period') {
        // For period type, we need to check if the current value meets the count requirement
        // within the specified period (day, week, month)
        
        // Get the current date
        const now = new Date();
        const today = now.toISOString().split('T')[0];
        
        // Fetch user's pomodoro sessions
        const { data: profileData, error: profileError } = await supabase
          .from('profiles')
          .select('pomodoro_sessions')
          .eq('id', user.id)
          .single();
          
        if (profileError) throw profileError;
        
        const pomodoroSessions = profileData?.pomodoro_sessions || {};
        
        // Check each tier from highest to lowest
        for (const tier of tierKeys) {
          const tierData = tiers[tier];
          const count = tierData.count;
          const period = tierData.period;
          
          let periodTotal = 0;
          
          // Calculate total based on period
          if (period === 'day') {
            // Just today's count
            const todayData = pomodoroSessions[today];
            periodTotal = todayData && typeof todayData.count === 'number' ? todayData.count : 0;
          } 
          else if (period === 'week') {
            // Last 7 days
            const oneWeekAgo = new Date(now);
            oneWeekAgo.setDate(oneWeekAgo.getDate() - 7);
            
            Object.entries(pomodoroSessions).forEach(([date, dayData]) => {
              if (new Date(date) >= oneWeekAgo && dayData && typeof dayData.count === 'number') {
                periodTotal += dayData.count;
              }
            });
          } 
          else if (period === 'month') {
            // Last 30 days
            const oneMonthAgo = new Date(now);
            oneMonthAgo.setDate(oneMonthAgo.getDate() - 30);
            
            Object.entries(pomodoroSessions).forEach(([date, dayData]) => {
              if (new Date(date) >= oneMonthAgo && dayData && typeof dayData.count === 'number') {
                periodTotal += dayData.count;
              }
            });
          }
          
          // Check if this tier is completed
          if (periodTotal >= count) {
            currentTier = tier;
            completed = true;
            progress = 100;
            break;
          }
        }
        
        // If no tier is completed, find the next tier
        if (!currentTier) {
          for (const tier of [...tierKeys].reverse()) { // Reverse to get ascending order
            const tierData = tiers[tier];
            const count = tierData.count;
            const period = tierData.period;
            
            let periodTotal = 0;
            
            // Calculate total based on period (same logic as above)
            if (period === 'day') {
              const todayData = pomodoroSessions[today];
              periodTotal = todayData && typeof todayData.count === 'number' ? todayData.count : 0;
            } 
            else if (period === 'week') {
              const oneWeekAgo = new Date(now);
              oneWeekAgo.setDate(oneWeekAgo.getDate() - 7);
              
              Object.entries(pomodoroSessions).forEach(([date, dayData]) => {
                if (new Date(date) >= oneWeekAgo && dayData && typeof dayData.count === 'number') {
                  periodTotal += dayData.count;
                }
              });
            } 
            else if (period === 'month') {
              const oneMonthAgo = new Date(now);
              oneMonthAgo.setDate(oneMonthAgo.getDate() - 30);
              
              Object.entries(pomodoroSessions).forEach(([date, dayData]) => {
                if (new Date(date) >= oneMonthAgo && dayData && typeof dayData.count === 'number') {
                  periodTotal += dayData.count;
                }
              });
            }
            
            if (periodTotal < count) {
              nextTier = tier;
              progress = Math.min(Math.round((periodTotal / count) * 100), 99);
              currentValue = periodTotal; // Update current value to the period total
              break;
            }
          }
          
          // Default to tier1 if no next tier found
          if (!nextTier) {
            nextTier = 'tier1';
          }
        }
      } 
      else {
        // For non-period types (streak, count, etc.)
        // Find the highest tier that the user has achieved
        for (const tier of tierKeys) {
          const targetValue = tiers[tier];
            
          if (currentValue >= targetValue) {
            currentTier = tier;
            completed = true;
            progress = 100;
            break;
          }
        }
        
        // If no tier is completed, find the next tier
        if (!currentTier) {
          for (const tier of [...tierKeys].reverse()) { // Reverse to get ascending order
            const targetValue = tiers[tier];
              
            if (currentValue < targetValue) {
              nextTier = tier;
              const targetVal = targetValue;
              progress = Math.min(Math.round((currentValue / targetVal) * 100), 99);
              break;
            }
          }
          
          // Default to tier1 if no next tier found
          if (!nextTier) {
            nextTier = 'tier1';
          }
        }
      }
      
      // Fetch user's current achievements
      const { data: profileData, error: profileError } = await supabase
        .from('profiles')
        .select('achievement')
        .eq('id', user.id)
        .single();
        
      if (profileError) throw profileError;
      
      const userAchievements = profileData?.achievement || [];
      
      // Find if this achievement already exists in user data
      const achievementIndex = userAchievements.findIndex(a => a.id === achievementId);
      
      let updatedAchievements;
      
      if (achievementIndex >= 0) {
        // Get the existing achievement data
        const existingAchievement = userAchievements[achievementIndex];
        
        // Determine if we're upgrading to a higher tier
        let isUpgrade = false;
        if (currentTier && existingAchievement.currentTier) {
          const currentTierNum = parseInt(currentTier.replace('tier', ''));
          const existingTierNum = parseInt(existingAchievement.currentTier.replace('tier', ''));
          isUpgrade = currentTierNum > existingTierNum;
        }
        
        // Update existing achievement
        updatedAchievements = [...userAchievements];
        updatedAchievements[achievementIndex] = {
          ...existingAchievement,
          progress,
          currentValue,
          currentTier: currentTier || existingAchievement.currentTier,
          nextTier: currentTier ? getNextTierIfExists(currentTier, tierKeys) : nextTier,
          completed: !!currentTier, // Only mark as completed if a tier is achieved
          lastUpdated: new Date().toISOString(),
          // Only update dateCompleted if this is a new completion or an upgrade
          dateCompleted: (currentTier && (!existingAchievement.completed || isUpgrade))
            ? new Date().toISOString() 
            : existingAchievement.dateCompleted
        };
      } else {
        // Add new achievement progress
        updatedAchievements = [
          ...userAchievements,
          {
            id: achievementId,
            progress,
            currentValue,
            currentTier,
            nextTier: currentTier ? getNextTierIfExists(currentTier, tierKeys) : nextTier,
            completed: !!currentTier, // Only mark as completed if a tier is achieved
            lastUpdated: new Date().toISOString(),
            dateCompleted: currentTier ? new Date().toISOString() : null
          }
        ];
      }
      
      // Update user's achievements
      const { error: updateError } = await supabase
        .from('profiles')
        .update({ achievement: updatedAchievements })
        .eq('id', user.id);
        
      if (updateError) throw updateError;
      
      return { 
        success: true, 
        progress, 
        completed: !!currentTier,
        currentTier, 
        nextTier: currentTier ? getNextTierIfExists(currentTier, tierKeys) : nextTier 
      };
    } catch (error) {
      console.error('Error tracking achievement progress:', error);
      return { success: false, error };
    }
  }, [user]);

  // Helper function to get the next tier if it exists
  const getNextTierIfExists = (currentTier, tierKeys) => {
    const currentTierNum = parseInt(currentTier.replace('tier', ''));
    const nextTierNum = currentTierNum + 1;
    const nextTier = `tier${nextTierNum}`;
    
    // Check if the next tier exists in the tier keys
    return tierKeys.includes(nextTier) ? nextTier : null;
  };

  // Get achievement progress for the user
  const getAchievementProgress = useCallback(async () => {
    if (!user?.id) return [];
    
    try {
      // Fetch user's achievement progress
      const { data: profileData, error: profileError } = await supabase
        .from('profiles')
        .select('achievement')
        .eq('id', user.id)
        .single();
        
      if (profileError) throw profileError;
      
      const userAchievements = profileData?.achievement || [];
      
      // Fetch all achievements from the achievements table
      const { data: achievementsData, error: achievementsError } = await supabase
        .from('achievements')
        .select('*')
        .order('id', { ascending: true });
        
      if (achievementsError) throw achievementsError;
      
      // Map achievements with user progress
      return achievementsData.map(achievement => {
        // Find user's progress for this achievement
        const userProgress = userAchievements.find(ua => ua.id === achievement.id);
        
        // Determine current tier based on progress
        const currentTier = userProgress?.currentTier || null;
        const nextTier = userProgress?.nextTier || 'tier1';
        
        // Get all tiers for this achievement
        const tiers = achievement.criteria.tiers;
        const tierKeys = Object.keys(tiers).sort((a, b) => {
          // Sort tiers in ascending order (tier1, tier2, tier3)
          const numA = parseInt(a.replace('tier', ''));
          const numB = parseInt(b.replace('tier', ''));
          return numA - numB;
        });
        
        // Calculate which tiers are completed
        const completedTiers = {};
        const currentTierNum = currentTier ? parseInt(currentTier.replace('tier', '')) : 0;
        
        tierKeys.forEach(tier => {
          const tierNum = parseInt(tier.replace('tier', ''));
          // A tier is completed if it's less than or equal to the current tier number
          completedTiers[tier] = currentTierNum >= tierNum;
        });
        
        // Get the name and description for the appropriate tier
        // If user has completed a tier, show that tier's name/description
        // Otherwise show the next tier they're working on
        const tierToShow = currentTier || nextTier;
        const name = achievement.name[tierToShow] || achievement.name.tier1;
        const description = achievement.description[tierToShow] || achievement.description.tier1;
        
        // Parse criteria from jsonb
        const criteria = achievement.criteria;
        
        // Get target value based on tier
        let targetValue;
        if (criteria.type === 'period') {
          targetValue = criteria.tiers?.[nextTier]?.count || criteria.tiers?.tier1?.count || 0;
        } else {
          targetValue = criteria.tiers?.[nextTier] || criteria.tiers?.tier1 || 0;
        }
        
        console.log('Completed tiers:', completedTiers);
        console.log('Current tier:', currentTier);
        console.log('Next tier:', nextTier);
        console.log('Tier keys:', tierKeys);
        console.log('User progress:', userProgress);
        console.log('Achievement:', achievement);

        return {
          id: achievement.id,
          name,
          description,
          category: achievement.category,
          icon: achievement.icon,
          criteria,
          currentTier: currentTier || null,
          nextTier,
          progress: userProgress?.progress || 0,
          currentValue: userProgress?.currentValue || 0,
          targetValue,
          // An achievement is only "fully" completed if the highest tier is completed
          completed: currentTier === tierKeys[tierKeys.length - 1],
          // Track which individual tiers are completed
          completedTiers,
          // All available tiers for this achievement
          availableTiers: tierKeys,
          dateCompleted: userProgress?.dateCompleted || null,
          lastUpdated: userProgress?.lastUpdated || null
        };
      });
    } catch (error) {
      console.error('Error getting achievement progress:', error);
      return [];
    }
  }, [user]);

  // Function to manually refresh achievement data
  const refreshAchievements = useCallback(async () => {
    if (!user?.id) return;
    
    try {
      // Force update all achievements based on actual data
      await trackStudySessions(user.id);
      await trackPomodoroSessions(user.id);
      await trackPomodoroMinutes(user.id);
      await trackDailyFocus(user.id);
      await trackFlashcardUsage(user.id);
      await trackTotalFlashcards(user.id);
      await trackFriends(user.id);
      await trackSharedLessons(user.id);
      await trackXP(user.id);
      await trackUniqueSubjects(user.id);
      
      console.log('Achievement data manually refreshed');
    } catch (error) {
      console.error('Error refreshing achievements:', error);
    }
  }, [user]);

  // Track study sessions (replacing trackDailyStudyStreak which required columns that don't exist)
  const trackStudySessions = useCallback(async (userId = user?.id) => {
    if (!userId) return;
    
    try {
      // Get profile data with pomodoro sessions
      const { data, error } = await supabase
        .from('profiles')
        .select('pomodoro_sessions, achievement')
        .eq('id', userId)
        .single();
        
      if (error) throw error;
      
      const pomodoroSessions = data?.pomodoro_sessions || {};
      
      // Calculate streak based on consecutive days in pomodoro_sessions
      let streak = 0;
      const today = new Date().toISOString().split('T')[0];
      
      // Sort dates in descending order (newest first)
      const sortedDates = Object.keys(pomodoroSessions)
        .filter(date => pomodoroSessions[date]?.count > 0)
        .sort((a, b) => new Date(b) - new Date(a));
      
      // If no dates with sessions, streak is 0
      if (sortedDates.length === 0) {
        streak = 0;
      } else {
        streak = 1; // Start with 1 for the most recent day
        
        for (let i = 0; i < sortedDates.length - 1; i++) {
          const currentDate = new Date(sortedDates[i]);
          const prevDate = new Date(sortedDates[i + 1]);
          
          // Calculate difference in days
          const diffTime = Math.abs(currentDate - prevDate);
          const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));
          
          // If consecutive day (1 day difference), increase streak
          if (diffDays === 1) {
            streak++;
          } else {
            // Break the streak if there's a gap
            break;
          }
        }
      }
      
      // Get all streak achievements
      const { data: streakAchievements, error: streakError } = await supabase
        .from('achievements')
        .select('*')
        .eq('category', 'study_consistency');
        
      if (streakError) throw streakError;
      
      // Filter achievements for streak type
      const filteredStreakAchievements = streakAchievements.filter(ach => {
        try {
          return ach.criteria && ach.criteria.type === 'streak' && 
                 (ach.criteria.metric === 'streak' || ach.criteria.metric === 'daily_login');
        } catch (e) {
          console.error('Error filtering achievement:', e);
          return false;
        }
      });
      
      console.log('Current streak:', streak);
      console.log('Filtered streak achievements:', filteredStreakAchievements.map(a => ({ id: a.id, metric: a.criteria?.metric })));
      
      // Update progress for each streak achievement
      for (const achievement of filteredStreakAchievements) {
        await trackAchievementProgress(achievement.id, streak);
      }
      
      return { success: true, streak };
    } catch (error) {
      console.error('Error tracking study sessions:', error);
      return { success: false, error };
    }
  }, [user, trackAchievementProgress]);

  // Track pomodoro sessions (total count)
  const trackPomodoroSessions = useCallback(async (userId = user?.id) => {
    if (!userId) return;
    
    try {
      // Get profile data with pomodoro sessions
      const { data, error } = await supabase
        .from('profiles')
        .select('pomodoro_sessions')
        .eq('id', userId)
        .single();
        
      if (error) throw error;
      
      const pomodoroSessions = data?.pomodoro_sessions || {};
      let totalSessions = 0;
      
      // Sum up all session counts
      Object.values(pomodoroSessions).forEach(dayData => {
        if (dayData && typeof dayData.count === 'number') {
          totalSessions += dayData.count;
        }
      });
      
      // Find pomodoro session count achievements - fixed JSONB filtering
      const { data: achievements, error: achievementsError } = await supabase
        .from('achievements')
        .select('*')
        .eq('category', 'pomodoro_timer');
        
      if (achievementsError) throw achievementsError;
      
      // Filter achievements for pomodoro_sessions metric - do filtering in JS
      const filteredAchievements = achievements.filter(ach => {
        try {
          // Check if the achievement has the correct metric
          return ach.criteria && 
                 (ach.criteria.metric === 'pomodoro_sessions');
        } catch (e) {
          console.error('Error filtering achievement:', e);
          return false;
        }
      });
      
      console.log('Total sessions:', totalSessions);
      console.log('Filtered achievements:', filteredAchievements.map(a => ({ id: a.id, metric: a.criteria?.metric })));
      
      // Update progress for each achievement
      for (const achievement of filteredAchievements) {
        await trackAchievementProgress(achievement.id, totalSessions);
      }
      
      return { success: true, totalSessions };
    } catch (error) {
      console.error('Error tracking pomodoro sessions:', error);
      return { success: false, error };
    }
  }, [user, trackAchievementProgress]);

  // Track total minutes in pomodoro sessions
  const trackPomodoroMinutes = useCallback(async (userId = user?.id) => {
    if (!userId) return;
    
    try {
      // Get profile data with pomodoro sessions
      const { data, error } = await supabase
        .from('profiles')
        .select('pomodoro_sessions')
        .eq('id', userId)
        .single();
        
      if (error) throw error;
      
      const pomodoroSessions = data?.pomodoro_sessions || {};
      let totalMinutes = 0;
      
      // Sum up all session minutes
      Object.values(pomodoroSessions).forEach(dayData => {
        if (dayData && typeof dayData.minutes === 'number') {
          totalMinutes += dayData.minutes;
        }
      });
      
      // Convert minutes to hours for pomodoro_hours metric
      const totalHours = (totalMinutes / 60).toFixed(2);
      
      // Find pomodoro minutes achievements - fixed JSONB filtering
      const { data: achievements, error: achievementsError } = await supabase
        .from('achievements')
        .select('*')
        .eq('category', 'pomodoro_timer');
        
      if (achievementsError) throw achievementsError;
      
      // Filter achievements for pomodoro_minutes metric - do filtering in JS
      const filteredAchievements = achievements.filter(ach => {
        try {
          return ach.criteria && 
                 (ach.criteria.metric === 'pomodoro_minutes' || ach.criteria.metric === 'pomodoro_hours');
        } catch (e) {
          console.error('Error filtering achievement:', e);
          return false;
        }
      });
      
      console.log('Total minutes:', totalMinutes);
      console.log('Total hours:', totalHours);
      console.log('Filtered minute achievements:', filteredAchievements.map(a => ({ id: a.id, metric: a.criteria?.metric })));
      
      // Update progress for each achievement
      for (const achievement of filteredAchievements) {
        // If metric is pomodoro_hours, use hours value instead of minutes
        const valueToUse = achievement.criteria.metric === 'pomodoro_hours' ? totalHours : totalMinutes;
        await trackAchievementProgress(achievement.id, valueToUse);
      }
      
      return { success: true, totalMinutes, totalHours };
    } catch (error) {
      console.error('Error tracking pomodoro minutes:', error);
      return { success: false, error };
    }
  }, [user, trackAchievementProgress]);

  // Track daily focus (max sessions in one day)
  const trackDailyFocus = useCallback(async (userId = user?.id) => {
    if (!userId) return;
    
    try {
      // Get profile data with pomodoro sessions
      const { data, error } = await supabase
        .from('profiles')
        .select('pomodoro_sessions')
        .eq('id', userId)
        .single();
        
      if (error) throw error;
      
      const pomodoroSessions = data?.pomodoro_sessions || {};
      let maxDailyCount = 0;
      
      // Find the day with the most sessions
      Object.values(pomodoroSessions).forEach(dayData => {
        if (dayData && typeof dayData.count === 'number' && dayData.count > maxDailyCount) {
          maxDailyCount = dayData.count;
        }
      });
      
      // Find daily focus achievements - fixed JSONB filtering
      const { data: achievements, error: achievementsError } = await supabase
        .from('achievements')
        .select('*')
        .eq('category', 'pomodoro_timer');
        
      if (achievementsError) throw achievementsError;
      
      // Filter achievements for daily_focus metric - do filtering in JS
      const filteredAchievements = achievements.filter(ach => {
        try {
          return ach.criteria && 
                 (ach.criteria.metric === 'daily_focus' || ach.criteria.metric === 'daily_sessions');
        } catch (e) {
          console.error('Error filtering achievement:', e);
          return false;
        }
      });
      
      console.log('Max daily count:', maxDailyCount);
      console.log('Filtered daily focus achievements:', filteredAchievements.map(a => ({ id: a.id, metric: a.criteria?.metric })));
      
      // Update progress for each achievement
      for (const achievement of filteredAchievements) {
        await trackAchievementProgress(achievement.id, maxDailyCount);
      }
      
      return { success: true, maxDailyCount };
    } catch (error) {
      console.error('Error tracking daily focus:', error);
      return { success: false, error };
    }
  }, [user, trackAchievementProgress]);

  // Track flashcard usage
  const trackFlashcardUsage = useCallback(async (userId = user?.id) => {
    if (!userId) return;
    
    try {
      // Get profile data with flashcard usage
      const { data, error } = await supabase
        .from('profiles')
        .select('flashcard_usage')
        .eq('id', userId)
        .single();
        
      if (error) throw error;
      
      const flashcardUsage = data?.flashcard_usage || 0;
      
      // Find flashcard usage achievements - fixed JSONB filtering
      const { data: achievements, error: achievementsError } = await supabase
        .from('achievements')
        .select('*')
        .eq('category', 'flashcard_mastery');
        
      if (achievementsError) throw achievementsError;
      
      // Filter achievements for flashcard_usage metric - do filtering in JS
      const filteredAchievements = achievements.filter(ach => {
        try {
          return ach.criteria && 
                 (ach.criteria.metric === 'flashcard_usage' || ach.criteria.metric === 'flashcards_reviewed');
        } catch (e) {
          console.error('Error filtering achievement:', e);
          return false;
        }
      });
      
      console.log('Flashcard usage:', flashcardUsage);
      console.log('Filtered flashcard usage achievements:', filteredAchievements.map(a => ({ id: a.id, metric: a.criteria?.metric })));
      
      // Update progress for each achievement
      for (const achievement of filteredAchievements) {
        await trackAchievementProgress(achievement.id, flashcardUsage);
      }
      
      return { success: true, flashcardUsage };
    } catch (error) {
      console.error('Error tracking flashcard usage:', error);
      return { success: false, error };
    }
  }, [user, trackAchievementProgress]);

  // Track total flashcards created
  const trackTotalFlashcards = useCallback(async (userId = user?.id) => {
    if (!userId) return;
    
    try {
      // Count flashcards in user's exams
      const { data, error } = await supabase
        .from('exams')
        .select('flashcards')
        .eq('uid', userId);
        
      if (error) throw error;
      
      let totalFlashcards = 0;
      
      // Count flashcards from all exams
      data.forEach(exam => {
        if (exam.flashcards) {
          // If flashcards is an array, count its length
          if (Array.isArray(exam.flashcards)) {
            totalFlashcards += exam.flashcards.length;
          } 
          // If flashcards is an object, count its keys (assuming each key is a flashcard)
          else if (typeof exam.flashcards === 'object') {
            totalFlashcards += Object.keys(exam.flashcards).length;
          }
        }
      });
      
      // Find flashcard creation achievements - fixed JSONB filtering
      const { data: achievements, error: achievementsError } = await supabase
        .from('achievements')
        .select('*')
        .eq('category', 'flashcard_mastery');
        
      if (achievementsError) throw achievementsError;
      
      // Filter achievements for total_flashcards metric - do filtering in JS
      const filteredAchievements = achievements.filter(ach => {
        try {
          return ach.criteria && 
                 (ach.criteria.metric === 'total_flashcards' || ach.criteria.metric === 'flashcards_created');
        } catch (e) {
          console.error('Error filtering achievement:', e);
          return false;
        }
      });
      
      console.log('Total flashcards:', totalFlashcards);
      console.log('Filtered total flashcards achievements:', filteredAchievements.map(a => ({ id: a.id, metric: a.criteria?.metric })));
      
      // Update progress for each achievement
      for (const achievement of filteredAchievements) {
        await trackAchievementProgress(achievement.id, totalFlashcards);
      }
      
      return { success: true, totalFlashcards };
    } catch (error) {
      console.error('Error tracking total flashcards:', error);
      return { success: false, error };
    }
  }, [user, trackAchievementProgress]);

  // Track friends count
  const trackFriends = useCallback(async (userId = user?.id) => {
    if (!userId) return;
    
    try {
      // Get profile data with friends list
      const { data, error } = await supabase
        .from('profiles')
        .select('friends')
        .eq('id', userId)
        .single();
        
      if (error) throw error;
      
      const friendsList = data?.friends || [];
      const friendCount = Array.isArray(friendsList) ? friendsList.length : 0;
      
      // Find social learning achievements related to friends - fixed JSONB filtering
      const { data: achievements, error: achievementsError } = await supabase
        .from('achievements')
        .select('*')
        .eq('category', 'social_learning');
        
      if (achievementsError) throw achievementsError;
      
      // Filter achievements for friends metric - do filtering in JS
      const filteredAchievements = achievements.filter(ach => {
        try {
          return ach.criteria && 
                 (ach.criteria.metric === 'friends' || ach.criteria.metric === 'friends_added');
        } catch (e) {
          console.error('Error filtering achievement:', e);
          return false;
        }
      });
      
      console.log('Friend count:', friendCount);
      console.log('Filtered friend achievements:', filteredAchievements.map(a => ({ id: a.id, metric: a.criteria?.metric })));
      
      // Update progress for each achievement
      for (const achievement of filteredAchievements) {
        await trackAchievementProgress(achievement.id, friendCount);
      }
      
      return { success: true, friendCount };
    } catch (error) {
      console.error('Error tracking friends:', error);
      return { success: false, error };
    }
  }, [user, trackAchievementProgress]);

  // Track shared lessons
  const trackSharedLessons = useCallback(async (userId = user?.id) => {
    if (!userId) return;
    
    try {
      // Count lessons with non-null shared_list
      const { data, error } = await supabase
        .from('lessons')
        .select('id')
        .eq('uid', userId)
        .not('shared_list', 'is', null);
        
      if (error) throw error;
      
      const sharedLessonsCount = data?.length || 0;
      
      // Find knowledge sharing achievements - fixed JSONB filtering
      const { data: achievements, error: achievementsError } = await supabase
        .from('achievements')
        .select('*')
        .eq('category', 'social_learning');
        
      if (achievementsError) throw achievementsError;
      
      // Filter achievements for shared_lessons metric - do filtering in JS
      const filteredAchievements = achievements.filter(ach => {
        try {
          return ach.criteria && 
                 (ach.criteria.metric === 'shared_lessons' || ach.criteria.metric === 'materials_shared');
        } catch (e) {
          console.error('Error filtering achievement:', e);
          return false;
        }
      });
      
      console.log('Shared lessons count:', sharedLessonsCount);
      console.log('Filtered shared lessons achievements:', filteredAchievements.map(a => ({ id: a.id, metric: a.criteria?.metric })));
      
      // Update progress for each achievement
      for (const achievement of filteredAchievements) {
        await trackAchievementProgress(achievement.id, sharedLessonsCount);
      }
      
      return { success: true, sharedLessonsCount };
      } catch (error) {
      console.error('Error tracking shared lessons:', error);
      return { success: false, error };
    }
  }, [user, trackAchievementProgress]);

  // Track XP progress
  const trackXP = useCallback(async (userId = user?.id) => {
    if (!userId) return;
    
    try {
      // Get profile data with XP
      const { data, error } = await supabase
        .from('profiles')
        .select('xp')
        .eq('id', userId)
        .single();
        
      if (error) throw error;
      
      const xp = data?.xp || 0;
      
      // Find XP-related achievements - fixed JSONB filtering
      const { data: achievements, error: achievementsError } = await supabase
        .from('achievements')
        .select('*')
        .eq('category', 'milestones');
        
      if (achievementsError) throw achievementsError;
      
      // Filter achievements for xp metric - do filtering in JS
      const filteredAchievements = achievements.filter(ach => {
        try {
          return ach.criteria && 
                 (ach.criteria.metric === 'xp' || ach.criteria.metric === 'xp_earned');
        } catch (e) {
          console.error('Error filtering achievement:', e);
          return false;
        }
      });
      
      console.log('XP:', xp);
      console.log('Filtered XP achievements:', filteredAchievements.map(a => ({ id: a.id, metric: a.criteria?.metric })));
      
      // Update progress for each achievement
      for (const achievement of filteredAchievements) {
        await trackAchievementProgress(achievement.id, xp);
      }
      
      return { success: true, xp };
    } catch (error) {
      console.error('Error tracking XP:', error);
      return { success: false, error };
    }
  }, [user, trackAchievementProgress]);

  // Track unique subjects/courses
  const trackUniqueSubjects = useCallback(async (userId = user?.id) => {
    if (!userId) return;
    
    try {
      // Get unique lesson titles for this user
      const { data, error } = await supabase
        .from('lessons')
        .select('title')
        .eq('uid', userId)
        .not('title', 'is', null);
        
      if (error) throw error;
      
      // Count unique titles
      const uniqueTitles = new Set();
      data.forEach(lesson => {
        if (lesson.title) {
          uniqueTitles.add(lesson.title);
        }
      });
      
      const uniqueSubjectsCount = uniqueTitles.size;
      
      // Find subject explorer achievements - fixed JSONB filtering
      const { data: achievements, error: achievementsError } = await supabase
        .from('achievements')
        .select('*')
        .eq('category', 'milestones');
        
      if (achievementsError) throw achievementsError;
      
      // Filter achievements for unique_subjects metric - do filtering in JS
      const filteredAchievements = achievements.filter(ach => {
        try {
          return ach.criteria && 
                 (ach.criteria.metric === 'unique_subjects' || ach.criteria.metric === 'subjects_studied');
        } catch (e) {
          console.error('Error filtering achievement:', e);
          return false;
        }
      });
      
      console.log('Unique subjects count:', uniqueSubjectsCount);
      console.log('Filtered unique subjects achievements:', filteredAchievements.map(a => ({ id: a.id, metric: a.criteria?.metric })));
      
      // Update progress for each achievement
      for (const achievement of filteredAchievements) {
        await trackAchievementProgress(achievement.id, uniqueSubjectsCount);
      }
      
      return { success: true, uniqueSubjectsCount };
    } catch (error) {
      console.error('Error tracking unique subjects:', error);
      return { success: false, error };
    }
  }, [user, trackAchievementProgress]);

  // Synchronize achievement data with actual study data
  useEffect(() => {
    const synchronizeAchievements = async () => {
      if (!user?.id) return;
      
      try {
        // Only run this check once per session
        const syncKey = `achievement_sync_${user.id}`;
        const lastSync = sessionStorage.getItem(syncKey);
        
        if (lastSync) return;
        
        // Force update all achievements
        await refreshAchievements();
        
        // Mark as synced for this session
        sessionStorage.setItem(syncKey, 'true');
        
        console.log('Achievement data synchronized with study data');
      } catch (error) {
        console.error('Error synchronizing achievements:', error);
      }
    };
    
    // Run the sync after a short delay to ensure all data is loaded
    const timer = setTimeout(() => {
      synchronizeAchievements();
    }, 2000);
    
    return () => clearTimeout(timer);
  }, [user, refreshAchievements]);

  // Provide achievement functions through context
  const contextValue = {
    refreshAchievements,
    getAchievementProgress,
    trackAchievementProgress,
    trackPomodoroSessions,
    trackPomodoroMinutes,
    trackDailyFocus,
    trackFlashcardUsage,
    trackTotalFlashcards,
    trackFriends,
    trackSharedLessons,
    trackXP,
    trackUniqueSubjects,
    trackStudySessions
  };

  // This component doesn't render anything visible but provides context
  return (
    <AchievementContext.Provider value={contextValue}>
      {children}
    </AchievementContext.Provider>
  );
};

export default AchievementService; 