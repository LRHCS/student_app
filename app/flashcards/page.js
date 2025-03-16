"use client";
import { useState, useEffect, useCallback, Suspense } from "react";
import { supabase } from "../utils/supabase/client";
import { MdKeyboardArrowLeft, MdKeyboardArrowRight } from "react-icons/md";
import { useSearchParams } from "next/navigation";
import Link from "next/link";
import { FaArrowLeftLong, FaShuffle } from "react-icons/fa6";
import { trackFlashcardAchievements } from "../utils/achievementTracker";
import { useAchievement } from "../components/AchievementService";
import { updateFlashcardUsage, updatePracticeQuestionUsage } from "../utils/trackFlashcardUsage";
import { useUser } from "../contexts/UserContext";
import { useRouter } from "next/navigation";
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
  
  const normalized1 = normalizeString(userAnswer);
  const normalized2 = normalizeString(correctAnswer);
  
  // Check if the strings are similar enough
  if (normalized1 === normalized2) return true;
  
  // Calculate similarity for fuzzy matching
  const calculateSimilarity = (a, b) => {
    if (a.length === 0) return b.length;
    if (b.length === 0) return a.length;
    
    const matrix = [];
    
    // Initialize matrix
    for (let i = 0; i <= b.length; i++) {
      matrix[i] = [i];
    }
    
    for (let i = 0; i <= a.length; i++) {
      matrix[0][i] = i;
    }
    
    // Fill matrix
    for (let i = 1; i <= b.length; i++) {
      for (let j = 1; j <= a.length; j++) {
        if (b.charAt(i-1) === a.charAt(j-1)) {
          matrix[i][j] = matrix[i-1][j-1];
        } else {
          matrix[i][j] = Math.min(
            matrix[i-1][j-1] + 1, // substitution
            matrix[i][j-1] + 1,   // insertion
            matrix[i-1][j] + 1    // deletion
          );
        }
      }
    }
    
    // Calculate similarity as a percentage
    const maxLength = Math.max(a.length, b.length);
    return 1 - (matrix[b.length][a.length] / maxLength);
  };
  
  const similarity = calculateSimilarity(normalized1, normalized2);
  
  // Consider it correct if similarity is greater than 80%
  return similarity > 0.8;
};

const adjustConfidence = (currentLevel, isCorrect) => {
  const currentIndex = CONFIDENCE_LEVELS.indexOf(currentLevel || 'Not Good');
  if (isCorrect) {
    return CONFIDENCE_LEVELS[Math.min(currentIndex + 1, CONFIDENCE_LEVELS.length - 1)];
  }
  return CONFIDENCE_LEVELS[Math.max(currentIndex - 1, 0)];
};

// Add this debouncing utility function near the top with other utility functions
const debounce = (func, wait) => {
  let timeout;
  return function(...args) {
    const context = this;
    clearTimeout(timeout);
    timeout = setTimeout(() => func.apply(context, args), wait);
  };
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
  const { user } = useUser();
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
  const { refreshAchievements } = useAchievement();
  const [isSharedUser, setIsSharedUser] = useState(false);
  const [showSharedUserModal, setShowSharedUserModal] = useState(false);

  const topic_id = searchParams.get("topic_id");
  const exam_id = searchParams.get("exam_id");
  const exam_ids = searchParams.get("exam_ids");

  const router = useRouter();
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

    // Track achievement progress after answering a card
    if (user) {
      const currentCard = flashcards[currentIndex];
      const correctAnswers = isCorrect ? normalModeStats.correct + 1 : normalModeStats.correct;
      const totalCards = correctAnswers + (isCorrect ? normalModeStats.incorrect : normalModeStats.incorrect + 1);
      
      // Use 0 as previous success rate for test mode since we're focusing on current performance
      trackFlashcardAchievements(
        user.id,
        correctAnswers,
        totalCards,
        0,
        currentCard.lessonId
      );
      
      // Refresh achievements after tracking
      refreshAchievements();
    }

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
    if (user) {
      // Check if the user is a shared user
      setIsSharedUser(user.is_shared_user || false);
      
      // If mode is learning and the user is a shared user, show modal
      if (mode === "learning" && (user.is_shared_user || false)) {
        setShowSharedUserModal(true);
      }
    }
  }, [user, mode]);

  useEffect(() => {
    fetchFlashcards();
  }, [topic_id, exam_id, exam_ids, mode]);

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

  // Fetch flashcards from either lessons or exams
  const fetchFlashcards = async () => {
    setLoading(true);
    setIsShuffled(false);
    
    // If exam_id is provided, fetch flashcards from the exams table
    if (exam_id) {
      try {
        const { data: examData, error: examError } = await supabase
          .from("exams")
          .select("id, title, flashcards")
          .eq("id", exam_id)
          .single();

        if (examError) throw examError;

        if (examData && examData.flashcards && examData.flashcards.questions) {
          const now = new Date();
          const cards = examData.flashcards.questions.map(card => ({
            ...card,
            examTitle: examData.title,
            examId: examData.id,
            nextReview: card.nextReview ? new Date(card.nextReview) : now,
            interval: card.interval || 0
          }));

          // Load user ratings
          const ratings = {};
          cards.forEach(card => {
            if (card.rating) {
              ratings[`${examData.id}_${card.question}`] = card.rating;
            }
          });

          setFlashcards(cards);
          setUserRatings(ratings);
          
          // Set due cards for learning mode
          if (mode === 'learning') {
            const dueCards = cards.filter(card => {
              const reviewDate = card.nextReview ? new Date(card.nextReview) : null;
              return reviewDate && reviewDate <= now;
            });
            setDueCards(dueCards);
          }
          
          // Initialize card results array
          setCardResults(new Array(cards.length).fill(null));
          
          // Track flashcard usage when a user starts a flashcard session
          if (user && user.id) {
            await updateFlashcardUsage(user.id, examData.id, 'exam');
          }
        } else {
          setFlashcards([]);
          setDueCards([]);
          setCardResults([]);
        }
        setLoading(false);
        return;
      } catch (err) {
        console.error("Error fetching exam flashcards:", err);
        setLoading(false);
        return;
      }
    }
    
    // If exam_ids is provided, fetch flashcards from multiple exams
    if (exam_ids) {
      try {
        const examIdsArray = exam_ids.split(',');
        
        const { data: examsData, error: examsError } = await supabase
          .from("exams")
          .select("id, title, flashcards")
          .in("id", examIdsArray)
          .not("flashcards", "is", null);

        if (examsError) throw examsError;

        const now = new Date();
        const allCards = [];
        const ratings = {};
        
        examsData.forEach(examData => {
          if (examData && examData.flashcards && examData.flashcards.questions) {
            const examCards = examData.flashcards.questions.map(card => ({
              ...card,
              examTitle: examData.title,
              examId: examData.id,
              nextReview: card.nextReview ? new Date(card.nextReview) : now,
              interval: card.interval || 0
            }));
            
            allCards.push(...examCards);
            
            // Load user ratings
            examCards.forEach(card => {
              if (card.rating) {
                ratings[`${examData.id}_${card.question}`] = card.rating;
              }
            });
          }
        });

        setFlashcards(allCards);
        setUserRatings(ratings);
        
        // Set due cards for learning mode
        if (mode === 'learning') {
          const dueCards = allCards.filter(card => {
            const reviewDate = card.nextReview ? new Date(card.nextReview) : null;
            return reviewDate && reviewDate <= now;
          });
          setDueCards(dueCards);
        }
        
        // Initialize card results array
        setCardResults(new Array(allCards.length).fill(null));
        
        // Track flashcard usage when a user starts a flashcard session
        if (user && user.id && examsData.length > 0) {
          await updateFlashcardUsage(user.id, examsData[0].id, 'exam');
        }
        
        setLoading(false);
        return;
      } catch (err) {
        console.error("Error fetching multiple exam flashcards:", err);
        setLoading(false);
        return;
      }
    }
    
    // Otherwise, fetch flashcards from lessons as before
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

    // Track flashcard or practice question usage when a user starts a session
    if (user && user.id && lessonsData && lessonsData.some(lesson => lesson.practice_question?.questions?.length > 0)) {
      // Only update if there are actual questions
      // Get the first lesson with questions to update its timestamp
      const lessonWithQuestions = lessonsData.find(lesson => lesson.practice_question?.questions?.length > 0);
      if (lessonWithQuestions) {
        // Determine if these are flashcards or practice questions based on the data structure
        const isPracticeQuestion = lessonWithQuestions.practice_question?.questions?.some(q => 
          q.type === 'practice' || q.type === 'quiz' || q.options || q.explanation
        );
        
        if (isPracticeQuestion) {
          await updatePracticeQuestionUsage(user.id, lessonWithQuestions.id, 'lesson');
        } else {
          await updateFlashcardUsage(user.id, lessonWithQuestions.id, 'lesson');
        }
      } else {
        // Default to flashcard usage if we can't determine
        await updateFlashcardUsage(user.id);
      }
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
    
    // Set due cards for learning mode
    if (mode === 'learning') {
      const dueCards = cards.filter(card => {
        const reviewDate = card.nextReview ? new Date(card.nextReview) : null;
        return reviewDate && reviewDate <= now;
      });
      setDueCards(dueCards);
    }
    
    // Initialize card results array
    setCardResults(new Array(cards.length).fill(null));
    setLoading(false);
  };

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

  // Add a state to track if a rating update is in progress
  const [isRatingInProgress, setIsRatingInProgress] = useState(false);

  // Replace the handleRating function with this optimized version
  const handleRating = async (rating) => {
    if (isRatingInProgress) return; // Prevent multiple rapid clicks
    
    setIsRatingInProgress(true);
    const currentCard = mode === "learning" ? dueCards[currentIndex] : flashcards[currentIndex];
    const timestamp = new Date().toISOString();
    
    // Calculate next review time based on rating
    const { nextReview, interval } = calculateNextReview(rating, currentCard.interval, learningSettings);
    
    // Immediately update local state for better responsiveness
    // Update UI immediately for responsive feedback
    if (mode === 'learning') {
      // First update the UI - this happens immediately
      setShowAnswer(false);
      setShowRatingButtons(false);
      
      // Update the due cards optimistically
      setDueCards(prev => {
        const newCards = prev.filter(card => 
          !(card.question === currentCard.question && card.answer === currentCard.answer)
        );
        
        // Reset currentIndex if needed
        if (currentIndex >= newCards.length) {
          setCurrentIndex(0);
        }
        
        return newCards;
      });
    } else {
      // Normal mode UI update
      setUserRatings(prev => ({
        ...prev,
        [`${currentCard.lessonId || currentCard.examId}_${currentCard.question}`]: rating
      }));
      
      setFlashcards(prev => prev.map((card, idx) => {
        if (idx === currentIndex) {
          return {
            ...card,
            rating: rating,
            lastRated: timestamp,
            nextReview: nextReview.toISOString(),
            interval: interval
          };
        }
        return card;
      }));
      
      // For normal mode, prepare to move to next card
      setTimeout(() => {
        setShowAnswer(false);
        setShowRatingButtons(false);
        handleNext();
      }, 300);
    }
    
    try {
      // Background database update - no need to block UI
      const updatePromise = (async () => {
        // If card is from an exam
        if (currentCard.examId) {
          const { data: examData, error: fetchError } = await supabase
            .from('exams')
            .select('flashcards')
            .eq('id', currentCard.examId)
            .single();

          if (fetchError) throw fetchError;

          const updatedQuestions = examData.flashcards.questions.map((q) => {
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

          // Update the exam with the updated flashcards and timestamp
          await supabase
            .from('exams')
            .update({
              flashcards: {
                ...examData.flashcards,
                questions: updatedQuestions
              },
              updated_at: timestamp
            })
            .eq('id', currentCard.examId);

          // Track flashcard usage in background
          if (user && user.id) {
            updateFlashcardUsage(user.id, currentCard.examId, 'exam').catch(console.error);
          }
        } 
        // If card is from a lesson
        else if (currentCard.lessonId) {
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

          // Update the lesson with the updated practice questions and timestamp
          await supabase
            .from('lessons')
            .update({
              practice_question: {
                ...lessonData.practice_question,
                questions: updatedQuestions
              },
              updated_at: timestamp,
              last_practice_questions_update: timestamp
            })
            .eq('id', currentCard.lessonId);
          
          // Determine if this is a practice question or flashcard
          const isPracticeQuestion = currentCard.type === 'practice' || 
                                    currentCard.type === 'quiz' || 
                                    currentCard.options || 
                                    currentCard.explanation;
          
          // Track the appropriate usage in background
          if (user && user.id) {
            if (isPracticeQuestion) {
              updatePracticeQuestionUsage(user.id, currentCard.lessonId, 'lesson').catch(console.error);
            } else {
              updateFlashcardUsage(user.id, currentCard.lessonId, 'lesson').catch(console.error);
            }
          }
        }
        
        // Track achievement progress after rating a card
        if (user) {
          // Get today's flashcard stats
          const correctAnswers = normalModeStats.correct || 0;
          const totalCards = correctAnswers + normalModeStats.incorrect || 0;
          
          // Calculate previous success rate (from before this session)
          let previousSuccessRate = 0;
          if (currentCard.lastRated) {
            // If the card was rated before, use the previous rating to estimate success rate
            previousSuccessRate = currentCard.rating === 'Easy' ? 100 : 
                                currentCard.rating === 'Normal' ? 75 : 
                                currentCard.rating === 'Difficult' ? 50 : 0;
          }
          
          // Track flashcard achievements using the appropriate ID (lesson or exam)
          try {
            await trackFlashcardAchievements(
              user.id,
              correctAnswers,
              totalCards,
              previousSuccessRate,
              currentCard.lessonId || currentCard.examId
            );
            
            // Refresh achievements after tracking - do this without awaiting
            refreshAchievements();
          } catch (achievementError) {
            console.error("Error tracking achievements:", achievementError);
          }
        }
        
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
      })();
      
      // Don't await this promise - let it run in the background
      updatePromise.catch(err => {
        console.error("Error updating card rating in background:", err);
      }).finally(() => {
        // We're setting this false regardless of success/failure of the background update
        // This ensures the UI remains responsive
        setTimeout(() => {
          setIsRatingInProgress(false);
        }, 100); // Small delay to prevent rapid clicking
      });
    } catch (err) {
      console.error("Error starting rating update:", err);
      setIsRatingInProgress(false);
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

  // Handle test mode answer submission
  const handleTestAnswer = () => {
    if (!userAnswer.trim()) return;
    
    const currentCard = flashcards[currentIndex];
    const correct = checkAnswerSimilarity(userAnswer, currentCard.answer);
    
    setAnswerFeedback(correct);
    setShowAnswer(true);
    setTestResults(prev => ({
      ...prev,
      correct: prev.correct + (correct ? 1 : 0),
      total: prev.total + 1
    }));
    
    // Update card result
    setCardResults(prev => {
      const newResults = [...prev];
      newResults[currentIndex] = correct ? 'correct' : 'incorrect';
      return newResults;
    });
    
    // Update session stats
    setSessionStats(prev => ({
      ...prev,
      total: prev.total + 1,
      correct: prev.correct + (correct ? 1 : 0),
      incorrect: prev.incorrect + (!correct ? 1 : 0)
    }));
    
    // Track usage and achievements after answering
    if (user && user.id) {
      const lessonId = currentCard.lessonId;
      const examId = currentCard.examId;
      
      if (lessonId || examId) {
        // Determine if this is a practice question or flashcard
        const isPracticeQuestion = currentCard.type === 'practice' || 
                                  currentCard.type === 'quiz' || 
                                  currentCard.options || 
                                  currentCard.explanation;
        
        // Track the appropriate usage
        if (isPracticeQuestion) {
          updatePracticeQuestionUsage(user.id, lessonId || examId, lessonId ? 'lesson' : 'exam');
        } else {
          updateFlashcardUsage(user.id, lessonId || examId, lessonId ? 'lesson' : 'exam');
        }
        
        trackFlashcardAchievements(
          user.id, 
          sessionStats.correct + (correct ? 1 : 0),
          sessionStats.total + 1,
          0,
          lessonId || examId
        );
        
        // Refresh achievements
        refreshAchievements();
      }
    }
    
    // Auto-advance to next card after delay if setting is enabled
    if (testSettings.autoAdvance) {
      setTimeout(() => {
        handleNext();
        setUserAnswer('');
        setAnswerFeedback(null);
      }, 1500);
    }
  };

  // Handle user decision for partial matches
  const handlePartialMatchDecision = (isCorrect) => {
    const currentCard = flashcards[currentIndex];
    
    if (isCorrect) {
      handleRating("Confident");
      setTestResults(prev => ({ ...prev, correct: prev.correct + 1 }));
    } else {
      handleRating("Not Good");
    }
    
    // Track usage based on card type
    if (user && user.id) {
      const lessonId = currentCard.lessonId;
      const examId = currentCard.examId;
      
      if (lessonId || examId) {
        // Determine if this is a practice question or flashcard
        const isPracticeQuestion = currentCard.type === 'practice' || 
                                  currentCard.type === 'quiz' || 
                                  currentCard.options || 
                                  currentCard.explanation;
        
        // Track the appropriate usage
        if (isPracticeQuestion) {
          updatePracticeQuestionUsage(user.id, lessonId || examId, lessonId ? 'lesson' : 'exam');
        } else {
          updateFlashcardUsage(user.id, lessonId || examId, lessonId ? 'lesson' : 'exam');
        }
      }
    }
    
    setAnswerFeedback(null);
    setUserAnswer("");
    handleNext();
  };

  // Create an optimized version of the rendering logic for learning mode
  const renderLearningMode = () => {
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
                  disabled={isRatingInProgress}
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
                      className={`relative w-11/12 sm:w-[30vw] h-[40vh] sm:h-[50vh] cursor-pointer transition-transform duration-700 ${isRatingInProgress ? 'opacity-70' : 'opacity-100'}`}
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
                        onClick={(e) => {
                          if (isRatingInProgress) return;
                          e.stopPropagation();
                          setShowAnswer(true);
                          setShowRatingButtons(true);
                        }}
                      >
                        <span className="text-2xl font-semibold p-4">
                          {card.question}
                        </span>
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
                          {card.answer}
                        </span>
                        <div 
                          className="text-gray-400 text-sm mb-2 cursor-pointer hover:text-blue-500" 
                          onClick={(e) => {
                            if (isRatingInProgress) return;
                            e.stopPropagation();
                            setShowAnswer(false);
                          }}
                        >
                          ← Back to question
                        </div>
                      </div>
                    </div>
                  </div>
                );
              })()}
              {/* Rating buttons - disable during rating process */}
              <div className="flex flex-wrap justify-center gap-3 mb-6">
                {['Difficult', 'Normal', 'Easy'].map((rating) => (
                  <button
                    key={rating}
                    onClick={() => handleRating(rating)}
                    disabled={isRatingInProgress}
                    className={`${getRatingColor(rating)} text-white px-4 py-2 rounded-lg ${isRatingInProgress ? 'opacity-70 cursor-not-allowed' : 'hover:brightness-110'}`}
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
  };

  // Modal for shared users trying to access learning mode
  const SharedUserModal = () => {
    return (
      <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
        <div className="bg-white rounded-lg shadow-xl w-full max-w-md p-6">
          <h2 className="text-xl font-semibold mb-4 text-gray-800">Feature Not Available</h2>
          <p className="mb-4 text-gray-600">
            The Learning Mode is not available for shared accounts. This feature requires a personal account to track your progress.
          </p>
          <div className="flex justify-end gap-2">
            <button
              onClick={() => {
                setShowSharedUserModal(false);
                router.push('/flashcards?mode=normal' + (exam_id ? `&exam_id=${exam_id}` : '') + (topic_id ? `&topic_id=${topic_id}` : '') + (exam_ids ? `&exam_ids=${exam_ids}` : ''));
              }}
              className="px-4 py-2 bg-blue-600 text-white rounded-md hover:bg-blue-700"
            >
              Go to Normal Mode
            </button>
          </div>
        </div>
      </div>
    );
  };

  // Update the renderContent function to use the optimized learning mode
  const renderContent = () => {
    switch (mode) {
      case "normal":
        return (
          <div className="flex items-center justify-center w-full">
            <div className="w-full max-w-5xl">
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
                  className="relative w-[70vw] h-[80vh] cursor-pointer transition-transform duration-700 shadow-xl"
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
                    onClick={(e) => {
                      e.stopPropagation();
                      setShowAnswer(true);
                      setShowRatingButtons(true);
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
                    }}                      onClick={(e) => {
                        e.stopPropagation();
                        setShowAnswer(false);
                      }}
                  >
                    <span className="text-2xl font-semibold p-4 flex-grow flex items-center text-center">
                      {flashcards[currentIndex].answer}
                    </span>

                    <div className="flex gap-4 mt-2">
                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          handleAnswer(false);
                        }}
                        className="px-6 py-2 bg-red-500 text-white rounded-lg hover:bg-red-600 transition-colors"
                      >
                        I Was Wrong
                      </button>
                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          handleAnswer(true);
                        }}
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
        // For shared users, display restricted message
        if (isSharedUser) {
          return (
            <div className="flex items-center justify-center min-h-screen w-full">
              <div className="w-full max-w-2xl text-center p-6 bg-white rounded-lg shadow-md">
                <h2 className="text-2xl font-bold mb-4 text-gray-800">Learning Mode Restricted</h2>
                <p className="text-gray-600 mb-6">
                  The Learning Mode is not available for shared accounts. This feature requires a personal account to track your progress.
                </p>
                <button
                  onClick={() => router.push('/flashcards?mode=normal' + (exam_id ? `&exam_id=${exam_id}` : '') + (topic_id ? `&topic_id=${topic_id}` : '') + (exam_ids ? `&exam_ids=${exam_ids}` : ''))}
                  className="px-6 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700"
                >
                  Go to Normal Mode
                </button>
              </div>
            </div>
          );
        }
        
        // Otherwise, render the learning mode as usual
        return renderLearningMode();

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
                <div className="bg-white p-6 rounded-lg shadow-md">
                  <div className="mb-6">
                    <h3 className="text-xl font-semibold">{flashcards[currentIndex].question}</h3>
                  </div>
                  
                  <div className="mb-4">
                    <textarea
                      className={`w-full p-3 border rounded-lg ${
                        answerFeedback !== null 
                          ? answerFeedback ? "border-green-500" : "border-red-500" 
                          : "border-gray-300"
                      }`}
                      placeholder="Type your answer here..."
                      value={userAnswer}
                      onChange={(e) => setUserAnswer(e.target.value)}
                      rows={3}
                      disabled={showAnswer}
                    />
                  </div>
                  
                  <div className={`mb-4 transition-all duration-300 overflow-hidden ${showAnswer ? "h-auto opacity-100" : "h-0 opacity-0"}`}>
                    <div className={`p-3 rounded-lg ${answerFeedback ? "bg-green-100 border border-green-300" : "bg-red-100 border border-red-300"}`}>
                      <p className="font-semibold mb-1">
                        {answerFeedback ? "Correct!" : "Incorrect"}
                      </p>
                      <p className="text-sm">Correct answer: <span className="font-medium">{flashcards[currentIndex].answer}</span></p>
                    </div>
                  </div>
                  
                  <div className="flex justify-between items-center">
                    <button
                      className="px-4 py-2 bg-gray-200 rounded hover:bg-gray-300"
                      onClick={handlePrev}
                    >
                      Previous
                    </button>
                    
                    {showAnswer ? (
                      <button
                        className="px-4 py-2 bg-blue-600 text-white rounded hover:bg-blue-700"
                        onClick={() => {
                          setShowAnswer(false);
                          setUserAnswer("");
                          setAnswerFeedback(null);
                          handleNext();
                        }}
                      >
                        Next Card
                      </button>
                    ) : (
                      <button
                        className="px-4 py-2 bg-blue-600 text-white rounded hover:bg-blue-700"
                        onClick={handleTestAnswer}
                        disabled={!userAnswer.trim()}
                      >
                        Check Answer
                      </button>
                    )}
                  </div>
                </div>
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
    <div className="flex flex-col min-h-screen bg-gray-50 p-4">
      {/* Breadcrumb / Back Navigation */}
      <div className="mb-4">
          <a 
            onClick={() => router.back()}
            className="flex items-center text-blue-600 hover:text-blue-800 mb-2 cursor-pointer"
          >
            <FaArrowLeftLong className="mr-2" />
            Back
          </a>

      </div>
      
      {/* Show modal for shared users */}
      {showSharedUserModal && <SharedUserModal />}
      
      {/* Rest of the UI */}
      <div className="w-full max-w-4xl mx-auto bg-white rounded-xl overflow-hidden">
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