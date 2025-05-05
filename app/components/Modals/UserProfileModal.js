"use client";
import { useState, useEffect } from "react";
import Image from "next/image";
import { AiOutlineClose, AiOutlineTrophy } from "react-icons/ai";
import { FaBolt, FaMedal, FaChartLine, FaFire, FaStar, FaClock } from "react-icons/fa";
import { supabase } from "../../utils/supabase/client";
import { calculateLevel, getLevelProgress} from '../../utils/xpTracker';
import { useAchievement } from '../AchievementService';
import { format } from 'date-fns';
import { createClientComponentClient } from '@supabase/auth-helpers-nextjs';
import { RiUserAddLine, RiUserReceivedLine, RiUserSharedLine, RiUserStarLine, RiCloseLine } from 'react-icons/ri';
import toast from 'react-hot-toast';
import { useUser } from '../../contexts/UserContext';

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

// Get tier badge color
const getTierColor = (tier) => {
  if (!tier) return 'bg-gray-500';
  const tierNum = parseInt(tier.replace('tier', ''));
  if (tierNum === 3) return 'bg-yellow-500';
  if (tierNum === 2) return 'bg-blue-500';
  return 'bg-green-500';
};

// Get achievement icon based on category
const getAchievementIcon = (category) => {
  switch(category) {
    case 'study_consistency':
      return <FaFire className="text-orange-500" />;
    case 'pomodoro_timer':
      return <FaClock className="text-indigo-500" />;
    case 'flashcard_mastery':
      return <FaStar className="text-yellow-500" />;
    case 'social_learning':
      return <FaBolt className="text-purple-500" />;
    case 'milestones':
      return <FaChartLine className="text-blue-500" />;
    default:
      return <FaMedal className="text-yellow-500" />;
  }
};

export default function UserProfileModal({ userId, onClose, onFriendStatusChange }) {
  const { user: currentUser } = useUser();
  const supabase = createClientComponentClient();
  const [loading, setLoading] = useState(true);
  const [profileData, setProfileData] = useState(null);
  const [userAchievements, setUserAchievements] = useState([]);
  const [achievementsList, setAchievementsList] = useState([]);
  const [error, setError] = useState(null);
  const { getAchievementProgress } = useAchievement();
  const [friendStatus, setFriendStatus] = useState('none'); // 'none', 'friend', 'pending', 'sent', 'self'

  useEffect(() => {
    async function fetchUserProfile() {
      try {
        setLoading(true);
        
        // Fetch the user's profile data
        const { data: userData, error: userError } = await supabase
          .from("profiles")
          .select("*")
          .eq("id", userId)
          .single();
        
        if (userError) {
          throw userError;
        }
        
        // Calculate XP progress
        const xp = userData?.xp || 0;
        const xpProgress = getLevelProgress(xp);
        
        setProfileData({
          ...userData,
          xpProgress
        });
        
        // Fetch all achievements for reference
        const { data: achievementsData, error: achievementsError } = await supabase
          .from("achievements")
          .select("*")
          .order('id', { ascending: true });
        
        if (achievementsError) {
          throw achievementsError;
        }
        
        setAchievementsList(achievementsData || []);
        
        // Fetch user's complete achievement data
        if (userData?.achievement) {
          // Sort by completion date (most recent first)
          const sortedAchievements = [...userData.achievement]
            .filter(ach => ach.currentTier) // Only show achieved ones
            .sort((a, b) => {
              // Sort by dateCompleted (most recent first)
              if (!a.dateCompleted) return 1;
              if (!b.dateCompleted) return -1;
              return new Date(b.dateCompleted) - new Date(a.dateCompleted);
            });
            
          setUserAchievements(sortedAchievements);
        }
        
        loadFriendStatus();
      } catch (err) {
        console.error("Error fetching user profile", err);
        setError("Failed to load user profile");
      } finally {
        setLoading(false);
      }
    }
    
    if (userId) {
      fetchUserProfile();
    }
  }, [userId]);
  
  const getAchievementCount = () => {
    return userAchievements.length;
  };
  
  const loadFriendStatus = async () => {
    if (!currentUser?.id || userId === currentUser.id) {
      setFriendStatus(userId === currentUser?.id ? 'self' : 'none');
      return;
    }

    try {
      // Get current user's friends data and target user's data in parallel
      const [currentUserResponse, targetUserResponse] = await Promise.all([
        supabase
          .from('profiles')
          .select('friends, friend_requests')
          .eq('id', currentUser.id)
          .single(),
        supabase
          .from('profiles')
          .select('friends, friend_requests')
          .eq('id', userId)
          .single()
      ]);

      if (currentUserResponse.error) throw currentUserResponse.error;
      if (targetUserResponse.error) throw targetUserResponse.error;

      const userData = currentUserResponse.data;
      const targetData = targetUserResponse.data;

      // Check user's friend list
      const currentUserFriendsList = userData.friends?.list || [];
      const targetUserFriendsList = targetData.friends?.list || [];
      
      // Get friend request data
      const currentUserRequests = userData.friend_requests || { incoming: [], outgoing: [] };
      const targetUserRequests = targetData.friend_requests || { incoming: [], outgoing: [] };

      // Check if they are friends (should be in both friend lists)
      if (currentUserFriendsList.includes(userId) || targetUserFriendsList.includes(currentUser.id)) {
        setFriendStatus('friend');
        return;
      }

      // Check if there's an incoming request from the target user
      if (currentUserRequests.incoming?.includes(userId) || targetUserRequests.outgoing?.includes(currentUser.id)) {
        setFriendStatus('pending');
        return;
      }

      // Check if there's an outgoing request to the target user
      if (currentUserRequests.outgoing?.includes(userId) || targetUserRequests.incoming?.includes(currentUser.id)) {
        setFriendStatus('sent');
        return;
      }

      // If none of the above conditions are met, they are not friends
      setFriendStatus('none');
    } catch (error) {
      console.error('Error loading friend status:', error);
      toast.error('Failed to load friend status');
    }
  };

  // Send friend request
  const sendFriendRequest = async () => {
    if (!currentUser?.id) return;
    
    try {
      // Get current user's data and target user's data in parallel
      const [currentUserResponse, targetUserResponse] = await Promise.all([
        supabase
          .from('profiles')
          .select('friend_requests')
          .eq('id', currentUser.id)
          .single(),
        supabase
          .from('profiles')
          .select('friend_requests, display_name')
          .eq('id', userId)
          .single()
      ]);

      if (currentUserResponse.error) throw currentUserResponse.error;
      if (targetUserResponse.error) throw targetUserResponse.error;

      const userData = currentUserResponse.data;
      const targetData = targetUserResponse.data;

      // Initialize friend_requests if it doesn't exist
      const friendRequests = userData.friend_requests || { incoming: [], outgoing: [] };
      if (!friendRequests.incoming) friendRequests.incoming = [];
      if (!friendRequests.outgoing) friendRequests.outgoing = [];

      // Initialize target's friend_requests if it doesn't exist
      const targetFriendRequests = targetData.friend_requests || { incoming: [], outgoing: [] };
      if (!targetFriendRequests.incoming) targetFriendRequests.incoming = [];
      if (!targetFriendRequests.outgoing) targetFriendRequests.outgoing = [];

      // Check if request is already sent
      if (!friendRequests.outgoing.includes(userId)) {
        // Add to outgoing requests
        friendRequests.outgoing.push(userId);
      }

      // Check if request is already received
      if (!targetFriendRequests.incoming.includes(currentUser.id)) {
        // Add to target's incoming requests
        targetFriendRequests.incoming.push(currentUser.id);
      }

      // Update both profiles in parallel
      const [currentUserUpdate, targetUserUpdate] = await Promise.all([
        supabase
          .from('profiles')
          .update({ friend_requests: friendRequests })
          .eq('id', currentUser.id),
        supabase
          .from('profiles')
          .update({ friend_requests: targetFriendRequests })
          .eq('id', userId)
      ]);

      if (currentUserUpdate.error) throw currentUserUpdate.error;
      if (targetUserUpdate.error) throw targetUserUpdate.error;
      
      // Update local state
      setFriendStatus('sent');
      if (onFriendStatusChange) {
        onFriendStatusChange(userId, 'sent');
      }
      
      toast.success(`Friend request sent to ${targetData.display_name}`);
    } catch (error) {
      console.error('Error sending friend request:', error);
      toast.error('Failed to send friend request');
    }
  };

  // Accept friend request
  const acceptFriendRequest = async () => {
    if (!currentUser?.id) return;
    
    try {
      // Get current user's data
      const { data: userData, error: userError } = await supabase
        .from('profiles')
        .select('friends, friend_requests')
        .eq('id', currentUser.id)
        .single();

      if (userError) throw userError;

      // Get target user's data
      const { data: targetData, error: targetError } = await supabase
        .from('profiles')
        .select('friends, friend_requests, display_name')
        .eq('id', userId)
        .single();

      if (targetError) throw targetError;

      // Initialize friends data if it doesn't exist
      const friendsData = userData.friends || { list: [] };
      if (!friendsData.list) friendsData.list = [];
      
      // Initialize friend_requests if it doesn't exist
      const friendRequests = userData.friend_requests || { incoming: [], outgoing: [] };
      if (!friendRequests.incoming) friendRequests.incoming = [];
      if (!friendRequests.outgoing) friendRequests.outgoing = [];

      // Initialize target's friends data
      const targetFriendsData = targetData.friends || { list: [] };
      if (!targetFriendsData.list) targetFriendsData.list = [];
      
      // Initialize target's friend_requests data
      const targetFriendRequests = targetData.friend_requests || { incoming: [], outgoing: [] };
      if (!targetFriendRequests.incoming) targetFriendRequests.incoming = [];
      if (!targetFriendRequests.outgoing) targetFriendRequests.outgoing = [];

      // Check if not already friends
      if (!friendsData.list.includes(userId)) {
        // Add to current user's friends list
        friendsData.list.push(userId);
      }
      
      // Remove from current user's incoming requests
      friendRequests.incoming = friendRequests.incoming.filter(id => id !== userId);
      
      // Check if target user doesn't already have current user as friend
      if (!targetFriendsData.list.includes(currentUser.id)) {
        // Add to target user's friends list
        targetFriendsData.list.push(currentUser.id);
      }
      
      // Remove from target user's outgoing requests
      targetFriendRequests.outgoing = targetFriendRequests.outgoing.filter(id => id !== currentUser.id);

      // Update both user profiles in parallel
      const [currentUserUpdate, targetUserUpdate] = await Promise.all([
        supabase
          .from('profiles')
          .update({ 
            friends: friendsData,
            friend_requests: friendRequests
          })
          .eq('id', currentUser.id),
        supabase
          .from('profiles')
          .update({ 
            friends: targetFriendsData,
            friend_requests: targetFriendRequests
          })
          .eq('id', userId)
      ]);

      if (currentUserUpdate.error) throw currentUserUpdate.error;
      if (targetUserUpdate.error) throw targetUserUpdate.error;

      // Update local state
      setFriendStatus('friend');
      if (onFriendStatusChange) {
        onFriendStatusChange(userId, 'friend');
      }
      
      toast.success(`You are now friends with ${targetData.display_name}`);
    } catch (error) {
      console.error('Error accepting friend request:', error);
      toast.error('Failed to accept friend request');
    }
  };

  // Remove friend
  const removeFriend = async () => {
    if (!currentUser?.id) return;
    
    try {
      // Get current user's and target user's data in parallel
      const [currentUserResponse, targetUserResponse] = await Promise.all([
        supabase
          .from('profiles')
          .select('friends')
          .eq('id', currentUser.id)
          .single(),
        supabase
          .from('profiles')
          .select('friends, display_name')
          .eq('id', userId)
          .single()
      ]);

      if (currentUserResponse.error) throw currentUserResponse.error;
      if (targetUserResponse.error) throw targetUserResponse.error;

      const userData = currentUserResponse.data;
      const targetData = targetUserResponse.data;

      // Initialize friends data if it doesn't exist
      const friendsData = userData.friends || { list: [] };
      if (!friendsData.list) friendsData.list = [];

      // Initialize target's friends data if it doesn't exist
      const targetFriendsData = targetData.friends || { list: [] };
      if (!targetFriendsData.list) targetFriendsData.list = [];

      // Remove from friends lists
      friendsData.list = friendsData.list.filter(id => id !== userId);
      targetFriendsData.list = targetFriendsData.list.filter(id => id !== currentUser.id);

      // Update both profiles in parallel
      const [currentUserUpdate, targetUserUpdate] = await Promise.all([
        supabase
          .from('profiles')
          .update({ friends: friendsData })
          .eq('id', currentUser.id),
        supabase
          .from('profiles')
          .update({ friends: targetFriendsData })
          .eq('id', userId)
      ]);

      if (currentUserUpdate.error) throw currentUserUpdate.error;
      if (targetUserUpdate.error) throw targetUserUpdate.error;

      // Update local state
      setFriendStatus('none');
      if (onFriendStatusChange) {
        onFriendStatusChange(userId, 'none');
      }
      
      toast.success(`Removed ${targetData.display_name} from friends`);
    } catch (error) {
      console.error('Error removing friend:', error);
      toast.error('Failed to remove friend');
    }
  };

  // Cancel friend request
  const cancelFriendRequest = async () => {
    if (!currentUser?.id) return;
    
    try {
      // Get current user's and target user's data in parallel
      const [currentUserResponse, targetUserResponse] = await Promise.all([
        supabase
          .from('profiles')
          .select('friend_requests')
          .eq('id', currentUser.id)
          .single(),
        supabase
          .from('profiles')
          .select('friend_requests')
          .eq('id', userId)
          .single()
      ]);

      if (currentUserResponse.error) throw currentUserResponse.error;
      if (targetUserResponse.error) throw targetUserResponse.error;

      const userData = currentUserResponse.data;
      const targetData = targetUserResponse.data;

      // Initialize friend_requests if it doesn't exist
      const friendRequests = userData.friend_requests || { incoming: [], outgoing: [] };
      if (!friendRequests.incoming) friendRequests.incoming = [];
      if (!friendRequests.outgoing) friendRequests.outgoing = [];

      // Initialize target's friend_requests if it doesn't exist
      const targetFriendRequests = targetData.friend_requests || { incoming: [], outgoing: [] };
      if (!targetFriendRequests.incoming) targetFriendRequests.incoming = [];
      if (!targetFriendRequests.outgoing) targetFriendRequests.outgoing = [];

      // Remove from outgoing requests
      friendRequests.outgoing = friendRequests.outgoing.filter(id => id !== userId);

      // Remove from incoming requests for target user
      targetFriendRequests.incoming = targetFriendRequests.incoming.filter(id => id !== currentUser.id);

      // Update both profiles in parallel
      const [currentUserUpdate, targetUserUpdate] = await Promise.all([
        supabase
          .from('profiles')
          .update({ friend_requests: friendRequests })
          .eq('id', currentUser.id),
        supabase
          .from('profiles')
          .update({ friend_requests: targetFriendRequests })
          .eq('id', userId)
      ]);

      if (currentUserUpdate.error) throw currentUserUpdate.error;
      if (targetUserUpdate.error) throw targetUserUpdate.error;

      // Update local state
      setFriendStatus('none');
      if (onFriendStatusChange) {
        onFriendStatusChange(userId, 'none');
      }
      
      toast.success('Friend request canceled');
    } catch (error) {
      console.error('Error canceling friend request:', error);
      toast.error('Failed to cancel friend request');
    }
  };

  // Render friend action button based on status
  const renderFriendButton = () => {
    if (friendStatus === 'self') return null;
    
    switch (friendStatus) {
      case 'none':
        return (
          <button
            onClick={sendFriendRequest}
            className="flex items-center gap-1 px-4 py-2 bg-blue-500 text-white rounded-lg hover:bg-blue-600 transition-colors"
          >
            <RiUserAddLine size={18} />
            <span>Add Friend</span>
          </button>
        );
      case 'pending':
        return (
          <button
            onClick={acceptFriendRequest}
            className="flex items-center gap-1 px-4 py-2 bg-green-500 text-white rounded-lg hover:bg-green-600 transition-colors"
          >
            <RiUserReceivedLine size={18} />
            <span>Accept Request</span>
          </button>
        );
      case 'sent':
        return (
          <button
            onClick={cancelFriendRequest}
            className="flex items-center gap-1 px-4 py-2 bg-gray-200 text-gray-700 rounded-lg hover:bg-gray-300 transition-colors"
          >
            <RiUserSharedLine size={18} />
            <span>Cancel Request</span>
          </button>
        );
      case 'friend':
        return (
          <button
            onClick={removeFriend}
            className="flex items-center gap-1 px-4 py-2 bg-gray-200 text-gray-700 rounded-lg hover:bg-gray-300 transition-colors"
          >
            <RiUserStarLine size={18} />
            <span>Remove Friend</span>
          </button>
        );
      default:
        return null;
    }
  };

  if (loading) {
    return (
      <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
        <div className="bg-white p-6 rounded-lg shadow-lg w-[500px] max-h-[80vh] overflow-y-auto">
          <div className="flex justify-center items-center h-40">
            <div className="animate-spin rounded-full h-10 w-10 border-b-2 border-blue-500"></div>
          </div>
        </div>
      </div>
    );
  }
  
  if (error) {
    return (
      <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
        <div className="bg-white p-6 rounded-lg shadow-lg w-[500px]">
          <div className="flex items-center justify-between mb-4">
            <h3 className="text-xl font-semibold">Error</h3>
            <button onClick={onClose} className="p-2 hover:bg-gray-100 rounded-full">
              <AiOutlineClose size={20} />
            </button>
          </div>
          <p className="text-red-500">{error}</p>
        </div>
      </div>
    );
  }
  
  if (!profileData) return null;
  
  return (
    <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 backdrop-blur-sm">
      <div className="bg-white p-6 rounded-lg shadow-lg w-[500px] max-h-[80vh] overflow-y-auto">
        <div className="flex items-center justify-between mb-6">
          <h3 className="text-2xl font-semibold">User Profile</h3>
          <button onClick={onClose} className="p-2 hover:bg-gray-100 rounded-full">
            <AiOutlineClose size={20} />
          </button>
        </div>
        
        {/* User info header */}
        <div className="flex items-center gap-4 mb-6">
          <div className="relative w-20 h-20">
            <Image
              src={profileData.avatar || "/default-avatar.png"}
              alt="User avatar"
              fill
              className="rounded-full object-cover"
            />
            {/* Level indicator */}
            <div 
              className={`absolute backdrop-blur-2xl -bottom-2 -right-2 text-white text-sm font-bold rounded-full w-8 h-8 flex items-center justify-center border-2 border-white shadow-md transition-all ${getLevelColor(profileData.xpProgress.currentLevel)}`}
              title={`Level ${profileData.xpProgress.currentLevel}`}
            >
              {profileData.xpProgress.currentLevel}
            </div>
          </div>
          <div>
            <h4 className="text-xl font-bold">{profileData.display_name || 'User'}</h4>
            <p className="text-gray-600">{profileData.bio || 'No bio available'}</p>
          </div>
        </div>
        
        {/* Stats cards */}
        <div className="grid grid-cols-3 gap-3 mb-6">
          {/* Level card */}
          <div className={`${getLevelColor(profileData.xpProgress.currentLevel).replace('bg-', 'bg-').replace('500', '50')} p-4 rounded-lg border ${getLevelColor(profileData.xpProgress.currentLevel).replace('bg-', 'border-').replace('500', '100')} flex flex-col items-center`}>
            <FaChartLine className={`${getLevelColor(profileData.xpProgress.currentLevel).replace('bg-', 'text-')} text-2xl mb-2`} />
            <span className="text-sm text-gray-600">Level</span>
            <span className={`text-2xl font-bold ${getLevelColor(profileData.xpProgress.currentLevel).replace('bg-', 'text-')}`}>{profileData.xpProgress.currentLevel}</span>
          </div>
          
          {/* XP card */}
          <div className="bg-purple-50 p-4 rounded-lg border border-purple-100 flex flex-col items-center">
            <FaBolt className="text-purple-500 text-2xl mb-2" />
            <span className="text-sm text-gray-600">Total XP</span>
            <span className="text-2xl font-bold text-purple-600">{profileData.xp || 0}</span>
          </div>
          
          {/* Achievements card */}
          <div className="bg-yellow-50 p-4 rounded-lg border border-yellow-100 flex flex-col items-center">
            <FaMedal className="text-yellow-500 text-2xl mb-2" />
            <span className="text-sm text-gray-600">Achievements</span>
            <span className="text-2xl font-bold text-yellow-600">{getAchievementCount()}</span>
          </div>
        </div>
        
        {/* XP Progress bar */}
        <div className="mb-6">
          <div className="flex justify-between text-sm text-gray-600 mb-1">
            <span>Level Progress</span>
            <span>{profileData.xpProgress.xpInCurrentLevel}/{profileData.xpProgress.xpRequiredForNextLevel} XP</span>
          </div>
          <div className="w-full h-3 bg-gray-200 rounded-full overflow-hidden">
            <div 
              className={`h-full ${getLevelColor(profileData.xpProgress.currentLevel)} rounded-full`}
              style={{ width: `${profileData.xpProgress.progressPercent}%` }}
            ></div>
          </div>
          <div className="text-xs text-gray-500 mt-1">
            {profileData.xpProgress.xpRequiredForNextLevel} XP needed for level {profileData.xpProgress.currentLevel + 1}
          </div>
        </div>
        
        {/* Recent achievements */}
        <div className="mb-4">
          <h4 className="text-lg font-semibold mb-3 flex items-center">
            <AiOutlineTrophy className="text-yellow-500 mr-2" />
            Recent Achievements
          </h4>
          
          {userAchievements && userAchievements.length > 0 ? (
            <div className="space-y-4">
              {userAchievements
                .slice(0, 5) // Show 5 most recent achievements
                .map(achievement => {
                  const achievementDetails = achievementsList.find(a => a.id === achievement.id);
                  if (!achievementDetails) return null;
                  
                  // Get the name and description for the current tier
                  const tierToShow = achievement.currentTier || 'tier1';
                  const name = achievementDetails.name[tierToShow] || achievementDetails.name.tier1;
                  const description = achievementDetails.description[tierToShow] || achievementDetails.description.tier1;
                  
                  return (
                    <div 
                      key={achievement.id}
                      className="group relative flex gap-3 p-4 bg-white rounded-lg border border-gray-200 shadow-sm hover:shadow-md transition-all duration-200"
                    >
                      {/* Achievement icon */}
                      <div className="flex-shrink-0">
                        <div className={`w-12 h-12 rounded-lg flex items-center justify-center ${achievement.currentTier ? 'bg-gradient-to-br from-yellow-100 to-yellow-200' : 'bg-gray-100'}`}>
                          {getAchievementIcon(achievementDetails.category)}
                        </div>
                        
                        {/* Tier badge */}
                        {achievement.currentTier && (
                          <div className={`absolute -top-2 -left-2 w-6 h-6 ${getTierColor(achievement.currentTier)} text-white rounded-full flex items-center justify-center text-xs font-bold shadow-md`}>
                            {parseInt(achievement.currentTier.replace('tier', ''))}
                          </div>
                        )}
                      </div>
                      
                      {/* Achievement details */}
                      <div className="flex-1">
                        <h5 className="font-bold text-gray-800">{name}</h5>
                        <p className="text-sm text-gray-600 mb-1">{description}</p>
                        
                        {/* Completion date */}
                        {achievement.dateCompleted && (
                          <div className="text-xs text-gray-500">
                            Achieved {format(new Date(achievement.dateCompleted), 'MMM d, yyyy')}
                          </div>
                        )}
                      </div>
                    </div>
                  );
                })
              }
              
              {/* View all achievements link if there are more than 5 */}
              {userAchievements.length > 5 && (
                <div className="text-center pt-2">
                  <button 
                    className="text-blue-500 text-sm font-medium hover:text-blue-700"
                    onClick={() => {
                      // Handle viewing all achievements
                      // Could open a new modal or expand the current one
                    }}
                  >
                    View all {userAchievements.length} achievements
                  </button>
                </div>
              )}
            </div>
          ) : (
            <div className="p-6 text-center bg-gray-50 rounded-lg border border-gray-100">
              <div className="w-16 h-16 mx-auto mb-4 opacity-30">
                <AiOutlineTrophy className="w-full h-full text-gray-400" />
              </div>
              <p className="text-gray-500">No achievements unlocked yet</p>
              <p className="text-sm text-gray-400 mt-1">Complete tasks to earn achievements</p>
            </div>
          )}
        </div>
        
        {/* Friend Button */}
        <div className="mt-6 text-center">
          {renderFriendButton()}
        </div>
      </div>
    </div>
  );
} 