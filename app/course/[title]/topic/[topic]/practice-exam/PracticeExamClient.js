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
  FaRedo,
  FaCode,
  FaBookOpen,
  FaCalculator,
  FaFlask,
  FaLanguage,
  FaPuzzlePiece,
  FaSave
} from "react-icons/fa";
import { FaArrowLeft } from "react-icons/fa";

export default function PracticeExamClient({ initialData }) {
  const router = useRouter();
  const supabase = createClientComponentClient();
  
  const [isLoading, setIsLoading] = useState(false);
  const [examData, setExamData] = useState(null);
  const [currentStep, setCurrentStep] = useState("intro"); // intro, multipleChoice, shortAnswer, essay, specialized, review
  const [currentQuestionIndex, setCurrentQuestionIndex] = useState(0);
  const [selectedCourseCategory, setSelectedCourseCategory] = useState("general");
  const [selectedDifficulty, setSelectedDifficulty] = useState("medium");
  const [userAnswers, setUserAnswers] = useState({
    multipleChoice: {},
    shortAnswer: {},
    essay: {},
    specialized: {}
  });
  const [showAnswers, setShowAnswers] = useState(false);
  const [progressPercent, setProgressPercent] = useState(0);
  const [error, setError] = useState(null);
  const [isSavingQuestions, setIsSavingQuestions] = useState(false);
  const [savedQuestionsSuccess, setSavedQuestionsSuccess] = useState(false);
  const [selectedQuestionsToSave, setSelectedQuestionsToSave] = useState({
    multipleChoice: {},
    shortAnswer: {},
    essay: {},
    specialized: {}
  });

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
          courseCategory: selectedCourseCategory,
          difficulty: selectedDifficulty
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
      
      // Validate and ensure all expected arrays exist, even if empty
      const validatedExam = {
        ...data.exam,
        multipleChoice: Array.isArray(data.exam.multipleChoice) ? data.exam.multipleChoice : [],
        shortAnswer: Array.isArray(data.exam.shortAnswer) ? data.exam.shortAnswer : [],
        essay: Array.isArray(data.exam.essay) ? data.exam.essay : [],
        specialized: Array.isArray(data.exam.specialized) ? data.exam.specialized : []
      };
      
      // Ensure at least one question type exists
      if (
        validatedExam.multipleChoice.length === 0 &&
        validatedExam.shortAnswer.length === 0 &&
        validatedExam.essay.length === 0 &&
        validatedExam.specialized.length === 0
      ) {
        throw new Error("No questions found in generated exam");
      }
      
      setExamData(validatedExam);
      
      // Determine the first step based on question availability
      let firstStep = "review";
      if (validatedExam.multipleChoice.length > 0) {
        firstStep = "multipleChoice";
      } else if (validatedExam.shortAnswer.length > 0) {
        firstStep = "shortAnswer";
      } else if (validatedExam.essay.length > 0) {
        firstStep = "essay";
      } else if (validatedExam.specialized.length > 0) {
        firstStep = "specialized";
      }
      
      setCurrentStep(firstStep);
      
      // Initialize userAnswers with empty values
      const mcAnswers = {};
      validatedExam.multipleChoice.forEach((_, index) => {
        mcAnswers[index] = null;
      });
      
      const saAnswers = {};
      validatedExam.shortAnswer.forEach((_, index) => {
        saAnswers[index] = "";
      });
      
      const essayAnswers = {};
      validatedExam.essay.forEach((_, index) => {
        essayAnswers[index] = "";
      });
      
      // Initialize specialized answers if available
      const specializedAnswers = {};
      if (validatedExam.specialized.length > 0) {
        validatedExam.specialized.forEach((_, index) => {
          specializedAnswers[index] = "";
        });
      }
      
      setUserAnswers({
        multipleChoice: mcAnswers,
        shortAnswer: saAnswers,
        essay: essayAnswers,
        specialized: specializedAnswers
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
    
    // Specialized questions
    if (examData.specialized && Array.isArray(examData.specialized)) {
      const specializedQuestions = examData.specialized.length;
      totalQuestions += specializedQuestions;
      
      Object.values(userAnswers.specialized).forEach(answer => {
        if (answer.trim !== undefined && answer.trim() !== "") answeredQuestions++;
      });
    }
    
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

  const handleSpecializedChange = (questionIndex, value) => {
    setUserAnswers(prev => ({
      ...prev,
      specialized: {
        ...prev.specialized,
        [questionIndex]: value
      }
    }));
  };

  const navigateNext = () => {
    if (currentStep === "multipleChoice") {
      if (currentQuestionIndex < examData.multipleChoice.length - 1) {
        setCurrentQuestionIndex(currentQuestionIndex + 1);
      } else {
        // Move to next available section
        if (examData.shortAnswer.length > 0) {
          setCurrentStep("shortAnswer");
          setCurrentQuestionIndex(0);
        } else if (examData.essay.length > 0) {
          setCurrentStep("essay");
          setCurrentQuestionIndex(0);
        } else if (examData.specialized && examData.specialized.length > 0) {
          setCurrentStep("specialized");
          setCurrentQuestionIndex(0);
        } else {
          setCurrentStep("review");
        }
      }
    } else if (currentStep === "shortAnswer") {
      if (currentQuestionIndex < examData.shortAnswer.length - 1) {
        setCurrentQuestionIndex(currentQuestionIndex + 1);
      } else {
        // Move to next available section
        if (examData.essay.length > 0) {
          setCurrentStep("essay");
          setCurrentQuestionIndex(0);
        } else if (examData.specialized && examData.specialized.length > 0) {
          setCurrentStep("specialized");
          setCurrentQuestionIndex(0);
        } else {
          setCurrentStep("review");
        }
      }
    } else if (currentStep === "essay") {
      if (currentQuestionIndex < examData.essay.length - 1) {
        setCurrentQuestionIndex(currentQuestionIndex + 1);
      } else {
        // Check if we have specialized questions
        if (examData.specialized && Array.isArray(examData.specialized) && examData.specialized.length > 0) {
          setCurrentStep("specialized");
          setCurrentQuestionIndex(0);
        } else {
          setCurrentStep("review");
        }
      }
    } else if (currentStep === "specialized") {
      if (currentQuestionIndex < examData.specialized.length - 1) {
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
      } else if (examData.multipleChoice.length > 0) {
        setCurrentStep("multipleChoice");
        setCurrentQuestionIndex(examData.multipleChoice.length - 1);
      }
    } else if (currentStep === "essay") {
      if (currentQuestionIndex > 0) {
        setCurrentQuestionIndex(currentQuestionIndex - 1);
      } else if (examData.shortAnswer.length > 0) {
        setCurrentStep("shortAnswer");
        setCurrentQuestionIndex(examData.shortAnswer.length - 1);
      } else if (examData.multipleChoice.length > 0) {
        setCurrentStep("multipleChoice");
        setCurrentQuestionIndex(examData.multipleChoice.length - 1);
      }
    } else if (currentStep === "specialized") {
      if (currentQuestionIndex > 0) {
        setCurrentQuestionIndex(currentQuestionIndex - 1);
      } else if (examData.essay.length > 0) {
        setCurrentStep("essay");
        setCurrentQuestionIndex(examData.essay.length - 1);
      } else if (examData.shortAnswer.length > 0) {
        setCurrentStep("shortAnswer");
        setCurrentQuestionIndex(examData.shortAnswer.length - 1);
      } else if (examData.multipleChoice.length > 0) {
        setCurrentStep("multipleChoice");
        setCurrentQuestionIndex(examData.multipleChoice.length - 1);
      }
    } else if (currentStep === "review") {
      // Go back to the last question of the last available section
      if (examData.specialized && examData.specialized.length > 0) {
        setCurrentStep("specialized");
        setCurrentQuestionIndex(examData.specialized.length - 1);
      } else if (examData.essay.length > 0) {
        setCurrentStep("essay");
        setCurrentQuestionIndex(examData.essay.length - 1);
      } else if (examData.shortAnswer.length > 0) {
        setCurrentStep("shortAnswer");
        setCurrentQuestionIndex(examData.shortAnswer.length - 1);
      } else if (examData.multipleChoice.length > 0) {
        setCurrentStep("multipleChoice");
        setCurrentQuestionIndex(examData.multipleChoice.length - 1);
      }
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
      essay: {},
      specialized: {}
    });
    setShowAnswers(false);
    setSelectedQuestionsToSave({
      multipleChoice: {},
      shortAnswer: {},
      essay: {},
      specialized: {}
    });
  };

  // Function to update the practice exam count
  const updatePracticeExamCount = async () => {
    try {
      // First, find an exam record associated with this topic
      const { data: existingExams, error: fetchError } = await supabase
        .from('exams')
        .select('id, practice_exam_count')
        .eq('uid', (await supabase.auth.getUser()).data.user.id)
        .eq('topic_id', initialData.topicId)
        .order('updated_at', { ascending: false })
        .limit(1);
      
      if (fetchError) {
        console.error('Error fetching exam record:', fetchError);
        return;
      }
      
      if (existingExams && existingExams.length > 0) {
        // Update the existing exam record
        const examId = existingExams[0].id;
        const currentCount = existingExams[0].practice_exam_count || 0;
        
        const { error: updateError } = await supabase
          .from('exams')
          .update({ 
            practice_exam_count: currentCount + 1,
            updated_at: new Date().toISOString()
          })
          .eq('id', examId);
          
        if (updateError) {
          console.error('Error updating practice exam count:', updateError);
          return;
        }
        
        toast.success('Practice exam completed and saved!');
      } else {
        // Create a new exam record for this topic
        const { error: createError } = await supabase
          .from('exams')
          .insert({
            uid: (await supabase.auth.getUser()).data.user.id,
            topic_id: initialData.topicId,
            title: `Practice Exam - ${initialData.topicTitle}`,
            practice_exam_count: 1,
            status: 'completed',
            date: new Date().toISOString().split('T')[0]
          });
          
        if (createError) {
          console.error('Error creating practice exam record:', createError);
          return;
        }
        
        toast.success('Practice exam completed and saved!');
      }
    } catch (error) {
      console.error('Error updating practice exam count:', error);
      toast.error('Failed to save practice exam results');
    }
  };

  // Function to save practice exam questions as practice questions
  const saveAsPracticeQuestions = async () => {
    setIsSavingQuestions(true);
    setSavedQuestionsSuccess(false);
    
    try {
      // Get the current lesson to save the questions to
      const { data: lessonData, error: lessonError } = await supabase
        .from("lessons")
        .select("id, practice_question")
        .eq("topic_id", initialData.topicId)
        .order("created_at", { ascending: false })
        .limit(1);
        
      if (lessonError) {
        throw lessonError;
      }
      
      if (!lessonData || lessonData.length === 0) {
        throw new Error("No lessons found for this topic. Add a lesson first to save practice questions.");
      }
      
      const lessonId = lessonData[0].id;
      const existingQuestions = lessonData[0].practice_question?.questions || [];
      
      // Format the questions to save
      const newQuestions = [];
      
      // Add multiple choice questions
      examData.multipleChoice?.forEach((q, index) => {
        if (selectedQuestionsToSave.multipleChoice[index]) {
          newQuestions.push({
            id: crypto.randomUUID(),
            question: q.question,
            answer: q.correctAnswer,
            type: "multipleChoice",
            options: q.options,
            explanation: q.explanation,
            state: "new",
            easeFactor: 2.5,
            interval: 0,
            repetitions: 0,
            lapses: 0,
            nextReview: null,
            lastReviewed: null,
            history: []
          });
        }
      });
      
      // Add short answer questions
      examData.shortAnswer?.forEach((q, index) => {
        if (selectedQuestionsToSave.shortAnswer[index]) {
          newQuestions.push({
            id: crypto.randomUUID(),
            question: q.question,
            answer: q.modelAnswer,
            type: "shortAnswer",
            state: "new",
            easeFactor: 2.5,
            interval: 0,
            repetitions: 0,
            lapses: 0,
            nextReview: null,
            lastReviewed: null,
            history: []
          });
        }
      });
      
      // Add essay questions
      examData.essay?.forEach((q, index) => {
        if (selectedQuestionsToSave.essay[index]) {
          newQuestions.push({
            id: crypto.randomUUID(),
            question: q.question,
            answer: q.keyPoints.join("\n"),
            type: "essay",
            state: "new",
            easeFactor: 2.5,
            interval: 0,
            repetitions: 0,
            lapses: 0,
            nextReview: null,
            lastReviewed: null,
            history: []
          });
        }
      });
      
      // Add specialized questions
      examData.specialized?.forEach((q, index) => {
        if (selectedQuestionsToSave.specialized[index]) {
          newQuestions.push({
            id: crypto.randomUUID(),
            question: q.question,
            answer: q.solution || "No model solution provided",
            type: "specialized",
            specializedType: q.type,
            state: "new",
            easeFactor: 2.5,
            interval: 0,
            repetitions: 0,
            lapses: 0,
            nextReview: null,
            lastReviewed: null,
            history: []
          });
        }
      });

      if (newQuestions.length === 0) {
        throw new Error("No questions selected to save. Please select at least one question.");
      }
      
      // Combine with existing questions
      const updatedQuestions = [...existingQuestions, ...newQuestions];
      
      // Save to database
      const { error: updateError } = await supabase
        .from("lessons")
        .update({
          practice_question: { questions: updatedQuestions },
          updated_at: new Date().toISOString(),
          last_practice_questions_update: new Date().toISOString()
        })
        .eq("id", lessonId);
        
      if (updateError) {
        throw updateError;
      }
      
      toast.success(`${newQuestions.length} practice questions saved successfully!`);
      setSavedQuestionsSuccess(true);

      // Clear selection after saving
      setSelectedQuestionsToSave({
        multipleChoice: {},
        shortAnswer: {},
        essay: {},
        specialized: {}
      });
    } catch (error) {
      console.error("Error saving practice questions:", error);
      toast.error(error.message || "Failed to save practice questions");
    } finally {
      setIsSavingQuestions(false);
    }
  };

  // Function to toggle selection of a question for saving
  const toggleQuestionSelection = (questionType, index) => {
    setSelectedQuestionsToSave(prev => ({
      ...prev,
      [questionType]: {
        ...prev[questionType],
        [index]: !prev[questionType][index]
      }
    }));
  };

  // Function to select or deselect all questions of a specific type
  const toggleAllQuestionsOfType = (questionType, isSelected) => {
    if (!examData || !examData[questionType]) return;

    const updatedSelection = {};
    examData[questionType].forEach((_, index) => {
      updatedSelection[index] = isSelected;
    });

    setSelectedQuestionsToSave(prev => ({
      ...prev,
      [questionType]: updatedSelection
    }));
  };

  // Function to select/deselect all questions in the exam
  const toggleAllQuestions = (isSelected) => {
    const newSelection = {
      multipleChoice: {},
      shortAnswer: {},
      essay: {},
      specialized: {}
    };

    if (examData.multipleChoice) {
      examData.multipleChoice.forEach((_, index) => {
        newSelection.multipleChoice[index] = isSelected;
      });
    }

    if (examData.shortAnswer) {
      examData.shortAnswer.forEach((_, index) => {
        newSelection.shortAnswer[index] = isSelected;
      });
    }

    if (examData.essay) {
      examData.essay.forEach((_, index) => {
        newSelection.essay[index] = isSelected;
      });
    }

    if (examData.specialized) {
      examData.specialized.forEach((_, index) => {
        newSelection.specialized[index] = isSelected;
      });
    }

    setSelectedQuestionsToSave(newSelection);
  };

  // Helper function to count selected questions
  const countSelectedQuestions = () => {
    let count = 0;
    
    for (const questionType in selectedQuestionsToSave) {
      count += Object.values(selectedQuestionsToSave[questionType]).filter(Boolean).length;
    }
    
    return count;
  };

  // Render the intro screen
  if (currentStep === "intro") {
    // Generate proper description based on selected category
    const getCategoryExamStructure = () => {
      switch (selectedCourseCategory) {
        case "theoretical":
          return (
            <ul className="space-y-2 pl-5 list-disc text-gray-700">
              <li>Essay baased Questions (8 questions)</li>
              <li>Short answer questions (2 questions)</li>
            </ul>
          );
        case "practical":
        case "coding":
          return (
            <ul className="space-y-2 pl-5 list-disc text-gray-700">
              <li>Specialized questions (7 questions tailored to {selectedCourseCategory} subjects)</li>
            </ul>
          );
        default:
          return (
            <ul className="space-y-2 pl-5 list-disc text-gray-700">
              <li>Multiple choice questions (3 questions)</li>
              <li>Short answer questions (2 questions)</li>
              <li>Essay questions (1 question)</li>
              <li>Specialized questions (3 questions)</li>
            </ul>
          );
      }
    };
    
    return (
      <div className="container mx-auto px-4  max-w-5xl">
        <div className="flex items-center mb-6 text-sm text-gray-600">
          <a onClick={() => router.back()} className="hover:underline flex gap-2 items-center cursor-pointer">
            <FaArrowLeft className="mr-2" />
            Back
          </a>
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
                The exam consists of questions tailored to your selected course category and difficulty level.
                You can review your answers at the end.

                Please note that the exam is not guaranteed to be 100% accurate.
                It is meant to be used as a guide to help you prepare for the topic.
                It is not meant to be used as a substitute for the actual exam.
                This is not a word test, when you want this use flashcards and test mode there
              </p>
            </div>
            
            <div className="border-t border-gray-200 pt-6 mb-6">
              <h3 className="text-lg font-medium mb-4">Exam Structure for {selectedCourseCategory.charAt(0).toUpperCase() + selectedCourseCategory.slice(1)} Category:</h3>
              {getCategoryExamStructure()}
            </div>
            
            <div className="mb-6">
              <h3 className="text-lg font-medium mb-4">Select Course Category:</h3>
              <p className="text-sm text-gray-600 mb-3">
                Choosing the correct category will generate questions that are more relevant to your course.
              </p>
              
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 mb-4">
                <div 
                  className={`flex items-center p-4 cursor-pointer rounded-lg border 
                    ${selectedCourseCategory === "theoretical" 
                      ? "border-blue-500 bg-blue-50" 
                      : "border-gray-200 hover:border-blue-300 hover:bg-blue-50"}`}
                  onClick={() => setSelectedCourseCategory("theoretical")}
                >
                  <FaBookOpen className={`mr-3 text-xl ${selectedCourseCategory === "theoretical" ? "text-blue-500" : "text-gray-500"}`} />
                  <div>
                    <h4 className="font-medium">Theoretical</h4>
                    <p className="text-xs text-gray-600">Languages, Philosophy, Literature, Humanities</p>
                  </div>
                </div>
                
                <div 
                  className={`flex items-center p-4 cursor-pointer rounded-lg border 
                    ${selectedCourseCategory === "practical" 
                      ? "border-blue-500 bg-blue-50" 
                      : "border-gray-200 hover:border-blue-300 hover:bg-blue-50"}`}
                  onClick={() => setSelectedCourseCategory("practical")}
                >
                  <FaCalculator className={`mr-3 text-xl ${selectedCourseCategory === "practical" ? "text-blue-500" : "text-gray-500"}`} />
                  <div>
                    <h4 className="font-medium">Practical/Scientific</h4>
                    <p className="text-xs text-gray-600">Mathematics, Physics, Chemistry, Statistics</p>
                  </div>
                </div>
                
                <div 
                  className={`flex items-center p-4 cursor-pointer rounded-lg border 
                    ${selectedCourseCategory === "coding" 
                      ? "border-blue-500 bg-blue-50" 
                      : "border-gray-200 hover:border-blue-300 hover:bg-blue-50"}`}
                  onClick={() => setSelectedCourseCategory("coding")}
                >
                  <FaCode className={`mr-3 text-xl ${selectedCourseCategory === "coding" ? "text-blue-500" : "text-gray-500"}`} />
                  <div>
                    <h4 className="font-medium">Coding/Computer Science</h4>
                    <p className="text-xs text-gray-600">Programming, Algorithms, Data Structures</p>
                  </div>
                </div>
                
                <div 
                  className={`flex items-center p-4 cursor-pointer rounded-lg border 
                    ${selectedCourseCategory === "general" 
                      ? "border-blue-500 bg-blue-50" 
                      : "border-gray-200 hover:border-blue-300 hover:bg-blue-50"}`}
                  onClick={() => setSelectedCourseCategory("general")}
                >
                  <FaPuzzlePiece className={`mr-3 text-xl ${selectedCourseCategory === "general" ? "text-blue-500" : "text-gray-500"}`} />
                  <div>
                    <h4 className="font-medium">General</h4>
                    <p className="text-xs text-gray-600">Mixed content or other course types</p>
                  </div>
                </div>
              </div>
            </div>
            
            <div className="mb-6">
              <h3 className="text-lg font-medium mb-4">Select Difficulty Level:</h3>
              <p className="text-sm text-gray-600 mb-3">
                Choose a difficulty level that matches your current understanding of the topic.
              </p>
              
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 mb-4">
                <div 
                  className={`flex items-center p-4 cursor-pointer rounded-lg border 
                    ${selectedDifficulty === "easy" 
                      ? "border-green-500 bg-green-50" 
                      : "border-gray-200 hover:border-green-300 hover:bg-green-50"}`}
                  onClick={() => setSelectedDifficulty("easy")}
                >
                  <div>
                    <h4 className="font-medium text-center">Easy</h4>
                    <p className="text-xs text-gray-600 text-center">Foundational concepts and basic applications</p>
                  </div>
                </div>
                
                <div 
                  className={`flex items-center p-4 cursor-pointer rounded-lg border 
                    ${selectedDifficulty === "medium" 
                      ? "border-blue-500 bg-blue-50" 
                      : "border-gray-200 hover:border-blue-300 hover:bg-blue-50"}`}
                  onClick={() => setSelectedDifficulty("medium")}
                >
                  <div>
                    <h4 className="font-medium text-center">Medium</h4>
                    <p className="text-xs text-gray-600 text-center">Intermediate concepts and more complex applications</p>
                  </div>
                </div>
                
                <div 
                  className={`flex items-center p-4 cursor-pointer rounded-lg border 
                    ${selectedDifficulty === "hard" 
                      ? "border-red-500 bg-red-50" 
                      : "border-gray-200 hover:border-red-300 hover:bg-red-50"}`}
                  onClick={() => setSelectedDifficulty("hard")}
                >
                  <div>
                    <h4 className="font-medium text-center">Hard</h4>
                    <p className="text-xs text-gray-600 text-center">Olympiad-level difficulty with complex multi-step problems</p>
                  </div>
                </div>
              </div>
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
                    Generating {selectedCourseCategory === "theoretical" ? "Calculation-Based" : selectedCourseCategory === "practical" || selectedCourseCategory === "coding" ? "Specialized" : "Mixed"} Exam ({selectedDifficulty})...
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
      <div className="container mx-auto px-4   flex justify-center items-center h-64">
        <FaSpinner className="animate-spin text-blue-600 text-4xl" />
      </div>
    );
  }

  // Render the review screen
  if (currentStep === "review") {
    // Calculate the total number of selected questions
    const selectedQuestionCount = countSelectedQuestions();
    
    return (
      <div className="container mx-auto px-4   max-w-5xl">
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
            <div className="flex space-x-3">
              {!showAnswers && (
                <button
                  onClick={() => {
                    setShowAnswers(true);
                    // Update practice exam count when answers are shown
                    updatePracticeExamCount();
                  }}
                  className="bg-green-600 hover:bg-green-700 text-white font-medium py-2 px-4 rounded-md flex items-center"
                >
                  <FaEye className="mr-2" /> Show Answers
                </button>
              )}
              {showAnswers && (
                <button
                  onClick={() => setShowAnswers(false)}
                  className="bg-blue-600 hover:bg-blue-700 text-white font-medium py-2 px-4 rounded-md flex items-center"
                >
                  <FaEyeSlash className="mr-2" /> Hide Answers
                </button>
              )}
            </div>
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

          {/* Question selection controls */}
          {showAnswers && !savedQuestionsSuccess && (
            <div className="bg-blue-50 p-4 rounded-lg mb-6 border border-blue-200">
              <div className="flex items-center justify-between mb-2">
                <h3 className="font-medium text-blue-800">Select questions to save as practice questions</h3>
                <div className="text-sm text-blue-800">{selectedQuestionCount} questions selected</div>
              </div>
              <div className="flex flex-wrap gap-2 mb-2">
                <button 
                  onClick={() => toggleAllQuestions(true)}
                  className="text-xs bg-blue-600 hover:bg-blue-700 text-white px-2 py-1 rounded"
                >
                  Select All
                </button>
                <button 
                  onClick={() => toggleAllQuestions(false)}
                  className="text-xs bg-gray-600 hover:bg-gray-700 text-white px-2 py-1 rounded"
                >
                  Deselect All
                </button>
                {examData.multipleChoice.length > 0 && (
                  <button 
                    onClick={() => toggleAllQuestionsOfType('multipleChoice', true)}
                    className="text-xs bg-blue-600 hover:bg-blue-700 text-white px-2 py-1 rounded"
                  >
                    Select All Multiple Choice
                  </button>
                )}
                {examData.shortAnswer.length > 0 && (
                  <button 
                    onClick={() => toggleAllQuestionsOfType('shortAnswer', true)}
                    className="text-xs bg-blue-600 hover:bg-blue-700 text-white px-2 py-1 rounded"
                  >
                    Select All Short Answer
                  </button>
                )}
                {examData.essay.length > 0 && (
                  <button 
                    onClick={() => toggleAllQuestionsOfType('essay', true)}
                    className="text-xs bg-blue-600 hover:bg-blue-700 text-white px-2 py-1 rounded"
                  >
                    Select All Essay
                  </button>
                )}
                {examData.specialized && examData.specialized.length > 0 && (
                  <button 
                    onClick={() => toggleAllQuestionsOfType('specialized', true)}
                    className="text-xs bg-blue-600 hover:bg-blue-700 text-white px-2 py-1 rounded"
                  >
                    Select All Specialized
                  </button>
                )}
              </div>
            </div>
          )}

          {/* Multiple Choice Section */}
          {examData.multipleChoice.length > 0 && (
            <div className="mb-8">
              <h2 className="text-xl font-semibold mb-4 pb-2 border-b border-gray-200">
                Multiple Choice Questions
              </h2>
              {examData.multipleChoice.map((question, qIndex) => (
                <div key={`mc-${qIndex}`} className="mb-6 p-4 bg-gray-50 rounded-lg">
                  <div className="flex justify-between">
                    <div className="flex items-start">
                      {showAnswers && !savedQuestionsSuccess && (
                        <div className="mr-2 mt-1">
                          <input
                            type="checkbox"
                            id={`mc-save-${qIndex}`}
                            checked={!!selectedQuestionsToSave.multipleChoice[qIndex]}
                            onChange={() => toggleQuestionSelection('multipleChoice', qIndex)}
                            className="h-4 w-4 text-blue-600 focus:ring-blue-500 border-gray-300 rounded"
                          />
                        </div>
                      )}
                      <p className="font-medium mb-3">
                        {qIndex + 1}. {question.question}
                      </p>
                    </div>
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
          )}

          {/* Short Answer Section */}
          {examData.shortAnswer.length > 0 && (
            <div className="mb-8">
              <h2 className="text-xl font-semibold mb-4 pb-2 border-b border-gray-200">
                Short Answer Questions
              </h2>
              {examData.shortAnswer.map((question, qIndex) => (
                <div key={`sa-${qIndex}`} className="mb-6 p-4 bg-gray-50 rounded-lg">
                  <div className="flex justify-between">
                    <div className="flex items-start">
                      {showAnswers && !savedQuestionsSuccess && (
                        <div className="mr-2 mt-1">
                          <input
                            type="checkbox"
                            id={`sa-save-${qIndex}`}
                            checked={!!selectedQuestionsToSave.shortAnswer[qIndex]}
                            onChange={() => toggleQuestionSelection('shortAnswer', qIndex)}
                            className="h-4 w-4 text-blue-600 focus:ring-blue-500 border-gray-300 rounded"
                          />
                        </div>
                      )}
                      <p className="font-medium mb-3">
                        {qIndex + 1}. {question.question}
                      </p>
                    </div>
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
          )}

          {/* Essay Section */}
          {examData.essay.length > 0 && (
            <div className="mb-8">
              <h2 className="text-xl font-semibold mb-4 pb-2 border-b border-gray-200">
                Essay Questions
              </h2>
              {examData.essay.map((question, qIndex) => (
                <div key={`essay-${qIndex}`} className="mb-6 p-4 bg-gray-50 rounded-lg">
                  <div className="flex justify-between">
                    <div className="flex items-start">
                      {showAnswers && !savedQuestionsSuccess && (
                        <div className="mr-2 mt-1">
                          <input
                            type="checkbox"
                            id={`essay-save-${qIndex}`}
                            checked={!!selectedQuestionsToSave.essay[qIndex]}
                            onChange={() => toggleQuestionSelection('essay', qIndex)}
                            className="h-4 w-4 text-blue-600 focus:ring-blue-500 border-gray-300 rounded"
                          />
                        </div>
                      )}
                      <p className="font-medium mb-3">
                        {qIndex + 1}. {question.question}
                      </p>
                    </div>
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
          )}
          
          {/* Specialized Questions Section */}
          {examData.specialized && examData.specialized.length > 0 && (
            <div className="mb-8">
              <h2 className="text-xl font-semibold mb-4 pb-2 border-b border-gray-200">
                Specialized Questions
              </h2>
              {examData.specialized.map((question, qIndex) => {
                // Helper function to determine which icon to use based on question type
                const getQuestionTypeIcon = (type) => {
                  switch (type) {
                    case 'code_debugging':
                    case 'code_completion':
                    case 'code_tracing':
                      return <FaCode className="mr-2 text-blue-500" />;
                    case 'translation':
                    case 'text_analysis':
                      return <FaLanguage className="mr-2 text-blue-500" />;
                    case 'problem_solving':
                    case 'formula_application':
                    case 'numerical_analysis':
                    case 'statistical_calculation':
                    case 'quantitative_reasoning':
                    case 'computational_modeling':
                    case 'mathematical_proof':
                      return <FaCalculator className="mr-2 text-blue-500" />;
                    case 'experiment':
                    case 'scientific_reasoning':
                      return <FaFlask className="mr-2 text-blue-500" />;
                    default:
                      return <FaPuzzlePiece className="mr-2 text-blue-500" />;
                  }
                };
                
                return (
                  <div key={`specialized-${qIndex}`} className="mb-6 p-4 bg-gray-50 rounded-lg">
                    <div className="flex justify-between items-start">
                      <div className="flex items-start">
                        {showAnswers && !savedQuestionsSuccess && (
                          <div className="mr-2 mt-1">
                            <input
                              type="checkbox"
                              id={`spec-save-${qIndex}`}
                              checked={!!selectedQuestionsToSave.specialized[qIndex]}
                              onChange={() => toggleQuestionSelection('specialized', qIndex)}
                              className="h-4 w-4 text-blue-600 focus:ring-blue-500 border-gray-300 rounded"
                            />
                          </div>
                        )}
                        <div className="flex items-start">
                          <div className="mr-2 mt-1">{getQuestionTypeIcon(question.type)}</div>
                          <div>
                            <p className="font-medium mb-2">
                              {qIndex + 1}. {question.question}
                            </p>
                            <span className="px-2 py-0.5 bg-blue-100 text-blue-800 text-xs rounded-full capitalize">
                              {question.type?.replace(/_/g, ' ')}
                            </span>
                          </div>
                        </div>
                      </div>
                      <button 
                        onClick={() => goToStep("specialized", qIndex)}
                        className="text-sm text-blue-600 hover:underline ml-2 whitespace-nowrap"
                      >
                        Edit
                      </button>
                    </div>
                    
                    <div className="ml-5 mt-4">
                      {/* Display code snippets for code-related questions */}
                      {question.type?.includes('code') && question.data?.codeSnippet && (
                        <div className="bg-gray-900 text-gray-100 p-3 rounded-md font-mono text-sm mb-4 overflow-x-auto">
                          <pre>{question.data.codeSnippet}</pre>
                        </div>
                      )}
                      
                      {/* Display original text for translation questions */}
                      {question.type === 'translation' && question.data?.originalText && (
                        <div className="bg-gray-100 p-3 rounded-md mb-4">
                          <p className="font-medium text-sm">Original Text:</p>
                          <p>{question.data.originalText}</p>
                        </div>
                      )}
                      
                      {/* Display text for analysis questions */}
                      {question.type === 'text_analysis' && question.data?.text && (
                        <div className="bg-gray-100 p-3 rounded-md mb-4">
                          <p className="font-medium text-sm">Text for Analysis:</p>
                          <p>{question.data.text}</p>
                        </div>
                      )}
                      
                      {/* Display problem and formulas for problem-solving questions */}
                      {(question.type === 'problem_solving' || 
                         question.type === 'formula_application' || 
                         question.type === 'numerical_analysis' ||
                         question.type === 'statistical_calculation' ||
                         question.type === 'quantitative_reasoning' ||
                         question.type === 'computational_modeling' ||
                         question.type === 'mathematical_proof') && 
                        question.data?.problem && (
                          <div className="bg-gray-100 p-3 rounded-md mb-4">
                            <p className="font-medium text-sm">Problem:</p>
                            <p>{question.data.problem}</p>
                            {question.data?.formulas && (
                              <div className="mt-2 p-2 bg-blue-50 rounded">
                                <p className="font-medium text-xs">Formula(s):</p>
                                <p className="font-mono text-sm">{question.data.formulas}</p>
                              </div>
                            )}
                            {question.data?.data && (
                              <div className="mt-2 p-2 bg-gray-50 rounded">
                                <p className="font-medium text-xs">Data:</p>
                                <p className="text-sm whitespace-pre-wrap">{question.data.data}</p>
                              </div>
                            )}
                          </div>
                        )
                      }
                      
                      {/* User's answer */}
                      <div className="p-3 bg-white border border-gray-300 rounded-md mb-3">
                        {userAnswers.specialized[qIndex] ? (
                          <div style={{ whiteSpace: 'pre-wrap' }}>
                            {question.type?.includes('code') ? (
                              <pre className="font-mono text-sm">{userAnswers.specialized[qIndex]}</pre>
                            ) : (
                              userAnswers.specialized[qIndex]
                            )}
                          </div>
                        ) : (
                          <em className="text-gray-400">No answer provided</em>
                        )}
                      </div>
                      
                      {/* Solution if answers are shown */}
                      {showAnswers && question.solution && (
                        <div className="mt-3 text-sm text-gray-700 bg-gray-100 p-3 rounded">
                          <span className="font-medium">Solution:</span>
                          <div className="mt-2" style={{ whiteSpace: 'pre-wrap' }}>
                            {question.type?.includes('code') ? (
                              <pre className="font-mono text-sm mt-2">{question.solution}</pre>
                            ) : (
                              question.solution
                            )}
                          </div>
                        </div>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          <div className="flex flex-wrap justify-between mt-8 gap-3">
            <button
              onClick={() => {
                if (examData.specialized && Array.isArray(examData.specialized) && examData.specialized.length > 0) {
                  goToStep("specialized", examData.specialized.length - 1);
                } else {
                  goToStep("essay", examData.essay.length - 1);
                }
              }}
              className="bg-gray-200 hover:bg-gray-300 text-gray-800 font-medium py-2 px-4 rounded-md flex items-center"
            >
              <FaChevronLeft className="mr-2" /> Back to Exam
            </button>
            <div className="flex flex-wrap gap-3">
              {showAnswers && !savedQuestionsSuccess && (
                <button
                  onClick={saveAsPracticeQuestions}
                  disabled={isSavingQuestions || selectedQuestionCount === 0}
                  className={`
                    text-white font-medium py-2 px-4 rounded-md flex items-center
                    ${isSavingQuestions || selectedQuestionCount === 0 
                      ? 'bg-gray-400 cursor-not-allowed' 
                      : 'bg-green-600 hover:bg-green-700'}
                  `}
                >
                  {isSavingQuestions ? (
                    <>
                      <FaSpinner className="animate-spin mr-2" />
                      Saving...
                    </>
                  ) : (
                    <>
                      <FaSave className="mr-2" />
                      Save {selectedQuestionCount} Selected Questions
                    </>
                  )}
                </button>
              )}
              {savedQuestionsSuccess && (
                <div className="bg-green-100 text-green-800 px-4 py-2 rounded-md flex items-center">
                  <FaCheck className="mr-2" />
                  Saved as Practice Questions
                </div>
              )}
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
      <div className="container mx-auto px-4   max-w-5xl">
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
              {currentQuestionIndex < examData.multipleChoice.length - 1 ? 
                "Next" : 
                examData.shortAnswer && examData.shortAnswer.length > 0 ?
                  "Go to Short Answer" :
                  examData.essay && examData.essay.length > 0 ?
                    "Go to Essay Questions" :
                    examData.specialized && examData.specialized.length > 0 ?
                      "Go to Specialized Questions" :
                      "Review All"
              }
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
      <div className="container mx-auto px-4   max-w-5xl">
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
              {currentQuestionIndex < examData.shortAnswer.length - 1 ? 
                "Next" : 
                examData.essay && examData.essay.length > 0 ?
                  "Go to Essay Questions" :
                  examData.specialized && examData.specialized.length > 0 ?
                    "Go to Specialized Questions" :
                    "Review All"
              }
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
      <div className="container mx-auto px-4   max-w-5xl">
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
              {currentQuestionIndex < examData.essay.length - 1 ? 
                "Next" : 
                examData.specialized && examData.specialized.length > 0 ? 
                  "Go to Specialized Questions" : 
                  "Review All"
              }
              <FaChevronRight className="ml-2" />
            </button>
          </div>
        </div>
      </div>
    );
  }

  // Render specialized questions
  if (currentStep === "specialized") {
    const question = examData.specialized[currentQuestionIndex];
    
    // Helper function to determine which icon to use based on question type
    const getQuestionTypeIcon = (type) => {
      switch (type) {
        case 'code_debugging':
        case 'code_completion':
        case 'code_tracing':
          return <FaCode className="mr-2 text-blue-500" />;
        case 'translation':
        case 'text_analysis':
          return <FaLanguage className="mr-2 text-blue-500" />;
        case 'problem_solving':
        case 'formula_application':
        case 'numerical_analysis':
        case 'statistical_calculation':
        case 'quantitative_reasoning':
        case 'computational_modeling':
        case 'mathematical_proof':
          return <FaCalculator className="mr-2 text-blue-500" />;
        case 'experiment':
        case 'scientific_reasoning':
          return <FaFlask className="mr-2 text-blue-500" />;
        default:
          return <FaPuzzlePiece className="mr-2 text-blue-500" />;
      }
    };
    
    return (
      <div className="container mx-auto px-4   max-w-5xl">
        <div className="flex items-center mb-6 text-sm text-gray-600">
            <a onClick={() => router.back()} className="hover:underline flex gap-2 items-center cursor-pointer">
                <FaArrowLeft className="mr-2" />
                Back
            </a>
        </div>

        <div className="bg-white rounded-lg shadow-lg p-6 sm:p-8 border border-gray-200">
          <div className="flex justify-between items-center mb-4">
            <div>
              <p className="text-sm text-blue-600 font-medium flex items-center">
                {getQuestionTypeIcon(question.type)}
                Specialized Question {currentQuestionIndex + 1}/{examData.specialized.length}
                <span className="ml-2 px-2 py-0.5 bg-blue-100 text-blue-800 text-xs rounded-full capitalize">
                  {question.type?.replace(/_/g, ' ')}
                </span>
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
            
            {/* Specialized question UI based on type */}
            {question.type?.includes('code') && (
              <div className="mb-4">
                {question.data?.codeSnippet && (
                  <div className="bg-gray-900 text-gray-100 p-4 rounded-md font-mono text-sm mb-4 overflow-x-auto">
                    <pre>{question.data.codeSnippet}</pre>
                  </div>
                )}
                <textarea
                  value={userAnswers.specialized[currentQuestionIndex] || ""}
                  onChange={(e) => handleSpecializedChange(currentQuestionIndex, e.target.value)}
                  placeholder={
                    question.type === 'code_debugging' 
                      ? "Enter your fixed code or explain the bugs..."
                      : question.type === 'code_completion'
                      ? "Complete the code..."
                      : "Explain the code execution and output..."
                  }
                  className="w-full h-60 p-4 font-mono border border-gray-300 rounded-md focus:ring-blue-500 focus:border-blue-500"
                />
              </div>
            )}
            
            {/* Calculation-based question types */}
            {['numerical_analysis', 'statistical_calculation', 'formula_application', 
              'quantitative_reasoning', 'computational_modeling', 'mathematical_proof'].includes(question.type) && (
              <div className="mb-4">
                {question.data?.problem && (
                  <div className="bg-gray-50 p-4 rounded-md border border-gray-200 mb-4">
                    <p className="font-medium mb-2">Problem:</p>
                    <p>{question.data.problem}</p>
                    {question.data?.formulas && (
                      <div className="mt-3 p-2 bg-blue-50 rounded">
                        <p className="font-medium text-sm">Formula(s):</p>
                        <p className="font-mono text-sm">{question.data.formulas}</p>
                      </div>
                    )}
                    {question.data?.data && (
                      <div className="mt-3 p-2 bg-gray-100 rounded">
                        <p className="font-medium text-sm">Data:</p>
                        <p className="text-sm whitespace-pre-wrap">{question.data.data}</p>
                      </div>
                    )}
                  </div>
                )}
                <textarea
                  value={userAnswers.specialized[currentQuestionIndex] || ""}
                  onChange={(e) => handleSpecializedChange(currentQuestionIndex, e.target.value)}
                  placeholder="Show your work and calculations for the solution..."
                  className="w-full h-60 p-4 border border-gray-300 rounded-md focus:ring-blue-500 focus:border-blue-500 font-mono"
                />
              </div>
            )}
            
            {question.type === 'translation' && (
              <div className="mb-4">
                {question.data?.originalText && (
                  <div className="bg-gray-50 p-4 rounded-md border border-gray-200 mb-4">
                    <p className="font-medium mb-2">Original Text:</p>
                    <p>{question.data.originalText}</p>
                  </div>
                )}
                <textarea
                  value={userAnswers.specialized[currentQuestionIndex] || ""}
                  onChange={(e) => handleSpecializedChange(currentQuestionIndex, e.target.value)}
                  placeholder="Enter your translation..."
                  className="w-full h-40 p-4 border border-gray-300 rounded-md focus:ring-blue-500 focus:border-blue-500"
                />
              </div>
            )}
            
            {question.type === 'text_analysis' && (
              <div className="mb-4">
                {question.data?.text && (
                  <div className="bg-gray-50 p-4 rounded-md border border-gray-200 mb-4">
                    <p className="font-medium mb-2">Text for Analysis:</p>
                    <p>{question.data.text}</p>
                  </div>
                )}
                <textarea
                  value={userAnswers.specialized[currentQuestionIndex] || ""}
                  onChange={(e) => handleSpecializedChange(currentQuestionIndex, e.target.value)}
                  placeholder="Enter your analysis..."
                  className="w-full h-40 p-4 border border-gray-300 rounded-md focus:ring-blue-500 focus:border-blue-500"
                />
              </div>
            )}
            
            {(question.type === 'problem_solving' || question.type === 'formula_application') && (
              <div className="mb-4">
                {question.data?.problem && (
                  <div className="bg-gray-50 p-4 rounded-md border border-gray-200 mb-4">
                    <p className="font-medium mb-2">Problem:</p>
                    <p>{question.data.problem}</p>
                    {question.data?.formulas && (
                      <div className="mt-3 p-2 bg-blue-50 rounded">
                        <p className="font-medium text-sm">Relevant Formula(s):</p>
                        <p className="font-mono">{question.data.formulas}</p>
                      </div>
                    )}
                  </div>
                )}
                <textarea
                  value={userAnswers.specialized[currentQuestionIndex] || ""}
                  onChange={(e) => handleSpecializedChange(currentQuestionIndex, e.target.value)}
                  placeholder="Show your work and solution..."
                  className="w-full h-60 p-4 border border-gray-300 rounded-md focus:ring-blue-500 focus:border-blue-500"
                />
              </div>
            )}
            
            {/* Default input for any other specialized question type */}
            {!['code_debugging', 'code_completion', 'code_tracing', 'translation', 
               'text_analysis', 'problem_solving', 'formula_application'].includes(question.type) && (
              <textarea
                value={userAnswers.specialized[currentQuestionIndex] || ""}
                onChange={(e) => handleSpecializedChange(currentQuestionIndex, e.target.value)}
                placeholder="Enter your answer here..."
                className="w-full h-60 p-4 border border-gray-300 rounded-md focus:ring-blue-500 focus:border-blue-500"
              />
            )}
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
              {currentQuestionIndex < examData.specialized.length - 1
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