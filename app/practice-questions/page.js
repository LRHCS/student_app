"use client";

import { useState, useEffect, useMemo } from "react";
import { useSearchParams } from "next/navigation";
import PracticeQuestionLearning from "../components/PracticeQuestionLearning";

export default function PracticeQuestionsPage() {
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