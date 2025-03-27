"use client";

import { useState, useEffect, useMemo, Suspense } from "react";
import { useSearchParams } from "next/navigation";
import FlashcardLearning from "../components/FlashcardLearning";

// Client component that uses useSearchParams
function FlashcardsContent() {
  const searchParams = useSearchParams();
  const [practiceQuestions, setPracticeQuestions] = useState([]);
  
  // Check if we're coming from practice questions
  useEffect(() => {
    const source = searchParams.get("source");
    if (source === "practice") {
      try {
        // Try to get practice questions from localStorage
        const storedQuestions = localStorage.getItem('practice_questions');
        if (storedQuestions) {
          const parsedQuestions = JSON.parse(storedQuestions);
          
          // Convert practice questions to flashcard format
          const mappedFlashcards = parsedQuestions.map(q => ({
            id: q.id,
            question: q.question,
            answer: q.answer,
            source: "lesson",
            sourceId: q.id.split('-')[0],
            // Spaced repetition properties (added for learning mode)
            interval: 0,
            repetitions: 0,
            easeFactor: 2.5,
            nextReview: null,
            lastReviewed: null,
            state: "new",
            lapses: 0
          }));
          
          setPracticeQuestions(mappedFlashcards);
        }
      } catch (error) {
        console.error("Error retrieving practice questions:", error);
      }
    }
  }, [searchParams]);
  
  // Use useMemo to stabilize the props and prevent re-renders
  const props = useMemo(() => {
    const examId = searchParams.get("exam_id");
    const topicId = searchParams.get("topic_id");
    const examIdsParam = searchParams.get("exam_ids");
    const mode = searchParams.get("mode") || "learning";
    const source = searchParams.get("source");
    
    // Parse exam_ids if provided
    const examIds = examIdsParam ? examIdsParam.split(",") : [];
    
    // Validate mode to ensure it's one of the supported values
    const validModes = ["learning", "test", "flashcards"];
    const validatedMode = validModes.includes(mode) ? mode : "learning";
    
    return {
      examId,
      topicId,
      examIds,
      mode: validatedMode,
      isPracticeQuestions: source === "practice",
      initialCards: source === "practice" ? practiceQuestions : []
    };
  }, [searchParams, practiceQuestions]);
  
  // If we're coming from practice questions but they haven't loaded yet
  if (props.isPracticeQuestions && practiceQuestions.length === 0) {
    return (
      <div className="flex justify-center items-center min-h-[50vh]">
        <div className="animate-spin rounded-full h-12 w-12 border-t-2 border-b-2 border-blue-500"></div>
      </div>
    );
  }
  
  return (
    <FlashcardLearning 
      examId={props.examId} 
      topicId={props.topicId}
      examIds={props.examIds}
      mode={props.mode}
      initialCards={props.initialCards}
    />
  );
}

// Main page component with Suspense boundary
export default function FlashcardsPage() {
  return (
    <div className="container mx-auto px-4 py-8">
      <Suspense fallback={<div className="flex justify-center items-center min-h-[50vh]"><div className="animate-spin rounded-full h-12 w-12 border-t-2 border-b-2 border-blue-500"></div></div>}>
        <FlashcardsContent />
      </Suspense>
    </div>
  );
} 