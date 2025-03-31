"use client";

import { useState, useEffect, useMemo, Suspense } from "react";
import { useSearchParams } from "next/navigation";
import FlashcardLearning from "../components/FlashcardLearning";
import { supabase } from "../utils/supabase/client";

// Client component that uses useSearchParams
function FlashcardsContent() {
  const searchParams = useSearchParams();
  const [practiceQuestions, setPracticeQuestions] = useState([]);
  const [loading, setLoading] = useState(true);
  
  // Fetch practice questions from database
  useEffect(() => {
    const source = searchParams.get("source");
    const examId = searchParams.get("exam_id");
    const topicId = searchParams.get("topic_id");
    
    if (source === "practice") {
      fetchPracticeQuestions(examId, topicId);
    }
  }, [searchParams]);

  const fetchPracticeQuestions = async (examId, topicId) => {
    try {
      setLoading(true);
      let allQuestions = [];

      if (topicId) {
        // Fetch questions for a specific topic
        const { data: lessonsData, error: lessonsError } = await supabase
          .from('lessons')
          .select('id, title, practice_question')
          .eq('topic_id', topicId)
          .not('practice_question', 'is', null);
          
        if (lessonsError) throw lessonsError;
        
        const { data: topicData } = await supabase
          .from('topics')
          .select('title')
          .eq('id', topicId)
          .single();
        
        const topicTitle = topicData?.title || 'Unknown Topic';
        
        lessonsData?.forEach(lesson => {
          if (lesson.practice_question?.questions) {
            const questions = lesson.practice_question.questions.map(q => ({
              id: q.id || Date.now().toString(),
              state: q.state || "new",
              question: q.question,
              answer: q.answer,
              lapses: q.lapses || 0,
              rating: q.rating || "New",
              starred: q.starred || false,
              interval: q.interval || 0,
              easeFactor: q.easeFactor || 2.5,
              repetitions: q.repetitions || 0,
              lastReviewed: q.lastReviewed || null,
              nextReview: q.nextReview || null,
              source: "lesson",
              sourceId: lesson.id,
              lessonTitle: `${lesson.title} (${topicTitle})`
            }));
            allQuestions.push(...questions);
          }
        });
      } else if (examId) {
        // Fetch topics for the exam
        const { data: topicsData, error: topicsError } = await supabase
          .from('topic_exams')
          .select(`
            topic:topic_id (
              id,
              title
            )
          `)
          .eq('exam_id', examId);
        
        if (topicsError) throw topicsError;
        
        if (topicsData && topicsData.length > 0) {
          const topics = topicsData.map(item => item.topic);
          const topicIds = topics.map(topic => topic.id);
          
          // Fetch lessons with practice questions for these topics
          const { data: lessonsData, error: lessonsError } = await supabase
            .from('lessons')
            .select('id, title, topic_id, practice_question')
            .in('topic_id', topicIds)
            .not('practice_question', 'is', null);
            
          if (lessonsError) throw lessonsError;
          
          lessonsData?.forEach(lesson => {
            const parentTopic = topics.find(topic => topic.id === lesson.topic_id);
            const topicTitle = parentTopic ? parentTopic.title : 'Unknown Topic';
            
            if (lesson.practice_question?.questions) {
              const questions = lesson.practice_question.questions.map(q => ({
                id: q.id || Date.now().toString(),
                state: q.state || "new",
                question: q.question,
                answer: q.answer,
                lapses: q.lapses || 0,
                rating: q.rating || "New",
                starred: q.starred || false,
                interval: q.interval || 0,
                easeFactor: q.easeFactor || 2.5,
                repetitions: q.repetitions || 0,
                lastReviewed: q.lastReviewed || null,
                nextReview: q.nextReview || null,
                source: "lesson",
                sourceId: lesson.id,
                lessonTitle: `${lesson.title} (${topicTitle})`
              }));
              allQuestions.push(...questions);
            }
          });
        }
      }
      
      setPracticeQuestions(allQuestions);
    } catch (error) {
      console.error("Error fetching practice questions:", error);
    } finally {
      setLoading(false);
    }
  };
  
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
  
  // Show loading state while fetching questions
  if (props.isPracticeQuestions && loading) {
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