"use client";

import { useState, useEffect, useRef } from "react";
import { calculateNextReview, prepareLearningSession, calculateCardStats } from "../utils/spacedRepetition";
import { supabase } from "../utils/supabase/client";
import toast from "react-hot-toast";
import { MdArrowBack, MdOutlineTimer, MdCheck, MdClose, MdChevronLeft, MdChevronRight, MdOutlineBarChart, MdOutlineFlag, MdRefresh, MdKeyboardArrowUp, MdKeyboardArrowDown, MdOutlineShuffle } from "react-icons/md";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { BiShuffle } from 'react-icons/bi';
import { updateFlashcardUsage } from '../utils/trackFlashcardUsage';
import { useUser } from '../contexts/UserContext';

export default function FlashcardLearning({ 
  examId = null, 
  topicId = null, 
  courseId = null,
  courseTitle = null,
  topicTitle = null,
  examIds = [],
  mode = "learning",
  initialCards = [],
  lessonId = null,
  onComplete = null
}) {
  const [cards, setCards] = useState([]);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [showAnswer, setShowAnswer] = useState(false);
  const [loading, setLoading] = useState(true);
  const [courseInfo, setCourseInfo] = useState({
    id: courseId,
    title: courseTitle,
    topicTitle: topicTitle
  });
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
  const { user } = useUser();

  useEffect(() => {
    if (initialCards.length > 0) {
      // Use provided cards if available
      prepareCards(initialCards);
    } else if (examId || topicId || examIds.length > 0 || lessonId) {
      // Otherwise fetch cards based on provided IDs
      fetchCards();
    } else {
      setLoading(false);
      setCards([]);
    }
  }, [examId, topicId, lessonId, JSON.stringify(examIds), JSON.stringify(initialCards)]);

  // Fetch course info if needed and topicId is provided
  useEffect(() => {
    const fetchCourseInfo = async () => {
      if (topicId && !courseId) {
        try {
          const { data, error } = await supabase
            .from('topics')
            .select('course_id, title, courses(title)')
            .eq('id', topicId)
            .single();
          
          if (error) throw error;
          
          if (data) {
            setCourseInfo({
              id: data.course_id,
              title: data.courses?.title || 'Unknown Course',
              topicTitle: data.title || 'Unknown Topic'
            });
          }
        } catch (err) {
          console.error("Error fetching course info:", err);
        }
      }
    };
    
    fetchCourseInfo();
  }, [topicId, courseId]);

  // Update courseInfo when props change
  useEffect(() => {
    if (courseTitle && topicTitle) {
      setCourseInfo({
        id: courseId,
        title: courseTitle,
        topicTitle: topicTitle
      });
    }
  }, [courseId, courseTitle, topicTitle]);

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

      // Fetch cards based on lessonId (highest priority)
      if (lessonId) {
        console.log("Fetching cards for lessonId:", lessonId);
        
        const { data: lessonData, error: lessonError } = await supabase
          .from("lessons")
          .select("practice_question, topic_id, title")
          .eq("id", lessonId)
          .single();

        if (lessonError) {
          console.error("Error fetching lesson:", lessonError);
          throw lessonError;
        }

        console.log("Lesson data retrieved:", lessonData ? "yes" : "no");
        
        // Handle different potential formats of practice_question
        if (lessonData?.practice_question) {
          console.log("Practice question structure:", typeof lessonData.practice_question);
          
          // Case 1: practice_question is an object with a questions array
          if (lessonData.practice_question.questions && Array.isArray(lessonData.practice_question.questions)) {
            console.log("Found practice questions array:", lessonData.practice_question.questions.length);
            allCards = lessonData.practice_question.questions.map(card => ({
              ...card,
              source: "lesson",
              sourceId: lessonId,
              topicId: lessonData.topic_id
            }));
          } 
          // Case 2: practice_question is directly an array
          else if (Array.isArray(lessonData.practice_question)) {
            console.log("Practice question is directly an array:", lessonData.practice_question.length);
            allCards = lessonData.practice_question.map(card => ({
              ...card,
              source: "lesson",
              sourceId: lessonId,
              topicId: lessonData.topic_id
            }));
          }
          // Case 3: practice_question has some other structure
          else {
            console.log("Unknown practice_question structure");
          }
          
          // If we have a lessonId but no courseId/topicId, fetch the topic info
          if (!courseId || !topicId) {
            const { data: topicData } = await supabase
              .from('topics')
              .select('id, title, course_id, courses(id, title)')
              .eq('id', lessonData.topic_id)
              .single();
              
            if (topicData) {
              setCourseInfo({
                id: topicData.course_id,
                title: topicData.courses?.title || 'Unknown Course',
                topicTitle: topicData.title || 'Unknown Topic'
              });
            }
          }
        } else {
          console.log("No practice_question field found in lesson");
        }
      }
      // Fetch cards based on examId
      else if (examId) {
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
        // Get exam IDs from topic_exams junction table
        const { data: topicExams, error: topicExamsError } = await supabase
          .from("topic_exams")
          .select("exam_id")
          .eq("topic_id", topicId);
          
        if (topicExamsError) throw topicExamsError;
        
        if (topicExams?.length > 0) {
          const examIds = topicExams.map(te => te.exam_id);
          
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

      console.log("Total cards found:", allCards.length);
      prepareCards(allCards);
    } catch (err) {
      console.error("Error fetching flashcards:", err);
      toast.error("Failed to load flashcards");
      setLoading(false);
    }
  };

  const prepareCards = (allCards) => {
    let processedCards;
    
    // Process the cards to ensure they have all necessary fields
    const normalizedCards = allCards.map(card => ({
      id: card.id || `${Date.now()}_${Math.random().toString(36).substr(2, 9)}`,
      question: card.question || "",
      answer: card.answer || "",
      state: card.state || "new",
      lapses: card.lapses || 0,
      rating: card.rating || "New",
      starred: card.starred || false,
      interval: card.interval || 0,
      easeFactor: card.easeFactor || 2.5,
      repetitions: card.repetitions || 0,
      lastReviewed: card.lastReviewed || null,
      nextReview: card.nextReview || new Date().toISOString(),
      source: card.source || "unknown",
      sourceId: card.sourceId || null,
      topicId: card.topicId || null,
      explanation: card.explanation || ""
    }));
    
    if (mode === "learning") {
      // In learning mode, ONLY get cards that are due
      const now = new Date();
      processedCards = normalizedCards.filter(card => {
        if (!card.nextReview) return true; // New cards are always included
        const reviewDate = new Date(card.nextReview);
        return reviewDate <= now;
      });
      
      processedCards = prepareLearningSession(processedCards);
      
      // Calculate and update statistics
      const cardStats = calculateCardStats(normalizedCards);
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
      processedCards = [...normalizedCards].sort(() => Math.random() - 0.5);
    }
    
    // Log the number of cards for debugging
    console.log(`Prepared ${processedCards.length} cards for ${mode} mode`);
    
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
    setSessionStats(prev => ({
      ...prev,
      [rating.toLowerCase()]: prev[rating.toLowerCase()] + 1,
      totalReviewed: prev.totalReviewed + 1
    }));

    // Update flashcard usage counter when user rates a card
    if (user?.id) {
      const resourceId = lessonId || examId;
      const resourceType = lessonId ? 'lesson' : 'exam';
      updateFlashcardUsage(user.id, resourceId, resourceType);
    }

    if (mode === "learning") {
      const currentCard = getCurrentCard();
      const now = new Date();
      const updatedCard = {
        ...calculateNextReview(currentCard, rating),
        lastReviewed: now.toISOString()
      };
      
      // Update the card in the local state
      const newCards = [...cards];
      newCards[currentIndex] = updatedCard;
      setCards(newCards);
      
      // Save progress to database if needed
      await saveCardProgress(updatedCard);
    }
    
    if (currentIndex < cards.length - 1) {
      setCurrentIndex(currentIndex + 1);
      setShowAnswer(false);
      setUserAnswer('');
      setIsCorrect(null);
      setCardFlipped(false);
    } else {
      setStats(prev => ({
        ...prev,
        cardsCompleted: prev.cardsCompleted + 1
      }));
      setShowSessionStats(true);
      
      if (onComplete) {
        onComplete(sessionStats);
      }
    }
  };

  const saveCardProgress = async (card) => {
    try {
      // If the card is from a practice question, update the practice_question field in the lessons table
      if (card.source === "lesson") {
        const { data: lesson, error: lessonError } = await supabase
          .from('lessons')
          .select('practice_question')
          .eq('id', card.sourceId)
          .single();
          
        if (lessonError) throw lessonError;
        
        if (lesson?.practice_question?.questions) {
          const updatedQuestions = lesson.practice_question.questions.map(q => 
            q.id === card.id 
              ? {
                  ...q,
                  easeFactor: card.easeFactor,
                  interval: card.interval,
                  repetitions: card.repetitions,
                  lapses: card.lapses,
                  state: card.state,
                  lastReviewed: card.lastReviewed,
                  rating: card.rating,
                  nextReview: card.nextReview,
                  lastRated: new Date().toISOString()
                }
              : q
          );
          
          const { error: updateError } = await supabase
            .from('lessons')
            .update({
              practice_question: {
                ...lesson.practice_question,
                questions: updatedQuestions
              }
            })
            .eq('id', card.sourceId);
            
          if (updateError) throw updateError;
        }
      }
    } catch (error) {
      console.error("Error saving card progress:", error);
      toast.error("Failed to save progress");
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
    
    // Update flashcard usage when a card is flipped/viewed
    if (user?.id) {
      const resourceId = lessonId || examId;
      const resourceType = lessonId ? 'lesson' : 'exam';
      updateFlashcardUsage(user.id, resourceId, resourceType);
    }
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

  // Use either the passed courseId or the fetched one
  const getBackLink = () => {
    // If from a lesson, navigate back to the notes page
    if (lessonId) {
      const activeCourseTitle = courseTitle || courseInfo?.title;
      const activeTopicTitle = topicTitle || courseInfo?.topicTitle;
      
      // Check if we have valid course and topic titles before constructing the URL
      if (activeCourseTitle && activeTopicTitle) {
        console.log("Using course and topic titles for navigation:", { activeCourseTitle, activeTopicTitle });
        return `/course/${encodeURIComponent(activeCourseTitle)}/topic/${encodeURIComponent(activeTopicTitle)}/notes/${lessonId}`;
      }
      
      // Fallback to a simpler URL structure if titles are missing
      console.log("Missing course/topic info, using fallback URL");
      return `/notes/${lessonId}`;
    }
    
    // Otherwise use the regular navigation
    if (examId) return `/exam/${examId}`;
    if (topicId) {
      const activeCourseTitle = courseTitle || courseInfo?.title;
      const activeTopicTitle = topicTitle || courseInfo?.topicTitle;
      
      if (activeCourseTitle && activeTopicTitle) {
        return `/course/${encodeURIComponent(activeCourseTitle)}/topic/${encodeURIComponent(activeTopicTitle)}`;
      }
      return `/topic/${topicId}`;
    }
    return "/";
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
      <div className="w-full max-w-3xl mx-auto p-4 bg-white rounded-lg shadow-md overflow-y-hidden">
        <div className="flex justify-between items-center mb-6">
          <Link href={getBackLink()} className="flex items-center text-blue-600 hover:text-blue-800">
            <MdArrowBack className="mr-1" />
            <span>Back</span>
          </Link>
        </div>
        
        <div className="text-center py-12">
          <div className="text-6xl text-green-300 mb-4">
            <MdOutlineTimer className="mx-auto" />
          </div>
          <h3 className="text-xl font-semibold mb-2">
            {mode === "learning" ? "All Caught Up! 🎉" : "No Flashcards Available"}
          </h3>
          <p className="text-gray-600 mb-6">
            {mode === "learning" 
              ? "You've reviewed all your due cards. Take a break and come back later!"
              : "There are no flashcards to review. Try adding some flashcards first."}
          </p>

          {mode === "learning" && stats.dueThisWeek > 0 && (
            <div className="max-w-md mx-auto mb-8">
              <h4 className="text-lg font-medium mb-4 text-gray-700">Upcoming Reviews</h4>
              <div className="grid grid-cols-3 gap-4">
                <div className="bg-gray-50 p-3 rounded-lg">
                  <div className="text-lg font-semibold text-gray-800">{stats.dueTomorrow}</div>
                  <div className="text-sm text-gray-600">Due tomorrow</div>
                </div>
                <div className="bg-gray-50 p-3 rounded-lg">
                  <div className="text-lg font-semibold text-gray-800">{stats.dueThisWeek}</div>
                  <div className="text-sm text-gray-600">Due this week</div>
                </div>
                <div className="bg-gray-50 p-3 rounded-lg">
                  <div className="text-lg font-semibold text-gray-800">{stats.totalCards}</div>
                  <div className="text-sm text-gray-600">Total cards</div>
                </div>
              </div>
            </div>
          )}

          <div className="flex flex-wrap gap-3 justify-center">
            <Link href={getBackLink()} className="px-4 py-2 bg-gray-100 text-gray-800 rounded-md hover:bg-gray-200 transition-colors">
              Go Back
            </Link>
          </div>
        </div>
      </div>
    );
  }

  if (showSessionStats) {
    return (
      <div className="w-full max-w-4xl mx-auto p-4 bg-white rounded-lg shadow-md overflow-y-hidden">
        <div className="flex justify-between items-center mb-6">
          <Link href={getBackLink()} className="flex items-center text-blue-600 hover:text-blue-800">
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
          <Link href={getBackLink()} className="px-4 py-2 bg-gray-100 text-gray-800 rounded-md hover:bg-gray-200 transition-colors">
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
    <div>
    <div className="w-full max-w-6xl mx-auto p-4 flex flex-col items-center min-h-screen">
      <div className="w-full flex justify-between items-center mb-6">
        <Link href={getBackLink()} className="flex items-center text-blue-600 hover:text-blue-800">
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
          className={`relative max-w-3xl w-full h-[70vh] perspective-1000 ${mode === "flashcards" ? "cursor-pointer" : ""}`}
          onClick={mode === "flashcards" ? flipCard : undefined}
        >
          <div className={`
            w-full h-full rounded-xl shadow-xl 
            transform-style-3d transition-transform duration-700 
          `}>
            {/* Front face */}
            <div className={`absolute w-full h-full  bg-white border border-gray-200 rounded-xl p-6 
                flex flex-col items-center justify-center
                ${showAnswer && mode !== "flashcards" ? 'hidden' : ''}
                ${cardFlipped ? 'hidden' : ''}
            `
            }>
              {/* Front face content */}
              <div className="text-center">
                <h2 className="text-2xl font-semibold mb-4">{currentCard.question}</h2>
                
                {mode === "test" && (
                  <div className="mt-4 w-full">
                    <input
                      type="text"
                      className={`w-full p-3 border ${
                        isCorrect === "correct" ? "border-green-500" :
                        isCorrect === "close" ? "border-yellow-500" :
                        isCorrect === "incorrect" ? "border-red-500" :
                        "border-gray-300"
                      } rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500`}
                      placeholder="Type your answer..."
                      value={userAnswer}
                      onChange={(e) => setUserAnswer(e.target.value)}
                      onKeyDown={(e) => e.key === 'Enter' && checkAnswer()}
                      disabled={showAnswer}
                    />
                    
                    {!showAnswer && (
                      <button 
                        onClick={checkAnswer}
                        className="mt-3 w-full px-4 py-2 bg-blue-600 text-white rounded-md hover:bg-blue-700 transition-colors"
                      >
                        Check Answer
                      </button>
                    )}
                    
                    {isCorrect !== null && (
                      <div className={`mt-3 p-3 rounded-md ${
                        isCorrect === "correct" ? "bg-green-100 text-green-800" :
                        isCorrect === "close" ? "bg-yellow-100 text-yellow-800" :
                        "bg-red-100 text-red-800"
                      }`}>
                        {isCorrect === "correct" 
                          ? "Correct! Well done." 
                          : isCorrect === "close" 
                            ? "Close! Your answer was partially correct." 
                            : "Incorrect. Review the correct answer."}
                      </div>
                    )}
                  </div>
                )}
              </div>
            </div>

            {/* Back face */}
            <div className={`absolute w-full h-full  bg-white border border-gray-200 rounded-xl p-6 
                flex flex-col items-center justify-center 
                ${!showAnswer && mode !== "flashcards" ? 'hidden' : ''}
                ${!cardFlipped && mode === "flashcards" ? 'hidden' : ''}
            `}>
              {/* Back face content */}
              <div className="text-center">
                <h2 className="text-xl text-gray-500 mb-4">Answer</h2>
                <p className="text-2xl font-semibold mb-6">{currentCard?.answer || "No answer provided"}</p>
                
                {currentCard?.explanation && (
                  <div className="mt-4 p-3 bg-blue-50 text-blue-800 rounded-md">
                    <h3 className="font-medium mb-1">Explanation:</h3>
                    <p>{currentCard.explanation}</p>
                  </div>
                )}
              </div>
            </div>
          </div>
          
          {/* Flip instruction - only visible in flashcards mode */}
          {mode === "flashcards" && (
            <div className="absolute bottom-3 left-0 right-0 text-center text-sm text-gray-400">
              Click to flip card
            </div>
          )}
        </div>
      </div>
      
      {/* Rating buttons for learning mode or Next button for test mode */}
      {(showAnswer || mode === "flashcards") && (
        <div className="w-full mt-6 mb-4">
          {mode === "learning" && showAnswer && (
            <div className="flex flex-wrap justify-center gap-2">
              <button 
                onClick={() => handleAnswer("Again")}
                className="px-4 py-2 bg-red-500 text-white rounded-md hover:bg-red-600 transition-colors"
              >
                Again <span className="text-xs">(&lt;1 min)</span>
              </button>
              <button 
                onClick={() => handleAnswer("Hard")}
                className="px-4 py-2 bg-orange-500 text-white rounded-md hover:bg-orange-600 transition-colors"
              >
                Hard <span className="text-xs">(~1 day)</span>
              </button>
              <button 
                onClick={() => handleAnswer("Good")}
                className="px-4 py-2 bg-green-500 text-white rounded-md hover:bg-green-600 transition-colors"
              >
                Good <span className="text-xs">({currentCard.interval ? `~${currentCard.interval + 1} days` : '~3 days'})</span>
              </button>
              <button 
                onClick={() => handleAnswer("Easy")}
                className="px-4 py-2 bg-emerald-400 text-white rounded-md hover:bg-emerald-500 transition-colors"
              >
                Easy <span className="text-xs">({currentCard.interval ? `~${currentCard.interval * 2} days` : '~7 days'})</span>
              </button>
            </div>
          )}
          
          {mode === "test" && showAnswer && (
            <div className="flex justify-center">
              <button 
                onClick={nextCard}
                className="px-6 py-3 bg-blue-600 text-white rounded-md hover:bg-blue-700 transition-colors"
              >
                {currentIndex < cards.length - 1 ? "Next Question" : "Show Results"}
              </button>
            </div>
          )}
          

        </div>
      )}
      
      {/* Stats indicator for learning mode */}
      {mode === "learning" && (
        <div className="w-full flex justify-between items-center px-4 py-3 bg-gray-50 rounded-lg mt-2">
          <div className="flex items-center text-sm text-gray-500">
            <MdOutlineTimer className="mr-1" />
            <span>{stats.dueToday} due today</span>
          </div>
          
          <div className="flex items-center text-sm text-gray-500">
            <MdOutlineBarChart className="mr-1" />
            <span>
              {stats.newCards} new, {stats.learningCards} learning, {stats.reviewCards} review
              {stats.lapsedCards > 0 && `, ${stats.lapsedCards} lapsed`}
            </span>
          </div>
        </div>
      )}
    </div>
    </div>
  );
}
