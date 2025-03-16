"use client"
import { useState, useEffect, useRef } from "react";
import { useRouter } from 'next/navigation';
import { timerState, useTimerContext } from "../../contexts/TimerContext";
import Header from "../Header";
import { supabase } from "../../utils/supabase/client";
import PomodoroStreak from "./PomodoroStreak";
import StreakCelebration from "./StreakCelebration";
import { trackPomodoroAchievements, trackDailyStudyStreak } from "../../utils/achievementTracker";
import { useAchievement } from '../AchievementService';
import { addXP, XP_ACTIONS, isFirstStudySessionOfDay } from '../../utils/xpTracker';
import toast from "react-hot-toast";

// Add a ref to track notifications outside the component state
const notificationSentRef = {
    lastNotificationTime: 0
};

const PomodoroTimer = ({ 
  initiallyMinimized = true, 
  onStart, 
  startOnSession = false,
  inline = false 
}) => {
    const router = useRouter();
    const timerContext = useTimerContext();
    const [mounted, setMounted] = useState(false);
    const [isMinimized, setIsMinimized] = useState(initiallyMinimized);
    const updatingRef = useRef(false);
    const [transitionState, setTransitionState] = useState('normal'); // 'normal', 'transitioning', 'minimized'
    const [isMobile, setIsMobile] = useState(false);
    const [user, setUser] = useState(null);
    const [pomodoroSessions, setPomodoroSessions] = useState({});
    const [streak, setStreak] = useState(0);
    const [showCelebration, setShowCelebration] = useState(false);
    const [previousStreak, setPreviousStreak] = useState(0);
    const { refreshAchievements } = useAchievement();

    useEffect(() => {
        const getUser = async () => {
            const { data: { user } } = await supabase.auth.getUser();
            setUser(user);
        };
        getUser();
    }, []);

    useEffect(() => {
        setMounted(true);
        
        // Check if device is mobile based on screen width
        const checkMobile = () => {
            setIsMobile(window.innerWidth < 768); // Standard breakpoint for medium devices
        };
        
        // Initial check
        checkMobile();
        
        // Add resize listener
        window.addEventListener('resize', checkMobile);
        
        // Clean up
        return () => window.removeEventListener('resize', checkMobile);
    }, []);

    const [workTime, setWorkTime] = useState(() => {
        if (typeof window !== 'undefined') {
            const stored = localStorage.getItem('work_time');
            return stored ? parseInt(stored, 10) : 25 * 60;
        }
        return 25 * 60;
    });
    const [breakTime, setBreakTime] = useState(() => {
        if (typeof window !== 'undefined') {
            const stored = localStorage.getItem('rest_time');
            return stored ? parseInt(stored, 10) : 5 * 60;
        }
        return 5 * 60;
    });
    
    const [localTimeLeft, setLocalTimeLeft] = useState(workTime);
    
    // Get values from context if available
    const timeLeft = timerContext?.timeLeft ?? localTimeLeft;
    const isRunning = timerContext?.isActive ?? false;
    const isWorkSession = timerContext?.isWorkSession ?? true;
    
    // Sync with context when it changes, but only if we're not updating
    useEffect(() => {
        if (timerContext && !updatingRef.current) {
            setLocalTimeLeft(timerContext.timeLeft);
        }
    }, [timerContext?.timeLeft]);

    // Start timer automatically if requested
    useEffect(() => {
        if (startOnSession && !initiallyMinimized && !isRunning && mounted) {
            handleStart();
        }
    }, [startOnSession, initiallyMinimized, isRunning, mounted]);

    // Handle session switching when timer reaches zero
    useEffect(() => {
        if (timeLeft === 0 && isRunning) {
            const nextSessionTime = isWorkSession ? breakTime : workTime;
            
            if (timerContext) {
                updatingRef.current = true;
                timerContext.setIsWorkSession(!isWorkSession);
                timerContext.setTimeLeft(nextSessionTime);
                setTimeout(() => {
                    updatingRef.current = false;
                }, 0);
            } else {
                setLocalTimeLeft(nextSessionTime);
            }
            
            // Record completed work session
            if (isWorkSession) {
                recordPomodoroSession();
                // Note: We removed the streak celebration trigger here as we only want it
                // to show after the first session of the day in recordPomodoroSession()
            }
            
            // Replace browser notification with toast
            const now = Date.now();
            if (now - notificationSentRef.lastNotificationTime > 2000) {
                if (isWorkSession) {
                    toast.success('Break Time!', {
                        icon: '⏱️',
                        duration: 4000,
                    });
                } else {
                    toast('Back to Work!', {
                        icon: '💪',
                        duration: 4000,
                    });
                }
                notificationSentRef.lastNotificationTime = now;
            }
        }
    }, [timeLeft, isWorkSession, workTime, breakTime, isRunning]);

    // Trigger transition animation when timer starts
    useEffect(() => {
        if (isRunning && inline && transitionState === 'normal') {
            setTransitionState('transitioning');
            setTimeout(() => {
                setTransitionState('minimized');
            }, 500); // Match this with CSS transition duration
        } else if (!isRunning && inline && transitionState === 'minimized') {
            setTransitionState('transitioning');
            setTimeout(() => {
                setTransitionState('normal');
            }, 500);
        }
    }, [isRunning, inline, transitionState]);

    // Replace browser notification permission request with toast
    useEffect(() => {
        // No need to request notification permissions anymore
    }, []);

    useEffect(() => {
        const fetchPomodoroSessions = async () => {
            if (!user) return;
            
            try {
                const { data, error } = await supabase
                    .from('profiles')
                    .select('pomodoro_sessions')
                    .eq('id', user.id)
                    .single();
                
                if (error) throw error;
                setPomodoroSessions(data?.pomodoro_sessions || {});
            } catch (error) {
                console.error('Error fetching pomodoro sessions:', error);
            }
        };

        fetchPomodoroSessions();
    }, [user]);

    // Calculate streak whenever pomodoroSessions changes
    useEffect(() => {
        calculateStreak();
    }, [pomodoroSessions]);

    // Add a useEffect to log when showCelebration changes
    useEffect(() => {
        if (showCelebration) {
            console.log("showCelebration set to true with streak:", streak);
        } else {
            console.log("showCelebration set to false");
        }
    }, [showCelebration, streak]);

    const calculateStreak = () => {
        if (!pomodoroSessions) return;

        const today = new Date();
        let currentStreak = 0;
        let date = new Date();

        // Start counting from today backwards
        while (true) {
            const dateStr = date.toISOString().split('T')[0];
            if (pomodoroSessions[dateStr]) {
                currentStreak++;
                date.setDate(date.getDate() - 1);
            } else {
                break;
            }
        }
        
        // Only update if streak has changed
        if (currentStreak !== streak) {
            console.log("Updating streak from", streak, "to", currentStreak);
            setPreviousStreak(streak);
            setStreak(currentStreak);
        }
        
        return currentStreak;
    };

    const adjustTime = (type, amount) => {
        const newTime = type === "work" 
            ? Math.max(60, workTime + amount)
            : Math.max(60, breakTime + amount);
            
        if (type === "work") {
            setWorkTime(newTime);
            localStorage.setItem('work_time', newTime);
            if (isWorkSession && !isRunning) {
                if (timerContext) {
                    updatingRef.current = true;
                    timerContext.setTimeLeft(newTime);
                    setTimeout(() => {
                        updatingRef.current = false;
                    }, 0);
                } else {
                    setLocalTimeLeft(newTime);
                }
            }
        } else {
            setBreakTime(newTime);
            localStorage.setItem('rest_time', newTime);
            if (!isWorkSession && !isRunning) {
                if (timerContext) {
                    updatingRef.current = true;
                    timerContext.setTimeLeft(newTime);
                    setTimeout(() => {
                        updatingRef.current = false;
                    }, 0);
                } else {
                    setLocalTimeLeft(newTime);
                }
            }
        }
    };

    const handleStart = () => {
        if (timerContext) {
            timerContext.setIsActive(true);
        }
        setIsMinimized(true);
        if (onStart) {
            onStart();
        }
    };

    const handlePause = () => {
        if (timerContext) {
            timerContext.setIsActive(false);
        }
    };

    const handleReset = () => {
        const resetTime = isWorkSession ? workTime : breakTime;
        if (timerContext) {
            updatingRef.current = true;
            timerContext.setTimeLeft(resetTime);
            setTimeout(() => {
                updatingRef.current = false;
            }, 0);
        } else {
            setLocalTimeLeft(resetTime);
        }
    };

    const handleSkip = () => {
        const nextSessionTime = isWorkSession ? breakTime : workTime;
        if (timerContext) {
            updatingRef.current = true;
            timerContext.setIsWorkSession(!isWorkSession);
            timerContext.setTimeLeft(nextSessionTime);
            setTimeout(() => {
                updatingRef.current = false;
            }, 0);
        } else {
            setLocalTimeLeft(nextSessionTime);
        }
        // Record completed work session if skipping from work to break
        if (isWorkSession) {
            recordPomodoroSession();
            
            // Replace browser notification with toast in the skip function
            const now = Date.now();
            if (now - notificationSentRef.lastNotificationTime > 2000) {
                toast.success('Break Time!', {
                    icon: '⏱️',
                    duration: 4000,
                });
                notificationSentRef.lastNotificationTime = now;
            }
        }
    };

    const recordPomodoroSession = async () => {
        if (!user?.id) {
            console.log('No user ID available, cannot record session');
            return;
        }
        
        try {
            const today = new Date().toISOString().split('T')[0]; // YYYY-MM-DD
            const now = new Date();
            const hour = now.getHours();
            
            // Determine time of day for achievements
            let timeOfDay = 'afternoon';
            if (hour < 12) timeOfDay = 'morning';
            if (hour >= 18) timeOfDay = 'evening';
            
            // Get current sessions or initialize
            const { data, error } = await supabase
                .from('profiles')
                .select('pomodoro_sessions')
                .eq('id', user.id)
                .single();
                
            if (error) {
                console.error('Error fetching pomodoro sessions:', error);
                throw error;
            }
            
            // Initialize the sessions object if it doesn't exist
            const sessions = data?.pomodoro_sessions || {};
            
            // Ensure the sessions object has the correct structure
            if (!sessions[today]) {
                sessions[today] = {
                    count: 0,
                    minutes: 0,
                    periods: []
                };
            }
            
            // Ensure the periods array exists
            if (!Array.isArray(sessions[today].periods)) {
                sessions[today].periods = [];
            }
            
            // Convert workTime (which is in seconds) to minutes
            const sessionTimeInMinutes = Math.floor(workTime / 60);
            
            // Check if this is the first session of the day
            const isFirstSession = sessions[today].count === 0;
            
            // Update session data
            sessions[today].count = (sessions[today].count || 0) + 1;
            sessions[today].minutes = (sessions[today].minutes || 0) + sessionTimeInMinutes;
            
            // Create the new period entry
            const newPeriod = {
                time: now.toISOString(),
                minutes: sessionTimeInMinutes,
                completed: true,
                completedWithoutPause: true
            };
            
            // Add the new period
            sessions[today].periods.push(newPeriod);
            
            console.log(`Recording pomodoro session for user ${user.id}:`, {
                sessionNumber: sessions[today].count,
                minutes: sessionTimeInMinutes,
                totalMinutes: sessions[today].minutes,
                periodsCount: sessions[today].periods.length
            });
            
            // Update in database
            const { error: updateError } = await supabase
                .from('profiles')
                .update({ pomodoro_sessions: sessions })
                .eq('id', user.id);
                
            if (updateError) {
                console.error('Error updating pomodoro sessions:', updateError);
                throw updateError;
            }
            
            console.log("Pomodoro session recorded successfully");
            
            // Get today's session count
            const todaySessionCount = sessions[today].count;
            
            // Track pomodoro-related achievements
            await trackPomodoroAchievements(
                user.id,
                todaySessionCount,
                sessionTimeInMinutes,
                true,
                timeOfDay
            );
            
            console.log("About to award XP for session completion");
            
            // Award XP for completing a study session
            let xpResult;
            
            try {
                if (isFirstSession) {
                    console.log("Awarding XP for first study session of the day");
                    xpResult = await addXP(user.id, 'FIRST_STUDY_SESSION', {
                        sessionCount: todaySessionCount,
                        minutes: sessionTimeInMinutes,
                        timeOfDay
                    });
                    
                    // Show streak celebration ONLY after the first session of the day
                    const currentStreak = calculateStreak();
                    console.log("Showing streak celebration with streak:", currentStreak);
                    setShowCelebration(true);
                } else {
                    console.log("Awarding XP for additional study session");
                    xpResult = await addXP(user.id, 'ADDITIONAL_STUDY_SESSION', {
                        sessionCount: todaySessionCount,
                        minutes: sessionTimeInMinutes,
                        timeOfDay
                    });
                }
                
                if (xpResult) {
                    console.log('Successfully awarded XP:', {
                        newXP: xpResult.xp,
                        gained: xpResult.xpGained,
                        historyLength: xpResult.xpHistory?.length
                    });
                    
                    // Verify the XP was recorded
                    const { data: verifyData, error: verifyError } = await supabase
                        .from('profiles')
                        .select('xp, xp_history')
                        .eq('id', user.id)
                        .single();
                        
                    if (verifyError) {
                        console.error('Error verifying XP update:', verifyError);
                    } else {
                        console.log('Verified XP data:', {
                            currentXP: verifyData.xp,
                            historyLength: verifyData.xp_history?.length
                        });
                    }
                } else {
                    console.error('Failed to award XP for session completion');
                }
            } catch (xpError) {
                console.error('Error awarding XP:', xpError);
            }
            
            // Refresh achievements after tracking
            await refreshAchievements();
            
            // Remove this fallback - we only want to show the celebration for the first session
            // if (!isFirstSession) {
            //    console.log("Showing streak celebration for non-first session with streak:", streak);
            //    setShowCelebration(true);
            // }
            
        } catch (error) {
            console.error('Error recording pomodoro session:', error);
        }
    };

    // Don't show the timer on the login page or on mobile devices
    if (typeof window !== 'undefined' && (window.location.pathname === '/login' || isMobile)) {
        return null;
    }

    // Determine what to render based on state
    if (!mounted) return null;

    // Add StreakCelebration component outside of conditional rendering
    const streakCelebrationComponent = (
        <StreakCelebration 
            streak={streak} 
            show={showCelebration} 
            onAnimationComplete={() => setShowCelebration(false)} 
        />
    );

    // For the Learning Session page with inline timer
    if (inline) {
        // If timer is running and we've completed transition, don't show inline
        if (isRunning && transitionState === 'minimized') {
            return streakCelebrationComponent;
        }

        // Show the inline timer (this will also handle transition state)
        return (
            <>
                {streakCelebrationComponent}
                <div className={`w-full mb-6 transition-all duration-500 ease-in-out hidden md:block ${
                    transitionState === 'transitioning' ? 
                    'opacity-0 transform scale-75 translate-x-full' : 
                    'opacity-100 transform scale-100'
                }`}>
                    <div className="text-black rounded-lg shadow-lg p-6 transition-all duration-300 border  flex justify-around items-center">                    
                        <div className="space-y-4 mb-6">
                            {["work", "break"].map((type) => (
                                <div key={type} className="flex items-center justify-between">
                                    <span className="text-sm font-medium ">
                                        {type === "work" ? "Work" : "Break"}: {Math.floor((type === "work" ? workTime : breakTime) / 60)} min
                                    </span>
                                    <div className="flex space-x-2">
                                        <button
                                            onClick={() => adjustTime(type, -60)}
                                            className="w-8 h-8 flex items-center justify-center text-black rounded-full hover:bg-gray-300 dark:hover:bg-gray-600 focus:outline-none transition"
                                        >
                                            -
                                        </button>
                                        <button
                                            onClick={() => adjustTime(type, 60)}
                                            className="w-8 h-8 flex items-center justify-center rounded-full hover:bg-gray-300 focus:outline-none transition"
                                        >
                                            +
                                        </button>
                                    </div>
                                </div>
                            ))}
                        </div>

                        <div className="font-mono text-center text-5xl mb-6 ">
                            {String(Math.floor(timeLeft / 60)).padStart(2, "0")}:
                            {String(timeLeft % 60).padStart(2, "0")}
                        </div>
                        
                        <div className="flex flex-col justify-center space-y-4">
                            <button
                                onClick={handleStart}
                                className="px-6 py-2 bg-blue-600 text-white rounded-md hover:bg-blue-700 transition font-medium"
                            >
                                Start {isWorkSession ? "Work" : "Break"} Session
                            </button>
                            <button
                                onClick={handleReset}
                                className="px-6 py-2 border border-gray-300 dark:border-gray-600 rounded-md hover:bg-gray-100 dark:hover:bg-gray-700 transition"
                            >
                                Reset
                            </button>
                        </div>
                    </div>
                </div>
            </>
        );
    }

    // For the minimized floating timer (only show if running or not inline)
    if (isRunning || !inline) {
        return (
            <>
                {streakCelebrationComponent}
                
                <div className={`fixed bottom-4 right-4 z-50 transition-all duration-500 ease-in-out text-black hidden md:block ${
                    inline && transitionState === 'transitioning' ? 
                    'opacity-0 transform scale-150 -translate-y-16' : 
                    'opacity-100 transform scale-100'
                }`}>
                    <div className={`rounded-lg shadow-lg transition-all duration-300 ${
                        isMinimized ? 'w-[130px]' : 'w-[400px]'
                    }`}>
                        {/* Minimized View */}
                        <div 
                            className="flex items-center justify-between p-3 cursor-pointer"
                            onClick={() => setIsMinimized(!isMinimized)}
                        >
                            <div className="flex items-center space-x-2">
                                <div className={`w-2 h-2 rounded-full ${isRunning ? 'bg-green-500' : 'bg-gray-400'}`} />
                                <span className="font-mono text-[1.5rem] ">
                                    {String(Math.floor(timeLeft / 60)).padStart(2, "0")}:
                                    {String(timeLeft % 60).padStart(2, "0")}
                                </span>
                            </div>
                            <div className="flex items-center space-x-2">

                                <button 
                                    onClick={(e) => {
                                        e.stopPropagation();
                                        if (!isRunning) {
                                            handleStart();
                                        } else {
                                            handlePause();
                                        }
                                    }}
                                    className="text-gray-500 hover:text-gray-700 dark:text-gray-300 dark:hover:text-white"
                                >
                                    {isRunning ? '⏸️' : '▶️'}
                                </button>
                            </div>
                        </div>

                        {/* Expanded View */}
                        {!isMinimized && (
                            <div className="p-4 border-t border-gray-200 dark:border-gray-700">
                                <div className="flex justify-between items-center mb-6">
                                    <h1 className="text-2xl font-bold">
                                        {isWorkSession ? "Work Session" : "Break Session"}
                                    </h1>
                                    {user && <PomodoroStreak streak={streak} />}
                                </div>
                                
                                <div className="space-y-4">
                                    {["work", "break"].map((type) => (
                                        <div key={type} className="flex items-center justify-between">
                                            <span className="text-sm font-medium">
                                                {type === "work" ? "Work" : "Break"}: {Math.floor((type === "work" ? workTime : breakTime) / 60)} min
                                            </span>
                                            <div className="flex space-x-2">
                                                <button
                                                    onClick={() => adjustTime(type, -60)}
                                                    className="w-6 h-6 flex items-center justify-center rounded-full hover:bg-gray-300 dark:hover:bg-gray-600 focus:outline-none transition"
                                                >
                                                    -
                                                </button>
                                                <button
                                                    onClick={() => adjustTime(type, 60)}
                                                    className="w-6 h-6 flex items-center justify-center rounded-full hover:bg-gray-300 dark:hover:bg-gray-600 focus:outline-none transition"
                                                >
                                                    +
                                                </button>
                                            </div>
                                        </div>
                                    ))}
                                </div>

                                <div className="mt-4 flex  justify-end space-x-2">
                                    <button
                                        onClick={handleReset}
                                        className="px-3 py-1 text-sm border border-gray-300 dark:border-gray-600 rounded-full hover:bg-gray-100 dark:hover:bg-gray-700 transition"
                                    >
                                        Reset
                                    </button>
                                    <button
                                        onClick={handleSkip}
                                        className="px-3 py-1 text-sm bg-blue-600 text-white rounded-full hover:bg-blue-700 transition"
                                    >
                                        Skip to {isWorkSession ? 'Break' : 'Work'}
                                    </button>
                                </div>
                            </div>
                        )}
                    </div>
                </div>
            </>
        );
    }

    // If none of the conditions match, still render the streak celebration
    return streakCelebrationComponent;
};

export default PomodoroTimer; 