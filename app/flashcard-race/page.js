"use client";

import { Suspense } from "react";
import { useSearchParams } from "next/navigation";
import FlashcardRaceContent from "./FlashcardRaceContent";

// Component to safely use search params
function FlashcardRacePageContent() {
  const searchParams = useSearchParams();
  console.log("FlashcardRacePage initialized with params:", 
    Object.fromEntries(searchParams.entries()));
  
  // Extract the exam ID for debugging
  const examId = searchParams.get("exam_id");
  const invitation = searchParams.get("invitation");
  
  console.log("exam_id from URL:", examId);
  console.log("invitation from URL:", invitation);
  
  return (
    <div className="min-h-screen bg-gray-50">
      <FlashcardRaceContent key={`${examId}-${invitation}`} />
    </div>
  );
}

// Main page component with Suspense boundary
export default function FlashcardRacePage() {
  return (
    <Suspense fallback={<div className="min-h-screen bg-gray-50 flex items-center justify-center">
      <div className="animate-spin w-10 h-10 border-4 border-blue-500 border-t-transparent rounded-full"></div>
    </div>}>
      <FlashcardRacePageContent />
    </Suspense>
  );
} 