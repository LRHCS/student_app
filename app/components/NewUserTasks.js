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
  FiPlay 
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

import { supabase } from '../utils/supabase/client';
import { useUser } from '../contexts/UserContext';

const NewUserTasks = ({ onTaskUpdate }) => {
  const { user } = useUser();
  const [loading, setLoading] = useState(true);
  const [tasks, setTasks] = useState([]);
  const [completedTaskIds, setCompletedTaskIds] = useState([]);
  const [showCompleted, setShowCompleted] = useState(true);
  const [animation, setAnimation] = useState(null);
  const [claimedTaskIds, setClaimedTaskIds] = useState([]);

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
      fetchUserTasks();
    }
  }, [user]);

  const fetchUserTasks = async () => {
    setLoading(true);
    try {
      const completedTasks = [];
      
      // Get claimed tasks from the profile
      const { data: profileData, error: profileDataError } = await supabase
        .from('profiles')
        .select('claimed_tasks, flashcard_usage, pomodoro_sessions')
        .eq('id', user.id)
        .single();
      
      if (!profileDataError && profileData && profileData.claimed_tasks) {
        setClaimedTaskIds(profileData.claimed_tasks);
      }
      
      // Generic approach to check if user has created items in a table
      const checkTableForUserItems = async (tableName, columnName = 'uid') => {
        const { count, error } = await supabase
          .from(tableName)
          .select('id', { count: 'exact', head: true })
          .eq(columnName, user.id);
        
        return (!error && count && count > 0);
      };

      // Check for course creation
      const hasCourse = await checkTableForUserItems('courses');
      if (hasCourse) completedTasks.push('create_course');

      // Check for topic creation
      const hasTopic = await checkTableForUserItems('topics');
      if (hasTopic) completedTasks.push('create_topic');

      // Check for lesson creation
      const hasLesson = await checkTableForUserItems('lessons');
      if (hasLesson) completedTasks.push('create_lesson');

      // Check for notes in lessons
      const { count: notesCount, error: notesError } = await supabase
        .from('lessons')
        .select('id', { count: 'exact', head: true })
        .eq('uid', user.id)
      if (!notesError && notesCount && notesCount > 0) {
        completedTasks.push('take_notes');
      }

      // Check for practice questions in lessons
      const { count: practiceCount, error: practiceError } = await supabase
        .from('lessons')
        .select('id', { count: 'exact', head: true })
        .eq('uid', user.id)
        .not('practice_question', 'is', null);
      
      if (!practiceError && practiceCount && practiceCount > 0) {
        completedTasks.push('add_practice');
      }

      // Check for exam/assignment creation
      const hasExam = await checkTableForUserItems('exams');
      const hasAssignment = await checkTableForUserItems('assignments');
      if (hasExam || hasAssignment) completedTasks.push('create_exam');

      // Check for flashcard usage
      const { data: profile, error: profileError } = await supabase
        .from('profiles')
        .select('flashcard_usage, pomodoro_sessions, daily_activity')
        .eq('id', user.id)
        .single();

      if (!profileError && profile) {
        // Check flashcard usage - check all possible sources
        let flashcardsUsed = (profile.flashcard_usage || 0) > 0;
        
        // Check daily activity records if flashcard_usage is still 0
        if (!flashcardsUsed && profile.daily_activity) {
          // Check if any day has flashcard usage
          const dailyActivityKeys = Object.keys(profile.daily_activity);
          for (const dateKey of dailyActivityKeys) {
            if ((profile.daily_activity[dateKey]?.flashcard_usage || 0) > 0) {
              flashcardsUsed = true;
              break;
            }
          }
        }
        
        // If still not found, check exams and lessons for flashcard interactions
        if (!flashcardsUsed) {
          // Check exams for flashcard usage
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
          // Check lessons for flashcard usage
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
          completedTasks.push('use_flashcards');
          console.log("Flashcard usage detected in NewUserTasks component");
        }

        // Check pomodoro sessions
        if (profile.pomodoro_sessions && 
            ((Array.isArray(profile.pomodoro_sessions) && profile.pomodoro_sessions.length > 0) || 
             (typeof profile.pomodoro_sessions === 'object' && Object.keys(profile.pomodoro_sessions).length > 0))) {
          completedTasks.push('start_pomodoro');
        }
      }

      // Create tasks with completed status
      const tasksWithStatus = NEW_USER_TASKS.map(task => {
        // For the meta task (start_journey), check if all other tasks are completed
        if (task.id === 'start_journey') {
          // Get all tasks except the meta task
          const basicTasks = NEW_USER_TASKS.filter(t => !t.isMetaTask).map(t => t.id);
          // Check if all basic tasks are in the completedTasks array
          const allBasicTasksCompleted = basicTasks.every(taskId => completedTasks.includes(taskId));
          return { ...task, completed: allBasicTasksCompleted };
        }
        
        const completed = completedTasks.includes(task.id);
        return { ...task, completed };
      });

      setTasks(tasksWithStatus);
      setCompletedTaskIds(completedTasks);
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
      // Check if the user has already claimed XP for this task
      const { data: profile, error } = await supabase
        .from('profiles')
        .select('claimed_tasks, xp')
        .eq('id', user.id)
        .single();

      if (error) throw error;

      const claimedTasks = profile.claimed_tasks || [];
      
      // If already claimed, don't proceed
      if (claimedTasks.includes(taskId)) {
        return;
      }

      // Update user's XP and mark task as claimed
      const updatedClaimedTasks = [...claimedTasks, taskId];
      
      const { error: updateError } = await supabase
        .from('profiles')
        .update({
          xp: (profile.xp || 0) + task.xp,
          claimed_tasks: updatedClaimedTasks
        })
        .eq('id', user.id);

      if (updateError) throw updateError;

      // Update local state
      setClaimedTaskIds(updatedClaimedTasks);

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
      
      // Call onTaskUpdate if provided to inform parent component that counts need to be refreshed
      if (typeof onTaskUpdate === 'function') {
        onTaskUpdate('onboarding');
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
      <div className="flex justify-between items-center mb-6">
        <h2 className="text-2xl font-bold text-gray-800 ">
          New User Tasks
        </h2>
        <div className="text-sm font-medium text-gray-500 ">
          {completedCount} of {totalTasks} completed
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