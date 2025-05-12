"use client";

import { useState, useEffect } from 'react';
import { motion } from 'framer-motion';
import { 
  FiCheck, 
  FiX, 
  FiChevronRight, 
  FiBookOpen, 
  FiClock, 
  FiLayers, 
  FiBookmark, 
  FiEdit3, 
  FiFileText, 
  FiStar, 
  FiList, 
  FiMap, 
  FiPlay,
  FiDollarSign,
  FiRefreshCw
} from 'react-icons/fi';
import { 
  FaBook, 
  FaBrain, 
  FaGraduationCap, 
  FaNoteSticky, 
  FaClipboardQuestion, 
  FaCertificate, 
  FaRegLightbulb, 
  FaHourglassHalf, 
  FaRocket 
} from 'react-icons/fa6';

import { useUser } from '../contexts/UserContext';
import {
  fetchNewUserTasksStatus,
  fetchUserActivities,
  claimTaskXP,
  autoClaimOnboardingTaskXP
} from '../utils/userActivityTracker';
import { supabase } from '../utils/supabase/client';

const NewUserTasks = ({ onTaskUpdate }) => {
  const { user } = useUser();
  const [loading, setLoading] = useState(true);
  const [tasks, setTasks] = useState([]);
  const [completedTaskIds, setCompletedTaskIds] = useState([]);
  const [showCompleted, setShowCompleted] = useState(true);
  const [animation, setAnimation] = useState(null);
  const [claimedTaskIds, setClaimedTaskIds] = useState([]);
  const [autoClaimNotification, setAutoClaimNotification] = useState(null);
  const [refreshing, setRefreshing] = useState(false);

  // Define the tasks with their requirements and XP rewards
  const NEW_USER_TASKS = [
    {
      id: 'create_course',
      title: 'Create a Course',
      description: 'Create your first course to organize your studies',
      icon: <FaBook className="text-blue-500" />,
      xp: 50,
      type: 'onboarding'
    },
    {
      id: 'create_topic',
      title: 'Create a Topic',
      description: 'Create a topic within a course to structure your learning',
      icon: <FiLayers className="text-green-500" />,
      xp: 30,
      type: 'onboarding'
    },
    {
      id: 'create_lesson',
      title: 'Create a Lesson',
      description: 'Create a lesson to add detailed content',
      icon: <FiBookOpen className="text-purple-500" />,
      xp: 40,
      type: 'onboarding'
    },
    {
      id: 'take_notes',
      title: 'Taking Notes',
      description: 'Take notes during your learning sessions',
      icon: <FaNoteSticky className="text-yellow-500" />,
      xp: 35,
      type: 'onboarding'
    },
    {
      id: 'add_practice',
      title: 'Add Practice & Mindmapping',
      description: 'Create practice questions and mind maps to enhance learning',
      icon: <FaClipboardQuestion className="text-red-500" />,
      xp: 45,
      type: 'onboarding'
    },
    {
      id: 'create_exam',
      title: 'Create an Exam/Assignment',
      description: 'Create an exam or assignment to test your knowledge',
      icon: <FaCertificate className="text-orange-500" />,
      xp: 60,
      type: 'onboarding'
    },
    {
      id: 'use_flashcards',
      title: 'Use Flashcard Mode',
      description: 'Study with flashcards to reinforce key concepts',
      icon: <FaRegLightbulb className="text-amber-500" />,
      xp: 35,
      type: 'onboarding'
    },
    {
      id: 'start_pomodoro',
      title: 'Start a Pomodoro Timer',
      description: 'Use the Pomodoro technique to improve focus',
      icon: <FaHourglassHalf className="text-indigo-500" />,
      xp: 25,
      type: 'onboarding'
    },
    {
      id: 'start_journey',
      title: 'Start your Learning Journey',
      description: 'Complete all onboarding tasks to begin your learning journey',
      icon: <FaRocket className="text-pink-500" />,
      xp: 100,
      type: 'onboarding',
      isMetaTask: true // This is completed when all other tasks are done
    },
  ];

  useEffect(() => {
    if (user?.id) {
      handleAutoClaimAndFetchTasks();
    }
  }, [user]);

  const handleAutoClaimAndFetchTasks = async () => {
    if (!user?.id) return;
    
    try {
      // First, auto-claim any unclaimed tasks
      const autoClaimResult = await autoClaimOnboardingTaskXP(user.id);
      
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
      console.error('Error auto-claiming onboarding tasks:', error);
    }
    
    // Then fetch user tasks
    fetchUserTasks();
  };

  const fetchUserTasks = async () => {
    setLoading(true);
    try {
      // Fetch user profile data for claimed tasks
      const profile = await fetchUserActivities(user.id);
      if (!profile) {
        setLoading(false);
        return;
      }
      
      // Get claimed tasks
      const claimedTasks = profile.claimed_tasks || [];
      setClaimedTaskIds(claimedTasks);
      
      // Fetch task status from the centralized tracker
      const taskStatus = await fetchNewUserTasksStatus(user.id);
      
      // Create tasks array with completion status
      const tasksWithStatus = NEW_USER_TASKS.map(task => {
        if (task.id === 'start_journey') {
          // For the meta task, check if all other tasks are completed
          const basicTasks = NEW_USER_TASKS.filter(t => !t.isMetaTask).map(t => t.id);
          const allBasicTasksCompleted = basicTasks.every(taskId => taskStatus[taskId]);
          return { ...task, completed: allBasicTasksCompleted };
        }
        
        return { 
          ...task, 
          completed: taskStatus[task.id] || false 
        };
      });
      
      setTasks(tasksWithStatus);
      setCompletedTaskIds(Object.keys(taskStatus).filter(key => taskStatus[key]));
    } catch (error) {
      console.error('Error fetching user tasks:', error);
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
      const success = await claimTaskXP(user.id, taskId, 'onboarding', task.xp);
      
      if (success) {
        // Update local state
        setClaimedTaskIds(prev => [...prev, taskId]);
        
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
        fetchUserTasks();
        
        // Call onTaskUpdate if provided to inform parent component
        if (typeof onTaskUpdate === 'function') {
          onTaskUpdate('onboarding');
        }
      }
    } catch (error) {
      console.error('Error claiming XP:', error);
    }
  };

  const refreshClaimedStatus = async () => {
    if (!user?.id) return;
    
    setRefreshing(true);
    try {
      // Get fresh data from the database
      const { data: profile, error } = await supabase
        .from('profiles')
        .select('claimed_tasks')
        .eq('id', user.id)
        .single();
      
      if (error) throw error;
      
      // Update local state with the latest claimed tasks
      const freshClaimedTasks = profile.claimed_tasks || [];
      setClaimedTaskIds(freshClaimedTasks);
      
      // Also refresh tasks to ensure everything is in sync
      await fetchUserTasks();
      
      // Show notification if there was a mismatch
      if (JSON.stringify(freshClaimedTasks.sort()) !== JSON.stringify([...claimedTaskIds].sort())) {
        setAutoClaimNotification({
          xp: 0,
          count: 0,
          message: "Task status refreshed from the database."
        });
        
        // Clear notification after 3 seconds
        setTimeout(() => {
          setAutoClaimNotification(null);
        }, 3000);
      }
    } catch (error) {
      console.error('Error refreshing claimed status:', error);
    } finally {
      setRefreshing(false);
    }
  };

  if (loading) {
    return (
      <div className="p-6 bg-white  rounded-xl shadow-md">
        <div className="animate-pulse flex space-x-4">
          <div className="flex-1 space-y-4 py-1">
            <div className="h-4 bg-gray-300     rounded w-3/4"></div>
            <div className="space-y-2">
              <div className="h-4 bg-gray-300     rounded"></div>
              <div className="h-4 bg-gray-300     rounded w-5/6"></div>
            </div>
          </div>
        </div>
      </div>
    );
  }

  const completedCount = tasks.filter(task => task.completed && !task.isMetaTask).length;
  const totalTasks = tasks.filter(task => !task.isMetaTask).length;
  const progressPercentage = Math.round((completedCount / totalTasks) * 100);

  return (
    <div className="p-6 bg-white   rounded-xl shadow-md">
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
              {autoClaimNotification.message || (
                <><strong>+{autoClaimNotification.xp} XP</strong> automatically claimed from {autoClaimNotification.count} completed onboarding {autoClaimNotification.count === 1 ? 'task' : 'tasks'}!</>
              )}
            </span>
          </div>
        </motion.div>
      )}
      
      <div className="flex justify-between items-center mb-6">
        <h2 className="text-2xl font-bold text-gray-800 ">
          New User Tasks
        </h2>
        <div className="flex items-center space-x-4">
          <div className="text-sm font-medium text-gray-500 ">
            {completedCount} of {totalTasks} completed
          </div>
          <button 
            onClick={refreshClaimedStatus}
            disabled={refreshing}
            className="text-sm text-blue-600 hover:text-blue-800 transition flex items-center"
          >
            {refreshing ? 'Refreshing...' : (
              <>
                <FiRefreshCw className="mr-1" /> Refresh Status
              </>
            )}
          </button>
        </div>
      </div>

      <div className="mb-6">
        <div className="w-full bg-gray-200     rounded-full h-2.5">
          <div
            className="bg-blue-600 h-2.5 rounded-full transition-all duration-500"
            style={{ width: `${progressPercentage}%` }}
          ></div>
        </div>
        <div className="mt-2 text-sm text-gray-600  text-right">
          {progressPercentage}% complete
        </div>
      </div>

      <div className="flex justify-end mb-4">
        <button
          onClick={() => setShowCompleted(!showCompleted)}
          className="text-sm text-blue-600   hover:text-blue-800  transition"
        >
          {showCompleted ? 'Hide completed tasks' : 'Show completed tasks'}
        </button>
      </div>

      <div className="space-y-4">
        {tasks
          .filter(task => showCompleted || !task.completed)
          .map((task) => (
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
                <div className="p-2 rounded-full bg-white   ">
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
                      {task.completed && (
                        claimedTaskIds.includes(task.id) ? (
                          <span className="px-3 py-1 text-xs bg-green-500 text-white rounded-full">
                            Completed
                          </span>
                        ) : (
                          <button
                            onClick={() => claimXp(task.id)}
                            className="px-3 py-1 text-xs bg-blue-500 hover:bg-blue-600 text-white rounded-full transition"
                          >
                            Claim
                          </button>
                        )
                      )}
                    </div>
                  </div>
                  <p className="text-sm text-gray-600  mt-1">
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

export default NewUserTasks; 