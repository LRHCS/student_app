"use client";

import { useState, useEffect, useRef } from "react";
import { calculateNextReview, prepareLearningSession, calculateCardStats } from "../utils/spacedRepetition";
import { supabase } from "../utils/supabase/client";
import toast from "react-hot-toast";
import { MdArrowBack, MdOutlineTimer, MdCheck, MdClose, MdChevronLeft, MdChevronRight, MdOutlineBarChart, MdOutlineFlag, MdRefresh, MdKeyboardArrowUp, MdKeyboardArrowDown, MdOutlineShuffle } from "react-icons/md";
import Link from "next/link";
import { useRouter } from "next/navigation";
export default function FlashcardLearning({ 
  examId = null, 
  topicId = null, 
  examIds = [],
  mode = "learning",
  initialCards = [],
  onComplete = null
}) {
  const [cards, setCards] = useState([]);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [showAnswer, setShowAnswer] = useState(false);
  const [loading, setLoading] = useState(true);
  const [stats, setStats] = useState({
    totalCards: 0,
    cardsCompleted: 0,
    dueToday: 0,
    dueTomorrow: 0,
    dueThisWeek: 0,
    newCards: 0,
    learningCards: 0,
    reviewCards: 0,
    lapsedCards: 0
  });
  const [sessionStats, setSessionStats] = useState({
    again: 0,
    hard: 0,
    good: 0,
    easy: 0,
    totalReviewed: 0
  });
  const router = useRouter();
  const [showSessionStats, setShowSessionStats] = useState(false);
  const [userAnswer, setUserAnswer] = useState('');
  const [isCorrect, setIsCorrect] = useState(null);
  const [cardFlipped, setCardFlipped] = useState(false);
  const cardRef = useRef(null);
  const [testResults, setTestResults] = useState({
    correct: 0,
    incorrect: 0,
    close: 0,
    total: 0
  });

  useEffect(() => {
    if (initialCards.length > 0) {
      // Use provided cards if available
      prepareCards(initialCards);
    } else if (examId || topicId || examIds.length > 0) {
      // Otherwise fetch cards based on provided IDs
      fetchCards();
    } else {
      setLoading(false);
      setCards([]);
    }
    // Stringify arrays to prevent unnecessary re-renders due to reference changes
  }, [examId, topicId, JSON.stringify(examIds), JSON.stringify(initialCards)]);

  // Add keyboard navigation
  useEffect(() => {
    const handleKeyDown = (e) => {
      if (showSessionStats) return;
      
      switch (e.key) {
        case 'ArrowLeft':
          if (currentIndex > 0) {
            setCurrentIndex(currentIndex - 1);
            setShowAnswer(false);
            setUserAnswer('');
            setIsCorrect(null);
            setCardFlipped(false);
          }
          break;
        case 'ArrowRight':
          // In test mode, only allow moving forward if answer is not shown yet or answer has been checked
          if (mode === "test" && showAnswer === false && isCorrect === null) {
            return; // Don't allow skipping questions without answering in test mode
          }
          // Use the nextCard function to ensure proper looping
          nextCard();
          break;
        case 'ArrowUp':
        case 'ArrowDown':
          if (mode === "flashcards") {
            setCardFlipped(!cardFlipped);
            setShowAnswer(!showAnswer);
          } else if (!showAnswer) {
            setShowAnswer(true);
          }
          break;
        case ' ':
          if (mode === "flashcards") {
            setCardFlipped(!cardFlipped);
            setShowAnswer(!showAnswer);
          } else if (!showAnswer) {
            setShowAnswer(true);
          }
          break;
        case 's':
        case 'S':
          // Add shuffle keyboard shortcut
          shuffleCards();
          break;
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [currentIndex, cards.length, showAnswer, showSessionStats, cardFlipped, mode, isCorrect]);

  const fetchCards = async () => {
    setLoading(true);
    try {
      let allCards = [];

      // Fetch cards based on examId
      if (examId) {
        const { data: examData, error: examError } = await supabase
          .from("exams")
          .select("flashcards")
          .eq("id", examId)
          .single();

        if (examError) throw examError;

        if (examData?.flashcards?.questions) {
          allCards = examData.flashcards.questions.map(card => ({
            ...card,
            source: "exam",
            sourceId: examId
          }));
        }
      }
      
      // Fetch cards based on topicId
      else if (topicId) {
        // First, get all examIds associated with this topicId
        const { data: examsTopics, error: examsTopicsError } = await supabase
          .from("exam_topics")
          .select("exam_id")
          .eq("topic_id", topicId);
          
        if (examsTopicsError) throw examsTopicsError;
        
        if (examsTopics?.length > 0) {
          const examIds = examsTopics.map(et => et.exam_id);
          
          // Fetch flashcards from all related exams
          const { data: relatedExams, error: relatedExamsError } = await supabase
            .from("exams")
            .select("id, flashcards")
            .in("id", examIds)
            .not("flashcards", "is", null);
            
          if (relatedExamsError) throw relatedExamsError;
          
          relatedExams?.forEach(exam => {
            if (exam.flashcards?.questions) {
              allCards.push(...exam.flashcards.questions.map(card => ({
                ...card,
                source: "exam",
                sourceId: exam.id
              })));
            }
          });
        }
      }
      
      // Fetch cards based on multiple examIds
      else if (examIds.length > 0) {
        const { data: relatedExams, error: relatedExamsError } = await supabase
          .from("exams")
          .select("id, flashcards")
          .in("id", examIds)
          .not("flashcards", "is", null);
          
        if (relatedExamsError) throw relatedExamsError;
        
        relatedExams?.forEach(exam => {
          if (exam.flashcards?.questions) {
            allCards.push(...exam.flashcards.questions.map(card => ({
              ...card,
              source: "exam",
              sourceId: exam.id
            })));
          }
        });
      }

      prepareCards(allCards);
    } catch (err) {
      console.error("Error fetching flashcards:", err);
      toast.error("Failed to load flashcards");
      setLoading(false);
    }
  };

  const prepareCards = (allCards) => {
    let processedCards;
    
    if (mode === "learning") {
      // In learning mode, ONLY get cards that are due
      const now = new Date();
      processedCards = allCards.filter(card => {
        if (!card.nextReview) return true; // New cards are always included
        const reviewDate = new Date(card.nextReview);
        return reviewDate <= now;
      });
      
      processedCards = prepareLearningSession(processedCards);
      
      // Calculate and update statistics
      const cardStats = calculateCardStats(allCards);
      setStats(prev => ({
        ...prev,
        totalCards: cardStats.totalCards,
        dueToday: cardStats.dueToday,
        dueTomorrow: cardStats.dueTomorrow,
        dueThisWeek: cardStats.dueThisWeek,
        newCards: cardStats.newCards,
        learningCards: cardStats.learningCards,
        reviewCards: cardStats.reviewCards,
        lapsedCards: cardStats.lapsedCards
      }));
    } else {
      // For test mode or flashcards mode, randomize the cards
      processedCards = [...allCards].sort(() => Math.random() - 0.5);
    }
    
    setCards(processedCards);
    setCurrentIndex(0);
    setShowAnswer(false);
    setUserAnswer('');
    setIsCorrect(null);
    setCardFlipped(false);
    setLoading(false);
  };

  const getCurrentCard = () => {
    return cards[currentIndex];
  };

  const checkAnswer = () => {
    const currentCard = getCurrentCard();
    if (!userAnswer.trim()) return; // Don't check empty answers
    
    // Enhanced answer matching
    // 1. Normalize both answers (trim, lowercase)
    // 2. Remove extra whitespace and punctuation for more forgiving matching
    const normalizeText = (text) => {
      return text.trim()
        .toLowerCase()
        .replace(/\s+/g, ' ')
        .replace(/[.,;:!?"']/g, '')
        .trim();
    };
    
    const normalizedUserAnswer = normalizeText(userAnswer);
    const normalizedCardAnswer = normalizeText(currentCard.answer);
    
    // Check for exact match
    const isExactMatch = normalizedUserAnswer === normalizedCardAnswer;
    
    // Check if it's close enough (contains answer or answer contains it)
    const isCloseMatch = !isExactMatch && (
      normalizedUserAnswer.includes(normalizedCardAnswer) || 
      normalizedCardAnswer.includes(normalizedUserAnswer)
    );
    
    // Determine result type
    const resultType = isExactMatch ? "correct" : isCloseMatch ? "close" : "incorrect";
    
    // Set correct status
    setIsCorrect(resultType);
    
    // Update test results
    setTestResults(prev => ({
      ...prev,
      [resultType]: prev[resultType] + 1,
      total: prev.total + 1
    }));
    
    // Ensure answer is shown
    setShowAnswer(true);
    console.log("Setting showAnswer to true", resultType); // Debug log
  };

  const handleAnswer = async (rating) => {
    // Update session stats
    setSessionStats(prev => ({
      ...prev,
      [rating.toLowerCase()]: prev[rating.toLowerCase()] + 1,
      totalReviewed: prev.totalReviewed + 1
    }));

    if (mode === "learning") {
      // Get current card
      const currentCard = getCurrentCard();
      
      // Calculate next review with SM-2 algorithm
      const updatedCard = calculateNextReview(currentCard, rating);
      
      // Update the card in the local state
      const newCards = [...cards];
      newCards[currentIndex] = updatedCard;
      setCards(newCards);
      
      // Save changes to the database
      await saveCardProgress(updatedCard);
    }
    
    // Move to next card or show completion
    if (currentIndex < cards.length - 1) {
      setCurrentIndex(currentIndex + 1);
      setShowAnswer(false);
      setUserAnswer('');
      setIsCorrect(null);
      setCardFlipped(false);
    } else {
      // Session complete
      setStats(prev => ({
        ...prev,
        cardsCompleted: prev.cardsCompleted + 1
      }));
      
      // Only show session stats for test mode
      if (mode === "test") {
        setShowSessionStats(true);
      } else {
        // For flashcards and learning mode, just go back to the first card
        resetSession();
      }
      
      if (onComplete) {
        onComplete(sessionStats);
      }
    }
  };

  const saveCardProgress = async (card) => {
    try {
      // Get current flashcards from the source
      const { data: sourceData, error: sourceError } = await supabase
        .from("exams")
        .select("flashcards")
        .eq("id", card.sourceId)
        .single();

      if (sourceError) throw sourceError;

      // Update the specific card in the collection
      const currentCards = sourceData?.flashcards?.questions || [];
      const updatedCards = currentCards.map(c => 
        c.id === card.id 
          ? {
              ...c,
              easeFactor: card.easeFactor,
              interval: card.interval,
              repetitions: card.repetitions,
              lapses: card.lapses,
              state: card.state,
              nextReview: card.nextReview,
              lastReviewed: card.lastReviewed,
              rating: card.rating
            } 
          : c
      );

      // Save updated cards back to database
      const { error: updateError } = await supabase
        .from("exams")
        .update({
          flashcards: { questions: updatedCards },
          updated_at: new Date().toISOString()
        })
        .eq("id", card.sourceId);

      if (updateError) throw updateError;
    } catch (err) {
      console.error("Error saving card progress:", err);
      // Don't show error toast to avoid interrupting the user
    }
  };

  const resetSession = () => {
    setShowSessionStats(false);
    setSessionStats({
      again: 0,
      hard: 0,
      good: 0,
      easy: 0,
      totalReviewed: 0
    });
    
    // Reset test results
    setTestResults({
      correct: 0,
      incorrect: 0,
      close: 0,
      total: 0
    });
    
    // If in learning mode, prepare a new session based on due cards
    if (mode === "learning") {
      prepareCards(cards);
    } else {
      // In test mode or flashcards mode, just shuffle the cards again
      const shuffledCards = [...cards].sort(() => Math.random() - 0.5);
      setCards(shuffledCards);
      setCurrentIndex(0);
      setShowAnswer(false);
      setUserAnswer('');
      setIsCorrect(null);
      setCardFlipped(false);
    }
  };

  const nextCard = () => {
    if (currentIndex < cards.length - 1) {
      setCurrentIndex(currentIndex + 1);
      setShowAnswer(false);
      setUserAnswer('');
      setIsCorrect(null);
      setCardFlipped(false);
    } else if (mode !== "test") {
      // Loop back to first card for flashcards and learning mode
      setCurrentIndex(0);
      setShowAnswer(false);
      setCardFlipped(false);
      setUserAnswer('');
      setIsCorrect(null);
    } else {
      // For test mode, show the summary at the end
      setShowSessionStats(true);
    }
  };

  const prevCard = () => {
    if (currentIndex > 0) {
      setCurrentIndex(currentIndex - 1);
      setShowAnswer(false);
      setCardFlipped(false);
    }
  };

  const flipCard = () => {
    setCardFlipped(!cardFlipped);
    setShowAnswer(!showAnswer);
  };

  // Add a dedicated restart test function
  const restartTest = () => {
    // Reset session stats and test results
    setShowSessionStats(false);
    setTestResults({
      correct: 0,
      incorrect: 0,
      close: 0,
      total: 0
    });
    
    // Shuffle the cards for a new test
    const shuffledCards = [...cards].sort(() => Math.random() - 0.5);
    setCards(shuffledCards);
    setCurrentIndex(0);
    setShowAnswer(false);
    setUserAnswer('');
    setIsCorrect(null);
    setCardFlipped(false);
  };

  // Add a shuffle function
  const shuffleCards = () => {
    const shuffled = [...cards].sort(() => Math.random() - 0.5);
    setCards(shuffled);
    setCurrentIndex(0);
    setShowAnswer(false);
    setUserAnswer('');
    setIsCorrect(null);
    setCardFlipped(false);
    
    toast.success("Cards shuffled!", { 
      icon: '🔀',
      duration: 2000, 
      position: 'bottom-center' 
    });
  };

  if (loading) {
    return (
      <div className="w-full h-full flex flex-col items-center justify-center p-8">
        <div className="w-16 h-16 border-t-4 border-blue-500 border-solid rounded-full animate-spin"></div>
        <p className="mt-4 text-gray-600">Loading flashcards...</p>
      </div>
    );
  }

  if (cards.length === 0 && !loading) {
    return (
      <div className="w-full max-w-3xl mx-auto p-4 bg-white rounded-lg shadow-md">
        <div className="flex justify-between items-center mb-6">
          <a href={router.back() || "/"} className="flex items-center text-blue-600 hover:text-blue-800">
            <MdArrowBack className="mr-1" />
            <span>Back</span>
          </a>
        </div>
        
        <div className="text-center py-12">
          <div className="text-5xl text-gray-300 mb-4">
            <MdOutlineFlag className="mx-auto" />
          </div>
          <h3 className="text-xl font-semibold mb-2">
            {mode === "learning" ? "No Due Flashcards Available" : "No Flashcards Available"}
          </h3>
          <p className="text-gray-600 mb-6">
            {mode === "learning" 
              ? "There are no flashcards due for review. Come back later or add more flashcards."
              : "There are no flashcards to review. Try adding some flashcards first."}
          </p>
          <Link href={examId ? `/exam/${examId}` : "/"} className="px-4 py-2 bg-blue-600 text-white rounded-md hover:bg-blue-700 transition-colors">
            Go Back
          </Link>
        </div>
      </div>
    );
  }

  if (showSessionStats) {
    return (
      <div className="w-full max-w-3xl mx-auto p-4 bg-white rounded-lg shadow-md">
        <div className="flex justify-between items-center mb-6">
          <Link href={examId ? `/exam/${examId}` : topicId ? `/topic/${topicId}` : "/"} className="flex items-center text-blue-600 hover:text-blue-800">
            <MdArrowBack className="mr-1" />
            <span>Back</span>
          </Link>
          <h2 className="text-xl font-semibold">Session Complete</h2>
        </div>
        
        {/* Only show Session Summary for learning mode, not for test mode */}
        {mode === "learning" && (
          <div className="bg-blue-50 border border-blue-100 rounded-lg p-6 mb-6">
            <h3 className="text-lg font-medium mb-4 text-blue-800">Session Summary</h3>
            
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 mb-6">
              <div className="bg-white p-4 rounded-lg shadow-sm text-center">
                <div className="text-2xl font-bold text-blue-600">{sessionStats.totalReviewed}</div>
                <div className="text-sm text-gray-600">Cards Reviewed</div>
              </div>
              
              <div className="bg-white p-4 rounded-lg shadow-sm text-center">
                <div className="text-2xl font-bold text-red-500">{sessionStats.again}</div>
                <div className="text-sm text-gray-600">Again</div>
              </div>
              
              <div className="bg-white p-4 rounded-lg shadow-sm text-center">
                <div className="text-2xl font-bold text-orange-500">{sessionStats.hard}</div>
                <div className="text-sm text-gray-600">Hard</div>
              </div>
              
              <div className="bg-white p-4 rounded-lg shadow-sm text-center">
                <div className="text-2xl font-bold text-green-500">{sessionStats.good + sessionStats.easy}</div>
                <div className="text-sm text-gray-600">Good/Easy</div>
              </div>
            </div>
            
            {/* Bar chart representation */}
            <div className="h-6 w-full bg-gray-200 rounded-full overflow-hidden mb-2">
              {sessionStats.totalReviewed > 0 && (
                <>
                  <div 
                    className="h-full bg-red-500 float-left" 
                    style={{ width: `${(sessionStats.again / sessionStats.totalReviewed) * 100}%` }}
                  ></div>
                  <div 
                    className="h-full bg-orange-500 float-left" 
                    style={{ width: `${(sessionStats.hard / sessionStats.totalReviewed) * 100}%` }}
                  ></div>
                  <div 
                    className="h-full bg-green-500 float-left" 
                    style={{ width: `${(sessionStats.good / sessionStats.totalReviewed) * 100}%` }}
                  ></div>
                  <div 
                    className="h-full bg-emerald-400 float-left" 
                    style={{ width: `${(sessionStats.easy / sessionStats.totalReviewed) * 100}%` }}
                  ></div>
                </>
              )}
            </div>
            
            {/* Legend */}
            <div className="flex flex-wrap justify-center gap-4 text-xs text-gray-600">
              <div className="flex items-center">
                <div className="w-3 h-3 bg-red-500 rounded-full mr-1"></div>
                <span>Again ({Math.round((sessionStats.again / sessionStats.totalReviewed) * 100) || 0}%)</span>
              </div>
              <div className="flex items-center">
                <div className="w-3 h-3 bg-orange-500 rounded-full mr-1"></div>
                <span>Hard ({Math.round((sessionStats.hard / sessionStats.totalReviewed) * 100) || 0}%)</span>
              </div>
              <div className="flex items-center">
                <div className="w-3 h-3 bg-green-500 rounded-full mr-1"></div>
                <span>Good ({Math.round((sessionStats.good / sessionStats.totalReviewed) * 100) || 0}%)</span>
              </div>
              <div className="flex items-center">
                <div className="w-3 h-3 bg-emerald-400 rounded-full mr-1"></div>
                <span>Easy ({Math.round((sessionStats.easy / sessionStats.totalReviewed) * 100) || 0}%)</span>
              </div>
            </div>
          </div>
        )}
        
        {mode === "learning" && (
          <div className="bg-gray-50 border border-gray-200 rounded-lg p-6 mb-6">
            <h3 className="text-lg font-medium mb-4">Upcoming Reviews</h3>
            
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-4">
              <div className="bg-white p-3 rounded-lg shadow-sm">
                <div className="text-lg font-semibold">{stats.dueToday}</div>
                <div className="text-sm text-gray-600">Due today</div>
              </div>
              <div className="bg-white p-3 rounded-lg shadow-sm">
                <div className="text-lg font-semibold">{stats.dueTomorrow}</div>
                <div className="text-sm text-gray-600">Due tomorrow</div>
              </div>
              <div className="bg-white p-3 rounded-lg shadow-sm">
                <div className="text-lg font-semibold">{stats.dueThisWeek}</div>
                <div className="text-sm text-gray-600">Due this week</div>
              </div>
            </div>
          </div>
        )}
        
        {mode === "test" && (
          <div className="bg-blue-50 border border-blue-100 rounded-lg p-6 mb-6">
            <h3 className="text-lg font-medium mb-4 text-blue-800">Test Results</h3>
            
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 mb-6">
              <div className="bg-white p-4 rounded-lg shadow-sm text-center">
                <div className="text-2xl font-bold text-blue-600">{testResults.total}</div>
                <div className="text-sm text-gray-600">Questions</div>
              </div>
              
              <div className="bg-white p-4 rounded-lg shadow-sm text-center">
                <div className="text-2xl font-bold text-green-500">{testResults.correct}</div>
                <div className="text-sm text-gray-600">Correct</div>
              </div>
              
              <div className="bg-white p-4 rounded-lg shadow-sm text-center">
                <div className="text-2xl font-bold text-yellow-500">{testResults.close}</div>
                <div className="text-sm text-gray-600">Close</div>
              </div>
              
              <div className="bg-white p-4 rounded-lg shadow-sm text-center">
                <div className="text-2xl font-bold text-red-500">{testResults.incorrect}</div>
                <div className="text-sm text-gray-600">Incorrect</div>
              </div>
            </div>
            
            {/* Score percentage */}
            <div className="mb-4">
              <div className="flex justify-between mb-1">
                <span className="text-sm font-medium text-gray-700">Score</span>
                <span className="text-sm font-medium text-gray-700">
                  {Math.round(((testResults.correct + (testResults.close * 0.5)) / testResults.total) * 100)}%
                </span>
              </div>
              <div className="h-4 bg-gray-200 rounded-full overflow-hidden">
                <div 
                  className="h-full bg-green-500"
                  style={{ width: `${((testResults.correct + (testResults.close * 0.5)) / testResults.total) * 100}%` }}
                ></div>
              </div>
              <div className="text-xs text-gray-500 mt-1">
                (Full points for correct answers, half points for close answers)
              </div>
            </div>
            
            {/* Results bar */}
            <div className="h-6 w-full bg-gray-200 rounded-full overflow-hidden mb-2">
              {testResults.total > 0 && (
                <>
                  <div 
                    className="h-full bg-green-500 float-left" 
                    style={{ width: `${(testResults.correct / testResults.total) * 100}%` }}
                  ></div>
                  <div 
                    className="h-full bg-yellow-500 float-left" 
                    style={{ width: `${(testResults.close / testResults.total) * 100}%` }}
                  ></div>
                  <div 
                    className="h-full bg-red-500 float-left" 
                    style={{ width: `${(testResults.incorrect / testResults.total) * 100}%` }}
                  ></div>
                </>
              )}
            </div>
            
            {/* Legend */}
            <div className="flex flex-wrap justify-center gap-4 text-xs text-gray-600">
              <div className="flex items-center">
                <div className="w-3 h-3 bg-green-500 rounded-full mr-1"></div>
                <span>Correct ({Math.round((testResults.correct / testResults.total) * 100) || 0}%)</span>
              </div>
              <div className="flex items-center">
                <div className="w-3 h-3 bg-yellow-500 rounded-full mr-1"></div>
                <span>Close ({Math.round((testResults.close / testResults.total) * 100) || 0}%)</span>
              </div>
              <div className="flex items-center">
                <div className="w-3 h-3 bg-red-500 rounded-full mr-1"></div>
                <span>Incorrect ({Math.round((testResults.incorrect / testResults.total) * 100) || 0}%)</span>
              </div>
            </div>
          </div>
        )}
        
        <div className="flex flex-wrap gap-3 justify-center mt-8">
          <Link href={examId ? `/exam/${examId}` : "/"} className="px-4 py-2 bg-gray-100 text-gray-800 rounded-md hover:bg-gray-200 transition-colors">
            Exit
          </Link>
          
          {mode === "test" ? (
            <button 
              onClick={restartTest}
              className="px-4 py-2 bg-blue-600 text-white rounded-md hover:bg-blue-700 transition-colors flex items-center"
            >
              <MdRefresh className="mr-1" />
              Restart Test
            </button>
          ) : (
            <button 
              onClick={resetSession}
              className="px-4 py-2 bg-blue-600 text-white rounded-md hover:bg-blue-700 transition-colors flex items-center"
            >
              <MdRefresh className="mr-1" />
              Start New Session
            </button>
          )}
          
          <button 
            onClick={() => {
              shuffleCards();
              setShowSessionStats(false);
            }}
            className="px-4 py-2 bg-purple-600 text-white rounded-md hover:bg-purple-700 transition-colors flex items-center"
          >
            <MdOutlineShuffle className="mr-1" />
            Shuffle & Continue
          </button>
        </div>
      </div>
    );
  }

  const currentCard = getCurrentCard();

  return (
    <div className="w-full max-w-6xl mx-auto p-4 flex flex-col items-center min-h-screen">
      <div className="w-full flex justify-between items-center mb-6">
        <Link href={examId ? `/exam/${examId}` : topicId ? `/topic/${topicId}` : "/"} className="flex items-center text-blue-600 hover:text-blue-800">
          <MdArrowBack className="mr-1" />
          <span>Back</span>
        </Link>
        
        <div className="flex items-center">
          <span className="text-gray-600 mr-3">
            {currentIndex + 1} / {cards.length}
          </span>
          <div className="bg-blue-100 text-blue-800 px-3 py-1 rounded-md text-sm font-medium">
            {mode === "learning" ? "Learning Mode" : 
             mode === "test" ? "Test Mode" : "Flashcards Mode"}
          </div>
        </div>
      </div>
      
      {/* Progress bar */}
      <div className="h-2 bg-gray-200 rounded-full mb-6 overflow-hidden w-full">
        <div 
          className="h-full bg-blue-600 transition-all duration-300"
          style={{ width: `${((currentIndex) / cards.length) * 100}%` }}
        ></div>
      </div>
      
      {/* Navigation buttons with added shuffle button */}
      <div className="flex justify-between items-center w-full mb-4">
        <button
          disabled={currentIndex === 0}
          onClick={prevCard}
          className={`p-3 rounded-full ${
            currentIndex === 0 ? 'text-gray-300 cursor-not-allowed' : 'text-blue-600 hover:bg-blue-50'
          }`}
          aria-label="Previous card"
        >
          <MdChevronLeft size={28} />
        </button>
        
        <div className="flex items-center gap-3">
          <button
            onClick={shuffleCards}
            className="p-2 rounded-full text-blue-600 hover:bg-blue-50 flex items-center"
            title="Shuffle cards"
          >
            <MdOutlineShuffle size={20} className="mr-1" />
            <span className="text-sm">Shuffle</span>
          </button>
          
          <div className="text-sm text-gray-500 hidden sm:block">
            {mode === "flashcards" 
              ? "Use ← → keys to navigate, ↑ ↓ keys or Space to flip, S to shuffle" 
              : "Use ← → keys to navigate between cards, S to shuffle"
            }
          </div>
        </div>
        
        <button
          onClick={nextCard}
          className="p-3 rounded-full text-blue-600 hover:bg-blue-50"
          aria-label="Next card"
        >
          <MdChevronRight size={28} />
        </button>
      </div>
      
      {/* Card container */}
      <div className="w-full flex justify-center items-center flex-grow">
        <div 
          ref={cardRef}
          className={`relative max-w-lg w-full h-[70vh] perspective-1000 ${mode === "flashcards" ? "cursor-pointer" : ""}`}
          onClick={mode === "flashcards" ? flipCard : undefined}
        >
          <div className={`
            w-full h-full rounded-xl shadow-xl 
            transform-style-3d transition-transform duration-700 ${cardFlipped ? 'rotate-y-180' : ''}
          `}>
            {/* Front face */}
            <div className={`absolute w-full h-full backface-hidden bg-white border border-gray-200 rounded-xl p-6 
                flex flex-col items-center justify-center
                ${showAnswer && mode !== "flashcards" ? 'hidden' : ''}
                ${cardFlipped ? 'hidden' : ''}
            `} style={{ zIndex: showAnswer ? 0 : 10 }}>
              <div className="text-gray-500 text-sm mb-4 self-start">
                {mode === "learning" && currentCard.state && (
                  <span className={`inline-block px-2 py-0.5 rounded-full text-xs mr-2 ${
                    currentCard.state === 'New' ? 'bg-blue-100 text-blue-800' :
                    currentCard.state === 'Learning' ? 'bg-green-100 text-green-800' :
                    currentCard.state === 'Lapsed' ? 'bg-orange-100 text-orange-800' :
                    'bg-purple-100 text-purple-800'
                  }`}>
                    {currentCard.state}
                  </span>
                )}
                Question
              </div>
              
              <div className="text-xl mb-4 flex-grow flex items-center justify-center text-center w-full">
                {currentCard.question}
              </div>
              
              {mode !== "flashcards" && (
                <div className="self-center mt-4">
                  {mode === "test" ? (
                    <div className="w-full">
                      <input
                        type="text"
                        value={userAnswer}
                        onChange={(e) => setUserAnswer(e.target.value)}
                        placeholder="Type your answer here..."
                        className="w-full p-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                        onKeyDown={(e) => {
                          if (e.key === 'Enter' && userAnswer.trim()) {
                            e.preventDefault();
                            checkAnswer();
                          }
                        }}
                      />
                      <button
                        onClick={() => {
                          if (userAnswer.trim()) {
                            checkAnswer();
                          }
                        }}
                        className="mt-2 w-full py-2 bg-blue-600 text-white rounded-md hover:bg-blue-700 transition-colors"
                      >
                        Check Answer
                      </button>
                    </div>
                  ) : (
                    <button
                      onClick={() => setShowAnswer(true)}
                      className="py-2 px-6 bg-blue-50 text-blue-600 rounded-md hover:bg-blue-100 transition-colors"
                    >
                      Show Answer
                    </button>
                  )}
                </div>
              )}
              
              {mode === "flashcards" && (
                <div className="text-sm text-gray-400 flex items-center mt-4">
                  <MdKeyboardArrowDown className="mr-1" />
                  <span>Tap or press Space to flip</span>
                </div>
              )}
            </div>
            
            {/* Back face */}
            <div className={`absolute w-full h-full backface-hidden bg-white border border-gray-200 rounded-xl p-6 
                flex flex-col ${mode === "flashcards" ? "rotate-y-180" : ""} 
                ${mode === "flashcards" && !cardFlipped ? 'hidden' : ''}
                ${mode !== "flashcards" && !showAnswer ? 'hidden' : ''}
            `} style={{ zIndex: showAnswer ? 10 : 0 }}>
              <div className="text-gray-500 text-sm mb-4 self-start">
                Answer
              </div>
              
              <div className="text-xl mb-4 flex-grow flex items-center justify-center text-center whitespace-pre-wrap w-full">
                {currentCard.answer}
              </div>
              
              {/* Show correct/incorrect for test mode */}
              {mode === "test" && isCorrect !== null && (
                <div className={`mb-4 p-3 rounded-md ${
                  isCorrect === "correct" ? "bg-green-100 text-green-800" : 
                  isCorrect === "close" ? "bg-yellow-100 text-yellow-800" : 
                  "bg-red-100 text-red-800"
                }`}>
                  <div className="flex items-center justify-center">
                    {isCorrect === "correct" ? (
                      <MdCheck className="mr-2" />
                    ) : isCorrect === "close" ? (
                      <MdCheck className="mr-2 text-yellow-500" />
                    ) : (
                      <MdClose className="mr-2" />
                    )}
                    <span>
                      {isCorrect === "correct" ? "Correct!" : 
                       isCorrect === "close" ? "Close enough! The exact answer is shown below." : 
                       "Incorrect"}
                    </span>
                  </div>
                </div>
              )}
              
              {/* Rating buttons - only for learning mode */}
              {mode === "learning" && (
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                  <button
                    onClick={() => handleAnswer('Again')}
                    className="p-3 flex flex-col items-center justify-center bg-red-100 text-red-700 rounded-lg hover:bg-red-200 transition-colors"
                  >
                    <span className="font-semibold mb-1">Again</span>
                    <span className="text-xs">(1m)</span>
                  </button>
                  
                  <button
                    onClick={() => handleAnswer('Hard')}
                    className="p-3 flex flex-col items-center justify-center bg-orange-100 text-orange-700 rounded-lg hover:bg-orange-200 transition-colors"
                  >
                    <span className="font-semibold mb-1">Hard</span>
                    <span className="text-xs">
                      {currentCard.repetitions > 0 ? 
                        `(${Math.round(currentCard.interval * 1.2)}d)` : 
                        "(1d)"}
                    </span>
                  </button>
                  
                  <button
                    onClick={() => handleAnswer('Good')}
                    className="p-3 flex flex-col items-center justify-center bg-green-100 text-green-700 rounded-lg hover:bg-green-200 transition-colors"
                  >
                    <span className="font-semibold mb-1">Good</span>
                    <span className="text-xs">
                      {currentCard.repetitions > 1 ? 
                        `(${Math.round(currentCard.interval * (currentCard.easeFactor || 2.5))}d)` : 
                        currentCard.repetitions === 1 ? 
                        "(3d)" : 
                        "(1d)"}
                    </span>
                  </button>
                  
                  <button
                    onClick={() => handleAnswer('Easy')}
                    className="p-3 flex flex-col items-center justify-center bg-emerald-100 text-emerald-700 rounded-lg hover:bg-emerald-200 transition-colors"
                  >
                    <span className="font-semibold mb-1">Easy</span>
                    <span className="text-xs">
                      {currentCard.repetitions > 1 ? 
                        `(${Math.round(currentCard.interval * (currentCard.easeFactor || 2.5) * 1.3)}d)` : 
                        currentCard.repetitions === 1 ? 
                        "(7d)" : 
                        "(3d)"}
                    </span>
                  </button>
                </div>
              )}
              
              {/* Test mode next button */}
              {mode === "test" && (
                <button
                  onClick={nextCard}
                  className="w-full py-2 bg-blue-600 text-white rounded-md hover:bg-blue-700 transition-colors mt-4"
                >
                  {currentIndex < cards.length - 1 ? "Next Question" : "Finish"}
                </button>
              )}
              
              {/* Flashcards mode - show hint to flip back */}
              {mode === "flashcards" && (
                <div className="text-sm text-gray-400 flex items-center justify-center mt-4">
                  <MdKeyboardArrowUp className="mr-1" />
                  <span>Tap or press Space to flip back</span>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
} 