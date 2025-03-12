"use client";

import { useState, useEffect } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { createClientComponentClient } from "@supabase/auth-helpers-nextjs";
import toast from "react-hot-toast";
import { 
  FaSpinner, 
  FaChevronLeft, 
  FaCheck, 
  FaTimes, 
  FaEye, 
  FaEyeSlash,
  FaChevronRight,
  FaRedo
} from "react-icons/fa";

export default function PracticeExamClient({ initialData }) {
  const router = useRouter();
  const supabase = createClientComponentClient();
  
  const [isLoading, setIsLoading] = useState(false);
  const [examData, setExamData] = useState(null);
  const [currentStep, setCurrentStep] = useState("intro"); // intro, multipleChoice, shortAnswer, essay, review
  const [currentQuestionIndex, setCurrentQuestionIndex] = useState(0);
  const [userAnswers, setUserAnswers] = useState({
    multipleChoice: {},
    shortAnswer: {},
    essay: {}
  });
  const [showAnswers, setShowAnswers] = useState(false);
  const [progressPercent, setProgressPercent] = useState(0);
  const [error, setError] = useState(null);

  const generateExam = async () => {
    setIsLoading(true);
    setError(null);
    
    try {
      const response = await fetch("/api/generatePracticeExam", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          topicId: initialData.topicId,
          topicTitle: initialData.topicTitle,
        }),
      });

      if (!response.ok) {
        const errorData = await response.json();
        throw new Error(errorData.error || "Failed to generate exam");
      }

      const data = await response.json();
      
      if (!data.exam) {
        throw new Error("No exam data received from the server");
      }
      
      // Validate the exam structure
      if (!data.exam.multipleChoice || !Array.isArray(data.exam.multipleChoice) || 
          !data.exam.shortAnswer || !Array.isArray(data.exam.shortAnswer) ||
          !data.exam.essay || !Array.isArray(data.exam.essay)) {
        throw new Error("Received invalid exam structure from the server");
      }
      
      setExamData(data.exam);
      setCurrentStep("multipleChoice");
      
      // Initialize userAnswers with empty values
      const mcAnswers = {};
      data.exam.multipleChoice.forEach((_, index) => {
        mcAnswers[index] = null;
      });
      
      const saAnswers = {};
      data.exam.shortAnswer.forEach((_, index) => {
        saAnswers[index] = "";
      });
      
      const essayAnswers = {};
      data.exam.essay.forEach((_, index) => {
        essayAnswers[index] = "";
      });
      
      setUserAnswers({
        multipleChoice: mcAnswers,
        shortAnswer: saAnswers,
        essay: essayAnswers
      });
      
    } catch (error) {
      console.error("Error generating exam:", error);
      setError(error.message || "Failed to generate practice exam");
      toast.error("Failed to generate practice exam. Please try again.");
    } finally {
      setIsLoading(false);
    }
  };

  const calculateProgress = () => {
    if (!examData) return 0;
    
    let totalQuestions = 0;
    let answeredQuestions = 0;
    
    // Multiple choice
    const mcQuestions = examData.multipleChoice.length;
    totalQuestions += mcQuestions;
    
    Object.values(userAnswers.multipleChoice).forEach(answer => {
      if (answer !== null) answeredQuestions++;
    });
    
    // Short answer
    const saQuestions = examData.shortAnswer.length;
    totalQuestions += saQuestions;
    
    Object.values(userAnswers.shortAnswer).forEach(answer => {
      if (answer.trim() !== "") answeredQuestions++;
    });
    
    // Essay
    const essayQuestions = examData.essay.length;
    totalQuestions += essayQuestions;
    
    Object.values(userAnswers.essay).forEach(answer => {
      if (answer.trim() !== "") answeredQuestions++;
    });
    
    return Math.round((answeredQuestions / totalQuestions) * 100);
  };

  useEffect(() => {
    if (examData) {
      const progress = calculateProgress();
      setProgressPercent(progress);
    }
  }, [userAnswers, examData]);

  const handleMultipleChoiceAnswer = (questionIndex, answerIndex) => {
    setUserAnswers(prev => ({
      ...prev,
      multipleChoice: {
        ...prev.multipleChoice,
        [questionIndex]: answerIndex
      }
    }));
  };

  const handleShortAnswerChange = (questionIndex, value) => {
    setUserAnswers(prev => ({
      ...prev,
      shortAnswer: {
        ...prev.shortAnswer,
        [questionIndex]: value
      }
    }));
  };

  const handleEssayChange = (questionIndex, value) => {
    setUserAnswers(prev => ({
      ...prev,
      essay: {
        ...prev.essay,
        [questionIndex]: value
      }
    }));
  };

  const navigateNext = () => {
    if (currentStep === "multipleChoice") {
      if (currentQuestionIndex < examData.multipleChoice.length - 1) {
        setCurrentQuestionIndex(currentQuestionIndex + 1);
      } else {
        setCurrentStep("shortAnswer");
        setCurrentQuestionIndex(0);
      }
    } else if (currentStep === "shortAnswer") {
      if (currentQuestionIndex < examData.shortAnswer.length - 1) {
        setCurrentQuestionIndex(currentQuestionIndex + 1);
      } else {
        setCurrentStep("essay");
        setCurrentQuestionIndex(0);
      }
    } else if (currentStep === "essay") {
      if (currentQuestionIndex < examData.essay.length - 1) {
        setCurrentQuestionIndex(currentQuestionIndex + 1);
      } else {
        setCurrentStep("review");
      }
    }
  };

  const navigatePrev = () => {
    if (currentStep === "multipleChoice" && currentQuestionIndex > 0) {
      setCurrentQuestionIndex(currentQuestionIndex - 1);
    } else if (currentStep === "shortAnswer") {
      if (currentQuestionIndex > 0) {
        setCurrentQuestionIndex(currentQuestionIndex - 1);
      } else {
        setCurrentStep("multipleChoice");
        setCurrentQuestionIndex(examData.multipleChoice.length - 1);
      }
    } else if (currentStep === "essay") {
      if (currentQuestionIndex > 0) {
        setCurrentQuestionIndex(currentQuestionIndex - 1);
      } else {
        setCurrentStep("shortAnswer");
        setCurrentQuestionIndex(examData.shortAnswer.length - 1);
      }
    } else if (currentStep === "review") {
      setCurrentStep("essay");
      setCurrentQuestionIndex(examData.essay.length - 1);
    }
  };

  const goToStep = (step, index = 0) => {
    setCurrentStep(step);
    setCurrentQuestionIndex(index);
  };

  const restartExam = () => {
    setCurrentStep("intro");
    setCurrentQuestionIndex(0);
    setExamData(null);
    setUserAnswers({
      multipleChoice: {},
      shortAnswer: {},
      essay: {}
    });
    setShowAnswers(false);
  };

  // Render the intro screen
  if (currentStep === "intro") {
    return (
      <div className="container mx-auto px-4 py-8 max-w-5xl">
        <div className="flex items-center mb-6 text-sm text-gray-600">
          <Link href={`/course/${encodeURIComponent(initialData.courseTitle)}`} className="hover:underline">
            Dashboard
          </Link>
          <span className="mx-2">/</span>
          <Link href={`/course/${encodeURIComponent(initialData.courseTitle)}/topic/${encodeURIComponent(initialData.topicTitle)}`} className="hover:underline">
            {initialData.topicTitle}
          </Link>
          <span className="mx-2">/</span>
          <span className="font-semibold">Practice Exam</span>
        </div>

        <div className="bg-white rounded-lg shadow-lg p-8 border border-gray-200">
          <h1 className="text-3xl font-bold mb-6 text-center">Practice Exam</h1>
          <h2 className="text-xl font-semibold mb-2 text-center text-gray-700">{initialData.topicTitle}</h2>
          
          <div className="my-8 max-w-2xl mx-auto">
            {error && (
              <div className="bg-red-50 p-4 mb-6 border border-red-200 rounded-lg">
                <h3 className="text-lg font-medium text-red-800 mb-2">Error Generating Exam</h3>
                <p className="text-red-700 mb-3">{error}</p>
                <p className="text-red-700">Please try again or contact support if the problem persists.</p>
              </div>
            )}
            
            <div className="bg-blue-50 p-6 rounded-lg border border-blue-200 mb-6">
              <h3 className="text-lg font-medium text-blue-800 mb-3">About This Practice Exam</h3>
              <p className="text-blue-800 mb-3">
                This practice exam will be generated using AI based on the topic content, lessons, and practice questions. 
                It will help you prepare and test your knowledge on {initialData.topicTitle}.
              </p>
              <p className="text-blue-800">
                The exam consists of multiple choice questions, short answer questions, and essay questions.
                You can review your answers at the end.

                Please note that the exam is not guaranteed to be 100% accurate.
                It is meant to be used as a guide to help you prepare for the topic.
                It is not meant to be used as a substitute for the actual exam.
                This is not a word test, when you want this use flashcards and test mode there
              </p>
            </div>
            
            <div className="border-t border-gray-200 pt-6 mb-6">
              <h3 className="text-lg font-medium mb-4">Exam Structure:</h3>
              <ul className="space-y-2 pl-5 list-disc text-gray-700">
                <li>Multiple choice questions (test your basic recall and understanding)</li>
                <li>Short answer questions (test your ability to explain concepts)</li>
                <li>Essay questions (test your deeper understanding and critical thinking)</li>
              </ul>
            </div>
            
            <div className="text-center">
              <button
                onClick={generateExam}
                disabled={isLoading}
                className="bg-blue-600 text-white px-8 py-3 rounded-md font-medium text-lg transition-colors hover:bg-blue-700 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:ring-offset-2 disabled:bg-gray-400 flex items-center justify-center mx-auto"
              >
                {isLoading ? (
                  <>
                    <FaSpinner className="animate-spin mr-2" /> 
                    Generating Exam...
                  </>
                ) : (
                  "Start Practice Exam"
                )}
              </button>
            </div>
          </div>
        </div>
      </div>
    );
  }

  if (!examData) {
    return (
      <div className="container mx-auto px-4 py-8 flex justify-center items-center h-64">
        <FaSpinner className="animate-spin text-blue-600 text-4xl" />
      </div>
    );
  }

  // Render the review screen
  if (currentStep === "review") {
    return (
      <div className="container mx-auto px-4 py-8 max-w-5xl">
        <div className="flex items-center mb-6 text-sm text-gray-600">
          <Link href={`/course/${encodeURIComponent(initialData.courseTitle)}`} className="hover:underline">
            Dashboard
          </Link>
          <span className="mx-2">/</span>
          <Link href={`/course/${encodeURIComponent(initialData.courseTitle)}/topic/${encodeURIComponent(initialData.topicTitle)}`} className="hover:underline">
            {initialData.topicTitle}
          </Link>
          <span className="mx-2">/</span>
          <span className="font-semibold">Practice Exam</span>
        </div>

        <div className="bg-white rounded-lg shadow-lg p-6 sm:p-8 border border-gray-200">
          <div className="flex justify-between items-center mb-6">
            <h1 className="text-2xl sm:text-3xl font-bold">Exam Review</h1>
            <button
              onClick={() => setShowAnswers(!showAnswers)}
              className="flex items-center text-blue-600 hover:text-blue-800"
            >
              {showAnswers ? (
                <>
                  <FaEyeSlash className="mr-2" /> Hide Answers
                </>
              ) : (
                <>
                  <FaEye className="mr-2" /> Show Answers
                </>
              )}
            </button>
          </div>

          <div className="mb-8">
            <div className="flex justify-between mb-2">
              <span className="font-medium">Completion:</span>
              <span>{progressPercent}%</span>
            </div>
            <div className="w-full bg-gray-200 rounded-full h-2.5">
              <div
                className="bg-blue-600 h-2.5 rounded-full"
                style={{ width: `${progressPercent}%` }}
              ></div>
            </div>
          </div>

          {/* Multiple Choice Section */}
          <div className="mb-8">
            <h2 className="text-xl font-semibold mb-4 pb-2 border-b border-gray-200">
              Multiple Choice Questions
            </h2>
            {examData.multipleChoice.map((question, qIndex) => (
              <div key={`mc-${qIndex}`} className="mb-6 p-4 bg-gray-50 rounded-lg">
                <div className="flex justify-between">
                  <p className="font-medium mb-3">
                    {qIndex + 1}. {question.question}
                  </p>
                  <button 
                    onClick={() => goToStep("multipleChoice", qIndex)}
                    className="text-sm text-blue-600 hover:underline ml-2 whitespace-nowrap"
                  >
                    Edit
                  </button>
                </div>
                <div className="ml-5 space-y-2">
                  {question.options.map((option, oIndex) => (
                    <div 
                      key={`mc-${qIndex}-${oIndex}`} 
                      className={`flex items-start ${
                        showAnswers && question.correctAnswer === option
                          ? "text-green-700"
                          : showAnswers && userAnswers.multipleChoice[qIndex] === oIndex && question.correctAnswer !== option
                          ? "text-red-600"
                          : ""
                      }`}
                    >
                      <div className="flex h-5 items-center mr-2">
                        <input
                          type="radio"
                          checked={userAnswers.multipleChoice[qIndex] === oIndex}
                          readOnly
                          className="focus:ring-blue-500 h-4 w-4 text-blue-600 border-gray-300"
                        />
                      </div>
                      <div className="flex items-center">
                        <span>{option}</span>
                        {showAnswers && question.correctAnswer === option && (
                          <FaCheck className="text-green-600 ml-2" />
                        )}
                      </div>
                    </div>
                  ))}
                </div>
                {showAnswers && (
                  <div className="mt-3 ml-5 text-sm text-gray-700 bg-gray-100 p-3 rounded">
                    <span className="font-medium">Explanation:</span> {question.explanation}
                  </div>
                )}
              </div>
            ))}
          </div>

          {/* Short Answer Section */}
          <div className="mb-8">
            <h2 className="text-xl font-semibold mb-4 pb-2 border-b border-gray-200">
              Short Answer Questions
            </h2>
            {examData.shortAnswer.map((question, qIndex) => (
              <div key={`sa-${qIndex}`} className="mb-6 p-4 bg-gray-50 rounded-lg">
                <div className="flex justify-between">
                  <p className="font-medium mb-3">
                    {qIndex + 1}. {question.question}
                  </p>
                  <button 
                    onClick={() => goToStep("shortAnswer", qIndex)}
                    className="text-sm text-blue-600 hover:underline ml-2 whitespace-nowrap"
                  >
                    Edit
                  </button>
                </div>
                <div className="ml-5">
                  <div className="p-3 bg-white border border-gray-300 rounded-md mb-3">
                    {userAnswers.shortAnswer[qIndex] ? userAnswers.shortAnswer[qIndex] : <em className="text-gray-400">No answer provided</em>}
                  </div>
                  {showAnswers && (
                    <div className="mt-3 text-sm text-gray-700 bg-gray-100 p-3 rounded">
                      <span className="font-medium">Model Answer:</span> {question.modelAnswer}
                    </div>
                  )}
                </div>
              </div>
            ))}
          </div>

          {/* Essay Section */}
          <div className="mb-8">
            <h2 className="text-xl font-semibold mb-4 pb-2 border-b border-gray-200">
              Essay Questions
            </h2>
            {examData.essay.map((question, qIndex) => (
              <div key={`essay-${qIndex}`} className="mb-6 p-4 bg-gray-50 rounded-lg">
                <div className="flex justify-between">
                  <p className="font-medium mb-3">
                    {qIndex + 1}. {question.question}
                  </p>
                  <button 
                    onClick={() => goToStep("essay", qIndex)}
                    className="text-sm text-blue-600 hover:underline ml-2 whitespace-nowrap"
                  >
                    Edit
                  </button>
                </div>
                <div className="ml-5">
                  <div className="p-3 bg-white border border-gray-300 rounded-md mb-3 min-h-[100px]">
                    {userAnswers.essay[qIndex] ? (
                      <div style={{ whiteSpace: 'pre-wrap' }}>{userAnswers.essay[qIndex]}</div>
                    ) : (
                      <em className="text-gray-400">No answer provided</em>
                    )}
                  </div>
                  {showAnswers && (
                    <div className="mt-3 text-sm text-gray-700 bg-gray-100 p-3 rounded">
                      <span className="font-medium">Key Points:</span>
                      <ul className="list-disc pl-5 mt-1">
                        {question.keyPoints.map((point, pIndex) => (
                          <li key={`point-${qIndex}-${pIndex}`}>{point}</li>
                        ))}
                      </ul>
                    </div>
                  )}
                </div>
              </div>
            ))}
          </div>

          <div className="flex flex-wrap justify-between mt-8 gap-3">
            <button
              onClick={() => goToStep("essay", examData.essay.length - 1)}
              className="bg-gray-200 hover:bg-gray-300 text-gray-800 font-medium py-2 px-4 rounded-md flex items-center"
            >
              <FaChevronLeft className="mr-2" /> Back to Exam
            </button>
            <div className="flex gap-3">
              <button
                onClick={restartExam}
                className="bg-blue-600 hover:bg-blue-700 text-white font-medium py-2 px-4 rounded-md flex items-center"
              >
                <FaRedo className="mr-2" /> New Exam
              </button>
              <Link
                href={`/course/${encodeURIComponent(initialData.courseTitle)}/topic/${encodeURIComponent(initialData.topicTitle)}`}
                className="bg-gray-800 hover:bg-gray-900 text-white font-medium py-2 px-4 rounded-md flex items-center"
              >
                Back to Topic
              </Link>
            </div>
          </div>
        </div>
      </div>
    );
  }

  // Render multiple choice questions
  if (currentStep === "multipleChoice") {
    const question = examData.multipleChoice[currentQuestionIndex];
    return (
      <div className="container mx-auto px-4 py-8 max-w-5xl">
        <div className="flex items-center mb-6 text-sm text-gray-600">
          <Link href={`/course/${encodeURIComponent(initialData.courseTitle)}`} className="hover:underline">
            Dashboard
          </Link>
          <span className="mx-2">/</span>
          <Link href={`/course/${encodeURIComponent(initialData.courseTitle)}/topic/${encodeURIComponent(initialData.topicTitle)}`} className="hover:underline">
            {initialData.topicTitle}
          </Link>
          <span className="mx-2">/</span>
          <span className="font-semibold">Practice Exam</span>
        </div>

        <div className="bg-white rounded-lg shadow-lg p-6 sm:p-8 border border-gray-200">
          <div className="flex justify-between items-center mb-4">
            <div>
              <p className="text-sm text-blue-600 font-medium">
                Multiple Choice {currentQuestionIndex + 1}/{examData.multipleChoice.length}
              </p>
              <h1 className="text-2xl font-bold">{examData.title}</h1>
            </div>
            <div>
              <button
                onClick={() => setCurrentStep("review")}
                className="text-blue-600 hover:text-blue-800"
              >
                Review All
              </button>
            </div>
          </div>

          <div className="w-full bg-gray-200 rounded-full h-2 mb-6">
            <div
              className="bg-blue-600 h-2 rounded-full"
              style={{ width: `${progressPercent}%` }}
            ></div>
          </div>

          <div className="mb-8">
            <h2 className="text-xl font-medium mb-4">{question.question}</h2>

            <div className="space-y-3 ml-1">
              {question.options.map((option, optionIndex) => (
                <div key={`option-${optionIndex}`} className="flex items-start">
                  <div className="flex h-5 items-center mr-3">
                    <input
                      id={`option-${optionIndex}`}
                      type="radio"
                      checked={userAnswers.multipleChoice[currentQuestionIndex] === optionIndex}
                      onChange={() => handleMultipleChoiceAnswer(currentQuestionIndex, optionIndex)}
                      className="focus:ring-blue-500 h-4 w-4 text-blue-600 border-gray-300"
                    />
                  </div>
                  <label 
                    htmlFor={`option-${optionIndex}`}
                    className="text-gray-700 cursor-pointer"
                  >
                    {option}
                  </label>
                </div>
              ))}
            </div>
          </div>

          <div className="flex justify-between mt-10">
            <button
              onClick={navigatePrev}
              disabled={currentQuestionIndex === 0}
              className={`flex items-center py-2 px-4 rounded-md font-medium ${
                currentQuestionIndex === 0
                  ? "text-gray-400 cursor-not-allowed"
                  : "bg-gray-200 hover:bg-gray-300 text-gray-800"
              }`}
            >
              <FaChevronLeft className="mr-2" /> Previous
            </button>
            <button
              onClick={navigateNext}
              className="bg-blue-600 hover:bg-blue-700 text-white font-medium py-2 px-4 rounded-md flex items-center"
            >
              {currentQuestionIndex < examData.multipleChoice.length - 1
                ? "Next"
                : "Go to Short Answer"}
              <FaChevronRight className="ml-2" />
            </button>
          </div>
        </div>
      </div>
    );
  }

  // Render short answer questions
  if (currentStep === "shortAnswer") {
    const question = examData.shortAnswer[currentQuestionIndex];
    return (
      <div className="container mx-auto px-4 py-8 max-w-5xl">
        <div className="flex items-center mb-6 text-sm text-gray-600">
          <Link href={`/course/${encodeURIComponent(initialData.courseTitle)}`} className="hover:underline">
            Dashboard
          </Link>
          <span className="mx-2">/</span>
          <Link href={`/course/${encodeURIComponent(initialData.courseTitle)}/topic/${encodeURIComponent(initialData.topicTitle)}`} className="hover:underline">
            {initialData.topicTitle}
          </Link>
          <span className="mx-2">/</span>
          <span className="font-semibold">Practice Exam</span>
        </div>

        <div className="bg-white rounded-lg shadow-lg p-6 sm:p-8 border border-gray-200">
          <div className="flex justify-between items-center mb-4">
            <div>
              <p className="text-sm text-blue-600 font-medium">
                Short Answer {currentQuestionIndex + 1}/{examData.shortAnswer.length}
              </p>
              <h1 className="text-2xl font-bold">{examData.title}</h1>
            </div>
            <div>
              <button
                onClick={() => setCurrentStep("review")}
                className="text-blue-600 hover:text-blue-800"
              >
                Review All
              </button>
            </div>
          </div>

          <div className="w-full bg-gray-200 rounded-full h-2 mb-6">
            <div
              className="bg-blue-600 h-2 rounded-full"
              style={{ width: `${progressPercent}%` }}
            ></div>
          </div>

          <div className="mb-8">
            <h2 className="text-xl font-medium mb-4">{question.question}</h2>

            <textarea
              value={userAnswers.shortAnswer[currentQuestionIndex] || ""}
              onChange={(e) => handleShortAnswerChange(currentQuestionIndex, e.target.value)}
              placeholder="Type your answer here..."
              className="w-full h-40 p-4 border border-gray-300 rounded-md focus:ring-blue-500 focus:border-blue-500"
            />
          </div>

          <div className="flex justify-between mt-10">
            <button
              onClick={navigatePrev}
              className="bg-gray-200 hover:bg-gray-300 text-gray-800 font-medium py-2 px-4 rounded-md flex items-center"
            >
              <FaChevronLeft className="mr-2" /> Previous
            </button>
            <button
              onClick={navigateNext}
              className="bg-blue-600 hover:bg-blue-700 text-white font-medium py-2 px-4 rounded-md flex items-center"
            >
              {currentQuestionIndex < examData.shortAnswer.length - 1
                ? "Next"
                : "Go to Essay"}
              <FaChevronRight className="ml-2" />
            </button>
          </div>
        </div>
      </div>
    );
  }

  // Render essay questions
  if (currentStep === "essay") {
    const question = examData.essay[currentQuestionIndex];
    return (
      <div className="container mx-auto px-4 py-8 max-w-5xl">
        <div className="flex items-center mb-6 text-sm text-gray-600">
          <Link href={`/course/${encodeURIComponent(initialData.courseTitle)}`} className="hover:underline">
            Dashboard
          </Link>
          <span className="mx-2">/</span>
          <Link href={`/course/${encodeURIComponent(initialData.courseTitle)}/topic/${encodeURIComponent(initialData.topicTitle)}`} className="hover:underline">
            {initialData.topicTitle}
          </Link>
          <span className="mx-2">/</span>
          <span className="font-semibold">Practice Exam</span>
        </div>

        <div className="bg-white rounded-lg shadow-lg p-6 sm:p-8 border border-gray-200">
          <div className="flex justify-between items-center mb-4">
            <div>
              <p className="text-sm text-blue-600 font-medium">
                Essay Question {currentQuestionIndex + 1}/{examData.essay.length}
              </p>
              <h1 className="text-2xl font-bold">{examData.title}</h1>
            </div>
            <div>
              <button
                onClick={() => setCurrentStep("review")}
                className="text-blue-600 hover:text-blue-800"
              >
                Review All
              </button>
            </div>
          </div>

          <div className="w-full bg-gray-200 rounded-full h-2 mb-6">
            <div
              className="bg-blue-600 h-2 rounded-full"
              style={{ width: `${progressPercent}%` }}
            ></div>
          </div>

          <div className="mb-8">
            <h2 className="text-xl font-medium mb-4">{question.question}</h2>

            <textarea
              value={userAnswers.essay[currentQuestionIndex] || ""}
              onChange={(e) => handleEssayChange(currentQuestionIndex, e.target.value)}
              placeholder="Type your essay answer here..."
              className="w-full h-60 p-4 border border-gray-300 rounded-md focus:ring-blue-500 focus:border-blue-500"
            />
          </div>

          <div className="flex justify-between mt-10">
            <button
              onClick={navigatePrev}
              className="bg-gray-200 hover:bg-gray-300 text-gray-800 font-medium py-2 px-4 rounded-md flex items-center"
            >
              <FaChevronLeft className="mr-2" /> Previous
            </button>
            <button
              onClick={navigateNext}
              className="bg-blue-600 hover:bg-blue-700 text-white font-medium py-2 px-4 rounded-md flex items-center"
            >
              {currentQuestionIndex < examData.essay.length - 1
                ? "Next"
                : "Review All"}
              <FaChevronRight className="ml-2" />
            </button>
          </div>
        </div>
      </div>
    );
  }
} 