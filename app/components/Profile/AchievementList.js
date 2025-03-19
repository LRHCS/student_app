"use client";

import { useState } from "react";
import { FiChevronDown, FiChevronUp, FiChevronLeft, FiChevronRight, FiLock, FiAward, FiClock, FiCalendar, FiTarget } from "react-icons/fi";
import { FaTrophy, FaFire, FaBook, FaClock, FaBrain, FaBolt, FaUsers, FaMedal, FaStar } from "react-icons/fa";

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

// Icon helpers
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

export default function AchievementList({ groupedAchievements, userAchievements, xpProgress }) {
    const [expandedCategory, setExpandedCategory] = useState("study_consistency");
    const [viewTiers, setViewTiers] = useState({});
    const [achievementNotification, setAchievementNotification] = useState(null);

    // Helper functions for achievements
    const hasUserAchieved = (achievementId) => {
        const userAch = userAchievements.find(ach => ach.id === achievementId);
        return userAch?.completed || false;
    };

    // Function to check if a specific tier is achieved
    const isTierAchieved = (achievementId, tier) => {
        const userAch = userAchievements.find(ach => ach.id === achievementId);
        if (!userAch || !userAch.currentValue) return false;
        
        const achievement = findAchievement(achievementId);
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
        
        const achievement = findAchievement(achievementId);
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

    // Function to find an achievement by its ID from any category
    const findAchievement = (achievementId) => {
        for (const category in groupedAchievements) {
            const found = groupedAchievements[category].find(a => a.id === achievementId);
            if (found) return found;
        }
        return null;
    };

    // Function to toggle between tiers
    const toggleTier = (achievementId, direction) => {
        const achievement = findAchievement(achievementId);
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

    return (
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
                            XP: {xpProgress.xpInCurrentLevel}/{xpProgress.xpRequiredForNextLevel}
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
                                aria-expanded={expandedCategory === category}
                                aria-controls={`category-${category}`}
                            >
                                <div className="flex items-center">
                                    {getCategoryIcon(category)}
                                    <h3 className="ml-3 text-lg font-semibold">{getCategoryName(category)}</h3>
                                </div>
                                {expandedCategory === category ? <FiChevronUp /> : <FiChevronDown />}
                            </button>
                            
                            {expandedCategory === category && (
                                <div id={`category-${category}`} className="p-4 grid grid-cols-1 md:grid-cols-2 gap-4">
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
    );
} 