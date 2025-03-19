import { supabase } from './supabase/client';

/**
 * XP Actions and their point values
 */
export const XP_ACTIONS = {
  CREATE_NOTE: {
    points: 10,
    description: 'Created a new note'
  },
  FIRST_STUDY_SESSION: {
    points: 15,
    description: 'Completed first study session of the day'
  },
  ADDITIONAL_STUDY_SESSION: {
    points: 10,
    description: 'Completed additional study session'
  }
};

/**
 * Initialize XP fields in the user profile if they don't exist
 * @param {string} userId - The user's ID
 * @returns {Promise<boolean>} - Whether initialization was successful
 */
export async function initializeUserXP(userId) {
  if (!userId) return false;
  
  try {
    console.log(`Initializing XP fields for user ${userId}`);
    
    // Get current profile data
    const { data, error } = await supabase
      .from('profiles')
      .select('*')
      .eq('id', userId)
      .single();
    
    if (error) {
      console.error('Error fetching user profile:', error);
      return false;
    }
    
    // Check if XP fields exist
    const needsUpdate = data.xp === null || data.xp === undefined || 
                       data.xp_history === null || data.xp_history === undefined;
    
    if (needsUpdate) {
      console.log('XP fields missing, initializing them');
      
      // Update profile with initial XP values
      const { error: updateError } = await supabase
        .from('profiles')
        .update({ 
          xp: data.xp || 0,
          xp_history: data.xp_history || []
        })
        .eq('id', userId);
      
      if (updateError) {
        console.error('Error initializing XP fields:', updateError);
        return false;
      }
      
      console.log('XP fields initialized successfully');
      return true;
    }
    
    console.log('XP fields already exist');
    return true;
  } catch (error) {
    console.error('Error in initializeUserXP:', error);
    return false;
  }
}

/**
 * Adds XP to a user's profile and updates the XP history
 * @param {string} userId - The user's ID
 * @param {string} actionType - The type of action that earned XP (from XP_ACTIONS)
 * @param {Object} metadata - Additional data about the action
 * @returns {Promise<Object>} - The updated user XP data
 */
export async function addXP(userId, actionType, metadata = {}) {
  if (!userId) {
    console.log('addXP: No userId provided');
    return null;
  }
  
  try {
    console.log(`Adding XP for user ${userId}, action: ${actionType}`);
    
    // First, make sure XP fields are initialized
    await initializeUserXP(userId);
    
    // Get the XP amount from the action type
    const action = XP_ACTIONS[actionType];
    if (!action) {
      console.error(`Invalid XP action type: ${actionType}`);
      return null;
    }
    
    const xpAmount = action.points;
    const description = action.description;
    
    console.log(`XP action: ${description}, points: ${xpAmount}`);
    
    // Get current user XP data
    const { data, error } = await supabase
      .from('profiles')
      .select('xp, xp_history')
      .eq('id', userId)
      .single();
    
    if (error) {
      console.error('Error fetching user XP data:', error);
      throw error;
    }
    
    console.log('Current user data:', data);
    
    // Current XP or initialize to 0
    const currentXP = data?.xp || 0;
    const newXP = currentXP + xpAmount;
    
    // Current XP history or initialize to empty array
    const xpHistory = Array.isArray(data?.xp_history) ? data.xp_history : [];
    
    // Add new XP entry to history with more detailed metadata
    const newEntry = {
      amount: xpAmount,
      type: actionType,
      description,
      timestamp: new Date().toISOString(),
      metadata: {
        ...metadata,
        previousXP: currentXP,
        newXP: newXP,
        actionType
      }
    };
    
    console.log('Adding XP entry:', newEntry);
    
    // Create new history array with the new entry at the beginning
    const updatedHistory = [newEntry, ...xpHistory];
    
    // Update the user's XP in the database
    const { data: updatedData, error: updateError } = await supabase
      .from('profiles')
      .update({ 
        xp: newXP, 
        xp_history: updatedHistory
      })
      .eq('id', userId)
      .select();
    
    if (updateError) {
      console.error('Error updating user XP:', updateError);
      throw updateError;
    }
    
    console.log('XP update successful:', {
      previousXP: currentXP,
      newXP,
      xpGained: xpAmount,
      historyLength: updatedHistory.length
    });
    
    return {
      xp: newXP,
      xpGained: xpAmount,
      xpHistory: updatedHistory
    };
  } catch (error) {
    console.error('Error adding XP:', error);
    // Try to recover by retrying the initialization
    try {
      await initializeUserXP(userId);
      console.log('Recovered by reinitializing XP fields');
    } catch (initError) {
      console.error('Failed to recover:', initError);
    }
    return null;
  }
}

/**
 * Checks if this is the first study session of the day
 * @param {string} userId - The user's ID
 * @returns {Promise<boolean>} - Whether this is the first session of the day
 */
export async function isFirstStudySessionOfDay(userId) {
  if (!userId) return false;
  
  try {
    // Get the user's XP history
    const { data, error } = await supabase
      .from('profiles')
      .select('xp_history')
      .eq('id', userId)
      .single();
    
    if (error) throw error;
    
    const xpHistory = data?.xp_history || [];
    const today = new Date().toISOString().split('T')[0]; // YYYY-MM-DD
    
    // Check if there's already a first study session entry for today
    const hasTodaySession = xpHistory.some(entry => {
      const entryDate = entry.timestamp.split('T')[0];
      return entryDate === today && 
        (entry.type === XP_ACTIONS.FIRST_STUDY_SESSION.name || 
         entry.type === 'FIRST_STUDY_SESSION');
    });
    
    return !hasTodaySession;
  } catch (error) {
    console.error('Error checking first study session:', error);
    return false;
  }
}

/**
 * Calculate user level based on XP
 * @param {number} xp - The user's current XP
 * @returns {number} - The user's level
 */
export function calculateLevel(xp) {
  // Tiered level calculation with fixed XP requirements per tier
  if (!xp || xp < 0) return 1; // Always return at least level 1
  
  // XP requirements per level tier
  const tierRequirements = [
    { maxLevel: 10, xpPerLevel: 100 },  // Levels 1-10: 100 XP each
    { maxLevel: 20, xpPerLevel: 150 },  // Levels 11-20: 150 XP each
    { maxLevel: 30, xpPerLevel: 200 },  // Levels 21-30: 200 XP each
    { maxLevel: 40, xpPerLevel: 250 },  // Levels 31-40: 250 XP each
    { maxLevel: 50, xpPerLevel: 300 },  // Levels 41-50: 300 XP each
    // Default tier for levels beyond 50
    { maxLevel: Infinity, xpPerLevel: 350 }
  ];
  
  let remainingXP = xp;
  let level = 1; // Start at level 1
  let currentTier = 0;
  let previousTierMaxLevel = 0;
  
  // Calculate level based on tiered XP requirements
  while (remainingXP > 0 && currentTier < tierRequirements.length) {
    const tier = tierRequirements[currentTier];
    const levelsInTier = tier.maxLevel - previousTierMaxLevel;
    const xpForTier = levelsInTier * tier.xpPerLevel;
    
    // If we have enough XP to complete this tier
    if (remainingXP >= xpForTier) {
      level = tier.maxLevel;
      remainingXP -= xpForTier;
      previousTierMaxLevel = tier.maxLevel;
      currentTier++;
    } else {
      // Not enough XP to complete the tier, calculate partial levels
      level = previousTierMaxLevel + Math.floor(remainingXP / tier.xpPerLevel);
      remainingXP = 0;
    }
  }
  
  return level;
}

/**
 * Calculates total XP needed to reach a specific level
 * @param {number} targetLevel - The level to calculate XP for
 * @returns {number} Total XP needed to reach the target level
 */
export function calculateXPForLevel(targetLevel) {
  if (!targetLevel || targetLevel <= 1) return 0;
  
  // XP requirements per level tier
  const tierRequirements = [
    { maxLevel: 10, xpPerLevel: 100 },  // Levels 1-10: 100 XP each
    { maxLevel: 20, xpPerLevel: 150 },  // Levels 11-20: 150 XP each
    { maxLevel: 30, xpPerLevel: 200 },  // Levels 21-30: 200 XP each
    { maxLevel: 40, xpPerLevel: 250 },  // Levels 31-40: 250 XP each
    { maxLevel: 50, xpPerLevel: 300 },  // Levels 41-50: 300 XP each
    // Default tier for levels beyond 50
    { maxLevel: Infinity, xpPerLevel: 350 }
  ];
  
  let totalXP = 0;
  let previousTierMaxLevel = 0;
  
  for (let i = 0; i < tierRequirements.length; i++) {
    const tier = tierRequirements[i];
    const tierMaxLevel = tier.maxLevel;
    
    if (targetLevel <= tierMaxLevel) {
      // Target level is in this tier or below
      const levelsInCurrentTier = targetLevel - previousTierMaxLevel;
      totalXP += levelsInCurrentTier * tier.xpPerLevel;
      break;
    } else {
      // Add XP for completing this entire tier
      const levelsInTier = tierMaxLevel - previousTierMaxLevel;
      totalXP += levelsInTier * tier.xpPerLevel;
      previousTierMaxLevel = tierMaxLevel;
    }
  }
  
  return totalXP;
}

/**
 * Returns information about current level and progress to next level
 * @param {number} xp - Current XP
 * @returns {Object} Object containing current level, progress percentage, and XP needed for next level
 */
export function getLevelProgress(xp) {
  if (!xp || xp < 0) xp = 0;
  
  const currentLevel = calculateLevel(xp);
  const xpForCurrentLevel = calculateXPForLevel(currentLevel);
  const xpForNextLevel = calculateXPForLevel(currentLevel + 1);
  
  const xpInCurrentLevel = xp - xpForCurrentLevel;
  const xpRequiredForNextLevel = xpForNextLevel - xpForCurrentLevel;
  
  // Calculate progress as a percentage, ensuring it's never 100% for level 1 with 0 XP
  let progressPercent;
  if (currentLevel === 1 && xp === 0) {
    progressPercent = 0; // New user with 0 XP should show 0% progress in level 1
  } else {
    progressPercent = Math.min(100, Math.floor((xpInCurrentLevel / xpRequiredForNextLevel) * 100));
  }
  
  return {
    currentLevel,
    xpInCurrentLevel,
    xpRequiredForNextLevel,
    progressPercent,
    totalXP: xp
  };
} 