"use client"
import { useState, useEffect, useRef } from "react";
import { useRouter } from 'next/navigation';
import { timerState, useTimerContext } from "../contexts/TimerContext";
import Header from "./Header";
import { supabase } from "../utils/supabase/client";
import PomodoroStreak from "./PomodoroStreak";
import StreakCelebration from "./StreakCelebration";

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
            }
            
            // Play sound or show notification when timer ends
            new Audio('/notification.mp3').play().catch(e => console.log('Audio failed to play:', e));
            if (Notification.permission === 'granted') {
                new Notification(isWorkSession ? 'Break Time!' : 'Back to Work!');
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

    useEffect(() => {
        if (Notification.permission === 'default') {
            Notification.requestPermission();
        }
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

        // Show celebration only when streak increases
        if (currentStreak > previousStreak) {
            setShowCelebration(true);
        }
        
        setPreviousStreak(currentStreak);
        setStreak(currentStreak);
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
        }
    };

    const recordPomodoroSession = async () => {
        if (!user) {
            console.log('No user logged in, skipping pomodoro session recording');
            return;
        }

        try {
            const today = new Date().toISOString().split('T')[0];
            // Fetch current pomodoro_sessions from profiles
            const { data: profileData, error } = await supabase
                .from('profiles')
                .select('pomodoro_sessions')
                .eq('id', user.id)
                .single();
            if (error) throw error;
            let sessions = profileData?.pomodoro_sessions || {};
            
            // Calculate time spent in minutes for this session
            const sessionTimeInMinutes = workTime / 60;
            
            // If there's no entry for today, create one with both count and time
            if (!sessions[today]) {
                sessions[today] = {
                    count: 1,
                    timeSpent: sessionTimeInMinutes
                };
            } else {
                // If entry exists, increment both count and time
                sessions[today] = {
                    count: (sessions[today].count || 1) + 1,
                    timeSpent: (sessions[today].timeSpent || 0) + sessionTimeInMinutes
                };
            }
            
            // Update the pomodoro_sessions column in profiles
            const { error: updateError } = await supabase
                .from('profiles')
                .update({ pomodoro_sessions: sessions })
                .eq('id', user.id);
            if (updateError) throw updateError;
            
            // Update local state
            setPomodoroSessions(sessions);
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

    // For the Learning Session page with inline timer
    if (inline) {
        // If timer is running and we've completed transition, don't show inline
        if (isRunning && transitionState === 'minimized') {
            return null;
        }

        // Show the inline timer (this will also handle transition state)
        return (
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
        );
    }

    // For the minimized floating timer (only show if running or not inline)
    if (isRunning || !inline) {
        return (
            <>
                <StreakCelebration 
                    streak={streak} 
                    show={showCelebration} 
                    onAnimationComplete={() => setShowCelebration(false)} 
                />
                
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

    // If none of the conditions match, don't render anything
    return null;
};

export default PomodoroTimer; 