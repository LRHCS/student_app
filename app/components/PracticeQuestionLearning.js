"use client";

import { useState, useEffect, useRef } from "react";
import { calculateNextReview, prepareLearningSession, calculateCardStats } from "../utils/spacedRepetition";
import { supabase } from "../utils/supabase/client";
import toast from "react-hot-toast";
import { MdArrowBack, MdOutlineTimer, MdCheck, MdClose, MdChevronLeft, MdChevronRight, MdOutlineFlag, MdRefresh } from "react-icons/md";
import Link from "next/link";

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
  const answerInputRef = useRef(null);

  useEffect(() => {
    if (initialQuestions.length > 0) {
      // Use provided questions if available
      prepareQuestions(initialQuestions);
    } else if (lessonIds.length > 0 || topicId || examId) {
      // Otherwise fetch questions based on provided IDs
      fetchQuestions();
    } else {
      setLoading(false);
      setQuestions([]);
    }
    // Stringify arrays to prevent unnecessary re-renders due to reference changes
  }, [examId, topicId, JSON.stringify(lessonIds), JSON.stringify(initialQuestions)]);

  const fetchQuestions = async () => {
    setLoading(true);
    try {
      let allQuestions = [];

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
      
      // Fetch questions from an exam's lessons
      else if (examId) {
        // First, get topics associated with this exam
        const { data: examTopics, error: examTopicsError } = await supabase
          .from("exam_topics")
          .select("topic_id")
          .eq("exam_id", examId);
          
        if (examTopicsError) throw examTopicsError;
        
        if (examTopics?.length > 0) {
          const topicIds = examTopics.map(et => et.topic_id);
          
          // Fetch lessons from these topics
          const { data: lessons, error: lessonsError } = await supabase
            .from("lessons")
            .select("id, title, practice_question")
            .in("topic_id", topicIds)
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
      }

      prepareQuestions(allQuestions);
    } catch (err) {
      console.error("Error fetching practice questions:", err);
      toast.error("Failed to load practice questions");
      setLoading(false);
    }
  };

  const prepareQuestions = (allQuestions) => {
    // In learning mode, use the order defined by prepareLearningSession
    // In test mode, randomize the questions
    let processedQuestions;
    
    if (mode === "learning") {
      processedQuestions = prepareLearningSession(allQuestions);
      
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
      // For test mode, randomize the questions
      processedQuestions = [...allQuestions].sort(() => Math.random() - 0.5);
    }
    
    setQuestions(processedQuestions);
    setCurrentIndex(0);
    setLoading(false);
  };

  const getCurrentQuestion = () => {
    return questions[currentIndex];
  };

  const checkAnswer = () => {
    const currentQuestion = getCurrentQuestion();
    const correctAnswer = currentQuestion.answer;
    
    // Basic string normalization for comparison
    const normalizedUserAnswer = userAnswer.trim().toLowerCase();
    const normalizedCorrectAnswer = correctAnswer.trim().toLowerCase();
    
    // Check if answer is correct (exact match or contains key parts)
    const isExactMatch = normalizedUserAnswer === normalizedCorrectAnswer;
    const isPartialMatch = normalizedCorrectAnswer.includes(normalizedUserAnswer) || 
                           normalizedUserAnswer.includes(normalizedCorrectAnswer);
                           
    // Set correctness state
    if (isExactMatch) {
      setAnswerCorrectness("correct");
    } else if (isPartialMatch && normalizedUserAnswer.length > 10) { // Only count substantial partial matches
      setAnswerCorrectness("partial");
    } else {
      setAnswerCorrectness("incorrect");
    }
    
    setShowAnswer(true);
  };

  const handleRating = async (rating) => {
    // Update session stats
    setSessionStats(prev => ({
      ...prev,
      [rating.toLowerCase()]: prev[rating.toLowerCase()] + 1,
      totalReviewed: prev.totalReviewed + 1
    }));

    if (mode === "learning") {
      // Get current question
      const currentQuestion = getCurrentQuestion();
      
      // Calculate next review with SM-2 algorithm
      const updatedQuestion = calculateNextReview(currentQuestion, rating);
      
      // Update the question in the local state
      const newQuestions = [...questions];
      newQuestions[currentIndex] = updatedQuestion;
      setQuestions(newQuestions);
      
      // Save changes to the database
      await saveQuestionProgress(updatedQuestion);
    }
    
    // Move to next question or show completion
    if (currentIndex < questions.length - 1) {
      setCurrentIndex(currentIndex + 1);
      setUserAnswer("");
      setShowAnswer(false);
      setAnswerCorrectness(null);
      
      // Focus the answer input when moving to the next question
      setTimeout(() => {
        if (answerInputRef.current) {
          answerInputRef.current.focus();
        }
      }, 100);
    } else {
      // Session complete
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

  const saveQuestionProgress = async (question) => {
    try {
      // Get current practice questions from the lesson
      const { data: lessonData, error: lessonError } = await supabase
        .from("lessons")
        .select("practice_question")
        .eq("id", question.sourceId)
        .single();

      if (lessonError) throw lessonError;

      // Update the specific question in the collection
      const currentQuestions = lessonData?.practice_question?.questions || [];
      const updatedQuestions = currentQuestions.map(q => 
        q.id === question.id 
          ? {
              ...q,
              easeFactor: question.easeFactor,
              interval: question.interval,
              repetitions: question.repetitions,
              lapses: question.lapses,
              state: question.state,
              nextReview: question.nextReview,
              lastReviewed: question.lastReviewed,
              rating: question.rating
            } 
          : q
      );

      // Save updated questions back to database
      const { error: updateError } = await supabase
        .from("lessons")
        .update({
          practice_question: { questions: updatedQuestions },
          updated_at: new Date().toISOString()
        })
        .eq("id", question.sourceId);

      if (updateError) throw updateError;
    } catch (err) {
      console.error("Error saving question progress:", err);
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
    
    // If in learning mode, prepare a new session based on due questions
    if (mode === "learning") {
      prepareQuestions(questions);
    } else {
      // In test mode, just shuffle the questions again
      const shuffledQuestions = [...questions].sort(() => Math.random() - 0.5);
      setQuestions(shuffledQuestions);
      setCurrentIndex(0);
      setUserAnswer("");
      setShowAnswer(false);
      setAnswerCorrectness(null);
    }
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
      <div className="w-full max-w-3xl mx-auto p-4 bg-white rounded-lg shadow-md">
        <div className="flex justify-between items-center mb-6">
          <Link href="/" className="flex items-center text-blue-600 hover:text-blue-800">
            <MdArrowBack className="mr-1" />
            <span>Back</span>
          </Link>
          <h2 className="text-xl font-semibold">Session Complete</h2>
        </div>
        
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
        
        <div className="flex flex-wrap gap-3 justify-center">
          <Link href="/" className="px-4 py-2 bg-gray-100 text-gray-800 rounded-md hover:bg-gray-200 transition-colors">
            Exit
          </Link>
          <button 
            onClick={resetSession}
            className="px-4 py-2 bg-blue-600 text-white rounded-md hover:bg-blue-700 transition-colors flex items-center"
          >
            <MdRefresh className="mr-1" />
            Start New Session
          </button>
        </div>
      </div>
    );
  }

  const currentQuestion = getCurrentQuestion();

  return (
    <div className="w-full max-w-3xl mx-auto p-4 bg-white rounded-lg shadow-md">
      <div className="flex justify-between items-center mb-6">
        <Link href="/" className="flex items-center text-blue-600 hover:text-blue-800">
          <MdArrowBack className="mr-1" />
          <span>Back</span>
        </Link>
        
        <div className="flex items-center">
          <span className="text-gray-600 mr-3">
            {currentIndex + 1} / {questions.length}
          </span>
          <div className="bg-blue-100 text-blue-800 px-3 py-1 rounded-md text-sm font-medium">
            {mode === "learning" ? "Learning Mode" : "Test Mode"}
          </div>
        </div>
      </div>
      
      {/* Progress bar */}
      <div className="h-2 bg-gray-200 rounded-full mb-6 overflow-hidden">
        <div 
          className="h-full bg-blue-600 transition-all duration-300"
          style={{ width: `${((currentIndex) / questions.length) * 100}%` }}
        ></div>
      </div>
      
      {/* Question source */}
      {currentQuestion.lessonTitle && (
        <div className="text-sm text-gray-500 mb-4">
          From: {currentQuestion.lessonTitle}
        </div>
      )}
      
      {/* Question display */}
      <div className="bg-white border border-gray-200 rounded-lg p-6 mb-6 shadow-sm">
        <div className="text-gray-500 text-sm mb-2">
          {mode === "learning" && currentQuestion.state && (
            <span className={`inline-block px-2 py-0.5 rounded-full text-xs mr-2 ${
              currentQuestion.state === 'New' ? 'bg-blue-100 text-blue-800' :
              currentQuestion.state === 'Learning' ? 'bg-green-100 text-green-800' :
              currentQuestion.state === 'Lapsed' ? 'bg-orange-100 text-orange-800' :
              'bg-purple-100 text-purple-800'
            }`}>
              {currentQuestion.state}
            </span>
          )}
          Question
        </div>
        
        <div className="text-lg mb-6">{currentQuestion.question}</div>
        
        {/* Answer input */}
        <div className="mb-4">
          <label htmlFor="answer" className="block text-sm font-medium text-gray-700 mb-2">
            Your Answer
          </label>
          <textarea
            id="answer"
            ref={answerInputRef}
            value={userAnswer}
            onChange={(e) => setUserAnswer(e.target.value)}
            disabled={showAnswer}
            placeholder="Type your answer here..."
            className={`w-full p-3 border ${
              answerCorrectness === "correct" ? "border-green-300 bg-green-50" :
              answerCorrectness === "partial" ? "border-yellow-300 bg-yellow-50" :
              answerCorrectness === "incorrect" ? "border-red-300 bg-red-50" :
              "border-gray-300"
            } rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500 min-h-[100px]`}
          />
        </div>
        
        {/* Show check answer button when answer not shown */}
        {!showAnswer && (
          <button
            onClick={checkAnswer}
            disabled={!userAnswer.trim()}
            className={`w-full py-2 ${
              userAnswer.trim() ? "bg-blue-600 hover:bg-blue-700" : "bg-gray-300 cursor-not-allowed"
            } text-white rounded-md transition-colors`}
          >
            Check Answer
          </button>
        )}
        
        {/* Show correct answer when revealed */}
        {showAnswer && (
          <div className="mt-6 pt-4 border-t border-gray-200">
            <div className="text-gray-500 text-sm mb-2">Correct Answer</div>
            <div className={`p-3 rounded-md ${
              answerCorrectness === "correct" ? "bg-green-50 border border-green-200" :
              answerCorrectness === "partial" ? "bg-yellow-50 border border-yellow-200" :
              "bg-white border border-gray-200"
            }`}>
              <div className="text-lg whitespace-pre-wrap">{currentQuestion.answer}</div>
            </div>
            
            {/* Answer result message */}
            <div className={`mt-4 p-3 rounded-md ${
              answerCorrectness === "correct" ? "bg-green-100 text-green-800" :
              answerCorrectness === "partial" ? "bg-yellow-100 text-yellow-800" :
              "bg-red-100 text-red-800"
            }`}>
              {answerCorrectness === "correct" ? 
                "Correct! Your answer matches the expected answer." :
                answerCorrectness === "partial" ?
                "Partially correct. Your answer contains some correct elements." :
                "Incorrect. Compare your answer with the correct one above."
              }
            </div>
          </div>
        )}
      </div>
      
      {/* Rating buttons - only show after answer is checked */}
      {showAnswer && (
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          <button
            onClick={() => handleRating('Again')}
            className="p-3 flex flex-col items-center justify-center bg-red-100 text-red-700 rounded-lg hover:bg-red-200 transition-colors"
          >
            <span className="font-semibold mb-1">Again</span>
            <span className="text-xs">(&lt; 1m)</span>
          </button>
          
          <button
            onClick={() => handleRating('Hard')}
            className="p-3 flex flex-col items-center justify-center bg-orange-100 text-orange-700 rounded-lg hover:bg-orange-200 transition-colors"
          >
            <span className="font-semibold mb-1">Hard</span>
            <span className="text-xs">
              {mode === "learning" && currentQuestion.repetitions > 0 ? 
                `(${Math.round(currentQuestion.interval * 1.2)}d)` : 
                "(1d)"}
            </span>
          </button>
          
          <button
            onClick={() => handleRating('Good')}
            className="p-3 flex flex-col items-center justify-center bg-green-100 text-green-700 rounded-lg hover:bg-green-200 transition-colors"
          >
            <span className="font-semibold mb-1">Good</span>
            <span className="text-xs">
              {mode === "learning" && currentQuestion.repetitions > 1 ? 
                `(${Math.round(currentQuestion.interval * (currentQuestion.easeFactor || 2.5))}d)` : 
                currentQuestion.repetitions === 1 ? 
                "(3d)" : 
                "(1d)"}
            </span>
          </button>
          
          <button
            onClick={() => handleRating('Easy')}
            className="p-3 flex flex-col items-center justify-center bg-emerald-100 text-emerald-700 rounded-lg hover:bg-emerald-200 transition-colors"
          >
            <span className="font-semibold mb-1">Easy</span>
            <span className="text-xs">
              {mode === "learning" && currentQuestion.repetitions > 1 ? 
                `(${Math.round(currentQuestion.interval * (currentQuestion.easeFactor || 2.5) * 1.3)}d)` : 
                currentQuestion.repetitions === 1 ? 
                "(7d)" : 
                "(3d)"}
            </span>
          </button>
        </div>
      )}
      
      {/* Question navigation - only show when answer is not visible */}
      {!showAnswer && (
        <div className="flex justify-between mt-4">
          <button
            disabled={currentIndex === 0}
            onClick={() => {
              if (currentIndex > 0) {
                setCurrentIndex(currentIndex - 1);
                setUserAnswer("");
                setAnswerCorrectness(null);
              }
            }}
            className={`p-2 flex items-center ${
              currentIndex === 0 ? 'text-gray-400 cursor-not-allowed' : 'text-blue-600 hover:text-blue-800'
            }`}
          >
            <MdChevronLeft size={20} className="mr-1" />
            <span>Previous</span>
          </button>
          
          <button
            disabled={currentIndex === questions.length - 1}
            onClick={() => {
              if (currentIndex < questions.length - 1) {
                setCurrentIndex(currentIndex + 1);
                setUserAnswer("");
                setAnswerCorrectness(null);
              }
            }}
            className={`p-2 flex items-center ${
              currentIndex === questions.length - 1 ? 'text-gray-400 cursor-not-allowed' : 'text-blue-600 hover:text-blue-800'
            }`}
          >
            <span>Skip</span>
            <MdChevronRight size={20} className="ml-1" />
          </button>
        </div>
      )}
    </div>
  );
} 