"use client";

import { useState, useEffect } from "react";
import { supabase } from "../utils/supabase/client";
import { useRouter } from "next/navigation";
import Image from "next/image";
import { useUser } from "../contexts/UserContext";
import PomodoroHeatmap from "../components/Pomodoro/PomodoroHeatmap";
import { FiAward, FiClock, FiTarget, FiLock, FiChevronDown, FiChevronUp, FiCalendar, FiChevronLeft, FiChevronRight } from "react-icons/fi";
import { FaTrophy, FaFire, FaBook, FaClock,FaBrain, FaMoon, FaBolt, FaBullseye, FaRunning, FaDumbbell, FaGraduationCap, FaChartLine, FaSync, FaMedal, FaStar, FaUsers, FaShare, FaUserFriends, FaCalendarAlt, FaHourglass } from "react-icons/fa";
import { useAchievement } from '../components/AchievementService';
import { calculateLevel, getLevelProgress, initializeUserXP } from '../utils/xpTracker';
import Link from 'next/link';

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

export default function UserProfile() {
    const router = useRouter();
    const { user, setUser } = useUser()
    const [loading, setLoading] = useState(false);
    const [avatar_url, setAvatarUrl] = useState("");
    const [uploading, setUploading] = useState(false);
    const [feedback, setFeedback] = useState("");
    const [feedbackLoading, setFeedbackLoading] = useState(false);
    const [isEditModalOpen, setIsEditModalOpen] = useState(false);
    const [newDisplayName, setNewDisplayName] = useState("");
    const [isUpdating, setIsUpdating] = useState(false);
    const [achievements, setAchievements] = useState([]);
    const [userAchievements, setUserAchievements] = useState([]);
    const [expandedCategory, setExpandedCategory] = useState("study_consistency");
    const { refreshAchievements } = useAchievement();
    const [fixingAchievements, setFixingAchievements] = useState(false);
    const [achievementNotification, setAchievementNotification] = useState(null);
    const [userXP, setUserXP] = useState(0);
    const [xpProgress, setXpProgress] = useState({
        level: 1,
        xpInCurrentLevel: 0,
        xpRequiredForNextLevel: 100,
        progressPercent: 0,
        currentLevel: 1
    });
    const [xpHistory, setXpHistory] = useState([]);
    const [isActivityExpanded, setIsActivityExpanded] = useState(false);
    const [viewTiers, setViewTiers] = useState({});

    useEffect(() => {
        async function fetchProfileData() {
            if (user?.id) {
                setLoading(true);
                try {
                    // First, ensure XP fields are initialized
                    console.log("Initializing XP fields for user profile");
                    await initializeUserXP(user.id);
                    
                    // Refresh achievements when the profile page loads
                    await refreshAchievements();
                    
                    // Fetch profile data including avatar and achievements
                    const { data, error } = await supabase
                        .from("profiles")
                        .select("avatar, achievement, xp, xp_history")
                        .eq("id", user.id)
                        .single();
                    
                    if (error) {
                        console.error("Error fetching profile data:", error);
                    } else {
                        // Debug: Check if XP fields exist in the database
                        console.log("Profile data received:", data);
                        console.log("XP value:", data?.xp);
                        console.log("XP history:", data?.xp_history);
                        
                        setAvatarUrl(data?.avatar || '/default-avatar.png');
                        setUserAchievements(data?.achievement || []);
                        
                        // Set user XP and calculate level progress
                        const xp = data?.xp || 0;
                        setUserXP(xp);
                        setXpProgress(getLevelProgress(xp));
                        
                        // Set XP history
                        const history = data?.xp_history || [];
                        setXpHistory(history.sort((a, b) => 
                            new Date(b.timestamp) - new Date(a.timestamp)
                        ));
                    }

                    // Fetch all achievements
                    const { data: achievementsData, error: achievementsError } = await supabase
                        .from("achievements")
                        .select("*")
                        .order('id', { ascending: true });
                    
                    if (achievementsError) {
                        console.error("Error fetching achievements:", achievementsError);
                    } else {
                        // Process achievements to extract the appropriate tier information
                        const processedAchievements = achievementsData.map(achievement => {
                            // Get the user's progress for this achievement
                            const userProgress = data?.achievement?.find(ua => ua.id === achievement.id);
                            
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
                        });
                        
                        setAchievements(processedAchievements || []);
                    }

                    // Initialize viewTiers state with next incomplete tier (or highest tier if all completed)
                    if (achievementsData) {
                        const initialViewTiers = {};
                        achievementsData.forEach(achievement => {
                            const userProgress = data?.achievement?.find(ua => ua.id === achievement.id);
                            const currentTier = userProgress?.currentTier;
                            
                            // Get all available tiers for this achievement
                            let tiers = [];
                            if (achievement.criteria?.tiers) {
                                tiers = Object.keys(achievement.criteria.tiers).sort((a, b) => {
                                    const numA = parseInt(a.replace('tier', ''));
                                    const numB = parseInt(b.replace('tier', ''));
                                    return numA - numB; // Sort in ascending order (tier1, tier2, tier3)
                                });
                            } else if (achievement.name) {
                                tiers = Object.keys(achievement.name).sort((a, b) => {
                                    const numA = parseInt(a.replace('tier', ''));
                                    const numB = parseInt(b.replace('tier', ''));
                                    return numA - numB;
                                });
                            }
                            
                            if (!tiers.length) {
                                initialViewTiers[achievement.id] = 'tier1';
                                return;
                            }
                            
                            // If no tier achieved yet, show tier1
                            if (!currentTier) {
                                initialViewTiers[achievement.id] = 'tier1';
                                return;
                            }
                            
                            // Get current user value
                            const currentValue = userProgress?.currentValue || 0;
                            
                            // Find the next incomplete tier
                            let nextIncompleteTier = null;
                            let highestTier = tiers[tiers.length - 1];
                            
                            for (const tier of tiers) {
                                // Get target value for this tier
                                let targetValue;
                                if (achievement.criteria?.type === 'period') {
                                    targetValue = achievement.criteria.tiers?.[tier]?.count || 0;
                                } else {
                                    targetValue = achievement.criteria.tiers?.[tier] || 0;
                                }
                                
                                // If user hasn't reached this tier's target, this is the next tier to work on
                                if (currentValue < targetValue) {
                                    nextIncompleteTier = tier;
                                    break;
                                }
                            }
                            
                            // If found a next incomplete tier, show that. Otherwise show highest tier
                            initialViewTiers[achievement.id] = nextIncompleteTier || highestTier;
                        });
                        setViewTiers(initialViewTiers);
                    }
                } catch (error) {
                    console.error("Error in fetchProfileData:", error);
                } finally {
                    setLoading(false);
                }
            }
        }
        fetchProfileData();
    }, [user, refreshAchievements]);

    console.log(user);

    async function uploadAvatar(event) {
        try {
            setUploading(true);

            if (!event.target.files || event.target.files.length === 0) {
                throw new Error("You must select an image to upload.");
            }

            const file = event.target.files[0];
            const fileExt = file.name.split(".").pop();
            const fileName = `${Date.now()}.${fileExt}`;
            const filePath = `${user.id}/${fileName}`;

            // **Step 1: List and delete existing files in user's avatar folder**
            const { data: existingFiles, error: listError } = await supabase.storage
                .from("avatar")
                .list(user.id);

            if (listError) {
                throw listError;
            }

            for (const file of existingFiles) {
                await supabase.storage.from("avatar").remove([`${user.id}/${file.name}`]);
            }

            // **Step 2: Upload new file**
            const { error: uploadError } = await supabase.storage
                .from("avatar")
                .upload(filePath, file);

            if (uploadError) {
                throw uploadError;
            }

            // **Step 3: Get public URL**
            const { data: urlData } = supabase.storage
                .from("avatar")
                .getPublicUrl(filePath);

            // **Step 4: Update profile**
            const { error: updateError } = await supabase
                .from("profiles")
                .update({ avatar: urlData.publicUrl })
                .eq("id", user.id);

            if (updateError) {
                throw updateError;
            }

            // **Step 5: Update local state**
            if (urlData?.publicUrl) {
                setAvatarUrl(urlData.publicUrl);
            }
            // Removed reload to use the updated avatar_url in state

        } catch (error) {
            alert(error.message);
        } finally {
            setUploading(false);
        }

    }

    async function submitFeedback(e) {
        e.preventDefault();
        try {
            setFeedbackLoading(true);
            const { error } = await supabase
                .from("feedback")
                .insert({ 
                    feedback,
                    uid: user.id,
                    display_name: `${user.display_name}`
                });
            if (error) throw error;
            setFeedback("");
            alert("Thank you for your feedback!");
        } catch (error) {
            alert(error.message);
        } finally {
            setFeedbackLoading(false);
        }
    }

    async function signOut() {
        await supabase.auth.signOut();
        setUser(null);
        router.replace("/");
    }

    async function updateDisplayName(e) {
        e.preventDefault();
        try {
            setIsUpdating(true);
            
            const { error } = await supabase
                .from('profiles')
                .update({ display_name: newDisplayName })
                .eq('id', user.id);

            if (error) throw error;

            // Update the user context or reload the page
            location.reload();
            router.push("/dashboard");
        } catch (error) {
            alert('Error updating display name: ' + error.message);
        } finally {
            setIsUpdating(false);
        }
    }

    const getAchievementIcon = (icon, category) => {
        // Convert icon string to actual React icon component
        switch (icon) {
            case 'FaFire': return <FaFire className="text-orange-500" />;
            case 'FaClock': return <FaClock className="text-blue-500" />;
            case 'FaCalendarCheck': return <FiCalendar className="text-green-500" />;
            case 'FaBrain': return <FaBrain className="text-purple-500" />;
            case 'FaPlus': return <FaBolt className="text-indigo-500" />;
            case 'FaStar': return <FaStar className="text-yellow-500" />;
            case 'FaUsers': return <FaUsers className="text-pink-500" />;
            case 'FaShare': return <FaBolt className="text-cyan-500" />;
            case 'FaUserFriends': return <FaUsers className="text-teal-500" />;
            case 'FaTrophy': return <FaTrophy className="text-yellow-500" />;
            case 'FaCalendarAlt': return <FiCalendar className="text-blue-500" />;
            case 'FaGraduationCap': return <FaGraduationCap className="text-indigo-500" />;
            case 'FaHourglass': return <FaClock className="text-amber-500" />;
            case 'FaBook': return <FaBook className="text-emerald-500" />;
            default:
                // Default icons by category
                switch (category) {
                    case 'study_consistency':
                        return <FaFire className="text-orange-500" />;
                    case 'pomodoro_timer':
                        return <FaClock className="text-blue-500" />;
                    case 'flashcard_mastery':
                        return <FaBrain className="text-purple-500" />;
                    case 'social_learning':
                        return <FaUsers className="text-pink-500" />;
                    case 'milestones':
                        return <FaTrophy className="text-yellow-500" />;
                    default:
                        return <FiAward className="text-gray-500" />;
                }
        }
    };

    const getCategoryIcon = (category) => {
        switch (category) {
            case 'study_consistency':
                return <FaFire className="text-orange-500" />;
            case 'pomodoro_timer':
                return <FaClock className="text-blue-500" />;
            case 'flashcard_mastery':
                return <FaBrain className="text-purple-500" />;
            case 'social_learning':
                return <FaUsers className="text-pink-500" />;
            case 'milestones':
                return <FaTrophy className="text-yellow-500" />;
            default:
                return <FiAward className="text-gray-500" />;
        }
    };

    const getCategoryName = (category) => {
        switch (category) {
            case 'study_consistency':
                return 'Study Consistency';
            case 'pomodoro_timer':
                return 'Pomodoro Timer';
            case 'flashcard_mastery':
                return 'Flashcard Mastery';
            case 'social_learning':
                return 'Social Learning';
            case 'milestones':
                return 'Milestones';
            default:
                return 'Other Achievements';
        }
    };

    const hasUserAchieved = (achievementId) => {
        const userAch = userAchievements.find(ach => ach.id === achievementId);
        return userAch?.completed || false;
    };

    // Function to check if a specific tier is achieved
    const isTierAchieved = (achievementId, tier) => {
        const userAch = userAchievements.find(ach => ach.id === achievementId);
        if (!userAch || !userAch.currentValue) return false;
        
        const achievement = achievements.find(a => a.id === achievementId);
        if (!achievement || !achievement.criteria) return false;
        
        // Get target value for this tier
        let targetValue;
        if (achievement.criteria.type === 'period') {
            targetValue = achievement.criteria.tiers?.[tier]?.count || 0;
        } else {
            targetValue = achievement.criteria.tiers?.[tier] || 0;
        }
        
        // Check if current value meets or exceeds target value
        return userAch.currentValue >= targetValue;
    };

    const getProgress = (achievementId) => {
        const userAch = userAchievements.find(ach => ach.id === achievementId);
        return userAch?.progress || 0;
    };

    const formatProgressDisplay = (achievementId) => {
        const userAch = userAchievements.find(ach => ach.id === achievementId);
        if (!userAch) return null;
        
        const achievement = achievements.find(a => a.id === achievementId);
        if (!achievement) return null;
        
        // Get viewed tier
        const viewedTier = viewTiers[achievementId] || userAch.currentTier || 'tier1';
        
        // Get criteria type
        const criteriaType = achievement.criteria?.type;
        
        // Get current value from user achievement data
        const currentValue = userAch.currentValue || 0;
        
        // Get target value based on viewed tier
        let targetValue;
        if (criteriaType === 'period') {
            targetValue = achievement.criteria.tiers?.[viewedTier]?.count || 0;
        } else {
            targetValue = achievement.criteria.tiers?.[viewedTier] || 0;
        }
        
        // Calculate progress percentage for the viewed tier
        let progressPercent = 0;
        if (targetValue > 0) {
            progressPercent = Math.min(Math.round((currentValue / targetValue) * 100), 100);
        }
        
        if (criteriaType === 'streak') {
            return `${currentValue}/${targetValue} days`;
        } else if (criteriaType === 'count' || criteriaType === 'cumulative') {
            return `${currentValue} / ${targetValue} (${progressPercent}%)`;
        } else if (criteriaType === 'period') {
            const period = achievement.criteria?.tiers?.[viewedTier]?.period || 'day';
            return `${currentValue} / ${targetValue} in one ${period}`;
        }
        
        return `${progressPercent}% complete`;
    };

    const groupedAchievements = achievements.reduce((acc, achievement) => {
        if (!acc[achievement.category]) {
            acc[achievement.category] = [];
        }
        acc[achievement.category].push(achievement);
        return acc;
    }, {});

    const fixAchievementData = async () => {
        if (!user?.id) return;
        
        setFixingAchievements(true);
        setAchievementNotification(null);
        
        try {
            // Refresh achievements
            await refreshAchievements();
            
            // Reload achievement data
            const { data, error } = await supabase
                .from("profiles")
                .select("achievement")
                .eq("id", user.id)
                .single();
                
            if (error) throw error;
            
            setUserAchievements(data?.achievement || []);
            
            // Fetch all achievements again
            const { data: achievementsData, error: achievementsError } = await supabase
                .from("achievements")
                .select("*")
                .order('id', { ascending: true });
                
            if (achievementsError) throw achievementsError;
            
            // Process achievements to extract the appropriate tier information
            const processedAchievements = achievementsData.map(achievement => {
                // Get the user's progress for this achievement
                const userProgress = data?.achievement?.find(ua => ua.id === achievement.id);
                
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
            });
            
            setAchievements(processedAchievements || []);
            
            // Show success notification
            setAchievementNotification({
                type: 'success',
                message: `Achievements refreshed successfully.`
            });
            
        } catch (error) {
            console.error("Error fixing achievement data:", error);
            setAchievementNotification({
                type: 'error',
                message: "An error occurred while recalculating your achievements."
            });
        } finally {
            setFixingAchievements(false);
        }
    };

    // Function to toggle between tiers
    const toggleTier = (achievementId, direction) => {
        const achievement = achievements.find(a => a.id === achievementId);
        if (!achievement) return;
        
        // Get tiers from criteria if available
        let tiers = [];
        if (achievement.criteria?.tiers) {
            tiers = Object.keys(achievement.criteria.tiers).sort((a, b) => {
                const numA = parseInt(a.replace('tier', ''));
                const numB = parseInt(b.replace('tier', ''));
                return numA - numB; // Sort in ascending order (tier1, tier2, tier3)
            });
        } else if (achievement.name) {
            // Fallback to name object keys if criteria tiers not available
            tiers = Object.keys(achievement.name).sort((a, b) => {
                const numA = parseInt(a.replace('tier', ''));
                const numB = parseInt(b.replace('tier', ''));
                return numA - numB;
            });
        }
        
        if (tiers.length <= 1) return; // No need to toggle if only one tier
        
        const currentIndex = tiers.indexOf(viewTiers[achievementId] || 'tier1');
        let newIndex;

        if (direction === 'next') {
            newIndex = (currentIndex + 1) % tiers.length;
        } else {
            newIndex = (currentIndex - 1 + tiers.length) % tiers.length;
        }

        // Get user data for this achievement
        const userAch = userAchievements.find(ach => ach.id === achievementId);
        const userValue = userAch?.currentValue || 0;
        
        // Update the view tier
        const newTier = tiers[newIndex];
        
        setViewTiers(prev => ({
            ...prev,
            [achievementId]: newTier
        }));
    };

    // Function to get display name and description for the currently viewed tier
    const getTierContent = (achievement, tierId) => {
        const tier = tierId || viewTiers[achievement.id] || achievement.currentTier || 'tier1';
        
        // Get name and description for the viewed tier
        const name = achievement.name[tier] || achievement.name.tier1;
        const description = achievement.description[tier] || achievement.description.tier1;
        
        // Get target value for the tier
        let targetValue = 0;
        if (achievement.criteria?.type === 'period') {
            targetValue = achievement.criteria.tiers?.[tier]?.count || 0;
        } else if (achievement.criteria?.tiers?.[tier]) {
            targetValue = achievement.criteria.tiers[tier];
        }
        
        return { name, description, targetValue, tier };
    };

    if (loading) {
        return (
            <div className="flex items-center justify-center min-h-screen bg-gray-50">
                <div className="w-16 h-16 border-4 border-blue-500 border-t-transparent rounded-full animate-spin"></div>
            </div>
        );
    }

    return (
        <div className="min-h-screen bg-gray-50 py-12 px-4 sm:px-6 lg:px-8">
            <button
                onClick={() => router.push("/dashboard")}
                className="fixed top-4 left-4 px-4 py-2 bg-white text-gray-700 rounded-lg shadow hover:bg-gray-50 transition flex items-center gap-2"
            >
                <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5" viewBox="0 0 20 20" fill="currentColor">
                    <path fillRule="evenodd" d="M9.707 16.707a1 1 0 01-1.414 0l-6-6a1 1 0 010-1.414l6-6a1 1 0 011.414 1.414L5.414 9H17a1 1 0 110 2H5.414l4.293 4.293a1 1 0 010 1.414z" clipRule="evenodd" />
                </svg>
                Back
            </button>

            <div className="max-w-4xl mx-auto">
                <div className="bg-white rounded-xl shadow-lg overflow-hidden mb-8">
                    <div className="p-8">
                        <div className="flex flex-col md:flex-row md:items-center">
                            <div className="flex flex-col items-center md:mr-8">
                                <div className="relative h-32 w-32 mb-4">
                                    <Image
                                        src={avatar_url || '/default-avatar.png'}
                                        alt="Profile"
                                        fill
                                        className="rounded-full object-cover border-4 border-white shadow-lg"
                                    />
                                    <label 
                                        className="absolute bottom-0 right-0 bg-blue-500 text-white p-2 rounded-full cursor-pointer shadow-lg hover:bg-blue-600 transition"
                                        htmlFor="avatar-upload"
                                    >
                                        <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5" viewBox="0 0 20 20" fill="currentColor">
                                            <path d="M13.586 3.586a2 2 0 112.828 2.828l-.793.793-2.828-2.828.793-.793zM11.379 5.793L3 14.172V17h2.828l8.38-8.379-2.83-2.828z" />
                                        </svg>
                                    </label>
                                    <input
                                        id="avatar-upload"
                                        type="file"
                                        accept="image/*"
                                        onChange={uploadAvatar}
                                        disabled={uploading}
                                        className="hidden"
                                    />
                                </div>

                                <div className="flex items-center gap-2">
                                    <h2 className="text-2xl font-bold text-gray-900">
                                        {user?.display_name}
                                    </h2>
                                    <button
                                        onClick={() => {
                                            setNewDisplayName(user?.display_name || '');
                                            setIsEditModalOpen(true);
                                        }}
                                        className="p-1 text-gray-500 hover:text-gray-700 transition"
                                    >
                                        <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5" viewBox="0 0 20 20" fill="currentColor">
                                            <path d="M13.586 3.586a2 2 0 112.828 2.828l-.793.793-2.828-2.828.793-.793zM11.379 5.793L3 14.172V17h2.828l8.38-8.379-2.83-2.828z" />
                                        </svg>
                                    </button>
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
                                
                                <div className="flex gap-2 justify-center">
                                    <button
                                        onClick={signOut}
                                        className="py-2 px-4 border border-transparent rounded-md shadow-sm text-sm font-medium text-white bg-red-600 hover:bg-red-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-red-500"
                                    >
                                        Sign Out
                                    </button>
                                </div>
                            </div>
                            
                            <div className="mt-8 md:mt-0 md:flex-1">
                                <form onSubmit={submitFeedback} className="space-y-4">
                                    <div>
                                        <label className="block text-sm font-medium text-gray-700">
                                            Share Your Feedback
                                        </label>
                                        <textarea
                                            value={feedback}
                                            onChange={(e) => setFeedback(e.target.value)}
                                            placeholder="We'd love to hear your thoughts..."
                                            rows="4"
                                            className="mt-1 block w-full rounded-md border-gray-300 shadow-sm focus:border-blue-500 focus:ring-blue-500"
                                            required
                                        />
                                    </div>
                                    <button
                                        type="submit"
                                        disabled={feedbackLoading}
                                        className="w-full flex justify-center py-2 px-4 border border-transparent rounded-md shadow-sm text-sm font-medium text-white bg-blue-600 hover:bg-blue-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-blue-500"
                                    >
                                        {feedbackLoading ? "Submitting..." : "Submit Feedback"}
                                    </button>
                                </form>
                            </div>
                        </div>
                    </div>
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
                        
                        {/* Recent XP Activity */}
                        <div className="border-t border-gray-100 pt-4 mt-4">
                            <button 
                                onClick={() => setIsActivityExpanded(!isActivityExpanded)}
                                className="w-full flex justify-between items-center text-lg font-semibold mb-3 hover:text-blue-600 transition-colors duration-200 focus:outline-none"
                            >
                                <div className="flex items-center">
                                    <FaChartLine className="mr-2 text-blue-500" />
                                    <span>Recent Activity</span>
                                </div>
                                <div className={`transform transition-transform duration-300 ${isActivityExpanded ? 'rotate-180' : 'rotate-0'}`}>
                                    <FiChevronDown />
                                </div>
                            </button>
                            
                            <div className={`overflow-hidden transition-all duration-300 ease-in-out ${isActivityExpanded ? 'max-h-[1000px] opacity-100' : 'max-h-0 opacity-0'}`}>
                                {xpHistory.length === 0 ? (
                                    <div className="text-center py-6 text-gray-500">
                                        No XP activity to display yet. Complete tasks to earn XP!
                                    </div>
                                ) : (
                                    <div className="space-y-3">
                                        {xpHistory.slice(0, 10).map((entry, index) => {
                                            // Safety check for valid entry structure
                                            if (!entry || !entry.timestamp) {
                                                return (
                                                    <div key={index} className="text-center py-2 text-gray-500">
                                                        Invalid entry data
                                                    </div>
                                                );
                                            }
                                            
                                            const date = new Date(entry.timestamp);
                                            return (
                                                <div key={index} className="flex items-center justify-between p-3 border border-gray-100 rounded-lg hover:bg-gray-50 transition">
                                                    <div className="flex items-center space-x-3">
                                                        <div className="bg-blue-100 text-blue-600 h-10 w-10 rounded-full flex items-center justify-center">
                                                            <FaBolt />
                                                        </div>
                                                        <div>
                                                            <div className="font-medium">{entry.description || 'Activity'}</div>
                                                            <div className="text-sm text-gray-500">
                                                                {date.toLocaleDateString()} at {date.toLocaleTimeString([], {hour: '2-digit', minute:'2-digit'})}
                                                            </div>
                                                        </div>
                                                    </div>
                                                    <div className="text-green-600 font-bold">+{entry.amount || 0} XP</div>
                                                </div>
                                            );
                                        })}
                                    </div>
                                )}
                            </div>
                        </div>
                    </div>
                </div>

                {/* Achievements Section */}
                <div className="bg-white rounded-xl shadow-lg overflow-hidden mb-8">
                    <div className="p-6">
                        <div className="flex items-center justify-between mb-6">
                            <div className="flex items-center">
                                <FaTrophy className="text-yellow-500 text-2xl mr-3" />
                                <h2 className="text-2xl font-bold text-gray-900">Achievements</h2>
                            </div>
                            
                            {/* XP Section for Mobile */}
                            <div className="flex flex-col items-end md:hidden">
                                <div className={`${getLevelColor(xpProgress.currentLevel)} text-white px-2 py-1 rounded-full text-xs font-medium mb-1 flex items-center`}>
                                    <FaBolt className="mr-1 text-xs" /> Level {xpProgress.currentLevel}
                                </div>
                                <div className="text-xs text-gray-700">
                                    XP: {userXP}
                                </div>
                            </div>
                        </div>
                        
                        {achievementNotification && (
                            <div className={`mb-6 p-4 rounded-lg ${
                                achievementNotification.type === 'success' ? 'bg-green-50 text-green-800 border border-green-200' :
                                achievementNotification.type === 'error' ? 'bg-red-50 text-red-800 border border-red-200' :
                                'bg-blue-50 text-blue-800 border border-blue-200'
                            }`}>
                                <p className="font-medium">{achievementNotification.message}</p>
                            </div>
                        )}
                        
                        <div className="space-y-4">
                            {Object.keys(groupedAchievements).map(category => (
                                <div key={category} className="border border-gray-200 rounded-lg overflow-hidden">
                                    <button 
                                        className="w-full flex justify-between items-center p-4 bg-gray-50 hover:bg-gray-100 transition"
                                        onClick={() => setExpandedCategory(expandedCategory === category ? null : category)}
                                    >
                                        <div className="flex items-center">
                                            {getCategoryIcon(category)}
                                            <h3 className="ml-3 text-lg font-semibold">{getCategoryName(category)}</h3>
                                        </div>
                                        {expandedCategory === category ? <FiChevronUp /> : <FiChevronDown />}
                                    </button>
                                    
                                    {expandedCategory === category && (
                                        <div className="p-4 grid grid-cols-1 md:grid-cols-2 gap-4">
                                            {groupedAchievements[category].map(achievement => {
                                                const achieved = hasUserAchieved(achievement.id);
                                                const progress = getProgress(achievement.id);
                                                const { name, description, targetValue, tier } = getTierContent(achievement);
                                                
                                                // Check if achievement has multiple tiers
                                                const hasTiers = (achievement.criteria?.tiers && 
                                                    Object.keys(achievement.criteria.tiers).length > 1) || 
                                                    (achievement.name && Object.keys(achievement.name).length > 1);
                                                
                                                // Get available tiers for this achievement
                                                const availableTiers = achievement.criteria?.tiers 
                                                    ? Object.keys(achievement.criteria.tiers) 
                                                    : Object.keys(achievement.name);
                                                
                                                // Check if the currently viewed tier is achieved
                                                const currentTierAchieved = isTierAchieved(achievement.id, tier);
                                                
                                                return (
                                                    <div 
                                                        key={achievement.id} 
                                                        className={`relative p-4 border rounded-lg ${
                                                            currentTierAchieved 
                                                                ? 'border-green-300 bg-green-50' 
                                                                : progress > 0
                                                                    ? 'border-blue-200 bg-blue-50'
                                                                    : 'border-gray-200 bg-white'
                                                        }`}
                                                    >
                                                        <div className="flex items-center">
                                                            <div className={`flex-shrink-0 h-12 w-12 flex items-center justify-center rounded-full ${
                                                                currentTierAchieved 
                                                                    ? 'bg-green-100 text-green-600' 
                                                                    : progress > 0
                                                                        ? 'bg-blue-100 text-blue-600'
                                                                        : 'bg-gray-100 text-gray-400'
                                                            }`}>
                                                                {getAchievementIcon(achievement.icon, achievement.category)}
                                                            </div>
                                                            <div className="ml-4 flex-1">
                                                                <div className="flex items-center justify-between">
                                                                    <h4 className="font-medium text-gray-900">{name}</h4>
                                                                    
                                                                    {/* Tier navigation buttons */}
                                                                    {hasTiers && (
                                                                        <div className="flex items-center space-x-1 bg-gray-100 rounded-full px-1 py-0.5">
                                                                            <button 
                                                                                onClick={(e) => {
                                                                                    e.stopPropagation();
                                                                                    toggleTier(achievement.id, 'prev');
                                                                                }}
                                                                                className="p-1 text-blue-500 hover:text-blue-700 hover:bg-blue-100 transition rounded-full"
                                                                                aria-label="Previous tier"
                                                                            >
                                                                                <FiChevronLeft className="h-5 w-5" />
                                                                            </button>
                                                                            <span className="text-xs font-medium text-gray-700 bg-white px-2 py-1 rounded-full border border-gray-200">
                                                                                {tier.replace('tier', 'Tier ')}
                                                                            </span>
                                                                            <button 
                                                                                onClick={(e) => {
                                                                                    e.stopPropagation();
                                                                                    toggleTier(achievement.id, 'next');
                                                                                }}
                                                                                className="p-1 text-blue-500 hover:text-blue-700 hover:bg-blue-100 transition rounded-full"
                                                                                aria-label="Next tier"
                                                                            >
                                                                                <FiChevronRight className="h-5 w-5" />
                                                                            </button>
                                                                        </div>
                                                                    )}
                                                                </div>
                                                                
                                                                <p className="text-sm text-gray-500">{description}</p>
                                                                
                                                                {!currentTierAchieved && (
                                                                    <div className="mt-2">
                                                                        <div className="w-full bg-gray-200 rounded-full h-2.5">
                                                                            <div 
                                                                                className={`${getLevelColor(xpProgress.currentLevel)} h-2.5 rounded-full`} 
                                                                                style={{ width: `${progress}%` }}
                                                                            ></div>
                                                                        </div>
                                                                        <div className="flex justify-between items-center mt-1">
                                                                            <p className="text-sm text-gray-500">
                                                                                {formatProgressDisplay(achievement.id) || `${progress}% complete`}
                                                                            </p>
                                                                            {progress > 0 && tier !== achievement.currentTier && (
                                                                                <span className="text-xs bg-blue-100 text-blue-800 px-2 py-0.5 rounded-full">
                                                                                    {achievement.currentTier ? 'Current: ' + achievement.currentTier.replace('tier', 'Tier ') : 'Not started'}
                                                                                </span>
                                                                            )}
                                                                        </div>
                                                                    </div>
                                                                )}
                                                            </div>
                                                        </div>
                                                        
                                                        {currentTierAchieved && (
                                                            <div className="absolute top-2 right-2">
                                                                <FaMedal className="text-yellow-500" />
                                                            </div>
                                                        )}
                                                        
                                                        {!currentTierAchieved && progress === 0 && !hasTiers && (
                                                            <div className="absolute top-2 right-2 text-gray-300">
                                                                <FiLock />
                                                            </div>
                                                        )}
                                                        
                                                        {hasTiers && !currentTierAchieved && (
                                                            <div className="absolute top-2 right-2 flex items-center">
                                                                <span className="text-xs bg-blue-100 text-blue-800 px-2 py-0.5 rounded-full mr-1">
                                                                    {availableTiers.length} tiers
                                                                </span>
                                                            </div>
                                                        )}
                                                    </div>
                                                );
                                            })}
                                        </div>
                                    )}
                                </div>
                            ))}
                        </div>
                    </div>
                </div>

                {/* Pomodoro Heatmap */}
                <div className="bg-white rounded-xl shadow-lg overflow-hidden">
                    <div className="p-6">
                        <div className="flex items-center mb-6">
                            <FaClock className="text-blue-500 text-2xl mr-3" />
                            <h2 className="text-2xl font-bold text-gray-900">Study Activity</h2>
                        </div>
                        <PomodoroHeatmap userId={user?.id} />
                    </div>
                </div>
            </div>

            {/* Edit Display Name Modal */}
            {isEditModalOpen && (
                <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center p-4 z-50">
                    <div className="bg-white rounded-lg p-6 w-full max-w-md">
                        <div className="flex justify-between items-center mb-4">
                            <h3 className="text-lg font-semibold text-gray-900">
                                Edit Display Name
                            </h3>
                            <button
                                onClick={() => setIsEditModalOpen(false)}
                                className="text-gray-400 hover:text-gray-500"
                            >
                                <svg xmlns="http://www.w3.org/2000/svg" className="h-6 w-6" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                                </svg>
                            </button>
                        </div>

                        <form onSubmit={updateDisplayName} className="space-y-4">
                            <div>
                                <label htmlFor="displayName" className="block text-sm font-medium text-gray-700">
                                    Display Name
                                </label>
                                <input
                                    type="text"
                                    id="displayName"
                                    value={newDisplayName}
                                    onChange={(e) => setNewDisplayName(e.target.value)}
                                    className="mt-1 block w-full rounded-md border-gray-300 shadow-sm focus:border-blue-500 focus:ring-blue-500"
                                    placeholder="Enter new display name"
                                    required
                                />
                            </div>

                            <div className="flex gap-3">
                                <button
                                    type="button"
                                    onClick={() => setIsEditModalOpen(false)}
                                    className="flex-1 py-2 px-4 border border-gray-300 rounded-md text-sm font-medium text-gray-700 hover:bg-gray-50 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-blue-500"
                                >
                                    Cancel
                                </button>
                                <button
                                    type="submit"
                                    disabled={isUpdating}
                                    className="flex-1 py-2 px-4 border border-transparent rounded-md shadow-sm text-sm font-medium text-white bg-blue-600 hover:bg-blue-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-blue-500"
                                >
                                    {isUpdating ? "Updating..." : "Save"}
                                </button>
                            </div>
                        </form>
                    </div>
                </div>
            )}
        </div>
    );
}
