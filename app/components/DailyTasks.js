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
  FaHourglassHalf,
  FaBook,
  FaQuestion,
} from 'react-icons/fa6';
import { FaFileAlt } from "react-icons/fa";

import { useUser } from '../contexts/UserContext';
import { 
  fetchDailyTasksStatus,
  fetchUserActivities,
  claimTaskXP,
  autoClaimPastTaskXP
} from '../utils/userActivityTracker';

const DailyTasks = ({ onTaskUpdate }) => {
  const { user } = useUser();
  const [loading, setLoading] = useState(true);
  const [tasks, setTasks] = useState([]);
  const [completedTaskIds, setCompletedTaskIds] = useState([]);
  const [animation, setAnimation] = useState(null);
  const [autoClaimNotification, setAutoClaimNotification] = useState(null);

  // Define the daily tasks with their requirements and XP rewards
  const DAILY_TASKS = [
    {
      id: 'create_note',
      title: 'Create a Note',
      description: 'Create a new note in any of your lessons',
      icon: <FaNoteSticky className="text-blue-500" />,
      xp: 15,
      type: 'daily'
    },
    {
      id: 'create_summary',
      title: 'Create a Summary',
      description: 'Create a summary for any of your lessons or study materials',
      icon: <FaFileAlt className="text-indigo-500" />,
      xp: 20,
      type: 'daily'
    },
    {
      id: 'create_practice_question',
      title: 'Create a Practice Question',
      description: 'Create a practice question for any of your lessons',
      icon: <FaBrain className="text-yellow-500" />,
      xp: 20,
      type: 'daily'
    },
    {
      id: 'finish_assignment',
      title: 'Finish an Assignment',
      description: 'Complete an assignment by changing its status',
      icon: <FaClipboardCheck className="text-green-500" />,
      xp: 25,
      type: 'daily'
    },
    {
      id: 'use_flashcards',
      title: 'Learn with Flashcards',
      description: 'Study using flashcards in your exams or lessons',
      icon: <FaBook className="text-purple-500" />,
      xp: 20,
      type: 'daily'
    },
    {
      id: 'use_practice_questions',
      title: 'Learn with Practice Questions',
      description: 'Study using practice questions in your exams or lessons',
      icon: <FaQuestion className="text-pink-500" />,
      xp: 20,
      type: 'daily'
    },
    {
      id: 'complete_pomodoro',
      title: 'Complete Pomodoro Sessions',
      description: 'Finish at least one pomodoro study session for min. 30min',
      icon: <FaHourglassHalf className="text-orange-500" />,
      xp: 30,
      type: 'daily'
    }
  ];

  useEffect(() => {
    if (user?.id) {
      handleAutoClaimAndFetchTasks();
    }
  }, [user]);

  const handleAutoClaimAndFetchTasks = async () => {
    if (!user?.id) return;
    
    try {
      // First, auto-claim any past unclaimed tasks
      const autoClaimResult = await autoClaimPastTaskXP(user.id);
      
      // Show notification if tasks were auto-claimed
      if (autoClaimResult.success && autoClaimResult.xpGained > 0) {
        setAutoClaimNotification({
          xp: autoClaimResult.xpGained,
          count: autoClaimResult.tasks.length
        });
        
        // Clear notification after 5 seconds
        setTimeout(() => {
          setAutoClaimNotification(null);
        }, 5000);
      }
    } catch (error) {
      console.error('Error auto-claiming past tasks:', error);
    }
    
    // Then fetch today's tasks
    fetchDailyTasks();
  };

  const fetchDailyTasks = async () => {
    setLoading(true);
    try {
      // Get today's date in ISO format (YYYY-MM-DD)
      const today = new Date().toISOString().split('T')[0];
      console.log(`Checking daily tasks for date: ${today}`);
      
      // Verify user information
      if (!user || !user.id) {
        console.error('Missing user information - user:', user);
        setLoading(false);
        return;
      }
      
      // Fetch user profile data for claimed tasks
      const profile = await fetchUserActivities(user.id);
      if (!profile) {
        setLoading(false);
        return;
      }
      
      // Get daily claimed tasks
      const dailyClaimedTasks = (profile.daily_claimed_tasks || {})[today] || [];
      console.log('Previously claimed tasks for today:', dailyClaimedTasks);
      
      // Fetch task status from the centralized tracker
      const taskCompletionStatus = await fetchDailyTasksStatus(user.id, today);
      
      // Mark any claimed task as completed for consistency
      for (const taskId of dailyClaimedTasks) {
        if (DAILY_TASKS.some(t => t.id === taskId)) {
          taskCompletionStatus[taskId] = true;
        }
      }
      
      // Build completed tasks array
      const completedTasks = Object.entries(taskCompletionStatus)
        .filter(([_, completed]) => completed)
        .map(([taskId]) => taskId);
      
      // Create tasks array with completion and claimed status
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
      
      // Use centralized function to claim XP
      const success = await claimTaskXP(user.id, taskId, 'daily', task.xp, today);
      
      if (success) {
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
        await fetchDailyTasks();
        
        // Calculate how many unclaimed tasks remain after this claim
        const remainingUnclaimedCount = tasks.filter(t => 
          t.completed && !t.claimed && t.id !== taskId
        ).length;
        
        console.log(`Claimed ${taskId}. Remaining unclaimed tasks: ${remainingUnclaimedCount}`);
        
        // Call onTaskUpdate if provided to inform parent component
        if (typeof onTaskUpdate === 'function') {
          onTaskUpdate('daily', remainingUnclaimedCount);
        }
      }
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
      {autoClaimNotification && (
        <motion.div 
          initial={{ opacity: 0, y: -20 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -20 }}
          className="mb-4 p-3 bg-green-100 text-green-800 rounded-lg"
        >
          <div className="flex items-center">
            <FiDollarSign className="mr-2" />
            <span>
              <strong>+{autoClaimNotification.xp} XP</strong> automatically claimed from {autoClaimNotification.count} past completed {autoClaimNotification.count === 1 ? 'task' : 'tasks'}!
            </span>
          </div>
        </motion.div>
      )}
      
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
                    {task.title}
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