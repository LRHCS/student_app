"use client";
import { useState, useEffect } from "react";
import Image from "next/image";
import { AiOutlineClose, AiOutlineTrophy } from "react-icons/ai";
import { FaBolt, FaMedal, FaChartLine } from "react-icons/fa";
import { supabase } from "../../utils/supabase/client";
import { calculateLevel, getLevelProgress} from '../../utils/xpTracker';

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

export default function UserProfileModal({ userId, onClose }) {
  const [loading, setLoading] = useState(true);
  const [profileData, setProfileData] = useState(null);
  const [userAchievements, setUserAchievements] = useState([]);
  const [achievementsList, setAchievementsList] = useState([]);
  const [error, setError] = useState(null);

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
        
        // Fetch user achievements
        setUserAchievements(userData?.achievement || []);
        
        // Fetch all achievements for reference
        const { data: achievementsData, error: achievementsError } = await supabase
          .from("achievements")
          .select("*")
          .order('id', { ascending: true });
        
        if (achievementsError) {
          throw achievementsError;
        }
        
        setAchievementsList(achievementsData || []);
        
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
    return userAchievements.filter(ach => ach.achieved).length;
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
    <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 backdrop-blur-sm border-4 border-white">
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
          
          {userAchievements && userAchievements.filter(ach => ach.achieved).length > 0 ? (
            <div className="space-y-3">
              {userAchievements
                .filter(ach => ach.achieved)
                .slice(0, 3)
                .map(achievement => {
                  const achievementDetails = achievementsList.find(a => a.id === achievement.id);
                  return (
                    <div 
                      key={achievement.id}
                      className="flex items-center gap-3 p-3 bg-gray-50 rounded-lg border border-gray-200"
                    >
                      <div className="bg-yellow-100 p-2 rounded-full">
                        <FaMedal className="text-yellow-500" />
                      </div>
                      <div>
                        <div className="font-medium">{achievementDetails?.name || 'Achievement'}</div>
                        <div className="text-sm text-gray-600">{achievementDetails?.description || 'No description'}</div>
                      </div>
                    </div>
                  );
                })
              }
            </div>
          ) : (
            <p className="text-gray-500 italic">No achievements yet</p>
          )}
        </div>
      </div>
    </div>
  );
} 