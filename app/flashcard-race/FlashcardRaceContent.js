"use client";

import { useState, useEffect } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { supabase } from "../utils/supabase/client";
import FlashcardRaceGame from "../components/FlashcardRaceGame";
import { MdArrowBack } from "react-icons/md";
import toast from "react-hot-toast";
import Link from "next/link";

export default function FlashcardRaceContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const examsParam = searchParams.get("exams");
  const singleExamId = searchParams.get("exam_id");
  const invitationId = searchParams.get("invitation");
  const [examIds, setExamIds] = useState([]);
  const [examTitles, setExamTitles] = useState({});
  const [flashcards, setFlashcards] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [gameStarted, setGameStarted] = useState(false);
  const [practiceMode, setPracticeMode] = useState(false);

  useEffect(() => {
    // Add immediate console log
    console.log("FlashcardRaceContent useEffect running", { examsParam, singleExamId, invitationId });
    
    // Parse exam IDs from URL parameters
    if (examsParam) {
      const ids = examsParam.split(",").map(id => id.trim()).filter(id => id);
      console.log("Setting exam IDs from examsParam:", ids);
      setExamIds(ids);
    } else if (singleExamId) {
      console.log("Setting exam ID from singleExamId:", singleExamId);
      setExamIds([singleExamId]);
    } else {
      console.log("No exam IDs found, redirecting to dashboard");
      router.push("/dashboard");
      return;
    }

  }, [examsParam, singleExamId, invitationId, router]);

  // Separate useEffect to fetch flashcards after examIds are set
  useEffect(() => {
    console.log("examIds useEffect running with:", examIds);
    if (examIds.length > 0) {
      fetchFlashcards();
    }
  }, [examIds]);

  const fetchFlashcards = async (retryAttempt = 0) => {
    setLoading(true);
    setError(null);
    try {
      if (examIds.length === 0) {
        console.log("No exam IDs to fetch");
        return;
      }

      console.log("Attempting to fetch flashcards for exams:", examIds);
      let allCards = [];
      let titles = {};
      let accessDenied = false;

      // If we have an invitation, first check if the user is in shared_list
      if (invitationId && examIds.length === 1 && retryAttempt === 0) {
        try {
          // Try to directly check if user is in shared_list
          const { data: authData } = await supabase.auth.getUser();
          const userId = authData?.user?.id;
          
          if (userId) {
            console.log("Checking if user is in shared_list for exam:", examIds[0]);
            
            const { data: examAccess, error: accessError } = await supabase
              .from('exams')
              .select('shared_list')
              .eq('id', examIds[0])
              .single();
              
            if (!accessError && examAccess) {
              const sharedList = examAccess.shared_list || [];
              console.log("Shared list:", sharedList);
              
              if (!sharedList.includes(userId) && !sharedList.includes(userId.toString())) {
                console.log("User not in shared_list, attempting to add");
                
                // Try to add user to shared_list using RPC
                await supabase.rpc('add_user_to_exam_shared_list', {
                  p_exam_id: examIds[0],
                  p_user_id: userId
                });
              }
            }
          }
        } catch (accessCheckError) {
          console.error("Error checking shared_list:", accessCheckError);
        }
      }

      for (const examId of examIds) {
        try {
          console.log(`Directly fetching exam data for ID: ${examId}`);
          
          // Option 1: Basic select
          const { data: exam, error: examError } = await supabase
            .from('exams')
            .select('id, title, flashcards')
            .eq('id', examId)
            .single();
          
          if (examError) {
            console.error("Error fetching exam:", examError);
            if (examError.code === 'PGRST116' || examError.message?.includes('permission denied')) {
              accessDenied = true;
            }
            continue; // Try next exam if this one fails
          }
          
          if (!exam) {
            console.log(`No exam found for ID: ${examId}`);
            continue;
          }
          
          console.log("Exam data found:", exam ? "yes" : "no");
          console.log("Exam title:", exam?.title);
          
          // Direct check of flashcards object
          if (exam.flashcards) {
            console.log("Flashcards data type:", typeof exam.flashcards);
            console.log("Flashcards keys:", Object.keys(exam.flashcards));
            
            // Parse questions in any format
            let questions = [];
            
            // Case 1: exam.flashcards.questions array
            if (exam.flashcards.questions && Array.isArray(exam.flashcards.questions)) {
              console.log("Found questions array with", exam.flashcards.questions.length, "items");
              questions = exam.flashcards.questions;
            } 
            // Case 2: exam.flashcards is directly an array
            else if (Array.isArray(exam.flashcards)) {
              console.log("Flashcards is directly an array with", exam.flashcards.length, "items");
              questions = exam.flashcards;
            }
            // Case 3: Manually extract key-value pairs from the object
            else if (typeof exam.flashcards === 'object') {
              console.log("Trying to extract key-value pairs from object");
              // Extract all possible Q&A pairs
              const pairs = [];
              for (const [key, value] of Object.entries(exam.flashcards)) {
                if (key !== 'questions' && typeof value !== 'function') {
                  if (typeof value === 'object' && value !== null) {
                    // This might be a question object
                    if (value.question && value.answer) {
                      pairs.push(value);
                    } else {
                      // Use key as question, stringified value as answer
                      pairs.push({
                        id: `extracted_${key}_${Date.now()}`,
                        question: key,
                        answer: JSON.stringify(value)
                      });
                    }
                  } else {
                    // Simple key-value pair
                    pairs.push({
                      id: `extracted_${key}_${Date.now()}`,
                      question: key,
                      answer: String(value)
                    });
                  }
                }
              }
              
              if (pairs.length > 0) {
                console.log("Extracted", pairs.length, "question-answer pairs from object properties");
                questions = pairs;
              }
            }
            
            // Process and add all found questions
            if (questions.length > 0) {
              const cards = questions.map(q => ({
                id: q.id || `card_${Date.now()}_${Math.random().toString(36).slice(2)}`,
                question: q.question || q.term || q.front || 'Unknown Question',
                answer: q.answer || q.definition || q.back || 'Unknown Answer',
                examId,
                examTitle: exam.title || 'Untitled Exam'
              }));
              
              console.log("Processed", cards.length, "valid cards");
              
              // Only include cards with both question and answer
              const validCards = cards.filter(c => 
                c.question && c.question.trim() !== '' && 
                c.answer && c.answer.trim() !== ''
              );
              
              console.log("Final valid cards:", validCards.length);
              allCards.push(...validCards);
              titles[examId] = exam.title || 'Untitled Exam';
            } else {
              console.log("No questions found in any format");
            }
          } else {
            console.log("No flashcards data in exam");
          }
        } catch (examError) {
          console.error(`Error processing exam ${examId}:`, examError);
          if (examError.message?.includes('permission denied')) {
            accessDenied = true;
          }
        }
      }

      // Handle exam access issue with retry logic for invitation flow
      if (allCards.length === 0 && accessDenied && invitationId && retryAttempt < 3) {
        console.log(`Access denied, but we have an invitation. Retrying in ${(retryAttempt + 1) * 2} seconds...`);
        setLoading(true);
        // Show a message to the user that we're waiting for access
        toast.loading(`Waiting for exam access (attempt ${retryAttempt + 1}/3)...`, { duration: (retryAttempt + 1) * 2000 });
        
        // Retry after a delay to allow share to complete
        setTimeout(() => {
          fetchFlashcards(retryAttempt + 1);
        }, (retryAttempt + 1) * 2000);
        return;
      }

      // Shuffle the cards for random order
      const shuffledCards = allCards.sort(() => Math.random() - 0.5);
      console.log("Total cards after processing:", shuffledCards.length);

      setFlashcards(shuffledCards);
      setExamTitles(titles);
      
      if (shuffledCards.length === 0) {
        console.log("No cards found, setting error");
        if (accessDenied) {
          setError("You don't have access to this exam. Please ask the exam owner to share it with you.");
        } else {
          setError("No flashcards found in this exam. Please add some flashcards first.");
        }
      } else if (invitationId) {
        // If we have an invitation ID, auto-start the game
        console.log("Invitation ID present - auto starting game");
        setGameStarted(true);
      }
    } catch (error) {
      console.error("Error fetching flashcards:", error);
      setError("Failed to load flashcards. Please try again.");
      toast.error("Failed to load flashcards");
    } finally {
      setLoading(false);
    }
  };

  const handleStartGame = (isPracticeMode) => {
    setPracticeMode(isPracticeMode);
    setGameStarted(true);
  };

  const handleBack = () => {
    if (gameStarted) {
      setGameStarted(false);
    } else {
      router.back();
    }
  };

  if (loading) {
    return (
      <div className="flex flex-col items-center justify-center min-h-screen p-4">
        <div className="text-center">
          <h2 className="text-2xl font-bold mb-4">Loading Flashcard Race</h2>
          <p className="text-gray-600">Preparing your flashcards...</p>
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="flex flex-col items-center justify-center min-h-screen p-4">
        <div className="text-center">
          <h2 className="text-2xl font-bold mb-4">Cannot Start Game</h2>
          <p className="text-red-500">{error}</p>
          <button 
            onClick={handleBack}
            className="mt-6 px-4 py-2 bg-blue-500 text-white rounded hover:bg-blue-600 transition"
          >
            Go Back
          </button>
        </div>
      </div>
    );
  }

  if (!gameStarted) {
    return (
      <div className="flex flex-col items-center justify-center min-h-screen p-4 bg-gray-50">
        <div className="max-w-md w-full bg-white rounded-lg shadow-md p-6">
          <button 
            onClick={handleBack}
            className="mb-4 flex items-center text-blue-500 hover:text-blue-700"
          >
            <MdArrowBack className="mr-1" /> Back
          </button>
          
          <h1 className="text-2xl font-bold text-center mb-6">Flashcard Race</h1>
          
          <div className="mb-6">
            <h2 className="font-semibold mb-2">Selected Exam{examIds.length > 1 ? 's' : ''}:</h2>
            <ul className="list-disc pl-5">
              {Object.entries(examTitles).map(([id, title]) => (
                <li key={id} className="text-gray-700">{title}</li>
              ))}
            </ul>
          </div>
          
          <div className="space-y-4">
            <button
              onClick={() => handleStartGame(false)}
              className="w-full py-3 bg-blue-500 text-white rounded-lg hover:bg-blue-600 transition"
            >
              Multiplayer Mode
            </button>
            
            <button
              onClick={() => handleStartGame(true)}
              className="w-full py-3 bg-green-500 text-white rounded-lg hover:bg-green-600 transition"
            >
              Practice Mode
            </button>
          </div>
          
          <p className="mt-6 text-sm text-gray-500 text-center">
            Complete flashcards to race your progress bar to the finish line!
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="h-screen bg-gray-50 overflow-hidden">
      <FlashcardRaceGame
        flashcards={flashcards}
        onBack={handleBack}
        practiceMode={practiceMode}
        examId={examIds.length === 1 ? examIds[0] : null}
        userId={supabase.auth.getUser()?.id}
      />
    </div>
  );
} 