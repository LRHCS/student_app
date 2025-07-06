"use client";

import { Suspense } from "react";
import { useSearchParams } from "next/navigation";
import FlashcardPokerGame from "../components/FlashcardPokerGame";
import { useState, useEffect } from "react";
import { supabase } from "../utils/supabase/client";
import LoadingSpinner from "../components/LoadingSpinner";

// Add CSS for animations
const animationStyles = `
  @keyframes bounce-in {
    0% { opacity: 0; transform: translate(-50%, -50%) scale(0.8); }
    50% { opacity: 1; transform: translate(-50%, -50%) scale(1.05); }
    100% { opacity: 1; transform: translate(-50%, -50%) scale(1); }
  }
  
  .animate-bounce-in {
    animation: bounce-in 0.5s ease-out forwards;
  }
`;

// Component to safely use search params
function FlashcardPokerPageContent() {
  const searchParams = useSearchParams();
  const [flashcards, setFlashcards] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  
  // Extract the exam ID
  const examId = searchParams.get("exam_id");
  const invitation = searchParams.get("invitation");
  
  console.log("FlashcardPokerPageContent initialized with:", { examId, invitation });
  
  useEffect(() => {
    const fetchFlashcards = async () => {
      try {
        if (!examId && !invitation) {
          console.log("No exam ID or invitation provided");
          setError("No exam ID or invitation provided");
          setLoading(false);
          return;
        }
        
        // If we have an exam ID, fetch the flashcards
        if (examId) {
          console.log("Fetching flashcards for exam:", examId);
          
          const { data: examData, error: examError } = await supabase
            .from("exams")
            .select("flashcards, title")
            .eq("id", examId)
            .single();
            
          if (examError) {
            console.error("Error fetching exam data:", examError);
            throw examError;
          }
          
          if (examData?.flashcards?.questions) {
            console.log(`Loaded ${examData.flashcards.questions.length} flashcards from exam`);
            setFlashcards(examData.flashcards.questions);
          } else {
            console.log("No flashcards found in exam");
            setFlashcards([]);
          }
        } else if (invitation) {
          console.log("Using invitation ID, flashcards will be loaded by the component");
        }
        
        setLoading(false);
      } catch (err) {
        console.error("Error fetching flashcards:", err);
        setError("Failed to load flashcards");
        setLoading(false);
      }
    };
    
    fetchFlashcards();
  }, [examId, invitation]);
  
  const handleBack = () => {
    if (examId) {
      console.log("Navigating back to exam page:", examId);
      window.location.href = `/exam/${examId}`;
    } else {
      console.log("Navigating back to dashboard");
      window.location.href = '/dashboard';
    }
  };
  
  if (loading) {
    return <LoadingSpinner />;
  }
  
  if (error) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center p-4">
        <div className="bg-white p-6 rounded-lg shadow-md max-w-md w-full text-center">
          <h2 className="text-xl font-bold mb-4 text-red-500">Error</h2>
          <p className="text-gray-700 mb-4">{error}</p>
          <button
            onClick={handleBack}
            className="px-4 py-2 bg-blue-500 text-white rounded hover:bg-blue-600 transition-colors"
          >
            Go Back
          </button>
        </div>
      </div>
    );
  }
  
  console.log("Rendering FlashcardPokerGame component with:", { 
    flashcardsLength: flashcards.length,
    examId, 
    invitation 
  });
  
  return (
    <>
      <style jsx global>{animationStyles}</style>
      <div className="min-h-screen bg-gray-50">
        <FlashcardPokerGame 
          flashcards={flashcards} 
          onBack={handleBack}
          examId={examId}
        />
      </div>
    </>
  );
}

// Main page component with Suspense boundary
export default function FlashcardPokerPage() {
  return (
    <Suspense fallback={
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <div className="animate-spin w-10 h-10 border-4 border-blue-500 border-t-transparent rounded-full"></div>
      </div>
    }>
      <FlashcardPokerPageContent />
    </Suspense>
  );
} 