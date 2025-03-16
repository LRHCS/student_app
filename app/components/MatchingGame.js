"use client";

import { useState, useEffect, useRef } from "react";
import { supabase } from "../utils/supabase/client";
import { 
    MdRefresh, 
    MdTimer, 
    MdCheck, 
    MdClose, 
    MdArrowBack,
    MdHelp,
    MdPlayArrow,
    MdInfo,
    MdFullscreen,
    MdFullscreenExit
} from "react-icons/md";
import { FaTrophy } from "react-icons/fa";
import toast from "react-hot-toast";
import confetti from "canvas-confetti";
import { useUser } from "../contexts/UserContext";

export default function MatchingGame({ examIds, onBack }) {
    // Add these CSS styles
    const styles = `
        @keyframes glow {
            0% { box-shadow: 0 0 5px rgba(255, 215, 0, 0.5); }
            50% { box-shadow: 0 0 15px rgba(255, 215, 0, 0.8); }
            100% { box-shadow: 0 0 5px rgba(255, 215, 0, 0.5); }
        }

        .shadow-glow-yellow {
            animation: glow 2s ease-in-out infinite;
        }

        .shadow-glow-gray {
            animation: glow 2s ease-in-out infinite;
            animation-delay: 0.5s;
        }

        .shadow-glow-amber {
            animation: glow 2s ease-in-out infinite;
            animation-delay: 1s;
        }

        /* For webkit-based browsers */
        .scrollbar-thin::-webkit-scrollbar {
            width: 5px;
        }

        .scrollbar-thumb-gray-600::-webkit-scrollbar-thumb {
            background-color: rgba(75, 85, 99, 0.5);
            border-radius: 3px;
        }

        .scrollbar-thumb-gray-600::-webkit-scrollbar-thumb:hover {
            background-color: rgba(75, 85, 99, 0.8);
        }

        .scrollbar-track-transparent::-webkit-scrollbar-track {
            background-color: transparent;
        }
    `;

    const [flashcards, setFlashcards] = useState([]);
    const [gameState, setGameState] = useState("intro"); // intro, loading, playing, complete
    const [gameItems, setGameItems] = useState({ terms: [], definitions: [] });
    const [selections, setSelections] = useState({ first: null, second: null });
    const [matches, setMatches] = useState({});
    const [score, setScore] = useState({ correct: 0, incorrect: 0 });
    const [timer, setTimer] = useState(0);
    const [bestTime, setBestTime] = useState(null);
    const timerRef = useRef(null);
    const [recentMatch, setRecentMatch] = useState({ ids: [], correct: false });
    const [isDragging, setIsDragging] = useState(false);
    const [dragItem, setDragItem] = useState(null);
    const [isFullscreen, setIsFullscreen] = useState(false);
    
    // Animation state
    const [showConfetti, setShowConfetti] = useState(false);
    const gameContainerRef = useRef(null);
    const selectionTimeoutRef = useRef(null); // Add reference to track the selection timeout
    const [rankings, setRankings] = useState([]);
    const [showRankings, setShowRankings] = useState(false);

    const { user } = useUser();

    useEffect(() => {
        // Create a storage key based on the active exam IDs
        const storageKey = `match-game-best-time-${examIds.join('-')}`;
        
        // Retrieve best time from localStorage
        const savedBestTime = localStorage.getItem(storageKey);
        if (savedBestTime) {
            setBestTime(parseInt(savedBestTime, 10));
        }
        
        return () => {
            if (timerRef.current) {
                clearInterval(timerRef.current);
            }
            if (selectionTimeoutRef.current) {
                clearTimeout(selectionTimeoutRef.current);
            }
        };
    }, [examIds]);

    const startGame = () => {
        setGameState("loading");
        fetchFlashcards();
    };

    const fetchFlashcards = async () => {
        try {
            // Check if we have exam IDs to query
            if (!examIds || examIds.length === 0) {
                toast.error("No exams specified");
                setGameState("error");
                return;
            }
            
            // Fetch flashcards from all specified exams
            const { data: examsData, error: examsError } = await supabase
                .from("exams")
                .select("id, title, flashcards")
                .in("id", examIds);

            if (examsError) throw examsError;
            
            if (!examsData || examsData.length === 0) {
                toast.error("No exams found with the specified IDs");
                setGameState("error");
                return;
            }
            
            // Combine flashcards from all exams
            let allCards = [];
            examsData.forEach(exam => {
                if (exam.flashcards && exam.flashcards.questions) {
                    // Add exam info to each card for reference
                    const cardsWithExamInfo = exam.flashcards.questions.map(card => ({
                        ...card,
                        examId: exam.id,
                        examTitle: exam.title
                    }));
                    allCards = [...allCards, ...cardsWithExamInfo];
                }
            });
            
            // Filter out cards that don't have both question and answer
            const validCards = allCards.filter(card => card.question && card.answer);
            
            if (validCards.length < 4) {
                toast.error("You need at least 4 flashcards to play the matching game");
                setGameState("error");
                return;
            }
            
            setFlashcards(validCards);
            setupGame(validCards);
        } catch (err) {
            console.error("Error fetching flashcards:", err);
            toast.error("Failed to load flashcards. Please try again.");
            setGameState("error");
        }
    };

    const setupGame = (cards, maxPairs = 8) => {
        // Limit to maxPairs (or fewer if not enough cards)
        const gamePairs = cards.slice(0, maxPairs);
        
        // Create arrays of terms and definitions (but without type significance for matching)
        const terms = gamePairs.map(card => ({
            id: `term-${card.id}`,
            cardId: card.id,
            content: card.question
        }));
        
        const definitions = gamePairs.map(card => ({
            id: `def-${card.id}`,
            cardId: card.id,
            content: card.answer
        }));
        
        // Combine and shuffle all items together
        const allItems = [...terms, ...definitions].sort(() => Math.random() - 0.5);
        
        setGameItems({
            all: allItems,
            terms: terms, // Keep original arrays for count/reference
            definitions: definitions
        });
        
        // Reset matches and score
        setMatches({});
        setScore({ correct: 0, incorrect: 0 });
        setRecentMatch({ ids: [], correct: false });
        setSelections({ first: null, second: null });
        
        // Start the timer
        if (timerRef.current) {
            clearInterval(timerRef.current);
        }
        setTimer(0);
        timerRef.current = setInterval(() => {
            setTimer(prev => prev + 1);
        }, 1000);
        
        setGameState("playing");
    };

    const handleSelection = (item) => {
        if (matches[item.cardId]) return; // Already matched
        
        // If the previous selection was incorrect, reset it when selecting a new card
        if (selections.first && selections.second && !recentMatch.correct) {
            // Clear any existing timeout to prevent it from clearing our new selection
            if (selectionTimeoutRef.current) {
                clearTimeout(selectionTimeoutRef.current);
                selectionTimeoutRef.current = null;
            }
            
            setSelections({ first: item, second: null });
            setRecentMatch({ ids: [], correct: false });
            return;
        }
        
        // Now we'll just track first and second selection, regardless of type
        if (!selections.first) {
            setSelections(prev => ({ ...prev, first: item }));
        } else if (selections.first.id === item.id) {
            // Allow deselecting if clicking on the same card again
            setSelections(prev => ({ ...prev, first: null }));
        } else if (selections.first.id !== item.id) { // Don't select the same card twice
            setSelections(prev => ({ ...prev, second: item }));
        }
    };

    // Process selections when they change
    useEffect(() => {
        if (selections.first && selections.second) {
            // Check if they match based on cardId (regardless of type)
            const isMatch = selections.first.cardId === selections.second.cardId;
            
            if (isMatch) {
                // Handle correct match
                const newMatches = {...matches};
                newMatches[selections.first.cardId] = true;
                setMatches(newMatches);
                
                setScore(prev => ({ ...prev, correct: prev.correct + 1 }));
                setRecentMatch({ 
                    ids: [selections.first.id, selections.second.id], 
                    correct: true 
                });
                
                // Check if game is complete
                if (Object.keys(newMatches).length === gameItems.terms.length) {
                    completeGame();
                }
            } else {
                // Handle incorrect match
                setScore(prev => ({ ...prev, incorrect: prev.incorrect + 1 }));
                setRecentMatch({ 
                    ids: [selections.first.id, selections.second.id], 
                    correct: false 
                });
            }
            
            // Clear selections after a delay
            if (selectionTimeoutRef.current) {
                clearTimeout(selectionTimeoutRef.current);
            }
            
            selectionTimeoutRef.current = setTimeout(() => {
                setSelections({ first: null, second: null });
                setRecentMatch({ ids: [], correct: false });
                selectionTimeoutRef.current = null;
            }, 500);
        }
    }, [selections]);

    const fetchRankings = async () => {
        if (examIds.length !== 1) return; // Only for single exam
        
        try {
            const examId = examIds[0];
            
            // Fetch the latest data with retries to handle potential race conditions
            let attempts = 0;
            let data;
            let error;
            
            while (attempts < 3) {
                const result = await supabase
                    .from("exams")
                    .select("matching_rank")
                    .eq("id", examId)
                    .single();
                
                data = result.data;
                error = result.error;
                
                if (!error && data?.matching_rank) break;
                attempts++;
                // Small delay between retries
                await new Promise(r => setTimeout(r, 200));
            }
            
            if (error) {
                console.error("Error fetching rankings:", error);
                return;
            }
            
            if (data && data.matching_rank && Array.isArray(data.matching_rank)) {
                console.log("Fetched rankings:", data.matching_rank);
                
                // Make sure rankings are sorted by time (fastest first)
                const sortedRankings = [...data.matching_rank].sort((a, b) => a.time - b.time);
                
                // Fetch profile information for all users in the rankings
                const userIds = sortedRankings.map(rank => rank.user_id).filter(Boolean);
                
                if (userIds.length > 0) {
                    // Enhanced profile query to get all necessary user data
                    const { data: profilesData, error: profilesError } = await supabase
                        .from("profiles")
                        .select("id, avatar, display_name")
                        .in("id", userIds);
                    
                    if (!profilesError && profilesData) {
                        // Create a map of profiles by user id for easy lookup
                        const profilesMap = {};
                        profilesData.forEach(profile => {
                            profilesMap[profile.id] = profile;
                        });
                        
                        // Enhance rankings with profile data, with improved fallbacks
                        const enhancedRankings = sortedRankings.map(rank => ({
                            ...rank,
                            avatar: profilesMap[rank.user_id]?.avatar || null,
                            display_name: profilesMap[rank.user_id]?.display_name || 
                                         (rank.username && !rank.username.includes('@') ? rank.username : "User")
                        }));
                        
                        setRankings(enhancedRankings);
                        return;
                    }
                }
                
                // If we couldn't fetch profiles or there were no users, just use the rankings as is
                setRankings(sortedRankings);
            } else {
                console.log("No rankings found or invalid format");
                setRankings([]);
            }
        } catch (error) {
            console.error("Error fetching rankings:", error);
        }
    };

    const completeGame = async () => {
        clearInterval(timerRef.current);
        // Clear any pending selection timeout
        if (selectionTimeoutRef.current) {
            clearTimeout(selectionTimeoutRef.current);
            selectionTimeoutRef.current = null;
        }
        setGameState("complete");
        
        // Launch confetti effect
        setShowConfetti(true);
        confetti({
            particleCount: 150,
            spread: 70,
            origin: { y: 0.6 }
        });
        
        // Create a storage key based on the active exam IDs
        const storageKey = `match-game-best-time-${examIds.join('-')}`;
        
        // Update best time
        if (!bestTime || timer < bestTime) {
            setBestTime(timer);
            localStorage.setItem(storageKey, timer.toString());
        }

        // Store the ranking in the database if:
        // 1. We have a logged-in user
        // 2. We're playing with a single exam (not multiple exams)
        // Note: We include shared users in rankings - they should be able to compete!
        if (user && user.id && examIds.length === 1) {
            try {
                const examId = examIds[0];
                
                // Get the current matching_rank data
                const { data: examData, error: fetchError } = await supabase
                    .from("exams")
                    .select("matching_rank")
                    .eq("id", examId)
                    .single();
                
                if (fetchError) {
                    console.error("Error fetching exam data:", fetchError);
                    return;
                }
                
                // Fetch the user's profile data
                const { data: profileData, error: profileError } = await supabase
                    .from("profiles")
                    .select("avatar, display_name")
                    .eq("id", user.id)
                    .single();
                
                if (profileError) {
                    console.error("Error fetching profile data:", profileError);
                    // Continue without profile data
                }
                
                // Use display_name from profile if available, or fallback to sensible defaults
                const displayName = profileData?.display_name || 
                    (user.full_name || (user.email ? user.email.split('@')[0] : "User"));
                
                // Prepare the new rank entry
                // Explicitly convert all data to simple types to avoid any serialization issues
                const newRankEntry = {
                    user_id: String(user.id),
                    username: String(user.email || user.full_name || "Anonymous"),
                    display_name: String(displayName),
                    avatar: profileData?.avatar || null,
                    is_shared_user: Boolean(user.is_shared_user),
                    time: Number(timer),
                    date: new Date().toISOString(),
                    score: {
                        pairs: Number(gameItems.terms.length),
                        correct: Number(score.correct),
                        incorrect: Number(score.incorrect)
                    }
                };
                
                // Handle the existing rankings
                let updatedRanks = [];
                
                // If matching_rank exists and is an array, use it
                if (examData.matching_rank && Array.isArray(examData.matching_rank)) {
                    // Create a new array with explicit conversion to ensure all entries have consistent types
                    updatedRanks = examData.matching_rank.map(rank => ({
                        user_id: String(rank.user_id),
                        username: String(rank.username || "Anonymous"),
                        is_shared_user: Boolean(rank.is_shared_user),
                        time: Number(rank.time),
                        date: rank.date,
                        score: rank.score ? {
                            pairs: Number(rank.score.pairs || 0),
                            correct: Number(rank.score.correct || 0),
                            incorrect: Number(rank.score.incorrect || 0)
                        } : { pairs: 0, correct: 0, incorrect: 0 }
                    }));
                }
                
                // Debug log to check user info and existing ranks
                console.log("Current user:", String(user.id), Boolean(user.is_shared_user));
                console.log("Current ranks:", updatedRanks.map(r => ({ 
                    id: r.user_id, 
                    isShared: r.is_shared_user,
                    time: r.time
                })));
                
                // Check if the user already has an entry
                const existingEntryIndex = updatedRanks.findIndex(entry => String(entry.user_id) === String(user.id));
                
                if (existingEntryIndex !== -1) {
                    // Only update if new time is better
                    if (timer < updatedRanks[existingEntryIndex].time) {
                        console.log("Updating existing rank with better time");
                        updatedRanks[existingEntryIndex] = newRankEntry;
                    } else {
                        console.log("Not updating - new time is not better than existing");
                    }
                } else {
                    // Add new entry
                    console.log("Adding new rank entry");
                    updatedRanks.push(newRankEntry);
                }
                
                // Sort rankings by time (ascending)
                updatedRanks.sort((a, b) => Number(a.time) - Number(b.time));
                
                // Keep only top 10 rankings
                if (updatedRanks.length > 10) {
                    updatedRanks = updatedRanks.slice(0, 10);
                }
                
                console.log("Updated ranks to save:", updatedRanks.map(r => ({ 
                    id: r.user_id, 
                    isShared: r.is_shared_user,
                    time: r.time
                })));
                
                // Update our local state immediately
                setRankings(updatedRanks);
                setShowRankings(true);
                
                // Update the database - using upsert to ensure we're updating the right record
                const { error: updateError } = await supabase
                    .from("exams")
                    .update({
                        matching_rank: updatedRanks,
                        updated_at: new Date().toISOString()
                    })
                    .eq("id", examId);
                
                if (updateError) {
                    console.error("Error updating matching ranks:", updateError);
                    // If there's an error, try an alternative update approach
                    const { error: retryError } = await supabase.rpc('update_matching_ranks', { 
                        p_exam_id: examId,
                        p_matching_rank: updatedRanks,
                        p_updated_at: new Date().toISOString()
                    });
                    
                    if (retryError) {
                        console.error("Error in retry update:", retryError);
                    } else {
                        console.log("Successfully updated matching ranks via RPC");
                    }
                } else {
                    console.log("Successfully updated matching ranks");
                }
                
                // Only fetch rankings from DB after a small delay to allow DB to update
                setTimeout(async () => {
                    await fetchRankings();
                }, 500);
                
            } catch (error) {
                console.error("Error storing matching game ranking:", error);
            }
        } else {
            // Log why we're not saving the rank
            if (!user) console.log("Not saving rank: No user logged in");
            else if (!user.id) console.log("Not saving rank: User has no ID");
            else if (examIds.length !== 1) console.log("Not saving rank: Multiple exam IDs");
        }
    };

    const restartGame = () => {
        setupGame(flashcards);
    };

    const formatTime = (seconds) => {
        const mins = Math.floor(seconds / 60);
        const secs = seconds % 60;
        return `${mins}:${secs.toString().padStart(2, '0')}`;
    };

    // Render the leaderboard component
    const renderLeaderboard = () => {
        if (!showRankings || rankings.length === 0) return null;
        
        return (
            <div className="mt-6 bg-gradient-to-b from-gray-800/80 to-gray-900/80 rounded-xl border border-gray-700/50 overflow-hidden shadow-xl">
                <div className="flex items-center justify-between px-5 py-4 border-b border-gray-700/50">
                    <h3 className="text-xl font-bold flex items-center text-white">
                        <span className="text-yellow-400 mr-2">🏆</span> Leaderboard
                    </h3>
                    <button 
                        onClick={() => setShowRankings(false)}
                        className="text-gray-400 hover:text-white transition-colors"
                    >
                        <MdClose size={22} />
                    </button>
                </div>
                
                <div className="max-h-[350px] overflow-y-auto scrollbar-thin scrollbar-thumb-gray-600 scrollbar-track-transparent">
                    <table className="w-full">
                        <thead className="sticky top-0 z-10">
                            <tr className="bg-gray-800/90 backdrop-blur-sm">
                                <th className="py-3 px-4 text-left text-xs font-semibold uppercase tracking-wider text-gray-400">Rank</th>
                                <th className="py-3 px-4 text-left text-xs font-semibold uppercase tracking-wider text-gray-400">Player</th>
                                <th className="py-3 px-4 text-right text-xs font-semibold uppercase tracking-wider text-gray-400">Time</th>
                                <th className="py-3 px-4 text-right text-xs font-semibold uppercase tracking-wider text-gray-400">Score</th>
                            </tr>
                        </thead>
                        <tbody>
                            {rankings.map((rank, index) => {
                                // Highlight the current user
                                const isCurrentUser = user && String(rank.user_id) === String(user.id);
                                const isSharedUser = rank.is_shared_user;
                                const isTopThree = index < 3;
                                
                                let rowBgClass = '';
                                if (isCurrentUser) {
                                    rowBgClass = 'bg-blue-900/40 hover:bg-blue-900/50';
                                } else if (isSharedUser) {
                                    rowBgClass = 'bg-purple-900/30 hover:bg-purple-900/40';
                                } else if (index % 2 === 0) {
                                    rowBgClass = 'bg-gray-800/40 hover:bg-gray-800/60';
                                } else {
                                    rowBgClass = 'bg-gray-800/20 hover:bg-gray-800/40';
                                }
                                
                                // Improved user display name handling
                                const displayName = rank.display_name || 
                                    (rank.username && !rank.username.includes('@') ? 
                                        rank.username : 
                                        rank.username?.split('@')[0] || "User");
                                
                                // Get the first letter for avatar placeholder (using display name instead of username)
                                const nameLetter = displayName.charAt(0).toUpperCase();
                                
                                // Calculate avatar background color based on user ID for consistent colors
                                const colors = [
                                    'from-pink-500 to-rose-500',
                                    'from-orange-500 to-amber-500',
                                    'from-green-500 to-emerald-500',
                                    'from-blue-500 to-indigo-500',
                                    'from-purple-500 to-violet-500',
                                    'from-yellow-500 to-amber-500',
                                    'from-teal-500 to-cyan-500',
                                    'from-red-500 to-pink-500'
                                ];
                                
                                // Use a hash of the user ID to pick a consistent color
                                const colorIndex = rank.user_id ? 
                                    rank.user_id.split('').reduce((acc, char) => acc + char.charCodeAt(0), 0) % colors.length : 
                                    index % colors.length;
                                    
                                const avatarBgClass = `bg-gradient-to-br ${colors[colorIndex]}`;
                                
                                // Format score as a percentage
                                const totalAttempts = rank.score?.correct + rank.score?.incorrect || 0;
                                const scorePercentage = totalAttempts > 0 
                                    ? Math.round((rank.score?.correct / totalAttempts) * 100) 
                                    : 0;
                                
                                return (
                                    <tr 
                                        key={`${rank.user_id}-${index}`}
                                        className={`${rowBgClass} border-t border-gray-700/30 transition-colors`}
                                    >
                                        <td className="py-3 px-4 whitespace-nowrap">
                                            <div className="flex items-center">
                                                {index === 0 && (
                                                    <div className="bg-yellow-400 text-yellow-900 w-6 h-6 rounded-full flex items-center justify-center mr-1.5 shadow-glow-yellow">
                                                        <span className="text-xs font-bold">1</span>
                                                    </div>
                                                )}
                                                {index === 1 && (
                                                    <div className="bg-gray-300 text-gray-700 w-6 h-6 rounded-full flex items-center justify-center mr-1.5 shadow-glow-gray">
                                                        <span className="text-xs font-bold">2</span>
                                                    </div>
                                                )}
                                                {index === 2 && (
                                                    <div className="bg-amber-700 text-amber-200 w-6 h-6 rounded-full flex items-center justify-center mr-1.5 shadow-glow-amber">
                                                        <span className="text-xs font-bold">3</span>
                                                    </div>
                                                )}
                                                {index > 2 && (
                                                    <div className="text-gray-400 text-sm min-w-6 text-right mr-2">
                                                        #{index + 1}
                                                    </div>
                                                )}
                                            </div>
                                        </td>
                                        <td className="py-3 px-4">
                                            <div className="flex items-center">
                                                {/* Avatar with improved handling */}
                                                <div className={`flex-shrink-0 w-8 h-8 rounded-full ${avatarBgClass} overflow-hidden shadow-md border border-white/10 flex items-center justify-center`}>
                                                    {rank.avatar ? (
                                                        <img 
                                                            src={rank.avatar} 
                                                            alt=""
                                                            className="w-full h-full object-cover"
                                                            onError={(e) => {
                                                                e.target.style.display = 'none';
                                                                e.target.parentNode.innerHTML = `<span class="text-white font-bold">${nameLetter}</span>`;
                                                            }}
                                                        />
                                                    ) : (
                                                        <span className="text-white font-bold">{nameLetter}</span>
                                                    )}
                                                </div>
                                                
                                                {/* Name and status with improved display */}
                                                <div className="ml-3 flex flex-col">
                                                    <span className="text-sm font-medium text-white leading-tight flex items-center">
                                                        {displayName}
                                                        {isCurrentUser && (
                                                            <span className="ml-1.5 text-xs bg-blue-500/30 text-blue-300 px-1.5 py-0.5 rounded-full">
                                                                You
                                                            </span>
                                                        )}
                                                    </span>
                                                    <span className="text-xs text-gray-400 leading-tight flex items-center">
                                                        {isSharedUser && (
                                                            <span className="text-purple-400 flex items-center">
                                                                <svg xmlns="http://www.w3.org/2000/svg" className="h-3 w-3 mr-0.5" viewBox="0 0 20 20" fill="currentColor">
                                                                    <path d="M15 8a3 3 0 10-2.977-2.63l-4.94 2.47a3 3 0 100 4.319l4.94 2.47a3 3 0 10.895-1.789l-4.94-2.47a3.027 3.027 0 000-.74l4.94-2.47C13.456 7.68 14.19 8 15 8z" />
                                                                </svg>
                                                                Shared
                                                            </span>
                                                        )}
                                                        {rank.score && (
                                                            <span className="text-gray-500 ml-1">
                                                                • {totalAttempts} attempts
                                                            </span>
                                                        )}
                                                    </span>
                                                </div>
                                            </div>
                                        </td>
                                        <td className="py-3 px-4 text-right whitespace-nowrap">
                                            <span className={`font-mono font-medium ${isTopThree ? 'text-yellow-400' : 'text-white'}`}>
                                                {formatTime(rank.time)}
                                            </span>
                                        </td>
                                        <td className="py-3 px-4 text-right whitespace-nowrap">
                                            <div className="flex items-center justify-end">
                                                {rank.score ? (
                                                    <div className="flex items-center">
                                                        <span className={scorePercentage >= 80 ? 'text-green-400' : 
                                                            scorePercentage >= 60 ? 'text-yellow-400' : 'text-red-400'}>
                                                            {rank.score.correct}/{totalAttempts}
                                                        </span>
                                                        <div className="ml-2 w-12 h-2 bg-gray-700 rounded-full overflow-hidden">
                                                            <div 
                                                                className={`h-full rounded-full ${
                                                                    scorePercentage >= 80 ? 'bg-green-500' : 
                                                                    scorePercentage >= 60 ? 'bg-yellow-500' : 'bg-red-500'
                                                                }`}
                                                                style={{ width: `${scorePercentage}%` }}
                                                            ></div>
                                                        </div>
                                                    </div>
                                                ) : (
                                                    <span className="text-gray-500">-</span>
                                                )}
                                            </div>
                                        </td>
                                    </tr>
                                );
                            })}
                        </tbody>
                    </table>
                </div>
            </div>
        );
    };

    // Drag and Drop handlers
    const handleDragStart = (e, item) => {
        setIsDragging(true);
        setDragItem(item);
    };

    const handleDragOver = (e) => {
        e.preventDefault();
    };

    const handleDrop = (e, targetItem) => {
        e.preventDefault();
        setIsDragging(false);
        
        // Process the match - no longer care about type
        if (dragItem && dragItem.id !== targetItem.id) {
            setSelections({ 
                first: dragItem, 
                second: targetItem 
            });
        }
    };

    const toggleFullscreen = () => {
        if (!gameContainerRef.current) return;
        
        if (!document.fullscreenElement) {
            gameContainerRef.current.requestFullscreen().catch(err => {
                toast.error("Could not enter fullscreen mode");
            });
            setIsFullscreen(true);
        } else {
            document.exitFullscreen();
            setIsFullscreen(false);
        }
    };

    useEffect(() => {
        const handleFullscreenChange = () => {
            setIsFullscreen(!!document.fullscreenElement);
        };
        
        document.addEventListener('fullscreenchange', handleFullscreenChange);
        
        return () => {
            document.removeEventListener('fullscreenchange', handleFullscreenChange);
        };
    }, []);

    const getCardClassName = (item) => {
        const isSelected = 
            (selections.first?.id === item.id) || 
            (selections.second?.id === item.id);
            
        const isMatched = matches[item.cardId];
        const isRecentMatch = recentMatch.ids.includes(item.id);
        
        if (isMatched) {
            return "bg-green-100 border-green-300 opacity-50";
        } else if (isRecentMatch) {
            return recentMatch.correct 
                ? "bg-green-100 border-green-300"
                : "bg-red-100 border-red-300";
        } else if (isSelected) {
            return "bg-blue-100 border-blue-300 shadow-md";
        }
        
        return "bg-white hover:bg-gray-50";
    };

    // Intro screen
    if (gameState === "intro") {
        return (
            <div className="text-white rounded-lg shadow-md p-6 md:p-8 w-[100vw] h-[100vh] flex items-center justify-center">
                <div className="max-w-3xl mx-auto">
                    <div className="text-center mb-8">
                        <h2 className="text-2xl sm:text-3xl font-bold text-black mb-4">Matching Game</h2>
                        <div className="flex justify-center mb-4">
                            <div className="bg-blue-700 text-white p-3 rounded-lg">
                                <MdInfo size={32} />
                            </div>
                        </div>
                        <p className="text-lg text-black">Test your knowledge by matching terms with their definitions</p>
                    </div>
                    
                    <div className="bg-[#1c2c4f] rounded-lg p-6 mb-8">
                        <h3 className="text-xl font-semibold text-white mb-4">How to Play</h3>
                        <ul className="space-y-3 text-gray-300">
                            <li className="flex items-start">
                                <span className="bg-blue-700 text-white rounded-full w-6 h-6 flex items-center justify-center mr-2 mt-0.5 flex-shrink-0">1</span>
                                <span>Find matching pairs in the grid</span>
                            </li>
                            <li className="flex items-start">
                                <span className="bg-blue-700 text-white rounded-full w-6 h-6 flex items-center justify-center mr-2 mt-0.5 flex-shrink-0">2</span>
                                <span>Click on one card and then its matching pair, or use drag and drop</span>
                            </li>
                            <li className="flex items-start">
                                <span className="bg-blue-700 text-white rounded-full w-6 h-6 flex items-center justify-center mr-2 mt-0.5 flex-shrink-0">3</span>
                                <span>Correct matches will turn green, incorrect matches will turn red</span>
                            </li>
                            <li className="flex items-start">
                                <span className="bg-blue-700 text-white rounded-full w-6 h-6 flex items-center justify-center mr-2 mt-0.5 flex-shrink-0">4</span>
                                <span>Match all pairs in the shortest time possible</span>
                            </li>
                            <li className="flex items-start">
                                <span className="bg-blue-700 text-white rounded-full w-6 h-6 flex items-center justify-center mr-2 mt-0.5 flex-shrink-0">5</span>
                                <span>Cards are randomly arranged for a more challenging experience</span>
                            </li>
                        </ul>
                    </div>
                    
                    <div className="flex justify-center gap-4">
                        <button 
                            onClick={onBack}
                            className="px-6 py-3 bg-gray-700 text-white rounded-md flex items-center gap-2"
                        >
                            <MdArrowBack size={20} /> 
                            <span>Back</span>
                        </button>
                        <button 
                            onClick={startGame}
                            className="px-8 py-3 bg-blue-700 text-white rounded-md text-lg font-medium flex items-center gap-2"
                        >
                            <MdPlayArrow size={24} /> 
                            <span>I'm Ready!</span>
                        </button>
                    </div>
                    
                    {bestTime && (
                        <div className="mt-8 text-center text-gray-400">
                            <p>Your best time: <span className="font-bold text-blue-400">{formatTime(bestTime)}</span></p>
                        </div>
                    )}
                </div>
            </div>
        );
    }

    if (gameState === "loading" || gameState === "error") {
        return (
            <div className="flex flex-col items-center justify-center h-screen w-screen bg-[#0a0b30] text-white">
                {gameState === "loading" ? (
                    <>
                        <div className="inline-block h-12 w-12 animate-spin rounded-full border-4 border-solid border-blue-400 border-r-transparent"></div>
                        <p className="text-gray-300 mt-4 text-lg">Loading matching game...</p>
                    </>
                ) : (
                    <>
                        <MdHelp className="text-red-400 text-6xl mb-4" />
                        <p className="text-red-300 font-medium text-xl">Unable to load matching game</p>
                        <p className="text-gray-300 mt-2">Please make sure you have at least 4 flashcards</p>
                        <button 
                            onClick={onBack}
                            className="mt-6 bg-blue-700 text-white px-6 py-3 rounded-md hover:bg-blue-600 transition-colors flex items-center gap-2"
                        >
                            <MdArrowBack size={20} /> 
                            <span>Go Back</span>
                        </button>
                    </>
                )}
            </div>
        );
    }

    if (gameState === "complete") {
        return (
            <div className="flex flex-col items-center justify-center py-8 px-4 w-screen h-screen">
                {/* Include the style tag for custom CSS */}
                <style dangerouslySetInnerHTML={{ __html: styles }} />
                <div className="w-full max-w-3xl">
                    <div className="mb-8 text-center">
                        <FaTrophy className="text-yellow-400 text-6xl mx-auto mb-4" />
                        <h2 className="text-2xl sm:text-3xl font-bold mb-2">Game Complete!</h2>
                        <p className="text-lg">You've matched all the pairs</p>
                    </div>
                    
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 mb-8">
                        <div className="border border-gray-700 p-4 rounded-lg text-center">
                            <p className="mb-1">Your Time</p>
                            <p className="text-2xl font-bold text-blue-400">{formatTime(timer)}</p>
                        </div>
                        <div className="border border-gray-700 p-4 rounded-lg text-center">
                            <p className="mb-1">Best Time</p>
                            <p className="text-2xl font-bold text-green-400">
                                {bestTime ? formatTime(bestTime) : "N/A"}
                            </p>
                        </div>
                        <div className="border border-gray-700 p-4 rounded-lg text-center">
                            <p className="mb-1">Attempts</p>
                            <p className="text-2xl font-bold text-purple-400">
                                {score.correct + score.incorrect}
                            </p>
                        </div>
                    </div>
                    
                    {/* Show leaderboard if it's available */}
                    {examIds.length === 1 && (
                        <div className="mb-8">
                            {showRankings && rankings.length > 0 ? (
                                renderLeaderboard()
                            ) : (
                                <div className="flex justify-center">
                                    <button 
                                        onClick={() => {
                                            fetchRankings();
                                            setShowRankings(true);
                                        }}
                                        className="bg-indigo-600 hover:bg-indigo-700 text-white px-4 py-2 rounded-lg flex items-center gap-2"
                                    >
                                        <FaTrophy className="text-yellow-300" /> 
                                        <span>View Leaderboard</span>
                                    </button>
                                </div>
                            )}
                        </div>
                    )}
                    
                    <div className="flex justify-center gap-4">
                        <div className="gap-2 bg-blue-700 rounded-md px-4 py-2">
                            <button 
                                onClick={restartGame}
                                className="text-white flex items-center gap-2"
                            >
                                <MdRefresh size={20} /> <span className="text-white">Play Again</span>
                            </button>
                        </div>
                        <div className="gap-2 bg-blue-700 rounded-md px-4 py-2">
                            <button 
                                onClick={onBack}
                                className="text-white flex items-center gap-2"
                            >
                                <MdArrowBack size={20} /> 
                                <span className="text-white">Back</span>
                            </button>
                        </div>
                    </div>
                </div>
            </div>
        );
    }

    // Main Game Screen
    return (
        <div 
            ref={gameContainerRef}
            className={`text-white w-full h-screen overflow-hidden p-2 sm:p-4 ${
                isFullscreen ? 'fixed inset-0 z-50' : ''
            }`}
        >
            {/* Include the style tag for custom CSS */}
            <style dangerouslySetInnerHTML={{ __html: styles }} />
            {/* Game Header */}
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-1 sm:gap-4 mb-1 sm:mb-4 w-full mx-auto">
                <div className="flex items-center gap-2 hidden sm:flex">
                    <h2 className="text-lg sm:text-xl font-semibold text-black">Matching Game</h2>
                    <span className="bg-blue-900 text-blue-200 text-xs px-2 py-1 rounded-full">
                        {gameItems.terms ? gameItems.terms.length : 0} pairs
                    </span>
                </div>
                
                <div className="flex flex-wrap gap-1 sm:gap-3">
                    <div className="flex items-center gap-1 bg-blue-900 px-2 sm:px-3 py-1 sm:py-1.5 rounded-md">
                        <MdTimer className="text-blue-200" size={16} />
                        <span className="font-medium text-blue-200 text-xs sm:text-base">{formatTime(timer)}</span>
                    </div>
                    
                    <div className="flex gap-1 sm:gap-2">
                        <div className="flex items-center gap-1 bg-green-900 px-2 sm:px-3 py-1 sm:py-1.5 rounded-md">
                            <MdCheck className="text-green-200" size={16} />
                            <span className="font-medium text-green-200 text-xs sm:text-base">{score.correct}</span>
                        </div>
                        <div className="flex items-center gap-1 bg-red-900 px-2 sm:px-3 py-1 sm:py-1.5 rounded-md">
                            <MdClose className="text-red-200" size={16} />
                            <span className="font-medium text-red-200 text-xs sm:text-base">{score.incorrect}</span>
                        </div>
                    </div>
                    
                    <div className="flex gap-1 sm:gap-2">
                        <button 
                            onClick={restartGame}
                            className="flex items-center gap-1 bg-gray-800 px-2 sm:px-3 py-1 sm:py-1.5 rounded-md text-gray-200"
                        >
                            <MdRefresh size={16} />
                            <span className="text-xs sm:text-base">Restart</span>
                        </button>
                        
                        <button 
                            onClick={onBack}
                            className="flex items-center gap-1 bg-gray-800 px-2 sm:px-3 py-1 sm:py-1.5 rounded-md text-gray-200"
                        >
                            <MdArrowBack size={16} />
                            <span className="text-xs sm:text-base">Back</span>
                        </button>
                    </div>
                </div>
            </div>
            
            {/* Game Board - Single Grid layout */}
            <div className="container mx-auto h-[calc(100vh-80px)] sm:h-[calc(100vh-90px)] overflow-hidden sm:overflow-auto py-1 sm:py-2">
                <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-1 sm:gap-4 h-full">
                    {gameItems.all && gameItems.all.map(item => {
                        const isSelected = 
                            (selections.first?.id === item.id) || 
                            (selections.second?.id === item.id);
                        const isMatched = matches[item.cardId];
                        const isRecentMatch = recentMatch.ids.includes(item.id);
                        
                        let bgColor = "bg-gray-200"; // Default background
                        let borderColor = "border-gray-400";
                        
                        if (isMatched) {
                            bgColor = "bg-green-700";
                            borderColor = "border-green-700";
                        } else if (isRecentMatch) {
                            if (recentMatch.correct) {
                                bgColor = "bg-green-700";
                                borderColor = "border-green-700";
                            } else {
                                bgColor = "bg-red-700";
                                borderColor = "border-red-700";
                            }
                        } else if (isSelected) {
                            bgColor = "bg-blue-600";
                            borderColor = "border-blue-600";
                        }
                        
                        return (
                            <div
                                key={item.id}
                                className={`${bgColor} border ${borderColor} rounded-lg p-1 sm:p-4 cursor-pointer select-none flex items-center justify-center h-14 sm:h-auto sm:aspect-[4/3] text-center ${
                                    isMatched ? 'opacity-50' : ''
                                } ${
                                    isSelected ? 'outline outline-2 outline-blue-400' : ''
                                }`}
                                onClick={() => matches[item.cardId] ? null : handleSelection(item)}
                                draggable={!matches[item.cardId]}
                                onDragStart={(e) => handleDragStart(e, item)}
                                onDragOver={handleDragOver}
                                onDrop={(e) => handleDrop(e, item)}
                            >
                                <div className="overflow-hidden max-w-full">
                                    <p className="text-xs sm:text-base md:text-lg font-medium text-black truncate">
                                        {item.content}
                                    </p>
                                </div>
                            </div>
                        );
                    })}
                </div>
            </div>
        </div>
    );
} 