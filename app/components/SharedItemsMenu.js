import { useState, useEffect } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import { createClientComponentClient } from '@supabase/auth-helpers-nextjs';
import { FaCalendarCheck, FaCalendarTimes, FaTimes, FaChevronLeft, FaBook, FaCalendarAlt } from 'react-icons/fa';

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

  // Prevent clicks inside the modal from closing it
  const handleModalClick = (e) => {
    e.stopPropagation();
  };

  return (
    // Modal overlay
    <div className="fixed inset-0 bg-black bg-opacity-50 z-50 flex items-center justify-center p-4 backdrop-blur-sm" onClick={onClose}>
      {/* Modal container */}
      <div 
        className="bg-white rounded-lg shadow-xl w-full max-w-3xl max-h-[90vh] overflow-hidden flex flex-col"
        onClick={handleModalClick}
      >
        {/* Modal header */}
        <div className="px-4 py-3 border-b border-gray-200 flex items-center justify-between">
          {selectedUser ? (
            <div className="flex items-center gap-2">
              <button 
                onClick={handleBackClick}
                className="p-1 rounded-full hover:bg-white/20 transition-colors"
                aria-label="Back"
              >
                <FaChevronLeft className="w-4 h-4" />
              </button>
              <div className="flex items-center gap-2">
                <div className="relative h-8 w-8">
                  <Image 
                    src={selectedUser.avatar || '/default-avatar.png'} 
                    alt={selectedUser.display_name || 'User'} 
                    className="rounded-full border-2 border-white"
                    fill={true}
                  />
                </div>
                <span className="font-medium">{selectedUser.display_name}</span>
              </div>
            </div>
          ) : (
            <h2 className="text-lg font-semibold">Shared Items</h2>
          )}
          
          <button 
            onClick={onClose}
            className="p-1 rounded-full hover:bg-white/20 transition-colors"
            aria-label="Close"
          >
            <FaTimes className="w-5 h-5" />
          </button>
        </div>
        
        {/* Modal content */}
        <div className="overflow-auto flex-1">
          {selectedUser ? (
            <div className="p-4">
              {loading ? (
                <div className="flex justify-center items-center h-40">
                  <div className="inline-block h-8 w-8 animate-spin rounded-full border-4 border-solid border-blue-500 border-r-transparent"></div>
                </div>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                  {/* Lessons Column */}
                  <div className="bg-white rounded-lg border border-gray-200 shadow-sm overflow-hidden">
                    <div className="bg-blue-50 px-4 py-3 border-b border-gray-200">
                      <div className="flex items-center gap-2">
                        <FaBook className="text-blue-600" />
                        <h3 className="font-medium text-blue-600">Lessons</h3>
                      </div>
                    </div>
                    <div className="p-3 max-h-[60vh] overflow-y-auto">
                      {sharedItems.lessons.length > 0 ? (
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
                                className="block p-3 rounded-md hover:bg-blue-50 transition-colors border border-gray-100 hover:border-blue-200"
                              >
                                <div className="font-medium text-gray-800">{lesson.title}</div>
                                <div className="text-xs text-gray-500 mt-1">
                                  {courseName && `${courseName} - `}{topicName}
                                </div>
                              </Link>
                            );
                          })}
                        </div>
                      ) : (
                        <div className="text-center text-gray-500 p-6">
                          No shared lessons from this user
                        </div>
                      )}
                    </div>
                  </div>
                  
                  {/* Exams Column */}
                  <div className="bg-white rounded-lg border border-gray-200 shadow-sm overflow-hidden">
                    <div className="bg-indigo-50 px-4 py-3 border-b border-gray-200">
                      <div className="flex items-center gap-2">
                        <FaCalendarAlt className="text-indigo-600" />
                        <h3 className="font-medium text-indigo-600">Exams</h3>
                      </div>
                    </div>
                    <div className="p-3 max-h-[60vh] overflow-y-auto">
                      {sharedItems.exams.length > 0 ? (
                        <div className="space-y-2 bg-white bg-opacity-50">
                          {sharedItems.exams.map(exam => {
                            const topic = exam.exam_topics?.[0]?.topics;
                            const course = topic?.courses;
                            
                            return (
                              <div key={exam.id} className="p-3 rounded-md border border-gray-100 hover:border-indigo-200 hover:bg-indigo-50 transition-colors">
                                <div className="flex justify-between items-start mb-1">
                                  <Link 
                                    href={`/exam/${exam.id}`}
                                    onClick={onClose}
                                    className="font-medium text-gray-800 hover:text-indigo-600 transition-colors"
                                  >
                                    {exam.title}
                                  </Link>
                                  <button
                                    onClick={() => toggleExamCalendarVisibility(exam.id)}
                                    className={`text-sm p-1.5 rounded-md transition-colors ${
                                      hiddenCalendarExams.has(exam.id)
                                        ? 'bg-gray-100 text-gray-600 hover:bg-gray-200'
                                        : 'bg-indigo-100 text-indigo-600 hover:bg-indigo-200'
                                    }`}
                                    title={hiddenCalendarExams.has(exam.id) ? "Show in calendar" : "Hide from calendar"}
                                  >
                                    {hiddenCalendarExams.has(exam.id) ? <FaCalendarTimes /> : <FaCalendarCheck />}
                                  </button>
                                </div>
                                <p className="text-xs text-gray-600 mb-1">
                                  {exam.date ? new Date(exam.date).toLocaleDateString() : 'No date set'}
                                </p>
                                <p className="text-xs text-gray-500 truncate max-w-[200px]">
                                  {course?.title && topic?.title ? 
                                    `${course.title} - ${topic.title}` : 
                                    (topic?.title || 'Unknown Topic')}
                                </p>
                              </div>
                            );
                          })}
                        </div>
                      ) : (
                        <div className="text-center text-gray-500 p-6">
                          No shared exams from this user
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              )}
            </div>
          ) : (
            <div className="p-4">
              <div className="bg-white rounded-lg border border-gray-200 shadow-sm">
                <div className="px-4 py-3 border-b border-gray-200 bg-white bg-opacity-50">
                  <h3 className="font-medium">Select a User</h3>
                </div>
                <div className="p-2 max-h-[60vh] overflow-y-auto">
                  {users.length > 0 ? (
                    users.map(user => (
                      <button
                        key={user.id}
                        onClick={() => handleUserClick(user)}
                        className="w-full flex items-center gap-3 p-3 hover:bg-gray-50 transition-colors rounded-md"
                      >
                        <div className="relative h-10 w-10 flex-shrink-0">
                          <Image 
                            src={user.avatar || '/default-avatar.png'} 
                            alt={user.display_name || 'User'} 
                            className="rounded-full border border-gray-200"
                            fill={true}
                          />
                        </div>
                        <div className="text-left overflow-hidden">
                          <div className="font-medium text-gray-800 truncate">{user.display_name}</div>
                          <div className="text-xs text-gray-500 truncate">{user.email}</div>
                        </div>
                      </button>
                    ))
                  ) : (
                    <div className="text-center text-gray-500 p-6">
                      No users have shared items with you
                    </div>
                  )}
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
} 