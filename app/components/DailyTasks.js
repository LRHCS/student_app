"use client";

import { useState, useEffect } from 'react';
import { motion } from 'framer-motion';
import { 
  FiCheck, 
  FiFileText, 
  FiClipboard, 
  FiDollarSign 
} from 'react-icons/fi';
import { 
  FaNoteSticky, 
  FaClipboardCheck, 
  FaBrain,
  FaHourglassHalf
} from 'react-icons/fa6';
import { supabase } from '../utils/supabase/client';
import { useUser } from '../contexts/UserContext';

const DailyTasks = () => {
  const { user } = useUser();
  const [loading, setLoading] = useState(true);
  const [tasks, setTasks] = useState([]);
  const [completedTaskIds, setCompletedTaskIds] = useState([]);
  const [animation, setAnimation] = useState(null);

  // Define the daily tasks with their requirements and XP rewards
  const DAILY_TASKS = [
    {
      id: 'create_note',
      name: 'Create a Note',
      description: 'Create a new note in any of your lessons',
      icon: <FaNoteSticky className="text-blue-500" />,
      xp: 15
    },
    {
      id: 'finish_assignment',
      name: 'Finish an Assignment',
      description: 'Complete an assignment by changing its status',
      icon: <FaClipboardCheck className="text-green-500" />,
      xp: 25
    },
    {
      id: 'use_flashcards',
      name: 'Learn with Study Materials',
      description: 'Study using flashcards or practice questions in your exams or lessons',
      icon: <FaBrain className="text-purple-500" />,
      xp: 20
    },
    {
      id: 'complete_pomodoro',
      name: 'Complete a Pomodoro Session',
      description: 'Finish at least one pomodoro study session',
      icon: <FaHourglassHalf className="text-orange-500" />,
      xp: 30
    }
  ];

  useEffect(() => {
    if (user?.id) {
      fetchDailyTasks();
    }
  }, [user]);

  const fetchDailyTasks = async () => {
    setLoading(true);
    try {
      const completedTasks = [];
      
      // Get today's date in ISO format (YYYY-MM-DD)
      const today = new Date().toISOString().split('T')[0];
      
      // Check for notes created today
      const { count: noteCount, error: noteError } = await supabase
        .from('lessons')
        .select('id', { count: 'exact', head: true })
        .eq('uid', user.id)
        .gte('updated_at', `${today}T00:00:00`)
        .lt('updated_at', `${today}T23:59:59`)
      
      if (!noteError && noteCount && noteCount > 0) {
        completedTasks.push('create_note');
      }

      // Check for assignments completed today
      const { count: assignmentCount, error: assignmentError } = await supabase
        .from('assignments')
        .select('id', { count: 'exact', head: true })
        .eq('uid', user.id)
        .eq('status', 2) // Assuming 2 is the "completed" status
        .gte('updated_at', `${today}T00:00:00`)
        .lt('updated_at', `${today}T23:59:59`);
      
      if (!assignmentError && assignmentCount && assignmentCount > 0) {
        completedTasks.push('finish_assignment');
      }

      // Check for learning activities (flashcards or practice questions) today
      let hasCompletedLearningTask = false;

      // 1. Check for flashcard usage in profile's daily_activity
      const { data: profile, error: profileError } = await supabase
        .from('profiles')
        .select('daily_activity, pomodoro_sessions')
        .eq('id', user.id)
        .single();
      
      if (!profileError && profile && profile.daily_activity) {
        const dailyActivity = profile.daily_activity || {};
        if (dailyActivity[today]?.flashcard_usage > 0) {
          hasCompletedLearningTask = true;
        }
      }

      // 2. Check for flashcard usage in exams table
      if (!hasCompletedLearningTask) {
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
            hasCompletedLearningTask = true;
          }
        }
      }

      // 3. Check for practice questions usage in lessons table
      if (!hasCompletedLearningTask) {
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
            hasCompletedLearningTask = true;
          }
        }
      }

      // Add the task if any learning activity was detected
      if (hasCompletedLearningTask) {
        completedTasks.push('use_flashcards');
      }

      // Check for completed pomodoro sessions today
      try {
        // Make sure we have a valid profile object
        if (profile) {
          // Safely access pomodoro_sessions with fallbacks
          const pomodoroSessions = profile.pomodoro_sessions || {};
          // Safely access today's sessions with a default empty object
          const todaysSessions = pomodoroSessions[today] || { count: 0 };
          
          // Check if any pomodoro sessions were completed today
          if (todaysSessions.count > 0) {
            completedTasks.push('complete_pomodoro');
          }
        }
      } catch (error) {
        console.error('Error checking pomodoro sessions:', error);
        // Continue execution even if there's an error
      }

      // Check if user has already claimed these tasks today
      const { data: claimedData, error: claimedError } = await supabase
        .from('profiles')
        .select('daily_claimed_tasks')
        .eq('id', user.id)
        .single();
      
      const dailyClaimedTasks = (claimedData?.daily_claimed_tasks || {})[today] || [];

      // Create tasks with completed status
      const tasksWithStatus = DAILY_TASKS.map(task => {
        return { 
          ...task, 
          completed: completedTasks.includes(task.id),
          claimed: dailyClaimedTasks.includes(task.id)
        };
      });

      setTasks(tasksWithStatus);
      setCompletedTaskIds(completedTasks);
    } catch (error) {
      console.error('Error fetching daily tasks:', error);
    } finally {
      setLoading(false);
    }
  };

  const claimXp = async (taskId) => {
    // Find the task
    const task = tasks.find(t => t.id === taskId);
    if (!task || !task.completed || task.claimed) return;

    try {
      // Get today's date in ISO format (YYYY-MM-DD)
      const today = new Date().toISOString().split('T')[0];
      
      // Check if the user has already claimed XP for this task
      const { data: profile, error } = await supabase
        .from('profiles')
        .select('daily_claimed_tasks, xp')
        .eq('id', user.id)
        .single();

      if (error) throw error;

      // Initialize daily_claimed_tasks if it doesn't exist
      const dailyClaimedTasks = profile.daily_claimed_tasks || {};
      const todaysTasks = dailyClaimedTasks[today] || [];
      
      // If already claimed, don't proceed
      if (todaysTasks.includes(taskId)) {
        return;
      }

      // Update daily claimed tasks
      todaysTasks.push(taskId);
      dailyClaimedTasks[today] = todaysTasks;

      // Update user's XP and mark task as claimed
      const { error: updateError } = await supabase
        .from('profiles')
        .update({
          xp: (profile.xp || 0) + task.xp,
          daily_claimed_tasks: dailyClaimedTasks
        })
        .eq('id', user.id);

      if (updateError) throw updateError;

      // Trigger animation
      setAnimation({
        taskId,
        xp: task.xp
      });

      // Reset animation after delay
      setTimeout(() => {
        setAnimation(null);
      }, 3000);

      // Refresh tasks
      fetchDailyTasks();
    } catch (error) {
      console.error('Error claiming XP:', error);
    }
  };

  if (loading) {
    return (
      <div className="p-6 bg-white  rounded-xl shadow-md">
        <div className="animate-pulse flex space-x-4">
          <div className="flex-1 space-y-4 py-1">
            <div className="h-4 bg-gray-300 dark:bg-gray-700 rounded w-3/4"></div>
            <div className="space-y-2">
              <div className="h-4 bg-gray-300 dark:bg-gray-700 rounded"></div>
              <div className="h-4 bg-gray-300 dark:bg-gray-700 rounded w-5/6"></div>
            </div>
          </div>
        </div>
      </div>
    );
  }

  const completedCount = tasks.filter(task => task.completed).length;
  const totalTasks = tasks.length;

  return (
    <div className="p-6 bg-white  rounded-xl shadow-md">
      <div className="flex justify-between items-center mb-6">
        <h2 className="text-2xl font-bold text-gray-800 ">
          Today's Tasks
        </h2>
        <div className="text-sm font-medium text-gray-500 ">
          {completedCount} of {totalTasks} completed
        </div>
      </div>

      <div className="space-y-4">
        {tasks.map((task) => (
          <motion.div
            key={task.id}
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.3 }}
            className={`p-4 rounded-lg border ${
              task.completed
                ? 'border-green-200 bg-green-50 '
                : 'border-gray-200 bg-gray-50 '
            }`}
          >
            <div className="flex items-start">
              <div className="p-2 rounded-full bg-white  mr-4">
                {task.icon}
              </div>
              <div className="flex-1">
                <div className="flex justify-between">
                  <h3 className="font-semibold text-gray-800  flex items-center">
                    {task.name}
                    {task.completed && (
                      <span className="ml-2 text-green-500 ">
                        <FiCheck />
                      </span>
                    )}
                  </h3>
                  <div className="flex items-center">
                    <span className="text-amber-500  font-semibold text-sm mr-2">
                      +{task.xp} XP
                    </span>
                    {task.completed && !task.claimed && (
                      <button
                        onClick={() => claimXp(task.id)}
                        className="px-3 py-1 text-xs bg-blue-500 hover:bg-blue-600 text-white rounded-full transition"
                      >
                        Claim
                      </button>
                    )}
                    {task.claimed && (
                      <span className="px-3 py-1 text-xs bg-gray-300 dark:bg-gray-700 text-gray-700 dark:text-gray-300 rounded-full">
                        Claimed
                      </span>
                    )}
                  </div>
                </div>
                <p className="text-sm text-gray-600 dark:text-gray-400 mt-1">
                  {task.description}
                </p>
                
                {/* XP Animation */}
                {animation && animation.taskId === task.id && (
                  <motion.div
                    initial={{ opacity: 0, y: 0 }}
                    animate={{ opacity: [0, 1, 1, 0], y: -50 }}
                    transition={{ duration: 2, times: [0, 0.2, 0.8, 1] }}
                    className="absolute text-lg font-bold text-yellow-500"
                  >
                    +{animation.xp} XP
                  </motion.div>
                )}
              </div>
            </div>
          </motion.div>
        ))}
      </div>
    </div>
  );
};

export default DailyTasks; 