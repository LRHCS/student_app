"use client";

import { useEffect, useCallback } from 'react';
import { useUser } from '../contexts/UserContext';
import { trackDailyStudyStreak, getUserAchievementProgress } from '../utils/achievementTracker';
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

  // Function to manually refresh achievement data
  const refreshAchievements = useCallback(async () => {
    if (!user?.id) return;
    
    try {
      // Force update streaks based on actual data
      await trackDailyStudyStreak(user.id);
      console.log('Achievement data manually refreshed');
    } catch (error) {
      console.error('Error refreshing achievements:', error);
    }
  }, [user]);

  // Track daily login and study streak
  useEffect(() => {
    const trackLoginStreak = async () => {
      if (!user?.id) return;
      
      try {
        // Check if we've already tracked login for today
        const lastLoginKey = `last_login_${user.id}`;
        const lastLoginDate = localStorage.getItem(lastLoginKey);
        const today = new Date().toISOString().split('T')[0]; // YYYY-MM-DD
        
        // If we haven't logged this date yet, track it
        if (lastLoginDate !== today) {
          // Track daily study streak 
          await trackDailyStudyStreak(user.id);
          
          // Save today's date to avoid multiple tracking in the same day
          localStorage.setItem(lastLoginKey, today);
        }
      } catch (error) {
        console.error('Error tracking login streak:', error);
      }
    };
    
    trackLoginStreak();
  }, [user]);

  // Synchronize achievement data with actual study data
  useEffect(() => {
    const synchronizeAchievements = async () => {
      if (!user?.id) return;
      
      try {
        // Only run this check once per session
        const syncKey = `achievement_sync_${user.id}`;
        const lastSync = sessionStorage.getItem(syncKey);
        
        if (lastSync) return;
        
        // Fetch current sessions and achievements
        const { data: profileData, error } = await supabase
          .from('profiles')
          .select('pomodoro_sessions, achievement')
          .eq('id', user.id)
          .single();
          
        if (error) throw error;
        
        // Force update streaks based on actual data
        await trackDailyStudyStreak(user.id);
        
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
  }, [user]);

  // Get achievement progress for the user
  const getAchievementProgress = useCallback(async () => {
    if (!user?.id) return [];
    return await getUserAchievementProgress(user.id);
  }, [user]);

  // Provide achievement functions through context
  const contextValue = {
    refreshAchievements,
    getAchievementProgress
  };

  // This component doesn't render anything visible but provides context
  return (
    <AchievementContext.Provider value={contextValue}>
      {children}
    </AchievementContext.Provider>
  );
};

export default AchievementService; 