"use client";

import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { supabase } from '../utils/supabase/client';
import { useUser } from '../contexts/UserContext';
import { useAchievement } from '../components/AchievementService';
import { FiAward, FiChevronDown, FiChevronUp, FiLock, FiSync, FiCheckCircle, FiCalendar } from 'react-icons/fi';
import { FaTrophy, FaMedal, FaFire, FaBook, FaClock, FaBrain, FaBolt, FaChartLine, FaGraduationCap, FaUsers, FaFlask, FaStar } from 'react-icons/fa';
import { motion } from 'framer-motion';
import Header from "../components/Header";
import toast from "react-hot-toast";

export default function AchievementsPage() {
    const router = useRouter();
    const { user } = useUser();
    const { refreshAchievements } = useAchievement();
    const [loading, setLoading] = useState(true);
    const [achievements, setAchievements] = useState([]);
    const [userAchievements, setUserAchievements] = useState([]);
    const [expandedCategory, setExpandedCategory] = useState("study_consistency");
    const [filter, setFilter] = useState('all'); // 'all', 'completed', 'in-progress'

    useEffect(() => {
        async function fetchAchievementData() {
            if (user?.id) {
                setLoading(true);
                try {
                    // Refresh achievements when the page loads
                    await refreshAchievements();
                    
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
                        setAchievements(achievementsData || []);
                    }
                } catch (error) {
                    console.error("Error:", error);
                } finally {
                    setLoading(false);
                }
            }
        }
        
        fetchAchievementData();
    }, [user, refreshAchievements]);

    const getAchievementIcon = (icon, category) => {
        if (icon) return <span className="text-2xl">{icon}</span>;
        
        switch (category) {
            case 'study_consistency':
                return <FaFire className="text-orange-500" />;
            case 'pomodoro_timer':
                return <FaClock className="text-blue-500" />;
            case 'flashcard_mastery':
                return <FaBrain className="text-purple-500" />;
            default:
                return <FiAward className="text-gray-500" />;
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
            default:
                return 'Other Achievements';
        }
    };

    const hasUserAchieved = (achievementId) => {
        const userAch = userAchievements.find(ach => ach.id === achievementId);
        
        // Consider an achievement completed if it's explicitly marked as completed
        // or if the current streak equals or exceeds the required streak
        if (userAch) {
            if (userAch.completed) {
                return true;
            }
            
            // For streak achievements, check the streak values
            if (userAch.currentStreak !== undefined && userAch.requiredStreak !== undefined) {
                return userAch.currentStreak >= userAch.requiredStreak;
            }
        }
        
        return false;
    };

    const getProgress = (achievementId) => {
        const userAch = userAchievements.find(ach => ach.id === achievementId);
        
        if (!userAch) return 0;
        
        // If the achievement has explicit progress, use that
        if (userAch.progress !== undefined) {
            return userAch.progress;
        }
        
        // For streak achievements, calculate progress based on current vs required streak
        if (userAch.currentStreak !== undefined && userAch.requiredStreak !== undefined) {
            if (userAch.currentStreak >= userAch.requiredStreak) {
                return 100;
            } else {
                // Calculate precise percentage with 2 decimal places
                const rawProgress = (userAch.currentStreak / userAch.requiredStreak) * 100;
                return Math.min(Math.round(rawProgress * 100) / 100, 99.99);
            }
        }
        
        return 0;
    };

    const getAchievementDetails = (achievementId) => {
        const userAch = userAchievements.find(ach => ach.id === achievementId);
        if (!userAch) return null;
        
        // Return different details based on achievement type
        if (userAch.streak) {
            return `Current streak: ${userAch.streak} days`;
        } else if (userAch.currentStreak) {
            return `Current streak: ${userAch.currentStreak} days`;
        } else if (userAch.earlySessionsCount) {
            return `Early sessions: ${userAch.earlySessionsCount}/5`;
        } else if (userAch.nightSessionsCount) {
            return `Night sessions: ${userAch.nightSessionsCount}/5`;
        } else if (userAch.perfectScoreCount) {
            return `Perfect scores: ${userAch.perfectScoreCount}/3`;
        }
        
        return null;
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
            // Get all streak achievements
            const { data: streakAchievements, error: streakError } = await supabase
                .from('achievements')
                .select('*')
                .eq('category', 'study_consistency');
                
            if (streakError) throw streakError;
            
            // Get current user achievements
            const { data: profile, error: profileError } = await supabase
                .from('profiles')
                .select('achievement, pomodoro_sessions')
                .eq('id', user.id)
                .single();
                
            if (profileError) throw profileError;
            
            const userAchs = profile?.achievement || [];
            const pomodoroSessions = profile?.pomodoro_sessions || {};
            
            // Calculate actual streak from pomodoro sessions
            let streak = 0;
            let currentDate = new Date();
            
            // Count days with pomodoro sessions
            while (true) {
                const dateStr = currentDate.toISOString().split('T')[0];
                if (pomodoroSessions[dateStr]) {
                    streak++;
                    currentDate.setDate(currentDate.getDate() - 1);
                } else {
                    break;
                }
            }
            
            // Fix each streak achievement
            let updatedUserAchievements = [...userAchs];
            let hasChanges = false;
            let changedAchievements = [];
            
            for (const achievement of streakAchievements) {
                const requiredStreak = achievement.criteria?.streak_days || 0;
                const achievementIndex = updatedUserAchievements.findIndex(a => a.id === achievement.id);
                
                if (achievementIndex >= 0) {
                    // Achievement exists, update it with correct data
                    const isCompleted = streak >= requiredStreak;
                    
                    // Calculate precise percentage with 2 decimal places
                    const rawProgress = (streak / requiredStreak) * 100;
                    const progress = isCompleted ? 100 : Math.min(Math.round(rawProgress * 100) / 100, 99.99);
                    
                    const currentProgress = updatedUserAchievements[achievementIndex].progress;
                    const currentCompleted = updatedUserAchievements[achievementIndex].completed;
                    
                    if (Math.abs(currentProgress - progress) > 0.1 || currentCompleted !== isCompleted) {
                        hasChanges = true;
                        changedAchievements.push({
                            name: achievement.name,
                            oldProgress: currentProgress,
                            newProgress: progress,
                            oldCompleted: currentCompleted,
                            newCompleted: isCompleted
                        });
                        
                        updatedUserAchievements[achievementIndex] = {
                            ...updatedUserAchievements[achievementIndex],
                            progress,
                            completed: isCompleted,
                            currentStreak: streak,
                            requiredStreak,
                            lastUpdated: new Date().toISOString()
                        };
                    }
                }
            }
            
            // Update profile if changes were made
            if (hasChanges) {
                const { error: updateError } = await supabase
                    .from('profiles')
                    .update({ achievement: updatedUserAchievements })
                    .eq('id', user.id);
                    
                if (updateError) throw updateError;
                
                // Update local state
                setUserAchievements(updatedUserAchievements);
                
                // Show success notification with toast instead
                toast.success(`Updated ${changedAchievements.length} achievement(s) based on your current streak of ${streak} day(s).`, {
                    duration: 5000,
                });
                
                // Display detailed information in an additional toast if needed
                if (changedAchievements.length > 0) {
                    const detailsMessage = changedAchievements.map(detail => 
                        `${detail.name}: ${detail.oldProgress}% → ${detail.newProgress}%${detail.newCompleted ? ' (Now completed!)' : ''}`
                    ).join('\n');
                    
                    toast(detailsMessage, {
                        duration: 7000,
                        style: {
                            maxWidth: '500px',
                            padding: '16px',
                        },
                    });
                }
            } else {
                toast(`No updates needed. Your achievement progress is already accurate based on your current streak of ${streak} day(s).`, {
                    icon: '📊',
                    duration: 4000,
                });
            }
            
        } catch (error) {
            console.error("Error fixing achievement data:", error);
            toast.error(`Error updating achievements: ${error.message || 'Unknown error'}`, {
                duration: 5000,
            });
        } finally {
            setLoading(false);
        }
    };

    // Add a function to format the progress display for streak achievements
    const formatProgressDisplay = (achievementId) => {
        const userAch = userAchievements.find(ach => ach.id === achievementId);
        
        if (!userAch) return null;
        
        // For streak achievements, show current/required format
        if (userAch.currentStreak !== undefined && userAch.requiredStreak !== undefined) {
            return `${userAch.currentStreak}/${userAch.requiredStreak} days`;
        }
        
        // For other achievements with progress
        if (userAch.progress !== undefined) {
            return `${userAch.progress}%`;
        }
        
        return null;
    };

    if (loading) {
        return (
            <div className="flex items-center justify-center min-h-screen bg-gray-50">
                <div className="w-16 h-16 border-4 border-blue-500 border-t-transparent rounded-full animate-spin"></div>
            </div>
        );
    }

    return (
        <main className="min-h-screen bg-gray-50 py-12 px-4 sm:px-6 lg:px-8">
            <Header />
            <div className="max-w-5xl mx-auto">
                <div className="bg-white rounded-xl shadow-lg overflow-hidden mb-8">
                    <div className="p-8">
                        <div className="flex items-center justify-between mb-8">
                            <div className="flex items-center">
                                <FaTrophy className="text-yellow-500 text-3xl mr-4" />
                                <h1 className="text-3xl font-bold text-gray-900">Your Achievements</h1>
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
                                                
                                                return (
                                                    <motion.div 
                                                        key={achievement.id}
                                                        initial={{ opacity: 0, y: 20 }}
                                                        animate={{ opacity: 1, y: 0 }}
                                                        transition={{ duration: 0.3 }}
                                                        className={`relative p-6 border rounded-lg ${
                                                            achieved 
                                                                ? 'border-green-300 bg-green-50' 
                                                                : progress > 0
                                                                    ? 'border-blue-200 bg-blue-50'
                                                                    : 'border-gray-200 bg-white'
                                                        }`}
                                                    >
                                                        <div className="flex items-start">
                                                            <div className={`flex-shrink-0 h-14 w-14 flex items-center justify-center rounded-full ${
                                                                achieved 
                                                                    ? 'bg-green-100 text-green-600' 
                                                                    : progress > 0
                                                                        ? 'bg-blue-100 text-blue-600'
                                                                        : 'bg-gray-100 text-gray-400'
                                                            }`}>
                                                                {getAchievementIcon(achievement.icon, achievement.category)}
                                                            </div>
                                                            <div className="ml-4 flex-1">
                                                                <h4 className="font-semibold text-lg text-gray-900">{achievement.name}</h4>
                                                                <p className="text-gray-600 mt-1">{achievement.description}</p>
                                                                
                                                                {details && (
                                                                    <p className="text-sm text-blue-600 mt-2 font-medium">{details}</p>
                                                                )}
                                                                
                                                                {!achieved && (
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
                                                                        <p className="text-sm text-gray-600 mt-1">
                                                                            {formatProgressDisplay(achievement.id) || `${progress}% complete`}
                                                                        </p>
                                                                    </div>
                                                                )}
                                                            </div>
                                                        </div>
                                                        
                                                        {achieved && (
                                                            <div className="absolute top-4 right-4">
                                                                <FaMedal className="text-yellow-500 text-xl" />
                                                            </div>
                                                        )}
                                                        
                                                        {!achieved && progress === 0 && (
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
                        <div className="flex items-center mb-6">
                            <FaChartLine className="text-purple-500 text-2xl mr-3" />
                            <h2 className="text-2xl font-bold text-gray-900">Achievement Stats</h2>
                        </div>
                        
                        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                            <div className="bg-blue-50 rounded-lg p-6 text-center">
                                <div className="text-4xl font-bold text-blue-600 mb-2">
                                    {userAchievements.filter(a => a.completed).length}
                                </div>
                                <div className="text-gray-700">Achievements Completed</div>
                            </div>
                            
                            <div className="bg-green-50 rounded-lg p-6 text-center">
                                <div className="text-4xl font-bold text-green-600 mb-2">
                                    {Math.round((userAchievements.filter(a => a.completed).length / achievements.length) * 100)}%
                                </div>
                                <div className="text-gray-700">Completion Rate</div>
                            </div>
                            
                            <div className="bg-orange-50 rounded-lg p-6 text-center">
                                <div className="text-4xl font-bold text-orange-600 mb-2">
                                    {userAchievements.filter(a => !a.completed && a.progress > 0).length}
                                </div>
                                <div className="text-gray-700">In Progress</div>
                            </div>
                        </div>
                    </div>
                </div>
            </div>
        </main>
    );
} 