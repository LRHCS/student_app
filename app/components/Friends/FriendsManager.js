'use client';

import { useState, useEffect, useCallback } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import { useUser } from '../../contexts/UserContext';
import { FiSearch, FiUserPlus, FiUserMinus, FiUser, FiUsers, FiArrowUp, FiArrowDown, FiAward, FiClock, FiChevronDown, FiChevronUp } from 'react-icons/fi';
import { calculateLevel } from '../../utils/xpTracker';
import toast from 'react-hot-toast';
import { createClientComponentClient } from '@supabase/auth-helpers-nextjs';

// Get color for level indicator based on level
const getLevelColor = (level) => {
  if (level >= 100) return 'bg-yellow-500';
  if (level >= 80) return 'bg-orange-500';
  if (level >= 60) return 'bg-red-500';
  if (level >= 40) return 'bg-purple-500';
  if (level >= 20) return 'bg-indigo-500';
  if (level >= 10) return 'bg-blue-500';
  if (level >= 5) return 'bg-green-500';
  return 'bg-gray-500';
};

const FriendsManager = () => {
  const { user, friends, friendsLoading, fetchFriends, addFriend, removeFriend } = useUser();
  const [searchQuery, setSearchQuery] = useState('');
  const [searchResults, setSearchResults] = useState([]);
  const [isSearching, setIsSearching] = useState(false);
  const [activeTab, setActiveTab] = useState('friends');
  const [sortedFriends, setSortedFriends] = useState([]);
  const [sortBy, setSortBy] = useState('level'); // 'level', 'xp', or 'streak'
  const [sortDirection, setSortDirection] = useState('desc'); // 'asc' or 'desc'
  const supabase = createClientComponentClient();

  // Fetch friends list on component mount
  useEffect(() => {
    if (user?.id) {
      fetchFriendsWithStreaks(user.id);
    }
  }, [user?.id]);

  // Fetch friends with streak information
  const fetchFriendsWithStreaks = async (userId) => {
    if (!userId) return;
    
    setFriendsLoading(true);
    try {
      // First get the friends list from the user context
      await fetchFriends(userId);
      
      // Then fetch additional streak data for each friend
      if (friends && friends.length > 0) {
        const friendsWithStreaks = await Promise.all(
          friends.map(async (friend) => {
            try {
              const { data, error } = await supabase
                .from('profiles')
                .select('pomodoro_sessions')
                .eq('id', friend.id)
                .single();
              
              if (error) throw error;
              
              // Calculate streak from pomodoro_sessions
              const streak = calculateStreak(data?.pomodoro_sessions || {});
              
              return { ...friend, streak };
            } catch (error) {
              console.error(`Error fetching streak for friend ${friend.id}:`, error);
              return { ...friend, streak: 0 };
            }
          })
        );
        
        // Sort the friends based on the current sort criteria
        sortFriends(friendsWithStreaks);
      }
    } catch (error) {
      console.error('Error fetching friends with streaks:', error);
    } finally {
      setFriendsLoading(false);
    }
  };

  // Calculate streak from pomodoro_sessions
  const calculateStreak = (pomodoroSessions) => {
    pomodoroSessions = pomodoroSessions || {};
    let currentStreak = 0;
    
    // Get today's date and format it as YYYY-MM-DD
    const today = new Date();
    
    // Start counting from today backwards
    let date = new Date(today);
    while (true) {
      const dateStr = date.toISOString().split('T')[0];
      if (pomodoroSessions[dateStr] && pomodoroSessions[dateStr].count > 0) {
        currentStreak++;
        // Move to previous day
        date.setDate(date.getDate() - 1);
      } else {
        break;
      }
    }
    
    return currentStreak;
  };

  // Sort friends based on the current sort criteria
  const sortFriends = (friendsToSort = [...friends]) => {
    if (!friendsToSort || friendsToSort.length === 0) {
      setSortedFriends([]);
      return;
    }
    
    const sorted = [...friendsToSort].sort((a, b) => {
      let valueA, valueB;
      
      if (sortBy === 'level') {
        valueA = calculateLevel(a.xp || 0);
        valueB = calculateLevel(b.xp || 0);
        
        // If levels are the same, sort by XP
        if (valueA === valueB) {
          valueA = a.xp || 0;
          valueB = b.xp || 0;
        }
      } else if (sortBy === 'xp') {
        valueA = a.xp || 0;
        valueB = b.xp || 0;
      } else if (sortBy === 'streak') {
        valueA = a.streak || 0;
        valueB = b.streak || 0;
        
        // If streaks are the same, sort by level
        if (valueA === valueB) {
          const levelA = calculateLevel(a.xp || 0);
          const levelB = calculateLevel(b.xp || 0);
          
          if (levelA !== levelB) {
            valueA = levelA;
            valueB = levelB;
          } else {
            valueA = a.xp || 0;
            valueB = b.xp || 0;
          }
        }
      }
      
      // Apply sort direction
      return sortDirection === 'desc' ? valueB - valueA : valueA - valueB;
    });
    
    setSortedFriends(sorted);
  };

  // Handle sort change
  const handleSortChange = (newSortBy) => {
    if (newSortBy === sortBy) {
      // Toggle direction if clicking the same sort option
      setSortDirection(sortDirection === 'desc' ? 'asc' : 'desc');
    } else {
      // Set new sort option with default descending direction
      setSortBy(newSortBy);
      setSortDirection('desc');
    }
  };

  // Re-sort when sort criteria changes
  useEffect(() => {
    sortFriends();
    
    // Also sort search results if there are any
    if (searchResults.length > 0) {
      const sortedSearchResults = [...searchResults].sort((a, b) => {
        let valueA, valueB;
        
        if (sortBy === 'level') {
          valueA = calculateLevel(a.xp || 0);
          valueB = calculateLevel(b.xp || 0);
          
          // If levels are the same, sort by XP
          if (valueA === valueB) {
            valueA = a.xp || 0;
            valueB = b.xp || 0;
          }
        } else if (sortBy === 'xp') {
          valueA = a.xp || 0;
          valueB = b.xp || 0;
        } else if (sortBy === 'streak') {
          valueA = a.streak || 0;
          valueB = b.streak || 0;
          
          // If streaks are the same, sort by level
          if (valueA === valueB) {
            const levelA = calculateLevel(a.xp || 0);
            const levelB = calculateLevel(b.xp || 0);
            
            if (levelA !== levelB) {
              valueA = levelA;
              valueB = levelB;
            } else {
              valueA = a.xp || 0;
              valueB = b.xp || 0;
            }
          }
        }
        
        // Apply sort direction
        return sortDirection === 'desc' ? valueB - valueA : valueA - valueB;
      });
      
      setSearchResults(sortedSearchResults);
    }
  }, [sortBy, sortDirection, friends, searchResults]);

  // Handle search input change
  const handleSearchChange = (e) => {
    setSearchQuery(e.target.value);
  };

  // Search for users
  const searchUsers = async () => {
    if (searchQuery.trim().length < 3) {
      setSearchResults([]);
      return;
    }

    setIsSearching(true);
    try {
      const response = await fetch(`/api/friends/search?query=${encodeURIComponent(searchQuery)}`);
      const data = await response.json();
      
      if (response.ok) {
        // Get users with streak information
        const usersWithStreaks = await Promise.all(
          (data.users || []).map(async (user) => {
            try {
              const { data: profileData, error } = await supabase
                .from('profiles')
                .select('pomodoro_sessions')
                .eq('id', user.id)
                .single();
              
              if (error) throw error;
              
              // Calculate streak from pomodoro_sessions
              const streak = calculateStreak(profileData?.pomodoro_sessions || {});
              
              return { ...user, streak };
            } catch (error) {
              console.error(`Error fetching streak for user ${user.id}:`, error);
              return { ...user, streak: 0 };
            }
          })
        );
        
        // Sort search results by XP level
        const sortedResults = usersWithStreaks.sort((a, b) => {
          const levelA = calculateLevel(a.xp || 0);
          const levelB = calculateLevel(b.xp || 0);
          
          // Sort by level in descending order (highest level first)
          if (levelB !== levelA) {
            return levelB - levelA;
          }
          
          // If levels are the same, sort by XP in descending order
          return (b.xp || 0) - (a.xp || 0);
        });
        
        setSearchResults(sortedResults);
      } else {
        console.error('Error searching users:', data.error);
        toast.error('Failed to search users');
      }
    } catch (error) {
      console.error('Error searching users:', error);
      toast.error('Failed to search users');
    } finally {
      setIsSearching(false);
    }
  };

  // Handle search form submission
  const handleSearchSubmit = (e) => {
    e.preventDefault();
    searchUsers();
  };

  // Handle add friend
  const handleAddFriend = async (friendId) => {
    const result = await addFriend(friendId);
    
    if (result.success) {
      toast.success('Friend added successfully');
      
      // Update search results to reflect the new friend status
      setSearchResults(prevResults => 
        prevResults.map(user => 
          user.id === friendId ? { ...user, isFriend: true } : user
        )
      );
      
      // Refresh friends list to include the new friend
      if (user?.id) {
        fetchFriendsWithStreaks(user.id);
      }
    } else {
      console.error('Error adding friend:', result.error);
      toast.error(result.error || 'Failed to add friend');
    }
  };

  // Handle remove friend
  const handleRemoveFriend = async (friendId) => {
    const result = await removeFriend(friendId);
    
    if (result.success) {
      toast.success('Friend removed successfully');
      
      // Update search results if the removed friend is in the search results
      setSearchResults(prevResults => 
        prevResults.map(user => 
          user.id === friendId ? { ...user, isFriend: false } : user
        )
      );
      
      // Update sorted friends list
      setSortedFriends(prevSorted => 
        prevSorted.filter(friend => friend.id !== friendId)
      );
    } else {
      console.error('Error removing friend:', result.error);
      toast.error(result.error || 'Failed to remove friend');
    }
  };

  // Render user card
  const UserCard = ({ user, isFriend, onAddFriend, onRemoveFriend }) => {
    const level = calculateLevel(user.xp || 0);
    
    return (
      <div className="flex items-center justify-between p-4 bg-white dark:bg-gray-800 rounded-lg shadow-sm border border-gray-200 dark:border-gray-700">
        <div className="flex items-center space-x-3">
          <div className="relative h-12 w-12 rounded-full overflow-hidden">
            <Image 
              src={user.avatar || '/default-avatar.png'} 
              alt={user.display_name || 'User'} 
              fill
              className="object-cover"
            />
          </div>
          <div>
            <h3 className="font-medium">{user.display_name}</h3>
            <div className="flex flex-wrap items-center gap-2 text-sm text-gray-500 dark:text-gray-400 mt-1">
              <span className={`flex items-center ${getLevelColor(level)} text-white px-2 py-0.5 rounded-full text-xs`}>
                Lvl {level}
              </span>
              <span className="flex items-center bg-blue-100 dark:bg-blue-900 text-blue-800 dark:text-blue-200 px-2 py-0.5 rounded-full text-xs">
                {user.xp || 0} XP
              </span>
              <span className="flex items-center bg--100 dark:bg-orange-900 text-orange-800 dark:text-orange-200 px-2 py-0.5 rounded-full text-xs">
                <span className="font-bold mr-1">🔥</span>
                {user.streak !== undefined ? user.streak : 0} Day{(user.streak !== undefined ? user.streak : 0) !== 1 ? 's' : ''} Streak
              </span>
            </div>
          </div>
        </div>
        <div>
          {isFriend ? (
            <button
              onClick={() => onRemoveFriend(user.id)}
              className="p-2 text-red-500 hover:bg-red-50 dark:hover:bg-red-900 dark:hover:bg-opacity-30 rounded-full transition-colors"
              aria-label="Remove friend"
            >
              <FiUserMinus className="w-5 h-5" />
            </button>
          ) : (
            <button
              onClick={() => onAddFriend(user.id)}
              className="p-2 text-orange-500 hover:bg-orange-50 dark:hover:bg-orange-900 dark:hover:bg-opacity-30 rounded-full transition-colors"
              aria-label="Add friend"
            >
              <FiUserPlus className="w-5 h-5" />
            </button>
          )}
        </div>
      </div>
    );
  };

  return (
    <div className="bg-white dark:bg-gray-800 rounded-lg shadow-md p-6 mb-6">
      <div className="flex items-center justify-between mb-6">
        <h2 className="text-2xl font-bold">Friends</h2>
        <div className="flex space-x-2">
          <button
            onClick={() => setActiveTab('friends')}
            className={`px-4 py-2 rounded-md transition-colors ${
              activeTab === 'friends'
                ? 'bg-blue-500 text-white'
                : 'bg-gray-100 dark:bg-gray-700 hover:bg-gray-200 dark:hover:bg-gray-600'
            }`}
          >
            <FiUsers className="inline-block mr-2" />
            My Friends
          </button>
          <button
            onClick={() => setActiveTab('search')}
            className={`px-4 py-2 rounded-md transition-colors ${
              activeTab === 'search'
                ? 'bg-blue-500 text-white'
                : 'bg-gray-100 dark:bg-gray-700 hover:bg-gray-200 dark:hover:bg-gray-600'
            }`}
          >
            <FiSearch className="inline-block mr-2" />
            Find Friends
          </button>
        </div>
      </div>

      {activeTab === 'friends' ? (
        <div>
          {friendsLoading ? (
            <div className="flex justify-center items-center h-40">
              <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-500"></div>
            </div>
          ) : sortedFriends.length === 0 ? (
            <div className="text-center py-10">
              <FiUser className="mx-auto h-12 w-12 text-gray-400 dark:text-gray-500 mb-3" />
              <h3 className="text-lg font-medium text-gray-900 dark:text-gray-100">No friends yet</h3>
              <p className="mt-1 text-sm text-gray-500 dark:text-gray-400">
                Start by searching for users to add as friends.
              </p>
              <div className="mt-6">
                <button
                  onClick={() => setActiveTab('search')}
                  className="inline-flex items-center px-4 py-2 border border-transparent rounded-md shadow-sm text-sm font-medium text-white bg-blue-600 hover:bg-blue-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-blue-500"
                >
                  <FiSearch className="mr-2 -ml-1 h-5 w-5" />
                  Find Friends
                </button>
              </div>
            </div>
          ) : (
            <div>
              <div className="flex flex-wrap items-center justify-between mb-4">
                <p className="text-sm text-gray-500 dark:text-gray-400">
                  Sort friends by:
                </p>
                <div className="flex flex-wrap gap-2 mt-2 sm:mt-0">
                  <button
                    onClick={() => handleSortChange('level')}
                    className={`flex items-center px-3 py-1.5 text-xs font-medium rounded-md transition-colors ${
                      sortBy === 'level'
                        ? 'bg-blue-500 text-white'
                        : 'bg-gray-100 dark:bg-gray-700 hover:bg-gray-200 dark:hover:bg-gray-600'
                    }`}
                  >
                    Level
                    {sortBy === 'level' && (
                      sortDirection === 'desc' 
                        ? <FiArrowDown className="ml-1" /> 
                        : <FiArrowUp className="ml-1" />
                    )}
                  </button>
                  <button
                    onClick={() => handleSortChange('xp')}
                    className={`flex items-center px-3 py-1.5 text-xs font-medium rounded-md transition-colors ${
                      sortBy === 'xp'
                        ? 'bg-blue-500 text-white'
                        : 'bg-gray-100 dark:bg-gray-700 hover:bg-gray-200 dark:hover:bg-gray-600'
                    }`}
                  >
                    XP
                    {sortBy === 'xp' && (
                      sortDirection === 'desc' 
                        ? <FiArrowDown className="ml-1" /> 
                        : <FiArrowUp className="ml-1" />
                    )}
                  </button>
                  <button
                    onClick={() => handleSortChange('streak')}
                    className={`flex items-center px-3 py-1.5 text-xs font-medium rounded-md transition-colors ${
                      sortBy === 'streak'
                        ? 'bg-blue-500 text-white'
                        : 'bg-gray-100 dark:bg-gray-700 hover:bg-gray-200 dark:hover:bg-gray-600'
                    }`}
                  >
                    Streak
                    {sortBy === 'streak' && (
                      sortDirection === 'desc' 
                        ? <FiArrowDown className="ml-1" /> 
                        : <FiArrowUp className="ml-1" />
                    )}
                  </button>
                </div>
              </div>
              <div className="grid grid-cols-1 gap-4">
                {sortedFriends.map(friend => (
                  <UserCard
                    key={friend.id}
                    user={friend}
                    isFriend={true}
                    onRemoveFriend={handleRemoveFriend}
                  />
                ))}
              </div>
            </div>
          )}
        </div>
      ) : (
        <div>
          <form onSubmit={handleSearchSubmit} className="mb-6">
            <div className="relative">
              <input
                type="text"
                placeholder="Search by name or email..."
                value={searchQuery}
                onChange={handleSearchChange}
                className="w-full px-4 py-2 pl-10 border border-gray-300 dark:border-gray-600 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500 dark:bg-gray-700 dark:text-white"
                minLength={3}
              />
              <FiSearch className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400 dark:text-gray-500" />
              <button
                type="submit"
                className="absolute right-2 top-1/2 transform -translate-y-1/2 px-3 py-1 bg-blue-500 text-white rounded-md hover:bg-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:ring-offset-2"
                disabled={searchQuery.trim().length < 3 || isSearching}
              >
                {isSearching ? 'Searching...' : 'Search'}
              </button>
            </div>
          </form>

          {isSearching ? (
            <div className="flex justify-center items-center h-40">
              <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-500"></div>
            </div>
          ) : searchResults.length > 0 ? (
            <div>
              <div className="flex flex-wrap items-center justify-between mb-4">
                <p className="text-sm text-gray-500 dark:text-gray-400">
                  Sort results by:
                </p>
                <div className="flex flex-wrap gap-2 mt-2 sm:mt-0">
                  <button
                    onClick={() => handleSortChange('level')}
                    className={`flex items-center px-3 py-1.5 text-xs font-medium rounded-md transition-colors ${
                      sortBy === 'level'
                        ? 'bg-blue-500 text-white'
                        : 'bg-gray-100 dark:bg-gray-700 hover:bg-gray-200 dark:hover:bg-gray-600'
                    }`}
                  >
                    Level
                    {sortBy === 'level' && (
                      sortDirection === 'desc' 
                        ? <FiArrowDown className="ml-1" /> 
                        : <FiArrowUp className="ml-1" />
                    )}
                  </button>
                  <button
                    onClick={() => handleSortChange('xp')}
                    className={`flex items-center px-3 py-1.5 text-xs font-medium rounded-md transition-colors ${
                      sortBy === 'xp'
                        ? 'bg-blue-500 text-white'
                        : 'bg-gray-100 dark:bg-gray-700 hover:bg-gray-200 dark:hover:bg-gray-600'
                    }`}
                  >
                    XP
                    {sortBy === 'xp' && (
                      sortDirection === 'desc' 
                        ? <FiArrowDown className="ml-1" /> 
                        : <FiArrowUp className="ml-1" />
                    )}
                  </button>
                  <button
                    onClick={() => handleSortChange('streak')}
                    className={`flex items-center px-3 py-1.5 text-xs font-medium rounded-md transition-colors ${
                      sortBy === 'streak'
                        ? 'bg-blue-500 text-white'
                        : 'bg-gray-100 dark:bg-gray-700 hover:bg-gray-200 dark:hover:bg-gray-600'
                    }`}
                  >
                    Streak
                    {sortBy === 'streak' && (
                      sortDirection === 'desc' 
                        ? <FiArrowDown className="ml-1" /> 
                        : <FiArrowUp className="ml-1" />
                    )}
                  </button>
                </div>
              </div>
              <div className="grid grid-cols-1 gap-4">
                {searchResults.map(user => (
                  <UserCard
                    key={user.id}
                    user={user}
                    isFriend={user.isFriend}
                    onAddFriend={handleAddFriend}
                    onRemoveFriend={handleRemoveFriend}
                  />
                ))}
              </div>
            </div>
          ) : searchQuery.trim().length >= 3 ? (
            <div className="text-center py-10">
              <FiSearch className="mx-auto h-12 w-12 text-gray-400 dark:text-gray-500 mb-3" />
              <h3 className="text-lg font-medium text-gray-900 dark:text-gray-100">No users found</h3>
              <p className="mt-1 text-sm text-gray-500 dark:text-gray-400">
                Try a different search term.
              </p>
            </div>
          ) : (
            <div className="text-center py-10">
              <FiSearch className="mx-auto h-12 w-12 text-gray-400 dark:text-gray-500 mb-3" />
              <h3 className="text-lg font-medium text-gray-900 dark:text-gray-100">Search for users</h3>
              <p className="mt-1 text-sm text-gray-500 dark:text-gray-400">
                Enter at least 3 characters to search.
              </p>
            </div>
          )}
        </div>
      )}
    </div>
  );
};

export default FriendsManager; 