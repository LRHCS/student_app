"use client";
import Link from "next/link";
import Image from "next/image";
import { RiFocus2Line, RiSearchLine, RiTimeLine } from "../config/icons";
import { CiMenuBurger } from "react-icons/ci";
import { RxCross1 } from "react-icons/rx";

import { useDarkMode } from '../contexts/DarkModeContext';
import { useUser } from '../contexts/UserContext';
import { useState, useEffect, useRef } from 'react';
import { createClientComponentClient } from '@supabase/auth-helpers-nextjs';
import SharedItemsMenu from './SharedItemsMenu';
import { FaTasks } from "react-icons/fa";
import { FiUsers, FiShare2 } from "react-icons/fi";
import { calculateLevel, getLevelProgress} from '../utils/xpTracker';
import toast from 'react-hot-toast';
import { RiAwardLine, RiTaskLine, RiUserLine } from "react-icons/ri";
import FriendsModal from './FriendsModal';

// Task XP values map for all task types
const TASK_XP_VALUES = {
  // Daily tasks
  create_note: 15,
  create_summary: 20,
  create_practice_question: 20,
  finish_assignment: 25,
  use_flashcards: 20,
  use_practice_questions: 20,
  complete_pomodoro: 30,
  
  // Weekly tasks
  practice_exams: 75,
  review_flashcards: 60,
  complete_assignments: 90,
  
  // Onboarding tasks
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

// Get color for level indicator based on level
const getLevelColor = (level) => {
  if (level >= 100) return 'bg-yellow-500 text-white';
  if (level >= 80) return 'bg-orange-500 text-white';
  if (level >= 60) return 'bg-red-500 text-white';
  if (level >= 40) return 'bg-purple-500 text-white';
  if (level >= 20) return 'bg-indigo-500 text-white';
  if (level >= 10) return 'bg-blue-500 text-white';
  if (level >= 5) return 'bg-green-500 text-white';
  return 'bg-gray-500 text-white';
};

const Header = () => {
  const { user } = useUser();
  const { isDarkMode, toggleDarkMode } = useDarkMode();
  const [showDropdown, setShowDropdown] = useState(false);
  const [showMobileMenu, setShowMobileMenu] = useState(false);
  const [sharingUsers, setSharingUsers] = useState([]);
  const [loading, setLoading] = useState(false);
  const dropdownRef = useRef(null);
  const dropdownButtonRef = useRef(null);
  const mobileMenuRef = useRef(null);
  const supabase = createClientComponentClient();
  
  // Update state to only track unclaimed tasks
  const [unclaimedTasks, setUnclaimedTasks] = useState(0);
  const [unclaimedXP, setUnclaimedXP] = useState(0);
  
  // Add state for daily tasks progress
  const [dailyTasksProgress, setDailyTasksProgress] = useState(0);
  
  // Add state for tasks completion streak
  const [tasksStreak, setTasksStreak] = useState(0);
  const [isTaskStreakMaintained, setIsTaskStreakMaintained] = useState(false);
  
  // Add state for daily claimed tasks and task count
  const [dailyClaimedTasks, setDailyClaimedTasks] = useState([]);
  const [dailyTaskCount, setDailyTaskCount] = useState(7);
  
  // Search state
  const [showSearch, setShowSearch] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [searchResults, setSearchResults] = useState({
    lessons: [],
    courses: [],
    topics: [],
    exams: []
  });
  // New state for recent items
  const [recentItems, setRecentItems] = useState({
    lessons: [],
    courses: [],
    topics: [],
    exams: []
  });
  const [isSearching, setIsSearching] = useState(false);
  const [loadingRecent, setLoadingRecent] = useState(false);
  const searchRef = useRef(null);

  // Add keyboard shortcut for search
  useEffect(() => {
    const handleKeyDown = (e) => {
      // Check for Ctrl+K or Cmd+K (for Mac)
      if ((e.ctrlKey || e.metaKey) && e.key === 'k') {
        e.preventDefault();
        toggleSearch();
      }
      
      // Close search modal with Escape key
      if (e.key === 'Escape' && showSearch) {
        e.preventDefault();
        setShowSearch(false);
      }
    };

    document.addEventListener('keydown', handleKeyDown);
    return () => document.removeEventListener('keydown', handleKeyDown);
  }, [showSearch]);  // Add showSearch to dependency array

  const [userXP, setUserXP] = useState(0);
  const [userLevel, setUserLevel] = useState(1);
  const [xpProgress, setXpProgress] = useState({ 
    currentLevel: 1, 
    xpInCurrentLevel: 0, 
    xpRequiredForNextLevel: 100,
    progressPercent: 0
  });
  const [allTasksCompleted, setAllTasksCompleted] = useState(false);
  const [streak, setStreak] = useState(0);
  const [isStreakMaintained, setIsStreakMaintained] = useState(false);

  // Add state to track previously completed tasks
  const [previousTaskState, setPreviousTaskState] = useState({
    noteCount: 0,
    assignmentCount: 0,
    flashcardUsage: 0
  });

  // Add state for shared items modal
  const [showSharedItemsModal, setShowSharedItemsModal] = useState(false);
  
  // Add state for friends modal
  const [showFriendsModal, setShowFriendsModal] = useState(false);

  const SunIcon = () => (
    <svg className="w-5 h-5" fill="currentColor" viewBox="0 0 20 20">
      <path d="M10 2a1 1 0 011 1v1a1 1 0 11-2 0V3a1 1 0 011-1zm4 8a4 4 0 11-8 0 4 4 0 018 0zm-.464 4.95l.707.707a1 1 0 001.414-1.414l-.707-.707a1 1 0 00-1.414 1.414zm2.12-10.607a1 1 0 010 1.414l-.706.707a1 1 0 11-1.414-1.414l.707-.707a1 1 0 011.414 0zM17 11a1 1 0 100-2h-1a1 1 0 100 2h1zm-7 4a1 1 0 011 1v1a1 1 0 11-2 0v-1a1 1 0 011-1zM5.05 6.464A1 1 0 106.465 5.05l-.708-.707a1 1 0 00-1.414 1.414l.707.707zm1.414 8.486l-.707.707a1 1 0 01-1.414-1.414l.707-.707a1 1 0 011.414 1.414zM4 11a1 1 0 100-2H3a1 1 0 000 2h1z" />
    </svg>
  );

  const MoonIcon = () => (
    <svg className="w-5 h-5" fill="currentColor" viewBox="0 0 20 20">
      <path d="M17.293 13.293A8 8 0 016.707 2.707a8.001 8.001 0 1010.586 10.586z" />
    </svg>
  );

  // Close dropdown when clicking outside
  useEffect(() => {
    const handleClickOutside = (event) => {
      if (
        dropdownRef.current && 
        !dropdownRef.current.contains(event.target) && 
        dropdownButtonRef.current && 
        !dropdownButtonRef.current.contains(event.target)
      ) {
        setShowDropdown(false);
      }
    };

    document.addEventListener('mousedown', handleClickOutside);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
    };
  }, []);

  // Fetch users who have shared items with the current user
  useEffect(() => {
    const fetchSharingUsers = async () => {
      if (!user?.id || !showDropdown) return;
      
      setLoading(true);
      try {
        // Get users who have shared exams with current user
        const { data: sharedExamsUsers, error: examsError } = await supabase
          .from('exams')
          .select(`uid`)
          .neq('uid', user.id)
          .contains('shared_list', [user.id]);
        
        if (examsError) throw examsError;
        
        // Get users who have shared lessons with current user
        const { data: sharedLessonsUsers, error: lessonsError } = await supabase
          .from('lessons')
          .select(`uid`)
          .neq('uid', user.id)
          .contains('shared_list', [user.id]);
        
        if (lessonsError) throw lessonsError;
        
        // Combine and deduplicate user IDs
        const allUserIds = [
          ...(sharedExamsUsers || []).map(item => item.uid),
          ...(sharedLessonsUsers || []).map(item => item.uid)
        ];
        
        const uniqueUserIds = [...new Set(allUserIds)];
        
        if (uniqueUserIds.length > 0) {
          // Fetch user details
          const { data: userData, error: userError } = await supabase
            .from('profiles')
            .select('*')
            .in('id', uniqueUserIds);
          
          if (userError) throw userError;
          
          setSharingUsers(userData || []);
        } else {
          setSharingUsers([]);
        }
      } catch (error) {
        console.error('Error fetching sharing users:', error);
      } finally {
        setLoading(false);
      }
    };
    
    fetchSharingUsers();
  }, [user?.id, showDropdown, supabase]);

  // Function to calculate streak from pomodoro_sessions
  const calculateStreak = (pomodoroSessions) => {
    pomodoroSessions = pomodoroSessions || {};
    
    // Get today's date
    const today = new Date();
    const todayStr = today.toISOString().split('T')[0];
    
    // Get yesterday's date
    const yesterday = new Date(today);
    yesterday.setDate(yesterday.getDate() - 1);
    const yesterdayStr = yesterday.toISOString().split('T')[0];
    
    // Check if there's activity today
    const hasTodayActivity = pomodoroSessions[todayStr] && pomodoroSessions[todayStr].count > 0;
    // Check if there's activity yesterday
    const hasYesterdayActivity = pomodoroSessions[yesterdayStr] && pomodoroSessions[yesterdayStr].count > 0;
    
    // If there's activity today, start counting from today
    // If no activity today but activity yesterday, start counting from yesterday
    let startDate = hasTodayActivity ? today : (hasYesterdayActivity ? yesterday : null);
    
    // If no activity in the last 2 days, no streak
    if (!startDate) {
      return 0;
    }
    
    // Count consecutive days with activity
    let currentStreak = 0;
    let date = new Date(startDate);
    
    while (true) {
      const dateStr = date.toISOString().split('T')[0];
      if (pomodoroSessions[dateStr] && pomodoroSessions[dateStr].count > 0) {
        currentStreak++;
        // Move to previous day
        date.setDate(date.getDate() - 1);
      } else {
        break;
      }
    }
    
    return currentStreak;
  };

  // Add a new function to check if streak is from yesterday
  const isStreakFromYesterday = (pomodoroSessions) => {
    if (!pomodoroSessions) return false;
    
    const today = new Date();
    const todayStr = today.toISOString().split('T')[0];
    
    // Check if there's activity today
    return !(pomodoroSessions[todayStr] && pomodoroSessions[todayStr].count > 0);
  };

  // Fetch user XP when dropdown is opened
  useEffect(() => {
    const fetchUserXP = async () => {
      if (!user?.id) return;
      
      try {
        const { data, error } = await supabase
          .from('profiles')
          .select('xp, claimed_tasks, pomodoro_sessions')
          .eq('id', user.id)
          .single();
        
        if (error) throw error;
        
        const xp = data?.xp || 0;
        setUserXP(xp);
        
        const level = calculateLevel(xp);
        setUserLevel(level);
        
        // Calculate XP progress
        const progress = getLevelProgress(xp);
        setXpProgress(progress);

        // Check if all tasks are completed
        const claimedTasks = data?.claimed_tasks || [];
        // Basic tasks without the meta task
        const BASIC_TASK_COUNT = 8;
        setAllTasksCompleted(claimedTasks.length >= BASIC_TASK_COUNT);
        
        // Calculate streak from pomodoro_sessions
        const pomodoroSessions = data?.pomodoro_sessions || {};
        const currentStreak = calculateStreak(pomodoroSessions);
        setStreak(currentStreak);
        setIsStreakMaintained(isStreakFromYesterday(pomodoroSessions));
      } catch (error) {
        console.error('Error fetching user XP:', error);
      }
    };
    
    fetchUserXP();
  }, [user?.id, supabase]);

  // Set up Supabase real-time subscription for profile updates
  useEffect(() => {
    if (!user?.id) return;

    // Subscribe to changes in the profiles table for the current user
    const subscription = supabase
      .channel('profile-updates')
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'profiles',
          filter: `id=eq.${user.id}`
        },
        (payload) => {
          // Check if flashcard usage or learning time increased
          const today = new Date().toISOString().split('T')[0];
          const oldFlashcardUsage = payload.old_record?.daily_activity?.[today]?.flashcard_usage || 0;
          const newFlashcardUsage = payload.new_record?.daily_activity?.[today]?.flashcard_usage || 0;
          const oldLearningTime = payload.old_record?.daily_activity?.[today]?.learning_time || 0;
          const newLearningTime = payload.new_record?.daily_activity?.[today]?.learning_time || 0;
          
          // Check if pomodoro_sessions changed
          const oldPomodoroSessions = payload.old_record?.pomodoro_sessions || {};
          const newPomodoroSessions = payload.new_record?.pomodoro_sessions || {};
          
          // Recalculate streak if pomodoro_sessions changed
          if (JSON.stringify(oldPomodoroSessions) !== JSON.stringify(newPomodoroSessions)) {
            const newStreak = calculateStreak(newPomodoroSessions);
            setStreak(newStreak);
            setIsStreakMaintained(isStreakFromYesterday(newPomodoroSessions));
          }
          
          // Only show notification if either activity increased and task isn't claimed
          const dailyClaimedTasks = (payload.new_record?.daily_claimed_tasks || {})[today] || [];
          if (!dailyClaimedTasks.includes('use_flashcards')) {
            if (newFlashcardUsage > oldFlashcardUsage) {
              toast.success('Learning activity completed! +20 XP available to claim', {
                duration: 4000,
                icon: '🎯',
                position: 'bottom-right'
              });
            } else if (newLearningTime > oldLearningTime) {
              toast.success('Study session completed! +20 XP available to claim', {
                duration: 4000,
                icon: '📚',
                position: 'bottom-right'
              });
            }
          }
          fetchTasksData();
        }
      )
      .subscribe();

    // Subscribe to changes in lessons table for the current user
    const lessonsSubscription = supabase
      .channel('lessons-updates')
      .on(
        'postgres_changes',
        {
          event: 'INSERT',
          schema: 'public',
          table: 'lessons',
          filter: `uid=eq.${user.id}`
        },
        async () => {
          // Check if task is already claimed before showing notification
          const today = new Date().toISOString().split('T')[0];
          const { data } = await supabase
            .from('profiles')
            .select('daily_claimed_tasks')
            .eq('id', user.id)
            .single();
          
          const dailyClaimedTasks = (data?.daily_claimed_tasks || {})[today] || [];
          if (!dailyClaimedTasks.includes('create_note')) {
            toast.success('New note created! +15 XP available to claim', {
              duration: 4000,
              icon: '📝',
              position: 'bottom-right'
            });
          }
          fetchTasksData();
        }
      )
      .subscribe();

    // Subscribe to changes in assignments table for the current user
    const assignmentsSubscription = supabase
      .channel('assignments-updates')
      .on(
        'postgres_changes',
        {
          event: 'UPDATE',
          schema: 'public',
          table: 'assignments',
          filter: `uid=eq.${user.id} AND status=eq.2`
        },
        async () => {
          // Check if task is already claimed before showing notification
          const today = new Date().toISOString().split('T')[0];
          const { data } = await supabase
            .from('profiles')
            .select('daily_claimed_tasks')
            .eq('id', user.id)
            .single();
          
          const dailyClaimedTasks = (data?.daily_claimed_tasks || {})[today] || [];
          if (!dailyClaimedTasks.includes('finish_assignment')) {
            toast.success('Assignment completed! +25 XP available to claim', {
              duration: 4000,
              icon: '✅',
              position: 'bottom-right'
            });
          }
          fetchTasksData();
        }
      )
      .subscribe();

    // Initial fetch
    fetchTasksData();

    // Cleanup subscriptions
    return () => {
      subscription.unsubscribe();
      lessonsSubscription.unsubscribe();
      assignmentsSubscription.unsubscribe();
    };
  }, [user?.id]);

  // Add fetchTasksData function outside useEffect so it can be called from multiple places
  const fetchTasksData = async () => {
    if (!user?.id) return;
    
    try {
      // Get today's date in ISO format (YYYY-MM-DD)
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
      
      // Get user's daily claimed tasks, weekly claimed tasks, and onboarding tasks
      const { data, error } = await supabase
        .from('profiles')
        .select('daily_claimed_tasks, daily_activity, weekly_claimed_tasks, claimed_tasks')
        .eq('id', user.id)
        .single();
      
      if (error) throw error;
      
      // Safely access tasks with proper null checks
      const dailyClaimedTasks = data?.daily_claimed_tasks && data?.daily_claimed_tasks[today] ? data.daily_claimed_tasks[today] : [];
      const weeklyClaimedTasks = data?.weekly_claimed_tasks && data?.weekly_claimed_tasks[weekId] ? data.weekly_claimed_tasks[weekId] : [];
      const onboardingClaimedTasks = data?.claimed_tasks || [];
      
      setDailyClaimedTasks(dailyClaimedTasks);
      
      let unclaimedTasksCount = 0;
      let totalUnclaimedXP = 0;
      
      // Calculate daily tasks progress (fixed at 7 total tasks)
      const dailyTaskCount = 7;
      setDailyTaskCount(dailyTaskCount);
      const dailyProgress = Math.round((dailyClaimedTasks.length / dailyTaskCount) * 100);
      setDailyTasksProgress(dailyProgress);
      
      // Calculate tasks completion streak
      calculateTasksStreak();
      
      // Check for notes created today (daily task)
      const { count: noteCount } = await supabase
        .from('lessons')
        .select('id', { count: 'exact', head: true })
        .eq('uid', user.id)
        .gte('updated_at', `${today}T00:00:00`)
        .lt('updated_at', `${today}T23:59:59`);

      if (noteCount > 0 && !dailyClaimedTasks.includes('create_note')) {
        unclaimedTasksCount++;
        totalUnclaimedXP += TASK_XP_VALUES.create_note;
      }

      // Check for assignments completed today (daily task)
      const { count: assignmentCount } = await supabase
        .from('assignments')
        .select('id', { count: 'exact', head: true })
        .eq('uid', user.id)
        .eq('status', 2)
        .gte('updated_at', `${today}T00:00:00`)
        .lt('updated_at', `${today}T23:59:59`);

      if (assignmentCount > 0 && !dailyClaimedTasks.includes('finish_assignment')) {
        unclaimedTasksCount++;
        totalUnclaimedXP += TASK_XP_VALUES.finish_assignment;
      }

      // Check for summaries created today (daily task)
      const { count: summaryCount } = await supabase
        .from('lessons')
        .select('id', { count: 'exact', head: true })
        .eq('uid', user.id)
        .not('summary', 'is', null)
        .not('summary', 'eq', '')
        .gte('last_summary_update', `${today}T00:00:00`)
        .lt('last_summary_update', `${today}T23:59:59`);

      if (summaryCount > 0 && !dailyClaimedTasks.includes('create_summary')) {
        unclaimedTasksCount++;
        totalUnclaimedXP += TASK_XP_VALUES.create_summary;
      }

      // Check for practice questions created today (daily task)
      const { count: practiceQuestionCount } = await supabase
        .from('lessons')
        .select('id', { count: 'exact', head: true })
        .eq('uid', user.id)
        .gte('last_practice_questions_update', `${today}T00:00:00`)
        .lt('last_practice_questions_update', `${today}T23:59:59`);

      if (practiceQuestionCount > 0 && !dailyClaimedTasks.includes('create_practice_question')) {
        unclaimedTasksCount++;
        totalUnclaimedXP += TASK_XP_VALUES.create_practice_question;
      }

      // Check for learning activities (flashcards and practice questions)
      // Track if learning activity has been found for today
      let flashcardsUsed = false;
      let practiceQuestionsUsed = false;
      
      // Check if learning_activity task has already been claimed today
      const flashcardsClaimed = dailyClaimedTasks.includes('use_flashcards');
      const practiceQuestionsClaimed = dailyClaimedTasks.includes('use_practice_questions');

      if (!flashcardsClaimed || !practiceQuestionsClaimed) {
        // 1. Check for flashcard usage in profile's daily_activity
        if (data?.daily_activity) {
          const dailyActivity = data.daily_activity || {};
          if (dailyActivity[today]?.flashcard_usage > 0) {
            if (!flashcardsClaimed) {
              flashcardsUsed = true;
          unclaimedTasksCount++;
              totalUnclaimedXP += TASK_XP_VALUES.use_flashcards;
          }
            if (!practiceQuestionsClaimed) {
              practiceQuestionsUsed = true;
              unclaimedTasksCount++;
              totalUnclaimedXP += TASK_XP_VALUES.use_practice_questions;
            }
          }
        }
      }

      // Check for pomodoro sessions (daily task)
      const { data: pomodoroData, error: pomodoroError } = await supabase
        .from('profiles')
        .select('pomodoro_sessions')
        .eq('id', user.id)
        .single();

      if (!pomodoroError && pomodoroData && pomodoroData.pomodoro_sessions) {
        try {
          // Safely access today's sessions with a default empty object
          const todaysSessions = pomodoroData.pomodoro_sessions[today] || {};
          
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
          
          // Only count the pomodoro task as completed if there's at least one session AND at least 30 minutes total
          if (todaysSessions.count > 0 && totalMinutes >= 30 && !dailyClaimedTasks.includes('complete_pomodoro')) {
            unclaimedTasksCount++;
            totalUnclaimedXP += TASK_XP_VALUES.complete_pomodoro;
          }
        } catch (error) {
          console.error('Error processing pomodoro sessions:', error);
        }
      }

      // Check for weekly tasks completion
      // Practice exams
          const { data: examsData, error: examsError } = await supabase
            .from('exams')
        .select('id, practice_exam_count, updated_at')
            .eq('uid', user.id)
        .gte('updated_at', `${weekStart}T00:00:00`)
        .lte('updated_at', `${weekEnd}T23:59:59`);
            
          if (!examsError && examsData && examsData.length > 0) {
        // Count practice exams completed this week
        let weeklyPracticeExamCount = 0;
        
        examsData.forEach(exam => {
          // Only count if practice_exam_count exists and is a number
          if (exam.practice_exam_count && typeof exam.practice_exam_count === 'number') {
            weeklyPracticeExamCount += exam.practice_exam_count;
          }
        });
        
        // If at least 2 practice exams completed and not claimed
        if (weeklyPracticeExamCount >= 2 && !weeklyClaimedTasks.includes('practice_exams')) {
              unclaimedTasksCount++;
          totalUnclaimedXP += TASK_XP_VALUES.practice_exams;
            }
          }

      // Weekly flashcard review (150+)
      if (data?.daily_activity) {
        let weeklyFlashcardCount = 0;
        
        // Sum up flashcard usage for each day of the current week
        for (let d = new Date(weekStart); d <= new Date(weekEnd); d.setDate(d.getDate() + 1)) {
          const dateStr = d.toISOString().split('T')[0];
          weeklyFlashcardCount += (data.daily_activity[dateStr]?.flashcard_usage || 0);
        }
        
        if (weeklyFlashcardCount >= 150 && !weeklyClaimedTasks.includes('review_flashcards')) {
          unclaimedTasksCount++;
          totalUnclaimedXP += TASK_XP_VALUES.review_flashcards;
        }
      }

      // Weekly assignments (3+)
      const { count: weeklyAssignmentCount, error: weeklyAssignmentError } = await supabase
        .from('assignments')
        .select('id', { count: 'exact', head: true })
        .eq('uid', user.id)
        .eq('status', 2) // Completed status
        .gte('updated_at', `${weekStart}T00:00:00`)
        .lte('updated_at', `${weekEnd}T23:59:59`);
      
      if (!weeklyAssignmentError && weeklyAssignmentCount >= 3 && !weeklyClaimedTasks.includes('complete_assignments')) {
        unclaimedTasksCount++;
        totalUnclaimedXP += TASK_XP_VALUES.complete_assignments;
      }
      
      // Check for new user / onboarding tasks if not already claimed
      // Track all onboarding tasks (completed but not claimed)
      const onboardingCompletedUnclaimed = [];

      // Course creation task
      if (!onboardingClaimedTasks.includes('create_course')) {
        const { count: courseCount } = await supabase
          .from('courses')
          .select('id', { count: 'exact', head: true })
          .eq('uid', user.id);
          
        if (courseCount > 0) {
          unclaimedTasksCount++;
          totalUnclaimedXP += TASK_XP_VALUES.create_course;
          onboardingCompletedUnclaimed.push('create_course');
        }
      }
      
      // Only check for remaining onboarding tasks if not too many unclaimed tasks already
      if (unclaimedTasksCount < 10) {
        // Topic creation task
        if (!onboardingClaimedTasks.includes('create_topic')) {
          const { count: topicCount } = await supabase
            .from('topics')
            .select('id', { count: 'exact', head: true })
            .eq('uid', user.id);
            
          if (topicCount > 0) {
            unclaimedTasksCount++;
            totalUnclaimedXP += TASK_XP_VALUES.create_topic;
            onboardingCompletedUnclaimed.push('create_topic');
          }
        }
        
        // Lesson creation task
        if (!onboardingClaimedTasks.includes('create_lesson')) {
          const { count: lessonCount } = await supabase
            .from('lessons')
            .select('id', { count: 'exact', head: true })
            .eq('uid', user.id);
            
          if (lessonCount > 0) {
            unclaimedTasksCount++;
            totalUnclaimedXP += TASK_XP_VALUES.create_lesson;
            onboardingCompletedUnclaimed.push('create_lesson');
          }
        }

        // Notes in lessons task
        if (!onboardingClaimedTasks.includes('take_notes')) {
          const { count: notesCount } = await supabase
            .from('lessons')
            .select('id', { count: 'exact', head: true })
            .eq('uid', user.id);
          
          if (notesCount > 0) {
            unclaimedTasksCount++;
            totalUnclaimedXP += TASK_XP_VALUES.take_notes;
            onboardingCompletedUnclaimed.push('take_notes');
          }
        }

        // Practice questions task
        if (!onboardingClaimedTasks.includes('add_practice')) {
          const { count: practiceCount } = await supabase
            .from('lessons')
            .select('id', { count: 'exact', head: true })
            .eq('uid', user.id)
            .not('practice_question', 'is', null);
            
          if (practiceCount > 0) {
            unclaimedTasksCount++;
            totalUnclaimedXP += TASK_XP_VALUES.add_practice;
            onboardingCompletedUnclaimed.push('add_practice');
          }
        }

        // Exam/assignment creation task
        if (!onboardingClaimedTasks.includes('create_exam')) {
          const { count: examCount } = await supabase
            .from('exams')
            .select('id', { count: 'exact', head: true })
            .eq('uid', user.id);
          
          const { count: assignmentCount } = await supabase
            .from('assignments')
            .select('id', { count: 'exact', head: true })
            .eq('uid', user.id);
            
          if (examCount > 0 || assignmentCount > 0) {
              unclaimedTasksCount++;
            totalUnclaimedXP += TASK_XP_VALUES.create_exam;
            onboardingCompletedUnclaimed.push('create_exam');
          }
        }

        // Flashcard usage task
        if (!onboardingClaimedTasks.includes('use_flashcards')) {
          // Enhanced check for flashcard usage - check multiple sources
          // 1. Check profile's flashcard_usage counter
          let flashcardsUsed = (data?.flashcard_usage || 0) > 0;
          
          if (!flashcardsUsed) {
            // 2. Check daily_activity for flashcard usage
            if (data?.daily_activity) {
              const dailyActivityKeys = Object.keys(data.daily_activity);
              for (const dateKey of dailyActivityKeys) {
                if ((data.daily_activity[dateKey]?.flashcard_usage || 0) > 0) {
                  flashcardsUsed = true;
                  break;
            }
          }
        }
      }

          if (!flashcardsUsed) {
            // 3. Check exams table for flashcard interactions
            const { data: examsData, error: examsError } = await supabase
              .from('exams')
              .select('flashcards')
              .eq('uid', user.id)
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
          
          if (!flashcardsUsed) {
            // 4. Check lessons table for flashcard usage
            const { data: lessonsData, error: lessonsError } = await supabase
              .from('lessons')
              .select('flashcards')
              .eq('uid', user.id)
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
          
          if (flashcardsUsed) {
            unclaimedTasksCount++;
            totalUnclaimedXP += TASK_XP_VALUES.use_flashcards;
            onboardingCompletedUnclaimed.push('use_flashcards');
            console.log("Flashcard usage detected - task is complete!");
          }
        }

        // Pomodoro sessions task
        if (!onboardingClaimedTasks.includes('start_pomodoro')) {
          const { data: pomodoro } = await supabase
        .from('profiles')
        .select('pomodoro_sessions')
        .eq('id', user.id)
        .single();

          if (pomodoro?.pomodoro_sessions && 
              ((Array.isArray(pomodoro.pomodoro_sessions) && pomodoro.pomodoro_sessions.length > 0) || 
               (typeof pomodoro.pomodoro_sessions === 'object' && Object.keys(pomodoro.pomodoro_sessions).length > 0))) {
            unclaimedTasksCount++;
            totalUnclaimedXP += TASK_XP_VALUES.start_pomodoro;
            onboardingCompletedUnclaimed.push('start_pomodoro');
          }
        }
        
        // Check for start_journey meta task - this is completed when all basic onboarding tasks are done
        if (!onboardingClaimedTasks.includes('start_journey')) {
          // Define the required onboarding tasks to complete the journey
          const REQUIRED_TASKS = [
            'create_course',
            'create_topic',
            'create_lesson',
            'take_notes',
            'add_practice',
            'create_exam',
            'use_flashcards',
            'start_pomodoro'
          ];
          
          // Combine claimed tasks and completed-but-unclaimed tasks to check journey completion
          const allCompletedTasks = [...onboardingClaimedTasks, ...onboardingCompletedUnclaimed];
          // Remove duplicates
          const uniqueCompletedTasks = [...new Set(allCompletedTasks)];
          
          // Check if all required tasks are completed (claimed or unclaimed)
          const allRequiredTasksCompleted = REQUIRED_TASKS.every(taskId => 
            uniqueCompletedTasks.includes(taskId)
          );
          
          if (allRequiredTasksCompleted) {
              unclaimedTasksCount++;
            totalUnclaimedXP += TASK_XP_VALUES.start_journey;
            console.log("Learning journey task is complete and unclaimed!");
            }
          }
        }
      
      setUnclaimedTasks(unclaimedTasksCount);
      setUnclaimedXP(totalUnclaimedXP);
    } catch (error) {
      console.error('Error fetching tasks data:', error);
      toast.error('Failed to update task status');
    }
  };

  // Add function to calculate tasks completion streak
  const calculateTasksStreak = async () => {
    if (!user?.id) return;
    
    try {
      const { data, error } = await supabase
        .from('profiles')
        .select('daily_claimed_tasks')
        .eq('id', user.id)
        .single();
        
      if (error) throw error;
      
      if (!data?.daily_claimed_tasks) {
        setTasksStreak(0);
        setIsTaskStreakMaintained(false);
        return;
      }
      
      const taskData = data.daily_claimed_tasks;
      let streak = 0;
      let date = new Date();
      let yesterday = false;
      
      // Check if today has all tasks completed
      const today = date.toISOString().split('T')[0];
      const todayTasks = taskData[today] || [];
      setDailyClaimedTasks(todayTasks); // Update state with today's tasks
      const isTodayComplete = todayTasks.length >= dailyTaskCount;
      
      // If today is not complete, check if yesterday was
      if (!isTodayComplete) {
        date.setDate(date.getDate() - 1);
        yesterday = true;
      }
      
      // Start counting streak from yesterday or today
      let keepCounting = true;
      while (keepCounting) {
        const currentDate = date.toISOString().split('T')[0];
        const tasks = taskData[currentDate] || [];
        
        if (tasks.length >= dailyTaskCount) {
          streak++;
          date.setDate(date.getDate() - 1);
        } else {
          keepCounting = false;
        }
      }
      
      // Set the streak maintenance flag (streak continued from yesterday)
      // Only set to true if there's actually a streak to maintain (streak > 0)
      setIsTaskStreakMaintained(yesterday && streak > 0);
      setTasksStreak(streak);
      
    } catch (error) {
      console.error('Error calculating tasks streak:', error);
      setTasksStreak(0);
      setIsTaskStreakMaintained(false);
    }
  };

  const toggleDropdown = () => {
    setShowDropdown(!showDropdown);
  };
  
  const toggleSearch = () => {
    const newSearchState = !showSearch;
    setShowSearch(newSearchState);
    if (newSearchState) {
      setSearchQuery('');
      setSearchResults({
        lessons: [],
        courses: [],
        topics: [],
        exams: []
      });
      // Fetch recent items when opening search
      fetchRecentItems();
    }
  };
  
  // Handle search input changes
  const handleSearchChange = (e) => {
    setSearchQuery(e.target.value);
  };
  
  // Perform search when query changes
  useEffect(() => {
    const searchDebounce = setTimeout(async () => {
      if (searchQuery.trim().length < 2) {
        setSearchResults({
          lessons: [],
          courses: [],
          topics: [],
          exams: []
        });
        return;
      }
      
      performSearch(searchQuery);
    }, 300);
    
    return () => clearTimeout(searchDebounce);
  }, [searchQuery]);
  
  // Function to perform search across tables
  const performSearch = async (query) => {
    if (!query.trim() || !user) return;
    
    setIsSearching(true);
    try {
      // Search in lessons - first try to get via topic_id join
      let lessonResults = [];
      const { data: lessonsJoinResults, error: joinError } = await supabase
        .from('lessons')
        .select(`
          id, title, content, summary, updated_at, topic_id,
          topics!inner(
            id, title,
            courses!inner(id, title)
          )
        `)
        .or(`title.ilike.%${query}%,content.ilike.%${query}%,summary.ilike.%${query}%`)
        .order('updated_at', { ascending: false })
        .limit(5);
      
      if (!joinError && lessonsJoinResults) {
        // Transform results to include course_title and topic_title
        lessonResults = lessonsJoinResults.map(lesson => ({
          ...lesson,
          topic_title: lesson.topics?.title || 'unknown',
          course_title: lesson.topics?.courses?.title || 'unknown'
        }));
      } else {
        // Fallback to simple query
        console.error('Error performing join query:', joinError);
        const { data: fallbackResults, error: fallbackError } = await supabase
          .from('lessons')
          .select('id, title, content, summary, updated_at')
          .or(`title.ilike.%${query}%,content.ilike.%${query}%,summary.ilike.%${query}%`)
          .order('updated_at', { ascending: false })
          .limit(5);
        
        if (!fallbackError) {
          lessonResults = fallbackResults || [];
        }
      }
      
      // Search in courses
      const { data: courseResults, error: courseError } = await supabase
        .from('courses')
        .select('id, title, updated_at')
        .ilike('title', `%${query}%`)
        .order('updated_at', { ascending: false })
        .limit(5);
      
      if (courseError) throw courseError;
      
      // Search in topics with related course info
      const { data: topicResults, error: topicError } = await supabase
        .from('topics')
        .select(`
          id, title, updated_at, course_id,
          courses(id, title)
        `)
        .ilike('title', `%${query}%`)
        .order('updated_at', { ascending: false })
        .limit(5);
      
      if (topicError) throw topicError;
      
      // Transform topic results to include course_title
      const transformedTopics = topicResults?.map(topic => ({
        ...topic,
        course_title: topic.courses?.title || 'unknown'
      })) || [];
      
      // Search in exams
      const { data: examResults, error: examError } = await supabase
        .from('exams')
        .select('id, title, updated_at')
        .ilike('title', `%${query}%`)
        .order('updated_at', { ascending: false })
        .limit(5);
      
      if (examError) throw examError;
      
      setSearchResults({
        lessons: lessonResults || [],
        courses: courseResults || [],
        topics: transformedTopics || [],
        exams: examResults || []
      });
    } catch (error) {
      console.error('Error performing search:', error);
    } finally {
      setIsSearching(false);
    }
  };
  
  // Navigate to result item
  const navigateToResult = (type, id) => {
    setShowSearch(false);
    setSearchQuery('');
  };
  
  // Check if there are any results
  const hasResults = () => {
    return searchResults.lessons.length > 0 || 
           searchResults.courses.length > 0 || 
           searchResults.topics.length > 0 || 
           searchResults.exams.length > 0;
  };

  // Toggle mobile menu
  const toggleMobileMenu = () => {
    setShowMobileMenu(!showMobileMenu);
  };

  // Close mobile menu when clicking outside
  useEffect(() => {
    const handleClickOutside = (event) => {
      if (mobileMenuRef.current && !mobileMenuRef.current.contains(event.target)) {
        setShowMobileMenu(false);
      }
    };

    document.addEventListener('mousedown', handleClickOutside);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
    };
  }, []);

  // Function to fetch recent items
  const fetchRecentItems = async () => {
    if (!user?.id) return;
    
    setLoadingRecent(true);
    try {
      // Fetch recent lessons with related topic and course info
      let recentLessons = [];
      const { data: lessonsJoinResults, error: joinError } = await supabase
        .from('lessons')
        .select(`
          id, title, summary, updated_at, topic_id,
          topics!inner(
            id, title,
            courses!inner(id, title)
          )
        `)
        .eq('uid', user.id)
        .order('updated_at', { ascending: false })
        .limit(3);
      
      if (!joinError && lessonsJoinResults) {
        // Transform results to include course_title and topic_title
        recentLessons = lessonsJoinResults.map(lesson => ({
          ...lesson,
          topic_title: lesson.topics?.title || 'unknown',
          course_title: lesson.topics?.courses?.title || 'unknown'
        }));
      } else {
        // Fallback to simple query if join fails
        console.error('Error performing join query for recent lessons:', joinError);
        const { data: fallbackResults, error: fallbackError } = await supabase
          .from('lessons')
          .select('id, title, summary, updated_at')
          .eq('uid', user.id)
          .order('updated_at', { ascending: false })
          .limit(3);
        
        if (!fallbackError) {
          recentLessons = fallbackResults || [];
        } else {
          throw fallbackError;
        }
      }
      
      // Fetch recent courses
      const { data: recentCourses, error: coursesError } = await supabase
        .from('courses')
        .select('id, title, updated_at')
        .eq('uid', user.id)
        .order('updated_at', { ascending: false })
        .limit(3);
      
      if (coursesError) throw coursesError;
      
      // Fetch recent topics with course information
      const { data: recentTopics, error: topicsError } = await supabase
        .from('topics')
        .select(`
          id, title, updated_at, course_id,
          courses(id, title)
        `)
        .eq('uid', user.id)
        .order('updated_at', { ascending: false })
        .limit(3);
      
      if (topicsError) throw topicsError;
      
      // Transform topic results to include course_title
      const transformedTopics = recentTopics?.map(topic => ({
        ...topic,
        course_title: topic.courses?.title || 'unknown'
      })) || [];
      
      // Fetch recent exams
      const { data: recentExams, error: examsError } = await supabase
        .from('exams')
        .select('id, title, updated_at')
        .eq('uid', user.id)
        .order('updated_at', { ascending: false })
        .limit(3);
      
      if (examsError) throw examsError;
      
      setRecentItems({
        lessons: recentLessons || [],
        courses: recentCourses || [],
        topics: transformedTopics || [],
        exams: recentExams || []
      });
    } catch (error) {
      console.error('Error fetching recent items:', error);
    } finally {
      setLoadingRecent(false);
    }
  };

  // Function to check if there are any recent items
  const hasRecentItems = () => {
    return recentItems.lessons.length > 0 || 
           recentItems.courses.length > 0 || 
           recentItems.topics.length > 0 || 
           recentItems.exams.length > 0;
  };

  // Add a function to open the shared items modal
  const openSharedItemsModal = () => {
    setShowSharedItemsModal(true);
    setShowDropdown(false); // Close the dropdown when modal opens
  };

  // Add a function to close the shared items modal
  const closeSharedItemsModal = () => {
    setShowSharedItemsModal(false);
  };

  // Add function to toggle friends modal
  const toggleFriendsModal = () => {
    setShowFriendsModal(!showFriendsModal);
    if (showDropdown) setShowDropdown(false);
  };

  return (
    <>
      <header className="absolute right-4 top-0 z-50 p-2 bg-transparent">
        <div className="flex items-center gap-3 rounded-lg px-3 py-2">
          {/* Desktop-only buttons */}
          <button
            onClick={toggleDarkMode}
            className="hidden md:block p-2 rounded-full hover:bg-gray-100 transition-colors duration-200"
            aria-label="Toggle dark mode"
          >
            {isDarkMode ? <SunIcon /> : <MoonIcon />}
          </button>

          <Link 
            href="/lsession" 
            className="hidden md:block p-2 hover:bg-gray-100 rounded-full transition-colors duration-200"
            aria-label="Focus session"
          >
            <RiFocus2Line className="w-5 h-5" />
          </Link>
          
          {/* Add Friends button */}
          <button
            onClick={toggleFriendsModal}
            className="hidden md:block p-2 hover:bg-gray-100 rounded-full transition-colors duration-200"
            aria-label="Friends"
          >
            <FiUsers className="w-5 h-5" />
          </button>

          <Link 
            href="/tasks" 
            className="hidden md:block p-2 hover:bg-gray-100 rounded-full transition-colors duration-200 relative"
            aria-label="Learning Tasks"
          >
            <FaTasks className="w-5 h-5" />
            {unclaimedTasks > 0 && (
              <div className="absolute -top-1 -right-1 flex items-center">
                <span className="bg-red-500 text-white text-xs rounded-full px-2 py-0.5 flex items-center gap-1">
                  {unclaimedTasks}
                  {unclaimedXP > 0 && (
                    <span className="text-yellow-300 text-[10px] font-bold">+{unclaimedXP}</span>
                  )}
                </span>
              </div>
            )}
          </Link>
          
          {/* Search Button - Desktop only */}
          <button
            onClick={toggleSearch}
            className="hidden md:block p-2 rounded-full hover:bg-gray-100 transition-colors duration-200 relative group"
            aria-label="Search"
          >
            <RiSearchLine className="w-5 h-5" />
          </button>
      
          {user && (
            <div className="flex items-center space-x-4">
              {/* Combined Stats Display - Desktop only */}
              <div className="hidden md:flex flex-col gap-1">
                {/* Top Row - Tasks Progress and Task Streak */}
                <div className="flex items-center gap-2">
                  {/* Daily Tasks Progress */}
                  <Link href="/tasks" className=" w-full flex items-center bg-gray-100 rounded-full px-2 py-0.5 hover:bg-gray-200 transition-colors">
                    <RiTaskLine className="w-4 h-4 text-gray-600" />
                    <div className="w-12 bg-gray-200 rounded-full h-1.5 ml-1 overflow-hidden">
                      <div 
                        className="bg-green-500 h-1.5 rounded-full transition-all duration-500" 
                        style={{ width: `${dailyTasksProgress}%` }}
                      ></div>
                    </div>
                    <span className="ml-1 text-xs text-gray-600">{dailyClaimedTasks ? dailyClaimedTasks.length : 0}/{dailyTaskCount}</span>
                  </Link>

                  {/* Tasks Streak */}
                  <Link href="/tasks" className={`w-fit flex items-center bg-gray-100 ${isTaskStreakMaintained && tasksStreak > 0 ? 'hover:bg-orange-400 bg-orange-200' : 'hover:bg-gray-200'} transition-colors rounded-full px-2 py-0.5`}>
                    <FaTasks className="w-3.5 h-3.5 text-gray-600" />
                    <span className="ml-1 text-xs text-gray-600 font-medium flex items-center">
                      {tasksStreak}
                      {isTaskStreakMaintained && tasksStreak > 0 && (
                        <RiTimeLine className="inline-block w-3 h-3 ml-0.5 text-gray-500" />
                      )}
                    </span>
                  </Link>
                </div>

                {/* Bottom Row - XP Level and Streak */}
                <div className="flex items-center gap-2">
                  {/* XP Level and Progress */}
                  <div className="flex items-center bg-gray-100 rounded-full px-2 py-0.5  ">
                    <span className={`${getLevelColor(userLevel)} text-xs font-medium rounded-full w-4 h-4 flex items-center justify-center`}>
                      {userLevel}
                    </span>
                    <div className="w-12 bg-gray-200 rounded-full h-1.5 mx-1 overflow-hidden">
                      <div 
                        className={`${getLevelColor(userLevel)} h-1.5 rounded-full`} 
                        style={{ width: `${xpProgress.progressPercent}%` }}
                      ></div>
                    </div>
                    <span className="text-xs text-gray-600">{xpProgress.progressPercent}%</span>
                  </div>

                  {/* Streak Display */}
                  <div className={`w-fit flex items-center ${isStreakMaintained && streak > 0 ? 'hover:bg-orange-400 bg-orange-200' : 'hover:bg-gray-200 bg-gray-100'} transition-colors rounded-full px-2 py-0.5`}>
                    <span className="text-xs text-gray-600 font-medium flex items-center">
                      🔥 {streak}
                      {isStreakMaintained && streak > 0 && (
                        <RiTimeLine className="inline-block w-3 h-3 ml-0.5 text-gray-500" />
                      )}
                    </span>
                  </div>
                </div>
              </div>

              <span className="hidden md:inline">{user.display_name}</span>
              <div className="flex items-center relative justify-end">
                <Link href="/user">
                  <div className="relative h-8 w-8">
                    <Image
                      src={user.avatar} 
                      alt="Profile" 
                      className="h-8 w-8 rounded-full object-cover"
                      fill={true}
                    />
                  </div>
                </Link>
                
                {/* Mobile Menu Button - Only visible on small screens, positioned at the end */}
                <button
                  onClick={toggleMobileMenu}
                  className="ml-3 block md:hidden pt-2  rounded-full hover:bg-gray-100 transition-colors duration-200 transition-all duration-400"
                  aria-label="Menu"
                >
                  {showMobileMenu ? <RxCross1 className="w-5 h-5" /> : <CiMenuBurger className="w-5 h-5" />}
                </button>
                
                {/* Mobile Menu Dropdown - Positioned on the right side */}
                {showMobileMenu && (
                  <div 
                    ref={mobileMenuRef}
                    className="fixed inset-0 bg-white z-50 md:hidden overflow-y-auto"
                  >
                    {/* Mobile Menu Header */}
                    <div className="sticky top-0 bg-white border-b border-gray-200 p-4 flex items-center justify-between">
                      <h2 className="text-lg font-semibold">Menu</h2>
                      <button
                        onClick={() => setShowMobileMenu(false)}
                        className="p-2 rounded-full hover:bg-gray-100"
                      >
                        <RxCross1 className="w-6 h-6" />
                      </button>
                    </div>

                    <div className="p-4">
                      {/* XP Level in mobile menu */}
                      <div className="flex items-center px-4 py-3 border-b border-gray-200 mb-2">
                        <div className="relative h-12 w-12 mr-3">
                          <Image
                            src={user.avatar} 
                            alt="Profile" 
                            className="h-12 w-12 rounded-full object-cover"
                            fill={true}
                          />
                        </div>
                        <div className="flex-1">
                          <div className="flex items-center">
                            <p className="font-medium mr-2">{user.display_name}</p>
                            <span className={`${getLevelColor(userLevel)} text-white text-xs font-bold rounded-full h-5 w-5 flex items-center justify-center`}>
                              {userLevel}
                            </span>
                          </div>
                          <p className="text-sm text-gray-600">{user.email}</p>
                          <div className="w-full bg-gray-200 rounded-full h-2 mt-1">
                            <div 
                              className={`${getLevelColor(userLevel)} h-2 rounded-full`} 
                              style={{ width: `${xpProgress.progressPercent}%` }}
                            ></div>
                          </div>
                        </div>
                      </div>
                      
                      {/* Mobile Menu Items */}
                      <div className="space-y-1">
                        <button
                          onClick={() => {
                            toggleSearch();
                            setShowMobileMenu(false);
                          }}
                          className="w-full text-left flex items-center px-4 py-3 text-base hover:bg-gray-50 rounded-lg"
                        >
                          <RiSearchLine className="w-5 h-5 mr-3" />
                          Search
                        </button>
                        
                        <Link
                          href="/tasks"
                          className="w-full text-left flex items-center px-4 py-3 text-base hover:bg-gray-50 rounded-lg"
                          onClick={() => setShowMobileMenu(false)}
                        >
                          <RiTaskLine className="w-5 h-5 mr-3 text-green-600" />
                          <span>Tasks</span>
                          <div className="ml-auto flex items-center">
                            <div className="w-16 bg-gray-200 rounded-full h-2 overflow-hidden mr-2">
                              <div 
                                className="bg-green-500 h-2 rounded-full" 
                                style={{ width: `${dailyTasksProgress}%` }}
                              ></div>
                            </div>
                            <span className="text-sm text-gray-600">{dailyClaimedTasks ? dailyClaimedTasks.length : 0}/{dailyTaskCount}</span>
                          </div>
                        </Link>
                        
                        <Link
                          href="/tasks"
                          className={`w-full text-left flex items-center px-4 py-3 text-base hover:bg-gray-50 rounded-lg ${isTaskStreakMaintained && tasksStreak > 0 ? 'bg-orange-50' : ''}`}
                          onClick={() => setShowMobileMenu(false)}
                        >
                          <FaTasks className="w-5 h-5 mr-3 text-purple-600" />
                          <span>Tasks Streak</span>
                          <div className="ml-auto flex items-center text-purple-700">
                            <span className={`font-medium ${isTaskStreakMaintained && tasksStreak > 0 ? 'text-orange-600' : ''}`}>
                              {tasksStreak}
                              {isTaskStreakMaintained && tasksStreak > 0 && (
                                <span className="ml-1 text-orange-500" title="Streak maintained from yesterday">
                                  <RiTimeLine className="inline-block w-4 h-4" />
                                </span>
                              )}
                            </span>
                          </div>
                        </Link>
                        
                        <button
                          onClick={() => {
                            toggleDarkMode();
                            setShowMobileMenu(false);
                          }}
                          className="w-full text-left flex items-center px-4 py-3 text-base hover:bg-gray-50 rounded-lg"
                        >
                          {isDarkMode ? <SunIcon /> : <MoonIcon />}
                          <span className="ml-3">{isDarkMode ? 'Light Mode' : 'Dark Mode'}</span>
                        </button>
                        
                        <Link 
                          href="/lsession" 
                          className="flex items-center px-4 py-3 text-base hover:bg-gray-50 rounded-lg"
                          onClick={() => setShowMobileMenu(false)}
                        >
                          <RiFocus2Line className="w-5 h-5 mr-3" />
                          <span>Learning Session</span>
                        </Link>
                        
                        <Link 
                          href="/tasks" 
                          className="flex items-center px-4 py-3 text-base hover:bg-gray-50 rounded-lg relative"
                          onClick={() => setShowMobileMenu(false)}
                        >
                          <FaTasks className="w-5 h-5 mr-3" />
                          <span>Tasks</span>
                          {unclaimedTasks > 0 && (
                            <span className="ml-auto bg-red-500 text-white text-sm rounded-full px-2.5 py-0.5 flex items-center gap-1">
                              {unclaimedTasks}
                              {unclaimedXP > 0 && (
                                <span className="text-yellow-300 text-[10px] font-bold">+{unclaimedXP}</span>
                              )}
                            </span>
                          )}
                        </Link>

                        <button 
                          onClick={() => {
                            toggleFriendsModal();
                            setShowMobileMenu(false);
                          }}
                          className="w-full text-left flex items-center px-4 py-3 text-base hover:bg-gray-50 rounded-lg"
                        >
                          <FiUsers className="w-5 h-5 mr-3" />
                          <span>Friends</span>
                        </button>

                        <Link 
                          href="/friends" 
                          className="flex items-center px-4 py-3 text-base hover:bg-gray-50 rounded-lg"
                          onClick={() => setShowMobileMenu(false)}
                        >
                          <FiUsers className="w-5 h-5 mr-3" />
                          <span>Friends</span>
                        </Link>

                        <button
                          onClick={() => {
                            openSharedItemsModal();
                            setShowMobileMenu(false);
                          }}
                          className="w-full text-left flex items-center px-4 py-3 text-base hover:bg-gray-50 rounded-lg"
                        >
                          <FiShare2 className="w-5 h-5 mr-3 text-purple-600" />
                          <span>Shared Items</span>
                          {sharingUsers.length > 0 && (
                            <span className="ml-auto bg-purple-100 text-purple-800 text-sm font-medium px-2.5 py-0.5 rounded-full">
                              {sharingUsers.length}
                            </span>
                          )}
                        </button>

                        {/* Add Exams Link in Mobile Menu */}
                        <Link
                          href="/exams"
                          className="w-full text-left flex items-center px-4 py-3 text-base hover:bg-gray-50 rounded-lg"
                          onClick={() => setShowMobileMenu(false)}
                        >
                          <RiAwardLine className="w-5 h-5 mr-3 text-blue-600" />
                          <span>Manage Exams</span>
                        </Link>
                      </div>
                    </div>
                  </div>
                )}
                
                {/* Dropdown arrow */}
                <button
                  ref={dropdownButtonRef}
                  onClick={toggleDropdown}
                  className="hidden md:block mt-1 ml-2 transition-colors "
                  aria-label="Show shared items"
                >
                  <svg 
                    className={`w-4 h-4 transform transition-transform duration-200 ${showDropdown ? 'rotate-180' : ''}`} 
                    fill="none" 
                    stroke="currentColor" 
                    viewBox="0 0 24 24"
                  >
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
                  </svg>
                </button>

                {/* Profile Dropdown Menu */}
                {showDropdown && (
                  <div 
                    ref={dropdownRef}
                    className="absolute backdrop-blur-md top-12 right-0 bg-white  shadow-lg rounded-lg p-2 w-64 z-50 border border-gray-200 "
                  >
                    {/* User Info Section */}
                    <div className="p-3 border-b border-gray-200 ">
                      <div className="flex items-center">
                        <div className="relative h-10 w-10 mr-3">
                          <Image
                            src={user.avatar} 
                            alt="Profile" 
                            className="h-10 w-10 rounded-full object-cover"
                            fill={true}
                          />
                        </div>
                        <div>
                          <div className="flex items-center">
                            <p className="font-medium mr-2">{user.display_name}</p>
                            <span className={`${getLevelColor(userLevel)} text-white text-xs font-bold rounded-full h-5 w-5 flex items-center justify-center`}>
                              {userLevel}
                            </span>
                          </div>
                          <p className="text-sm">{user.email}</p>
                          <div className="w-full bg-gray-200 rounded-full h-2 mt-1">
                            <div 
                              className={`${getLevelColor(userLevel)} h-2 rounded-full`} 
                              style={{ width: `${xpProgress.progressPercent}%` }}
                            ></div>
                          </div>
                        </div>
                      </div>
                    </div>

                    {/* Shared Items Section */}
                    <button 
                      onClick={openSharedItemsModal}
                      className="w-full"
                    >
                      <div className="p-3 border-b border-gray-200 flex items-center gap-2 hover:bg-gray-50 transition-colors">
                        <FiShare2 className="w-5 h-5 text-purple-500" />
                        <p className="text-sm">Shared Items</p>
                        {sharingUsers.length > 0 && (
                          <span className="ml-auto bg-purple-100 text-purple-800 text-xs font-medium px-2 py-0.5 rounded-full">
                            {sharingUsers.length}
                          </span>
                        )}
                      </div>
                    </button>

                    <Link href="/achievements">
                      <div className="p-3 border-b border-gray-200 flex items-center gap-2">
                        <RiAwardLine className="w-5 h-5 text-yellow-500" />
                        <p className="text-sm">Achievements</p>
                      </div>
                    </Link>                    
                    <Link href="/tasks">
                      <div className="p-3 border-b border-gray-200 flex items-center gap-2">
                        <RiTaskLine className="w-5 h-5 text-blue-500" />
                        <p className="text-sm">Tasks</p>
                      </div>
                    </Link>
                    
                    {/* Add Exams Link in Profile Dropdown */}
                    <Link href="/exams">
                      <div className="p-3 border-b border-gray-200 flex items-center gap-2">
                        <RiAwardLine className="w-5 h-5 text-purple-500" />
                        <p className="text-sm">Manage Exams</p>
                      </div>
                    </Link>
                    
                    <Link href="/friends">
                      <div className="p-3 border-b border-gray-200 flex items-center gap-2">
                        <RiUserLine className="w-5 h-5 text-green-500" />
                        <p className="text-sm">Friends</p>
                      </div>
                    </Link>

                  </div>
                )}
              </div>
            </div>
          )}
        </div>
      </header>
      
      {/* Search Modal */}
      {showSearch && (
        <div className="fixed inset-0 z-50 flex items-center justify-center backdrop-blur-sm" onClick={() => setShowSearch(false)}>
          <div 
            className="w-[600px] max-w-[90vw] max-h-[80vh] border-2 border-black  rounded-lg backdrop-blur-md bg-transparent overflow-hidden"
            ref={searchRef}
            onClick={(e) => e.stopPropagation()} // Prevent modal from closing when clicking inside
          >
            <div className="p-3 border-b border-black ">
              <div className="relative flex items-center">
                <RiSearchLine className="absolute left-3 top-1/2 transform -translate-y-1/2   " />
                <input
                  type="text"
                  placeholder="Search lessons, courses, topics, exams..."
                  className="w-full pl-10 pr-4 py-3 rounded-lg border border-black   bg-opacity-20  text-gray-900  focus:outline-none focus:ring-2 focus:ring-blue-500"
                  value={searchQuery}
                  onChange={handleSearchChange}
                  autoFocus
                />
              </div>
            </div>
            
            <div className="max-h-[60vh] overflow-y-auto ">
              {isSearching ? (
                <div className="p-6 text-center">
                  <div className="inline-block h-6 w-6 animate-spin rounded-full border-2 border-solid border-blue-500 border-r-transparent"></div>
                  <p className="mt-2">Searching...</p>
                </div>
              ) : searchQuery.trim().length < 2 ? (
                <div>
                  {loadingRecent ? (
                    <div className="p-6 text-center">
                      <div className="inline-block h-6 w-6 animate-spin rounded-full border-2 border-solid border-blue-500 border-r-transparent"></div>
                      <p className="mt-2">Loading recent items...</p>
                    </div>
                  ) : !hasRecentItems() ? (
                    <div className="p-6 text-center">
                      No recent items found. Type at least 2 characters to search.
                    </div>
                  ) : (
                    <div className="divide-y divide-black dark:divide-white">
                      <div className="p-3 mb-2 border-b border-gray-200">
                        <h3 className="text-sm font-semibold tracking-wider">Recently Created or Updated</h3>
                      </div>
                      
                      {/* Recent Lessons */}
                      {recentItems.lessons.length > 0 && (
                        <div className="p-3">
                          <h3 className="text-xs font-semibold uppercase tracking-wider mb-2">Lessons</h3>
                          <ul className="space-y-1">
                            {recentItems.lessons.map(lesson => (
                              <li key={`recent-lesson-${lesson.id}`}>
                                <Link href={`/course/${lesson.course_title || 'unknown'}/topic/${lesson.topic_title || 'unknown'}/notes/${lesson.id}`}>
                                  <div 
                                    className="w-full text-left px-3 py-2 rounded-md hover:bg-white hover:bg-opacity-30 dark:hover:bg-black dark:hover:bg-opacity-30 transition-colors duration-150"
                                    onClick={() => {
                                      setShowSearch(false); 
                                      setSearchQuery('');
                                    }}
                                  >
                                    <p className="font-medium truncate">{lesson.title}</p>
                                    {lesson.summary && (
                                      <p className="text-sm truncate">{lesson.summary}</p>
                                    )}
                                    {/* Show course and topic info if available */}
                                    {lesson.course_title && lesson.topic_title && (
                                      <p className="text-xs text-blue-600">
                                        {lesson.course_title} / {lesson.topic_title}
                                      </p>
                                    )}
                                    <p className="text-xs text-gray-500 mt-1">
                                      {new Date(lesson.updated_at).toLocaleDateString()}
                                    </p>
                                  </div>
                                </Link>
                              </li>
                            ))}
                          </ul>
                        </div>
                      )}
                      
                      {/* Recent Courses */}
                      {recentItems.courses.length > 0 && (
                        <div className="p-3">
                          <h3 className="text-xs font-semibold uppercase tracking-wider mb-2">Courses</h3>
                          <ul className="space-y-1">
                            {recentItems.courses.map(course => (
                              <li key={`recent-course-${course.id}`}>
                                <Link href={`/course/${course.title}`}>
                                  <div 
                                    className="w-full text-left px-3 py-2 rounded-md transition-colors duration-150 hover:bg-white hover:bg-opacity-30 dark:hover:bg-black dark:hover:bg-opacity-30"
                                    onClick={() => {
                                      setShowSearch(false); 
                                      setSearchQuery('');
                                    }}
                                  >
                                    <p className="font-medium">{course.title}</p>
                                    <p className="text-xs text-gray-500 mt-1">
                                      {new Date(course.updated_at).toLocaleDateString()}
                                    </p>
                                  </div>
                                </Link>
                              </li>
                            ))}
                          </ul>
                        </div>
                      )}
                      
                      {/* Recent Topics */}
                      {recentItems.topics.length > 0 && (
                        <div className="p-3">
                          <h3 className="text-xs font-semibold uppercase tracking-wider mb-2">Topics</h3>
                          <ul className="space-y-1">
                            {recentItems.topics.map(topic => (
                              <li key={`recent-topic-${topic.id}`}>
                                <Link href={`/course/${topic.course_title || 'unknown'}/topic/${topic.title || 'unknown'}`}>
                                  <div 
                                    className="w-full text-left px-3 py-2 rounded-md transition-colors duration-150 hover:bg-white hover:bg-opacity-30 dark:hover:bg-black dark:hover:bg-opacity-30"
                                    onClick={() => {
                                      setShowSearch(false); 
                                      setSearchQuery('');
                                    }}
                                  >
                                    <p className="font-medium truncate overflow-hidden">{topic.title}</p>
                                    <p className="text-xs text-gray-500 mt-1">
                                      {new Date(topic.updated_at).toLocaleDateString()}
                                    </p>
                                  </div>
                                </Link>
                              </li>
                            ))}
                          </ul>
                        </div>
                      )}
                      
                      {/* Recent Exams */}
                      {recentItems.exams.length > 0 && (
                        <div className="p-3">
                          <h3 className="text-xs font-semibold uppercase tracking-wider mb-2">Exams</h3>
                          <ul className="space-y-1">
                            {recentItems.exams.map(exam => (
                              <li key={`recent-exam-${exam.id}`}>
                                <Link href={`/exam/${exam.id}`}>
                                  <div 
                                    className="w-full text-left px-3 py-2 rounded-md transition-colors duration-150 hover:bg-white hover:bg-opacity-30 dark:hover:bg-black dark:hover:bg-opacity-30"
                                    onClick={() => {
                                      setShowSearch(false); 
                                      setSearchQuery('');
                                    }}
                                  >
                                    <p className="font-medium">{exam.title}</p>
                                    <p className="text-xs text-gray-500 mt-1">
                                      {new Date(exam.updated_at).toLocaleDateString()}
                                    </p>
                                  </div>
                                </Link>
                              </li>
                            ))}
                          </ul>
                        </div>
                      )}
                      
                      <div className="p-3 text-center text-sm text-gray-500">
                        Type to search for more items
                      </div>
                    </div>
                  )}
                </div>
              ) : !hasResults() ? (
                <div className="p-6 text-center">
                  No results found for &quot;{searchQuery}&quot;
                </div>
              ) : (
                <div className="divide-y divide-black dark:divide-white">
                  {/* Lessons Results */}
                  {searchResults.lessons.length > 0 && (
                    <div className="p-3">
                      <h3 className="text-xs font-semibold uppercase tracking-wider mb-2">Lessons</h3>
                      <ul className="space-y-1">
                        {searchResults.lessons.map(lesson => (
                          <li key={`lesson-${lesson.id}`}>
                            <Link href={`/course/${lesson.course_title || 'unknown'}/topic/${lesson.topic_title || 'unknown'}/notes/${lesson.id}`}>
                              <div 
                                className="w-full text-left px-3 py-2 rounded-md hover:bg-white hover:bg-opacity-30 dark:hover:bg-black dark:hover:bg-opacity-30 transition-colors duration-150"
                                onClick={() => {
                                  setShowSearch(false); 
                                  setSearchQuery('');
                                }}
                              >
                                <p className="font-medium truncate">{lesson.title}</p>
                                {lesson.summary && (
                                  <p className="text-sm truncate">{lesson.summary}</p>
                                )}
                                {/* Show course and topic info if available */}
                                {lesson.course_title && lesson.topic_title && (
                                  <p className="text-xs text-blue-600">
                                    {lesson.course_title} / {lesson.topic_title}
                                  </p>
                                )}
                                <p className="text-xs text-gray-500 mt-1">
                                  {new Date(lesson.updated_at).toLocaleDateString()}
                                </p>
                              </div>
                            </Link>
                          </li>
                        ))}
                      </ul>
                    </div>
                  )}
                  
                  {/* Courses Results */}
                  {searchResults.courses.length > 0 && (
                    <div className="p-3">
                      <h3 className="text-xs font-semibold uppercase tracking-wider mb-2">Courses</h3>
                      <ul className="space-y-1">
                        {searchResults.courses.map(course => (
                          <li key={`course-${course.id}`}>
                            <Link href={`/course/${course.title}`}>
                              <div 
                                className="w-full text-left px-3 py-2 rounded-md transition-colors duration-150 hover:bg-white hover:bg-opacity-30 dark:hover:bg-black dark:hover:bg-opacity-30"
                                onClick={() => {
                                  setShowSearch(false); 
                                  setSearchQuery('');
                                }}
                              >
                                <p className="font-medium">{course.title}</p>
                                <p className="text-xs text-gray-500 mt-1">
                                  {new Date(course.updated_at).toLocaleDateString()}
                                </p>
                              </div>
                            </Link>
                          </li>
                        ))}
                      </ul>
                    </div>
                  )}
                  
                  {/* Topics Results */}
                  {searchResults.topics.length > 0 && (
                    <div className="p-3">
                      <h3 className="text-xs font-semibold uppercase tracking-wider mb-2">Topics</h3>
                      <ul className="space-y-1">
                        {searchResults.topics.map(topic => (
                          <li key={`topic-${topic.id}`}>
                            <Link href={`/course/${topic.course_title || 'unknown'}/topic/${topic.title || 'unknown'}`}>
                              <div 
                                className="w-full text-left px-3 py-2 rounded-md transition-colors duration-150 hover:bg-white hover:bg-opacity-30 dark:hover:bg-black dark:hover:bg-opacity-30"
                                onClick={() => {
                                  setShowSearch(false); 
                                  setSearchQuery('');
                                }}
                              >
                                <p className="font-medium truncate overflow-hidden">{topic.title}</p>
                                {/* Show course info if available */}
                                {topic.course_title && topic.course_title !== 'unknown' && (
                                  <p className="text-xs text-blue-600">
                                    {topic.course_title}
                                  </p>
                                )}
                                <p className="text-xs text-gray-500 mt-1">
                                  {new Date(topic.updated_at).toLocaleDateString()}
                                </p>
                              </div>
                            </Link>
                          </li>
                        ))}
                      </ul>
                    </div>
                  )}
                  
                  {/* Exams Results */}
                  {searchResults.exams.length > 0 && (
                    <div className="p-3">
                      <h3 className="text-xs font-semibold uppercase tracking-wider mb-2">Exams</h3>
                      <ul className="space-y-1">
                        {searchResults.exams.map(exam => (
                          <li key={`exam-${exam.id}`}>
                            <Link href={`/exam/${exam.id}`}>
                              <div 
                                className="w-full text-left px-3 py-2 rounded-md transition-colors duration-150 hover:bg-white hover:bg-opacity-30 dark:hover:bg-black dark:hover:bg-opacity-30"
                                onClick={() => {
                                  setShowSearch(false); 
                                  setSearchQuery('');
                                }}
                              >
                                <p className="font-medium">{exam.title}</p>
                                <p className="text-xs text-gray-500 mt-1">
                                  {new Date(exam.updated_at).toLocaleDateString()}
                                </p>
                              </div>
                            </Link>
                          </li>
                        ))}
                      </ul>
                    </div>
                  )}
                </div>
              )}
            </div>
            
            {hasResults() && (
              <div className="px-3 py-2 border-t border-black dark:border-white bg-white bg-opacity-20 dark:bg-black dark:bg-opacity-20">
                <p className="text-xs     text-center">
                  Click on a result to view details
                </p>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Shared Items Modal */}
      {showSharedItemsModal && user && (
        <SharedItemsMenu 
          users={sharingUsers}
          currentUserId={user.id}
          onClose={closeSharedItemsModal}
        />
      )}
      
      {/* FriendsModal */}
      {showFriendsModal && user && (
        <FriendsModal
          currentUser={user}
          onClose={() => setShowFriendsModal(false)}
        />
      )}
    </>
  );
};

export default Header; 