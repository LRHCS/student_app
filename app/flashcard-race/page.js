"use client";

import { useSearchParams } from "next/navigation";
import FlashcardRaceContent from "./FlashcardRaceContent";

export default function FlashcardRacePage() {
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