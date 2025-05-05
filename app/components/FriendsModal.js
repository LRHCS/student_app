"use client";
import { useState, useEffect } from 'react';
import Image from 'next/image';
import { createClientComponentClient } from '@supabase/auth-helpers-nextjs';
import { RiSearchLine, RiUserAddLine, RiUserReceivedLine, RiUserSharedLine, RiCloseCircleLine, RiCheckLine, RiCloseLine } from 'react-icons/ri';
import toast from 'react-hot-toast';

const FriendsModal = ({ currentUser, onClose }) => {
  const supabase = createClientComponentClient();
  const [searchQuery, setSearchQuery] = useState('');
  const [searchResults, setSearchResults] = useState([]);
  const [isSearching, setIsSearching] = useState(false);
  const [activeTab, setActiveTab] = useState('friends'); // 'friends', 'pending', 'search'
  const [friends, setFriends] = useState([]);
  const [pendingRequests, setPendingRequests] = useState([]);
  const [sentRequests, setSentRequests] = useState([]);
  const [isLoading, setIsLoading] = useState(true);

  // Load friend data on component mount
  useEffect(() => {
    if (currentUser?.id) {
      loadFriendData();
    }
  }, [currentUser?.id]);

  const loadFriendData = async () => {
    setIsLoading(true);
    try {
      // Fetch current user's profile with friend data
      const { data: userData, error: userError } = await supabase
        .from('profiles')
        .select('friends, friend_requests')
        .eq('id', currentUser.id)
        .single();

      if (userError) throw userError;

      const friendsData = userData.friends || {
        list: []
      };
      
      const friendRequests = userData.friend_requests || {
        incoming: [],
        outgoing: []
      };

      // Fetch complete profile data for friends
      if (friendsData.list && friendsData.list.length > 0) {
        const { data: friendProfiles, error: friendsError } = await supabase
          .from('profiles')
          .select('id, display_name, avatar, email, xp')
          .in('id', friendsData.list);

        if (friendsError) throw friendsError;
        setFriends(friendProfiles || []);
      } else {
        setFriends([]);
      }

      // Fetch complete profile data for pending requests (incoming)
      if (friendRequests.incoming && friendRequests.incoming.length > 0) {
        const { data: pendingProfiles, error: pendingError } = await supabase
          .from('profiles')
          .select('id, display_name, avatar, email, xp')
          .in('id', friendRequests.incoming);

        if (pendingError) throw pendingError;
        setPendingRequests(pendingProfiles || []);
      } else {
        setPendingRequests([]);
      }

      // Fetch complete profile data for sent requests (outgoing)
      if (friendRequests.outgoing && friendRequests.outgoing.length > 0) {
        const { data: sentProfiles, error: sentError } = await supabase
          .from('profiles')
          .select('id, display_name, avatar, email, xp')
          .in('id', friendRequests.outgoing);

        if (sentError) throw sentError;
        setSentRequests(sentProfiles || []);
      } else {
        setSentRequests([]);
      }
    } catch (error) {
      console.error('Error loading friend data:', error);
      toast.error('Failed to load friend data');
    } finally {
      setIsLoading(false);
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
        setSearchResults([]);
        return;
      }
      
      performSearch(searchQuery);
    }, 300);
    
    return () => clearTimeout(searchDebounce);
  }, [searchQuery]);

  // Function to perform search for users
  const performSearch = async (query) => {
    if (!query.trim() || !currentUser?.id) return;
    
    setIsSearching(true);
    try {
      // Get current user's data to check friend requests
      const { data: userData, error: userDataError } = await supabase
        .from('profiles')
        .select('friends, friend_requests')
        .eq('id', currentUser.id)
        .single();
        
      if (userDataError) throw userDataError;
      
      // Search profiles by display_name or email
      const { data: results, error } = await supabase
        .from('profiles')
        .select('id, display_name, avatar, email, xp')
        .or(`display_name.ilike.%${query}%,email.ilike.%${query}%`)
        .neq('id', currentUser.id) // Exclude current user
        .limit(10);
      
      if (error) throw error;

      // Get lists for filtering
      const friendIds = userData.friends?.list || [];
      const incomingRequests = userData.friend_requests?.incoming || [];
      const outgoingRequests = userData.friend_requests?.outgoing || [];
      
      // Filter out users who are already friends or have pending requests
      const filteredResults = results.filter(user => 
        !friendIds.includes(user.id) && 
        !incomingRequests.includes(user.id) &&
        !outgoingRequests.includes(user.id)
      );
      
      setSearchResults(filteredResults);
    } catch (error) {
      console.error('Error searching users:', error);
      toast.error('Search failed');
    } finally {
      setIsSearching(false);
    }
  };

  // Send friend request
  const sendFriendRequest = async (userId) => {
    if (!currentUser?.id) return;
    
    try {
      // Get current user's data
      const { data: userData, error: userError } = await supabase
        .from('profiles')
        .select('friend_requests')
        .eq('id', currentUser.id)
        .single();

      if (userError) throw userError;

      // Initialize friend_requests if it doesn't exist
      const friendRequests = userData.friend_requests || {
        incoming: [],
        outgoing: []
      };

      // Add to outgoing requests
      if (!friendRequests.outgoing) friendRequests.outgoing = [];
      friendRequests.outgoing.push(userId);

      // Update current user's profile
      const { error: updateError } = await supabase
        .from('profiles')
        .update({ friend_requests: friendRequests })
        .eq('id', currentUser.id);

      if (updateError) throw updateError;

      // Get target user's data
      const { data: targetData, error: targetError } = await supabase
        .from('profiles')
        .select('friend_requests, display_name')
        .eq('id', userId)
        .single();

      if (targetError) throw targetError;
      
      // Initialize target's friend_requests if it doesn't exist
      const targetFriendRequests = targetData.friend_requests || {
        incoming: [],
        outgoing: []
      };

      // Add to target's incoming requests
      if (!targetFriendRequests.incoming) targetFriendRequests.incoming = [];
      targetFriendRequests.incoming.push(currentUser.id);

      // Update target user's profile
      const { error: targetUpdateError } = await supabase
        .from('profiles')
        .update({ friend_requests: targetFriendRequests })
        .eq('id', userId);

      if (targetUpdateError) throw targetUpdateError;

      // Get user profile to add to sentRequests state
      const { data: userProfile, error: profileError } = await supabase
        .from('profiles')
        .select('id, display_name, avatar, email, xp')
        .eq('id', userId)
        .single();
        
      if (profileError) throw profileError;
      
      // Update local state
      setSentRequests(prev => [...prev, userProfile]);
      
      // Remove from search results
      setSearchResults(prev => prev.filter(user => user.id !== userId));
      
      toast.success(`Friend request sent to ${targetData.display_name}`);
    } catch (error) {
      console.error('Error sending friend request:', error);
      toast.error('Failed to send friend request');
    }
  };

  // Accept friend request
  const acceptFriendRequest = async (userId) => {
    if (!currentUser?.id) return;
    
    try {
      console.log('Starting friend acceptance process in FriendsModal:', { currentUserId: currentUser.id, targetUserId: userId });
      
      // Get both users' data in parallel for consistency
      const [currentUserResponse, targetUserResponse] = await Promise.all([
        supabase
          .from('profiles')
          .select('friends, friend_requests')
          .eq('id', currentUser.id)
          .single(),
        supabase
          .from('profiles')
          .select('friends, friend_requests, display_name')
          .eq('id', userId)
          .single()
      ]);

      if (currentUserResponse.error) throw currentUserResponse.error;
      if (targetUserResponse.error) throw targetUserResponse.error;

      const userData = currentUserResponse.data;
      const targetData = targetUserResponse.data;
      
      console.log('Current profile data:', { 
        currentUser: userData, 
        targetUser: targetData 
      });

      // Ensure friends structure is properly initialized with default empty array
      // This is crucial for the update to work correctly
      let friendsData = userData.friends || {};
      if (!friendsData.list || !Array.isArray(friendsData.list)) {
        friendsData.list = [];
      }
      
      // Ensure friend_requests structure is properly initialized
      let friendRequests = userData.friend_requests || {};
      if (!friendRequests.incoming || !Array.isArray(friendRequests.incoming)) {
        friendRequests.incoming = [];
      }
      if (!friendRequests.outgoing || !Array.isArray(friendRequests.outgoing)) {
        friendRequests.outgoing = [];
      }

      // Ensure target's friends structure is properly initialized
      let targetFriendsData = targetData.friends || {};
      if (!targetFriendsData.list || !Array.isArray(targetFriendsData.list)) {
        targetFriendsData.list = [];
      }
      
      // Ensure target's friend_requests structure is properly initialized
      let targetFriendRequests = targetData.friend_requests || {};
      if (!targetFriendRequests.incoming || !Array.isArray(targetFriendRequests.incoming)) {
        targetFriendRequests.incoming = [];
      }
      if (!targetFriendRequests.outgoing || !Array.isArray(targetFriendRequests.outgoing)) {
        targetFriendRequests.outgoing = [];
      }

      // Check if not already friends and add to friends list
      if (!friendsData.list.includes(userId)) {
        friendsData.list.push(userId);
      }
      
      // Remove from incoming requests
      friendRequests.incoming = friendRequests.incoming.filter(id => id !== userId);
      
      // Add current user to target's friends list if not already there
      if (!targetFriendsData.list.includes(currentUser.id)) {
        targetFriendsData.list.push(currentUser.id);
      }
      
      // Remove from target's outgoing requests
      targetFriendRequests.outgoing = targetFriendRequests.outgoing.filter(id => id !== currentUser.id);

      console.log('Updated data to save:', {
        currentUserFriends: friendsData,
        currentUserRequests: friendRequests,
        targetUserFriends: targetFriendsData,
        targetUserRequests: targetFriendRequests
      });

      // Update both user profiles individually to better handle errors
      const currentUserUpdate = await supabase
        .from('profiles')
        .update({ 
          friends: friendsData,
          friend_requests: friendRequests
        })
        .eq('id', currentUser.id);

      if (currentUserUpdate.error) {
        console.error('Error updating current user:', currentUserUpdate.error);
        throw currentUserUpdate.error;
      }

      const targetUserUpdate = await supabase
        .from('profiles')
        .update({ 
          friends: targetFriendsData,
          friend_requests: targetFriendRequests
        })
        .eq('id', userId);

      if (targetUserUpdate.error) {
        console.error('Error updating target user:', targetUserUpdate.error);
        throw targetUserUpdate.error;
      }

      // Verify the changes were applied correctly
      const [verifyCurrentUser, verifyTargetUser] = await Promise.all([
        supabase
          .from('profiles')
          .select('friends')
          .eq('id', currentUser.id)
          .single(),
        supabase
          .from('profiles')
          .select('friends')
          .eq('id', userId)
          .single()
      ]);

      console.log('Verification results:', {
        currentUserFriends: verifyCurrentUser.data?.friends,
        targetUserFriends: verifyTargetUser.data?.friends
      });

      // If verification fails, try one more direct update with explicit structure
      if (!verifyCurrentUser.data?.friends?.list?.includes(userId)) {
        console.warn('Current user update verification failed, trying direct update');
        await supabase
          .from('profiles')
          .update({ 
            friends: { 
              list: [...(verifyCurrentUser.data?.friends?.list || []), userId] 
            }
          })
          .eq('id', currentUser.id);
      }

      if (!verifyTargetUser.data?.friends?.list?.includes(currentUser.id)) {
        console.warn('Target user update verification failed, trying direct update');
        await supabase
          .from('profiles')
          .update({ 
            friends: { 
              list: [...(verifyTargetUser.data?.friends?.list || []), currentUser.id] 
            }
          })
          .eq('id', userId);
      }

      // Update local state
      const acceptedUser = pendingRequests.find(user => user.id === userId);
      setFriends(prev => [...prev, acceptedUser]);
      setPendingRequests(prev => prev.filter(user => user.id !== userId));
      
      // Force reload friend data to ensure UI is up-to-date
      await loadFriendData();
      
      toast.success(`You are now friends with ${targetData.display_name}`);
    } catch (error) {
      console.error('Error accepting friend request:', error);
      toast.error('Failed to accept friend request. Please try again.');
    }
  };

  // Reject friend request
  const rejectFriendRequest = async (userId) => {
    if (!currentUser?.id) return;
    
    try {
      // Get current user's data
      const { data: userData, error: userError } = await supabase
        .from('profiles')
        .select('friend_requests')
        .eq('id', currentUser.id)
        .single();

      if (userError) throw userError;

      // Initialize friend_requests data if it doesn't exist
      const friendRequests = userData.friend_requests || {
        incoming: [],
        outgoing: []
      };

      // Remove from incoming requests
      friendRequests.incoming = (friendRequests.incoming || []).filter(id => id !== userId);

      // Update current user's profile
      const { error: updateError } = await supabase
        .from('profiles')
        .update({ friend_requests: friendRequests })
        .eq('id', currentUser.id);

      if (updateError) throw updateError;

      // Get target user's data
      const { data: targetData, error: targetError } = await supabase
        .from('profiles')
        .select('friend_requests')
        .eq('id', userId)
        .single();

      if (targetError) throw targetError;
      
      // Initialize target's friend_requests data if it doesn't exist
      const targetFriendRequests = targetData.friend_requests || {
        incoming: [],
        outgoing: []
      };

      // Remove from outgoing requests for target user
      targetFriendRequests.outgoing = (targetFriendRequests.outgoing || []).filter(id => id !== currentUser.id);

      // Update target user's profile
      const { error: targetUpdateError } = await supabase
        .from('profiles')
        .update({ friend_requests: targetFriendRequests })
        .eq('id', userId);

      if (targetUpdateError) throw targetUpdateError;

      // Update local state
      setPendingRequests(prev => prev.filter(user => user.id !== userId));
      
      toast.success('Friend request rejected');
    } catch (error) {
      console.error('Error rejecting friend request:', error);
      toast.error('Failed to reject friend request');
    }
  };

  // Cancel sent friend request
  const cancelFriendRequest = async (userId) => {
    if (!currentUser?.id) return;
    
    try {
      // Get current user's data
      const { data: userData, error: userError } = await supabase
        .from('profiles')
        .select('friend_requests')
        .eq('id', currentUser.id)
        .single();

      if (userError) throw userError;

      // Initialize friend_requests data if it doesn't exist
      const friendRequests = userData.friend_requests || {
        incoming: [],
        outgoing: []
      };

      // Remove from outgoing requests
      friendRequests.outgoing = (friendRequests.outgoing || []).filter(id => id !== userId);

      // Update current user's profile
      const { error: updateError } = await supabase
        .from('profiles')
        .update({ friend_requests: friendRequests })
        .eq('id', currentUser.id);

      if (updateError) throw updateError;

      // Get target user's data
      const { data: targetData, error: targetError } = await supabase
        .from('profiles')
        .select('friend_requests')
        .eq('id', userId)
        .single();

      if (targetError) throw targetError;
      
      // Initialize target's friend_requests data if it doesn't exist
      const targetFriendRequests = targetData.friend_requests || {
        incoming: [],
        outgoing: []
      };

      // Remove from incoming requests for target user
      targetFriendRequests.incoming = (targetFriendRequests.incoming || []).filter(id => id !== currentUser.id);

      // Update target user's profile
      const { error: targetUpdateError } = await supabase
        .from('profiles')
        .update({ friend_requests: targetFriendRequests })
        .eq('id', userId);

      if (targetUpdateError) throw targetUpdateError;

      // Update local state
      setSentRequests(prev => prev.filter(user => user.id !== userId));
      
      toast.success('Friend request canceled');
    } catch (error) {
      console.error('Error canceling friend request:', error);
      toast.error('Failed to cancel friend request');
    }
  };

  // Remove friend
  const removeFriend = async (userId) => {
    if (!currentUser?.id) return;
    
    try {
      // Get current user's friend data
      const { data: userData, error: userError } = await supabase
        .from('profiles')
        .select('friends')
        .eq('id', currentUser.id)
        .single();

      if (userError) throw userError;

      // Initialize friends data if it doesn't exist
      const friendsData = userData.friends || {
        list: []
      };

      // Remove from friends list
      friendsData.list = (friendsData.list || []).filter(id => id !== userId);

      // Update current user's profile
      const { error: updateError } = await supabase
        .from('profiles')
        .update({ friends: friendsData })
        .eq('id', currentUser.id);

      if (updateError) throw updateError;

      // Get target user's friend data
      const { data: targetData, error: targetError } = await supabase
        .from('profiles')
        .select('friends, display_name')
        .eq('id', userId)
        .single();

      if (targetError) throw targetError;
      
      // Initialize target's friends data if it doesn't exist
      const targetFriendsData = targetData.friends || {
        list: []
      };

      // Remove from friends list for target user
      targetFriendsData.list = (targetFriendsData.list || []).filter(id => id !== currentUser.id);

      // Update target user's profile
      const { error: targetUpdateError } = await supabase
        .from('profiles')
        .update({ friends: targetFriendsData })
        .eq('id', userId);

      if (targetUpdateError) throw targetUpdateError;

      // Update local state
      setFriends(prev => prev.filter(user => user.id !== userId));
      
      toast.success(`Removed ${targetData.display_name} from friends`);
    } catch (error) {
      console.error('Error removing friend:', error);
      toast.error('Failed to remove friend');
    }
  };

  // Function to calculate user level based on XP
  const calculateLevel = (xp) => {
    if (!xp) return 1;
    return Math.floor(xp / 100) + 1;
  };

  return (
    <div className="fixed inset-0 bg-black bg-opacity-50 z-50 flex items-center justify-center p-4">
      <div className="bg-white rounded-lg shadow-lg max-w-md w-full max-h-[90vh] flex flex-col">
        {/* Header */}
        <div className="px-6 py-4 border-b flex justify-between items-center">
          <h2 className="text-xl font-semibold">Friends</h2>
          <button
            onClick={onClose}
            className="p-1 hover:bg-gray-100 rounded-full"
          >
            <RiCloseLine size={24} />
          </button>
        </div>

        {/* Tabs */}
        <div className="flex border-b">
          <button
            className={`flex-1 py-3 font-medium text-center ${
              activeTab === 'friends' ? 'border-b-2 border-blue-500 text-blue-600' : 'text-gray-500'
            }`}
            onClick={() => setActiveTab('friends')}
          >
            Friends{friends.length > 0 && ` (${friends.length})`}
          </button>
          <button
            className={`flex-1 py-3 font-medium text-center ${
              activeTab === 'pending' ? 'border-b-2 border-blue-500 text-blue-600' : 'text-gray-500'
            } ${pendingRequests.length > 0 ? 'relative' : ''}`}
            onClick={() => setActiveTab('pending')}
          >
            Requests
            {pendingRequests.length > 0 && (
              <span className="absolute top-2 ml-1 bg-red-500 text-white text-xs rounded-full px-1.5 py-0.5">
                {pendingRequests.length}
              </span>
            )}
          </button>
          <button
            className={`flex-1 py-3 font-medium text-center ${
              activeTab === 'search' ? 'border-b-2 border-blue-500 text-blue-600' : 'text-gray-500'
            }`}
            onClick={() => setActiveTab('search')}
          >
            Find Friends
          </button>
        </div>

        {/* Content */}
        <div className="flex-1 overflow-y-auto">
          {/* Search Tab */}
          {activeTab === 'search' && (
            <div className="p-4">
              <div className="relative mb-4">
                <input
                  type="text"
                  placeholder="Search by username or email..."
                  className="w-full px-10 py-2 border rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                  value={searchQuery}
                  onChange={handleSearchChange}
                />
                <RiSearchLine className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400" size={20} />
              </div>
              
              {/* Note about email privacy */}
              <p className="text-xs text-gray-500 mb-4">
                Search by name or email. Email addresses are not displayed for privacy.
              </p>
              
              {/* Search Results */}
              <div className="space-y-2">
                {isSearching ? (
                  <div className="text-center py-4">
                    <div className="inline-block h-6 w-6 animate-spin rounded-full border-2 border-solid border-blue-500 border-r-transparent"></div>
                    <p className="mt-2 text-gray-500">Searching...</p>
                  </div>
                ) : searchQuery.length < 2 ? (
                  <p className="text-center py-4 text-gray-500">
                    Enter at least 2 characters to search
                  </p>
                ) : searchResults.length === 0 ? (
                  <p className="text-center py-4 text-gray-500">
                    No users found matching "{searchQuery}"
                  </p>
                ) : (
                  searchResults.map(user => (
                    <div key={user.id} className="flex items-center justify-between p-3 border rounded-lg">
                      <div className="flex items-center">
                        <div className="relative h-10 w-10">
                          <Image
                            src={user.avatar || "/default-avatar.png"}
                            alt="Profile"
                            className="rounded-full object-cover"
                            fill={true}
                          />
                        </div>
                        <div className="ml-3">
                          <p className="font-medium">{user.display_name}</p>
                          {/* Email address hidden for privacy */}
                        </div>
                      </div>
                      <button
                        onClick={() => sendFriendRequest(user.id)}
                        className="px-3 py-1 text-sm bg-blue-500 text-white rounded-full hover:bg-blue-600 flex items-center"
                      >
                        <RiUserAddLine className="mr-1" />
                        Add
                      </button>
                    </div>
                  ))
                )}
              </div>

              {/* Sent requests section */}
              {sentRequests.length > 0 && (
                <div className="mt-6 pt-4 border-t">
                  <h3 className="text-sm font-semibold uppercase tracking-wider mb-3 text-gray-500">
                    Sent Requests
                  </h3>
                  <div className="space-y-2">
                    {sentRequests.map(user => (
                      <div key={user.id} className="flex items-center justify-between p-3 border rounded-lg bg-gray-50">
                        <div className="flex items-center">
                          <div className="relative h-10 w-10">
                            <Image
                              src={user.avatar || "/default-avatar.png"}
                              alt="Profile"
                              className="rounded-full object-cover"
                              fill={true}
                            />
                          </div>
                          <div className="ml-3">
                            <p className="font-medium">{user.display_name}</p>
                            {/* Email address hidden for privacy */}
                          </div>
                        </div>
                        <button
                          onClick={() => cancelFriendRequest(user.id)}
                          className="px-3 py-1 text-sm bg-gray-200 text-gray-700 rounded-full hover:bg-gray-300 flex items-center"
                        >
                          <RiCloseCircleLine className="mr-1" />
                          Cancel
                        </button>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}

          {/* Friends Tab */}
          {activeTab === 'friends' && (
            <div className="p-4">
              {isLoading ? (
                <div className="text-center py-4">
                  <div className="inline-block h-6 w-6 animate-spin rounded-full border-2 border-solid border-blue-500 border-r-transparent"></div>
                  <p className="mt-2 text-gray-500">Loading friends...</p>
                </div>
              ) : friends.length === 0 ? (
                <div className="text-center py-6">
                  <p className="text-gray-500 mb-4">You don't have any friends yet</p>
                  <button
                    onClick={() => setActiveTab('search')}
                    className="px-4 py-2 bg-blue-500 text-white rounded-lg hover:bg-blue-600"
                  >
                    Find Friends
                  </button>
                </div>
              ) : (
                <div className="space-y-2">
                  {friends.map(friend => (
                    <div key={friend.id} className="flex items-center justify-between p-3 border rounded-lg">
                      <div className="flex items-center">
                        <div className="relative h-10 w-10">
                          <Image
                            src={friend.avatar || "/default-avatar.png"}
                            alt="Profile"
                            className="rounded-full object-cover"
                            fill={true}
                          />
                          {/* Level indicator */}
                          <div className="absolute -bottom-1 -right-1 bg-blue-500 text-white text-xs font-bold rounded-full w-5 h-5 flex items-center justify-center border-2 border-white">
                            {calculateLevel(friend.xp)}
                          </div>
                        </div>
                        <div className="ml-3">
                          <p className="font-medium">{friend.display_name}</p>
                          {/* Email address hidden for privacy */}
                        </div>
                      </div>
                      <button
                        onClick={() => removeFriend(friend.id)}
                        className="px-3 py-1 text-sm bg-gray-200 text-gray-700 rounded-full hover:bg-gray-300"
                      >
                        Remove
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* Pending Requests Tab */}
          {activeTab === 'pending' && (
            <div className="p-4">
              {isLoading ? (
                <div className="text-center py-4">
                  <div className="inline-block h-6 w-6 animate-spin rounded-full border-2 border-solid border-blue-500 border-r-transparent"></div>
                  <p className="mt-2 text-gray-500">Loading requests...</p>
                </div>
              ) : pendingRequests.length === 0 ? (
                <div className="text-center py-6">
                  <p className="text-gray-500">No pending friend requests</p>
                </div>
              ) : (
                <div className="space-y-2">
                  <h3 className="text-sm font-semibold uppercase tracking-wider mb-3 text-gray-500">
                    Requests to Accept
                  </h3>
                  {pendingRequests.map(request => (
                    <div key={request.id} className="flex items-center justify-between p-3 border rounded-lg">
                      <div className="flex items-center">
                        <div className="relative h-10 w-10">
                          <Image
                            src={request.avatar || "/default-avatar.png"}
                            alt="Profile"
                            className="rounded-full object-cover"
                            fill={true}
                          />
                        </div>
                        <div className="ml-3">
                          <p className="font-medium">{request.display_name}</p>
                          {/* Email address hidden for privacy */}
                        </div>
                      </div>
                      <div className="flex gap-2">
                        <button
                          onClick={() => acceptFriendRequest(request.id)}
                          className="px-3 py-1 text-sm bg-green-500 text-white rounded-full hover:bg-green-600 flex items-center"
                        >
                          <RiCheckLine className="mr-1" />
                          Accept
                        </button>
                        <button
                          onClick={() => rejectFriendRequest(request.id)}
                          className="px-3 py-1 text-sm bg-gray-200 text-gray-700 rounded-full hover:bg-gray-300 flex items-center"
                        >
                          <RiCloseLine className="mr-1" />
                          Reject
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}

              {/* Display sent requests in the pending tab too */}
              {sentRequests.length > 0 && (
                <div className="mt-6 pt-4 border-t">
                  <h3 className="text-sm font-semibold uppercase tracking-wider mb-3 text-gray-500">
                    Sent Requests
                  </h3>
                  <div className="space-y-2">
                    {sentRequests.map(user => (
                      <div key={user.id} className="flex items-center justify-between p-3 border rounded-lg bg-gray-50">
                        <div className="flex items-center">
                          <div className="relative h-10 w-10">
                            <Image
                              src={user.avatar || "/default-avatar.png"}
                              alt="Profile"
                              className="rounded-full object-cover"
                              fill={true}
                            />
                          </div>
                          <div className="ml-3">
                            <p className="font-medium">{user.display_name}</p>
                            {/* Email address hidden for privacy */}
                          </div>
                        </div>
                        <button
                          onClick={() => cancelFriendRequest(user.id)}
                          className="px-3 py-1 text-sm bg-gray-200 text-gray-700 rounded-full hover:bg-gray-300 flex items-center"
                        >
                          <RiCloseCircleLine className="mr-1" />
                          Cancel
                        </button>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export default FriendsModal; 