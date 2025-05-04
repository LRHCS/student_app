"use client";

import { useState, useEffect, useRef } from "react";
import { calculateNextReview, prepareLearningSession, calculateCardStats } from "../utils/spacedRepetition";
import { supabase } from "../utils/supabase/client";
import toast from "react-hot-toast";
import { MdArrowBack, MdOutlineTimer, MdCheck, MdClose, MdChevronLeft, MdChevronRight, MdOutlineBarChart, MdOutlineFlag, MdRefresh, MdKeyboardArrowUp, MdKeyboardArrowDown, MdOutlineShuffle } from "react-icons/md";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { updateFlashcardUsage } from '../utils/trackFlashcardUsage';
import { useUser } from '../contexts/UserContext';

export default function PracticeLearning({ 
  examId = null, 
  topicId = null, 
  examIds = [],
  mode = "learning",
  initialQuestions = [],
  onComplete = null
}) {
  const [questions, setQuestions] = useState([]);
  const [currentIndex, setCurrentIndex] = useState(0);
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
  const router = useRouter();
  const [showSessionStats, setShowSessionStats] = useState(false);
  const [userAnswer, setUserAnswer] = useState('');
  const [isCorrect, setIsCorrect] = useState(null);
  const { user } = useUser();

  useEffect(() => {
    if (initialQuestions.length > 0) {
      prepareQuestions(initialQuestions);
    } else if (examId || topicId || examIds.length > 0) {
      fetchQuestions();
    } else {
      setLoading(false);
      setQuestions([]);
    }
  }, [examId, topicId, JSON.stringify(examIds), JSON.stringify(initialQuestions)]);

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
          }
          break;
        case 'ArrowRight':
          nextQuestion();
          break;
        case ' ':
          if (!showAnswer) {
            setShowAnswer(true);
          }
          break;
        case 's':
        case 'S':
          shuffleQuestions();
          break;
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [currentIndex, questions.length, showAnswer, showSessionStats, isCorrect]);

  const fetchQuestions = async () => {
    setLoading(true);
    try {
      let allQuestions = [];

      // Fetch questions based on examId
      if (examId) {
        const { data: examData, error: examError } = await supabase
          .from("exams")
          .select("practice_questions")
          .eq("id", examId)
          .single();

        if (examError) throw examError;

        if (examData?.practice_questions?.questions) {
          allQuestions = examData.practice_questions.questions.map(question => ({
            ...question,
            source: "exam",
            sourceId: examId
          }));
        }
      }
      
      // Fetch questions based on topicId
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
            .select("id, practice_questions")
            .in("id", examIds)
            .not("practice_questions", "is", null);
            
          if (relatedExamsError) throw relatedExamsError;
          
          relatedExams?.forEach(exam => {
            if (exam.practice_questions?.questions) {
              allQuestions.push(...exam.practice_questions.questions.map(question => ({
                ...question,
                source: "exam",
                sourceId: exam.id
              })));
            }
          });
        }
      }
      
      // Fetch questions based on multiple examIds
      else if (examIds.length > 0) {
        const { data: relatedExams, error: relatedExamsError } = await supabase
          .from("exams")
          .select("id, practice_questions")
          .in("id", examIds)
          .not("practice_questions", "is", null);
          
        if (relatedExamsError) throw relatedExamsError;
        
        relatedExams?.forEach(exam => {
          if (exam.practice_questions?.questions) {
            allQuestions.push(...exam.practice_questions.questions.map(question => ({
              ...question,
              source: "exam",
              sourceId: exam.id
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
      // In learning mode, ONLY get questions that are due
      const now = new Date();
      processedQuestions = allQuestions.filter(question => {
        if (!question.nextReview) return true; // New questions are always included
        const reviewDate = new Date(question.nextReview);
        return reviewDate <= now;
      });
      
      processedQuestions = prepareLearningSession(processedQuestions);
      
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
    setIsCorrect(null);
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
      const resourceId = getCurrentQuestion()?.sourceId;
      const resourceType = getCurrentQuestion()?.source === 'exam' ? 'exam' : 'lesson';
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
      
      // Save progress to database if needed
      await saveQuestionProgress(updatedQuestion);
    }
    
    if (currentIndex < questions.length - 1) {
      setCurrentIndex(currentIndex + 1);
      setShowAnswer(false);
      setUserAnswer('');
      setIsCorrect(null);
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

  const saveQuestionProgress = async (updatedQuestion) => {
    try {
      // Save progress to database
      const { data: lesson, error: lessonError } = await supabase
        .from('lessons')
        .select('practice_question')
        .eq('id', updatedQuestion.sourceId)
        .single();
        
      if (lessonError) throw lessonError;
      
      if (lesson?.practice_question?.questions) {
        const updatedQuestions = lesson.practice_question.questions.map(q => 
          q.id === updatedQuestion.id 
            ? {
                ...q,
                easeFactor: updatedQuestion.easeFactor,
                interval: updatedQuestion.interval,
                repetitions: updatedQuestion.repetitions,
                lapses: updatedQuestion.lapses,
                state: updatedQuestion.state,
                lastReviewed: updatedQuestion.lastReviewed,
                rating: updatedQuestion.rating,
                lastRated: new Date().toISOString() // Add lastRated timestamp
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
          .eq('id', updatedQuestion.sourceId);
          
        if (updateError) throw updateError;
      }
    } catch (error) {
      console.error("Error saving question progress:", error);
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
    
    if (mode === "learning") {
      prepareQuestions(questions);
    } else {
      const shuffledQuestions = [...questions].sort(() => Math.random() - 0.5);
      setQuestions(shuffledQuestions);
      setCurrentIndex(0);
      setShowAnswer(false);
      setUserAnswer('');
      setIsCorrect(null);
    }
  };

  const nextQuestion = () => {
    if (currentIndex < questions.length - 1) {
      setCurrentIndex(currentIndex + 1);
      setShowAnswer(false);
      setUserAnswer('');
      setIsCorrect(null);
    } else if (mode !== "test") {
      // Loop back to first question for practice and learning mode
      setCurrentIndex(0);
      setShowAnswer(false);
      setUserAnswer('');
      setIsCorrect(null);
    } else {
      // For test mode, show the summary at the end
      setShowSessionStats(true);
    }
  };

  const prevQuestion = () => {
    if (currentIndex > 0) {
      setCurrentIndex(currentIndex - 1);
      setShowAnswer(false);
    }
  };

  const shuffleQuestions = () => {
    const shuffled = [...questions].sort(() => Math.random() - 0.5);
    setQuestions(shuffled);
    setCurrentIndex(0);
    setShowAnswer(false);
    setUserAnswer('');
    setIsCorrect(null);
    
    toast.success("Questions shuffled!", { 
      icon: '🔀',
      duration: 2000, 
      position: 'bottom-center' 
    });
  };

  // Add tracking when a user reveals the answer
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

  if (loading) {
    return (
      <div className="w-full h-full flex flex-col items-center justify-center p-8">
        <div className="w-16 h-16 border-t-4 border-blue-500 border-solid rounded-full animate-spin"></div>
        <p className="mt-4 text-gray-600">Loading practice questions...</p>
      </div>
    );
  }

  if (questions.length === 0 && !loading) {
    return (
      <div className="w-full max-w-3xl mx-auto p-4 bg-white rounded-lg shadow-md overflow-y-hidden">
        <div className="flex justify-between items-center mb-6">
          <Link href={examId ? `/exam/${examId}` : "/"} className="flex items-center text-blue-600 hover:text-blue-800">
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
            There are no practice questions due for review. Come back later or add more questions.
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
      <div className="w-full max-w-4xl mx-auto p-4 bg-white rounded-lg shadow-md overflow-y-hidden">
        <div className="flex justify-between items-center mb-6">
          <Link href={examId ? `/exam/${examId}` : "/"} className="flex items-center text-blue-600 hover:text-blue-800">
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
        
        <div className="flex flex-wrap gap-3 justify-center mt-8">
          <Link href={examId ? `/exam/${examId}` : "/"} className="px-4 py-2 bg-gray-100 text-gray-800 rounded-md hover:bg-gray-200 transition-colors">
            Exit
          </Link>
          
          <button 
            onClick={resetSession}
            className="px-4 py-2 bg-blue-600 text-white rounded-md hover:bg-blue-700 transition-colors flex items-center"
          >
            <MdRefresh className="mr-1" />
            Start New Session
          </button>
          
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
    <div className="w-full max-w-6xl mx-auto p-4 flex flex-col items-center min-h-screen">
      <div className="w-full flex justify-between items-center mb-6">
        <Link href={examId ? `/exam/${examId}` : "/"} className="flex items-center text-blue-600 hover:text-blue-800">
          <MdArrowBack className="mr-1" />
          <span>Back</span>
        </Link>
        
        <div className="flex items-center">
          <span className="text-gray-600 mr-3">
            {currentIndex + 1} / {questions.length}
          </span>
          <div className="bg-blue-100 text-blue-800 px-3 py-1 rounded-md text-sm font-medium">
            Learning Mode
          </div>
        </div>
      </div>
      
      <div className="h-2 bg-gray-200 rounded-full mb-6 overflow-hidden w-full">
        <div 
          className="h-full bg-blue-600 transition-all duration-300"
          style={{ width: `${((currentIndex) / questions.length) * 100}%` }}
        ></div>
      </div>
      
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
            Use ← → keys to navigate, Space to show answer, S to shuffle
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
      
      <div className="w-full flex justify-center items-center flex-grow">
        <div className="w-full max-w-3xl bg-white border border-gray-200 rounded-xl p-6">
          <div className="text-center">
            <h2 className="text-2xl font-semibold mb-4">{currentQuestion.question}</h2>
            
            {showAnswer && (
              <div className="mt-6">
                <h3 className="text-xl text-gray-500 mb-4">Answer</h3>
                <p className="text-2xl font-semibold mb-6">{currentQuestion.answer}</p>
                
                {currentQuestion.explanation && (
                  <div className="mt-4 p-3 bg-blue-50 text-blue-800 rounded-md">
                    <h3 className="font-medium mb-1">Explanation:</h3>
                    <p>{currentQuestion.explanation}</p>
                  </div>
                )}
              </div>
            )}
            
            {!showAnswer && (
              <button 
                onClick={() => showAnswerWithTracking()}
                className="mt-4 px-6 py-3 bg-blue-600 text-white rounded-md hover:bg-blue-700 transition-colors"
              >
                Show Answer
              </button>
            )}
          </div>
        </div>
      </div>
      
      {showAnswer && (
        <div className="w-full mt-6 mb-4">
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
              Good <span className="text-xs">({currentQuestion.interval ? `~${currentQuestion.interval + 1} days` : '~3 days'})</span>
            </button>
            <button 
              onClick={() => handleAnswer("Easy")}
              className="px-4 py-2 bg-emerald-400 text-white rounded-md hover:bg-emerald-500 transition-colors"
            >
              Easy <span className="text-xs">({currentQuestion.interval ? `~${currentQuestion.interval * 2} days` : '~7 days'})</span>
            </button>
          </div>
        </div>
      )}
      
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
    </div>
  );
} 