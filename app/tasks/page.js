"use client";

import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { motion } from 'framer-motion';
import { FaTrophy, FaCalendarDay, FaCalendarWeek } from 'react-icons/fa';
import { useUser } from '../contexts/UserContext';
import NewUserTasks from '../components/NewUserTasks';
import DailyTasks from '../components/DailyTasks';
import WeeklyTasks from '../components/WeeklyTasks';
import { supabase } from '../utils/supabase/client';
import Link from 'next/link';
import { FaArrowLeft } from 'react-icons/fa';

export default function TasksPage() {
  const router = useRouter();
  const { user, loading: userLoading } = useUser();
  const [activeTab, setActiveTab] = useState('onboarding');
  const [allLearningTasksCompleted, setAllLearningTasksCompleted] = useState(false);
  const [checkingTasks, setCheckingTasks] = useState(true);
  const [unclaimedCounts, setUnclaimedCounts] = useState({
    daily: 0,
    weekly: 0,
    onboarding: 0
  });

  useEffect(() => {
    // Redirect to login if not authenticated
    if (!userLoading && !user) {
      router.push('/login');
    }
  }, [user, userLoading, router]);

  // Check if all learning journey tasks are completed
  useEffect(() => {
    const checkLearningTasks = async () => {
      if (!user?.id) return;
      
      setCheckingTasks(true);
      try {
        // Get claimed tasks from the user's profile
        const { data, error } = await supabase
          .from('profiles')
          .select('claimed_tasks')
          .eq('id', user.id)
          .single();
          
        if (error) {
          console.error('Error fetching claimed tasks:', error);
          return;
        }
        
        // Check if the user has claimed the meta task (which requires all other tasks to be completed)
        const claimedTasks = data?.claimed_tasks || [];
        const hasCompletedAllTasks = claimedTasks.includes('start_journey');
        
        setAllLearningTasksCompleted(hasCompletedAllTasks);
        
        // If all tasks are completed, switch to Daily Tasks
        // But for new users who haven't completed all tasks, keep it on onboarding
        if (hasCompletedAllTasks) {
          setActiveTab('daily');
        }
      } catch (error) {
        console.error('Error checking learning tasks:', error);
      } finally {
        setCheckingTasks(false);
      }
    };
    
    checkLearningTasks();
  }, [user]);

  // Move these helper functions outside the useEffect
  const checkUnclaimedTasks = async () => {
    if (!user?.id) return;
    
    try {
      // Get today's date for daily tasks
      const today = new Date().toISOString().split('T')[0];
      
      // Get start and end of current week for weekly tasks
      const now = new Date();
      const startOfWeek = new Date(now);
      startOfWeek.setDate(now.getDate() - now.getDay()); // Set to Sunday
      startOfWeek.setHours(0, 0, 0, 0);
      
      const endOfWeek = new Date(startOfWeek);
      endOfWeek.setDate(startOfWeek.getDate() + 6); // Set to Saturday
      endOfWeek.setHours(23, 59, 59, 999);
      
      const weekStart = startOfWeek.toISOString().split('T')[0];
      const weekEnd = endOfWeek.toISOString().split('T')[0];
      const weekId = `${weekStart}_${weekEnd}`;
      
      // Fetch user profile with task data
      const { data: profile, error } = await supabase
        .from('profiles')
        .select('claimed_tasks, daily_claimed_tasks, weekly_claimed_tasks, daily_activity, pomodoro_sessions')
        .eq('id', user.id)
        .single();
        
      if (error) {
        console.error('Error fetching user profile:', error);
        return;
      }
      
      // Calculate unclaimed daily tasks
      let dailyUnclaimedCount = 0;
      const todaysDailyTasks = await fetchDailyTasks(user.id, profile, today);
      
      if (Array.isArray(todaysDailyTasks)) {
        dailyUnclaimedCount = todaysDailyTasks.filter(task => 
          task.completed && !task.claimed
        ).length;
      }
      
      // Calculate unclaimed weekly tasks
      let weeklyUnclaimedCount = 0;
      const weeklyTasks = await fetchWeeklyTasks(user.id, profile, weekStart, weekEnd, weekId);
      
      if (Array.isArray(weeklyTasks)) {
        weeklyUnclaimedCount = weeklyTasks.filter(task => 
          task.completed && !task.claimed
        ).length;
      }
      
      // Calculate unclaimed onboarding tasks
      let onboardingUnclaimedCount = 0;
      const onboardingTasks = await fetchOnboardingTasks(user.id, profile);
      
      if (Array.isArray(onboardingTasks)) {
        onboardingUnclaimedCount = onboardingTasks.filter(task => 
          task.completed && !task.claimed
        ).length;
      }
      
      setUnclaimedCounts({
        daily: dailyUnclaimedCount,
        weekly: weeklyUnclaimedCount,
        onboarding: onboardingUnclaimedCount
      });
    } catch (error) {
      console.error('Error checking unclaimed tasks:', error);
    }
  };
  
  // Helper function to fetch and check daily tasks
  const fetchDailyTasks = async (userId, profile, today) => {
    try {
      const todaysClaimedTasks = (profile?.daily_claimed_tasks || {})[today] || [];
      const dailyActivity = profile?.daily_activity?.[today] || {};
      const pomodoroSessions = profile?.pomodoro_sessions?.[today] || {};
      
      // Check for notes created today
      const { count: notesCount } = await supabase
        .from('lessons')
        .select('id', { count: 'exact', head: true })
        .eq('uid', userId)
        .gte('updated_at', `${today}T00:00:00`)
        .lt('updated_at', `${today}T23:59:59`);
      
      // Check for summaries created today
      const { count: summaryCount } = await supabase
        .from('lessons')
        .select('id', { count: 'exact', head: true })
        .eq('uid', userId)
        .not('summary', 'is', null)
        .gte('updated_at', `${today}T00:00:00`)
        .lt('updated_at', `${today}T23:59:59`);
        
      // Check for practice questions created today
      const { count: practiceQuestionCount } = await supabase
        .from('lessons')
        .select('id', { count: 'exact', head: true })
        .eq('uid', userId)
        .not('practice_question', 'is', null)
        .gte('updated_at', `${today}T00:00:00`)
        .lt('updated_at', `${today}T23:59:59`);
      
      // Check if assignments were completed today
      const { count: assignmentsCount } = await supabase
        .from('assignments')
        .select('id', { count: 'exact', head: true })
        .eq('uid', userId)
        .eq('status', 2) // Completed
        .gte('updated_at', `${today}T00:00:00`)
        .lt('updated_at', `${today}T23:59:59`);
        
      // Check if practice questions were used today by querying lessons and exams
      let practiceQuestionsUsed = (dailyActivity?.practice_question_usage || 0) > 0;
      
      // If not found in daily activity, check for any interactions in lessons or exams
      if (!practiceQuestionsUsed) {
        // Check lessons for practice question usage
        const { data: lessonsData } = await supabase
          .from('lessons')
          .select('practice_question, flashcards')
          .eq('uid', userId)
          .limit(5);
          
        if (lessonsData && lessonsData.length > 0) {
          // Look for any practice question interactions in lessons
          practiceQuestionsUsed = lessonsData.some(lesson => 
            lesson.practice_question?.questions?.some(q => 
              q.lastRated && q.lastRated.startsWith(today)
            ) || 
            lesson.flashcards?.questions?.some(q => 
              q.lastRated && q.lastRated.startsWith(today)
            )
          );
        }
        
        // If still not found, check exams for practice question usage
        if (!practiceQuestionsUsed) {
          const { data: examsData } = await supabase
            .from('exams')
            .select('flashcards')
            .eq('uid', userId)
            .limit(5);
            
          if (examsData && examsData.length > 0) {
            practiceQuestionsUsed = examsData.some(exam => 
              exam.flashcards?.questions?.some(q => 
                q.lastRated && q.lastRated.startsWith(today)
              )
            );
          }
        }
      }
      
      // Create tasks array to match DailyTasks component implementation
      return [
        {
          id: 'create_note',
          completed: notesCount > 0,
          claimed: todaysClaimedTasks.includes('create_note')
        },
        {
          id: 'create_summary',
          completed: summaryCount > 0,
          claimed: todaysClaimedTasks.includes('create_summary')
        },
        {
          id: 'create_practice_question',
          completed: practiceQuestionCount > 0,
          claimed: todaysClaimedTasks.includes('create_practice_question')
        },
        {
          id: 'finish_assignment',
          completed: assignmentsCount > 0,
          claimed: todaysClaimedTasks.includes('finish_assignment')
        },
        {
          id: 'use_flashcards',
          completed: (dailyActivity?.flashcard_usage || 0) > 0,
          claimed: todaysClaimedTasks.includes('use_flashcards')
        },
        {
          id: 'use_practice_questions',
          completed: practiceQuestionsUsed || (dailyActivity?.practice_question_usage || 0) > 0,
          claimed: todaysClaimedTasks.includes('use_practice_questions')
        },
        {
          id: 'complete_pomodoro',
          completed: getPomodoroCompletionStatus(pomodoroSessions),
          claimed: todaysClaimedTasks.includes('complete_pomodoro')
        }
      ];
    } catch (error) {
      console.error('Error fetching daily tasks:', error);
      return [];
    }
  };
  
  // Helper function to check pomodoro completion status
  const getPomodoroCompletionStatus = (todaysSessions) => {
    if (!todaysSessions) return false;
    
    // Calculate total minutes using the available data structure
    // First try to use the minutes field directly if available
    let totalMinutes = todaysSessions.minutes || todaysSessions.totalMinutes || 0;
    
    // If totalMinutes is still 0 but we have periods data, calculate from periods
    if (totalMinutes === 0 && todaysSessions.periods && Array.isArray(todaysSessions.periods)) {
      totalMinutes = todaysSessions.periods.reduce((total, period) => {
        return total + (period.minutes || 0);
      }, 0);
    }
    
    // If we still have 0 and have old sessions format, try that as fallback
    if (totalMinutes === 0 && todaysSessions.sessions) {
      totalMinutes = todaysSessions.sessions.reduce((total, session) => {
        return total + (session.duration || session.minutes || 0);
      }, 0);
    }
    
    // Return true if pomodoro sessions total at least 30 minutes
    return totalMinutes >= 30;
  };

  // Helper function to fetch and check weekly tasks
  const fetchWeeklyTasks = async (userId, profile, weekStart, weekEnd, weekId) => {
    try {
      const weeklyClaimedTasks = (profile?.weekly_claimed_tasks || {})[weekId] || [];
      
      // Check practice exams completed this week
      const { data: examsData } = await supabase
        .from('exams')
        .select('practice_exam_count, updated_at')
        .eq('uid', userId)
        .gte('updated_at', `${weekStart}T00:00:00`)
        .lte('updated_at', `${weekEnd}T23:59:59`);
      
      // Calculate total practice exams count within this week
      let weeklyPracticeExamCount = 0;
      if (examsData && examsData.length > 0) {
        examsData.forEach(exam => {
          if (exam.practice_exam_count && typeof exam.practice_exam_count === 'number') {
            weeklyPracticeExamCount += exam.practice_exam_count;
          }
        });
      }
      
      // Check for flashcard usage data within this week
      // We need to check all days in the week from the daily activity data
      const { data: flashcardData } = await supabase
        .from('profiles')
        .select('daily_activity')
        .eq('id', userId)
        .single();
        
      // Calculate total flashcard usage for the week
      let weeklyFlashcardCount = 0;
      const dailyActivity = flashcardData?.daily_activity || {};
      
      // Iterate through each day in the week
      const start = new Date(weekStart);
      const end = new Date(weekEnd);
      for (let day = new Date(start); day <= end; day.setDate(day.getDate() + 1)) {
        const dateStr = day.toISOString().split('T')[0];
        const dayActivity = dailyActivity[dateStr] || {};
        weeklyFlashcardCount += (dayActivity.flashcard_usage || 0) + (dayActivity.practice_question_usage || 0);
      }
      
      // Check assignments completed this week
      const { count: assignmentsCount } = await supabase
        .from('assignments')
        .select('id', { count: 'exact', head: true })
        .eq('uid', userId)
        .eq('status', 2) // Completed
        .gte('updated_at', `${weekStart}T00:00:00`)
        .lte('updated_at', `${weekEnd}T23:59:59`);
      
      // Create tasks array to match WeeklyTasks component implementation
      return [
        {
          id: 'practice_exams',
          completed: weeklyPracticeExamCount >= 2,
          claimed: weeklyClaimedTasks.includes('practice_exams')
        },
        {
          id: 'review_flashcards',
          completed: weeklyFlashcardCount >= 150,
          claimed: weeklyClaimedTasks.includes('review_flashcards')
        },
        {
          id: 'complete_assignments',
          completed: assignmentsCount >= 3,
          claimed: weeklyClaimedTasks.includes('complete_assignments')
        }
      ];
    } catch (error) {
      console.error('Error fetching weekly tasks:', error);
      return [];
    }
  };
  
  // Helper function to fetch and check onboarding tasks
  const fetchOnboardingTasks = async (userId, profile) => {
    try {
      const claimedTasks = profile?.claimed_tasks || [];
      const completedTasks = [];
      
      // Check for courses created by the user
      const hasCourse = await checkTableForUserItems('courses', userId);
      if (hasCourse) completedTasks.push('create_course');
      
      // Check for topics created by the user
      const hasTopic = await checkTableForUserItems('topics', userId);
      if (hasTopic) completedTasks.push('create_topic');
      
      // Check for lessons created by the user
      const hasLesson = await checkTableForUserItems('lessons', userId);
      if (hasLesson) completedTasks.push('create_lesson');
      
      // Check for notes in lessons
      const { count: notesCount } = await supabase
        .from('lessons')
        .select('id', { count: 'exact', head: true })
        .eq('uid', userId);
      if (notesCount > 0) completedTasks.push('take_notes');
      
      // Check for practice questions in lessons
      const { count: practiceCount } = await supabase
        .from('lessons')
        .select('id', { count: 'exact', head: true })
        .eq('uid', userId)
        .not('practice_question', 'is', null);
      if (practiceCount > 0) completedTasks.push('add_practice');
      
      // Check for exam/assignment creation
      const hasExam = await checkTableForUserItems('exams', userId);
      const hasAssignment = await checkTableForUserItems('assignments', userId);
      if (hasExam || hasAssignment) completedTasks.push('create_exam');
      
      // Check for flashcard usage
      if (profile?.flashcard_usage > 0) {
        completedTasks.push('use_flashcards');
      }
      
      // Check for pomodoro sessions
      if (profile?.pomodoro_sessions && 
          ((Array.isArray(profile.pomodoro_sessions) && profile.pomodoro_sessions.length > 0) || 
           (typeof profile.pomodoro_sessions === 'object' && Object.keys(profile.pomodoro_sessions).length > 0))) {
        completedTasks.push('start_pomodoro');
      }
      
      // Check for meta task completion
      const isMetaTaskCompleted = completedTasks.length >= 8; // 8 tasks excluding meta task
      
      // Build tasks array matching NewUserTasks component implementation
      return [
        {
          id: 'create_course',
          completed: completedTasks.includes('create_course'),
          claimed: claimedTasks.includes('create_course')
        },
        {
          id: 'create_topic',
          completed: completedTasks.includes('create_topic'),
          claimed: claimedTasks.includes('create_topic')
        },
        {
          id: 'create_lesson',
          completed: completedTasks.includes('create_lesson'),
          claimed: claimedTasks.includes('create_lesson')
        },
        {
          id: 'take_notes',
          completed: completedTasks.includes('take_notes'),
          claimed: claimedTasks.includes('take_notes')
        },
        {
          id: 'add_practice',
          completed: completedTasks.includes('add_practice'),
          claimed: claimedTasks.includes('add_practice')
        },
        {
          id: 'create_exam',
          completed: completedTasks.includes('create_exam'),
          claimed: claimedTasks.includes('create_exam')
        },
        {
          id: 'use_flashcards',
          completed: completedTasks.includes('use_flashcards'),
          claimed: claimedTasks.includes('use_flashcards')
        },
        {
          id: 'start_pomodoro',
          completed: completedTasks.includes('start_pomodoro'),
          claimed: claimedTasks.includes('start_pomodoro')
        },
        {
          id: 'start_journey',
          completed: isMetaTaskCompleted,
          claimed: claimedTasks.includes('start_journey')
        }
      ];
    } catch (error) {
      console.error('Error fetching onboarding tasks:', error);
      return [];
    }
  };
  
  // Generic helper function to check table for user items
  const checkTableForUserItems = async (tableName, userId, columnName = 'uid') => {
    try {
      const { count, error } = await supabase
        .from(tableName)
        .select('id', { count: 'exact', head: true })
        .eq(columnName, userId);
        
      return (!error && count && count > 0);
    } catch (error) {
      console.error(`Error checking ${tableName}:`, error);
      return false;
    }
  };

  // Update the useEffect to use the moved functions
  useEffect(() => {
    const checkInitialUnclaimedTasks = async () => {
      if (user?.id) {
        await checkUnclaimedTasks();
        
        // Set up interval to periodically refresh
        const interval = setInterval(checkUnclaimedTasks, 60000); // Check every minute
        
        return () => clearInterval(interval);
      }
    };
    
    checkInitialUnclaimedTasks();
  }, [user]);

  if (userLoading || checkingTasks) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gray-100 ">
        <div className="animate-pulse w-12 h-12 border-4 border-blue-500 border-t-transparent rounded-full animate-spin"></div>
      </div>
    );
  }

  if (!user) {
    return null; // Will redirect to login
  }

  // After fetchTasks function, add this code to pass along to the components
  const onTasksUpdate = (tabName, unclaimedCount) => {
    console.log(`Task update from ${tabName}, setting unclaimed count to:`, typeof unclaimedCount === 'number' ? unclaimedCount : 'recounting');
    
    if (typeof unclaimedCount === 'number') {
      // If a specific count was provided, use it
      setUnclaimedCounts(prev => ({
        ...prev,
        [tabName]: unclaimedCount
      }));
    } else {
      // Otherwise, do a full refresh of counts
      refreshTaskCounts();
    }
  };

  // After the useEffects, add a function to refresh the counts
  const refreshTaskCounts = async () => {
    if (user?.id) {
      console.log('Refreshing all task counts');
      try {
        // Get today's date for daily tasks
        const today = new Date().toISOString().split('T')[0];
        
        // Get start and end of current week for weekly tasks
        const now = new Date();
        const startOfWeek = new Date(now);
        startOfWeek.setDate(now.getDate() - now.getDay()); // Set to Sunday
        startOfWeek.setHours(0, 0, 0, 0);
        
        const endOfWeek = new Date(startOfWeek);
        endOfWeek.setDate(startOfWeek.getDate() + 6); // Set to Saturday
        endOfWeek.setHours(23, 59, 59, 999);
        
        const weekStart = startOfWeek.toISOString().split('T')[0];
        const weekEnd = endOfWeek.toISOString().split('T')[0];
        const weekId = `${weekStart}_${weekEnd}`;
        
        // Fetch fresh user profile with task data
        const { data: profile, error } = await supabase
          .from('profiles')
          .select('claimed_tasks, daily_claimed_tasks, weekly_claimed_tasks, daily_activity, pomodoro_sessions')
          .eq('id', user.id)
          .single();
          
        if (error) {
          console.error('Error fetching user profile:', error);
          return;
        }
        
        // Calculate unclaimed daily tasks
        let dailyUnclaimedCount = 0;
        const todaysDailyTasks = await fetchDailyTasks(user.id, profile, today);
        
        if (Array.isArray(todaysDailyTasks)) {
          const unclaimedDailyTasks = todaysDailyTasks.filter(task => 
            task.completed && !task.claimed
          );
          dailyUnclaimedCount = unclaimedDailyTasks.length;
          console.log('Unclaimed daily tasks:', unclaimedDailyTasks.map(t => t.id));
        }
        
        // Calculate unclaimed weekly tasks
        let weeklyUnclaimedCount = 0;
        const weeklyTasks = await fetchWeeklyTasks(user.id, profile, weekStart, weekEnd, weekId);
        
        if (Array.isArray(weeklyTasks)) {
          const unclaimedWeeklyTasks = weeklyTasks.filter(task => 
            task.completed && !task.claimed
          );
          weeklyUnclaimedCount = unclaimedWeeklyTasks.length;
          console.log('Unclaimed weekly tasks:', unclaimedWeeklyTasks.map(t => t.id));
        }
        
        // Calculate unclaimed onboarding tasks
        let onboardingUnclaimedCount = 0;
        const onboardingTasks = await fetchOnboardingTasks(user.id, profile);
        
        if (Array.isArray(onboardingTasks)) {
          const unclaimedOnboardingTasks = onboardingTasks.filter(task => 
            task.completed && !task.claimed
          );
          onboardingUnclaimedCount = unclaimedOnboardingTasks.length;
          console.log('Unclaimed onboarding tasks:', unclaimedOnboardingTasks.map(t => t.id));
        }
        
        console.log('Setting unclaimed counts:', {
          daily: dailyUnclaimedCount,
          weekly: weeklyUnclaimedCount,
          onboarding: onboardingUnclaimedCount
        });
        
        setUnclaimedCounts({
          daily: dailyUnclaimedCount,
          weekly: weeklyUnclaimedCount,
          onboarding: onboardingUnclaimedCount
        });
      } catch (error) {
        console.error('Error checking unclaimed tasks:', error);
      }
    }
  };

  return (
    <div className="min-h-screen  py-12 px-4 sm:px-6 lg:px-8">
        <a onClick={() => router.back()} href="/dashboard" className="flex items-center gap-2 cursor-pointer">
          <FaArrowLeft  /> 
          <p >Dashboard</p>
        </a>
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.5 }}
        className="max-w-4xl mx-auto"
      >
        <div className="text-center mb-10">
          <h1 className="text-3xl font-extrabold text-gray-900  sm:text-4xl">
            Learning Tasks
          </h1>
          <p className="mt-3 max-w-2xl mx-auto text-xl text-gray-500  sm:mt-4">
            Complete tasks to earn XP and make the most of your learning experience.
          </p>
        </div>

        {/* Tab navigation */}
        <div className="mb-8 flex justify-center">
          <div className="bg-white rounded-lg p-1 flex">
                        {/* Only show Learning Journey button if not all tasks are completed */}
                        {!allLearningTasksCompleted && (
              <button
                className={`px-4 py-2 rounded-md font-medium transition-colors ml-2 relative ${
                  activeTab === 'onboarding'
                    ? 'bg-blue-500 text-white'
                    : 'text-gray-700 hover:bg-gray-100'
                }`}
                onClick={() => setActiveTab('onboarding')}
              >
                <div className="flex items-center">
                  <FaTrophy className="mr-2" />
                  Learning Journey
                  {unclaimedCounts.onboarding > 0 && (
                    <span className="ml-2 bg-green-500 text-white text-xs font-bold px-2 py-0.5 rounded-full">
                      {unclaimedCounts.onboarding}
                    </span>
                  )}
                </div>
              </button>
            )}
            <button
              className={`px-4 py-2 rounded-md font-medium transition-colors relative ${
                activeTab === 'daily'
                  ? 'bg-blue-500 text-white'
                    : 'text-gray-700 hover:bg-gray-100'
              }`}
              onClick={() => setActiveTab('daily')}
            >
              <div className="flex items-center">
                <FaCalendarDay className="mr-2" />
                Daily Tasks
                {unclaimedCounts.daily > 0 && (
                  <span className="ml-2 bg-green-500 text-white text-xs font-bold px-2 py-0.5 rounded-full">
                    {unclaimedCounts.daily}
                  </span>
                )}
              </div>
            </button>
            
            <button
              className={`px-4 py-2 rounded-md font-medium transition-colors ml-2 relative ${
                activeTab === 'weekly'
                  ? 'bg-blue-500 text-white'
                  : 'text-gray-700 hover:bg-gray-100'
              }`}
              onClick={() => setActiveTab('weekly')}
            >
              <div className="flex items-center">
                <FaCalendarWeek className="mr-2" />
                Weekly Tasks
                {unclaimedCounts.weekly > 0 && (
                  <span className="ml-2 bg-green-500 text-white text-xs font-bold px-2 py-0.5 rounded-full">
                    {unclaimedCounts.weekly}
                  </span>
                )}
              </div>
            </button>
            

          </div>
        </div>

        {/* Tab content */}
        <div className="bg-white shadow-xl rounded-xl overflow-hidden">
          <div className="px-6 py-8 sm:p-10">
            {activeTab === 'daily' && (
              <DailyTasks 
                onTaskUpdate={(tabName, count) => {
                  console.log(`Daily task update - ${tabName}: ${count}`);
                  onTasksUpdate(tabName, count);
                }} 
              />
            )}
            {activeTab === 'weekly' && (
              <WeeklyTasks 
                onTaskUpdate={(tabName, count) => {
                  console.log(`Weekly task update - ${tabName}: ${count}`);
                  onTasksUpdate(tabName, count);
                }} 
              />
            )}
            {activeTab === 'onboarding' && (
              <NewUserTasks 
                onTaskUpdate={(tabName, count) => {
                  console.log(`Onboarding task update - ${tabName}: ${count}`);
                  onTasksUpdate(tabName, count);
                }} 
              />
            )}
          </div>
        </div>
      </motion.div>
    </div>
  );
} 