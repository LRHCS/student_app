"use client";

import { useState, useEffect } from 'react';
import { motion } from 'framer-motion';
import { 
  FiCheck, 
  FiFileText,
} from 'react-icons/fi';
import { 
  FaBook,
  FaPencilAlt,
  FaNoteSticky,
  FaClipboardList,
  FaBrain,
} from 'react-icons/fa';

import { supabase } from '../utils/supabase/client';
import { useUser } from '../contexts/UserContext';

const WeeklyTasks = ({ onTaskUpdate }) => {
  const { user } = useUser();
  const [loading, setLoading] = useState(true);
  const [tasks, setTasks] = useState([]);
  const [completedTaskIds, setCompletedTaskIds] = useState([]);
  const [animation, setAnimation] = useState(null);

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
      fetchWeeklyTasks();
    }
  }, [user]);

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
      
      console.log(`Checking weekly tasks from ${weekStart} to ${weekEnd}`);
      
      // First fetch user profile data
      const { data: profile, error: profileError } = await supabase
        .from('profiles')
        .select('weekly_claimed_tasks, flashcard_usage, daily_activity')
        .eq('id', user.id)
        .single();
      
      if (profileError) {
        console.error('Error fetching user profile:', profileError);
        return;
      }
      
      // Check if user has already claimed these tasks this week
      const weekId = `${weekStart}_${weekEnd}`;
      const weeklyClaimedTasks = (profile?.weekly_claimed_tasks || {})[weekId] || [];
      console.log('Previously claimed tasks for this week:', weeklyClaimedTasks);
      
      // Initialize task completion tracking
      const completedTasks = [];
      const taskCompletionStatus = {
        practice_exams: false,
        review_flashcards: false,
        complete_assignments: false
      };
      
      // Check practice exams completed this week
      // Get all exams that have been updated this week
      const { data: examsData, error: examsError } = await supabase
        .from('exams')
        .select('id, practice_exam_count, updated_at')
        .eq('uid', user.id)
        .gte('updated_at', `${weekStart}T00:00:00`)
        .lte('updated_at', `${weekEnd}T23:59:59`);
      
      if (!examsError && examsData && examsData.length > 0) {
        // Sum up all practice_exam_count values from exams updated this week
        let weeklyPracticeExamCount = 0;
        
        examsData.forEach(exam => {
          // Only count if practice_exam_count exists and is a number
          if (exam.practice_exam_count && typeof exam.practice_exam_count === 'number') {
            weeklyPracticeExamCount += exam.practice_exam_count;
          }
        });
        
        console.log(`User has completed ${weeklyPracticeExamCount} practice exams this week`);
        
        // Mark task as completed if user has done at least 2 practice exams
        if (weeklyPracticeExamCount >= 2) {
          taskCompletionStatus.practice_exams = true;
        }
      }
      
      // Check flashcard usage this week
      // Calculate weekly flashcard usage from daily_activity
      let weeklyFlashcardCount = 0;
      
      if (profile?.daily_activity) {
        // Sum up flashcard usage for each day of the current week
        for (let d = new Date(weekStart); d <= new Date(weekEnd); d.setDate(d.getDate() + 1)) {
          const dateStr = d.toISOString().split('T')[0];
          weeklyFlashcardCount += (profile.daily_activity[dateStr]?.flashcard_usage || 0);
        }
        
        console.log(`User has reviewed ${weeklyFlashcardCount} flashcards this week`);
        
        // Mark as completed if they've done 150+ flashcards
        if (weeklyFlashcardCount >= 150) {
          taskCompletionStatus.review_flashcards = true;
        }
      }
      
      // Check assignments completed this week
      const { count: assignmentCount, error: assignmentError } = await supabase
        .from('assignments')
        .select('id', { count: 'exact', head: true })
        .eq('uid', user.id)
        .eq('status', 2) // Assuming 2 is the "completed" status
        .gte('updated_at', `${weekStart}T00:00:00`)
        .lte('updated_at', `${weekEnd}T23:59:59`);
      
      if (!assignmentError && assignmentCount && assignmentCount >= 3) {
        taskCompletionStatus.complete_assignments = true;
      }
      
      // Any task that was already claimed should be considered completed
      for (const taskId of weeklyClaimedTasks) {
        if (WEEKLY_TASKS.some(t => t.id === taskId)) {
          taskCompletionStatus[taskId] = true;
        }
      }
      
      // Build the final tasks array with completion status
      for (const [taskId, isCompleted] of Object.entries(taskCompletionStatus)) {
        if (isCompleted) {
          completedTasks.push(taskId);
        }
      }
      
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
      // Get start and end of current week for the week ID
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

      // Check if the user has already claimed XP for this task
      const { data: profile, error } = await supabase
        .from('profiles')
        .select('weekly_claimed_tasks, xp')
        .eq('id', user.id)
        .single();

      if (error) throw error;

      const weeklyClaimedTasks = profile.weekly_claimed_tasks || {};
      const thisWeekClaimedTasks = weeklyClaimedTasks[weekId] || [];
      
      // If already claimed, don't proceed
      if (thisWeekClaimedTasks.includes(taskId)) {
        return;
      }

      // Update user's XP and mark task as claimed
      const updatedWeeklyClaimedTasks = {
        ...weeklyClaimedTasks,
        [weekId]: [...thisWeekClaimedTasks, taskId]
      };
      
      const { error: updateError } = await supabase
        .from('profiles')
        .update({
          xp: (profile.xp || 0) + task.xp,
          weekly_claimed_tasks: updatedWeeklyClaimedTasks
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
      fetchWeeklyTasks();
      
      // Call onTaskUpdate if provided to inform parent component that counts need to be refreshed
      if (typeof onTaskUpdate === 'function') {
        onTaskUpdate('weekly');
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