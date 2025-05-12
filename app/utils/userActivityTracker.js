import { supabase } from './supabase/client';

// Check task completion status
export async function fetchUserActivities(userId) {
  if (!userId) return null;
  
  try {
    const { data: profile, error } = await supabase
      .from('profiles')
      .select('daily_activity, pomodoro_sessions, flashcard_usage, xp, daily_claimed_tasks, weekly_claimed_tasks, claimed_tasks')
      .eq('id', userId)
      .single();
    
    if (error) throw error;
    return profile;
  } catch (error) {
    console.error('Error fetching user activities:', error);
    return null;
  }
}

// Daily activity tracking
export async function fetchDailyTasksStatus(userId, today) {
  try {
    if (!userId || !today) return {};
    
    const profile = await fetchUserActivities(userId);
    if (!profile) return {};
    
    const taskStatus = {
      create_note: false,
      create_summary: false,
      create_practice_question: false,
      finish_assignment: false,
      use_flashcards: false,
      use_practice_questions: false,
      complete_pomodoro: false
    };
    
    // Check for notes created today
    const { count: noteCount } = await supabase
      .from('lessons')
      .select('id', { count: 'exact', head: true })
      .eq('uid', userId)
      .gte('updated_at', `${today}T00:00:00`)
      .lt('updated_at', `${today}T23:59:59`);
    
    if (noteCount > 0) taskStatus.create_note = true;
    
    // Check for assignments completed today
    const { count: assignmentCount } = await supabase
      .from('assignments')
      .select('id', { count: 'exact', head: true })
      .eq('uid', userId)
      .eq('status', 2) // Completed status
      .gte('updated_at', `${today}T00:00:00`)
      .lt('updated_at', `${today}T23:59:59`);
    
    if (assignmentCount > 0) taskStatus.finish_assignment = true;
    
    // Check profile's daily activity
    if (profile.daily_activity && profile.daily_activity[today]) {
      const dailyActivity = profile.daily_activity[today];
      
      if (dailyActivity.flashcard_usage > 0) taskStatus.use_flashcards = true;
      if (dailyActivity.practice_question_usage > 0) taskStatus.use_practice_questions = true;
      
      if (dailyActivity.study_mode_usage || dailyActivity.active_recall_usage) {
        taskStatus.use_flashcards = true;
        taskStatus.use_practice_questions = true;
      }
    }
    
    // Check summaries and practice questions
    await checkLessonsForActivity(userId, today, taskStatus);
    
    // Check pomodoro sessions
    if (profile.pomodoro_sessions && profile.pomodoro_sessions[today]) {
      const todaysSessions = profile.pomodoro_sessions[today];
      const totalMinutes = todaysSessions.minutes || todaysSessions.totalMinutes || 0;
      
      if (todaysSessions.count > 0 && totalMinutes >= 30) {
        taskStatus.complete_pomodoro = true;
      }
    }
    
    return taskStatus;
  } catch (error) {
    console.error('Error in fetchDailyTasksStatus:', error);
    return {};
  }
}

// Helper function to check lessons for activity
async function checkLessonsForActivity(userId, today, taskStatus) {
  try {
    // Check for summaries created today
    const { data: summaryLessons } = await supabase
      .from('lessons')
      .select('summary, last_summary_update')
      .eq('uid', userId)
      .gte('last_summary_update', `${today}T00:00:00`)
      .lt('last_summary_update', `${today}T23:59:59`);
    
    if (summaryLessons && summaryLessons.length > 0) {
      taskStatus.create_summary = summaryLessons.some(lesson => 
        lesson.summary && lesson.summary.trim() !== ''
      );
    }
    
    // Check for practice questions created today
    const { data: practiceQuestionLessons } = await supabase
      .from('lessons')
      .select('last_practice_questions_update')
      .eq('uid', userId)
      .gte('last_practice_questions_update', `${today}T00:00:00`)
      .lt('last_practice_questions_update', `${today}T23:59:59`);
    
    if (practiceQuestionLessons && practiceQuestionLessons.length > 0) {
      taskStatus.create_practice_question = true;
    }
    
    // Check for flashcard usage
    const { data: lessonsData } = await supabase
      .from('lessons')
      .select('practice_question, flashcards')
      .eq('uid', userId);
    
    if (lessonsData && lessonsData.length > 0) {
      for (const lesson of lessonsData) {
        const hasFlashcardActivity = lesson.flashcards?.questions?.some(q => 
          q.lastRated && q.lastRated.startsWith(today)
        );
        
        const hasPracticeActivity = lesson.practice_question?.questions?.some(q => 
          q.lastRated && q.lastRated.startsWith(today)
        );
        
        if (hasFlashcardActivity) {
          taskStatus.use_flashcards = true;
          taskStatus.use_practice_questions = true;
        }
        
        if (hasPracticeActivity) {
          taskStatus.use_practice_questions = true;
          taskStatus.use_flashcards = true;
        }
      }
    }
  } catch (error) {
    console.error('Error in checkLessonsForActivity:', error);
  }
}

// Weekly tasks tracking
export async function fetchWeeklyTasksStatus(userId, weekStart, weekEnd) {
  try {
    if (!userId || !weekStart || !weekEnd) return {};
    
    const taskStatus = {
      practice_exams: false,
      review_flashcards: false,
      complete_assignments: false
    };
    
    // Check practice exams
    const { data: examsData } = await supabase
      .from('exams')
      .select('practice_exam_count')
      .eq('uid', userId)
      .gte('updated_at', `${weekStart}T00:00:00`)
      .lte('updated_at', `${weekEnd}T23:59:59`);
    
    if (examsData && examsData.length > 0) {
      const weeklyPracticeExamCount = examsData.reduce((total, exam) => {
        return total + (exam.practice_exam_count || 0);
      }, 0);
      
      if (weeklyPracticeExamCount >= 2) {
        taskStatus.practice_exams = true;
      }
    }
    
    // Check flashcard usage for the week
    const profile = await fetchUserActivities(userId);
    if (profile?.daily_activity) {
      let weeklyFlashcardCount = 0;
      
      for (let d = new Date(weekStart); d <= new Date(weekEnd); d.setDate(d.getDate() + 1)) {
        const dateStr = d.toISOString().split('T')[0];
        weeklyFlashcardCount += (profile.daily_activity[dateStr]?.flashcard_usage || 0);
      }
      
      if (weeklyFlashcardCount >= 150) {
        taskStatus.review_flashcards = true;
      }
    }
    
    // Check assignments
    const { count: assignmentCount } = await supabase
      .from('assignments')
      .select('id', { count: 'exact', head: true })
      .eq('uid', userId)
      .eq('status', 2) // Completed status
      .gte('updated_at', `${weekStart}T00:00:00`)
      .lte('updated_at', `${weekEnd}T23:59:59`);
    
    if (assignmentCount >= 3) {
      taskStatus.complete_assignments = true;
    }
    
    return taskStatus;
  } catch (error) {
    console.error('Error in fetchWeeklyTasksStatus:', error);
    return {};
  }
}

// New user onboarding tasks
export async function fetchNewUserTasksStatus(userId) {
  try {
    if (!userId) return {};
    
    const taskStatus = {
      create_course: false,
      create_topic: false,
      create_lesson: false,
      take_notes: false,
      add_practice: false,
      create_exam: false,
      use_flashcards: false,
      start_pomodoro: false,
      start_journey: false
    };
    
    // Check if user has created items in various tables
    const tables = [
      { name: 'courses', task: 'create_course' },
      { name: 'topics', task: 'create_topic' },
      { name: 'lessons', task: 'create_lesson' },
      { name: 'exams', task: 'create_exam' }
    ];
    
    for (const table of tables) {
      try {
        const { count, error } = await supabase
          .from(table.name)
          .select('id', { count: 'exact', head: true })
          .eq('uid', userId);
        
        if (!error && count > 0) taskStatus[table.task] = true;
      } catch (error) {
        console.error(`Error checking ${table.name} table:`, error);
      }
    }
    
    // Check for notes in lessons
    try {
      const { count: notesCount, error: notesError } = await supabase
        .from('lessons')
        .select('id', { count: 'exact', head: true })
        .eq('uid', userId);
      
      if (!notesError && notesCount > 0) taskStatus.take_notes = true;
    } catch (error) {
      console.error('Error checking notes:', error);
    }
    
    // Check for practice questions
    try {
      const { count: practiceCount, error: practiceError } = await supabase
        .from('lessons')
        .select('id', { count: 'exact', head: true })
        .eq('uid', userId)
        .not('practice_question', 'is', null);
      
      if (!practiceError && practiceCount > 0) taskStatus.add_practice = true;
    } catch (error) {
      console.error('Error checking practice questions:', error);
    }
    
    // Check flashcard usage and pomodoro sessions
    try {
      const profile = await fetchUserActivities(userId);
      if (profile) {
        // More comprehensive check for flashcard usage
        let flashcardsUsed = (profile.flashcard_usage || 0) > 0;
        
        // If no direct flashcard_usage, check daily activity records
        if (!flashcardsUsed && profile.daily_activity) {
          // Check if any day has flashcard usage
          const dailyActivityKeys = Object.keys(profile.daily_activity || {});
          for (const dateKey of dailyActivityKeys) {
            if ((profile.daily_activity[dateKey]?.flashcard_usage || 0) > 0 ||
                profile.daily_activity[dateKey]?.study_mode_usage ||
                profile.daily_activity[dateKey]?.active_recall_usage) {
              flashcardsUsed = true;
              break;
            }
          }
        }
        
        // If still not found, check exams for flashcard interactions
        if (!flashcardsUsed) {
          const { data: examsData, error: examsError } = await supabase
            .from('exams')
            .select('flashcards')
            .eq('uid', userId)
            .limit(5);
            
          if (!examsError && examsData && examsData.length > 0) {
            // Look for any interactions with flashcards
            for (const exam of examsData) {
              if (exam.flashcards?.questions?.some(q => q.lastRated)) {
                flashcardsUsed = true;
                break;
              }
            }
          }
        }
        
        // If still not found, check lessons for flashcard usage
        if (!flashcardsUsed) {
          const { data: lessonsData, error: lessonsError } = await supabase
            .from('lessons')
            .select('flashcards')
            .eq('uid', userId)
            .limit(5);
            
          if (!lessonsError && lessonsData && lessonsData.length > 0) {
            // Look for any flashcard interactions in lessons
            for (const lesson of lessonsData) {
              if (lesson.flashcards?.questions?.some(q => q.lastRated)) {
                flashcardsUsed = true;
                break;
              }
            }
          }
        }
        
        // Set the task status based on our comprehensive check
        taskStatus.use_flashcards = flashcardsUsed;
        
        // Check if pomodoro_sessions exists and has values
        const hasPomodoroSessions = profile.pomodoro_sessions && 
          (Array.isArray(profile.pomodoro_sessions) ? 
            profile.pomodoro_sessions.length > 0 : 
            typeof profile.pomodoro_sessions === 'object' && 
            profile.pomodoro_sessions !== null &&
            Object.keys(profile.pomodoro_sessions).length > 0);
        
        if (hasPomodoroSessions) {
          taskStatus.start_pomodoro = true;
        }
      }
    } catch (error) {
      console.error('Error checking flashcards and pomodoro:', error);
    }
    
    // Check if all basic tasks are completed for the meta task
    // Make sure to handle null/undefined values
    try {
      const nonMetaTasks = Object.entries(taskStatus)
        .filter(([key]) => key !== 'start_journey');
      
      const allBasicTasksCompleted = nonMetaTasks.length > 0 && 
        nonMetaTasks.every(([_, completed]) => completed);
      
      taskStatus.start_journey = allBasicTasksCompleted;
    } catch (error) {
      console.error('Error calculating start_journey status:', error);
      taskStatus.start_journey = false;
    }
    
    return taskStatus;
  } catch (error) {
    console.error('Error in fetchNewUserTasksStatus:', error);
    return {
      create_course: false,
      create_topic: false,
      create_lesson: false,
      take_notes: false,
      add_practice: false,
      create_exam: false,
      use_flashcards: false,
      start_pomodoro: false,
      start_journey: false
    };
  }
}

// Function to claim XP for a task
export async function claimTaskXP(userId, taskId, taskType, taskXP, date) {
  try {
    if (!userId || !taskId || !taskType || !taskXP) return false;
    
    const { data: profile, error } = await supabase
      .from('profiles')
      .select('xp, daily_claimed_tasks, weekly_claimed_tasks, claimed_tasks')
      .eq('id', userId)
      .single();
    
    if (error) throw error;
    
    let updateData = { xp: (profile.xp || 0) + taskXP };
    
    // Update the appropriate claimed tasks field
    if (taskType === 'daily') {
      const today = date || new Date().toISOString().split('T')[0];
      const dailyClaimedTasks = profile.daily_claimed_tasks || {};
      const todaysTasks = dailyClaimedTasks[today] || [];
      
      if (todaysTasks.includes(taskId)) return false;
      
      todaysTasks.push(taskId);
      dailyClaimedTasks[today] = todaysTasks;
      updateData.daily_claimed_tasks = dailyClaimedTasks;
    } 
    else if (taskType === 'weekly') {
      const now = new Date();
      const startOfWeek = new Date(now);
      startOfWeek.setDate(now.getDate() - now.getDay());
      startOfWeek.setHours(0, 0, 0, 0);
      
      const endOfWeek = new Date(startOfWeek);
      endOfWeek.setDate(startOfWeek.getDate() + 6);
      endOfWeek.setHours(23, 59, 59, 999);
      
      const weekStart = startOfWeek.toISOString().split('T')[0];
      const weekEnd = endOfWeek.toISOString().split('T')[0];
      const weekId = `${weekStart}_${weekEnd}`;
      
      const weeklyClaimedTasks = profile.weekly_claimed_tasks || {};
      const thisWeekClaimedTasks = weeklyClaimedTasks[weekId] || [];
      
      if (thisWeekClaimedTasks.includes(taskId)) return false;
      
      thisWeekClaimedTasks.push(taskId);
      weeklyClaimedTasks[weekId] = thisWeekClaimedTasks;
      updateData.weekly_claimed_tasks = weeklyClaimedTasks;
    } 
    else if (taskType === 'onboarding') {
      const claimedTasks = profile.claimed_tasks || [];
      
      if (claimedTasks.includes(taskId)) return false;
      
      updateData.claimed_tasks = [...claimedTasks, taskId];
    }
    
    // Update user profile
    const { error: updateError } = await supabase
      .from('profiles')
      .update(updateData)
      .eq('id', userId);
    
    if (updateError) throw updateError;
    
    return true;
  } catch (error) {
    console.error('Error claiming XP:', error);
    return false;
  }
}

// Advanced analytics functions
export function analyzeUserPerformance(userData) {
  // Extract learning patterns from existing data
  const studyPatterns = extractStudyPatterns(userData.daily_activity);
  const contentCreationTrends = analyzeContentCreation(userData);
  const completionRates = calculateCompletionRates(userData);
  
  return {
    strengths: identifyStrengths(studyPatterns, contentCreationTrends),
    weaknesses: identifyWeakAreas(studyPatterns, completionRates),
    recommendedActivities: generateRecommendations(userData)
  };
}

function extractStudyPatterns(dailyActivity) {
  if (!dailyActivity) return {};
  
  const result = {
    flashcardUsage: [],
    practiceQuestionUsage: [],
    studyTimeDistribution: {},
    consistencyScore: 0
  };
  
  const now = new Date();
  const thirtyDaysAgo = new Date(now);
  thirtyDaysAgo.setDate(now.getDate() - 30);
  
  // Count active days
  let activeDays = 0;
  
  // Process daily activity
  Object.entries(dailyActivity).forEach(([dateStr, activity]) => {
    const date = new Date(dateStr);
    if (date >= thirtyDaysAgo) {
      // Track daily flashcard and practice question usage
      if (activity.flashcard_usage > 0) {
        result.flashcardUsage.push({ date: dateStr, count: activity.flashcard_usage });
      }
      
      if (activity.practice_question_usage > 0) {
        result.practiceQuestionUsage.push({ date: dateStr, count: activity.practice_question_usage });
      }
      
      // Track time of day
      if (activity.study_time_distribution) {
        Object.entries(activity.study_time_distribution).forEach(([hour, minutes]) => {
          result.studyTimeDistribution[hour] = (result.studyTimeDistribution[hour] || 0) + minutes;
        });
      }
      
      // Count if there was any activity
      if (activity.flashcard_usage > 0 || activity.practice_question_usage > 0) {
        activeDays++;
      }
    }
  });
  
  // Calculate consistency score (0-100)
  const totalDaysInPeriod = Math.ceil((now - thirtyDaysAgo) / (1000 * 60 * 60 * 24));
  result.consistencyScore = Math.round((activeDays / totalDaysInPeriod) * 100);
  
  return result;
}

function analyzeContentCreation(userData) {
  return {
    // Implement content creation analysis
    noteCreationFrequency: 0,
    practiceQuestionCreationRate: 0,
    summaryCompletionRate: 0,
  };
}

function calculateCompletionRates(userData) {
  return {
    // Implement completion rate calculations
    dailyTaskCompletion: 0,
    weeklyTaskCompletion: 0,
    assignmentCompletionRate: 0,
  };
}

function identifyStrengths(studyPatterns, contentCreationTrends) {
  const strengths = [];
  
  if (studyPatterns.consistencyScore > 70) {
    strengths.push('consistent_study_habits');
  }
  
  if (studyPatterns.flashcardUsage.length > 10) {
    strengths.push('flashcard_usage');
  }
  
  // Add more strength identification logic
  
  return strengths;
}

function identifyWeakAreas(studyPatterns, completionRates) {
  const weaknesses = [];
  
  if (studyPatterns.consistencyScore < 30) {
    weaknesses.push('inconsistent_study_habits');
  }
  
  // Add more weakness identification logic
  
  return weaknesses;
}

function generateRecommendations(userData) {
  // Implement personalized recommendations based on user data
  return [];
}

// Dynamic difficulty adjustment
export function adjustDifficulty(userPerformance, currentContent) {
  // Implement difficulty adjustment logic
  return currentContent;
}

// Predictive task generation
export function generatePersonalizedTasks(userData) {
  // Implement personalized task generation
  return [];
}

// Function to auto-claim XP for past unclaimed completed tasks
export async function autoClaimPastTaskXP(userId) {
  try {
    if (!userId) return false;
    
    const today = new Date().toISOString().split('T')[0];
    
    // Get user profile with claimed tasks info
    const { data: profile, error } = await supabase
      .from('profiles')
      .select('daily_activity, pomodoro_sessions, flashcard_usage, xp, daily_claimed_tasks, weekly_claimed_tasks')
      .eq('id', userId)
      .single();
    
    if (error) throw error;
    
    // Track XP gained from auto-claiming
    let totalAutoClaimedXP = 0;
    const autoClaimedTasks = [];
    
    // Auto-claim daily tasks
    const dailyClaimedTasks = profile.daily_claimed_tasks || {};
    
    // Get all dates with activity in the past (not including today)
    const pastDates = Object.keys(profile.daily_activity || {})
      .filter(date => date < today && date !== today);
    
    // Define daily tasks with their XP values
    const DAILY_TASKS = {
      create_note: 15,
      create_summary: 20,
      create_practice_question: 20,
      finish_assignment: 25,
      use_flashcards: 20,
      use_practice_questions: 20,
      complete_pomodoro: 30
    };
    
    // Check each past date for unclaimed completed tasks
    for (const date of pastDates) {
      // Skip if we've already processed this date's auto-claims
      if (dailyClaimedTasks[date]?.includes('__auto_claimed__')) {
        continue;
      }
      
      // Get task status for this date
      const taskStatus = await fetchDailyTasksStatus(userId, date);
      
      // Get already claimed tasks for this date
      const claimedForDate = dailyClaimedTasks[date] || [];
      
      // Check each task
      for (const [taskId, isCompleted] of Object.entries(taskStatus)) {
        // If task was completed but not claimed, auto-claim it
        if (isCompleted && !claimedForDate.includes(taskId)) {
          const xpValue = DAILY_TASKS[taskId] || 0;
          totalAutoClaimedXP += xpValue;
          autoClaimedTasks.push({ date, taskId, xp: xpValue });
        }
      }
      
      // Mark this date as auto-processed to avoid checking again
      if (!dailyClaimedTasks[date]) {
        dailyClaimedTasks[date] = ['__auto_claimed__'];
      } else {
        dailyClaimedTasks[date].push('__auto_claimed__');
      }
    }
    
    // Weekly tasks auto-claiming would follow similar logic
    // For brevity, we're focusing on daily tasks for now
    
    // If we found any unclaimed tasks, update the profile
    if (totalAutoClaimedXP > 0) {
      // Update user's claimed tasks and XP
      const updateData = {
        xp: (profile.xp || 0) + totalAutoClaimedXP,
        daily_claimed_tasks: dailyClaimedTasks
      };
      
      // Update user profile
      const { error: updateError } = await supabase
        .from('profiles')
        .update(updateData)
        .eq('id', userId);
      
      if (updateError) throw updateError;
      
      console.log(`Auto-claimed ${totalAutoClaimedXP} XP from ${autoClaimedTasks.length} past unclaimed tasks`);
      return { success: true, xpGained: totalAutoClaimedXP, tasks: autoClaimedTasks };
    }
    
    return { success: true, xpGained: 0, tasks: [] };
  } catch (error) {
    console.error('Error auto-claiming past XP:', error);
    return { success: false, error: error.message };
  }
}

// Function to auto-claim XP for past unclaimed weekly tasks
export async function autoClaimPastWeeklyTaskXP(userId) {
  try {
    if (!userId) return false;
    
    // Get current week
    const now = new Date();
    const currentWeekStart = new Date(now);
    currentWeekStart.setDate(now.getDate() - now.getDay());
    currentWeekStart.setHours(0, 0, 0, 0);
    
    const currentWeekId = `${currentWeekStart.toISOString().split('T')[0]}_${
      new Date(currentWeekStart.getTime() + 6 * 24 * 60 * 60 * 1000).toISOString().split('T')[0]
    }`;
    
    // Get user profile with claimed tasks info
    const { data: profile, error } = await supabase
      .from('profiles')
      .select('daily_activity, xp, weekly_claimed_tasks')
      .eq('id', userId)
      .single();
    
    if (error) throw error;
    
    // Get all dates with activity (to determine which weeks had activity)
    const activityDates = Object.keys(profile.daily_activity || {});
    
    // Track XP gained from auto-claiming
    let totalAutoClaimedXP = 0;
    const autoClaimedTasks = [];
    
    // Auto-claim weekly tasks
    const weeklyClaimedTasks = profile.weekly_claimed_tasks || {};
    
    // Get all past weeks with activity (not including current week)
    const pastWeekIds = new Set();
    
    // Create a map of date -> weekId
    const dateToWeekMap = {};
    
    // For each activity date, identify its week
    activityDates.forEach(date => {
      const dateObj = new Date(date);
      // Skip dates in current week
      if (dateObj >= currentWeekStart) return;
      
      const weekStart = new Date(dateObj);
      weekStart.setDate(dateObj.getDate() - dateObj.getDay());
      weekStart.setHours(0, 0, 0, 0);
      
      const weekEnd = new Date(weekStart);
      weekEnd.setDate(weekStart.getDate() + 6);
      weekEnd.setHours(23, 59, 59, 999);
      
      const weekId = `${weekStart.toISOString().split('T')[0]}_${weekEnd.toISOString().split('T')[0]}`;
      
      // Add week to set of past weeks with activity
      if (weekId !== currentWeekId) {
        pastWeekIds.add(weekId);
        dateToWeekMap[date] = weekId;
      }
    });
    
    // Define weekly tasks with their XP values
    const WEEKLY_TASKS = {
      practice_exams: 75,
      review_flashcards: 60,
      complete_assignments: 90
    };
    
    // Check each past week for unclaimed completed tasks
    for (const weekId of pastWeekIds) {
      // Skip if we've already processed this week's auto-claims
      if (weeklyClaimedTasks[weekId]?.includes('__auto_claimed__')) {
        continue;
      }
      
      // Parse week start and end from weekId
      const [weekStart, weekEnd] = weekId.split('_');
      
      // Get task status for this week
      const taskStatus = await fetchWeeklyTasksStatus(userId, weekStart, weekEnd);
      
      // Get already claimed tasks for this week
      const claimedForWeek = weeklyClaimedTasks[weekId] || [];
      
      // Check each task
      for (const [taskId, isCompleted] of Object.entries(taskStatus)) {
        // If task was completed but not claimed, auto-claim it
        if (isCompleted && !claimedForWeek.includes(taskId)) {
          const xpValue = WEEKLY_TASKS[taskId] || 0;
          totalAutoClaimedXP += xpValue;
          autoClaimedTasks.push({ weekId, taskId, xp: xpValue });
        }
      }
      
      // Mark this week as auto-processed to avoid checking again
      if (!weeklyClaimedTasks[weekId]) {
        weeklyClaimedTasks[weekId] = ['__auto_claimed__'];
      } else {
        weeklyClaimedTasks[weekId].push('__auto_claimed__');
      }
    }
    
    // If we found any unclaimed tasks, update the profile
    if (totalAutoClaimedXP > 0) {
      // Update user's claimed tasks and XP
      const updateData = {
        xp: (profile.xp || 0) + totalAutoClaimedXP,
        weekly_claimed_tasks: weeklyClaimedTasks
      };
      
      // Update user profile
      const { error: updateError } = await supabase
        .from('profiles')
        .update(updateData)
        .eq('id', userId);
      
      if (updateError) throw updateError;
      
      console.log(`Auto-claimed ${totalAutoClaimedXP} XP from ${autoClaimedTasks.length} past weekly unclaimed tasks`);
      return { success: true, xpGained: totalAutoClaimedXP, tasks: autoClaimedTasks };
    }
    
    return { success: true, xpGained: 0, tasks: [] };
  } catch (error) {
    console.error('Error auto-claiming past weekly XP:', error);
    return { success: false, error: error.message };
  }
}

// Function to auto-claim XP for unclaimed onboarding tasks
export async function autoClaimOnboardingTaskXP(userId) {
  try {
    if (!userId) return { success: false, error: 'No user ID provided' };
    
    // Get user profile with claimed tasks info
    const { data: profile, error } = await supabase
      .from('profiles')
      .select('xp, claimed_tasks')
      .eq('id', userId)
      .single();
    
    if (error) throw error;
    
    // Define onboarding tasks with their XP values
    const ONBOARDING_TASKS = {
      create_course: 50,
      create_topic: 30,
      create_lesson: 40,
      take_notes: 35,
      add_practice: 45,
      create_exam: 60,
      use_flashcards: 35,
      start_pomodoro: 25,
      start_journey: 100
    };
    
    // Get task status for onboarding tasks
    const taskStatus = await fetchNewUserTasksStatus(userId);
    
    // Ensure taskStatus is not null or undefined
    if (!taskStatus) {
      return { success: false, error: 'Failed to fetch task status' };
    }
    
    // Get already claimed tasks
    const claimedTasks = profile.claimed_tasks || [];
    
    // Track XP gained from auto-claiming
    let totalAutoClaimedXP = 0;
    const autoClaimedTasks = [];
    
    // Check each task
    for (const [taskId, isCompleted] of Object.entries(taskStatus)) {
      // Skip the meta task if not all other tasks are completed
      if (taskId === 'start_journey' && !isCompleted) continue;
      
      // If task was completed but not claimed, auto-claim it
      if (isCompleted && !claimedTasks.includes(taskId)) {
        const xpValue = ONBOARDING_TASKS[taskId] || 0;
        totalAutoClaimedXP += xpValue;
        autoClaimedTasks.push({ taskId, xp: xpValue });
      }
    }
    
    // If we found any unclaimed tasks, update the profile
    if (totalAutoClaimedXP > 0) {
      // Add all newly claimed tasks to the claimed tasks array
      const updatedClaimedTasks = [
        ...claimedTasks,
        ...autoClaimedTasks.map(task => task.taskId)
      ];
      
      // Update user's claimed tasks and XP
      const updateData = {
        xp: (profile.xp || 0) + totalAutoClaimedXP,
        claimed_tasks: updatedClaimedTasks
      };
      
      // Update user profile
      const { error: updateError } = await supabase
        .from('profiles')
        .update(updateData)
        .eq('id', userId);
      
      if (updateError) throw updateError;
      
      console.log(`Auto-claimed ${totalAutoClaimedXP} XP from ${autoClaimedTasks.length} unclaimed onboarding tasks`);
      return { success: true, xpGained: totalAutoClaimedXP, tasks: autoClaimedTasks };
    }
    
    return { success: true, xpGained: 0, tasks: [] };
  } catch (error) {
    console.error('Error auto-claiming onboarding XP:', error);
    return { success: false, error: error.message };
  }
}

// Combined function to auto-claim all types of unclaimed tasks
export async function autoClaimAllTaskXP(userId) {
  try {
    if (!userId) return { success: false, error: 'No user ID provided' };
    
    // Track overall XP and claimed tasks
    let totalXPGained = 0;
    let totalTasksClaimed = 0;
    const claimedTasksDetails = {};
    
    // Run all auto-claim functions
    const dailyResult = await autoClaimPastTaskXP(userId);
    const weeklyResult = await autoClaimPastWeeklyTaskXP(userId);
    const onboardingResult = await autoClaimOnboardingTaskXP(userId);
    
    // Aggregate results
    if (dailyResult.success && dailyResult.xpGained > 0) {
      totalXPGained += dailyResult.xpGained;
      totalTasksClaimed += dailyResult.tasks.length;
      claimedTasksDetails.daily = dailyResult.tasks;
    }
    
    if (weeklyResult.success && weeklyResult.xpGained > 0) {
      totalXPGained += weeklyResult.xpGained;
      totalTasksClaimed += weeklyResult.tasks.length;
      claimedTasksDetails.weekly = weeklyResult.tasks;
    }
    
    if (onboardingResult.success && onboardingResult.xpGained > 0) {
      totalXPGained += onboardingResult.xpGained;
      totalTasksClaimed += onboardingResult.tasks.length;
      claimedTasksDetails.onboarding = onboardingResult.tasks;
    }
    
    return {
      success: true,
      xpGained: totalXPGained,
      tasksClaimed: totalTasksClaimed,
      details: claimedTasksDetails
    };
  } catch (error) {
    console.error('Error in autoClaimAllTaskXP:', error);
    return { success: false, error: error.message };
  }
} 