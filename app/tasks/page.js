"use client";

import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { motion } from 'framer-motion';
import { FaTrophy, FaCalendarDay } from 'react-icons/fa';
import { useUser } from '../contexts/UserContext';
import NewUserTasks from '../components/NewUserTasks';
import DailyTasks from '../components/DailyTasks';
import { supabase } from '../utils/supabase/client';
import Link from 'next/link';
import { FaArrowLeft } from 'react-icons/fa';

export default function TasksPage() {
  const router = useRouter();
  const { user, loading: userLoading } = useUser();
  const [activeTab, setActiveTab] = useState('daily');
  const [allLearningTasksCompleted, setAllLearningTasksCompleted] = useState(false);
  const [checkingTasks, setCheckingTasks] = useState(true);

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
        
        // If all tasks are completed and Learning Journey tab is active, switch to Daily Tasks
        if (hasCompletedAllTasks && activeTab === 'onboarding') {
          setActiveTab('daily');
        }
      } catch (error) {
        console.error('Error checking learning tasks:', error);
      } finally {
        setCheckingTasks(false);
      }
    };
    
    checkLearningTasks();
  }, [user, activeTab]);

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

  return (
    <div className="min-h-screen  py-12 px-4 sm:px-6 lg:px-8">
        <Link href="/dashboard" className="flex items-center gap-2">
          <FaArrowLeft className="" /> 
          <p >Dashboard</p>
        </Link>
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
          <div className="bg-white  rounded-lg p-1 flex">
            <button
              className={`px-4 py-2 rounded-md font-medium transition-colors ${
                activeTab === 'daily'
                  ? 'bg-blue-500 text-white'
                    : 'text-gray-700  hover:bg-gray-100 '
              }`}
              onClick={() => setActiveTab('daily')}
            >
              <div className="flex items-center">
                <FaCalendarDay className="mr-2" />
                Daily Tasks
              </div>
            </button>
            
            {/* Only show Learning Journey button if not all tasks are completed */}
            {!allLearningTasksCompleted && (
              <button
                className={`px-4 py-2 rounded-md font-medium transition-colors ml-2 ${
                  activeTab === 'onboarding'
                    ? 'bg-blue-500 text-white'
                    : 'text-gray-700   hover:bg-gray-100  '
                }`}
                onClick={() => setActiveTab('onboarding')}
              >
                <div className="flex items-center">
                  <FaTrophy className="mr-2" />
                  Learning Journey
                </div>
              </button>
            )}
          </div>
        </div>

        {/* Tab content */}
        <div className="bg-white  shadow-xl rounded-xl overflow-hidden">
          <div className="px-6 py-8 sm:p-10">
            {activeTab === 'daily' && <DailyTasks />}
            {activeTab === 'onboarding' && <NewUserTasks />}
          </div>
        </div>
      </motion.div>
    </div>
  );
} 