"use client";

import { useState, useEffect, useRef } from "react";
import { MdTimer, MdSkipNext, MdCheck, MdClose, MdInfoOutline } from "react-icons/md";
import { FaCheck, FaTimes } from "react-icons/fa";

export default function TimedChallengeGame({ flashcards, settings, onEnd }) {
  const [currentCardIndex, setCurrentCardIndex] = useState(0);
  const [timeLeft, setTimeLeft] = useState(settings.duration);
  const [userAnswer, setUserAnswer] = useState("");
  const [gameCards, setGameCards] = useState([...flashcards]);
  const [showFeedback, setShowFeedback] = useState(false);
  const [isCorrect, setIsCorrect] = useState(null);
  const [score, setScore] = useState(0);
  const [answeredCount, setAnsweredCount] = useState(0);
  const [correctCount, setCorrectCount] = useState(0);
  const [incorrectCount, setIncorrectCount] = useState(0);
  const [skippedCount, setSkippedCount] = useState(0);
  const [cardStartTime, setCardStartTime] = useState(Date.now());
  const [cardsCompleted, setCardsCompleted] = useState(0);
  
  const inputRef = useRef(null);
  const timerRef = useRef(null);
  const startTimeRef = useRef(Date.now());
  
  // Shuffle the game cards
  const shuffleCards = () => {
    const shuffled = [...gameCards];
    for (let i = shuffled.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
    }
    return shuffled;
  };
  
  // Reset a card to its original state
  const resetCard = (card) => {
    return {
      ...card,
      answered: false,
      userAnswer: null,
      isCorrect: null,
      skipped: false
    };
  };
  
  // Initialize the game
  useEffect(() => {
    // Set initial card start time
    setCardStartTime(Date.now());
    
    // Focus on input if it's a fill-in-blank question
    if (inputRef.current && getCurrentCard().questionType === "fill-in-blank") {
      inputRef.current.focus();
    }
    
    // Start the timer
    startTimeRef.current = Date.now();
    timerRef.current = setInterval(() => {
      setTimeLeft(prev => {
        if (prev <= 1) {
          // Time's up, end the game
          clearInterval(timerRef.current);
          // Wait a moment to ensure any pending answer submissions are processed
          setTimeout(() => {
            handleGameEnd();
          }, 500);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    
    // Clean up timer on unmount
    return () => {
      if (timerRef.current) {
        clearInterval(timerRef.current);
      }
    };
  }, []);
  
  // Add console logging to debug
  useEffect(() => {
    console.log("Current state:", {
      currentCardIndex,
      score,
      correctCount,
      incorrectCount,
      skippedCount,
      answeredCount,
      cardsCompleted,
      gameCards: gameCards.map(c => ({ 
        question: c.question,
        answered: c.answered,
        isCorrect: c.isCorrect
      }))
    });
  }, [score, correctCount, incorrectCount, skippedCount, answeredCount, currentCardIndex, cardsCompleted]);
  
  // Get the current card
  const getCurrentCard = () => {
    return gameCards[currentCardIndex] || {};
  };
  
  // Format time as MM:SS
  const formatTime = (seconds) => {
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${mins.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
  };
  
  // Calculate progress percentage
  const getProgressPercentage = () => {
    return (timeLeft / settings.duration) * 100;
  };
  
  // Calculate time-based points
  const calculateTimeBasedPoints = () => {
    const timeSpent = (Date.now() - cardStartTime) / 1000; // Time spent in seconds
    const maxPoints = 20; // Maximum points possible
    const minPoints = 5;  // Minimum points possible
    const maxTime = 15;   // Time at which points reach minimum (in seconds)
    
    // Calculate points based on time spent (linear decay)
    let points;
    if (timeSpent >= maxTime) {
      points = minPoints;
    } else {
      // Linear decay from maxPoints to minPoints over maxTime seconds
      points = maxPoints - ((maxPoints - minPoints) * (timeSpent / maxTime));
    }
    
    return Math.round(points);
  };
  
  // Handle answer submission
  const handleSubmitAnswer = () => {
    const currentCard = getCurrentCard();
    let isAnswerCorrect = false;
    
    if (currentCard.questionType === "multiple-choice") {
      // For multiple choice, use exact string matching for the selected option
      // We need to check if the selected option matches the correct answer
      // Both might have different formatting or whitespace, so normalize both
      const normalizedUserAnswer = userAnswer.toLowerCase().trim();
      const normalizedCorrectAnswer = currentCard.answer.toLowerCase().trim();
      
      // Debug information to help troubleshoot
      console.log('User selected (raw):', userAnswer);
      console.log('Correct answer (raw):', currentCard.answer);
      console.log('User selected (normalized):', normalizedUserAnswer);
      console.log('Correct answer (normalized):', normalizedCorrectAnswer);
      
      // Check if the normalized strings match
      isAnswerCorrect = normalizedUserAnswer === normalizedCorrectAnswer;
      
      // If not directly equal, try using a more flexible comparison
      if (!isAnswerCorrect) {
        // Try to find if the correct answer is contained in the selected option or vice versa
        isAnswerCorrect = 
          normalizedUserAnswer.includes(normalizedCorrectAnswer) || 
          normalizedCorrectAnswer.includes(normalizedUserAnswer);
      }
      
      // Log the result for debugging
      console.log('Is answer correct:', isAnswerCorrect);
    } else {
      // For fill-in-blank, check if the answer is similar enough
      isAnswerCorrect = checkAnswerSimilarity(userAnswer, currentCard.answer);
    }
    
    // Update card with answer
    const updatedCards = [...gameCards];
    updatedCards[currentCardIndex] = {
      ...currentCard,
      answered: true,
      userAnswer,
      isCorrect: isAnswerCorrect
    };
    
    // Update state
    setGameCards(updatedCards);
    setIsCorrect(isAnswerCorrect);
    setShowFeedback(true);
    
    // Calculate time-based points
    const earnedPoints = isAnswerCorrect ? calculateTimeBasedPoints() : 0;
    
    // Update score and counts
    if (isAnswerCorrect) {
      setScore(prev => prev + earnedPoints);
      setCorrectCount(prev => prev + 1);
      
      // Log the points earned
      console.log(`Points earned: ${earnedPoints} (answered in ${((Date.now() - cardStartTime) / 1000).toFixed(2)}s)`);
    } else {
      setIncorrectCount(prev => prev + 1);
    }
    setAnsweredCount(prev => prev + 1);
    setCardsCompleted(prev => prev + 1);
    
    // Show feedback for a short time, then move to next card
    setTimeout(() => {
      moveToNextCard();
    }, 1000);
  };
  
  // Check if user answer is similar to correct answer
  const checkAnswerSimilarity = (userAnswer, correctAnswer) => {
    if (!userAnswer || !correctAnswer) return false;
    
    // Normalize both strings for comparison
    const normalizeString = (str) => {
      return str
        .toLowerCase()
        .trim()
        .replace(/\s+/g, ' ')
        .replace(/[.,\/#!$%\^&\*;:{}=\-_`~()]/g, '');
    };
    
    const normalizedUser = normalizeString(userAnswer);
    const normalizedCorrect = normalizeString(correctAnswer);
    
    // Check for exact match after normalization
    if (normalizedUser === normalizedCorrect) return true;
    
    // Check if user answer is contained in correct answer or vice versa
    if (normalizedCorrect.includes(normalizedUser) || normalizedUser.includes(normalizedCorrect)) {
      // If one is a substring of the other, check the length ratio
      const lengthRatio = Math.min(normalizedUser.length, normalizedCorrect.length) / 
                          Math.max(normalizedUser.length, normalizedCorrect.length);
      
      // If the length ratio is high enough, consider it correct
      if (lengthRatio > 0.8) return true;
    }
    
    // Calculate Levenshtein distance for similarity
    const levenshteinDistance = (a, b) => {
      const matrix = Array(a.length + 1).fill().map(() => Array(b.length + 1).fill(0));
      
      for (let i = 0; i <= a.length; i++) matrix[i][0] = i;
      for (let j = 0; j <= b.length; j++) matrix[0][j] = j;
      
      for (let i = 1; i <= a.length; i++) {
        for (let j = 1; j <= b.length; j++) {
          const cost = a[i - 1] === b[j - 1] ? 0 : 1;
          matrix[i][j] = Math.min(
            matrix[i - 1][j] + 1,
            matrix[i][j - 1] + 1,
            matrix[i - 1][j - 1] + cost
          );
        }
      }
      
      return matrix[a.length][b.length];
    };
    
    const distance = levenshteinDistance(normalizedUser, normalizedCorrect);
    const maxLength = Math.max(normalizedUser.length, normalizedCorrect.length);
    const similarityRatio = 1 - (distance / maxLength);
    
    // Consider it correct if similarity is high enough
    return similarityRatio > 0.8;
  };
  
  // Skip the current card
  const handleSkipCard = () => {
    const currentCard = getCurrentCard();
    
    // Update card as skipped
    const updatedCards = [...gameCards];
    updatedCards[currentCardIndex] = {
      ...currentCard,
      answered: true,
      skipped: true
    };
    
    setGameCards(updatedCards);
    setSkippedCount(prev => prev + 1);
    setCardsCompleted(prev => prev + 1);
    moveToNextCard();
  };
  
  // Move to the next card
  const moveToNextCard = () => {
    setUserAnswer("");
    setShowFeedback(false);
    setIsCorrect(null);
    
    // Reset the card start time for the next card
    setCardStartTime(Date.now());
    
    // If this was the last card in the array, cycle back to the beginning with shuffled cards
    if (currentCardIndex >= gameCards.length - 1) {
      // Reset all cards to unanswered state
      const resetCards = gameCards.map(card => resetCard(card));
      // Shuffle the cards for variety
      const shuffledCards = shuffleCards(resetCards);
      setGameCards(shuffledCards);
      setCurrentCardIndex(0);
    } else {
      // Otherwise, move to the next card
      setCurrentCardIndex(prev => prev + 1);
    }
    
    // Focus on input if it's a fill-in-blank question
    setTimeout(() => {
      const nextCardIndex = currentCardIndex >= gameCards.length - 1 ? 0 : currentCardIndex + 1;
      if (inputRef.current && gameCards[nextCardIndex]?.questionType === "fill-in-blank") {
        inputRef.current.focus();
      }
    }, 100);
  };
  
  // End the game
  const handleGameEnd = () => {
    // Clear the timer
    if (timerRef.current) {
      clearInterval(timerRef.current);
    }
    
    // Calculate time spent
    const timeSpent = settings.duration - timeLeft;
    
    // Time bonus is not really needed anymore as we're using time-based scoring
    // But let's keep a small time bonus for finishing with time left
    const timeBonus = Math.floor((timeLeft / settings.duration) * 3 * correctCount);
    const finalScore = score + timeBonus;
    
    // Log final stats for debugging
    console.log("FINAL GAME STATS:", {
      correctCount,
      incorrectCount,
      skippedCount,
      answeredCount,
      cardsCompleted,
      timeSpent,
      timeBonus,
      finalScore,
      answeredCards: gameCards.filter(card => card.answered).length
    });
    
    // Prepare results
    const results = {
      score: finalScore,
      totalQuestions: cardsCompleted,
      correctAnswers: correctCount,
      incorrectAnswers: incorrectCount,
      skippedQuestions: skippedCount,
      timeSpent,
      answeredCards: gameCards.filter(card => card.answered)
    };
    
    // End the game
    onEnd(results);
  };
  
  // Handle multiple choice selection
  const handleMultipleChoiceSelect = (option) => {
    // Set the state for display purposes
    setUserAnswer(option);
    
    // Auto-submit after a short delay, passing the selected option directly
    setTimeout(() => {
      handleSubmitAnswerWithOption(option);
    }, 300);
  };
  
  // Special version of handleSubmitAnswer for multiple choice that takes the option directly
  const handleSubmitAnswerWithOption = (selectedOption) => {
    const currentCard = getCurrentCard();
    let isAnswerCorrect = false;
    
    // For multiple choice, use the directly passed option parameter instead of userAnswer state
    if (currentCard.questionType === "multiple-choice") {
      const normalizedSelectedOption = selectedOption.toLowerCase().trim();
      const normalizedCorrectAnswer = currentCard.answer.toLowerCase().trim();
      
      // Debug information
      console.log('User selected (raw):', selectedOption);
      console.log('Correct answer (raw):', currentCard.answer);
      console.log('User selected (normalized):', normalizedSelectedOption);
      console.log('Correct answer (normalized):', normalizedCorrectAnswer);
      
      // Check if the selected option is exactly equal to the correct answer (ignoring case and whitespace)
      isAnswerCorrect = normalizedSelectedOption === normalizedCorrectAnswer;
      
      // If not directly equal, try using a more flexible comparison
      if (!isAnswerCorrect) {
        // Try to find if the correct answer is contained in the selected option or vice versa
        isAnswerCorrect = 
          normalizedSelectedOption.includes(normalizedCorrectAnswer) || 
          normalizedCorrectAnswer.includes(normalizedSelectedOption);
      }
      
      // Log the result for debugging
      console.log('Is answer correct:', isAnswerCorrect);
    } else {
      // For fill-in-blank, use the regular handler
      handleSubmitAnswer();
      return;
    }
    
    // Update card with answer
    const updatedCards = [...gameCards];
    updatedCards[currentCardIndex] = {
      ...currentCard,
      answered: true,
      userAnswer: selectedOption, // Use the direct parameter
      isCorrect: isAnswerCorrect
    };
    
    // Update state
    setGameCards(updatedCards);
    setIsCorrect(isAnswerCorrect);
    setShowFeedback(true);
    
    // Calculate time-based points
    const earnedPoints = isAnswerCorrect ? calculateTimeBasedPoints() : 0;
    
    // Update score and counts
    if (isAnswerCorrect) {
      setScore(prev => prev + earnedPoints);
      setCorrectCount(prev => prev + 1);
      
      // Log the points earned
      console.log(`Points earned: ${earnedPoints} (answered in ${((Date.now() - cardStartTime) / 1000).toFixed(2)}s)`);
    } else {
      setIncorrectCount(prev => prev + 1);
    }
    setAnsweredCount(prev => prev + 1);
    setCardsCompleted(prev => prev + 1);
    
    // Show feedback for a short time, then move to next card
    setTimeout(() => {
      moveToNextCard();
    }, 1000);
  };
  
  // Handle fill-in-blank input
  const handleInputChange = (e) => {
    setUserAnswer(e.target.value);
  };
  
  // Handle fill-in-blank submission
  const handleInputKeyDown = (e) => {
    if (e.key === 'Enter') {
      handleSubmitAnswer();
    }
  };
  
  const currentCard = getCurrentCard();
  
  return (
    <div className="bg-white rounded-lg shadow-md overflow-hidden">
      {/* Timer and Progress Bar */}
      <div className="bg-gray-100 p-4">
        <div className="flex justify-between items-center mb-2">
          <div className="flex items-center">
            <MdTimer className="text-blue-600 mr-2" size={20} />
            <span className="font-medium">{formatTime(timeLeft)}</span>
          </div>
          <div className="flex items-center gap-4">
            <span className="text-sm text-gray-600 flex items-center">
              <MdInfoOutline className="mr-1" size={16} />
              Completed: {cardsCompleted}
            </span>
            <span className="text-sm font-medium">
              Score: {score}
            </span>
          </div>
        </div>
        <div className="w-full bg-gray-300 rounded-full h-2.5">
          <div 
            className="bg-blue-600 h-2.5 rounded-full transition-all duration-1000"
            style={{ width: `${getProgressPercentage()}%` }}
          ></div>
        </div>
      </div>
      
      {/* Question Card */}
      <div className="p-6">
        <div className={`mb-8 p-6 rounded-lg ${showFeedback 
          ? isCorrect 
            ? "bg-green-50 border border-green-200" 
            : "bg-red-50 border border-red-200"
          : "bg-blue-50 border border-blue-200"
        }`}>
          <h3 className="text-lg font-medium mb-2">
            {currentCard.question}
          </h3>
          
          {/* Feedback when shown */}
          {showFeedback && (
            <div className={`mt-4 p-3 rounded-md ${isCorrect ? "bg-green-100" : "bg-red-100"}`}>
              <div className="flex items-center">
                {isCorrect 
                  ? <FaCheck className="text-green-600 mr-2" /> 
                  : <FaTimes className="text-red-600 mr-2" />
                }
                <span className={isCorrect ? "text-green-700" : "text-red-700"}>
                  {isCorrect 
                    ? `Correct! +${calculateTimeBasedPoints()} points` 
                    : "Incorrect!"
                  }
                </span>
              </div>
              {!isCorrect && (
                <div className="mt-2 text-sm">
                  <span className="font-medium">Correct answer:</span> {currentCard.answer}
                </div>
              )}
            </div>
          )}
        </div>
        
        {/* Answer Section */}
        {!showFeedback && (
          <div className="space-y-4">
            {currentCard.questionType === "multiple-choice" ? (
              <div className="grid grid-cols-1 gap-3">
                {currentCard.options?.map((option, index) => (
                  <button
                    key={index}
                    className={`p-3 border rounded-lg text-left hover:bg-blue-50 transition-colors ${
                      userAnswer === option ? "border-blue-500 bg-blue-50" : "border-gray-300"
                    }`}
                    onClick={() => handleMultipleChoiceSelect(option)}
                  >
                    {option}
                  </button>
                ))}
              </div>
            ) : (
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Your Answer
                </label>
                <input
                  ref={inputRef}
                  type="text"
                  className="w-full border border-gray-300 rounded-md p-3 focus:ring-blue-500 focus:border-blue-500"
                  placeholder="Type your answer here..."
                  value={userAnswer}
                  onChange={handleInputChange}
                  onKeyDown={handleInputKeyDown}
                />
                <button
                  className="mt-3 w-full py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-md transition-colors"
                  onClick={handleSubmitAnswer}
                  disabled={!userAnswer.trim()}
                >
                  Submit Answer
                </button>
              </div>
            )}
            
            <button
              className="w-full py-2 border border-gray-300 rounded-md text-gray-700 hover:bg-gray-100 transition-colors flex items-center justify-center"
              onClick={handleSkipCard}
            >
              <MdSkipNext className="mr-1" size={20} />
              Skip Question
            </button>
          </div>
        )}
      </div>
      
      {/* Stats Footer */}
      <div className="bg-gray-100 p-4 flex justify-between text-sm">
        <div className="flex items-center">
          <MdCheck className="text-green-600 mr-1" />
          <span>{correctCount} correct</span>
        </div>
        <div className="flex items-center">
          <MdClose className="text-red-600 mr-1" />
          <span>{incorrectCount} incorrect</span>
        </div>
        <div className="flex items-center">
          <MdSkipNext className="text-gray-600 mr-1" />
          <span>{skippedCount} skipped</span>
        </div>
      </div>
    </div>
  );
} 