import Link from "next/link";
import Image from "next/image";
import { RiFocus2Line, RiSearchLine } from "../config/icons";
import { useDarkMode } from '../contexts/DarkModeContext';
import { useUser } from '../contexts/UserContext';
import { useState, useEffect, useRef } from 'react';
import { createClientComponentClient } from '@supabase/auth-helpers-nextjs';
import SharedItemsMenu from './SharedItemsMenu';

const Header = () => {
  const { user } = useUser();
  const { isDarkMode, toggleDarkMode } = useDarkMode();
  const [showDropdown, setShowDropdown] = useState(false);
  const [sharingUsers, setSharingUsers] = useState([]);
  const [loading, setLoading] = useState(false);
  const dropdownRef = useRef(null);
  const supabase = createClientComponentClient();
  
  // Search state
  const [showSearch, setShowSearch] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [searchResults, setSearchResults] = useState({
    lessons: [],
    courses: [],
    topics: [],
    exams: []
  });
  const [isSearching, setIsSearching] = useState(false);
  const searchRef = useRef(null);

  const SunIcon = () => (
    <svg className="w-5 h-5" fill="currentColor" viewBox="0 0 20 20">
      <path d="M10 2a1 1 0 011 1v1a1 1 0 11-2 0V3a1 1 0 011-1zm4 8a4 4 0 11-8 0 4 4 0 018 0zm-.464 4.95l.707.707a1 1 0 001.414-1.414l-.707-.707a1 1 0 00-1.414 1.414zm2.12-10.607a1 1 0 010 1.414l-.706.707a1 1 0 11-1.414-1.414l.707-.707a1 1 0 011.414 0zM17 11a1 1 0 100-2h-1a1 1 0 100 2h1zm-7 4a1 1 0 011 1v1a1 1 0 11-2 0v-1a1 1 0 011-1zM5.05 6.464A1 1 0 106.465 5.05l-.708-.707a1 1 0 00-1.414 1.414l.707.707zm1.414 8.486l-.707.707a1 1 0 01-1.414-1.414l.707-.707a1 1 0 011.414 1.414zM4 11a1 1 0 100-2H3a1 1 0 000 2h1z" />
    </svg>
  );

  const MoonIcon = () => (
    <svg className="w-5 h-5" fill="currentColor" viewBox="0 0 20 20">
      <path d="M17.293 13.293A8 8 0 016.707 2.707a8.001 8.001 0 1010.586 10.586z" />
    </svg>
  );

  // Close dropdown when clicking outside
  useEffect(() => {
    const handleClickOutside = (event) => {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target)) {
        setShowDropdown(false);
      }
    };

    document.addEventListener('mousedown', handleClickOutside);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
    };
  }, []);

  // Fetch users who have shared items with the current user
  useEffect(() => {
    const fetchSharingUsers = async () => {
      if (!user?.id || !showDropdown) return;
      
      setLoading(true);
      try {
        // Get users who have shared exams with current user
        const { data: sharedExamsUsers, error: examsError } = await supabase
          .from('exams')
          .select(`uid`)
          .neq('uid', user.id)
          .contains('shared_list', [user.id]);
        
        if (examsError) throw examsError;
        
        // Get users who have shared lessons with current user
        const { data: sharedLessonsUsers, error: lessonsError } = await supabase
          .from('lessons')
          .select(`uid`)
          .neq('uid', user.id)
          .contains('shared_list', [user.id]);
        
        if (lessonsError) throw lessonsError;
        
        // Combine and deduplicate user IDs
        const allUserIds = [
          ...(sharedExamsUsers || []).map(item => item.uid),
          ...(sharedLessonsUsers || []).map(item => item.uid)
        ];
        
        const uniqueUserIds = [...new Set(allUserIds)];
        
        if (uniqueUserIds.length > 0) {
          // Fetch user details
          const { data: userData, error: userError } = await supabase
            .from('profiles')
            .select('*')
            .in('id', uniqueUserIds);
          
          if (userError) throw userError;
          
          setSharingUsers(userData || []);
        } else {
          setSharingUsers([]);
        }
      } catch (error) {
        console.error('Error fetching sharing users:', error);
      } finally {
        setLoading(false);
      }
    };
    
    fetchSharingUsers();
  }, [user?.id, showDropdown, supabase]);

  const toggleDropdown = () => {
    setShowDropdown(!showDropdown);
  };
  
  const toggleSearch = () => {
    setShowSearch(!showSearch);
    if (!showSearch) {
      setSearchQuery('');
      setSearchResults({
        lessons: [],
        courses: [],
        topics: [],
        exams: []
      });
    }
  };
  
  // Handle search input changes
  const handleSearchChange = (e) => {
    setSearchQuery(e.target.value);
  };
  
  // Perform search when query changes
  useEffect(() => {
    const searchDebounce = setTimeout(async () => {
      if (searchQuery.trim().length < 2) {
        setSearchResults({
          lessons: [],
          courses: [],
          topics: [],
          exams: []
        });
        return;
      }
      
      performSearch(searchQuery);
    }, 300);
    
    return () => clearTimeout(searchDebounce);
  }, [searchQuery]);
  
  // Function to perform search across tables
  const performSearch = async (query) => {
    if (!query.trim() || !user) return;
    
    setIsSearching(true);
    try {
      // Search in lessons
      const { data: lessonResults, error: lessonError } = await supabase
        .from('lessons')
        .select('id, title, content, summary')
        .or(`title.ilike.%${query}%,content.ilike.%${query}%,summary.ilike.%${query}%`)
        .limit(5);
      
      if (lessonError) throw lessonError;
      
      // Search in courses
      const { data: courseResults, error: courseError } = await supabase
        .from('courses')
        .select('id, title')
        .ilike('title', `%${query}%`)
        .limit(5);
      
      if (courseError) throw courseError;
      
      // Search in topics
      const { data: topicResults, error: topicError } = await supabase
        .from('topics')
        .select('id, title')
        .ilike('title', `%${query}%`)
        .limit(5);
      
      if (topicError) throw topicError;
      
      // Search in exams
      const { data: examResults, error: examError } = await supabase
        .from('exams')
        .select('id, title')
        .ilike('title', `%${query}%`)
        .limit(5);
      
      if (examError) throw examError;
      
      setSearchResults({
        lessons: lessonResults || [],
        courses: courseResults || [],
        topics: topicResults || [],
        exams: examResults || []
      });
    } catch (error) {
      console.error('Error performing search:', error);
    } finally {
      setIsSearching(false);
    }
  };
  
  // Navigate to result item
  const navigateToResult = (type, id) => {
    setShowSearch(false);
    setSearchQuery('');
  };
  
  // Check if there are any results
  const hasResults = () => {
    return searchResults.lessons.length > 0 || 
           searchResults.courses.length > 0 || 
           searchResults.topics.length > 0 || 
           searchResults.exams.length > 0;
  };

  return (
    <header className="absolute right-4 top-4 z-50 p-4 bg-transparent">
      <div className="flex items-center gap-3   rounded-lg px-3 py-2 shadow-md">
        {/* Search Button */}
        <button
          onClick={toggleSearch}
          className="p-2 rounded-full hover:bg-gray-100  transition-colors duration-200"
          aria-label="Search"
        >
          <RiSearchLine className="w-5 h-5" />
        </button>
        
        <button
          onClick={toggleDarkMode}
          className="hidden md:block p-2 rounded-full hover:bg-gray-100 transition-colors duration-200"
          aria-label="Toggle dark mode"
        >
          {isDarkMode ? <SunIcon /> : <MoonIcon />}
        </button>

        <Link 
          href="/lsession" 
          className="hidden md:block p-2 hover:bg-gray-100 rounded-full transition-colors duration-200"
          aria-label="Focus session"
        >
          <RiFocus2Line className="w-5 h-5" />
        </Link>

        {user && (
          <div className="flex items-center space-x-4" ref={dropdownRef}>
            <span className="hidden md:inline ">{user.display_name}</span>
            <div className="flex items-center relative">
              <Link href="/user">
                <div className="relative h-8 w-8">
                  <Image 
                    src={user.avatar} 
                    alt="Profile" 
                    className="h-8 w-8 rounded-full object-cover"
                    fill={true}
                  />
                </div>
              </Link>
              
              {/* Dropdown arrow */}
              <button 
                onClick={toggleDropdown}
                className="mt-1 ml-2 transition-colors"
                aria-label="Show shared items"
              >
                <svg 
                  className={`w-4 h-4 transform transition-transform duration-200 ${showDropdown ? 'rotate-180' : ''}`} 
                  fill="none" 
                  stroke="currentColor" 
                  viewBox="0 0 24 24"
                >
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
                </svg>
              </button>
              
              {/* Dropdown menu */}
              {showDropdown && (
                <div className="absolute top-full mt-2 right-0 w-64 bg-white  shadow-lg rounded-lg z-50 py-2 border border-gray-200 dark:border-gray-700">
                  <div className="px-4 py-2 border-b border-gray-200 dark:border-gray-700">
                    <h3 className="font-medium ">Shared with you</h3>
                  </div>
                  
                  {loading ? (
                    <div className="p-4 text-center">
                      <div className="inline-block h-6 w-6 animate-spin rounded-full border-2 border-solid border-blue-500 border-r-transparent"></div>
                    </div>
                  ) : sharingUsers.length > 0 ? (
                    <SharedItemsMenu users={sharingUsers} currentUserId={user.id} onClose={() => setShowDropdown(false)} />
                  ) : (
                    <div className="p-4 text-center text-gray-500 dark:text-gray-400">
                      No shared items found
                    </div>
                  )}
                </div>
              )}
            </div>
          </div>
        )}
      </div>
      
      {/* Search Modal */}
      {showSearch && (
        <div className="fixed inset-0 z-50 flex items-center justify-center backdrop-blur-sm" onClick={() => setShowSearch(false)}>
          <div 
            className="w-[600px] max-w-[90vw] max-h-[80vh] border-2 border-black  rounded-lg backdrop-blur-md bg-transparent overflow-hidden"
            ref={searchRef}
            onClick={(e) => e.stopPropagation()} // Prevent modal from closing when clicking inside
          >
            <div className="p-3 border-b border-black ">
              <div className="relative flex items-center">
                <RiSearchLine className="absolute left-3 top-1/2 transform -translate-y-1/2   " />
                <input
                  type="text"
                  placeholder="Search lessons, courses, topics, exams..."
                  className="w-full pl-10 pr-4 py-3 rounded-lg border border-black   bg-opacity-20  text-gray-900  focus:outline-none focus:ring-2 focus:ring-blue-500"
                  value={searchQuery}
                  onChange={handleSearchChange}
                  autoFocus
                />
              </div>
            </div>
            
            <div className="max-h-[60vh] overflow-y-auto ">
              {isSearching ? (
                <div className="p-6 text-center">
                  <div className="inline-block h-6 w-6 animate-spin rounded-full border-2 border-solid border-blue-500 border-r-transparent"></div>
                  <p className="mt-2    ">Searching...</p>
                </div>
              ) : searchQuery.trim().length < 2 ? (
                <div className="p-6 text-center    ">
                  Type at least 2 characters to search
                </div>
              ) : !hasResults() ? (
                <div className="p-6 text-center    ">
                  No results found for &quot;{searchQuery}&quot;
                </div>
              ) : (
                <div className="divide-y divide-black dark:divide-white">
                  {/* Lessons Results */}
                  {searchResults.lessons.length > 0 && (
                    <div className="p-3">
                      <h3 className="text-xs font-semibold     uppercase tracking-wider mb-2">Lessons</h3>
                      <ul className="space-y-1">
                        {searchResults.lessons.map(lesson => (
                          <li key={`lesson-${lesson.id}`}>
                            <Link href={`/lessons/${lesson.id}`}>
                              <div 
                                className="w-full text-left px-3 py-2 rounded-md hover:bg-white hover:bg-opacity-30 dark:hover:bg-black dark:hover:bg-opacity-30 transition-colors duration-150"
                                onClick={() => {
                                  setShowSearch(false); 
                                  setSearchQuery('');
                                }}
                              >
                                <p className="font-medium     truncate">{lesson.title}</p>
                                {lesson.summary && (
                                  <p className="text-sm text-gray-700 dark:text-gray-300 truncate">{lesson.summary}</p>
                                )}
                              </div>
                            </Link>
                          </li>
                        ))}
                      </ul>
                    </div>
                  )}
                  
                  {/* Courses Results */}
                  {searchResults.courses.length > 0 && (
                    <div className="p-3">
                      <h3 className="text-xs font-semibold     uppercase tracking-wider mb-2">Courses</h3>
                      <ul className="space-y-1">
                        {searchResults.courses.map(course => (
                          <li key={`course-${course.id}`}>
                            <Link href={`/course/${course.title}`}>
                              <div 
                                className="w-full text-left px-3 py-2 rounded-md  transition-colors duration-150"
                                onClick={() => {
                                  setShowSearch(false); 
                                  setSearchQuery('');
                                }}
                              >
                                <p className="font-medium">{course.title}</p>
                              </div>
                            </Link>
                          </li>
                        ))}
                      </ul>
                    </div>
                  )}
                  
                  {/* Topics Results */}
                  {searchResults.topics.length > 0 && (
                    <div className="p-3">
                      <h3 className="text-xs font-semibold     uppercase tracking-wider mb-2">Topics</h3>
                      <ul className="space-y-1">
                        {searchResults.topics.map(topic => (
                          <li key={`topic-${topic.id}`}>
                            <Link href={`/course/${topic.course_title}/topic/${topic.title}`}>
                              <div 
                                className="w-full text-left px-3 py-2 rounded-md  transition-colors duration-150"
                                onClick={() => {
                                  setShowSearch(false); 
                                  setSearchQuery('');
                                }}
                              >
                                <p className="font-medium    ">{topic.title}</p>
                              </div>
                            </Link>
                          </li>
                        ))}
                      </ul>
                    </div>
                  )}
                  
                  {/* Exams Results */}
                  {searchResults.exams.length > 0 && (
                    <div className="p-3">
                      <h3 className="text-xs font-semibold uppercase tracking-wider mb-2">Exams</h3>
                      <ul className="space-y-1">
                        {searchResults.exams.map(exam => (
                          <li key={`exam-${exam.id}`}>
                            <Link href={`/exam/${exam.id}`}>
                              <div 
                                className="w-full text-left px-3 py-2 rounded-md  transition-colors duration-150"
                                onClick={() => {
                                  setShowSearch(false); 
                                  setSearchQuery('');
                                }}
                              >
                                <p className="font-medium    ">{exam.title}</p>
                              </div>
                            </Link>
                          </li>
                        ))}
                      </ul>
                    </div>
                  )}
                </div>
              )}
            </div>
            
            {hasResults() && (
              <div className="px-3 py-2 border-t border-black dark:border-white bg-white bg-opacity-20 dark:bg-black dark:bg-opacity-20">
                <p className="text-xs     text-center">
                  Click on a result to view details
                </p>
              </div>
            )}
          </div>
        </div>
      )}
    </header>
  );
};

export default Header; 