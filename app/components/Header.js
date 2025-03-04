import Link from "next/link";
import Image from "next/image";
import { RiFocus2Line } from "../config/icons";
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

  return (
    <header className="absolute right-4 top-4 z-50 p-4">
      <div className="flex items-center gap-3 bg-white">
        <button
          onClick={toggleDarkMode}
          className="hidden md:block p-2 rounded-full hover:bg-gray-100 dark:hover:bg-gray-800 transition-colors duration-200"
          aria-label="Toggle dark mode"
        >
          {isDarkMode ? <SunIcon /> : <MoonIcon />}
        </button>

        <Link 
          href="/lsession" 
          className="hidden md:block p-2 hover:bg-gray-100 dark:hover:bg-gray-800 rounded-full transition-colors duration-200"
          aria-label="Focus session"
        >
          <RiFocus2Line className="w-5 h-5" />
        </Link>

        {user && (
          <div className="flex items-center space-x-4" ref={dropdownRef}>
            <span className="hidden md:inline text-gray-700">{user.display_name}</span>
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
                className="mt-1 text-gray-500 hover:text-gray-700 transition-colors"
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
                <div className="absolute top-full mt-2 right-0 w-64 bg-white shadow-lg rounded-lg z-50 py-2 border border-gray-200">
                  <div className="px-4 py-2 border-b border-gray-200">
                    <h3 className="font-medium text-gray-700">Shared with you</h3>
                  </div>
                  
                  {loading ? (
                    <div className="p-4 text-center">
                      <div className="inline-block h-6 w-6 animate-spin rounded-full border-2 border-solid border-blue-500 border-r-transparent"></div>
                    </div>
                  ) : sharingUsers.length > 0 ? (
                    <SharedItemsMenu users={sharingUsers} currentUserId={user.id} onClose={() => setShowDropdown(false)} />
                  ) : (
                    <div className="p-4 text-center text-gray-500">
                      No shared items found
                    </div>
                  )}
                </div>
              )}
            </div>
          </div>
        )}
      </div>
    </header>
  );
};

export default Header; 