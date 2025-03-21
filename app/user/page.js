import { Suspense } from "react";
import Image from "next/image";
import Link from 'next/link';
import { createServerComponentClient } from "@supabase/auth-helpers-nextjs";
import { cookies } from "next/headers";
import { FiAward, FiClock, FiLock, FiChevronDown, FiChevronUp, FiCalendar, FiChevronLeft, FiChevronRight } from "react-icons/fi";
import { FaTrophy, FaFire, FaBook, FaClock, FaBrain, FaBolt, FaUsers, FaMedal, FaStar, FaShare, FaUserFriends, FaCalendarAlt, FaHourglass, FaChartLine } from "react-icons/fa";
import { calculateLevel, getLevelProgress } from '../utils/xpTracker';
import PomodoroHeatmap from "../components/Pomodoro/PomodoroHeatmap";
import ProfileActions from "../components/Profile/ProfileActions";
import FeedbackForm from "../components/Profile/FeedbackForm";
import XPActivity from "../components/Profile/XPActivity";
import AchievementList from "../components/Profile/AchievementList";
import UserBasicInfoForm from "../components/Profile/UserBasicInfoForm";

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

export default async function UserProfile() {
    // Properly await cookies() before using it
    const cookieStore = cookies();
    const supabase = createServerComponentClient({ cookies: () => cookieStore });
    
    // Fetch user data
    const { data: { user } } = await supabase.auth.getUser();
    
    if (!user) {
        return <div className="min-h-screen flex items-center justify-center bg-gray-50">
            <p className="text-lg text-gray-700">Please sign in to view your profile</p>
            <Link href="/" className="ml-4 px-4 py-2 bg-blue-500 text-white rounded-md">
                Go to Login
            </Link>
        </div>;
    }

    // Fetch profile data
    const { data: profile } = await supabase
        .from("profiles")
        .select("avatar, achievement, xp, xp_history, display_name, user_basic_info")
        .eq("id", user.id)
        .single();

    // Fetch all achievements
    const { data: achievementsData } = await supabase
        .from("achievements")
        .select("*")
        .order('id', { ascending: true });

    // Process profile data
    const avatar_url = profile?.avatar || '/default-avatar.png';
    const userAchievements = profile?.achievement || [];
    const userXP = profile?.xp || 0;
    const xpProgress = getLevelProgress(userXP);
    const xpHistory = (profile?.xp_history || []).sort((a, b) => 
        new Date(b.timestamp) - new Date(a.timestamp)
    );
    const displayName = profile?.display_name || user.email;
    const userBasicInfo = profile?.user_basic_info || {};

    // Process achievements data
    const processedAchievements = achievementsData?.map(achievement => {
        // Get the user's progress for this achievement
        const userProgress = userAchievements?.find(ua => ua.id === achievement.id);
        
        // Determine current tier based on progress
        const currentTier = userProgress?.currentTier || 'tier1';
        
        // Extract the name and description for the current tier
        const name = achievement.name[currentTier] || achievement.name.tier1;
        const description = achievement.description[currentTier] || achievement.description.tier1;
        
        return {
            ...achievement,
            displayName: name,
            displayDescription: description,
            currentTier: currentTier,
            nextTier: userProgress?.nextTier || 'tier1'
        };
    }) || [];

    // Group achievements by category
    const groupedAchievements = processedAchievements.reduce((acc, achievement) => {
        if (!acc[achievement.category]) {
            acc[achievement.category] = [];
        }
        acc[achievement.category].push(achievement);
        return acc;
    }, {});

    return (
        <div className="min-h-screen bg-gray-50 py-12 px-4 sm:px-6 lg:px-8">
            <Link
                href="/dashboard"
                className="fixed top-4 left-4 px-4 py-2 bg-white text-gray-700 rounded-lg shadow hover:bg-gray-50 transition flex items-center gap-2"
            >
                <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5" viewBox="0 0 20 20" fill="currentColor">
                    <path fillRule="evenodd" d="M9.707 16.707a1 1 0 01-1.414 0l-6-6a1 1 0 010-1.414l6-6a1 1 0 011.414 1.414L5.414 9H17a1 1 0 110 2H5.414l4.293 4.293a1 1 0 010 1.414z" clipRule="evenodd" />
                </svg>
                Back
            </Link>

            <div className="max-w-4xl mx-auto">
                <div className="bg-white rounded-xl shadow-lg overflow-hidden mb-8">
                    <div className="p-8">
                        <div className="flex flex-col md:flex-row md:items-center">
                            <div className="flex flex-col items-center md:mr-8">
                                {/* Profile Avatar Section */}
                                <Suspense fallback={
                                    <div className="relative h-32 w-32 mb-4 bg-gray-200 rounded-full animate-pulse"></div>
                                }>
                                    {/* The ProfileActions component now handles the avatar display and upload */}
                                    <ProfileActions userId={user.id} currentAvatar={avatar_url} />
                                </Suspense>

                                <div className="flex items-center gap-2">
                                    <h2 className="text-2xl font-bold text-gray-900">
                                        {displayName}
                                    </h2>
                                </div>

                                <p className="text-gray-500 mb-4">{user?.email}</p>
                                
                                {/* XP Level Badge */}
                                <div className="mb-4 relative flex flex-col items-center">
                                    <div className={`text-white px-3 py-1 rounded-full text-sm font-medium mb-2 flex items-center ${getLevelColor(xpProgress.currentLevel)}`}>
                                        <FaBolt className="mr-1" /> Level {xpProgress.currentLevel}
                                    </div>
                                    <div className="w-full max-w-xs bg-gray-200 rounded-full h-2.5 mb-1">
                                        <div 
                                            className={`${getLevelColor(xpProgress.currentLevel)} h-2.5 rounded-full`} 
                                            style={{ width: `${xpProgress.progressPercent}%` }}
                                        ></div>
                                    </div>
                                    <div className="text-xs text-gray-500">
                                        {xpProgress.xpInCurrentLevel} / {xpProgress.xpRequiredForNextLevel} XP to next level
                                    </div>
                                    <div className="text-sm font-semibold text-gray-700 mt-1">
                                        Total XP: {userXP}
                                    </div>
                                </div>
                            </div>
                            
                            <div className="mt-8 md:mt-0 md:flex-1">
                                <Suspense fallback={<div className="h-[200px] animate-pulse bg-gray-100 rounded"></div>}>
                                    <FeedbackForm userId={user.id} displayName={displayName} />
                                </Suspense>
                            </div>
                        </div>
                    </div>
                </div>

                {/* User Basic Information Form */}
                <div className="mb-8">
                    <Suspense fallback={<div className="h-[150px] animate-pulse bg-gray-100 rounded"></div>}>
                        <UserBasicInfoForm userId={user.id} initialData={userBasicInfo} />
                    </Suspense>
                </div>

                {/* XP History Section */}
                <div className="bg-white rounded-xl shadow-lg overflow-hidden mb-8">
                    <div className="p-6">
                        <div className="flex items-center justify-between mb-6">
                            <div className="flex items-center mb-6">
                                <FaBolt className="text-blue-500 text-2xl mr-3" />
                                <h2 className="text-2xl font-bold text-gray-900">XP History</h2>
                            </div>
                            <div>
                                <Link href="/achievements">
                                    <button className="bg-blue-500 text-white px-4 py-2 rounded-md hover:bg-blue-600 transition">
                                        Detailed Achievements
                                    </button>
                                </Link>
                            </div>
                        </div>

                        {/* XP Level Progress */}
                        <div className="mb-6 p-4 bg-blue-50 rounded-lg border border-blue-100">
                            <div className="flex flex-col md:flex-row md:items-center md:justify-between">
                                <div className="mb-4 md:mb-0">
                                    <span className="text-gray-700 font-medium">Level Progress</span>
                                    <div className="flex items-center mt-1">
                                        <div className={`${getLevelColor(xpProgress.currentLevel)} text-white h-8 w-8 rounded-full flex items-center justify-center font-bold mr-3`}>
                                            {xpProgress.currentLevel}
                                        </div>
                                        <div className="flex-1">
                                            <div className="w-full bg-gray-200 rounded-full h-4">
                                                <div 
                                                    className={`${getLevelColor(xpProgress.currentLevel)} h-4 rounded-full`} 
                                                    style={{ width: `${xpProgress.progressPercent}%` }}
                                                ></div>
                                            </div>
                                            <div className="flex justify-between text-xs mt-1">
                                                <span>{xpProgress.xpInCurrentLevel} XP</span>
                                                <span>{xpProgress.xpRequiredForNextLevel} XP</span>
                                            </div>
                                        </div>
                                    </div>
                                </div>
                                <div className="text-center md:text-right">
                                    <div className="text-3xl font-bold text-blue-600">{userXP}</div>
                                    <div className="text-gray-500 text-sm">Total XP</div>
                                </div>
                            </div>
                        </div>
                        
                        {/* Recent XP Activity - Client Component */}
                        <Suspense fallback={<div className="h-[200px] animate-pulse bg-gray-100 rounded"></div>}>
                            <XPActivity xpHistory={xpHistory} />
                        </Suspense>
                    </div>
                </div>

                {/* Achievements Section - Client Component */}
                <Suspense fallback={<div className="h-[300px] animate-pulse bg-gray-100 rounded"></div>}>
                    <AchievementList 
                        groupedAchievements={groupedAchievements} 
                        userAchievements={userAchievements} 
                        xpProgress={xpProgress}
                    />
                </Suspense>

                {/* Pomodoro Heatmap */}
                <div className="bg-white rounded-xl shadow-lg overflow-hidden">
                    <div className="p-6">
                        <div className="flex items-center mb-6">
                            <FaClock className="text-blue-500 text-2xl mr-3" />
                            <h2 className="text-2xl font-bold text-gray-900">Study Activity</h2>
                        </div>
                        <Suspense fallback={<div className="h-[200px] animate-pulse bg-gray-100 rounded"></div>}>
                            <PomodoroHeatmap userId={user?.id} />
                        </Suspense>
                    </div>
                </div>
            </div>
        </div>
    );
}
