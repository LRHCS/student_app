"use client";
import { useState, useEffect, useCallback, Suspense } from "react";
import { supabase } from "../utils/supabase/client";
import { MdKeyboardArrowLeft, MdKeyboardArrowRight } from "react-icons/md";
import { useSearchParams } from "next/navigation";
import Link from "next/link";
import { FaArrowLeftLong, FaShuffle } from "react-icons/fa6";

// Add new utility functions for spaced repetition
const calculateNextReview = (rating, lastInterval = 0, learningSettings) => {
  if (rating === "Easy") {
    return {
      nextReview: new Date(Date.now() + learningSettings.easyMultiplier * 24 * 60 * 60 * 1000),
      interval: learningSettings.easyMultiplier,
    };
  } else if (rating === "Normal") {
    return {
      nextReview: new Date(Date.now() + learningSettings.mediumMultiplier * 24 * 60 * 60 * 1000),
      interval: learningSettings.mediumMultiplier,
    };
  } else if (rating === "Difficult") {
    return {
      nextReview: new Date(Date.now() + learningSettings.difficultMultiplier * 24 * 60 * 60 * 1000),
      interval: learningSettings.difficultMultiplier,
    };
  } else {
    return {
      nextReview: new Date(Date.now() + learningSettings.baseInterval * 24 * 60 * 60 * 1000),
      interval: learningSettings.baseInterval,
    };
  }
};

// Add these utility functions at the top
const CONFIDENCE_LEVELS = ['Not Good', 'Good', 'Confident', 'Very Confident'];

const checkAnswer = (userAnswer, correctAnswer, settings) => {
  if (!userAnswer || !correctAnswer) return { match: "none", similarity: 0 };
  
  let processedUser = userAnswer;
  let processedCorrect = correctAnswer;
  
  if (!settings.caseSensitive) {
    processedUser = processedUser.toLowerCase();
    processedCorrect = processedCorrect.toLowerCase();
  }

  // Exact match
  if (processedUser === processedCorrect) {
    return { match: "exact", similarity: 1 };
  }

  // Remove punctuation and extra spaces if not strict
  if (!settings.strictMode) {
    const cleanString = (str) => str.replace(/[.,\/#!$%\^&\*;:{}=\-_`~()]/g, "")
                                   .replace(/\s+/g, " ").trim();
    processedUser = cleanString(processedUser);
    processedCorrect = cleanString(processedCorrect);
    
    if (processedUser === processedCorrect) {
      return { match: "exact", similarity: 1 };
    }
  }

  // Calculate word similarity
  const userWords = processedUser.split(/\s+/);
  const correctWords = processedCorrect.split(/\s+/);
  const commonWords = userWords.filter(word => correctWords.includes(word));
  
  const similarity = commonWords.length / Math.max(userWords.length, correctWords.length);
  
  if (similarity >= 0.8) return { match: "close", similarity };
  if (similarity >= 0.5) return { match: "partial", similarity };
  return { match: "none", similarity };
};

const adjustConfidence = (currentLevel, isCorrect) => {
  const currentIndex = CONFIDENCE_LEVELS.indexOf(currentLevel || 'Not Good');
  if (isCorrect) {
    return CONFIDENCE_LEVELS[Math.min(currentIndex + 1, CONFIDENCE_LEVELS.length - 1)];
  }
  return CONFIDENCE_LEVELS[Math.max(currentIndex - 1, 0)];
};
 
// Separate the main content into a new component
function FlashcardContent() {
  const [flashcards, setFlashcards] = useState([]);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [showAnswer, setShowAnswer] = useState(false);
  const [loading, setLoading] = useState(true);
  const [userRatings, setUserRatings] = useState({});
  const [showRatingButtons, setShowRatingButtons] = useState(false);
  const searchParams = useSearchParams();
  const mode = searchParams.get("mode") || "learning";
  const [userAnswer, setUserAnswer] = useState("");
  const [testResults, setTestResults] = useState({ correct: 0, total: 0 });
  const [showTestResult, setShowTestResult] = useState(false);
  const [answerFeedback, setAnswerFeedback] = useState(null);
  const [dueCards, setDueCards] = useState([]);
  const [currentInterval, setCurrentInterval] = useState(0);
  const [cardResults, setCardResults] = useState([]);
  const [normalModeStats, setNormalModeStats] = useState({ correct: 0, incorrect: 0 });
  const [testSettings, setTestSettings] = useState({
    caseSensitive: false,
    strictMode: false,
    showHints: true,
    autoAdvance: true
  });
  const [showSettings, setShowSettings] = useState(false);
  const [sessionStats, setSessionStats] = useState({
    total: 0,
    correct: 0,
    incorrect: 0,
    partialMatches: 0
  });
  const [learningSettings, setLearningSettings] = useState({
    baseInterval: 1,            // Default base interval in days
    difficultMultiplier: 1,     // "Difficult" -> review next day
    mediumMultiplier: 3,        // "Normal" -> review in 3 days
    easyMultiplier: 7           // "Easy" -> review in 7 days
  });
  const [isTransitioning, setIsTransitioning] = useState(false);
  const [isShuffled, setIsShuffled] = useState(false);

  const topic_id = searchParams.get("topic_id");

  // Function to shuffle the flashcards
  const shuffleFlashcards = useCallback(() => {
    setIsTransitioning(true);
    
    if (mode === "learning") {
      setDueCards(prevCards => {
        const shuffled = [...prevCards].sort(() => Math.random() - 0.5);
        return shuffled;
      });
    } else {
      setFlashcards(prevCards => {
        const shuffled = [...prevCards].sort(() => Math.random() - 0.5);
        return shuffled;
      });
    }
    
    // Reset to first card and hide answer
    setCurrentIndex(0);
    setShowAnswer(false);
    setIsShuffled(true);
    setTimeout(() => {
      setIsTransitioning(false);
    }, 300);
  }, [mode]);

  const handleAnswer = (isCorrect) => {
    // Update overall stats
    setNormalModeStats(prev => ({
      ...prev,
      correct: isCorrect ? prev.correct + 1 : prev.correct,
      incorrect: isCorrect ? prev.incorrect : prev.incorrect + 1
    }));

    // Update individual card results
    setCardResults(prev => {
      const newResults = [...prev];
      newResults[currentIndex] = isCorrect ? 'correct' : 'incorrect';
      return newResults;
    });

    handleNext();
  };

  const handleNext = useCallback(() => {
    setIsTransitioning(true);
    if (showAnswer) {
      setShowAnswer(false);
      setTimeout(() => {
        setCurrentIndex((prev) =>
          prev === flashcards.length - 1 ? 0 : prev + 1
        );
        setIsTransitioning(false);
      }, 300);
    } else {
      setCurrentIndex((prev) =>
        prev === flashcards.length - 1 ? 0 : prev + 1
      );
      setIsTransitioning(false);
    }
  }, [flashcards.length, showAnswer]);

  const handlePrev = useCallback(() => {
    setIsTransitioning(true);
    if (showAnswer) {
      setShowAnswer(false);
      setTimeout(() => {
        setCurrentIndex((prev) =>
          prev === 0 ? flashcards.length - 1 : prev - 1
        );
        setIsTransitioning(false);
      }, 300);
    } else {
      setCurrentIndex((prev) =>
        prev === 0 ? flashcards.length - 1 : prev - 1
      );
      setIsTransitioning(false);
    }
  }, [flashcards.length, showAnswer]);

  useEffect(() => {
    fetchFlashcards();
  }, []);

  // Keyboard shortcuts: Space or ArrowUp/ArrowDown flip card, ArrowLeft/ArrowRight for navigation.
  useEffect(() => {
    const handleKeyDown = (e) => {
      // Only use space for flipping cards when not in test mode
      if (mode !== "test" && (e.key === " " || e.key === "ArrowUp" || e.key === "ArrowDown")) {
        e.preventDefault();
        setShowAnswer((prev) => !prev);
      } else if (e.key === "ArrowLeft") {
        e.preventDefault();
        handlePrev();
      } else if (e.key === "ArrowRight") {
        e.preventDefault();
        handleNext();
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => {
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [handleNext, handlePrev, mode]);

  // Reset to front of card when changing index in learning mode
  useEffect(() => {
    if (mode === 'learning') {
      // Only set to front side if we're not currently transitioning between cards
      // This prevents the brief flash of front and then auto-flip
      if (!isTransitioning) {
        setShowAnswer(false);
      }
    }
  }, [currentIndex, mode, isTransitioning]);

  // Fetch lessons that have practice questions and extract individual flashcards.
  // If topic_id is provided in the URL, filter lessons by topic_id.
  const fetchFlashcards = async () => {
    setLoading(true);
    setIsShuffled(false);
    let query = supabase.from("lessons").select("id, title, practice_question");
    if (topic_id) {
      query = query.eq("topic_id", topic_id);
    }
    const { data: lessonsData, error } = await query;

    if (error) {
      console.error("Error fetching lessons:", error);
      setLoading(false);
      return;
    }

    const cards = [];
    const ratings = {};
    const now = new Date();

    lessonsData.forEach((lesson) => {
      if (lesson.practice_question?.questions) {
        lesson.practice_question.questions.forEach((q) => {
          const card = {
            ...q,
            lessonTitle: lesson.title,
            lessonId: lesson.id,
            nextReview: q.nextReview ? new Date(q.nextReview) : now,
            interval: q.interval || 0
          };
          cards.push(card);
          
          if (q.rating) {
            ratings[`${lesson.id}_${q.question}`] = q.rating;
          }
        });
      }
    });

    setFlashcards(cards);
    setUserRatings(ratings);

    // For learning mode, filter cards due for review
    if (mode === 'learning') {
      const dueCards = cards.filter(card => {
        const reviewDate = new Date(card.nextReview);
        return reviewDate <= now;
      });
      setDueCards(dueCards);
      setCurrentIndex(0);
      setShowAnswer(false); // Ensure we start with the front of the card
    }

    setLoading(false);
  };

  // Initialize cardResults when flashcards are loaded
  useEffect(() => {
    if (flashcards.length > 0) {
      setCardResults(new Array(flashcards.length).fill(null));
    }
  }, [flashcards.length]);

  const renderProgressBar = () => {
    const segmentWidth = 100 / flashcards.length;
    return (
      <div className="w-full h-2.5 bg-gray-700 rounded-full overflow-hidden flex">
        {cardResults.map((result, index) => (
          <div
            key={index}
            className={`h-full transition-all duration-300 ${
              index === currentIndex ? 'bg-blue-500' :
              result === 'correct' ? 'bg-green-500' :
              result === 'incorrect' ? 'bg-red-500' :
              'bg-gray-700'
            }`}
            style={{ width: `${segmentWidth}%` }}
          />
        ))}
      </div>
    );
  };

  const handleRating = async (rating) => {
    const currentCard = mode === "learning" ? dueCards[currentIndex] : flashcards[currentIndex];
    const timestamp = new Date().toISOString();
    
    // Calculate next review time based on rating
    const { nextReview, interval } = calculateNextReview(rating, currentCard.interval, learningSettings);
    
    try {
      const { data: lessonData, error: fetchError } = await supabase
        .from('lessons')
        .select('practice_question')
        .eq('id', currentCard.lessonId)
        .single();

      if (fetchError) throw fetchError;

      const updatedQuestions = lessonData.practice_question.questions.map((q) => {
        if (q.question === currentCard.question && q.answer === currentCard.answer) {
          return {
            ...q,
            rating: rating,
            lastRated: timestamp,
            nextReview: nextReview.toISOString(),
            interval: interval
          };
        }
        return q;
      });

      await supabase
        .from('lessons')
        .update({
          practice_question: {
            ...lessonData.practice_question,
            questions: updatedQuestions
          }
        })
        .eq('id', currentCard.lessonId);

      // Update local state
      setUserRatings(prev => ({
        ...prev,
        [`${currentCard.lessonId}_${currentCard.question}`]: rating
      }));
      
      if (mode === 'learning') {
        // Set transitioning flag to prevent auto-flip
        setIsTransitioning(true);
        
        // Reset to show the front of the card
        setShowAnswer(false);
        setShowRatingButtons(false);
        
        // Remove current card from due cards
        setDueCards(prev => {
          const newCards = prev.filter(card => 
            !(card.question === currentCard.question && card.answer === currentCard.answer)
          );
          // Reset currentIndex if needed
          if (currentIndex >= newCards.length) {
            setCurrentIndex(0);
          }
          
          // Clear transitioning flag after state updates are complete
          setTimeout(() => {
            setIsTransitioning(false);
          }, 50);
          
          return newCards;
        });

        // Update the flashcards array to reflect the new review time
        setFlashcards(prev => prev.map(card => {
          if (card.question === currentCard.question && card.answer === currentCard.answer) {
            return {
              ...card,
              nextReview: nextReview.toISOString(),
              interval: interval,
              rating: rating
            };
          }
          return card;
        }));
      }

    } catch (error) {
      console.error('Error saving rating:', error);
    }
  };

  const getRatingColor = (rating) => {
    const colors = {
      'Easy': 'bg-green-500 hover:bg-green-600',
      'Normal': 'bg-blue-500 hover:bg-blue-600',
      'Difficult': 'bg-red-500 hover:bg-red-600',
    };
    return colors[rating] || 'bg-gray-500';
  };

  // Function to check answer similarity
  const checkAnswerSimilarity = (userAnswer, correctAnswer) => {
    const userWords = userAnswer.toLowerCase().split(/\s+/);
    const correctWords = correctAnswer.toLowerCase().split(/\s+/);
    const commonWords = userWords.filter(word => correctWords.includes(word));
    
    if (userAnswer.toLowerCase() === correctAnswer.toLowerCase()) {
      return "exact";
    } else if (commonWords.length > 0) {
      return "partial";
    }
    return "none";
  };

  // Handle test mode answer submission
  const handleTestAnswer = () => {
    const currentCard = flashcards[currentIndex];
    const { match, similarity } = checkAnswer(userAnswer, currentCard.answer, testSettings);
    
    let feedback;
    let confidenceAdjustment;
    
    switch (match) {
      case "exact":
        feedback = { type: "exact", message: "Perfect match!" };
        confidenceAdjustment = true;
        setSessionStats(prev => ({
          ...prev,
          correct: prev.correct + 1,
          total: prev.total + 1
        }));
        break;
      case "close":
        feedback = { 
          type: "close", 
          message: "Very close! Would you like to mark this as correct?" 
        };
        setSessionStats(prev => ({
          ...prev,
          partialMatches: prev.partialMatches + 1,
          total: prev.total + 1
        }));
        break;
      case "partial":
        feedback = { 
          type: "partial", 
          message: `Partial match (${Math.round(similarity * 100)}% similar). Is this correct?` 
        };
        setSessionStats(prev => ({
          ...prev,
          partialMatches: prev.partialMatches + 1,
          total: prev.total + 1
        }));
        break;
      default:
        feedback = { 
          type: "wrong", 
          message: "Incorrect. Try again or view the correct answer." 
        };
        confidenceAdjustment = false;
        setSessionStats(prev => ({
          ...prev,
          incorrect: prev.incorrect + 1,
          total: prev.total + 1
        }));
    }

    setAnswerFeedback(feedback);

    if (confidenceAdjustment !== undefined) {
      const newConfidence = adjustConfidence(
        userRatings[`${currentCard.lessonId}_${currentCard.question}`],
        confidenceAdjustment
      );
      handleRating(newConfidence);
    }

    if (testSettings.autoAdvance && (match === "exact" || match === "none")) {
      setTimeout(() => {
        setUserAnswer("");
        setAnswerFeedback(null);
        handleNext();
      }, 1500);
    }
  };

  // Handle user decision for partial matches
  const handlePartialMatchDecision = (isCorrect) => {
    if (isCorrect) {
      handleRating("Confident");
      setTestResults(prev => ({ ...prev, correct: prev.correct + 1 }));
    } else {
      handleRating("Not Good");
    }
    setAnswerFeedback(null);
    setUserAnswer("");
    handleNext();
  };

  const renderContent = () => {
    switch (mode) {
      case "normal":
        return (
          <div className="flex items-center justify-center min-h-screen w-full">
            <div className="w-full max-w-2xl">
              {/* Progress Bar */}
              <div className="mb-6 px-4">
                {renderProgressBar()}
                <div className="flex justify-between items-center mt-2 text-sm px-1">
                  <span className="text-green-400">Correct: {normalModeStats.correct}</span>
                  <span className="text-gray-400">{currentIndex + 1} of {flashcards.length} cards</span>
                  <span className="text-red-400">Wrong: {normalModeStats.incorrect}</span>
                </div>
              </div>

              {/* Shuffle Button */}
              <div className="mb-4 flex justify-center">
                <button 
                  onClick={shuffleFlashcards}
                  className={`flex items-center gap-2 ${isShuffled ? 'bg-emerald-600 hover:bg-emerald-700' : 'bg-indigo-600 hover:bg-indigo-700'} text-white px-4 py-2 rounded-lg transition-all duration-300`}
                >
                  <FaShuffle size={16} />
                  {isShuffled ? 'Cards Shuffled' : 'Shuffle Cards'}
                </button>
              </div>

              {/* Flashcard */}
              <div className="mb-6 flex justify-center items-center">
                <div
                  onClick={() => !showAnswer && setShowAnswer(true)}
                  className="relative w-11/12 sm:w-[30vw] h-[40vh] sm:h-[50vh] cursor-pointer transition-transform duration-700"
                  style={{ 
                    transformStyle: "preserve-3d",
                    transform: showAnswer ? "rotateY(180deg)" : "rotateY(0deg)"
                  }}
                >
                  {/* Front Side (Question) */}
                  <div
                    className="absolute inset-0 flex flex-col items-center justify-center bg-white rounded-lg shadow-xl p-6 border border-gray-300"
                    style={{ 
                      backfaceVisibility: "hidden",
                      WebkitBackfaceVisibility: "hidden"
                    }}
                  >
                    <span className="text-2xl font-semibold p-4 flex-grow flex items-center text-center">
                      {flashcards[currentIndex].question}
                    </span>
                    <div className="text-gray-400 text-sm">Click to see answer</div>
                  </div>
                  {/* Back Side (Answer) */}
                  <div
                    className="absolute inset-0 flex flex-col items-center justify-center bg-white rounded-lg shadow-xl p-6 border border-gray-300"
                    style={{ 
                      backfaceVisibility: "hidden",
                      WebkitBackfaceVisibility: "hidden",
                      transform: "rotateY(180deg)"
                    }}
                  >
                    <span className="text-2xl font-semibold p-4 flex-grow flex items-center text-center">
                      {flashcards[currentIndex].answer}
                    </span>
                    <div className="flex gap-4 mt-4">
                      <button
                        onClick={() => handleAnswer(false)}
                        className="px-6 py-2 bg-red-500 text-white rounded-lg hover:bg-red-600 transition-colors"
                      >
                        I Was Wrong
                      </button>
                      <button
                        onClick={() => handleAnswer(true)}
                        className="px-6 py-2 bg-green-500 text-white rounded-lg hover:bg-green-600 transition-colors"
                      >
                        I Got It!
                      </button>
                    </div>
                  </div>
                </div>
              </div>

              {/* Navigation */}
              <div className="flex justify-center gap-4">
                <button onClick={handlePrev} className="text-blue-500 hover:text-blue-700">
                  <MdKeyboardArrowLeft size={24} />
                </button>
                <button onClick={handleNext} className="text-blue-500 hover:text-blue-700">
                  <MdKeyboardArrowRight size={24} />
                </button>
              </div>
            </div>
          </div>
        );

      case "learning":
        return (
          <div className="flex items-center justify-center min-h-screen w-full">
            <div className="w-full max-w-2xl">
              {dueCards.length === 0 ? (
                <div className="text-white text-center">
                  <h2 className="text-2xl font-bold mb-4">All caught up!</h2>
                  <p>No cards due for review.</p>
                </div>
              ) : (
                <>
                  {/* Progress Bar for Learning Mode */}
                  <div className="mb-6 px-4">
                    {renderProgressBar()}
                    <div className="text-gray-400 text-sm text-center mt-2">
                      {dueCards.length - currentIndex} of {dueCards.length} cards remaining
                    </div>
                  </div>
                  
                  {/* Shuffle Button */}
                  <div className="mb-4 flex justify-center">
                    <button 
                      onClick={shuffleFlashcards}
                      className={`flex items-center gap-2 ${isShuffled ? 'bg-emerald-600 hover:bg-emerald-700' : 'bg-indigo-600 hover:bg-indigo-700'} text-white px-4 py-2 rounded-lg transition-all duration-300`}
                    >
                      <FaShuffle size={16} />
                      {isShuffled ? 'Cards Shuffled' : 'Shuffle Cards'}
                    </button>
                  </div>
                  
                  {currentIndex < dueCards.length && (() => {
                    const card = dueCards[currentIndex];
                    return (
                      <div className="mb-6 flex justify-center items-center">
                        <div
                          onClick={() => {
                            if (!showAnswer) {
                              setShowAnswer(true);
                              setShowRatingButtons(true);
                            }
                          }}
                          className="relative w-11/12 sm:w-[30vw] h-[40vh] sm:h-[50vh] cursor-pointer transition-transform duration-700"
                          style={{ 
                            transformStyle: "preserve-3d",
                            transform: showAnswer ? "rotateY(180deg)" : "rotateY(0deg)"
                          }}
                        >
                          {/* Front Side (Question) */}
                          <div
                            className="absolute inset-0 flex items-center justify-center bg-white rounded-lg shadow-xl p-6 border border-gray-300"
                            style={{ 
                              backfaceVisibility: "hidden",
                              WebkitBackfaceVisibility: "hidden"
                            }}
                          >
                            <span className="text-2xl font-semibold p-4">
                              {card.question}
                            </span>
                          </div>
                          {/* Back Side (Answer) */}
                          <div
                            className="absolute inset-0 flex items-center justify-center bg-white rounded-lg shadow-xl p-6 border border-gray-300"
                            style={{ 
                              backfaceVisibility: "hidden",
                              WebkitBackfaceVisibility: "hidden",
                              transform: "rotateY(180deg)"
                            }}
                          >
                            <span className="text-2xl font-semibold p-4">
                              {card.answer}
                            </span>
                          </div>
                        </div>
                      </div>
                    );
                  })()}
                  {/* Always show Rating buttons */}
                  <div className="flex flex-wrap justify-center gap-3 mb-6">
                    {['Difficult', 'Normal', 'Easy'].map((rating) => (
                      <button
                        key={rating}
                        onClick={() => handleRating(rating)}
                        className={`${getRatingColor(rating)} text-white px-4 py-2 rounded-lg`}
                      >
                        {rating}
                      </button>
                    ))}
                  </div>
                  {/* Always show current confidence level */}
                  {currentIndex < dueCards.length && (() => {
                    const card = dueCards[currentIndex];
                    const cardKey = `${card.lessonId}_${card.question}`;
                    return (
                      <div className="mt-2 text-sm text-gray-400 text-center">
                        Confidence Level: {userRatings[cardKey] || "Not rated"}
                      </div>
                    );
                  })()}
                  <div className="text-center text-gray-400 mt-2">
                    {dueCards.length} cards left to review
                  </div>
                </>
              )}
            </div>
          </div>
        );

      case "test":
        return (
          <div className="flex items-center justify-center min-h-screen w-full">
            <div className="w-full max-w-2xl px-4">
              {showTestResult ? (
                <div className="text-center text-white">
                  <h2 className="text-2xl font-bold mb-4">Session Results</h2>
                  <div className="bg-white/10 rounded-lg p-6 mb-6">
                    <p className="text-xl mb-4">
                      Score: {((sessionStats.correct / sessionStats.total) * 100).toFixed(1)}%
                    </p>
                    <div className="grid grid-cols-2 gap-4 text-sm">
                      <div className="bg-green-500/20 p-3 rounded">
                        Correct: {sessionStats.correct}
                      </div>
                      <div className="bg-red-500/20 p-3 rounded">
                        Incorrect: {sessionStats.incorrect}
                      </div>
                      <div className="bg-yellow-500/20 p-3 rounded">
                        Partial Matches: {sessionStats.partialMatches}
                      </div>
                      <div className="bg-blue-500/20 p-3 rounded">
                        Total Cards: {sessionStats.total}
                      </div>
                    </div>
                  </div>
                  <button
                    onClick={() => {
                      setShowTestResult(false);
                      setCurrentIndex(0);
                      setSessionStats({
                        total: 0,
                        correct: 0,
                        incorrect: 0,
                        partialMatches: 0
                      });
                    }}
                    className="px-6 py-2 bg-blue-500 text-white rounded-lg hover:bg-blue-600"
                  >
                    Try Again
                  </button>
                </div>
              ) : (
                <>
                  <div className="bg-white rounded-lg shadow-xl p-6 mb-6">
                    <div className="flex justify-between items-center mb-4">
                      <h3 className="text-xl font-semibold">
                        {flashcards[currentIndex].question}
                      </h3>
                      <div className="flex gap-2">
                        <button
                          onClick={shuffleFlashcards}
                          className={`text-gray-500 hover:text-gray-700 ${isShuffled ? 'text-emerald-600 hover:text-emerald-700' : ''}`}
                          title={isShuffled ? 'Cards Shuffled' : 'Shuffle Cards'}
                        >
                          <FaShuffle className="w-5 h-5" />
                        </button>
                        <button
                          onClick={() => setShowSettings(!showSettings)}
                          className="text-gray-500 hover:text-gray-700"
                        >
                          <svg className="w-6 h-6" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10.325 4.317c.426-1.756 2.924-1.756 3.35 0a1.724 1.724 0 002.573 1.066c1.543-.94 3.31.826 2.37 2.37a1.724 1.724 0 001.065 2.572c1.756.426 1.756 2.924 0 3.35a1.724 1.724 0 00-1.066 2.573c.94 1.543-.826 3.31-2.37 2.37a1.724 1.724 0 00-2.572 1.065c-.426 1.756-2.924 1.756-3.35 0a1.724 1.724 0 00-2.573-1.066c-1.543.94-3.31-.826-2.37-2.37a1.724 1.724 0 00-1.065-2.572c-1.756-.426-1.756-2.924 0-3.35a1.724 1.724 0 001.066-2.573c-.94-1.543.826-3.31 2.37-2.37.996.608 2.296.07 2.572-1.065z" />
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
                          </svg>
                        </button>
                      </div>
                    </div>

                    {showSettings && (
                      <div className="mb-4 p-4 bg-gray-50 rounded-lg">
                        <h4 className="font-medium mb-2">Test Settings</h4>
                        <div className="space-y-2">
                          <label className="flex items-center">
                            <input
                              type="checkbox"
                              checked={testSettings.caseSensitive}
                              onChange={(e) => setTestSettings(prev => ({
                                ...prev,
                                caseSensitive: e.target.checked
                              }))}
                              className="mr-2"
                            />
                            Case Sensitive
                          </label>
                          <label className="flex items-center">
                            <input
                              type="checkbox"
                              checked={testSettings.strictMode}
                              onChange={(e) => setTestSettings(prev => ({
                                ...prev,
                                strictMode: e.target.checked
                              }))}
                              className="mr-2"
                            />
                            Strict Mode (exact match required)
                          </label>
                          <label className="flex items-center">
                            <input
                              type="checkbox"
                              checked={testSettings.showHints}
                              onChange={(e) => setTestSettings(prev => ({
                                ...prev,
                                showHints: e.target.checked
                              }))}
                              className="mr-2"
                            />
                            Show Hints
                          </label>
                          <label className="flex items-center">
                            <input
                              type="checkbox"
                              checked={testSettings.autoAdvance}
                              onChange={(e) => setTestSettings(prev => ({
                                ...prev,
                                autoAdvance: e.target.checked
                              }))}
                              className="mr-2"
                            />
                            Auto Advance
                          </label>
                        </div>
                      </div>
                    )}

                    <textarea
                      value={userAnswer}
                      onChange={(e) => setUserAnswer(e.target.value)}
                      className="w-full p-3 border rounded-lg mb-4 min-h-[100px]"
                      placeholder="Type your answer here..."
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' && e.ctrlKey) {
                          e.preventDefault();
                          handleTestAnswer();
                        }
                      }}
                    />

                    {testSettings.showHints && !answerFeedback && (
                      <div className="text-sm text-gray-500 mb-4">
                        Hint: {flashcards[currentIndex].answer.length} characters
                      </div>
                    )}

                    {answerFeedback && (
                      <div className={
                        "p-4 rounded-lg mb-4 " +
                        (answerFeedback.type === "exact"
                          ? "bg-green-100 text-green-700"
                          : answerFeedback.type === "close"
                          ? "bg-blue-100 text-blue-700"
                          : answerFeedback.type === "partial"
                          ? "bg-yellow-100 text-yellow-700"
                          : "bg-red-100 text-red-700")
                      }>
                        <p className="font-medium">{answerFeedback.message}</p>
                        <p className="text-sm mt-1">
                          Correct answer: {flashcards[currentIndex].answer}
                        </p>
                        {(answerFeedback.type === "close" || answerFeedback.type === "partial") && (
                          <div className="flex gap-2 mt-2">
                            <button
                              onClick={() => handlePartialMatchDecision(true)}
                              className="px-3 py-1 bg-green-500 text-white rounded"
                            >
                              Mark Correct
                            </button>
                            <button
                              onClick={() => handlePartialMatchDecision(false)}
                              className="px-3 py-1 bg-red-500 text-white rounded"
                            >
                              Mark Incorrect
                            </button>
                          </div>
                        )}
                      </div>
                    )}
                  </div>

                  <div className="flex gap-2">
                    <button
                      onClick={handleTestAnswer}
                      className="flex-1 py-2 bg-blue-500 text-white rounded-lg hover:bg-blue-600"
                    >
                      Check Answer (Ctrl + Enter)
                    </button>
                    {answerFeedback && !testSettings.autoAdvance && (
                      <button
                        onClick={() => {
                          setUserAnswer("");
                          setAnswerFeedback(null);
                          handleNext();
                        }}
                        className="px-4 py-2 bg-gray-500 text-white rounded-lg hover:bg-gray-600"
                      >
                        Next
                      </button>
                    )}
                  </div>
                </>
              )}
            </div>
          </div>
        );
    }
  };

  useEffect(() => {
    if (mode === 'learning' && dueCards.length > 0 && currentIndex >= dueCards.length) {
      setCurrentIndex(0);
    }
  }, [dueCards, currentIndex, mode]);

  return (
    <div className="bg-neutral-900 min-h-screen">
      <div className="top-4 left-4 absolute">
        <a onClick={() => history.back()} className="hover:underline font-bold text-white flex items-center gap-2">
          <FaArrowLeftLong className="text-xl" /> Back
        </a>
      </div>
      
      <div className="p-4 flex flex-col items-center justify-center">
        {loading ? (
          <div className="text-gray-600">Loading flashcards...</div>
        ) : flashcards.length === 0 ? (
          <div className="text-white">
            No flashcards available. Add practice questions in your lessons.
          </div>
        ) : (
          renderContent()
        )}
      </div>
    </div>
  );
}

// Main component wrapped with Suspense
export default function FlashcardsPage() {
  return (
    <Suspense fallback={
      <div className="min-h-screen flex items-center justify-center">
        <div className="text-white text-xl">Loading...</div>
      </div>
    }>
      <FlashcardContent />
    </Suspense>
  );
} 