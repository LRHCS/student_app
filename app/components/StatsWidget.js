"use client";

import { useState, useEffect } from 'react';
import Link from 'next/link';
import { motion } from 'framer-motion';
import { MdOutlineAssignment, MdOutlineEvent } from 'react-icons/md';
import { FaBook, FaArrowRight } from 'react-icons/fa';
import { FiClock } from 'react-icons/fi';
import { FaRegClock, FaRegCalendarAlt, FaRegLightbulb } from 'react-icons/fa';
import { createClientComponentClient } from '@supabase/auth-helpers-nextjs';

const StatsWidget = ({ assignments, exams, lessons }) => {
  const [dueAssignmentsCount, setDueAssignmentsCount] = useState(0);
  const [upcomingExamsCount, setUpcomingExamsCount] = useState(0);
  const [weeklyLessonsCount, setWeeklyLessonsCount] = useState(0);
  const [prioritizedActions, setPrioritizedActions] = useState([]);
  const [topicsWithCourses, setTopicsWithCourses] = useState({});
  const supabase = createClientComponentClient();

  useEffect(() => {
    calculateCounts();
    fetchTopicsWithCourses();
  }, [assignments, exams, lessons]);

  useEffect(() => {
    if (Object.keys(topicsWithCourses).length > 0) {
      calculatePrioritizedActions();
    }
  }, [assignments, exams, lessons, topicsWithCourses]);

  // Fetch topics with their course information
  const fetchTopicsWithCourses = async () => {
    try {
      const { data, error } = await supabase
        .from('topics')
        .select(`
          id,
          title,
          course_id,
          courses:course_id (
            id,
            title
          )
        `);
      
      if (error) {
        console.error('Error fetching topics with courses:', error);
        return;
      }

      // Create a map of topic_id to {topic data with course info}
      const topicMap = {};
      data.forEach(topic => {
        topicMap[topic.id] = {
          id: topic.id,
          title: topic.title,
          course_id: topic.course_id,
          course: topic.courses || null
        };
      });

      setTopicsWithCourses(topicMap);
    } catch (error) {
      console.error('Error in fetchTopicsWithCourses:', error);
    }
  };

  const calculateCounts = () => {
    // Get the current date
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    
    // Calculate due assignments: not completed and due date is today or in the future
    const dueAssignments = assignments?.filter(assignment => {
      // Filter out completed assignments
      if (assignment.status === 2) return false;
      
      // Check the due date
      if (!assignment.date) return true; // Include assignments with no due date
      
      const dueDate = new Date(assignment.date);
      dueDate.setHours(0, 0, 0, 0);
      return dueDate >= today; // Only include assignments due today or in the future
    })?.length || 0;
    
    setDueAssignmentsCount(dueAssignments);

    // Get Monday of current week
    const monday = new Date(today);
    monday.setDate(today.getDate() - today.getDay() + (today.getDay() === 0 ? -6 : 1));
    monday.setHours(0, 0, 0, 0);
    
    const upcomingExams = exams?.filter(exam => {
      if (!exam.date) return false;
      const examDate = new Date(exam.date);
      examDate.setHours(0, 0, 0, 0);
      return examDate >= today;
    })?.length || 0;
    setUpcomingExamsCount(upcomingExams);

    // Get Sunday of current week
    const sunday = new Date(monday);
    sunday.setDate(monday.getDate() + 6);
    sunday.setHours(23, 59, 59, 999);
    
    const weeklyLessons = lessons?.filter(lesson => {
      if (!lesson.created_at) return false;
      const lessonDate = new Date(lesson.created_at);
      return lessonDate >= monday && lessonDate <= sunday;
    })?.length || 0;
    
    console.log('Weekly Lessons:', {
      lessons,
      weekStart: monday.toISOString(),
      weekEnd: sunday.toISOString(),
      count: weeklyLessons
    });
    
    setWeeklyLessonsCount(weeklyLessons);
  };

  const calculatePrioritizedActions = () => {
    const today = new Date();
    today.setHours(0, 0, 0, 0);

    const oneWeekFromToday = new Date(today);
    oneWeekFromToday.setDate(today.getDate() + 7);

    let actions = [];

    // Process lessons from today or past (Priority 2)
    const pastOrTodayLessons = lessons?.filter(lesson => {
      if (!lesson.created_at) return false;
      const lessonDate = new Date(lesson.created_at);
      lessonDate.setHours(0, 0, 0, 0);
      // Consider lessons not marked as finished
      return lessonDate <= today && lesson.status !== 2; 
    }).map(lesson => {
      // Get the topic and course info for this lesson
      const topic = topicsWithCourses[lesson.topic_id];
      const courseTitle = topic?.course?.title || 'unknown-course';
      const topicTitle = topic?.title || 'unknown-topic';
      
      return {
        ...lesson,
        type: 'lesson',
        priority: 2, // Lower priority than urgent tasks
        icon: <FaBook className="text-green-600" />,
        // Use safe URL encoding for the course and topic in the path
        link: `/course/${encodeURIComponent(courseTitle)}/topic/${encodeURIComponent(topicTitle)}/notes/${lesson.id}`,
        date: new Date(lesson.created_at),
        courseName: courseTitle,
        topicName: topicTitle
      };
    }) || [];

    // Process assignments
    const dueAssignments = assignments?.filter(assignment => {
      // Filter out finished assignments
      if (assignment.status === 2) return false;
      // Include assignments with no date or due today/future
      if (!assignment.date) return true; 
      const dueDate = new Date(assignment.date);
      dueDate.setHours(0, 0, 0, 0);
      return dueDate >= today;
    }).map(assignment => {
      const dueDate = assignment.date ? new Date(assignment.date) : null;
      let priority = 3; // Default priority for assignments
      if (dueDate) {
        dueDate.setHours(0, 0, 0, 0);
        if (dueDate < oneWeekFromToday) {
          priority = 1; // Highest priority if due within a week
        }
      }

      // Get topic info if available
      const topic = topicsWithCourses[assignment.topic_id];
      
      return {
        ...assignment,
        type: 'assignment',
        priority: priority,
        icon: <MdOutlineAssignment className="text-blue-600" />,
        link: `/lsession?tab=tasks`,
        // Use a far future date for sorting assignments without a date
        date: dueDate || new Date('9999-12-31'),
        courseName: topic?.course?.title,
        topicName: topic?.title
      };
    }) || [];

    // Process exams
    const upcomingExams = exams?.filter(exam => {
      // Filter out finished exams
      if (exam.status === 2) return false;
      // Only include exams with a date that is today or in the future
      if (!exam.date) return false;
      const examDate = new Date(exam.date);
      examDate.setHours(0, 0, 0, 0);
      return examDate >= today;
    }).map(exam => {
      const examDate = new Date(exam.date);
      examDate.setHours(0, 0, 0, 0);
      let priority = 3; // Default priority for exams
      if (examDate < oneWeekFromToday) {
        priority = 1; // Highest priority if due within a week
      }

      // Get topic info if available
      const topic = topicsWithCourses[exam.topic_id];
      
      return {
        ...exam,
        type: 'exam',
        priority: priority,
        icon: <MdOutlineEvent className="text-purple-600" />,
        link: `/lsession?tab=practiceexams`,
        date: examDate,
        courseName: topic?.course?.title,
        topicName: topic?.title
      };
    }) || [];

    // Combine all actions
    actions = [...pastOrTodayLessons, ...dueAssignments, ...upcomingExams];

    // Sort actions: 1. Priority (lower is better), 2. Date (earlier is better)
    actions.sort((a, b) => {
      if (a.priority !== b.priority) {
        return a.priority - b.priority;
      }
      // For items with the same priority, sort by date (earliest first)
      return a.date - b.date; 
    });

    setPrioritizedActions(actions.slice(0, 3));
  };

  return (
    <div className="bg-white rounded-xl shadow-md overflow-hidden mt-2">
      <div className="p-4">
        <div className="flex gap-4 items-center mb-6">
          <h2 className="text-xl font-bold text-gray-800">Study Overview</h2>
          <Link 
            href="/lsession" 
            className="hidden md:flex text-blue-600 hover:text-blue-800 items-center gap-2 text-sm font-medium"
          >
            Learning Session <FaArrowRight className="ml-1" />
          </Link>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-6">
          {/* Due Assignments */}
          <Link href="/lsession?tab=tasks">
            <motion.div 
              whileHover={{ scale: 1.03 }}
              className="flex flex-col items-center justify-center bg-blue-50 p-4 rounded-lg border border-blue-100 cursor-pointer"
            >
              <div className="p-3 rounded-full bg-blue-100 mb-3">
                <MdOutlineAssignment className="text-2xl text-blue-600" />
              </div>
              <div className="text-3xl font-bold text-blue-600 mb-1">{dueAssignmentsCount}</div>
              <div className="text-sm text-gray-600 text-center">Due Assignments</div>
            </motion.div>
          </Link>
          
          {/* Upcoming Exams */}
          <Link href="/lsession?tab=practiceexams">
            <motion.div
              whileHover={{ scale: 1.03 }}
              className="flex flex-col items-center justify-center bg-purple-50 p-4 rounded-lg border border-purple-100 cursor-pointer"
            >
              <div className="p-3 rounded-full bg-purple-100 mb-3">
                <MdOutlineEvent className="text-2xl text-purple-600" />
              </div>
              <div className="text-3xl font-bold text-purple-600 mb-1">{upcomingExamsCount}</div>
              <div className="text-sm text-gray-600 text-center">Upcoming Exams</div>
            </motion.div>
          </Link>
          
          {/* This Week's Lessons */}
          <Link href="/course/Physik/topic/Satz%20von%20Steiner/notes/c9f18592-15cb-4145-bf5c-74c13bd51866">
            <motion.div
              whileHover={{ scale: 1.03 }}
              className="flex flex-col items-center justify-center bg-green-50 p-4 rounded-lg border border-green-100 cursor-pointer"
            >
              <div className="p-3 rounded-full bg-green-100 mb-3">
                <FaBook className="text-2xl text-green-600" />
              </div>
              <div className="text-3xl font-bold text-green-600 mb-1">{weeklyLessonsCount}</div>
              <div className="text-sm text-gray-600 text-center">This Week's Lessons</div>
            </motion.div>
          </Link>
        </div>

        {/* Recommended Actions */}
        <div className="mt-8">
          <div className="flex justify-between items-center mb-4">
            <h3 className="text-lg font-semibold text-gray-800">Recommended Actions</h3>
            <Link 
              href="/lsession" 
              className="text-sm text-blue-600 hover:text-blue-800 flex items-center gap-1"
            >
              View all <FaArrowRight className="text-xs" />
            </Link>
          </div>
          <div className="space-y-3">
            {prioritizedActions.map((action, index) => (
              <Link key={action.id} href={action.link}>
                <div 
                  className={`p-4 rounded-lg border border-gray-100 hover:border-gray-200 transition-all cursor-pointer
                    ${index === 2 ? 'opacity-50' : ''}`}
                >
                  <div className="flex items-center gap-3">
                    <div className="p-2 rounded-full bg-gray-50">
                      {action.icon}
                    </div>
                    <div className="flex-1">
                      <h4 className="font-medium text-gray-900">{action.title}</h4>
                      <p className="text-sm text-gray-500">
                        {action.type === 'lesson' ? 'Continue learning' :
                         action.type === 'assignment' ? 'Due assignment' :
                         'Upcoming exam'}
                      </p>
                    </div>
                    <div className="text-sm text-gray-500">
                      {action.date ? new Date(action.date).toLocaleDateString('en-US', {
                        month: 'short',
                        day: 'numeric'
                      }) : 'No date'}
                    </div>
                  </div>
                </div>
              </Link>
            ))}
            {prioritizedActions.length === 0 && (
              <div className="text-center py-6 text-gray-500">
                <p>No actions needed at the moment</p>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

export default StatsWidget; 