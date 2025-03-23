"use client";

import { useState, useEffect, useMemo, Suspense } from "react";
import { useSearchParams } from "next/navigation";
import PracticeQuestionLearning from "../components/PracticeQuestionLearning";

// Loading fallback component
function LoadingQuestions() {
  return (
    <div className="container mx-auto px-4 py-8 flex justify-center items-center">
      <div className="text-center">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-primary mx-auto mb-4"></div>
        <p className="text-gray-600">Loading questions...</p>
      </div>
    </div>
  );
}

function PracticeQuestionsContent() {
  const searchParams = useSearchParams();
  
  // Use useMemo to stabilize the props and prevent re-renders
  const props = useMemo(() => {
    const lessonIdsParam = searchParams.get("lessonIds");
    const topicId = searchParams.get("topic_id");
    const examId = searchParams.get("exam_id");
    const mode = searchParams.get("mode") || "learning";
    
    // Parse lesson IDs if provided
    const lessonIds = lessonIdsParam ? lessonIdsParam.split(",") : [];
    
    return {
      lessonIds,
      topicId,
      examId,
      mode
    };
  }, [searchParams]);
  
  return (
    <div className="container mx-auto px-4 py-8">
      <PracticeQuestionLearning 
        lessonIds={props.lessonIds}
        topicId={props.topicId}
        examId={props.examId}
        mode={props.mode}
      />
    </div>
  );
}

export default function PracticeQuestionsPage() {
  return (
    <Suspense fallback={<LoadingQuestions />}>
      <PracticeQuestionsContent />
    </Suspense>
  );
} 