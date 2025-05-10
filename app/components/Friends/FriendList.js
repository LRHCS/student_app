'use client';

import { useState, useEffect } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import { FiCheck, FiX, FiUserPlus, FiUserMinus, FiUser } from 'react-icons/fi';
import { createClientComponentClient } from '@supabase/auth-helpers-nextjs';
import toast from 'react-hot-toast';

const FriendList = ({ userId }) => {
  const [friends, setFriends] = useState([]);
  const [friendRequests, setFriendRequests] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const supabase = createClientComponentClient();

  // Function to calculate level from XP
  const calculateLevel = (xp) => {
    if (!xp) return 1;
    return Math.floor(Math.sqrt(xp / 100)) + 1;
  };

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

  const fetchFriendsData = async () => {
    if (!userId) return;
    
    try {
      setIsLoading(true);
      
      // Get user's friends data
      const { data: userData, error: userDataError } = await supabase
        .from('profiles')
        .select('friends')
        .eq('id', userId)
        .single();
        
      if (userDataError) {
        console.error('Error fetching user data:', userDataError);
        setIsLoading(false);
        return;
      }
      
      if (!userData?.friends || !Array.isArray(userData.friends)) {
        setFriends([]);
        setFriendRequests([]);
        setIsLoading(false);
        return;
      }

      // Get confirmed friends
      const confirmedFriendIds = userData.friends
        .filter(friend => friend && typeof friend === 'object' && 'uid' in friend && 'confirmed' in friend && friend.confirmed === true)
        .map(friend => friend.uid)
        .filter(id => id && typeof id === 'string');
        
      // Get friend requests (incoming only)
      const requestIds = userData.friends
        .filter(friend => friend && typeof friend === 'object' && 'uid' in friend && 'sender' in friend && 'confirmed' in friend 
          && friend.sender === false && friend.confirmed === false)
        .map(friend => friend.uid)
        .filter(id => id && typeof id === 'string');
      
      // Fetch confirmed friends data
      if (confirmedFriendIds.length > 0) {
        const { data: friendsData, error: friendsError } = await supabase
          .from('profiles')
          .select('id, display_name, avatar, xp, user_basic_info')
          .in('id', confirmedFriendIds);
        
        if (friendsError) {
          console.error('Error fetching friends:', friendsError);
        } else {
          setFriends(friendsData || []);
        }
      } else {
        setFriends([]);
      }
      
      // Fetch friend requests data
      if (requestIds.length > 0) {
        const { data: requestsData, error: requestsError } = await supabase
          .from('profiles')
          .select('id, display_name, avatar, xp, user_basic_info')
          .in('id', requestIds);
        
        if (requestsError) {
          console.error('Error fetching friend requests:', requestsError);
        } else {
          setFriendRequests(requestsData || []);
        }
      } else {
        setFriendRequests([]);
      }
      
    } catch (error) {
      console.error('Error in fetchFriendsData:', error);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    if (userId) {
      fetchFriendsData();
    }
  }, [userId]);

  const handleAcceptFriendRequest = async (friendId) => {
    try {
      // Get current user's friends array
      const { data: userData, error: userError } = await supabase
        .from('profiles')
        .select('friends')
        .eq('id', userId)
        .single();
      
      if (userError) {
        console.error('Error fetching user data:', userError);
        toast.error('Could not accept friend request');
        return;
      }
      
      // Get friend's data
      const { data: friendData, error: friendError } = await supabase
        .from('profiles')
        .select('friends')
        .eq('id', friendId)
        .single();
      
      if (friendError) {
        console.error('Error fetching friend data:', friendError);
        toast.error('Could not accept friend request');
        return;
      }
      
      // Update the user's friends array
      const updatedUserFriends = userData.friends.map(friend => {
        if (friend.uid === friendId) {
          return { ...friend, confirmed: true };
        }
        return friend;
      });
      
      // Update the friend's friends array
      const friendFriendsArray = friendData.friends || [];
      const friendHasUserEntry = friendFriendsArray.some(friend => friend.uid === userId);
      
      let updatedFriendFriends;
      
      if (friendHasUserEntry) {
        // Update existing entry
        updatedFriendFriends = friendFriendsArray.map(friend => {
          if (friend.uid === userId) {
            return { ...friend, confirmed: true };
          }
          return friend;
        });
      } else {
        // Add new entry
        updatedFriendFriends = [
          ...friendFriendsArray,
          { uid: userId, sender: false, confirmed: true }
        ];
      }
      
      // Update both user and friend records
      const { error: updateUserError } = await supabase
        .from('profiles')
        .update({ friends: updatedUserFriends })
        .eq('id', userId);
      
      const { error: updateFriendError } = await supabase
        .from('profiles')
        .update({ friends: updatedFriendFriends })
        .eq('id', friendId);
      
      if (updateUserError || updateFriendError) {
        console.error('Error updating friendship:', updateUserError || updateFriendError);
        toast.error('Could not accept friend request');
        return;
      }
      
      // Update local state
      setFriendRequests(prev => prev.filter(req => req.id !== friendId));
      const acceptedFriend = friendRequests.find(req => req.id === friendId);
      if (acceptedFriend) {
        setFriends(prev => [...prev, acceptedFriend]);
      }
      
      toast.success('Friend request accepted!');
      
    } catch (error) {
      console.error('Error accepting friend request:', error);
      toast.error('Could not accept friend request');
    }
  };

  const handleRejectFriendRequest = async (friendId) => {
    try {
      // Get current user's friends array
      const { data: userData, error: userError } = await supabase
        .from('profiles')
        .select('friends')
        .eq('id', userId)
        .single();
      
      if (userError) {
        console.error('Error fetching user data:', userError);
        toast.error('Could not reject friend request');
        return;
      }
      
      // Remove the friend request from user's friends array
      const updatedUserFriends = userData.friends.filter(friend => 
        friend.uid !== friendId
      );
      
      // Update user record
      const { error: updateUserError } = await supabase
        .from('profiles')
        .update({ friends: updatedUserFriends })
        .eq('id', userId);
      
      if (updateUserError) {
        console.error('Error updating user data:', updateUserError);
        toast.error('Could not reject friend request');
        return;
      }
      
      // Update local state
      setFriendRequests(prev => prev.filter(req => req.id !== friendId));
      
      toast.success('Friend request rejected');
      
    } catch (error) {
      console.error('Error rejecting friend request:', error);
      toast.error('Could not reject friend request');
    }
  };

  const handleRemoveFriend = async (friendId) => {
    try {
      // Get current user's friends array
      const { data: userData, error: userError } = await supabase
        .from('profiles')
        .select('friends')
        .eq('id', userId)
        .single();
      
      if (userError) {
        console.error('Error fetching user data:', userError);
        toast.error('Could not remove friend');
        return;
      }
      
      // Get friend's data
      const { data: friendData, error: friendError } = await supabase
        .from('profiles')
        .select('friends')
        .eq('id', friendId)
        .single();
      
      if (friendError) {
        console.error('Error fetching friend data:', friendError);
        toast.error('Could not remove friend');
        return;
      }
      
      // Remove friend from user's friends array
      const updatedUserFriends = userData.friends.filter(friend => 
        friend.uid !== friendId
      );
      
      // Remove user from friend's friends array
      const updatedFriendFriends = friendData.friends.filter(friend => 
        friend.uid !== userId
      );
      
      // Update both user and friend records
      const { error: updateUserError } = await supabase
        .from('profiles')
        .update({ friends: updatedUserFriends })
        .eq('id', userId);
      
      const { error: updateFriendError } = await supabase
        .from('profiles')
        .update({ friends: updatedFriendFriends })
        .eq('id', friendId);
      
      if (updateUserError || updateFriendError) {
        console.error('Error updating friendship:', updateUserError || updateFriendError);
        toast.error('Could not remove friend');
        return;
      }
      
      // Update local state
      setFriends(prev => prev.filter(friend => friend.id !== friendId));
      
      toast.success('Friend removed');
      
    } catch (error) {
      console.error('Error removing friend:', error);
      toast.error('Could not remove friend');
    }
  };

  if (isLoading) {
    return (
      <div className="w-full flex justify-center py-8">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-500"></div>
      </div>
    );
  }

  return (
    <div className="w-full">
      {friendRequests.length > 0 && (
        <div className="mb-8">
          <h2 className="text-xl font-semibold mb-4">Friend Requests ({friendRequests.length})</h2>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {friendRequests.map((request) => (
              <div key={request.id} className="bg-white dark:bg-gray-800 rounded-lg shadow p-4 flex flex-col">
                <div className="flex items-center mb-4">
                  <div className="relative w-12 h-12 mr-3">
                    {request.avatar ? (
                      <Image
                        src={request.avatar}
                        alt={request.display_name || 'User'}
                        fill
                        className="rounded-full object-cover"
                      />
                    ) : (
                      <div className="w-12 h-12 rounded-full bg-gray-200 dark:bg-gray-600 flex items-center justify-center">
                        <FiUser size={24} className="text-gray-400 dark:text-gray-300" />
                      </div>
                    )}
                    {request.xp && (
                      <div className={`absolute -bottom-1 -right-1 w-6 h-6 rounded-full ${getLevelColor(calculateLevel(request.xp))} flex items-center justify-center text-xs text-white font-bold border-2 border-white dark:border-gray-800`}>
                        {calculateLevel(request.xp)}
                      </div>
                    )}
                  </div>
                  <div className="flex-1">
                    <h3 className="font-medium">{request.display_name || 'Anonymous User'}</h3>
                    <p className="text-sm text-gray-600 dark:text-gray-400">
                      {request.user_basic_info?.title || 'Student'}
                    </p>
                  </div>
                </div>
                <div className="flex justify-between mt-auto">
                  <button
                    onClick={() => handleAcceptFriendRequest(request.id)}
                    className="flex-1 mr-2 bg-green-500 hover:bg-green-600 text-white py-2 px-4 rounded-md flex items-center justify-center"
                  >
                    <FiCheck className="mr-1" />
                    Accept
                  </button>
                  <button
                    onClick={() => handleRejectFriendRequest(request.id)}
                    className="flex-1 ml-2 bg-gray-200 dark:bg-gray-700 hover:bg-gray-300 dark:hover:bg-gray-600 text-gray-800 dark:text-white py-2 px-4 rounded-md flex items-center justify-center"
                  >
                    <FiX className="mr-1" />
                    Reject
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      <div>
        <h2 className="text-xl font-semibold mb-4">Friends ({friends.length})</h2>
        {friends.length === 0 ? (
          <div className="bg-white dark:bg-gray-800 rounded-lg shadow p-6 text-center">
            <FiUserPlus className="mx-auto h-12 w-12 text-gray-400 mb-4" />
            <h3 className="text-lg font-medium mb-2">No friends yet</h3>
            <p className="text-gray-600 dark:text-gray-400 mb-4">
              Add friends to connect, collaborate and learn together.
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {friends.map((friend) => (
              <div key={friend.id} className="bg-white dark:bg-gray-800 rounded-lg shadow p-4 flex flex-col">
                <div className="flex items-center mb-4">
                  <div className="relative w-12 h-12 mr-3">
                    {friend.avatar ? (
                      <Image
                        src={friend.avatar}
                        alt={friend.display_name || 'User'}
                        fill
                        className="rounded-full object-cover"
                      />
                    ) : (
                      <div className="w-12 h-12 rounded-full bg-gray-200 dark:bg-gray-600 flex items-center justify-center">
                        <FiUser size={24} className="text-gray-400 dark:text-gray-300" />
                      </div>
                    )}
                    {friend.xp && (
                      <div className={`absolute -bottom-1 -right-1 w-6 h-6 rounded-full ${getLevelColor(calculateLevel(friend.xp))} flex items-center justify-center text-xs text-white font-bold border-2 border-white dark:border-gray-800`}>
                        {calculateLevel(friend.xp)}
                      </div>
                    )}
                  </div>
                  <div className="flex-1">
                    <h3 className="font-medium">{friend.display_name || 'Anonymous User'}</h3>
                    <p className="text-sm text-gray-600 dark:text-gray-400">
                      {friend.user_basic_info?.title || 'Student'}
                    </p>
                  </div>
                </div>
                <div className="mt-auto">
                  <Link 
                    href={`/user/${friend.id}`}
                    className="block w-full bg-blue-500 hover:bg-blue-600 text-white py-2 px-4 rounded-md text-center mb-2"
                  >
                    View Profile
                  </Link>
                  <button
                    onClick={() => handleRemoveFriend(friend.id)}
                    className="w-full bg-gray-200 dark:bg-gray-700 hover:bg-gray-300 dark:hover:bg-gray-600 text-gray-800 dark:text-white py-2 px-4 rounded-md flex items-center justify-center"
                  >
                    <FiUserMinus className="mr-1" />
                    Remove Friend
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};

export default FriendList; 