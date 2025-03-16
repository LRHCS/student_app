"use client";

import { useState, useEffect } from "react";
import Link from "next/link";
import { MdTimer, MdReplay, MdShare, MdCheck, MdClose, MdSkipNext, MdInfo } from "react-icons/md";
import { FaTrophy, FaCheck, FaTimes, FaTwitter, FaFacebook } from "react-icons/fa";
import { FaArrowLeftLong } from "react-icons/fa6";
import { supabase } from "../utils/supabase/client";
import { useUser } from "../contexts/UserContext";
import confetti from "canvas-confetti";

export default function TimedChallengeResults({ results, settings, onPlayAgain, examId }) {
  const [showAllAnswers, setShowAllAnswers] = useState(false);
  const [rankings, setRankings] = useState([]);
  const [showRankings, setShowRankings] = useState(false);
  const [bestScore, setBestScore] = useState(null);
  const { user } = useUser();
  
  useEffect(() => {
    // Launch confetti effect on load
    confetti({
      particleCount: 150,
      spread: 70,
      origin: { y: 0.6 }
    });
    
    // Save score to localStorage
    if (examId) {
      const storageKey = `timed-challenge-best-score-${examId}`;
      const savedBestScore = localStorage.getItem(storageKey);
      
      if (!savedBestScore || results.score > parseInt(savedBestScore, 10)) {
        localStorage.setItem(storageKey, results.score.toString());
        setBestScore(results.score);
      } else {
        setBestScore(parseInt(savedBestScore, 10));
      }
      
      // Save to rankings if user is logged in
      if (user && user.id) {
        saveToRankings();
      }
    }
  }, [examId, results.score, user]);
  
  // Save user's score to the rankings
  const saveToRankings = async () => {
    if (!examId || !user || !user.id) return;
    
    try {
      // Get current rankings data
      const { data: examData, error: fetchError } = await supabase
        .from("exams")
        .select("timed_challenge_rank")
        .eq("id", examId)
        .single();
      
      if (fetchError && fetchError.code !== 'PGRST116') {
        console.error("Error fetching timed challenge rankings:", fetchError);
        return;
      }
      
      // Fetch user profile data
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
      
      // Create new rank entry
      const newRankEntry = {
        user_id: String(user.id),
        username: String(user.email || user.full_name || "Anonymous"),
        display_name: String(displayName),
        avatar: profileData?.avatar || null,
        is_shared_user: Boolean(user.is_shared_user),
        score: Number(results.score),
        date: new Date().toISOString(),
        details: {
          accuracy: getAccuracyPercentage(),
          time_spent: results.timeSpent,
          correct: results.correctAnswers,
          incorrect: results.incorrectAnswers,
          skipped: results.skippedQuestions
        }
      };
      
      // Handle existing rankings
      let updatedRanks = [];
      
      if (examData?.timed_challenge_rank && Array.isArray(examData.timed_challenge_rank)) {
        // Create a new array with explicit conversion to ensure all entries have consistent types
        updatedRanks = examData.timed_challenge_rank.map(rank => ({
          user_id: String(rank.user_id),
          username: String(rank.username || "Anonymous"),
          display_name: rank.display_name || String(rank.username || "Anonymous"),
          avatar: rank.avatar || null,
          is_shared_user: Boolean(rank.is_shared_user),
          score: Number(rank.score),
          date: rank.date,
          details: rank.details || {
            accuracy: 0,
            time_spent: 0,
            correct: 0,
            incorrect: 0,
            skipped: 0
          }
        }));
      }
      
      // Check if user already has an entry
      const existingEntryIndex = updatedRanks.findIndex(entry => 
        String(entry.user_id) === String(user.id)
      );
      
      if (existingEntryIndex !== -1) {
        // Only update if new score is better
        if (results.score > updatedRanks[existingEntryIndex].score) {
          console.log("Updating existing rank with better score");
          updatedRanks[existingEntryIndex] = newRankEntry;
        } else {
          console.log("Not updating - new score is not better than existing");
        }
      } else {
        // Add new entry
        console.log("Adding new rank entry");
        updatedRanks.push(newRankEntry);
      }
      
      // Sort rankings by score (descending)
      updatedRanks.sort((a, b) => Number(b.score) - Number(a.score));
      
      // Keep only top 10 rankings
      if (updatedRanks.length > 10) {
        updatedRanks = updatedRanks.slice(0, 10);
      }
      
      // Update database
      const { error: updateError } = await supabase
        .from("exams")
        .update({
          timed_challenge_rank: updatedRanks,
          updated_at: new Date().toISOString()
        })
        .eq("id", examId);
      
      if (updateError) {
        console.error("Error updating timed challenge rankings:", updateError);
      } else {
        console.log("Successfully updated timed challenge rankings");
        // Fetch updated rankings
        setTimeout(() => {
          fetchRankings();
        }, 500);
      }
    } catch (error) {
      console.error("Error saving to rankings:", error);
    }
  };
  
  // Fetch rankings from database
  const fetchRankings = async () => {
    if (!examId) return;
    
    try {
      // Fetch exam data
      const { data, error } = await supabase
        .from("exams")
        .select("timed_challenge_rank")
        .eq("id", examId)
        .single();
      
      if (error) {
        console.error("Error fetching rankings:", error);
        return;
      }
      
      if (data && data.timed_challenge_rank && Array.isArray(data.timed_challenge_rank)) {
        // Make sure rankings are sorted by score (highest first)
        const sortedRankings = [...data.timed_challenge_rank].sort((a, b) => b.score - a.score);
        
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
              avatar: profilesMap[rank.user_id]?.avatar || rank.avatar || null,
              display_name: profilesMap[rank.user_id]?.display_name || 
                         (rank.username && !rank.username.includes('@') ? rank.username : 
                          rank.username?.split('@')[0] || "User")
            }));
            
            setRankings(enhancedRankings);
            return;
          }
        }
        
        setRankings(sortedRankings);
      } else {
        console.log("No rankings found or invalid format");
        setRankings([]);
      }
    } catch (error) {
      console.error("Error fetching rankings:", error);
    }
  };
  
  // Format time as MM:SS
  const formatTime = (seconds) => {
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${mins.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
  };
  
  // Calculate accuracy percentage
  const getAccuracyPercentage = () => {
    if (results.totalQuestions === 0) return 0;
    return Math.round((results.correctAnswers / (results.correctAnswers + results.incorrectAnswers)) * 100);
  };
  
  // Get performance message based on score
  const getPerformanceMessage = () => {
    const accuracy = getAccuracyPercentage();
    
    if (accuracy >= 90) return "Excellent! You're a flashcard master!";
    if (accuracy >= 80) return "Great job! You know this material well!";
    if (accuracy >= 70) return "Good work! Keep practicing to improve!";
    if (accuracy >= 60) return "Not bad! More practice will help you improve.";
    if (accuracy >= 50) return "You're making progress. Keep studying!";
    return "Keep practicing! You'll improve with more study time.";
  };
  
  // Get color class based on accuracy
  const getAccuracyColorClass = () => {
    const accuracy = getAccuracyPercentage();
    
    if (accuracy >= 80) return "text-green-600";
    if (accuracy >= 60) return "text-blue-600";
    if (accuracy >= 40) return "text-yellow-600";
    return "text-red-600";
  };
  
  // Share results
  const shareResults = (platform) => {
    const shareText = `I scored ${results.score} points with ${getAccuracyPercentage()}% accuracy in a timed flashcard challenge!`;
    
    if (platform === 'twitter') {
      window.open(`https://twitter.com/intent/tweet?text=${encodeURIComponent(shareText)}`, '_blank');
    } else if (platform === 'facebook') {
      window.open(`https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(window.location.href)}&quote=${encodeURIComponent(shareText)}`, '_blank');
    } else {
      // Copy to clipboard
      navigator.clipboard.writeText(shareText)
        .then(() => {
          alert('Results copied to clipboard!');
        })
        .catch(err => {
          console.error('Failed to copy text: ', err);
        });
    }
  };
  
  // Render the leaderboard component
  const renderLeaderboard = () => {
    if (!showRankings || rankings.length === 0) return null;
    
    return (
      <div className="mb-6 bg-gradient-to-b from-gray-800/80 to-gray-900/80 rounded-xl border border-gray-700/50 overflow-hidden shadow-xl">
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
                <th className="py-3 px-4 text-right text-xs font-semibold uppercase tracking-wider text-gray-400">Score</th>
                <th className="py-3 px-4 text-right text-xs font-semibold uppercase tracking-wider text-gray-400">Accuracy</th>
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
                
                // Get the first letter for avatar placeholder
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
                
                // Format accuracy
                const accuracy = rank.details?.accuracy || 0;
                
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
                        
                        {/* Name and status */}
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
                            {rank.details?.time_spent && (
                              <span className="text-gray-500 ml-1">
                                • {formatTime(rank.details.time_spent)}
                              </span>
                            )}
                          </span>
                        </div>
                      </div>
                    </td>
                    <td className="py-3 px-4 text-right whitespace-nowrap">
                      <span className={`font-mono font-medium ${isTopThree ? 'text-yellow-400' : 'text-white'}`}>
                        {rank.score}
                      </span>
                    </td>
                    <td className="py-3 px-4 text-right whitespace-nowrap">
                      <div className="flex items-center justify-end">
                        <div className="flex items-center">
                          <span className={
                            accuracy >= 80 ? 'text-green-400' : 
                            accuracy >= 60 ? 'text-yellow-400' : 'text-red-400'
                          }>
                            {accuracy}%
                          </span>
                          <div className="ml-2 w-12 h-2 bg-gray-700 rounded-full overflow-hidden">
                            <div 
                              className={`h-full rounded-full ${
                                accuracy >= 80 ? 'bg-green-500' : 
                                accuracy >= 60 ? 'bg-yellow-500' : 'bg-red-500'
                              }`}
                              style={{ width: `${accuracy}%` }}
                            ></div>
                          </div>
                        </div>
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
  
  return (
    <div className="bg-white rounded-lg shadow-md overflow-hidden">
      {/* Results Header */}
      <div className="bg-gradient-to-r from-blue-600 to-indigo-700 text-white p-6 text-center">
        <h2 className="text-2xl font-bold mb-2">Challenge Complete!</h2>
        <div className="flex justify-center items-center mb-4">
          <FaTrophy className="text-yellow-300 mr-2" size={24} />
          <span className="text-3xl font-bold">{results.score}</span>
          <span className="ml-2">points</span>
        </div>
        <p className="text-blue-100">{getPerformanceMessage()}</p>
      </div>
      
      {/* Stats Summary */}
      <div className="p-6">
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-6">
          <div className="bg-gray-50 p-4 rounded-lg text-center">
            <div className="text-gray-500 text-sm mb-1">Time Spent</div>
            <div className="flex justify-center items-center">
              <MdTimer className="text-blue-600 mr-1" size={18} />
              <span className="text-xl font-semibold">{formatTime(results.timeSpent)}</span>
            </div>
          </div>
          
          <div className="bg-gray-50 p-4 rounded-lg text-center">
            <div className="text-gray-500 text-sm mb-1">Accuracy</div>
            <div className={`text-xl font-semibold ${getAccuracyColorClass()}`}>
              {getAccuracyPercentage()}%
            </div>
          </div>
          
          <div className="bg-gray-50 p-4 rounded-lg text-center">
            <div className="text-gray-500 text-sm mb-1">Answered</div>
            <div className="text-xl font-semibold">
              {results.totalQuestions} / {settings.cardCount}
            </div>
          </div>
          
          <div className="bg-gray-50 p-4 rounded-lg text-center">
            <div className="text-gray-500 text-sm mb-1">Correct</div>
            <div className="flex justify-center items-center">
              <MdCheck className="text-green-600 mr-1" size={18} />
              <span className="text-xl font-semibold">{results.correctAnswers}</span>
            </div>
          </div>
        </div>
        
        {/* Leaderboard */}
        {examId && (
          <div className="mb-6">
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
        
        {/* Detailed Stats */}
        <div className="mb-6 bg-blue-50 p-4 rounded-lg">
          <h3 className="font-medium text-blue-800 mb-3">Performance Breakdown</h3>
          <div className="space-y-3">
            <div className="flex items-center">
              <div className="w-32 text-sm text-gray-600">Correct:</div>
              <div className="flex-1 bg-gray-200 rounded-full h-2.5">
                <div 
                  className="bg-green-500 h-2.5 rounded-full"
                  style={{ width: `${(results.correctAnswers / results.totalQuestions) * 100}%` }}
                ></div>
              </div>
              <div className="ml-2 text-sm font-medium text-gray-700">
                {results.correctAnswers}
              </div>
            </div>
            
            <div className="flex items-center">
              <div className="w-32 text-sm text-gray-600">Incorrect:</div>
              <div className="flex-1 bg-gray-200 rounded-full h-2.5">
                <div 
                  className="bg-red-500 h-2.5 rounded-full"
                  style={{ width: `${(results.incorrectAnswers / results.totalQuestions) * 100}%` }}
                ></div>
              </div>
              <div className="ml-2 text-sm font-medium text-gray-700">
                {results.incorrectAnswers}
              </div>
            </div>
            
            <div className="flex items-center">
              <div className="w-32 text-sm text-gray-600">Skipped:</div>
              <div className="flex-1 bg-gray-200 rounded-full h-2.5">
                <div 
                  className="bg-gray-400 h-2.5 rounded-full"
                  style={{ width: `${(results.skippedQuestions / results.totalQuestions) * 100}%` }}
                ></div>
              </div>
              <div className="ml-2 text-sm font-medium text-gray-700">
                {results.skippedQuestions}
              </div>
            </div>
          </div>
        </div>
        
        {/* Answer Review */}
        <div className="mb-6">
          <div className="flex justify-between items-center mb-3">
            <h3 className="font-medium text-gray-800">Answer Review</h3>
            <button 
              className="text-sm text-blue-600 hover:text-blue-800"
              onClick={() => setShowAllAnswers(!showAllAnswers)}
            >
              {showAllAnswers ? "Show Incorrect Only" : "Show All Answers"}
            </button>
          </div>
          
          <div className="space-y-3 max-h-60 overflow-y-auto pr-2">
            {results.answeredCards
              .filter(card => showAllAnswers || (!card.isCorrect && !card.skipped))
              .map((card, index) => (
                <div 
                  key={index} 
                  className={`p-3 rounded-lg border ${
                    card.skipped 
                      ? "border-gray-300 bg-gray-50" 
                      : card.isCorrect 
                        ? "border-green-200 bg-green-50" 
                        : "border-red-200 bg-red-50"
                  }`}
                >
                  <div className="flex items-start">
                    <div className="mr-2 mt-1">
                      {card.skipped ? (
                        <MdSkipNext className="text-gray-500" size={16} />
                      ) : card.isCorrect ? (
                        <FaCheck className="text-green-600" size={14} />
                      ) : (
                        <FaTimes className="text-red-600" size={14} />
                      )}
                    </div>
                    <div className="flex-1">
                      <div className="font-medium text-sm">{card.question}</div>
                      {!card.skipped && (
                        <div className="mt-1 text-sm">
                          <div className="text-gray-600">
                            Your answer: <span className={card.isCorrect ? "text-green-700" : "text-red-700"}>
                              {card.userAnswer || "(empty)"}
                            </span>
                          </div>
                          {!card.isCorrect && (
                            <div className="text-gray-600 mt-1">
                              Correct answer: <span className="text-green-700">{card.answer}</span>
                            </div>
                          )}
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              ))}
              
            {results.answeredCards.filter(card => showAllAnswers || (!card.isCorrect && !card.skipped)).length === 0 && (
              <div className="text-center py-4 text-gray-500">
                {showAllAnswers 
                  ? "No answers to display." 
                  : "No incorrect answers! Great job!"}
              </div>
            )}
          </div>
        </div>
        
        {/* Action Buttons */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <button
            className="py-3 bg-blue-600 hover:bg-blue-700 text-white rounded-lg font-medium flex items-center justify-center transition-colors"
            onClick={onPlayAgain}
          >
            <MdReplay size={20} className="mr-2" />
            Play Again
          </button>
          
          <a
            href="#"
            onClick={(e) => {
              e.preventDefault();
              window.history.back();
            }}
            className="py-3 bg-gray-100 hover:bg-gray-200 text-gray-800 rounded-lg font-medium flex items-center justify-center transition-colors"
          >
            <FaArrowLeftLong size={16} className="mr-2" />
            Back
          </a>
        </div>
        
        {/* Share Results */}
        <div className="mt-6 pt-4 border-t border-gray-200">
          <h3 className="font-medium text-gray-800 mb-3">Share Your Results</h3>
          <div className="flex gap-2">
            <button
              className="flex-1 py-2 bg-blue-500 hover:bg-blue-600 text-white rounded-lg flex items-center justify-center transition-colors"
              onClick={() => shareResults('twitter')}
            >
              <FaTwitter size={16} className="mr-2" />
              Twitter
            </button>
            <button
              className="flex-1 py-2 bg-blue-800 hover:bg-blue-900 text-white rounded-lg flex items-center justify-center transition-colors"
              onClick={() => shareResults('facebook')}
            >
              <FaFacebook size={16} className="mr-2" />
              Facebook
            </button>
            <button
              className="flex-1 py-2 bg-gray-700 hover:bg-gray-800 text-white rounded-lg flex items-center justify-center transition-colors"
              onClick={() => shareResults('copy')}
            >
              <MdShare size={18} className="mr-2" />
              Copy
            </button>
          </div>
        </div>
      </div>
    </div>
  );
} 