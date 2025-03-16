"use client";

import { useState, useEffect, useRef } from "react";
import { useSearchParams, useRouter } from "next/navigation";
import { supabase } from "../utils/supabase/client";
import Link from "next/link";
import { FaArrowLeft, FaClock, FaCheck, FaTimes } from "react-icons/fa";
import { MdTimer, MdTimerOff, MdPlayArrow, MdPause, MdSettings } from "react-icons/md";
import { FaRegLightbulb, FaLightbulb } from "react-icons/fa";
import { trackFlashcardAchievements } from "../utils/achievementTracker";
import { useAchievement } from "../components/AchievementService";
import { useUser } from "../contexts/UserContext";
import TimedChallengeSetup from "./TimedChallengeSetup";
import TimedChallengeGame from "./TimedChallengeGame";
import TimedChallengeResults from "./TimedChallengeResults";

export default function TimedChallengePage() {
  const searchParams = useSearchParams();
  const router = useRouter();
  const examId = searchParams.get("exam_id");
  const { user } = useUser();
  const { triggerAchievement } = useAchievement();
  
  // Game states
  const [gameState, setGameState] = useState("setup"); // setup, playing, results
  const [flashcards, setFlashcards] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  
  // Game settings
  const [gameSettings, setGameSettings] = useState({
    duration: 60, // seconds
    questionTypes: ["multiple-choice", "fill-in-blank"],
    difficulty: "medium",
    cardCount: 10
  });
  
  // Game results
  const [gameResults, setGameResults] = useState({
    score: 0,
    totalQuestions: 0,
    correctAnswers: 0,
    incorrectAnswers: 0,
    skippedQuestions: 0,
    timeSpent: 0,
    answeredCards: []
  });

  useEffect(() => {
    if (examId) {
      fetchFlashcards();
    } else {
      setLoading(false);
      setError("No exam ID provided. Please select an exam to continue.");
    }
  }, [examId]);

  const fetchFlashcards = async () => {
    setLoading(true);
    setError(null);
    
    try {
      const { data: examData, error: examError } = await supabase
        .from("exams")
        .select("flashcards, title")
        .eq("id", examId)
        .single();

      if (examError) throw examError;

      if (examData && examData.flashcards && examData.flashcards.questions) {
        // Process flashcards for the game
        const processedCards = examData.flashcards.questions.map(card => ({
          ...card,
          // Add properties needed for the game
          answered: false,
          userAnswer: null,
          isCorrect: null,
          questionType: null // Will be assigned when game starts
        }));
        
        setFlashcards(processedCards);
      } else {
        setFlashcards([]);
        setError("No flashcards found for this exam. Please add some flashcards first.");
      }
    } catch (err) {
      console.error("Error fetching flashcards:", err);
      setError("Failed to load flashcards. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  const startGame = (settings) => {
    // Update settings
    setGameSettings(settings);
    
    // Prepare game cards based on settings
    const gameCards = prepareGameCards(settings);
    
    if (gameCards.length === 0) {
      setError("Not enough flashcards available for the selected settings.");
      return;
    }
    
    setFlashcards(gameCards);
    setGameState("playing");
    
    // Track achievement
    if (user) {
      trackFlashcardAchievements(user.id, "started_timed_challenge", triggerAchievement);
    }
  };

  const prepareGameCards = (settings) => {
    // Shuffle and select cards based on settings
    const shuffled = [...flashcards].sort(() => 0.5 - Math.random());
    
    // Select the number of cards specified in settings
    const selectedCards = shuffled.slice(0, Math.min(settings.cardCount, shuffled.length));
    
    // Assign question types to cards
    return selectedCards.map((card, index) => {
      // Alternate between question types or randomly assign based on settings
      const questionType = settings.questionTypes[index % settings.questionTypes.length];
      
      return {
        ...card,
        questionType,
        answered: false,
        userAnswer: null,
        isCorrect: null,
        // For multiple choice, generate options
        options: questionType === "multiple-choice" ? generateOptions(card, shuffled) : null
      };
    });
  };

  const generateOptions = (card, allCards) => {
    // Create distractors from other cards' answers
    const correctAnswer = card.answer;
    const otherAnswers = allCards
      .filter(c => c.id !== card.id)
      .map(c => c.answer)
      .sort(() => 0.5 - Math.random())
      .slice(0, 3);
    
    // Combine correct answer with distractors and shuffle
    const options = [correctAnswer, ...otherAnswers].sort(() => 0.5 - Math.random());
    
    // Return the options with the index of the correct answer marked
    return options;
  };

  const endGame = (results) => {
    setGameResults(results);
    setGameState("results");
    
    // Track achievement
    if (user) {
      trackFlashcardAchievements(user.id, "completed_timed_challenge", triggerAchievement);
      
      // Additional achievements based on performance
      if (results.correctAnswers / results.totalQuestions >= 0.8) {
        trackFlashcardAchievements(user.id, "timed_challenge_expert", triggerAchievement);
      }
    }
  };

  const resetGame = () => {
    setGameState("setup");
    // Reset cards
    fetchFlashcards();
  };

  // Render appropriate component based on game state
  return (
    <div className="container mx-auto px-4 py-8 max-w-4xl">
      <div className="mb-6 flex items-center">
        <a onClick={() => router.back()} className="flex items-center text-blue-600 hover:text-blue-800 cursor-pointer">
          <FaArrowLeft className="mr-2" />
          <span>Back</span>
        </a>
        <h1 className="text-2xl font-bold text-center flex-grow">Timed Challenge</h1>
      </div>

      {loading ? (
        <div className="flex flex-col items-center justify-center py-12">
          <div className="w-12 h-12 border-4 border-blue-600 border-t-transparent rounded-full animate-spin"></div>
          <p className="mt-4 text-gray-600">Loading flashcards...</p>
        </div>
      ) : error ? (
        <div className="bg-red-50 border border-red-200 text-red-700 px-4 py-3 rounded-lg">
          <p>{error}</p>
          <a onClick={() => router.back()} className="mt-2 inline-block text-red-700 underline">
            Back
          </a>
        </div>
      ) : (
        <>
          {gameState === "setup" && (
            <TimedChallengeSetup 
              flashcards={flashcards}
              onStart={startGame}
              initialSettings={gameSettings}
            />
          )}
          
          {gameState === "playing" && (
            <TimedChallengeGame 
              flashcards={flashcards}
              settings={gameSettings}
              onEnd={endGame}
            />
          )}
          
          {gameState === "results" && (
            <TimedChallengeResults 
              results={gameResults}
              settings={gameSettings}
              onPlayAgain={resetGame}
              examId={examId}
            />
          )}
        </>
      )}
    </div>
  );
} 