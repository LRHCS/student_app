import Link from "next/link";
import Image from "next/image";
import { RiFocus2Line, RiSearchLine } from "../config/icons";
import { CiMenuBurger } from "react-icons/ci";
import { RxCross1 } from "react-icons/rx";

import { useDarkMode } from '../contexts/DarkModeContext';
import { useUser } from '../contexts/UserContext';
import { useState, useEffect, useRef } from 'react';
import { createClientComponentClient } from '@supabase/auth-helpers-nextjs';
import SharedItemsMenu from './SharedItemsMenu';
import { FaTasks } from "react-icons/fa";
import { calculateLevel, getXPProgress } from '../utils/xpTracker';
import toast from 'react-hot-toast';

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

  const [userXP, setUserXP] = useState(0);
  const [userLevel, setUserLevel] = useState(1);
  const [xpProgress, setXpProgress] = useState({ level: 1, currentLevelXP: 0, levelProgress: 0 });
  const [allTasksCompleted, setAllTasksCompleted] = useState(false);

  // Add state to track previously completed tasks
  const [previousTaskState, setPreviousTaskState] = useState({
    noteCount: 0,
    assignmentCount: 0,
    flashcardUsage: 0
  });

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

  // Fetch user XP when dropdown is opened
  useEffect(() => {
    const fetchUserXP = async () => {
      if (!user?.id || !showDropdown) return;
      
      try {
        const { data, error } = await supabase
          .from('profiles')
          .select('xp, claimed_tasks')
          .eq('id', user.id)
          .single();
        
        if (error) throw error;
        
        const xp = data?.xp || 0;
        setUserXP(xp);
        
        const level = calculateLevel(xp);
        setUserLevel(level);
        
        // Calculate XP progress
        const progress = getXPProgress(xp);
        setXpProgress(progress);

        // Check if all tasks are completed
        const claimedTasks = data?.claimed_tasks || [];
        // Basic tasks without the meta task
        const BASIC_TASK_COUNT = 8;
        setAllTasksCompleted(claimedTasks.length >= BASIC_TASK_COUNT);
      } catch (error) {
        console.error('Error fetching user XP:', error);
      }
    };
    
    fetchUserXP();
  }, [user?.id, showDropdown, supabase]);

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
      
      // Get user's daily claimed tasks and activity
      const { data, error } = await supabase
        .from('profiles')
        .select('daily_claimed_tasks, daily_activity')
        .eq('id', user.id)
        .single();
      
      if (error) throw error;
      
      const dailyClaimedTasks = (data?.daily_claimed_tasks || {})[today] || [];
      let unclaimedTasksCount = 0;
      let totalUnclaimedXP = 0;
      
      // Check for notes created today
      const { count: noteCount } = await supabase
        .from('lessons')
        .select('id', { count: 'exact', head: true })
        .eq('uid', user.id)
        .gte('updated_at', `${today}T00:00:00`)
        .lt('updated_at', `${today}T23:59:59`);

      if (noteCount > 0 && !dailyClaimedTasks.includes('create_note')) {
        unclaimedTasksCount++;
        totalUnclaimedXP += 15;
      }

      // Check for assignments completed today
      const { count: assignmentCount } = await supabase
        .from('assignments')
        .select('id', { count: 'exact', head: true })
        .eq('uid', user.id)
        .eq('status', 2)
        .gte('updated_at', `${today}T00:00:00`)
        .lt('updated_at', `${today}T23:59:59`);

      if (assignmentCount > 0 && !dailyClaimedTasks.includes('finish_assignment')) {
        unclaimedTasksCount++;
        totalUnclaimedXP += 25;
      }

      // Check for learning activities
      // Track if learning activity has been found for today
      let learningActivityFound = false;
      
      // We already have daily_claimed_tasks from the previous query
      // Check if learning_activity task has already been claimed today
      const alreadyClaimed = dailyClaimedTasks.includes('use_flashcards');

      if (!alreadyClaimed) {
        // 1. Check for flashcard usage in profile's daily_activity
        if (data?.daily_activity) {
          const dailyActivity = data.daily_activity || {};
          if (dailyActivity[today]?.flashcard_usage > 0) {
            learningActivityFound = true;
            unclaimedTasksCount++;
            totalUnclaimedXP += 20;
          }
        }
  
        // 2. Only check for flashcard usage in exams table if no activity found yet
        if (!learningActivityFound) {
          const { data: examsData, error: examsError } = await supabase
            .from('exams')
            .select('flashcards')
            .eq('uid', user.id)
            .gte('updated_at', `${today}T00:00:00`)
            .lt('updated_at', `${today}T23:59:59`);
            
          if (!examsError && examsData && examsData.length > 0) {
            // Check if any exam has flashcards that were modified today
            const hasFlashcardActivity = examsData.some(exam => 
              exam.flashcards && 
              exam.flashcards.questions && 
              exam.flashcards.questions.some(q => 
                q.lastRated && 
                q.lastRated.startsWith(today)
              )
            );
            
            if (hasFlashcardActivity) {
              learningActivityFound = true;
              unclaimedTasksCount++;
              totalUnclaimedXP += 20;
            }
          }
        }
        
        // 3. Only check for practice questions usage in lessons if no activity found yet
        if (!learningActivityFound) {
          const { data: lessonsData, error: lessonsError } = await supabase
            .from('lessons')
            .select('practice_question')
            .eq('uid', user.id)
            .gte('updated_at', `${today}T00:00:00`)
            .lt('updated_at', `${today}T23:59:59`);
            
          if (!lessonsError && lessonsData && lessonsData.length > 0) {
            // Check if any lesson has practice questions that were modified today
            const hasPracticeActivity = lessonsData.some(lesson => 
              lesson.practice_question && 
              lesson.practice_question.questions && 
              lesson.practice_question.questions.some(q => 
                q.lastRated && 
                q.lastRated.startsWith(today)
              )
            );
            
            if (hasPracticeActivity) {
              learningActivityFound = true;
              unclaimedTasksCount++;
              totalUnclaimedXP += 20;
            }
          }
        }
      }

  
      const { data: pomodoroData, error: pomodoroError } = await supabase
        .from('profiles')
        .select('pomodoro_sessions')
        .eq('id', user.id)
        .single();

        if (!pomodoroError && pomodoroData && pomodoroData.pomodoro_sessions) {
          try {
            // Safely access today's sessions with a default empty object
            const todaysSessions = pomodoroData.pomodoro_sessions[today] || {};
            
            if (todaysSessions.count > 0 && !dailyClaimedTasks.includes('complete_pomodoro')) {
              unclaimedTasksCount++;
              totalUnclaimedXP += 30;
            }
          } catch (error) {
            console.error('Error processing pomodoro sessions:', error);
          }
        }
      
      setUnclaimedTasks(unclaimedTasksCount);
      setUnclaimedXP(totalUnclaimedXP);
    } catch (error) {
      console.error('Error fetching tasks data:', error);
      toast.error('Failed to update task status');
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
      // Search in lessons
      const { data: lessonResults, error: lessonError } = await supabase
        .from('lessons')
        .select('id, title, content, summary, updated_at')
        .or(`title.ilike.%${query}%,content.ilike.%${query}%,summary.ilike.%${query}%`)
        .order('updated_at', { ascending: false })
        .limit(5);
      
      if (lessonError) throw lessonError;
      
      // Search in courses
      const { data: courseResults, error: courseError } = await supabase
        .from('courses')
        .select('id, title, updated_at')
        .ilike('title', `%${query}%`)
        .order('updated_at', { ascending: false })
        .limit(5);
      
      if (courseError) throw courseError;
      
      // Search in topics
      const { data: topicResults, error: topicError } = await supabase
        .from('topics')
        .select('id, title, updated_at')
        .ilike('title', `%${query}%`)
        .order('updated_at', { ascending: false })
        .limit(5);
      
      if (topicError) throw topicError;
      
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
        topics: topicResults || [],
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
      // Fetch recent lessons
      const { data: recentLessons, error: lessonsError } = await supabase
        .from('lessons')
        .select('id, title, summary, updated_at')
        .eq('uid', user.id)
        .order('updated_at', { ascending: false })
        .limit(3);
      
      if (lessonsError) throw lessonsError;
      
      // Fetch recent courses
      const { data: recentCourses, error: coursesError } = await supabase
        .from('courses')
        .select('id, title, updated_at')
        .eq('uid', user.id)
        .order('updated_at', { ascending: false })
        .limit(3);
      
      if (coursesError) throw coursesError;
      
      // Fetch recent topics
      const { data: recentTopics, error: topicsError } = await supabase
        .from('topics')
        .select('id, title, updated_at')
        .eq('uid', user.id)
        .order('updated_at', { ascending: false })
        .limit(3);
      
      if (topicsError) throw topicsError;
      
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
        topics: recentTopics || [],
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

  return (
    <>
      <header className="absolute right-4 top-4 z-50 p-4 bg-transparent">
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
                </span>
              </div>
            )}
          </Link>
          
          {/* Search Button - Desktop only */}
          <button
            onClick={toggleSearch}
            className="hidden md:block p-2 rounded-full hover:bg-gray-100 transition-colors duration-200"
            aria-label="Search"
          >
            <RiSearchLine className="w-5 h-5" />
          </button>
      
          {user && (
            <div className="flex items-center space-x-4">
              <span className="hidden md:inline ">{user.display_name}</span>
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
                    className="absolute top-10 right-[-10px] bg-white shadow-lg rounded-lg p-2 w-48 z-50 md:hidden border border-black"
                  >
                    <div className="py-1">
                      {/* Search button in mobile menu */}
                      <button
                        onClick={() => {
                          toggleSearch();
                          setShowMobileMenu(false);
                        }}
                        className="w-full text-left flex items-center px-4 py-2 text-sm hover:bg-gray-100 rounded"
                      >
                        <RiSearchLine className="w-5 h-5" />
                        <span className="ml-2">Search</span>
                      </button>
                      
                      <button
                        onClick={() => {
                          toggleDarkMode();
                          setShowMobileMenu(false);
                        }}
                        className="w-full text-left flex items-center px-4 py-2 text-sm hover:bg-gray-100 rounded"
                      >
                        {isDarkMode ? <SunIcon /> : <MoonIcon />}
                        <span className="ml-2">{isDarkMode ? 'Light Mode' : 'Dark Mode'}</span>
                      </button>
                      
                      <Link 
                        href="/lsession" 
                        className="flex items-center px-4 py-2 text-sm hover:bg-gray-100 rounded"
                        onClick={() => setShowMobileMenu(false)}
                      >
                        <RiFocus2Line className="w-5 h-5" />
                        <span className="ml-2">Learning Session</span>
                      </Link>
                      
                      <Link 
                        href="/tasks" 
                        className="flex items-center px-4 py-2 text-sm hover:bg-gray-100 rounded relative"
                        onClick={() => setShowMobileMenu(false)}
                      >
                        <FaTasks className="w-5 h-5" />
                        <span className="ml-2">Tasks</span>
                        {unclaimedTasks > 0 && (
                          <span className="ml-auto bg-red-500 text-white text-xs rounded-full px-2 py-0.5">
                            {unclaimedTasks}
                          </span>
                        )}
                      </Link>
                    </div>
                  </div>
                )}
                
                {/* Dropdown arrow */}
                <button
                  ref={dropdownButtonRef}
                  onClick={toggleDropdown}
                  className="hidden md:block mt-1 ml-2 transition-colors"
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
                    className="absolute top-12 right-0 bg-white  shadow-lg rounded-lg p-2 w-64 z-50 border border-gray-200 "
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
                          <p className="font-medium  ">{user.display_name}</p>
                          <p className="text-sm  ">{user.email}</p>
                        </div>
                      </div>
                      
                      {/* XP Progress */}
                      <div className="mt-3">
                        <div className="flex justify-between items-center text-xs mb-1">
                          <span className="font-medium">Level {userLevel}</span>
                          <span>{xpProgress.currentLevelXP} / {xpProgress.requiredXP} XP</span>
                        </div>
                        <div className="w-full bg-gray-200  rounded-full h-2">
                          <div 
                            className=" h-2 rounded-full" 
                            style={{ width: `${xpProgress.levelProgress}%` }}
                          ></div>
                        </div>
                      </div>
                    </div>
                    
                    {/* Menu Items */}
                    <div className="py-2">
                      {/* Achievements Link */}
                      <Link 
                        href="/achievements"
                        className="flex items-center px-4 py-2 text-sm text-gray-700  hover:bg-gray-400  rounded-md transition-colors"
                        onClick={() => setShowDropdown(false)}
                      >
                        <svg className="w-5 h-5 mr-3 text-yellow-500" fill="currentColor" viewBox="0 0 20 20">
                          <path fillRule="evenodd" d="M10 2a1 1 0 011 1v1.323l3.954 1.582 1.599-.8a1 1 0 01.894 1.79l-1.233.616 1.738 5.42a1 1 0 01-.285 1.05A3.989 3.989 0 0115 15a3.989 3.989 0 01-2.667-1.019 1 1 0 01-.285-1.05l1.715-5.349L11 6.477V16h2a1 1 0 110 2H7a1 1 0 110-2h2V6.477L6.237 7.582l1.715 5.349a1 1 0 01-.285 1.05A3.989 3.989 0 015 15a3.989 3.989 0 01-2.667-1.019 1 1 0 01-.285-1.05l1.738-5.42-1.233-.617a1 1 0 01.894-1.788l1.599.799L9 4.323V3a1 1 0 011-1z" clipRule="evenodd" />
                        </svg>
                        Achievements
                      </Link>
                      
                      {/* Tasks Link */}
                      <Link 
                        href="/tasks"
                        className="flex items-center px-4 py-2 text-sm text-gray-700  hover:bg-gray-400    rounded-md transition-colors relative"
                        onClick={() => setShowDropdown(false)}
                      >
                        <FaTasks className="w-5 h-5 mr-3 text-green-500" />
                        Learning Tasks
                        {unclaimedTasks > 0 && (
                          <span className="ml-auto bg-red-500 text-white text-xs rounded-full px-2 py-0.5 flex items-center">
                            {unclaimedTasks} <span className="ml-1 text-xs">+{unclaimedXP} XP</span>
                          </span>
                        )}
                      </Link>
                      
                      {/* Shared Items Link */}
                      <Link 
                        href="/shared"
                        className="flex items-center px-4 py-2 text-sm text-gray-700  hover:bg-gray-400  rounded-md transition-colors"
                        onClick={() => setShowDropdown(false)}
                      >
                        <svg className="w-5 h-5 mr-3 text-blue-500" fill="currentColor" viewBox="0 0 20 20">
                          <path d="M15 8a3 3 0 10-2.977-2.63l-4.94 2.47a3 3 0 100 4.319l4.94 2.47a3 3 0 10.895-1.789l-4.94-2.47a3.027 3.027 0 000-.74l4.94-2.47C13.456 7.68 14.19 8 15 8z" />
                        </svg>
                        Shared Exams & Notes
                        {sharingUsers.length > 0 && (
                          <span className="ml-auto bg-blue-500 text-white text-xs rounded-full w-5 h-5 flex items-center justify-center">
                            {sharingUsers.length}
                          </span>
                        )}
                      </Link>
                      
                      {/* Settings Link */}
                      <Link 
                        href="/settings"
                        className="flex items-center px-4 py-2 text-sm text-gray-700  hover:bg-gray-400  rounded-md transition-colors"
                        onClick={() => setShowDropdown(false)}
                      >
                        <svg className="w-5 h-5 mr-3 text-gray-500" fill="currentColor" viewBox="0 0 20 20">
                          <path fillRule="evenodd" d="M11.49 3.17c-.38-1.56-2.6-1.56-2.98 0a1.532 1.532 0 01-2.286.948c-1.372-.836-2.942.734-2.106 2.106.54.886.061 2.042-.947 2.287-1.561.379-1.561 2.6 0 2.978a1.532 1.532 0 01.947 2.287c-.836 1.372.734 2.942 2.106 2.106a1.532 1.532 0 012.287.947c.379 1.561 2.6 1.561 2.978 0a1.533 1.533 0 012.287-.947c1.372.836 2.942-.734 2.106-2.106a1.533 1.533 0 01.947-2.287c1.561-.379 1.561-2.6 0-2.978a1.532 1.532 0 01-.947-2.287c.836-1.372-.734-2.942-2.106-2.106a1.532 1.532 0 01-2.287-.947zM10 13a3 3 0 100-6 3 3 0 000 6z" clipRule="evenodd" />
                        </svg>
                        Settings
                      </Link>
                      
                      {/* Logout Button */}
                      <form action="/auth/signout" method="post">
                        <button 
                          type="submit"
                          className="w-full flex items-center px-4 py-2 text-sm text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-900 dark:hover:bg-opacity-30 rounded-md transition-colors"
                        >
                          <svg className="w-5 h-5 mr-3" fill="currentColor" viewBox="0 0 20 20">
                            <path fillRule="evenodd" d="M3 3a1 1 0 00-1 1v12a1 1 0 001 1h12a1 1 0 001-1V7.414l-5-5H3zm7 2.414L14.586 10H10V5.414z" clipRule="evenodd" />
                            <path d="M9 14a1 1 0 100-2H4V4h5a1 1 0 100-2H4a2 2 0 00-2 2v8a2 2 0 002 2h5z" />
                          </svg>
                          Log out
                        </button>
                      </form>
                    </div>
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
                                <Link href={`/lessons/${lesson.id}`}>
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
                                <Link href={`/course/${topic.course_title || 'unknown'}/topic/${topic.title}`}>
                                  <div 
                                    className="w-full text-left px-3 py-2 rounded-md transition-colors duration-150 hover:bg-white hover:bg-opacity-30 dark:hover:bg-black dark:hover:bg-opacity-30"
                                    onClick={() => {
                                      setShowSearch(false); 
                                      setSearchQuery('');
                                    }}
                                  >
                                    <p className="font-medium">{topic.title}</p>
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
                            <Link href={`/lessons/${lesson.id}`}>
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
                            <Link href={`/course/${topic.course_title}/topic/${topic.title}`}>
                              <div 
                                className="w-full text-left px-3 py-2 rounded-md transition-colors duration-150 hover:bg-white hover:bg-opacity-30 dark:hover:bg-black dark:hover:bg-opacity-30"
                                onClick={() => {
                                  setShowSearch(false); 
                                  setSearchQuery('');
                                }}
                              >
                                <p className="font-medium">{topic.title}</p>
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
    </>
  );
};

export default Header; 