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
  const { user, fetchFriends } = useUser();
  const [searchQuery, setSearchQuery] = useState('');
  const [searchResults, setSearchResults] = useState([]);
  const [isSearching, setIsSearching] = useState(false);
  const [activeTab, setActiveTab] = useState('friends');
  const [friendsList, setFriendsList] = useState([]);
  const [sortedFriends, setSortedFriends] = useState([]);
  const [incomingRequests, setIncomingRequests] = useState([]);
  const [outgoingRequests, setOutgoingRequests] = useState([]);
  const [sortBy, setSortBy] = useState('level'); 
  const [sortDirection, setSortDirection] = useState('desc');
  const [isLoading, setIsLoading] = useState(false);
  const supabase = createClientComponentClient();

  // Fetch friends list on component mount
  useEffect(() => {
    if (user?.id) {
      fetchFriendsData(user.id);
    }
  }, [user?.id]);

  // Set the active tab to 'requests' when there are incoming requests
  useEffect(() => {
    // If there are incoming requests, switch to the requests tab
    if (incomingRequests.length > 0 && activeTab === 'friends') {
      setActiveTab('requests');
    }
  }, [incomingRequests.length, activeTab]);

  // Update sortedFriends whenever friends data or sorting criteria change
  useEffect(() => {
    if (friendsList && friendsList.length > 0) {
      sortFriends(friendsList);
    }
  }, [friendsList, sortBy, sortDirection]);

  // Fetch friends data including requests
  const fetchFriendsData = async (userId) => {
    if (!userId) return;
    
    try {
      setIsLoading(true);
      console.log("Fetching friends data...");
      
      if (user?.id) {
        // Get confirmed friends with your friends array data
        const { data: userData, error: userDataError } = await supabase
          .from('profiles')
          .select('friends')
          .eq('id', user.id)
          .single();
          
        if (userDataError) {
          console.error('Error fetching user data:', userDataError);
          return;
        }
        
        console.log('User friends data:', userData?.friends);
        
        if (!userData?.friends || !Array.isArray(userData.friends)) {
          console.log('No friends data found or invalid format:', userData);
          setFriendsList([]);
          setIncomingRequests([]);
          setOutgoingRequests([]);
          return;
        }

        // Log the structure of the first friend to debug
        if (userData.friends.length > 0) {
          console.log('First friend structure:', JSON.stringify(userData.friends[0]));
        }
      
        // Get your friends data (where confirmed is true)
        const confirmedFriendIds = userData.friends
          .filter(friend => {
            // Check if friend has the right structure and confirmed is true
            return friend && typeof friend === 'object' && 'uid' in friend && 'confirmed' in friend && friend.confirmed === true;
          })
          .map(friend => {
            // Return only the uid property
            return friend.uid;
          })
          .filter(id => id && typeof id === 'string'); // Filter out any undefined or non-string IDs
          
        console.log('Confirmed friend IDs:', confirmedFriendIds);
          
        if (confirmedFriendIds.length > 0) {
          // Make sure we're passing an array of strings, not objects
          const validFriendIds = confirmedFriendIds.filter(id => typeof id === 'string');
          console.log('Valid friend IDs for query:', validFriendIds);
          
          if (validFriendIds.length === 0) {
            setFriendsList([]);
            setSortedFriends([]);
          } else {
            const { data: friendsData, error: friendsError } = await supabase
              .from('profiles')
              .select('*')
              .in('id', validFriendIds);
            
            if (friendsError) {
              console.error('Error fetching friends:', friendsError);
            } else {
              console.log("Confirmed friends data:", friendsData);
              setFriendsList(friendsData || []);
              setSortedFriends(friendsData || []);
            }
          }
        } else {
          setFriendsList([]);
          setSortedFriends([]);
        }
        
        // Get incoming friend requests (where you are NOT the sender and confirmed is false)
        const incomingRequestIds = userData.friends
          .filter(friend => {
            // Check if friend has the right structure and is an incoming request
            return friend && typeof friend === 'object' && 'uid' in friend && 'sender' in friend && 'confirmed' in friend 
              && friend.sender === false && friend.confirmed === false;
          })
          .map(friend => friend.uid)
          .filter(id => id && typeof id === 'string'); // Filter out any undefined or non-string IDs
        
        console.log('Incoming request IDs:', incomingRequestIds);
        
        if (incomingRequestIds.length > 0) {
          // Make sure we're passing an array of strings, not objects
          const validIncomingIds = incomingRequestIds.filter(id => typeof id === 'string');
          console.log('Valid incoming request IDs for query:', validIncomingIds);
          
          if (validIncomingIds.length === 0) {
            setIncomingRequests([]);
          } else {
            const { data: incomingData, error: incomingError } = await supabase
              .from('profiles')
              .select('*')
              .in('id', validIncomingIds);
            
            if (incomingError) {
              console.error('Error fetching incoming requests:', incomingError);
            } else {
              console.log("Incoming requests data:", incomingData);
              setIncomingRequests(incomingData || []);
            }
          }
        } else {
          setIncomingRequests([]);
        }
        
        // Get outgoing friend requests (where you ARE the sender and confirmed is false)
        const outgoingRequestIds = userData.friends
          .filter(friend => {
            // Check if friend has the right structure and is an outgoing request
            return friend && typeof friend === 'object' && 'uid' in friend && 'sender' in friend && 'confirmed' in friend 
              && friend.sender === true && friend.confirmed === false;
          })
          .map(friend => friend.uid)
          .filter(id => id && typeof id === 'string'); // Filter out any undefined or non-string IDs
        
        console.log('Outgoing request IDs:', outgoingRequestIds);
        
        if (outgoingRequestIds.length > 0) {
          // Make sure we're passing an array of strings, not objects
          const validOutgoingIds = outgoingRequestIds.filter(id => typeof id === 'string');
          console.log('Valid outgoing request IDs for query:', validOutgoingIds);
          
          if (validOutgoingIds.length === 0) {
            setOutgoingRequests([]);
          } else {
            const { data: outgoingData, error: outgoingError } = await supabase
              .from('profiles')
              .select('*')
              .in('id', validOutgoingIds);
            
            if (outgoingError) {
              console.error('Error fetching outgoing requests:', outgoingError);
            } else {
              console.log("Outgoing requests data:", outgoingData);
              setOutgoingRequests(outgoingData || []);
            }
          }
        } else {
          setOutgoingRequests([]);
        }
      }
    } catch (error) {
      console.error('Error in fetchFriendsData:', error);
    } finally {
      setIsLoading(false);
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
  const sortFriends = (friendsToSort = [...friendsList]) => {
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

  // New separation into two effects:

  useEffect(() => {
    sortFriends();
  }, [sortBy, sortDirection, friendsList]);

  useEffect(() => {
    if (searchResults.length > 0) {
      const sortedSearchResults = [...searchResults].sort((a, b) => {
        let valueA, valueB;
        if (sortBy === 'level') {
          valueA = calculateLevel(a.xp || 0);
          valueB = calculateLevel(b.xp || 0);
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
        return sortDirection === 'desc' ? valueB - valueA : valueA - valueB;
      });
      setSearchResults(sortedSearchResults);
    }
  }, [sortBy, sortDirection]);

  // Handle search input change
  const handleSearchChange = (e) => {
    setSearchQuery(e.target.value);
  };

  // Search for users
  const searchUsers = async () => {
    if (searchQuery.trim().length < 3) {
      toast.error('Please enter at least 3 characters to search');
      setSearchResults([]);
      return;
    }

    setIsSearching(true);
    try {
      console.log(`Searching for users with query: ${searchQuery}`);
      const response = await fetch(`/api/friends/search?query=${encodeURIComponent(searchQuery)}`);
      const data = await response.json();
      
      if (response.ok) {
        console.log('Search response:', data);
        
        if (data.message) {
          toast.info(data.message);
        }
        
        if (!data.users || data.users.length === 0) {
          setSearchResults([]);
          return;
        }
        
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
              
              // Check if this user is in outgoing requests
              const hasPendingRequest = outgoingRequests.some(request => request.id === user.id);
              
              return { 
                ...user, 
                streak,
                isPending: hasPendingRequest // Add isPending flag 
              };
            } catch (error) {
              console.error(`Error fetching streak for user ${user.id}:`, error);
              return { ...user, streak: 0 };
            }
          })
        );
        
        // Sort search results based on current sort criteria
        let sortedResults = [...usersWithStreaks];
        
        if (sortBy === 'level') {
          sortedResults = sortedResults.sort((a, b) => {
            const levelA = calculateLevel(a.xp || 0);
            const levelB = calculateLevel(b.xp || 0);
            return sortDirection === 'desc' ? levelB - levelA : levelA - levelB;
          });
        } else if (sortBy === 'xp') {
          sortedResults = sortedResults.sort((a, b) => {
            return sortDirection === 'desc' ? (b.xp || 0) - (a.xp || 0) : (a.xp || 0) - (b.xp || 0);
          });
        } else if (sortBy === 'streak') {
          sortedResults = sortedResults.sort((a, b) => {
            return sortDirection === 'desc' ? (b.streak || 0) - (a.streak || 0) : (a.streak || 0) - (b.streak || 0);
          });
        }
        
        console.log(`Found ${sortedResults.length} users after processing`);
        setSearchResults(sortedResults);
      } else {
        console.error('Error searching users:', data.error);
        toast.error(data.error || 'Failed to search users');
        setSearchResults([]);
      }
    } catch (error) {
      console.error('Error searching users:', error);
      toast.error('Failed to search users. Please try again.');
      setSearchResults([]);
    } finally {
      setIsSearching(false);
    }
  };

  // Handle search form submission
  const handleSearchSubmit = (e) => {
    e.preventDefault();
    searchUsers();
  };

  // Handle adding a friend (sending a request)
  const handleAddFriend = async (friendId) => {
    try {
      const response = await fetch('/api/friends', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ friendId }),
      });
      
      const data = await response.json();
      
      if (response.ok) {
        toast.success('Friend request sent successfully');
        
        // Update search results to reflect pending status
        setSearchResults(prevResults => 
          prevResults.map(user => 
            user.id === friendId ? { ...user, isPending: true } : user
          )
        );
        
        // Refresh friends data to include the new request
        if (user?.id) {
          fetchFriendsData(user.id);
        }
        
        return { success: true };
      } else {
        console.error('Error adding friend:', data.error);
        toast.error(data.error || 'Failed to send friend request');
        return { success: false, error: data.error };
      }
    } catch (error) {
      console.error('Error adding friend:', error);
      toast.error('Failed to send friend request. Please try again.');
      return { success: false, error: 'Failed to send friend request' };
    }
  };

  // Handle accepting a friend request
  const handleAcceptFriendRequest = async (friendId) => {
    try {
      const response = await fetch('/api/friends', {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ friendId, accept: true }),
      });
      
      const data = await response.json();
      
      if (response.ok) {
        toast.success('Friend request accepted');
        
        // Refresh friends data to update the request status
        if (user?.id) {
          // Remove from incoming requests immediately for better UX
          setIncomingRequests(prev => prev.filter(request => request.id !== friendId));
          
          // Fetch updated data
          await fetchFriendsData(user.id);
        }
        
        return { success: true };
      } else {
        console.error('Error accepting friend request:', data.error);
        toast.error(data.error || 'Failed to accept friend request');
        return { success: false, error: data.error };
      }
    } catch (error) {
      console.error('Error accepting friend request:', error);
      toast.error('Failed to accept friend request. Please try again.');
      return { success: false, error: 'Failed to accept friend request' };
    }
  };

  // Handle rejecting a friend request
  const handleRejectFriendRequest = async (friendId) => {
    try {
      const response = await fetch('/api/friends', {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ friendId, accept: false }),
      });
      
      const data = await response.json();
      
      if (response.ok) {
        toast.success('Friend request rejected');
        
        // Refresh friends data to update the request status
        if (user?.id) {
          fetchFriendsData(user.id);
        }
        
        return { success: true };
      } else {
        console.error('Error rejecting friend request:', data.error);
        toast.error(data.error || 'Failed to reject friend request');
        return { success: false, error: data.error };
      }
    } catch (error) {
      console.error('Error rejecting friend request:', error);
      toast.error('Failed to reject friend request. Please try again.');
      return { success: false, error: 'Failed to reject friend request' };
    }
  };

  // Handle remove friend
  const handleRemoveFriend = async (friendId) => {
    try {
      const response = await fetch(`/api/friends?friendId=${friendId}`, {
        method: 'DELETE',
      });
      
      const data = await response.json();
      
      if (response.ok) {
        toast.success('Friend removed successfully');
        
        // Update search results if the removed friend is in the search results
        setSearchResults(prevResults => 
          prevResults.map(user => 
            user.id === friendId ? { ...user, isFriend: false, isPending: false } : user
          )
        );
        
        // Update sorted friends list
        setSortedFriends(prevSorted => 
          prevSorted.filter(friend => friend.id !== friendId)
        );
        
        // Refresh all friends data
        if (user?.id) {
          fetchFriendsData(user.id);
        }
        
        return { success: true };
      } else {
        console.error('Error removing friend:', data.error);
        toast.error(data.error || 'Failed to remove friend');
        return { success: false, error: data.error };
      }
    } catch (error) {
      console.error('Error removing friend:', error);
      toast.error('Failed to remove friend. Please try again.');
      return { success: false, error: 'Failed to remove friend' };
    }
  };

  // Cancel outgoing friend request
  const handleCancelRequest = async (friendId) => {
    try {
      // Use the delete endpoint to remove the pending request
      const response = await fetch(`/api/friends?friendId=${friendId}`, {
        method: 'DELETE',
      });
      
      const data = await response.json();
      
      if (response.ok) {
        toast.success('Friend request cancelled');
        
        // Update search results if necessary
        setSearchResults(prevResults => 
          prevResults.map(user => 
            user.id === friendId ? { ...user, isPending: false } : user
          )
        );
        
        // Remove from outgoing requests
        setOutgoingRequests(prevRequests => 
          prevRequests.filter(request => request.id !== friendId)
        );
        
        return { success: true };
      } else {
        console.error('Error cancelling request:', data.error);
        toast.error(data.error || 'Failed to cancel friend request');
        return { success: false, error: data.error };
      }
    } catch (error) {
      console.error('Error cancelling request:', error);
      toast.error('Failed to cancel friend request. Please try again.');
      return { success: false, error: 'Failed to cancel request' };
    }
  };

  // Render user card
  const UserCard = ({ user, isFriend, isPending, onAddFriend, onRemoveFriend, onAcceptRequest, onRejectRequest, onCancelRequest, isRequest }) => {
    const level = calculateLevel(user.xp || 0);
    const [isProcessing, setIsProcessing] = useState(false);
    
    const handleAddFriendClick = async (id) => {
      setIsProcessing(true);
      await onAddFriend(id);
      setIsProcessing(false);
    };
    
    const handleRemoveFriendClick = async (id) => {
      setIsProcessing(true);
      await onRemoveFriend(id);
      setIsProcessing(false);
    };

    const handleAcceptRequestClick = async (id) => {
      setIsProcessing(true);
      await onAcceptRequest(id);
      setIsProcessing(false);
    };

    const handleRejectRequestClick = async (id) => {
      setIsProcessing(true);
      await onRejectRequest(id);
      setIsProcessing(false);
    };

    const handleCancelRequestClick = async (id) => {
      setIsProcessing(true);
      await onCancelRequest(id);
      setIsProcessing(false);
    };
    
    return (
      <div className="flex items-center justify-between p-4 bg-white rounded-lg shadow-sm border border-gray-200 dark:border-gray-700">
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
              <span className="flex items-center bg-orange-100 dark:bg-orange-900 text-orange-800 dark:text-orange-200 px-2 py-0.5 rounded-full text-xs">
                <span className="font-bold mr-1">🔥</span>
                {user.streak !== undefined ? user.streak : 0} Day{(user.streak !== undefined ? user.streak : 0) !== 1 ? 's' : ''} Streak
              </span>
            </div>
          </div>
        </div>
        <div className="flex items-center">
          {isProcessing ? (
            <div className="p-2 rounded-full">
              <div className="w-5 h-5 border-2 border-gray-300 border-t-blue-500 rounded-full animate-spin"></div>
            </div>
          ) : isRequest === 'incoming' ? (
            <div className="flex space-x-2">
              <button
                onClick={() => handleRejectRequestClick(user.id)}
                className="p-2 text-red-500 hover:bg-red-50 dark:hover:bg-red-900 dark:hover:bg-opacity-30 rounded-full transition-colors"
                aria-label="Reject request"
                disabled={isProcessing}
              >
                <FiUserMinus className="w-5 h-5" />
              </button>
              <button
                onClick={() => handleAcceptRequestClick(user.id)}
                className="p-2 text-green-500 hover:bg-green-50 dark:hover:bg-green-900 dark:hover:bg-opacity-30 rounded-full transition-colors"
                aria-label="Accept request"
                disabled={isProcessing}
              >
                <FiUserPlus className="w-5 h-5" />
              </button>
            </div>
          ) : isRequest === 'outgoing' ? (
            <button
              onClick={() => handleCancelRequestClick(user.id)}
              className="p-2 text-red-500 hover:bg-red-50 dark:hover:bg-red-900 dark:hover:bg-opacity-30 rounded-full transition-colors"
              aria-label="Cancel request"
              disabled={isProcessing}
            >
              <FiUserMinus className="w-5 h-5" />
            </button>
          ) : isFriend ? (
            <button
              onClick={() => handleRemoveFriendClick(user.id)}
              className="p-2 text-red-500 hover:bg-red-50 dark:hover:bg-red-900 dark:hover:bg-opacity-30 rounded-full transition-colors"
              aria-label="Remove friend"
              disabled={isProcessing}
            >
              <FiUserMinus className="w-5 h-5" />
            </button>
          ) : isPending ? (
            <div className="px-3 py-1 text-sm text-gray-500 border border-gray-300 rounded-md">
              Request Sent
            </div>
          ) : (
            <button
              onClick={() => handleAddFriendClick(user.id)}
              className="p-2 text-orange-500 hover:bg-orange-50 dark:hover:bg-orange-900 dark:hover:bg-opacity-30 rounded-full transition-colors"
              aria-label="Add friend"
              disabled={isProcessing}
            >
              <FiUserPlus className="w-5 h-5" />
            </button>
          )}
        </div>
      </div>
    );
  };

  return (
    <div className="bg-white rounded-lg shadow-md p-6 mb-6">
      <div className="flex items-center justify-between mb-6">
        <h2 className="text-2xl font-bold">Friends</h2>
        <div className="flex flex-wrap space-x-2">
          <button
            onClick={() => setActiveTab('friends')}
            className={`px-4 py-2 rounded-md transition-colors ${
              activeTab === 'friends'
                ? 'bg-blue-500 text-white'
                : 'bg-gray-100 hover:bg-gray-200'
            }`}
          >
            <FiUsers className="inline-block mr-2" />
            My Friends
            {sortedFriends.length > 0 && (
              <span className="ml-1 px-1.5 py-0.5 text-xs bg-gray-200 text-gray-800 rounded-full">
                {sortedFriends.length}
              </span>
            )}
          </button>
          <button
            onClick={() => setActiveTab('requests')}
            className={`px-4 py-2 rounded-md transition-colors relative ${
              activeTab === 'requests'
                ? 'bg-blue-500 text-white'
                : 'bg-gray-100 hover:bg-gray-200'
            }`}
          >
            <FiClock className="inline-block mr-2" />
            Requests
            {(incomingRequests.length > 0 || outgoingRequests.length > 0) && (
              <span className="ml-1 px-1.5 py-0.5 text-xs bg-gray-200 text-gray-800 rounded-full">
                {incomingRequests.length + outgoingRequests.length}
              </span>
            )}
            {incomingRequests.length > 0 && (
              <span className="absolute -top-1 -right-1 w-3 h-3 bg-red-500 rounded-full animate-pulse"></span>
            )}
          </button>
          <button
            onClick={() => setActiveTab('search')}
            className={`px-4 py-2 rounded-md transition-colors ${
              activeTab === 'search'
                ? 'bg-blue-500 text-white'
                : 'bg-gray-100 hover:bg-gray-200'
            }`}
          >
            <FiSearch className="inline-block mr-2" />
            Find Friends
          </button>
        </div>
      </div>

      {activeTab === 'friends' ? (
        <div>
          {isLoading ? (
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
                  className="inline-flex items-center px-4 py-2 text-white border border-transparent rounded-md shadow-sm text-sm font-medium bg-blue-600 hover:bg-blue-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-blue-500"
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
                        : 'bg-gray-100 hover:bg-gray-200'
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
                        : 'bg-gray-100 hover:bg-gray-200'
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
                        : 'bg-gray-100 hover:bg-gray-200'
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
      ) : activeTab === 'requests' ? (
        <div>
          {isLoading ? (
            <div className="flex justify-center items-center h-40">
              <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-500"></div>
            </div>
          ) : incomingRequests.length === 0 && outgoingRequests.length === 0 ? (
            <div className="text-center py-10">
              <FiClock className="mx-auto h-12 w-12 text-gray-400 dark:text-gray-500 mb-3" />
              <h3 className="text-lg font-medium text-gray-900 dark:text-gray-100">No pending requests</h3>
              <p className="mt-1 text-sm text-gray-500 dark:text-gray-400">
                You don't have any pending friend requests.
              </p>
              <div className="mt-6">
                <button
                  onClick={() => setActiveTab('search')}
                  className="inline-flex items-center px-4 py-2 text-white border border-transparent rounded-md shadow-sm text-sm font-medium bg-blue-600 hover:bg-blue-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-blue-500"
                >
                  <FiSearch className="mr-2 -ml-1 h-5 w-5" />
                  Find Friends
                </button>
              </div>
            </div>
          ) : (
            <div className="space-y-6">
              {incomingRequests.length > 0 && (
                <div>
                  <h3 className="text-lg font-medium mb-3 flex items-center">
                    <FiArrowDown className="mr-2 text-blue-500" />
                    Incoming Requests
                    <span className="ml-2 px-2 py-0.5 text-xs bg-red-100 text-red-800 rounded-full">
                      {incomingRequests.length}
                    </span>
                  </h3>
                  <div className="grid grid-cols-1 gap-4 mb-6">
                    {incomingRequests.map(request => (
                      <UserCard
                        key={request.id}
                        user={request}
                        isRequest="incoming"
                        onAcceptRequest={handleAcceptFriendRequest}
                        onRejectRequest={handleRejectFriendRequest}
                      />
                    ))}
                  </div>
                </div>
              )}
              
              {outgoingRequests.length > 0 && (
                <div>
                  <h3 className="text-lg font-medium mb-3 flex items-center">
                    <FiArrowUp className="mr-2 text-orange-500" />
                    Outgoing Requests
                    <span className="ml-2 px-2 py-0.5 text-xs bg-orange-100 text-orange-800 rounded-full">
                      {outgoingRequests.length}
                    </span>
                  </h3>
                  <div className="grid grid-cols-1 gap-4">
                    {outgoingRequests.map(request => (
                      <UserCard
                        key={request.id}
                        user={request}
                        isRequest="outgoing"
                        onCancelRequest={handleCancelRequest}
                      />
                    ))}
                  </div>
                </div>
              )}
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
                className="w-full px-4 py-2 pl-10 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                minLength={3}
                autoFocus
              />
              <FiSearch className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400" />
              <button
                type="submit"
                className={`absolute right-2 top-1/2 transform -translate-y-1/2 px-3 py-1 ${
                  searchQuery.trim().length < 3 
                    ? 'bg-gray-300 cursor-not-allowed' 
                    : 'bg-blue-500 hover:bg-blue-600'
                } text-white rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500 focus:ring-offset-2 transition-colors`}
                disabled={searchQuery.trim().length < 3 || isSearching}
              >
                {isSearching ? (
                  <span className="flex items-center">
                    <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin mr-1"></div>
                    Searching...
                  </span>
                ) : 'Search'}
              </button>
            </div>
            <p className="text-xs text-gray-500 mt-2">
              Search by name or email address. Enter at least 3 characters. Email addresses are not displayed for privacy.
            </p>
          </form>

          {isSearching ? (
            <div className="flex justify-center items-center h-40">
              <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-500"></div>
              <p className="ml-2 text-gray-600">Searching for users...</p>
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
                        : 'bg-gray-100 hover:bg-gray-200'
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
                        : 'bg-gray-100 hover:bg-gray-200'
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
                        : 'bg-gray-100 hover:bg-gray-200'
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
                    isPending={user.isPending}
                    onAddFriend={handleAddFriend}
                    onRemoveFriend={handleRemoveFriend}
                  />
                ))}
              </div>
            </div>
          ) : searchQuery.trim().length >= 3 ? (
            <div className="text-center py-10">
              <FiSearch className="mx-auto h-12 w-12 text-gray-400 mb-3" />
              <h3 className="text-lg font-medium text-gray-900">No users found</h3>
              <p className="mt-1 text-sm text-gray-500">
                We couldn't find any users matching "{searchQuery}".
              </p>
              <p className="mt-3 text-sm text-gray-500">
                Try searching with:
                <ul className="mt-2 list-disc list-inside">
                  <li>Full or partial display name</li>
                  <li>Email address (emails are not displayed for privacy)</li>
                  <li>Different spelling</li>
                </ul>
              </p>
            </div>
          ) : (
            <div className="text-center py-10">
              <FiSearch className="mx-auto h-12 w-12 text-gray-400 mb-3" />
              <h3 className="text-lg font-medium text-gray-900">Search for users</h3>
              <p className="mt-1 text-sm text-gray-500"> 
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