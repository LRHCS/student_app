"use client";

import { useState, useEffect, useRef } from "react";
import { calculateNextReview, prepareLearningSession, calculateCardStats } from "../utils/spacedRepetition";
import { supabase } from "../utils/supabase/client";
import toast from "react-hot-toast";
import { MdArrowBack, MdOutlineTimer, MdCheck, MdClose, MdChevronLeft, MdChevronRight, MdOutlineFlag, MdRefresh, MdOutlineBarChart, MdOutlineShuffle } from "react-icons/md";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { updateFlashcardUsage } from '../utils/trackFlashcardUsage';
import { useUser } from '../contexts/UserContext';

export default function PracticeQuestionLearning({ 
  lessonIds = [], 
  topicId = null,
  examId = null,
  mode = "learning",
  initialQuestions = [],
  onComplete = null
}) {
  const [questions, setQuestions] = useState([]);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [userAnswer, setUserAnswer] = useState("");
  const [showAnswer, setShowAnswer] = useState(false);
  const [loading, setLoading] = useState(true);
  const [stats, setStats] = useState({
    totalQuestions: 0,
    questionsCompleted: 0,
    dueToday: 0,
    dueTomorrow: 0,
    dueThisWeek: 0,
    newQuestions: 0,
    learningQuestions: 0,
    reviewQuestions: 0,
    lapsedQuestions: 0
  });
  const [sessionStats, setSessionStats] = useState({
    again: 0,
    hard: 0,
    good: 0,
    easy: 0,
    totalReviewed: 0
  });
  const [showSessionStats, setShowSessionStats] = useState(false);
  const [answerCorrectness, setAnswerCorrectness] = useState(null);
  const [cardFlipped, setCardFlipped] = useState(false);
  const cardRef = useRef(null);
  const router = useRouter();
  const [testResults, setTestResults] = useState({
    correct: 0,
    incorrect: 0,
    close: 0,
    total: 0
  });
  const answerInputRef = useRef(null);
  const { user } = useUser();

  useEffect(() => {
    if (initialQuestions.length > 0) {
      prepareQuestions(initialQuestions);
    } else if (lessonIds.length > 0 || topicId || examId) {
      fetchQuestions();
    } else {
      setLoading(false);
      setQuestions([]);
    }
  }, [examId, topicId, JSON.stringify(lessonIds), JSON.stringify(initialQuestions)]);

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
            setAnswerCorrectness(null);
            setCardFlipped(false);
          }
          break;
        case 'ArrowRight':
          // In test mode, only allow moving forward if answer is not shown yet or answer has been checked
          if (mode === "test" && showAnswer === false && answerCorrectness === null) {
            return; // Don't allow skipping questions without answering in test mode
          }
          // Use the nextQuestion function to ensure proper looping
          nextQuestion();
          break;
        case 'ArrowUp':
        case 'ArrowDown':
          if (mode === "flashcards") {
            setCardFlipped(!cardFlipped);
            setShowAnswer(!showAnswer);
          } else if (!showAnswer) {
            showAnswerWithTracking();
          }
          break;
        case ' ':
          if (mode === "flashcards") {
            setCardFlipped(!cardFlipped);
            setShowAnswer(!showAnswer);
          } else if (!showAnswer) {
            showAnswerWithTracking();
          }
          break;
        case 's':
        case 'S':
          // Add shuffle keyboard shortcut
          shuffleQuestions();
          break;
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [currentIndex, questions.length, showAnswer, showSessionStats, cardFlipped, mode, answerCorrectness]);

  const fetchQuestions = async () => {
    setLoading(true);
    try {
      let allQuestions = [];

      if (examId) {
        // Get the exam's flashcards directly
        const { data: exam, error: examError } = await supabase
          .from('exams')
          .select('flashcards, title')
          .eq('id', examId)
          .single();
          
        if (examError) throw examError;
        
        if (exam?.flashcards?.questions) {
          allQuestions.push(...exam.flashcards.questions.map(q => ({
            ...q,
            source: "exam",
            sourceId: examId,
            examTitle: exam.title
          })));
        }
      }
      
      // Fetch questions from lessons
      if (lessonIds.length > 0) {
        const { data: lessons, error: lessonsError } = await supabase
          .from("lessons")
          .select("id, title, practice_question")
          .in("id", lessonIds)
          .not("practice_question", "is", null);

        if (lessonsError) throw lessonsError;

        lessons?.forEach(lesson => {
          if (lesson.practice_question?.questions) {
            allQuestions.push(...lesson.practice_question.questions.map(q => ({
              ...q,
              source: "lesson",
              sourceId: lesson.id,
              lessonTitle: lesson.title
            })));
          }
        });
      }
      
      // Fetch questions from a topic's lessons
      else if (topicId) {
        const { data: lessons, error: lessonsError } = await supabase
          .from("lessons")
          .select("id, title, practice_question")
          .eq("topic_id", topicId)
          .not("practice_question", "is", null);

        if (lessonsError) throw lessonsError;

        lessons?.forEach(lesson => {
          if (lesson.practice_question?.questions) {
            allQuestions.push(...lesson.practice_question.questions.map(q => ({
              ...q,
              source: "lesson",
              sourceId: lesson.id,
              lessonTitle: lesson.title
            })));
          }
        });
      }

      prepareQuestions(allQuestions);
    } catch (err) {
      console.error("Error fetching practice questions:", err);
      toast.error("Failed to load practice questions");
      setLoading(false);
    }
  };

  const prepareQuestions = (allQuestions) => {
    let processedQuestions;
    
    if (mode === "learning") {
      // In learning mode, get both due questions and new questions
      const now = new Date();
      processedQuestions = allQuestions.filter(question => {
        // Include questions that are new or don't have a nextReview date
        if (!question.nextReview || question.state === "new") return true;
        // Include questions that are due
        const reviewDate = new Date(question.nextReview);
        return reviewDate <= now;
      });
      
      // Sort questions: new questions first, then by due date
      processedQuestions.sort((a, b) => {
        // New questions come first
        if (a.state === "new" && b.state !== "new") return -1;
        if (b.state === "new" && a.state !== "new") return 1;
        // Then sort by nextReview date
        if (!a.nextReview) return -1;
        if (!b.nextReview) return 1;
        return new Date(a.nextReview) - new Date(b.nextReview);
      });
      
      // Calculate and update statistics
      const questionStats = calculateCardStats(allQuestions);
      setStats(prev => ({
        ...prev,
        totalQuestions: questionStats.totalCards,
        dueToday: questionStats.dueToday,
        dueTomorrow: questionStats.dueTomorrow,
        dueThisWeek: questionStats.dueThisWeek,
        newQuestions: questionStats.newCards,
        learningQuestions: questionStats.learningCards,
        reviewQuestions: questionStats.reviewCards,
        lapsedQuestions: questionStats.lapsedCards
      }));
    } else {
      processedQuestions = [...allQuestions].sort(() => Math.random() - 0.5);
    }
    
    setQuestions(processedQuestions);
    setCurrentIndex(0);
    setShowAnswer(false);
    setUserAnswer('');
    setAnswerCorrectness(null);
    setLoading(false);
  };

  const getCurrentQuestion = () => {
    return questions[currentIndex];
  };

  const handleAnswer = async (rating) => {
    setSessionStats(prev => ({
      ...prev,
      [rating.toLowerCase()]: prev[rating.toLowerCase()] + 1,
      totalReviewed: prev.totalReviewed + 1
    }));

    // Update flashcard usage counter when user rates a question
    if (user?.id) {
      const currentQuestion = getCurrentQuestion();
      const resourceId = currentQuestion?.sourceId;
      const resourceType = currentQuestion?.source === 'exam' ? 'exam' : 'lesson';
      updateFlashcardUsage(user.id, resourceId, resourceType);
    }

    if (mode === "learning") {
      const currentQuestion = getCurrentQuestion();
      const now = new Date();
      const updatedQuestion = {
        ...calculateNextReview(currentQuestion, rating),
        lastReviewed: now.toISOString()
      };
      
      // Update the question in the local state
      const newQuestions = [...questions];
      newQuestions[currentIndex] = updatedQuestion;
      setQuestions(newQuestions);
      
      // Save progress to database
      try {
        const { data: lesson, error: lessonError } = await supabase
          .from('lessons')
          .select('practice_question')
          .eq('id', currentQuestion.sourceId)
          .single();
          
        if (lessonError) throw lessonError;
        
        if (lesson?.practice_question?.questions) {
          const updatedQuestions = lesson.practice_question.questions.map(q => 
            q.id === currentQuestion.id 
              ? {
                  ...q,
                  easeFactor: updatedQuestion.easeFactor,
                  interval: updatedQuestion.interval,
                  repetitions: updatedQuestion.repetitions,
                  lapses: updatedQuestion.lapses,
                  state: updatedQuestion.state,
                  lastReviewed: updatedQuestion.lastReviewed,
                  rating: updatedQuestion.rating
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
            .eq('id', currentQuestion.sourceId);
            
          if (updateError) throw updateError;
        }
      } catch (error) {
        console.error("Error saving question progress:", error);
        toast.error("Failed to save progress");
      }
    }
    
    if (currentIndex < questions.length - 1) {
      setCurrentIndex(currentIndex + 1);
      setShowAnswer(false);
      setUserAnswer('');
      setAnswerCorrectness(null);
    } else {
      setStats(prev => ({
        ...prev,
        questionsCompleted: prev.questionsCompleted + 1
      }));
      setShowSessionStats(true);
      
      if (onComplete) {
        onComplete(sessionStats);
      }
    }
  };

  const calculateNewEaseFactor = (currentEF, rating) => {
    const ratingValues = {
      'again': -0.3,
      'hard': -0.15,
      'good': 0,
      'easy': 0.15
    };
    
    let newEF = currentEF + ratingValues[rating];
    return Math.max(1.3, newEF); // Minimum EF of 1.3
  };

  const calculateNextInterval = (question, rating) => {
    const baseIntervals = {
      'again': 1,
      'hard': question.interval ? Math.max(question.interval * 1.2, 1) : 1,
      'good': question.interval ? Math.max(question.interval * 2.5, 1) : 4,
      'easy': question.interval ? Math.max(question.interval * 3.5, 1) : 7
    };
    
    return Math.round(baseIntervals[rating] * (question.easeFactor || 2.5));
  };

  const calculateNextReviewDate = (question, rating) => {
    const now = new Date();
    const nextInterval = calculateNextInterval(question, rating);
    now.setDate(now.getDate() + nextInterval);
    return now.toISOString();
  };

  const renderStats = () => {
    if (mode !== "learning") return null;
    
    return (
      <div className="mb-6 p-4 bg-white rounded-lg shadow-md">
        <h3 className="text-lg font-semibold mb-3">Statistics</h3>
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          <div>
            <p className="text-gray-600">Total Questions</p>
            <p className="text-2xl font-bold">{stats.totalQuestions}</p>
          </div>
          <div>
            <p className="text-gray-600">Due Today</p>
            <p className="text-2xl font-bold text-blue-600">{stats.dueToday}</p>
          </div>
          <div>
            <p className="text-gray-600">New Questions</p>
            <p className="text-2xl font-bold text-green-600">{stats.newQuestions}</p>
          </div>
          <div>
            <p className="text-gray-600">Learning</p>
            <p className="text-2xl font-bold text-yellow-600">{stats.learningQuestions}</p>
          </div>
        </div>
        
        {questions.length > 0 && (
          <div className="mt-4 pt-4 border-t">
            <h4 className="font-medium mb-2">Current Session</h4>
            <div className="grid grid-cols-3 gap-4">
              <div>
                <p className="text-gray-600">Answered</p>
                <p className="text-xl font-bold">{sessionStats.totalReviewed}</p>
              </div>
              <div>
                <p className="text-gray-600">Correct</p>
                <p className="text-xl font-bold text-green-600">{sessionStats.correct}</p>
              </div>
              <div>
                <p className="text-gray-600">Incorrect</p>
                <p className="text-xl font-bold text-red-600">{sessionStats.incorrect}</p>
              </div>
            </div>
          </div>
        )}
      </div>
    );
  };

  const nextQuestion = () => {
    if (currentIndex < questions.length - 1) {
      setCurrentIndex(currentIndex + 1);
      setShowAnswer(false);
      setUserAnswer('');
      setAnswerCorrectness(null);
      setCardFlipped(false);
    } else if (mode !== "test") {
      // Loop back to first card for flashcards and learning mode
      setCurrentIndex(0);
      setShowAnswer(false);
      setCardFlipped(false);
      setUserAnswer('');
      setAnswerCorrectness(null);
    } else {
      // For test mode, show the summary at the end
      setShowSessionStats(true);
    }
  };

  const prevQuestion = () => {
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
    if (user?.id && !showAnswer) {
      const currentQuestion = getCurrentQuestion();
      const resourceId = currentQuestion?.sourceId;
      const resourceType = currentQuestion?.source === 'exam' ? 'exam' : 'lesson';
      updateFlashcardUsage(user.id, resourceId, resourceType);
    }
  };

  // Add a function to show answer with tracking
  const showAnswerWithTracking = () => {
    // Update flashcard usage when user shows the answer
    if (user?.id && !showAnswer) {
      const currentQuestion = getCurrentQuestion();
      const resourceId = currentQuestion?.sourceId;
      const resourceType = currentQuestion?.source === 'exam' ? 'exam' : 'lesson';
      updateFlashcardUsage(user.id, resourceId, resourceType);
    }
    
    setShowAnswer(true);
  };

  const shuffleQuestions = () => {
    const shuffled = [...questions].sort(() => Math.random() - 0.5);
    setQuestions(shuffled);
    setCurrentIndex(0);
    setShowAnswer(false);
    setUserAnswer('');
    setAnswerCorrectness(null);
    setCardFlipped(false);
    
    toast.success("Questions shuffled!", { 
      icon: '🔀',
      duration: 2000, 
      position: 'bottom-center' 
    });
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
    
    // Shuffle the questions for a new test
    const shuffledQuestions = [...questions].sort(() => Math.random() - 0.5);
    setQuestions(shuffledQuestions);
    setCurrentIndex(0);
    setShowAnswer(false);
    setUserAnswer('');
    setAnswerCorrectness(null);
    setCardFlipped(false);
  };

  // Add the checkAnswer function
  const checkAnswer = () => {
    const currentQuestion = getCurrentQuestion();
    if (!userAnswer.trim()) return; // Don't check empty answers

    // Update flashcard usage when user checks their answer
    if (user?.id) {
      const resourceId = currentQuestion?.sourceId;
      const resourceType = currentQuestion?.source === 'exam' ? 'exam' : 'lesson';
      updateFlashcardUsage(user.id, resourceId, resourceType);
    }
    
    const correctAnswer = currentQuestion?.answer?.toLowerCase().trim();
    const userAnswerText = userAnswer.toLowerCase().trim();
    
    let result;
    if (userAnswerText === correctAnswer) {
      result = "correct";
    } else {
      // Check if the answer is "close" using string similarity
      const similarity = calculateStringSimilarity(userAnswerText, correctAnswer);
      result = similarity > 0.8 ? "close" : "incorrect";
    }
    
    // Update test results
    setTestResults(prev => ({
      ...prev,
      total: prev.total + 1,
      correct: prev.correct + (result === "correct" ? 1 : 0),
      close: prev.close + (result === "close" ? 1 : 0),
      incorrect: prev.incorrect + (result === "incorrect" ? 1 : 0)
    }));
    
    setAnswerCorrectness(result);
    setShowAnswer(true);
  };

  // Add helper function for string similarity
  const calculateStringSimilarity = (str1, str2) => {
    if (str1 === str2) return 1;
    if (str1.length === 0 || str2.length === 0) return 0;
    
    const matrix = Array(str1.length + 1).fill().map(() => Array(str2.length + 1).fill(0));
    
    for (let i = 0; i <= str1.length; i++) matrix[i][0] = i;
    for (let j = 0; j <= str2.length; j++) matrix[0][j] = j;
    
    for (let i = 1; i <= str1.length; i++) {
      for (let j = 1; j <= str2.length; j++) {
        const cost = str1[i - 1] === str2[j - 1] ? 0 : 1;
        matrix[i][j] = Math.min(
          matrix[i - 1][j] + 1,
          matrix[i][j - 1] + 1,
          matrix[i - 1][j - 1] + cost
        );
      }
    }
    
    const maxLength = Math.max(str1.length, str2.length);
    return (maxLength - matrix[str1.length][str2.length]) / maxLength;
  };

  if (loading) {
    return (
      <div className="w-full h-full flex flex-col items-center justify-center p-8">
        <div className="w-16 h-16 border-t-4 border-blue-500 border-solid rounded-full animate-spin"></div>
        <p className="mt-4 text-gray-600">Loading practice questions...</p>
      </div>
    );
  }

  if (questions.length === 0) {
    return (
      <div className="w-full max-w-3xl mx-auto p-4 bg-white rounded-lg shadow-md">
        <div className="flex justify-between items-center mb-6">
          <Link href="/" className="flex items-center text-blue-600 hover:text-blue-800">
            <MdArrowBack className="mr-1" />
            <span>Back</span>
          </Link>
        </div>
        
        <div className="text-center py-12">
          <div className="text-5xl text-gray-300 mb-4">
            <MdOutlineFlag className="mx-auto" />
          </div>
          <h3 className="text-xl font-semibold mb-2">No Practice Questions Available</h3>
          <p className="text-gray-600 mb-6">
            There are no practice questions to review. Try selecting lessons with practice questions.
          </p>
          <Link href="/" className="px-4 py-2 bg-blue-600 text-white rounded-md hover:bg-blue-700 transition-colors">
            Go Back
          </Link>
        </div>
      </div>
    );
  }

  if (showSessionStats) {
    return (
      <div className="w-full max-w-4xl mx-auto p-4 bg-white rounded-lg shadow-md overflow-y-hidden">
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
                <div className="text-sm text-gray-600">Questions Reviewed</div>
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
              shuffleQuestions();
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

  const currentQuestion = getCurrentQuestion();

  return (
    <div>
    <div className="w-full max-w-6xl mx-auto p-4 flex flex-col items-center min-h-screen">
      <div className="w-full flex justify-between items-center mb-6">
        <Link href={examId ? `/exam/${examId}` : topicId ? `/topic/${topicId}` : "/"} className="flex items-center text-blue-600 hover:text-blue-800">
          <MdArrowBack className="mr-1" />
          <span>Back</span>
        </Link>
        
        <div className="flex items-center">
          <span className="text-gray-600 mr-3">
            {currentIndex + 1} / {questions.length}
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
          style={{ width: `${((currentIndex) / questions.length) * 100}%` }}
        ></div>
      </div>
      
      {/* Navigation buttons with added shuffle button */}
      <div className="flex justify-between items-center w-full mb-4">
        <button
          disabled={currentIndex === 0}
          onClick={prevQuestion}
          className={`p-3 rounded-full ${
            currentIndex === 0 ? 'text-gray-300 cursor-not-allowed' : 'text-blue-600 hover:bg-blue-50'
          }`}
          aria-label="Previous question"
        >
          <MdChevronLeft size={28} />
        </button>
        
        <div className="flex items-center gap-3">
          <button
            onClick={shuffleQuestions}
            className="p-2 rounded-full text-blue-600 hover:bg-blue-50 flex items-center"
            title="Shuffle questions"
          >
            <MdOutlineShuffle size={20} className="mr-1" />
            <span className="text-sm">Shuffle</span>
          </button>
          
          <div className="text-sm text-gray-500 hidden sm:block">
            {mode === "flashcards" 
              ? "Use ← → keys to navigate, ↑ ↓ keys or Space to flip, S to shuffle" 
              : "Use ← → keys to navigate between questions, S to shuffle"
            }
          </div>
        </div>
        
        <button
          onClick={nextQuestion}
          className="p-3 rounded-full text-blue-600 hover:bg-blue-50"
          aria-label="Next question"
        >
          <MdChevronRight size={28} />
        </button>
      </div>
      
      {/* Question container */}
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
            <div className={`absolute w-full h-full bg-white border border-gray-200 rounded-xl p-6 
                flex flex-col items-center justify-center
                ${showAnswer && mode !== "flashcards" ? 'hidden' : ''}
                ${cardFlipped ? 'hidden' : ''}
            `}>
              {/* Front face content */}
              <div className="text-center">
                <h2 className="text-2xl font-semibold mb-4">{getCurrentQuestion()?.question}</h2>
                
                {mode === "test" && (
                  <div className="mt-4 w-full">
                    <textarea
                      ref={answerInputRef}
                      className={`w-full p-3 border ${
                        answerCorrectness === "correct" ? "border-green-500 bg-green-50" :
                        answerCorrectness === "close" ? "border-yellow-500 bg-yellow-50" :
                        answerCorrectness === "incorrect" ? "border-red-500 bg-red-50" :
                        "border-gray-300"
                      } rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500 min-h-[100px]`}
                      placeholder="Type your answer..."
                      value={userAnswer}
                      onChange={(e) => setUserAnswer(e.target.value)}
                      onKeyDown={(e) => e.key === 'Enter' && !e.shiftKey && checkAnswer()}
                      disabled={showAnswer}
                    />
                    
                    {!showAnswer && (
                      <button 
                        onClick={checkAnswer}
                        className="mt-3 w-full px-4 py-2 bg-blue-600 text-white rounded-md hover:bg-blue-700 transition-colors"
                        disabled={!userAnswer.trim()}
                      >
                        Check Answer
                      </button>
                    )}
                    
                    {answerCorrectness !== null && (
                      <div className={`mt-3 p-3 rounded-md ${
                        answerCorrectness === "correct" ? "bg-green-100 text-green-800" :
                        answerCorrectness === "close" ? "bg-yellow-100 text-yellow-800" :
                        "bg-red-100 text-red-800"
                      }`}>
                        {answerCorrectness === "correct" 
                          ? "Correct! Well done." 
                          : answerCorrectness === "close" 
                            ? "Close! Your answer was partially correct." 
                            : "Incorrect. Review the correct answer."}
                      </div>
                    )}
                  </div>
                )}
                
                {/* Add show answer button for non-test mode */}
                {mode !== "test" && !showAnswer && (
                  <button 
                    onClick={() => showAnswerWithTracking()}
                    className="mt-4 px-6 py-3 bg-blue-600 text-white rounded-md hover:bg-blue-700 transition-colors"
                  >
                    Show Answer
                  </button>
                )}
              </div>
            </div>

            {/* Back face */}
            <div className={`absolute w-full h-full bg-white border border-gray-200 rounded-xl p-6 
                flex flex-col items-center justify-center 
                ${!showAnswer && mode !== "flashcards" ? 'hidden' : ''}
                ${!cardFlipped && mode === "flashcards" ? 'hidden' : ''}
            `}>
              {/* Back face content */}
              <div className="text-center">
                <h2 className="text-xl text-gray-500 mb-4">Answer</h2>
                <p className="text-2xl font-semibold mb-6">{getCurrentQuestion()?.answer || "No answer provided"}</p>
                
                {getCurrentQuestion()?.explanation && (
                  <div className="mt-4 p-3 bg-blue-50 text-blue-800 rounded-md">
                    <h3 className="font-medium mb-1">Explanation:</h3>
                    <p>{getCurrentQuestion().explanation}</p>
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
                Good <span className="text-xs">({getCurrentQuestion().interval ? `~${getCurrentQuestion().interval + 1} days` : '~3 days'})</span>
              </button>
              <button 
                onClick={() => handleAnswer("Easy")}
                className="px-4 py-2 bg-emerald-400 text-white rounded-md hover:bg-emerald-500 transition-colors"
              >
                Easy <span className="text-xs">({getCurrentQuestion().interval ? `~${getCurrentQuestion().interval * 2} days` : '~7 days'})</span>
              </button>
            </div>
          )}
          
          {mode === "test" && showAnswer && (
            <div className="flex justify-center">
              <button 
                onClick={nextQuestion}
                className="px-6 py-3 bg-blue-600 text-white rounded-md hover:bg-blue-700 transition-colors"
              >
                {currentIndex < questions.length - 1 ? "Next Question" : "Show Results"}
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
              {stats.newQuestions} new, {stats.learningQuestions} learning, {stats.reviewQuestions} review
              {stats.lapsedQuestions > 0 && `, ${stats.lapsedQuestions} lapsed`}
            </span>
          </div>
        </div>
      )}
    </div>
    </div>
  );
} 