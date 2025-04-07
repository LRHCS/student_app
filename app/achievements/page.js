"use client";

import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { supabase } from '../utils/supabase/client';
import { useUser } from '../contexts/UserContext';
import { useAchievement } from '../components/AchievementService';
import { FiAward, FiChevronDown, FiChevronUp, FiLock, FiSun, FiCheckCircle, FiCalendar, FiChevronLeft, FiChevronRight } from 'react-icons/fi';
import { FaTrophy, FaMedal, FaFire, FaBook, FaClock, FaBrain, FaBolt, FaChartLine, FaGraduationCap, FaUsers, FaFlask, FaStar } from 'react-icons/fa';
import { motion } from 'framer-motion';
import Header from "../components/Header";
import toast from "react-hot-toast";

export default function AchievementsPage() {
    const router = useRouter();
    const { user } = useUser();
    const achievement = useAchievement();
    const [loading, setLoading] = useState(true);
    const [achievements, setAchievements] = useState([]);
    const [userAchievements, setUserAchievements] = useState([]);
    const [expandedCategory, setExpandedCategory] = useState("study_consistency");
    const [filter, setFilter] = useState('all'); // 'all', 'completed', 'in-progress'
    const [viewTiers, setViewTiers] = useState({});

    useEffect(() => {
        // Don't fetch if achievement context is not initialized
        if (!achievement) {
            return;
        }

        async function fetchAchievementData() {
            if (user?.id) {
                setLoading(true);
                try {
                    // Refresh achievements when the page loads
                    await achievement.refreshAchievements();
                    
                    // Fetch profile data including achievements
                    const { data, error } = await supabase
                        .from("profiles")
                        .select("achievement")
                        .eq("id", user.id)
                        .single();
                    
                    if (error) {
                        console.error("Error fetching profile data:", error);
                    } else {
                        setUserAchievements(data?.achievement || []);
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
                    console.error("Error:", error);
                    toast.error("Failed to load achievements");
                } finally {
                    setLoading(false);
                }
            }
        }
        
        fetchAchievementData();
    }, [user, achievement]);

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
                // Fallback to category-based icons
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

    // New function to check if a specific tier is achieved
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

    const getAchievementDetails = (achievementId) => {
        const userAch = userAchievements.find(ach => ach.id === achievementId);
        if (!userAch) return null;
        
        const achievement = achievements.find(a => a.id === achievementId);
        if (!achievement) return null;
        
        // Get criteria type and currently viewed tier
        const criteriaType = achievement.criteria?.type;
        const viewedTier = viewTiers[achievementId] || userAch.currentTier || 'tier1';
        
        // Get target value based on viewed tier
        let targetValue;
        if (criteriaType === 'period') {
            targetValue = achievement.criteria.tiers?.[viewedTier]?.count || 0;
        } else {
            targetValue = achievement.criteria.tiers?.[viewedTier] || 0;
        }
        
        // Get current value from user achievement data
        const currentValue = userAch.currentValue || 0;
        
        // Format and return the appropriate progress message based on criteria type
        if (criteriaType === 'streak') {
            return `Current streak: ${currentValue} days (Target: ${targetValue})`;
        } else if (criteriaType === 'count') {
            return `Progress: ${currentValue} / ${targetValue}`;
        } else if (criteriaType === 'cumulative') {
            return `Total: ${currentValue} / ${targetValue}`;
        } else if (criteriaType === 'period') {
            const period = achievement.criteria?.tiers?.[viewedTier]?.period || 'day';
            return `${currentValue} / ${targetValue} in one ${period}`;
        }
        
        return `Progress: ${currentValue} / ${targetValue}`;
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
            progressPercent = Math.min(Math.round((userAch.currentValue || 0) / targetValue * 100), 100);
        }
        
        if (criteriaType === 'count' || criteriaType === 'cumulative') {
            return `${userAch.currentValue || 0} / ${targetValue} (${progressPercent}%)`;
        }
        
        return `${progressPercent}% complete`;
    };

    // Group achievements by category
    const groupedAchievements = achievements.reduce((acc, achievement) => {
        if (!acc[achievement.category]) {
            acc[achievement.category] = [];
        }
        acc[achievement.category].push(achievement);
        return acc;
    }, {});

    // Filter achievements based on selected filter
    const filteredAchievements = (categoryAchievements) => {
        if (filter === 'all') return categoryAchievements;
        if (filter === 'completed') return categoryAchievements.filter(a => hasUserAchieved(a.id));
        if (filter === 'in-progress') return categoryAchievements.filter(a => !hasUserAchieved(a.id) && getProgress(a.id) > 0);
        return categoryAchievements;
    };

    // Enhanced fixAchievementData function
    const fixAchievementData = async () => {
        if (!user?.id) return;
        
        setLoading(true);
        
        try {
            // Refresh achievements
            await achievement.refreshAchievements();
            toast.success("Achievement data refreshed successfully!");
            
            // Reload achievement data
            const achievementProgress = await achievement.getAchievementProgress();
            
            // Update the UI with the latest data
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
            
            // Update viewTiers with the next incomplete tier for each achievement
            const updatedViewTiers = {};
            achievementsData.forEach(achievement => {
                const userProgress = data?.achievement?.find(ua => ua.id === achievement.id);
                const currentTier = userProgress?.currentTier;
                const currentValue = userProgress?.currentValue || 0;
                
                // Get all available tiers for this achievement
                let tiers = [];
                if (achievement.criteria?.tiers) {
                    tiers = Object.keys(achievement.criteria.tiers).sort((a, b) => {
                        const numA = parseInt(a.replace('tier', ''));
                        const numB = parseInt(b.replace('tier', ''));
                        return numA - numB;
                    });
                } else if (achievement.name) {
                    tiers = Object.keys(achievement.name).sort((a, b) => {
                        const numA = parseInt(a.replace('tier', ''));
                        const numB = parseInt(b.replace('tier', ''));
                        return numA - numB;
                    });
                }
                
                if (!tiers.length) {
                    updatedViewTiers[achievement.id] = 'tier1';
                    return;
                }
                
                // If no tier achieved yet, show tier1
                if (!currentTier) {
                    updatedViewTiers[achievement.id] = 'tier1';
                    return;
                }
                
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
                updatedViewTiers[achievement.id] = nextIncompleteTier || highestTier;
            });
            
            setViewTiers(updatedViewTiers);
            
        } catch (error) {
            console.error("Error fixing achievement data:", error);
            toast.error("Failed to refresh achievement data");
        } finally {
            setLoading(false);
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
        <main className="min-h-screen bg-gray-50 pb-20">
            <Header />
            
            <div className="max-w-5xl mx-auto">
                <div className="bg-white rounded-xl shadow-lg overflow-hidden mb-8">
                    <div className="p-8">
                        <div className="flex items-center justify-between mb-8">
                            <div className="flex items-center">
                                <FaTrophy className="text-yellow-500 text-3xl mr-4" />
                                <h1 className="text-3xl font-bold text-gray-900">Achievement</h1>
                            </div>


                        </div>
                        
                        {/* Filter buttons */}
                        <div className="flex flex-wrap gap-2 mb-8">
                            <button 
                                onClick={() => setFilter('all')}
                                className={`px-4 py-2 rounded-full text-sm font-medium ${
                                    filter === 'all' 
                                        ? 'bg-blue-600 text-white' 
                                        : 'bg-gray-100 text-gray-700 hover:bg-gray-200'
                                }`}
                            >
                                All
                            </button>
                            <button 
                                onClick={() => setFilter('completed')}
                                className={`px-4 py-2 rounded-full text-sm font-medium ${
                                    filter === 'completed' 
                                        ? 'bg-green-600 text-white' 
                                        : 'bg-gray-100 text-gray-700 hover:bg-gray-200'
                                }`}
                            >
                                Completed
                            </button>
                            <button 
                                onClick={() => setFilter('in-progress')}
                                className={`px-4 py-2 rounded-full text-sm font-medium ${
                                    filter === 'in-progress' 
                                        ? 'bg-orange-600 text-white' 
                                        : 'bg-gray-100 text-gray-700 hover:bg-gray-200'
                                }`}
                            >
                                In Progress
                            </button>
                        </div>
                        
                        {/* Achievement categories */}
                        <div className="space-y-6">
                            {Object.keys(groupedAchievements).map(category => (
                                <div key={category} className="border border-gray-200 rounded-lg overflow-hidden">
                                    <button 
                                        className="w-full flex justify-between items-center p-5 bg-gray-50 hover:bg-gray-100 transition"
                                        onClick={() => setExpandedCategory(expandedCategory === category ? null : category)}
                                    >
                                        <div className="flex items-center">
                                            <div className="w-10 h-10 flex items-center justify-center rounded-full bg-gray-100">
                                                {getCategoryIcon(category)}
                                            </div>
                                            <h3 className="ml-4 text-xl font-semibold">{getCategoryName(category)}</h3>
                                        </div>
                                        {expandedCategory === category ? <FiChevronUp className="text-xl" /> : <FiChevronDown className="text-xl" />}
                                    </button>
                                    
                                    {expandedCategory === category && (
                                        <motion.div 
                                            initial={{ opacity: 0, height: 0 }}
                                            animate={{ opacity: 1, height: "auto" }}
                                            exit={{ opacity: 0, height: 0 }}
                                            transition={{ duration: 0.3 }}
                                            className="p-5 grid grid-cols-1 md:grid-cols-2 gap-6"
                                        >
                                            {filteredAchievements(groupedAchievements[category]).map(achievement => {
                                                const achieved = hasUserAchieved(achievement.id);
                                                const progress = getProgress(achievement.id);
                                                const details = getAchievementDetails(achievement.id);
                                                
                                                // Check if achievement has multiple tiers
                                                const hasTiers = (achievement.criteria?.tiers && 
                                                    Object.keys(achievement.criteria.tiers).length > 1) || 
                                                    (achievement.name && Object.keys(achievement.name).length > 1);
                                                
                                                // Get available tiers for this achievement
                                                const availableTiers = achievement.criteria?.tiers 
                                                    ? Object.keys(achievement.criteria.tiers) 
                                                    : Object.keys(achievement.name);
                                                
                                                // Get content for current tier view
                                                const { name, description, tier } = getTierContent(achievement);
                                                
                                                // Check if the currently viewed tier is achieved
                                                const currentTierAchieved = isTierAchieved(achievement.id, tier);
                                                
                                                return (
                                                    <motion.div 
                                                        key={achievement.id}
                                                        initial={{ opacity: 0, y: 20 }}
                                                        animate={{ opacity: 1, y: 0 }}
                                                        transition={{ duration: 0.3 }}
                                                        className={`relative p-6 border rounded-lg ${
                                                            currentTierAchieved 
                                                                ? 'border-green-300 bg-green-50' 
                                                                : progress > 0
                                                                    ? 'border-blue-200 bg-blue-50'
                                                                    : 'border-gray-200 bg-white'
                                                        }`}
                                                    >
                                                        <div className="flex items-start">
                                                            <div className={`flex-shrink-0 h-14 w-14 flex items-center justify-center rounded-full ${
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
                                                                    <h4 className="font-semibold text-lg text-gray-900">{name}</h4>
                                                                    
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
                                                                <p className="text-gray-600 mt-1">{description}</p>
                                                                
                                                                {details && (
                                                                    <p className="text-sm text-blue-600 mt-2 font-medium">{details}</p>
                                                                )}
                                                                
                                                                {!currentTierAchieved && progress === 0 && !hasTiers && (
                                                                    <div className="mt-4">
                                                                        <div className="w-full bg-gray-200 rounded-full h-3">
                                                                            <div 
                                                                                className={`h-3 rounded-full ${
                                                                                    progress > 75 ? 'bg-green-500' : 
                                                                                    progress > 50 ? 'bg-blue-500' : 
                                                                                    progress > 25 ? 'bg-yellow-500' : 
                                                                                    'bg-orange-500'
                                                                                }`}
                                                                                style={{ width: `${progress}%` }}
                                                                            ></div>
                                                                        </div>
                                                                        <div className="flex justify-between items-center mt-1">
                                                                            <p className="text-sm text-gray-600">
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
                                                            <div className="absolute top-4 right-4">
                                                                <FaMedal className="text-yellow-500 text-xl" />
                                                            </div>
                                                        )}
                                                        
                                                        {!currentTierAchieved && progress === 0 && !hasTiers && (
                                                            <div className="absolute top-4 right-4 text-gray-300">
                                                                <FiLock className="text-xl" />
                                                            </div>
                                                        )}
                                                        

                                                    </motion.div>
                                                );
                                            })}
                                        </motion.div>
                                    )}
                                </div>
                            ))}
                        </div>
                    </div>
                </div>
                
                {/* Achievement Stats */}
                <div className="bg-white rounded-xl shadow-lg overflow-hidden">
                    <div className="p-8">
                        <h2 className="text-2xl font-bold text-gray-900 mb-6">Achievement Statistics</h2>
                        
                        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                            <div className="bg-gradient-to-br from-blue-50 to-blue-100 p-6 rounded-xl border border-blue-200">
                                <div className="flex items-center mb-4">
                                    <FaChartLine className="text-blue-500 text-xl mr-3" />
                                    <h3 className="text-lg font-semibold text-gray-900">Completion Rate</h3>
                                </div>
                                {(() => {
                                    // Calculate total number of tiers across all achievements
                                    let totalTiers = 0;
                                    let completedTiers = 0;
                                    
                                    // Count all tiers and completed tiers
                                    achievements.forEach(achievement => {
                                        const tiers = achievement.criteria?.tiers 
                                            ? Object.keys(achievement.criteria.tiers) 
                                            : (achievement.name ? Object.keys(achievement.name) : []);
                                        
                                        totalTiers += tiers.length;
                                        
                                        // Count completed tiers for this achievement
                                        tiers.forEach(tier => {
                                            if (isTierAchieved(achievement.id, tier)) {
                                                completedTiers++;
                                            }
                                        });
                                    });
                                    
                                    const completionPercentage = totalTiers > 0 
                                        ? Math.round((completedTiers / totalTiers) * 100) 
                                        : 0;
                                        
                                    return (
                                        <>
                                            <p className="text-3xl font-bold text-blue-600">
                                                {completionPercentage}%
                                            </p>
                                            <p className="text-sm text-gray-600 mt-2">
                                                {completedTiers} of {totalTiers} achievement tiers
                                            </p>
                                        </>
                                    );
                                })()}
                            </div>
                            
                            <div className="bg-gradient-to-br from-green-50 to-green-100 p-6 rounded-xl border border-green-200">
                                <div className="flex items-center mb-4">
                                    <FiCheckCircle className="text-green-500 text-xl mr-3" />
                                    <h3 className="text-lg font-semibold text-gray-900">Recently Completed</h3>
                                </div>
                                {userAchievements.filter(a => a.completed).length > 0 ? (
                                    <div>
                                        <p className="text-lg font-semibold text-green-600">
                                            {achievements.find(a => a.id === userAchievements
                                                .filter(ua => ua.completed)
                                                .sort((a, b) => new Date(b.dateCompleted) - new Date(a.dateCompleted))[0]?.id)?.displayName || 'None'}
                                        </p>
                                        <p className="text-sm text-gray-600 mt-2">
                                            {userAchievements
                                                .filter(ua => ua.completed && ua.dateCompleted)
                                                .sort((a, b) => new Date(b.dateCompleted) - new Date(a.dateCompleted))[0]?.dateCompleted 
                                                ? new Date(userAchievements
                                                    .filter(ua => ua.completed && ua.dateCompleted)
                                                    .sort((a, b) => new Date(b.dateCompleted) - new Date(a.dateCompleted))[0]?.dateCompleted).toLocaleDateString() 
                                                : 'Unknown date'}
                                        </p>
                                    </div>
                                ) : (
                                    <p className="text-lg text-gray-500">No achievements completed yet</p>
                                )}
                            </div>
                            
                            <div className="bg-gradient-to-br from-purple-50 to-purple-100 p-6 rounded-xl border border-purple-200">
                                <div className="flex items-center mb-4">
                                    <FaFire className="text-purple-500 text-xl mr-3" />
                                    <h3 className="text-lg font-semibold text-gray-900">Current Streak</h3>
                                </div>
                                {userAchievements.find(a => a.currentValue !== undefined && achievements.find(ach => ach.id === a.id)?.criteria?.type === 'streak') ? (
                                    <div>
                                        <p className="text-3xl font-bold text-purple-600">
                                            {userAchievements.find(a => a.currentValue !== undefined && 
                                                achievements.find(ach => ach.id === a.id)?.criteria?.type === 'streak')?.currentValue || 0} days
                                        </p>
                                        <p className="text-sm text-gray-600 mt-2">
                                            Keep up the good work!
                                        </p>
                                    </div>
                                ) : (
                                    <p className="text-lg text-gray-500">No active streak</p>
                                )}
                            </div>
                        </div>
                    </div>
                </div>
            </div>
        </main>
    );
} 