"use client";

import { useState, useEffect } from 'react';
import { motion } from 'framer-motion';
import Link from 'next/link';
import { FaTrophy, FaCalendarDay, FaArrowRight } from 'react-icons/fa';
import { useUser } from '../contexts/UserContext';
import { supabase } from '../utils/supabase/client';

const TasksWidget = () => {
  const { user } = useUser();
  const [loading, setLoading] = useState(true);
  const [isNewUser, setIsNewUser] = useState(true);
  const [onboardingProgress, setOnboardingProgress] = useState(0);
  const [dailyTasksProgress, setDailyTasksProgress] = useState(0);

  useEffect(() => {
    if (user?.id) {
      checkUserTasks();
    }
  }, [user]);

  const checkUserTasks = async () => {
    try {
      setLoading(true);
      
      // Check if the user has completed all onboarding tasks
      const { data, error } = await supabase
        .from('profiles')
        .select('claimed_tasks')
        .eq('id', user.id)
        .single();
        
      if (error) {
        console.error('Error fetching claimed tasks:', error);
        return;
      }
      
      const claimedTasks = data?.claimed_tasks || [];
      
      // If the user has completed the meta "start_journey" task, they're not a new user anymore
      const hasCompletedOnboarding = claimedTasks.includes('start_journey');
      setIsNewUser(!hasCompletedOnboarding);
      
      // Calculate onboarding progress (8 tasks excluding the meta task)
      const onboardingTaskCount = 8;
      const completedOnboardingTasks = claimedTasks.filter(taskId => 
        taskId !== 'start_journey'
      ).length;
      
      setOnboardingProgress(Math.min(
        Math.round((completedOnboardingTasks / onboardingTaskCount) * 100), 
        100
      ));
      
      // Get daily tasks progress
      const today = new Date().toISOString().split('T')[0];
      const { data: dailyData, error: dailyError } = await supabase
        .from('profiles')
        .select('daily_claimed_tasks')
        .eq('id', user.id)
        .single();
        
      if (!dailyError && dailyData) {
        const dailyClaimedTasks = (dailyData.daily_claimed_tasks || {})[today] || [];
        // Daily tasks are fixed at 6
        const dailyTaskCount = 6;
        setDailyTasksProgress(Math.round((dailyClaimedTasks.length / dailyTaskCount) * 100));
      }
      
    } catch (error) {
      console.error('Error checking user tasks:', error);
    } finally {
      setLoading(false);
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

  return (
    <div className="bg-white rounded-xl shadow-md overflow-hidden">
      <div className="p-6">
        <div className="flex justify-between items-center mb-4">
          <h2 className="text-xl font-bold text-gray-800">
            {isNewUser ? 'Get Started' : 'Your Tasks'}
          </h2>

        </div>
        
        {isNewUser ? (
          <div className="mb-6">
            <div className="flex items-center mb-2">
              <FaTrophy className="text-amber-500 mr-2" />
              <div className="text-base font-medium text-gray-700">Learning Journey</div>
              <div className="ml-auto text-sm font-medium text-gray-500">{onboardingProgress}%</div>
            </div>
            <div className="w-full bg-gray-200 rounded-full h-2.5">
              <div
                className="bg-blue-600 h-2.5 rounded-full transition-all duration-500"
                style={{ width: `${onboardingProgress}%` }}
              ></div>
            </div>
            <p className="mt-4 text-sm text-gray-600">
              Complete your onboarding tasks to get started with your learning journey. These tasks will help you discover all the features.
            </p>
            <Link href="/tasks">
              <motion.button
                whileHover={{ scale: 1.03 }}
                whileTap={{ scale: 0.98 }}
                className="mt-4 w-full bg-blue-600 hover:bg-blue-700 text-white font-medium py-2 px-4 rounded-md transition-colors duration-200 flex items-center justify-center"
              >
                <FaTrophy className="mr-2" /> Continue Learning Journey
              </motion.button>
            </Link>
          </div>
        ) : (
          <div>
            <div className="mb-4">
              <div className="flex items-center mb-2">
                <FaCalendarDay className="text-green-500 mr-2" />
                <div className="text-base font-medium text-gray-700">Daily Tasks</div>
                <div className="ml-auto text-sm font-medium text-gray-500">{dailyTasksProgress}%</div>
              </div>
              <div className="w-full bg-gray-200 rounded-full h-2.5">
                <div
                  className="bg-green-500 h-2.5 rounded-full transition-all duration-500"
                  style={{ width: `${dailyTasksProgress}%` }}
                ></div>
              </div>
            </div>
            <Link href="/tasks">
              <motion.button
                whileHover={{ scale: 1.03 }}
                whileTap={{ scale: 0.98 }}
                className="mt-2 w-full bg-blue-600 hover:bg-blue-700 text-white font-medium py-2 px-4 rounded-md transition-colors duration-200 flex items-center justify-center"
              >
                <FaCalendarDay className="mr-2" /> View Today's Tasks
              </motion.button>
            </Link>
          </div>
        )}
      </div>
    </div>
  );
};

export default TasksWidget; 