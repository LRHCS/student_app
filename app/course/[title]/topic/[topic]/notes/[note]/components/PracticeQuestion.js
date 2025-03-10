"use client";

import React, { useState, useEffect, forwardRef, useRef } from "react";
import { supabase } from "../../../../../../../utils/supabase/client";
import { MdKeyboardArrowUp, MdKeyboardArrowDown, MdAdd, MdEdit, MdDelete } from 'react-icons/md';
import Link from 'next/link';
import { RiAiGenerate } from "react-icons/ri";
import { toast } from "react-hot-toast";

function PracticeQuestion({ lessonId, title, canEdit = true }, ref) {
  const [questions, setQuestions] = useState([]);
  const [isLoading, setIsLoading] = useState(false);
  const [isExpanded, setIsExpanded] = useState(false);
  const [editingStates, setEditingStates] = useState({});
  const [expandedAnswers, setExpandedAnswers] = useState({});
  const [showAddModal, setShowAddModal] = useState(false);
  const [newQuestion, setNewQuestion] = useState({ question: "", answer: "" });
  const questionInputRef = useRef(null);
  
  // New states for AI generation and animation
  const [isGenerating, setIsGenerating] = useState(false);
  const [animatingQuestions, setAnimatingQuestions] = useState([]);
  const [currentAnimationIndex, setCurrentAnimationIndex] = useState(0);
  const [isAnimating, setIsAnimating] = useState(false);

  // New states for review modes
  const [mode, setMode] = useState("normal"); // 'normal', 'learning', or 'test'
  const [currentIndex, setCurrentIndex] = useState(0);
  const [showAnswer, setShowAnswer] = useState(false);
  const [userAnswer, setUserAnswer] = useState("");
  const [answerFeedback, setAnswerFeedback] = useState(null);
  const [showSettings, setShowSettings] = useState(false);
  // For simplicity, using cardResults as a placeholder for progress
  const [cardResults, setCardResults] = useState([]);
  const [testSettings, setTestSettings] = useState({
    caseSensitive: false,
    strictMode: false,
    showHints: true,
    autoAdvance: true
  });

  useEffect(() => {
    fetchQuestions();
  }, [lessonId]);

  // Animation effect for sequential card reveals
  useEffect(() => {
    if (!isAnimating || animatingQuestions.length === 0) return;

    if (currentAnimationIndex < animatingQuestions.length) {
      const timer = setTimeout(() => {
        // Expand the answer for the current card
        setExpandedAnswers(prev => ({ 
          ...prev, 
          [animatingQuestions[currentAnimationIndex].id]: true 
        }));
        setCurrentAnimationIndex(prev => prev + 1);
      }, 800); // Delay between card reveals
      
      return () => clearTimeout(timer);
    } else {
      // Animation complete
      setIsAnimating(false);
      setCurrentAnimationIndex(0);
      setAnimatingQuestions([]);
    }
  }, [isAnimating, currentAnimationIndex, animatingQuestions]);

  const fetchQuestions = async () => {
    if (!lessonId) return;
    setIsLoading(true);
    
    const { data, error } = await supabase
      .from("lessons")
      .select("practice_question")
      .eq("id", lessonId)
      .maybeSingle();

    if (error) {
      console.error("Error fetching practice questions:", error);
    }
    
    if (data?.practice_question?.questions) {
      setQuestions(data.practice_question.questions);
      // Initialize cardResults array
      setCardResults(new Array(data.practice_question.questions.length).fill(null));
    } else {
      setQuestions([]);
      setCardResults([]);
    }
    setIsLoading(false);
  };

  const handleSave = async (questionId, newQ, newA) => {
    const updatedQuestions = questions.map(q => 
      q.id === questionId 
        ? { ...q, question: newQ, answer: newA } 
        : q
    );

    // Generate current timestamp
    const now = new Date().toISOString();

    const { error } = await supabase
      .from("lessons")
      .update({
        practice_question: { questions: updatedQuestions },
        updated_at: now
      })
      .eq("id", lessonId);

    if (error) {
      console.error("Error updating practice question:", error);
    } else {
      setQuestions(updatedQuestions);
      setEditingStates(prev => ({ ...prev, [questionId]: false }));
    }
  };

  // Generate questions with AI
  const handleGenerateQuestions = async () => {
    try {
      setIsGenerating(true);
      
      // Check if the lesson ID exists
      if (!lessonId) {
        toast.error("Missing lesson information. Please try again later.");
        return;
      }
      
      const response = await fetch("/api/generateQuestions", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ lessonId }),
      });
      
      // Handle non-JSON responses
      const contentType = response.headers.get("content-type");
      if (!contentType || !contentType.includes("application/json")) {
        throw new Error("Server error: Received non-JSON response");
      }
      
      const data = await response.json();
      
      if (!response.ok) {
        throw new Error(data.error || `Error: ${response.status}`);
      }
      
      if (data.questions && data.questions.length > 0) {
        // Add the new questions to existing ones
        const updatedQuestions = [...questions, ...data.questions];
        
        // Generate current timestamp
        const now = new Date().toISOString();
        
        // Save to database
        const { error } = await supabase
          .from("lessons")
          .update({
            practice_question: { questions: updatedQuestions },
            updated_at: now
          })
          .eq("id", lessonId);
          
        if (error) {
          console.error("Error saving generated questions:", error);
          toast.warning("Questions generated but couldn't be saved to database.");
        } else {
          setQuestions(updatedQuestions);
          setCardResults(new Array(updatedQuestions.length).fill(null));
          toast.success(`${data.questions.length} questions generated successfully!`);
          
          // Start sequential reveal animation for the new questions
          setAnimatingQuestions(data.questions);
          setCurrentAnimationIndex(0);
          setIsAnimating(true);
        }
      } else {
        throw new Error("No questions were generated");
      }
    } catch (error) {
      console.error("Error generating questions:", error);
      toast.error(error.message || "Failed to generate questions. Please try again.");
    } finally {
      setIsGenerating(false);
    }
  };

  const addNewQuestion = async () => {
    const questionToAdd = {
      id: Date.now().toString(),
      question: newQuestion.question,
      answer: newQuestion.answer
    };

    const updatedQuestions = [...questions, questionToAdd];
    
    // Generate current timestamp
    const now = new Date().toISOString();
    
    const { error } = await supabase
      .from("lessons")
      .update({
        practice_question: { questions: updatedQuestions },
        updated_at: now
      })
      .eq("id", lessonId);

    if (error) {
      console.error("Error adding new question:", error);
    } else {
      setQuestions(updatedQuestions);
      setCardResults(new Array(updatedQuestions.length).fill(null));
      setNewQuestion({ question: "", answer: "" });
      setShowAddModal(false);
      
      // Auto-reveal the new question
      setExpandedAnswers(prev => ({ ...prev, [questionToAdd.id]: true }));
      
      setTimeout(() => {
        if (questionInputRef.current) {
          questionInputRef.current.focus();
        }
      }, 0);
    }
  };

  const deleteQuestion = async (questionId) => {
    const updatedQuestions = questions.filter(q => q.id !== questionId);
    
    // Generate current timestamp
    const now = new Date().toISOString();
    
    const { error } = await supabase
      .from("lessons")
      .update({
        practice_question: { questions: updatedQuestions },
        updated_at: now
      })
      .eq("id", lessonId);

    if (error) {
      console.error("Error deleting question:", error);
    } else {
      setQuestions(updatedQuestions);
      setCardResults(new Array(updatedQuestions.length).fill(null));
    }
  };

  // Prepare flashcards array with additional fields (nextReview, interval)
  const flashcards = questions.map(q => ({
    ...q,
    nextReview: q.nextReview ? new Date(q.nextReview) : new Date(),
    interval: q.interval || 0
  }));

  // Navigation functions for review modes
  const handleNext = () => {
    setShowAnswer(false);
    setCurrentIndex(prev => (prev === flashcards.length - 1 ? 0 : prev + 1));
    setUserAnswer("");
    setAnswerFeedback(null);
  };

  const handlePrev = () => {
    setShowAnswer(false);
    setCurrentIndex(prev => (prev === 0 ? flashcards.length - 1 : prev - 1));
    setUserAnswer("");
    setAnswerFeedback(null);
  };

  // Simple checkAnswer function for test mode
  const checkAnswer = (userAns, correctAns) => {
    let u = userAns;
    let c = correctAns;
    if (!testSettings.caseSensitive) {
      u = u.toLowerCase();
      c = c.toLowerCase();
    }
    if (u === c) return 'exact';
    // For simplicity, if partially matching (at least one word common) mark as partial
    const uWords = u.split(" ").filter(Boolean);
    const cWords = c.split(" ").filter(Boolean);
    const common = uWords.filter(word => cWords.includes(word));
    if (common.length > 0) return 'partial';
    return 'none';
  };

  // Handle Test Mode Answer Submission
  const handleTestAnswer = () => {
    const currentCard = flashcards[currentIndex];
    const result = checkAnswer(userAnswer, currentCard.answer);
    let feedback = null;
    if (result === 'exact') {
      feedback = { type: 'exact', message: 'Perfect match!' };
    } else if (result === 'partial') {
      feedback = { type: 'partial', message: 'Partial match. Please review your answer.' };
    } else {
      feedback = { type: 'wrong', message: 'Incorrect answer.' };
    }
    setAnswerFeedback(feedback);
    // Auto advance if setting enabled and answer is exact
    if (testSettings.autoAdvance && result === 'exact') {
      setTimeout(() => {
        setUserAnswer("");
        setAnswerFeedback(null);
        handleNext();
      }, 1500);
    }
  };

  // Render progress bar (simple implementation)
  const renderProgressBar = () => {
    const widthPercent = flashcards.length ? (100 / flashcards.length) : 0;
    return (
      <div className="w-full h-2.5 bg-gray-300 rounded-full overflow-hidden flex">
        {flashcards.map((card, index) => (
          <div
            key={index}
            className={`h-full transition-all duration-300 ${index === currentIndex ? 'bg-blue-500' : 'bg-gray-500'}`}
            style={{ width: `${widthPercent}%` }}
          />
        ))}
      </div>
    );
  };

  // Render content based on mode
  const renderContent = () => {
    if (flashcards.length === 0) {
      return <div className="text-center text-gray-600 p-4">No flashcards available.</div>;
    }
    switch(mode) {
      case "normal": {
        const currentCard = flashcards[currentIndex];
        return (
          <div className="w-full max-w-2xl mx-auto">
            <div className="mb-6 px-4">
              {renderProgressBar()}
              <div className="flex justify-between items-center mt-2 text-sm">
                <span className="text-green-400">Card {currentIndex + 1} of {flashcards.length}</span>
              </div>
            </div>
            <div className="mb-6 flex justify-center items-center">
              <div
                onClick={() => setShowAnswer(!showAnswer)}
                className="relative w-11/12 sm:w-[30vw] h-[40vh] sm:h-[50vh] cursor-pointer transition-transform duration-700"
                style={{ 
                  transformStyle: "preserve-3d",
                  transform: showAnswer ? "rotateY(180deg)" : "rotateY(0deg)"
                }}
              >
                {/* Front Side (Question) */}
                <div
                  className="absolute inset-0 flex flex-col items-center justify-center bg-white rounded-lg shadow-xl p-6 border border-gray-300"
                  style={{ backfaceVisibility: "hidden" }}
                >
                  <span className="text-2xl font-semibold text-center">
                    {currentCard.question}
                  </span>
                  {!showAnswer && <div className="text-gray-400 text-sm mt-4">Click to see answer</div>}
                </div>
                {/* Back Side (Answer) */}
                <div
                  className="absolute inset-0 flex flex-col items-center justify-center bg-white rounded-lg shadow-xl p-6 border border-gray-300"
                  style={{ 
                    backfaceVisibility: "hidden",
                    transform: "rotateY(180deg)"
                  }}
                >
                  <span className="text-2xl font-semibold text-center">
                    {currentCard.answer}
                  </span>
                  <div className="flex gap-4 mt-4">
                    <button
                      onClick={() => handleNext()}
                      className="px-6 py-2 bg-green-500 text-white rounded-lg hover:bg-green-600 transition-colors"
                    >
                      I Got It!
                    </button>
                    <button
                      onClick={() => handleNext()}
                      className="px-6 py-2 bg-red-500 text-white rounded-lg hover:bg-red-600 transition-colors"
                    >
                      I Was Wrong
                    </button>
                  </div>
                </div>
              </div>
            </div>
            <div className="flex justify-center gap-4">
              <button onClick={handlePrev} className="text-blue-500 hover:text-blue-700">&larr;</button>
              <button onClick={handleNext} className="text-blue-500 hover:text-blue-700">&rarr;</button>
            </div>
          </div>
        );
      }
      case "learning": {
        // For learning mode, filter cards due for review
        const now = new Date();
        const dueCards = flashcards.filter(card => card.nextReview <= now);
        if(dueCards.length === 0) {
          return <div className="text-center text-gray-700 p-4">All caught up!</div>;
        }
        const currentCard = dueCards[currentIndex % dueCards.length];
        return (
          <div className="w-full max-w-2xl mx-auto">
            <div className="mb-6 px-4">
              {renderProgressBar()}
              <div className="text-gray-400 text-sm text-center mt-2">
                {dueCards.length - currentIndex} of {dueCards.length} cards remaining
              </div>
            </div>
            <div className="mb-6 flex justify-center items-center">
              <div
                onClick={() => setShowAnswer(!showAnswer)}
                className="relative w-11/12 sm:w-[30vw] h-[40vh] sm:h-[50vh] cursor-pointer transition-transform duration-700"
                style={{ 
                  transformStyle: "preserve-3d",
                  transform: showAnswer ? "rotateY(180deg)" : "rotateY(0deg)"
                }}
              >
                {/* Front Side (Question) */}
                <div
                  className="absolute inset-0 flex items-center justify-center bg-white rounded-lg shadow-xl p-6 border border-gray-300"
                  style={{ backfaceVisibility: "hidden" }}
                >
                  <span className="text-2xl font-semibold text-center">
                    {currentCard.question}
                  </span>
                </div>
                {/* Back Side (Answer) */}
                <div
                  className="absolute inset-0 flex items-center justify-center bg-white rounded-lg shadow-xl p-6 border border-gray-300"
                  style={{ 
                    backfaceVisibility: "hidden",
                    transform: "rotateY(180deg)"
                  }}
                >
                  <span className="text-2xl font-semibold text-center">
                    {currentCard.answer}
                  </span>
                </div>
              </div>
            </div>
            <div className="flex justify-center gap-4">
              <button onClick={handlePrev} className="text-blue-500 hover:text-blue-700">&larr;</button>
              <button onClick={handleNext} className="text-blue-500 hover:text-blue-700">&rarr;</button>
            </div>
          </div>
        );
      }
      case "test": {
        const currentCard = flashcards[currentIndex];
        return (
          <div className="w-full max-w-2xl mx-auto px-4">
            <div className="bg-white rounded-lg shadow-xl p-6 mb-6">
              <h3 className="text-xl font-semibold mb-4 text-center">
                {currentCard.question}
              </h3>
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
                      Strict Mode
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
                  Hint: {currentCard.answer.length} characters
                </div>
              )}
              {answerFeedback && (
                <div className={
                  "p-4 rounded-lg mb-4 " +
                  (answerFeedback.type === "exact"
                    ? "bg-green-100 text-green-700"
                    : answerFeedback.type === "partial"
                    ? "bg-yellow-100 text-yellow-700"
                    : "bg-red-100 text-red-700")
                }>
                  <p className="font-medium">{answerFeedback.message}</p>
                  <p className="text-sm mt-1">Correct answer: {currentCard.answer}</p>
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
          </div>
        );
      }
      default:
        return null;
    }
  };

  return (
    <div className="bg-white border-t border-gray-500 shadow-lg h-full" ref={ref}>
      <div 
        className="flex items-center justify-between px-4 py-2 bg-gray-100 cursor-pointer hover:bg-gray-200 sticky top-0 z-10"
        onClick={() => setIsExpanded(!isExpanded)}
      >
        <div className="flex items-center gap-2">
          {isExpanded ? <MdKeyboardArrowDown size={20} /> : <MdKeyboardArrowUp size={20} />}
          <span className="font-medium">Practice Questions</span>
        </div>
        <span className="text-gray-500 text-sm">
          {questions.length} question{questions.length !== 1 ? 's' : ''}
        </span>
      </div>

      {isExpanded && (
        <div className="relative p-4">
          {/* Mode Selector Links */}
          <div className="flex space-x-4 mb-4">
            {canEdit && (
              <Link href={`/flashcards?lessonId=${lessonId}&mode=normal`} className="px-4 py-2 rounded-lg bg-white text-black border border-gray-300"> 
                Flashcards
              </Link>
            )}
            {canEdit && (
              <>
                <Link href={`/flashcards?lessonId=${lessonId}&mode=learning`} className="px-4 py-2 rounded-lg bg-white text-black border border-gray-300"> 
                  Learning Mode
                </Link>
                <Link href={`/flashcards?lessonId=${lessonId}&mode=test`} className="px-4 py-2 rounded-lg bg-white text-black border border-gray-300"> 
                  Test Mode
                </Link>
              </>
            )}
            {canEdit && (
              <button
                onClick={handleGenerateQuestions}
                className="flex items-center gap-1 bg-violet-500 text-white px-3 py-2 rounded-lg text-sm hover:bg-violet-600 ml-auto"
                disabled={isGenerating || isAnimating}
              >
                {isGenerating ? (
                  <>
                    <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin"></div>
                    <span>Generating...</span>
                  </>
                ) : isAnimating ? (
                  <>
                    <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin"></div>
                    <span>Revealing...</span>
                  </>
                ) : (
                  <>
                    <RiAiGenerate size={16} /> AI-Generate Questions
                  </>
                )}
              </button>
            )}
          </div>
          
          {/* Review Content rendered fullscreen will be managed on /flashcards page, so here we can optionally have a link to full review if needed. */}

          {/* Below the mode links, keep the existing CRUD list of questions as before */}
          <hr className="my-4" />
          {isLoading ? (
            <div className="flex items-center justify-center p-4">
              <div className="w-16 h-16 border-8 border-blue-500 border-t-transparent rounded-full animate-spin"></div>
            </div>
          ) : (
            <div className="space-y-4">
              {questions.map((q, index) => {
                const isAnimatingThis = isAnimating && 
                  animatingQuestions.findIndex(aq => aq.id === q.id) !== -1 && 
                  animatingQuestions.findIndex(aq => aq.id === q.id) < currentAnimationIndex;
                
                return (
                  <div 
                    key={q.id} 
                    className={`border rounded-lg p-4 bg-white text-gray-900 transition-all duration-500 ${
                      isAnimatingThis ? 'opacity-100 translate-y-0' : 
                      isAnimating && animatingQuestions.some(aq => aq.id === q.id) ? 'opacity-0 translate-y-4' : 
                      'opacity-100'
                    }`}
                  >
                    {editingStates[q.id] ? (
                      <div className="space-y-2">
                        <textarea
                          value={q.question}
                          onChange={(e) => {
                            const updatedQuestions = questions.map(quest => 
                              quest.id === q.id ? { ...quest, question: e.target.value } : quest
                            );
                            setQuestions(updatedQuestions);
                          }}
                          placeholder="Write your question here..."
                          className="w-full border rounded p-2"
                          rows="2"
                        />
                        <textarea
                          value={q.answer}
                          onChange={(e) => {
                            const updatedQuestions = questions.map(quest => 
                              quest.id === q.id ? { ...quest, answer: e.target.value } : quest
                            );
                            setQuestions(updatedQuestions);
                          }}
                          placeholder="Write your answer here..."
                          className="w-full border rounded p-2"
                          rows="3"
                        />
                        <div className="flex gap-2">
                          {canEdit && (
                            <button
                              onClick={() => handleSave(q.id, q.question, q.answer)}
                              className="bg-green-500 text-white px-2 py-1 rounded text-sm hover:bg-green-600"
                            >
                              Save
                            </button>
                          )}
                          {canEdit && (
                            <button
                              onClick={() => setEditingStates(prev => ({ ...prev, [q.id]: false }))}
                              className="bg-gray-300 text-black px-2 py-1 rounded text-sm hover:bg-gray-400 ml-1"
                            >
                              Cancel
                            </button>
                          )}
                          {canEdit && (
                            <button
                              onClick={() => deleteQuestion(q.id)}
                              className="text-red-500 hover:text-red-600 p-1"
                            >
                              <MdDelete size={18} />
                            </button>
                          )}
                        </div>
                      </div>
                    ) : (
                      <div>
                        <div className="flex justify-between items-start">
                          <p className="font-medium">
                            {q.question || "No question set"}
                          </p>
                          {canEdit && !isAnimating && (
                            <button
                              onClick={() => setEditingStates(prev => ({ ...prev, [q.id]: true }))}
                              className="text-blue-500 hover:text-blue-600 p-1"
                            >
                              <MdEdit size={18} />
                            </button>
                          )}
                        </div>
                        <div 
                          className="mt-2 cursor-pointer text-gray-600 hover:text-gray-900"
                          onClick={() => {
                            if (!isAnimating || !animatingQuestions.some(aq => aq.id === q.id)) {
                              setExpandedAnswers(prev => ({ ...prev, [q.id]: !prev[q.id] }));
                            }
                          }}
                        >
                          <div className="flex items-center gap-1">
                            {expandedAnswers[q.id] ? <MdKeyboardArrowDown size={16} /> : <MdKeyboardArrowUp size={16} />}
                            <span className="text-sm">Answer</span>
                          </div>
                          {expandedAnswers[q.id] && (
                            <p className="mt-1 pl-5 text-gray-700">
                              {q.answer || "No answer provided"}
                            </p>
                          )}
                        </div>
                      </div>
                    )}
                  </div>
                );
              })}
              {canEdit && (
                <button
                  onClick={() => setShowAddModal(true)}
                  className="w-full bg-gray-100 text-gray-700 px-4 py-2 rounded flex items-center justify-center gap-2 hover:bg-gray-200"
                >
                  <MdAdd size={20} />
                  Add Question
                </button>
              )}
            </div>
          )}

          {/* Add Question Modal */}
          {showAddModal && (
            <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
              <div className="bg-white rounded-lg p-6 w-full max-w-lg">
                <h2 className="text-xl font-semibold mb-4 text-black">Add New Question</h2>
                <div className="space-y-4">
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">Question</label>
                    <textarea
                      ref={questionInputRef}
                      value={newQuestion.question}
                      onChange={(e) => setNewQuestion(prev => ({ ...prev, question: e.target.value }))}
                      placeholder="Write your question here..."
                      className="w-full border rounded p-2 text-black"
                      rows="3"
                      autoFocus
                    />
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1 text-black">Answer</label>
                    <textarea
                      value={newQuestion.answer}
                      onChange={(e) => setNewQuestion(prev => ({ ...prev, answer: e.target.value }))}
                      placeholder="Write your answer here..."
                      className="w-full border rounded p-2 text-black" 
                      rows="4"
                    />
                  </div>
                  <div className="flex justify-between pt-4">
                    <button
                      onClick={() => {
                        setShowAddModal(false);
                        setNewQuestion({ question: "", answer: "" });
                      }}
                      className="px-4 py-2 bg-gray-200 text-gray-800 rounded hover:bg-gray-300"
                    >
                      Close
                    </button>
                    {canEdit && (
                      <button
                        onClick={addNewQuestion}
                        disabled={!newQuestion.question.trim() || !newQuestion.answer.trim()}
                        className="px-4 py-2 bg-blue-500 text-white rounded hover:bg-blue-600 disabled:opacity-50 disabled:cursor-not-allowed"
                      >
                        Add Question
                      </button>
                    )}
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

export default forwardRef(PracticeQuestion); 