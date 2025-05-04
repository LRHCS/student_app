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

import { supabase } from '../utils/supabase/client';
import { useUser } from '../contexts/UserContext';

const DailyTasks = ({ onTaskUpdate }) => {
  const { user } = useUser();
  const [loading, setLoading] = useState(true);
  const [tasks, setTasks] = useState([]);
  const [completedTaskIds, setCompletedTaskIds] = useState([]);
  const [animation, setAnimation] = useState(null);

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
      fetchDailyTasks();
    }
  }, [user]);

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
      console.log(`Checking daily tasks for user: ${user.id}`);
      
      // First fetch user profile data (needed for several checks)
      const { data: profile, error: profileError } = await fetchUserProfile(user.id);
      
      if (profileError) {
        console.error('Error fetching user profile:', profileError);
        return;
      }
      
      // 4. Check if user has already claimed these tasks today
      const { data: claimedData, error: claimedError } = await supabase
        .from('profiles')
        .select('daily_claimed_tasks')
        .eq('id', user.id)
        .single();
      
      if (claimedError) {
        console.error('Error fetching claimed tasks:', claimedError);
      }
      
      const dailyClaimedTasks = (claimedData?.daily_claimed_tasks || {})[today] || [];
      console.log('Previously claimed tasks for today:', dailyClaimedTasks);
      
      // Initialize task completion tracking
      const completedTasks = [];
      const taskCompletionStatus = {
        create_note: false,
        create_summary: false,
        create_practice_question: false,
        finish_assignment: false,
        use_flashcards: false,
        use_practice_questions: false,
        complete_pomodoro: false
      };
      
      // Check basic tasks (notes and assignments)
      await checkBasicTasks(user.id, today, taskCompletionStatus);
      
      // 1. Check profile's daily activity for tracking data
      checkProfileDailyActivity(profile, today, taskCompletionStatus);
      
      // 2. If learning tasks not completed, check the lessons and exams tables
      if (!taskCompletionStatus.use_flashcards || 
          !taskCompletionStatus.use_practice_questions || 
          !taskCompletionStatus.create_summary ||
          !taskCompletionStatus.create_practice_question) {
        console.log('Some tasks not yet marked as completed, checking lessons and exams');
        await checkLessonsAndExams(user.id, today, taskCompletionStatus);
      }
      
      // 3. Check pomodoro sessions
      checkPomodoroSessions(profile, today, taskCompletionStatus);
      
      // IMPORTANT: Any task that was already claimed should be considered completed
      // This ensures consistency between claimed and completed states
      for (const taskId of dailyClaimedTasks) {
        if (DAILY_TASKS.some(t => t.id === taskId)) {
          taskCompletionStatus[taskId] = true;
        }
      }
      
      // Log the final task completion status for debugging
      console.log('Final task completion status:', { ...taskCompletionStatus });
      
      // Special log for create_practice_question task, which is our focus
      console.log(`create_practice_question task status: ${taskCompletionStatus.create_practice_question ? 'COMPLETED' : 'NOT COMPLETED'}`);
      
      // Build the final tasks array with completion status
      for (const [taskId, isCompleted] of Object.entries(taskCompletionStatus)) {
        if (isCompleted) {
          completedTasks.push(taskId);
        }
      }
      
      const tasksWithStatus = DAILY_TASKS.map(task => {
        return { 
          ...task, 
          completed: completedTasks.includes(task.id),
          claimed: dailyClaimedTasks.includes(task.id)
        };
      });
      
      // Extra validation step: ensure any claimed task is also marked as completed
      const validatedTasks = tasksWithStatus.map(task => {
        if (task.claimed && !task.completed) {
          console.log(`Task ${task.id} was claimed but not marked as completed - fixing inconsistency`);
          return {
            ...task,
            completed: true
          };
        }
        return task;
      });
      
      setTasks(validatedTasks);
      setCompletedTaskIds(completedTasks);
    } catch (error) {
      console.error('Error fetching daily tasks:', error);
    } finally {
      setLoading(false);
    }
  };
  
  // Helper function to fetch user profile
  const fetchUserProfile = async (userId) => {
    try {
      return await supabase
        .from('profiles')
        .select('daily_activity, pomodoro_sessions')
        .eq('id', userId)
        .single();
    } catch (error) {
      console.error('Error in fetchUserProfile:', error);
      return { error };
    }
  };
  
  // Helper function to check basic tasks (notes and assignments)
  const checkBasicTasks = async (userId, today, taskStatus) => {
    try {
      // Check for notes created today
      const { count: noteCount, error: noteError } = await supabase
        .from('lessons')
        .select('id', { count: 'exact', head: true })
        .eq('uid', userId)
        .gte('updated_at', `${today}T00:00:00`)
        .lt('updated_at', `${today}T23:59:59`);
      
      if (!noteError && noteCount && noteCount > 0) {
        taskStatus.create_note = true;
      }

      // Check for assignments completed today
      const { count: assignmentCount, error: assignmentError } = await supabase
        .from('assignments')
        .select('id', { count: 'exact', head: true })
        .eq('uid', userId)
        .eq('status', 2) // Assuming 2 is the "completed" status
        .gte('updated_at', `${today}T00:00:00`)
        .lt('updated_at', `${today}T23:59:59`);
      
      if (!assignmentError && assignmentCount && assignmentCount > 0) {
        taskStatus.finish_assignment = true;
      }
    } catch (error) {
      console.error('Error in checkBasicTasks:', error);
    }
  };
  
  // Helper function to check profile's daily activity for task completion
  const checkProfileDailyActivity = (profile, today, taskStatus) => {
    try {
      if (profile?.daily_activity) {
        const dailyActivity = profile.daily_activity[today] || {};
        
        // Check for flashcard usage
        if (dailyActivity.flashcard_usage > 0) {
          taskStatus.use_flashcards = true;
          console.log(`Found flashcard usage in daily activity: ${dailyActivity.flashcard_usage}`);
        }
        
        // Check for practice questions usage
        if (dailyActivity.practice_question_usage > 0) {
          taskStatus.use_practice_questions = true;
          console.log(`Found practice question usage in daily activity: ${dailyActivity.practice_question_usage}`);
        }
        
        // Check for general activity that might indicate flashcard or practice question usage
        if (dailyActivity.study_mode_usage || dailyActivity.active_recall_usage) {
          taskStatus.use_flashcards = true;
          taskStatus.use_practice_questions = true;
          console.log('Found general study mode or active recall usage in daily activity');
        }
      }
    } catch (error) {
      console.error('Error in checkProfileDailyActivity:', error);
    }
  };
  
  // Helper function to check lessons and exams for learning activities
  const checkLessonsAndExams = async (userId, today, taskStatus) => {
    try {
      // Only check if needed (tasks not already completed)
      const needToCheckFlashcards = !taskStatus.use_flashcards;
      const needToCheckPracticeQuestions = !taskStatus.use_practice_questions;
      const needToCheckSummary = !taskStatus.create_summary;
      const needToCheckPracticeQuestionsCreation = !taskStatus.create_practice_question;
      
      console.log('Checking learning activities with status:', {
        needToCheckFlashcards,
        needToCheckPracticeQuestions,
        needToCheckSummary,
        needToCheckPracticeQuestionsCreation,
        userId
      });
      
      // 1. Check exams if needed
      if (needToCheckFlashcards || needToCheckPracticeQuestions) {
        await checkExams(userId, today, taskStatus);
      }
      
      // 2. Check lessons if still needed
      if (needToCheckFlashcards || needToCheckPracticeQuestions || 
          needToCheckSummary || needToCheckPracticeQuestionsCreation) {
        console.log(`Calling checkLessons with userId: ${userId}`);
        await checkLessons(userId, today, taskStatus);
      }
    } catch (error) {
      console.error('Error in checkLessonsAndExams:', error);
    }
  };
  
  // Helper function to check exams for flashcards and practice questions
  const checkExams = async (userId, today, taskStatus) => {
    try {
      // Skip if both tasks are already completed
      if (taskStatus.use_flashcards && taskStatus.use_practice_questions) {
        return;
      }
      
      const { data: examsData, error: examsError } = await supabase
        .from('exams')
        .select('flashcards, updated_at')
        .eq('uid', userId)
        .gte('updated_at', `${today}T00:00:00`)
        .lt('updated_at', `${today}T23:59:59`);
        
      if (examsError || !examsData || examsData.length === 0) {
        return;
      }
      
      // Check each exam
      for (const exam of examsData) {
        // Skip if both tasks are already completed
        if (taskStatus.use_flashcards && taskStatus.use_practice_questions) {
          break;
        }
        
        if (!exam.flashcards?.questions) {
          continue;
        }
        
        // First, check if there are any interactions with questions today (for either type)
        const todaysInteractions = exam.flashcards.questions.filter(q => 
          q.lastRated && q.lastRated.startsWith(today)
        );
        
        if (todaysInteractions.length === 0) {
          continue; // No interactions today with this exam's questions
        }
        
        // If the exam was updated today and has questions with lastRated today,
        // we'll mark both flashcards and practice questions as completed
        // This ensures better compatibility with existing data structures
        if (todaysInteractions.length > 0) {
          taskStatus.use_flashcards = true;
          taskStatus.use_practice_questions = true;
          break;
        }
        
        // Original logic (keeping as fallback)
        // Check for flashcards
        if (!taskStatus.use_flashcards) {
          const hasFlashcardActivity = exam.flashcards.questions.some(q => 
            q.lastRated && 
            q.lastRated.startsWith(today) &&
            (!q.type || q.type === 'flashcard' || q.type === 'basic')
          );
          
          if (hasFlashcardActivity) {
            taskStatus.use_flashcards = true;
          }
        }
        
        // Check for practice questions
        if (!taskStatus.use_practice_questions) {
          const hasPracticeActivity = exam.flashcards.questions.some(q => 
            q.lastRated && 
            q.lastRated.startsWith(today) &&
            (q.type === 'practice' || q.type === 'quiz' || q.options || q.explanation)
          );
          
          if (hasPracticeActivity) {
            taskStatus.use_practice_questions = true;
          }
        }
      }
    } catch (error) {
      console.error('Error in checkExams:', error);
    }
  };
  
  // Helper function to check lessons for flashcards, practice questions, and summaries
  const checkLessons = async (userId, today, taskStatus) => {
    try {
      console.log('Checking lessons for practice questions creation (create_practice_question task)');
      // Skip if all tasks are already completed
      if (taskStatus.use_flashcards && 
          taskStatus.use_practice_questions && 
          taskStatus.create_summary &&
          taskStatus.create_practice_question) {
        return;
      }
      
      const selectFields = [];
      
      // Only select what we need
      if (!taskStatus.use_flashcards || !taskStatus.use_practice_questions) {
        selectFields.push('practice_question', 'flashcards');
      }
      
      if (!taskStatus.create_summary) {
        selectFields.push('summary', 'last_summary_update');
      }
      
      if (!taskStatus.create_practice_question) {
        selectFields.push('last_practice_questions_update');
        console.log('Adding last_practice_questions_update to query fields');
      }
      
      const { data: lessonsData, error: lessonsError } = await supabase
        .from('lessons')
        .select(selectFields.join(', ') + ', updated_at')
        .eq('uid', userId)
        .gte('updated_at', `${today}T00:00:00`)
        .lt('updated_at', `${today}T23:59:59`);
        
      if (lessonsError || !lessonsData || lessonsData.length === 0) {
        // If no lessons were found with updated_at today, try to find lessons with last_summary_update today
        if (!taskStatus.create_summary) {
          const { data: summaryLessons, error: summaryError } = await supabase
            .from('lessons')
            .select('summary, last_summary_update')
            .eq('uid', userId)
            .gte('last_summary_update', `${today}T00:00:00`)
            .lt('last_summary_update', `${today}T23:59:59`);
            
          if (!summaryError && summaryLessons && summaryLessons.length > 0) {
            // Check if any of these lessons have a non-empty summary
            taskStatus.create_summary = summaryLessons.some(lesson => 
              lesson.summary && lesson.summary.trim() !== ''
            );
            
            if (taskStatus.create_summary) {
              console.log('Found summary created today based on last_summary_update field');
            }
          }
        }
        
        // Also try to find lessons with last_practice_questions_update today
        if (!taskStatus.create_practice_question) {
          const { data: practiceQuestionLessons, error: practiceQuestionError } = await supabase
            .from('lessons')
            .select('last_practice_questions_update')
            .eq('uid', userId)
            .gte('last_practice_questions_update', `${today}T00:00:00`)
            .lt('last_practice_questions_update', `${today}T23:59:59`);
            
          if (!practiceQuestionError && practiceQuestionLessons && practiceQuestionLessons.length > 0) {
            taskStatus.create_practice_question = true;
            console.log('Found practice question created today based on last_practice_questions_update field in additional check');
          }
        }
        
        // If both checks were performed and at least one was successful, return
        if ((taskStatus.create_summary && !taskStatus.create_practice_question) || 
            (!taskStatus.create_summary && taskStatus.create_practice_question) ||
            (taskStatus.create_summary && taskStatus.create_practice_question)) {
          return;
        }
        
        return;
      }
      
      for (const lesson of lessonsData) {
        // Check for practice questions created today by looking at last_practice_questions_update field
        if (!taskStatus.create_practice_question && lesson.last_practice_questions_update) {
          console.log(`Found lesson with last_practice_questions_update: ${lesson.last_practice_questions_update}`);
          try {
            const lastUpdateDate = new Date(lesson.last_practice_questions_update);
            const todayDate = new Date(today);
            
            const isSameDay = lastUpdateDate.getFullYear() === todayDate.getFullYear() &&
                lastUpdateDate.getMonth() === todayDate.getMonth() &&
                lastUpdateDate.getDate() === todayDate.getDate();
                
            console.log(`Comparing dates - lastUpdateDate: ${lastUpdateDate.toISOString()}, todayDate: ${todayDate.toISOString()}, isSameDay: ${isSameDay}`);
            
            if (isSameDay) {
              taskStatus.create_practice_question = true;
              console.log('Found practice question created today based on last_practice_questions_update field from initial query');
            }
          } catch (e) {
            console.error('Error parsing last_practice_questions_update date:', e);
          }
        }
        
        // If we find any lesson with questions that have lastRated today,
        // mark both flashcards and practice questions as used
        const hasFlashcardQuestions = lesson.flashcards?.questions?.some(q => 
          q.lastRated && q.lastRated.startsWith(today)
        );
        
        const hasPracticeQuestions = lesson.practice_question?.questions?.some(q => 
          q.lastRated && q.lastRated.startsWith(today)
        );
        
        if (hasFlashcardQuestions) {
          taskStatus.use_flashcards = true;
          // If we rate any questions today, mark practice questions as complete too
          taskStatus.use_practice_questions = true;
        }
        
        if (hasPracticeQuestions) {
          // If we've interacted with practice_question, mark both as complete
          taskStatus.use_practice_questions = true;
          taskStatus.use_flashcards = true;
        }
        
        // If we've marked both tasks as complete, move on to check for summaries
        if (taskStatus.use_flashcards && taskStatus.use_practice_questions) {
          break;
        }
      }
      
      // Original logic as fallback (keeping it but won't usually need to run)
      // Check for flashcards
      if (!taskStatus.use_flashcards) {
        taskStatus.use_flashcards = lessonsData.some(lesson => {
          // Check in flashcards field
          if (lesson.flashcards?.questions?.some(q => 
              q.lastRated && 
              q.lastRated.startsWith(today) &&
              (!q.type || q.type === 'flashcard' || q.type === 'basic')
            )) {
            return true;
          }
          
          // Check in practice_question field for basic flashcards
          if (lesson.practice_question?.questions?.some(q =>
              q.lastRated && 
              q.lastRated.startsWith(today) &&
              (!q.type || q.type === 'flashcard' || q.type === 'basic') &&
              !q.options && !q.explanation
            )) {
            return true;
          }
          
          // Check alternative format
          return lesson.flashcard_activity?.[today] > 0;
        });
      }
      
      // Check for practice questions
      if (!taskStatus.use_practice_questions) {
        taskStatus.use_practice_questions = lessonsData.some(lesson => {
          // Check in practice_question field
          if (lesson.practice_question?.questions?.some(q =>
              q.lastRated && 
              q.lastRated.startsWith(today)
            )) {
            return true;
          }
          
          // Check alternative format
          return lesson.practice_activity?.[today] > 0;
        });
      }
      
      // Check for summaries
      if (!taskStatus.create_summary) {
        taskStatus.create_summary = lessonsData.some(lesson => {
          // Skip empty summaries
          if (!lesson.summary || lesson.summary.trim() === '') {
            return false;
          }
          
          // Check if summary was updated today
          if (lesson.last_summary_update) {
            // First check if it exactly starts with today's date
            if (lesson.last_summary_update.startsWith(today)) {
              return true;
            }
            
            // If not, try to parse the date and compare just the date parts to handle timezone differences
            try {
              const lastSummaryDate = new Date(lesson.last_summary_update);
              const todayDate = new Date(today);
              
              return lastSummaryDate.getFullYear() === todayDate.getFullYear() &&
                     lastSummaryDate.getMonth() === todayDate.getMonth() &&
                     lastSummaryDate.getDate() === todayDate.getDate();
            } catch (e) {
              console.error('Error parsing date:', e);
              return false;
            }
          }
          
          // If no last_summary_update field but the lesson was updated today,
          // assume the summary was also updated
          return true;
        });
      }
      
      // If we still haven't found a summary created today, check for lessons with last_summary_update today
      if (!taskStatus.create_summary) {
        // Query again focusing on last_summary_update
        const { data: summaryLessons, error: summaryError } = await supabase
          .from('lessons')
          .select('summary, last_summary_update')
          .eq('uid', userId)
          .not('last_summary_update', 'is', null);
          
        if (!summaryError && summaryLessons && summaryLessons.length > 0) {
          taskStatus.create_summary = summaryLessons.some(lesson => {
            if (!lesson.summary || lesson.summary.trim() === '' || !lesson.last_summary_update) {
              return false;
            }
            
            try {
              const lastSummaryDate = new Date(lesson.last_summary_update);
              const todayDate = new Date(today);
              
              return lastSummaryDate.getFullYear() === todayDate.getFullYear() &&
                     lastSummaryDate.getMonth() === todayDate.getMonth() &&
                     lastSummaryDate.getDate() === todayDate.getDate();
            } catch (e) {
              console.error('Error parsing date:', e);
              return false;
            }
          });
          
          if (taskStatus.create_summary) {
            console.log('Found summary created today in additional check');
          }
        }
      }
      
      // Check for practice questions created today
      if (!taskStatus.create_practice_question) {
        console.log('Attempting additional query for last_practice_questions_update');
        // Query again focusing on last_practice_questions_update
        const { data: practiceQuestionLessons, error: practiceQuestionError } = await supabase
          .from('lessons')
          .select('last_practice_questions_update')
          .eq('uid', userId)
          .gte('last_practice_questions_update', `${today}T00:00:00`)
          .lt('last_practice_questions_update', `${today}T23:59:59`);
          
        if (practiceQuestionError) {
          console.error('Error querying for last_practice_questions_update:', practiceQuestionError);
        }
        
        console.log(`Found ${practiceQuestionLessons?.length || 0} lessons with last_practice_questions_update in today's range`);
          
        if (!practiceQuestionError && practiceQuestionLessons && practiceQuestionLessons.length > 0) {
          taskStatus.create_practice_question = true;
          console.log('Found practice question created today based on last_practice_questions_update field in additional check');
        }
      }
    } catch (error) {
      console.error('Error in checkLessons:', error);
    }
  };
  
  // Helper function to check pomodoro sessions
  const checkPomodoroSessions = (profile, today, taskStatus) => {
    try {
      if (!profile) return;
      
      // Safely access pomodoro_sessions with fallbacks
      const pomodoroSessions = profile.pomodoro_sessions || {};
      const todaysSessions = pomodoroSessions[today] || { count: 0, minutes: 0 };
      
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
      
      // Log Pomodoro data for debugging
      console.log('Pomodoro data for today:', {
        pomodoroSessions,
        todaysSessions,
        totalMinutes,
        hasValidSession: todaysSessions.count > 0 && totalMinutes >= 30
      });
      
      // Check if any pomodoro sessions were completed today with at least 30 minutes
      if (todaysSessions.count > 0 && totalMinutes >= 30) {
        taskStatus.complete_pomodoro = true;
      }
      
      // Also check daily_claimed_tasks to see if it was claimed today
      // If it was claimed, it must have been completed
      // This ensures that claimed tasks remain marked as completed
    } catch (error) {
      console.error('Error in checkPomodoroSessions:', error);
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
      await fetchDailyTasks();
      
      // Calculate how many unclaimed tasks remain after this claim
      const remainingUnclaimedCount = tasks.filter(t => 
        t.completed && !t.claimed && t.id !== taskId
      ).length;
      
      console.log(`Claimed ${taskId}. Remaining unclaimed tasks: ${remainingUnclaimedCount}`);
      
      // Call onTaskUpdate if provided to inform parent component that counts need to be refreshed
      if (typeof onTaskUpdate === 'function') {
        onTaskUpdate('daily', remainingUnclaimedCount);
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