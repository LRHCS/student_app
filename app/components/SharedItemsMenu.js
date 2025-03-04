import { useState, useEffect } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import { createClientComponentClient } from '@supabase/auth-helpers-nextjs';
import { Card } from './ui';
import { FaCalendarCheck, FaCalendarTimes } from 'react-icons/fa';

export default function SharedItemsMenu({ users, currentUserId, onClose }) {
  const [selectedUser, setSelectedUser] = useState(null);
  const [sharedItems, setSharedItems] = useState({ exams: [], lessons: [] });
  const [loading, setLoading] = useState(false);
  const [hiddenCalendarExams, setHiddenCalendarExams] = useState(new Set());
  const supabase = createClientComponentClient();

  // Fetch shared items from the selected user
  useEffect(() => {
    const fetchSharedItemsByUser = async () => {
      if (!selectedUser || !currentUserId) return;
      
      setLoading(true);
      try {
        // Fetch shared exams from the selected user
        const { data: sharedExamsData, error: examsError } = await supabase
          .from('exams')
          .select(`
            *,
            exam_topics (
              topics (
                id,
                title,
                courses (
                  id,
                  title
                )
              )
            )
          `)
          .eq('uid', selectedUser.id)
          .contains('shared_list', [currentUserId]);
        
        if (examsError) throw examsError;
        
        // Fetch shared lessons from the selected user
        const { data: sharedLessonsData, error: lessonsError } = await supabase
          .from('lessons')
          .select(`
            *,
            topics (
              id,
              title,
              courses (
                id,
                title
              )
            )
          `)
          .eq('uid', selectedUser.id)
          .contains('shared_list', [currentUserId]);
        
        if (lessonsError) throw lessonsError;
        
        // Also fetch hidden calendar exams from localStorage
        const hiddenExamsString = localStorage.getItem('hiddenCalendarExams');
        if (hiddenExamsString) {
          try {
            const hiddenExams = JSON.parse(hiddenExamsString);
            setHiddenCalendarExams(new Set(hiddenExams));
          } catch (e) {
            console.error('Error parsing hidden exams:', e);
          }
        }
        
        setSharedItems({
          exams: sharedExamsData || [],
          lessons: sharedLessonsData || []
        });
      } catch (error) {
        console.error('Error fetching shared items by user:', error);
      } finally {
        setLoading(false);
      }
    };
    
    fetchSharedItemsByUser();
  }, [selectedUser, currentUserId, supabase]);

  const handleUserClick = (user) => {
    setSelectedUser(prev => prev?.id === user.id ? null : user);
  };

  const handleBackClick = () => {
    setSelectedUser(null);
  };
  
  // Function to toggle exam visibility in calendar
  const toggleExamCalendarVisibility = (examId) => {
    setHiddenCalendarExams(prev => {
      const newSet = new Set(prev);
      if (newSet.has(examId)) {
        newSet.delete(examId);
      } else {
        newSet.add(examId);
      }
      
      // Save to localStorage
      localStorage.setItem('hiddenCalendarExams', JSON.stringify([...newSet]));
      
      return newSet;
    });
  };

  return (
    <div className="max-h-96 overflow-y-auto">
      {selectedUser ? (
        <div>
          {/* Back button and user info */}
          <div className="px-4 py-2 border-b border-gray-200 flex items-center gap-2">
            <button 
              onClick={handleBackClick}
              className="p-1 rounded-full hover:bg-gray-100 transition-colors"
            >
              <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" />
              </svg>
            </button>
            <div className="flex items-center gap-2">
              <div className="relative h-6 w-6">
                <Image 
                  src={selectedUser.avatar || '/default-avatar.png'} 
                  alt={selectedUser.display_name || 'User'} 
                  className="rounded-full"
                  fill={true}
                />
              </div>
              <span className="font-medium text-sm">{selectedUser.display_name}</span>
            </div>
          </div>
          
          {/* Shared items */}
          <div className="p-2">
            {loading ? (
              <div className="p-4 text-center">
                <div className="inline-block h-5 w-5 animate-spin rounded-full border-2 border-solid border-blue-500 border-r-transparent"></div>
              </div>
            ) : (
              <>
                {/* Shared Exams */}
                {sharedItems.exams.length > 0 && (
                  <div className="mb-3">
                    <h4 className="text-sm font-medium text-gray-600 mb-2 px-2">Exams</h4>
                    <div className="space-y-2">
                      {sharedItems.exams.map(exam => {
                        const topic = exam.exam_topics?.[0]?.topics;
                        const course = topic?.courses;
                        
                        return (
                          <div key={exam.id} className="p-2 rounded-md hover:bg-gray-50 transition-colors">
                            <div className="flex justify-between items-start mb-1">
                              <Link 
                                href={`/exam/${exam.id}`}
                                onClick={onClose}
                                className="font-medium text-gray-800 hover:text-blue-600 transition-colors"
                              >
                                {exam.title}
                              </Link>
                              <button
                                onClick={() => toggleExamCalendarVisibility(exam.id)}
                                className={`text-xs px-2 py-1 rounded-md transition-colors ${
                                  hiddenCalendarExams.has(exam.id)
                                    ? 'bg-gray-100 text-gray-600 hover:bg-gray-200'
                                    : 'bg-blue-50 text-blue-600 hover:bg-blue-100'
                                }`}
                              >
                                {hiddenCalendarExams.has(exam.id) ? <FaCalendarCheck /> : <FaCalendarTimes />
                                }
                              </button>
                            </div>
                            <p className="text-xs text-gray-600 mb-1">
                              {exam.date ? new Date(exam.date).toLocaleDateString() : 'No date set'}
                            </p>
                            <p className="text-xs text-gray-500">
                              {course?.title && topic?.title ? 
                                `${course.title} - ${topic.title}` : 
                                (topic?.title || 'Unknown Topic')}
                            </p>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                )}
                
                {/* Shared Lessons */}
                {sharedItems.lessons.length > 0 && (
                  <div>
                    <h4 className="text-sm font-medium text-gray-600 mb-2 px-2">Lessons</h4>
                    <div className="space-y-2">
                      {sharedItems.lessons.map(lesson => {
                        const topicName = lesson.topics?.title;
                        const courseName = lesson.topics?.courses?.title;
                        const encodedTopicName = encodeURIComponent(topicName || '');
                        const encodedCourseName = encodeURIComponent(courseName || '');
                        
                        return (
                          <Link 
                            key={lesson.id} 
                            href={`/course/${encodedCourseName}/topic/${encodedTopicName}/notes/${lesson.id}`}
                            onClick={onClose}
                            className="block p-2 rounded-md hover:bg-gray-50 transition-colors"
                          >
                            <div className="font-medium text-gray-800">{lesson.title}</div>
                            <div className="text-xs text-gray-500">
                              {courseName && `${courseName} - `}{topicName}
                            </div>
                          </Link>
                        );
                      })}
                    </div>
                  </div>
                )}
                
                {sharedItems.exams.length === 0 && sharedItems.lessons.length === 0 && (
                  <div className="text-center text-gray-500 p-4">
                    No shared items from this user
                  </div>
                )}
              </>
            )}
          </div>
        </div>
      ) : (
        <div className="space-y-1">
          {users.map(user => (
            <button
              key={user.id}
              onClick={() => handleUserClick(user)}
              className="w-full flex items-center gap-2 p-2 hover:bg-gray-50 transition-colors rounded-md"
            >
              <div className="relative h-8 w-8 flex-shrink-0">
                <Image 
                  src={user.avatar || '/default-avatar.png'} 
                  alt={user.display_name || 'User'} 
                  className="rounded-full"
                  fill={true}
                />
              </div>
              <div className="text-left overflow-hidden">
                <div className="font-medium text-gray-700 truncate">{user.display_name}</div>
                <div className="text-xs text-gray-500 truncate">{user.email}</div>
              </div>
            </button>
          ))}
        </div>
      )}
    </div>
  );
} 