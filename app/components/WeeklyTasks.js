"use client";

import { useState, useEffect } from 'react';
import { motion } from 'framer-motion';
import { 
  FiCheck, 
  FiFileText,
  FiDollarSign
} from 'react-icons/fi';
import { 
  FaBook,
  FaPencilAlt,
  FaNoteSticky,
  FaClipboardList,
  FaBrain,
} from 'react-icons/fa';

import { useUser } from '../contexts/UserContext';
import {
  fetchWeeklyTasksStatus,
  fetchUserActivities,
  claimTaskXP,
  autoClaimPastWeeklyTaskXP
} from '../utils/userActivityTracker';

const WeeklyTasks = ({ onTaskUpdate }) => {
  const { user } = useUser();
  const [loading, setLoading] = useState(true);
  const [tasks, setTasks] = useState([]);
  const [completedTaskIds, setCompletedTaskIds] = useState([]);
  const [animation, setAnimation] = useState(null);
  const [autoClaimNotification, setAutoClaimNotification] = useState(null);

  // Define the weekly tasks with their requirements and XP rewards
  const WEEKLY_TASKS = [
    {
      id: 'practice_exams',
      title: '2 Practice Exams',
      description: 'Complete two practice exams this week',
      icon: <FaClipboardList className="text-purple-500" />,
      xp: 75,
      type: 'weekly'
    },
    {
      id: 'review_flashcards',
      title: '150 Flashcards + Practice Questions',
      description: 'Review at least 150 flashcards and practice questions',
      icon: <FaBrain className="text-blue-500" />,
      xp: 60,
      type: 'weekly'
    },
    {
      id: 'complete_assignments',
      title: '3 Assignments',
      description: 'Complete three assignments this week',
      icon: <FaPencilAlt className="text-green-500" />,
      xp: 90,
      type: 'weekly'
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
      const autoClaimResult = await autoClaimPastWeeklyTaskXP(user.id);
      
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
      console.error('Error auto-claiming past weekly tasks:', error);
    }
    
    // Then fetch this week's tasks
    fetchWeeklyTasks();
  };

  const fetchWeeklyTasks = async () => {
    setLoading(true);
    try {
      // Get start and end of current week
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
      
      console.log(`Checking weekly tasks from ${weekStart} to ${weekEnd}`);
      
      // Fetch user profile data for claimed tasks
      const profile = await fetchUserActivities(user.id);
      if (!profile) {
        setLoading(false);
        return;
      }
      
      // Get weekly claimed tasks
      const weeklyClaimedTasks = (profile.weekly_claimed_tasks || {})[weekId] || [];
      console.log('Previously claimed tasks for this week:', weeklyClaimedTasks);
      
      // Fetch task status from the centralized tracker
      const taskCompletionStatus = await fetchWeeklyTasksStatus(user.id, weekStart, weekEnd);
      
      // Mark any claimed task as completed for consistency
      for (const taskId of weeklyClaimedTasks) {
        if (WEEKLY_TASKS.some(t => t.id === taskId)) {
          taskCompletionStatus[taskId] = true;
        }
      }
      
      // Build completed tasks array
      const completedTasks = Object.entries(taskCompletionStatus)
        .filter(([_, completed]) => completed)
        .map(([taskId]) => taskId);
      
      // Create tasks array with completion and claimed status
      const tasksWithStatus = WEEKLY_TASKS.map(task => {
        return { 
          ...task, 
          completed: completedTasks.includes(task.id),
          claimed: weeklyClaimedTasks.includes(task.id)
        };
      });
      
      setTasks(tasksWithStatus);
      setCompletedTaskIds(completedTasks);
    } catch (error) {
      console.error('Error fetching weekly tasks:', error);
    } finally {
      setLoading(false);
    }
  };

  const claimXp = async (taskId) => {
    // Find the task
    const task = tasks.find(t => t.id === taskId);
    if (!task || !task.completed) return;

    try {
      // Use centralized function to claim XP
      const success = await claimTaskXP(user.id, taskId, 'weekly', task.xp);
      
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
        fetchWeeklyTasks();
        
        // Call onTaskUpdate if provided to inform parent component
        if (typeof onTaskUpdate === 'function') {
          onTaskUpdate('weekly');
        }
      }
    } catch (error) {
      console.error('Error claiming XP:', error);
    }
  };

  if (loading) {
    return (
      <div className="p-6 bg-white rounded-xl shadow-md">
        <div className="animate-pulse flex space-x-4">
          <div className="flex-1 space-y-4 py-1">
            <div className="h-4 bg-gray-300 rounded w-3/4"></div>
            <div className="space-y-2">
              <div className="h-4 bg-gray-300 rounded"></div>
              <div className="h-4 bg-gray-300 rounded w-5/6"></div>
            </div>
          </div>
        </div>
      </div>
    );
  }

  const completedCount = tasks.filter(task => task.completed).length;
  const totalTasks = tasks.length;

  return (
    <div className="p-6 bg-white rounded-xl shadow-md">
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
              <strong>+{autoClaimNotification.xp} XP</strong> automatically claimed from {autoClaimNotification.count} past weekly {autoClaimNotification.count === 1 ? 'task' : 'tasks'}!
            </span>
          </div>
        </motion.div>
      )}
      
      <div className="flex justify-between items-center mb-6">
        <h2 className="text-2xl font-bold text-gray-800">
          This Week's Tasks
        </h2>
        <div className="text-sm font-medium text-gray-500">
          {completedCount} of {totalTasks} completed
        </div>
      </div>

      <div className="mb-6">
        <div className="w-full bg-gray-200 rounded-full h-2.5">
          <div
            className="bg-blue-600 h-2.5 rounded-full transition-all duration-500"
            style={{ width: `${(completedCount / totalTasks) * 100}%` }}
          ></div>
        </div>
        <div className="mt-2 text-sm text-gray-600 text-right">
          {Math.round((completedCount / totalTasks) * 100)}% complete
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
                ? 'border-green-200 bg-green-50'
                : 'border-gray-200 bg-gray-50'
            }`}
          >
            <div className="flex items-start">
              <div className="p-2 rounded-full bg-white mr-4">
                {task.icon}
              </div>
              <div className="flex-1">
                <div className="flex justify-between">
                  <h3 className="font-semibold text-gray-800 flex items-center">
                    {task.title}
                    {task.completed && (
                      <span className="ml-2 text-green-500">
                        <FiCheck />
                      </span>
                    )}
                  </h3>
                  <div className="flex items-center">
                    <span className="text-amber-500 font-semibold text-sm mr-2">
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
                      <span className="px-3 py-1 text-xs bg-gray-300 text-gray-700 rounded-full">
                        Claimed
                      </span>
                    )}
                  </div>
                </div>
                <p className="text-sm text-gray-600 mt-1">
                  {task.description}
                </p>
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

export default WeeklyTasks; 