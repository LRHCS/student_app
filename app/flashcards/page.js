"use client";

import { useState, useEffect, useMemo } from "react";
import { useSearchParams } from "next/navigation";
import FlashcardLearning from "../components/FlashcardLearning";

export default function FlashcardsPage() {
  const searchParams = useSearchParams();
  
  // Use useMemo to stabilize the props and prevent re-renders
  const props = useMemo(() => {
    const examId = searchParams.get("exam_id");
    const topicId = searchParams.get("topic_id");
    const examIdsParam = searchParams.get("exam_ids");
    const mode = searchParams.get("mode") || "learning";
    
    // Parse exam_ids if provided
    const examIds = examIdsParam ? examIdsParam.split(",") : [];
    
    // Validate mode to ensure it's one of the supported values
    const validModes = ["learning", "test", "flashcards"];
    const validatedMode = validModes.includes(mode) ? mode : "learning";
    
    return {
      examId,
      topicId,
      examIds,
      mode: validatedMode
    };
  }, [searchParams]);
  
  return (
    <div className="container mx-auto px-4 py-8">
      <FlashcardLearning 
        examId={props.examId} 
        topicId={props.topicId}
        examIds={props.examIds}
        mode={props.mode}
      />
    </div>
  );
} 