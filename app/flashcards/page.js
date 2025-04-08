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
    const lessonId = searchParams.get("lessonId");
    
    if (lessonId) {
      fetchLessonPracticeQuestions(lessonId);
    } else if (source === "practice") {
      fetchPracticeQuestions(examId, topicId);
    }
  }, [searchParams]);

  const fetchLessonPracticeQuestions = async (lessonId) => {
    try {
      setLoading(true);
      console.log("Fetching practice questions for lesson:", lessonId);
      
      // Fetch the lesson with practice questions
      const { data: lessonData, error: lessonError } = await supabase
        .from('lessons')
        .select('id, title, topic_id, practice_question')
        .eq('id', lessonId)
        .single();
        
      if (lessonError) {
        console.error("Error fetching lesson:", lessonError);
        throw lessonError;
      }
      
      console.log("Lesson data found:", lessonData ? "yes" : "no");
      
      // Fetch the topic information for breadcrumb navigation
      const { data: topicData, error: topicError } = await supabase
        .from('topics')
        .select('id, title, course_id, courses(id, title)')
        .eq('id', lessonData.topic_id)
        .single();
        
      if (topicError) {
        console.error("Error fetching topic:", topicError);
        throw topicError;
      }
      
      const topicTitle = topicData?.title || 'Unknown Topic';
      const courseId = topicData?.course_id;
      const courseTitle = topicData?.courses?.title;
      
      console.log("Topic info:", { topicTitle, courseId, courseTitle });
      
      let allQuestions = [];
      
      // Handle different formats of practice_question
      if (lessonData?.practice_question) {
        console.log("Practice question type:", typeof lessonData.practice_question);
        
        // Case 1: practice_question is an object with questions array
        if (lessonData.practice_question.questions && Array.isArray(lessonData.practice_question.questions)) {
          console.log("Found questions array with length:", lessonData.practice_question.questions.length);
          const questions = lessonData.practice_question.questions.map(q => ({
            id: q.id || `${Date.now()}_${Math.random().toString(36).substr(2, 9)}`,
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
            sourceId: lessonData.id,
            lessonTitle: `${lessonData.title} (${topicTitle})`,
            topicId: lessonData.topic_id,
            topicTitle: topicTitle,
            courseId: courseId,
            courseTitle: courseTitle
          }));
          allQuestions = questions;
        } 
        // Case 2: practice_question is directly an array
        else if (Array.isArray(lessonData.practice_question)) {
          console.log("Practice question is directly an array with length:", lessonData.practice_question.length);
          const questions = lessonData.practice_question.map(q => ({
            id: q.id || `${Date.now()}_${Math.random().toString(36).substr(2, 9)}`,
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
            sourceId: lessonData.id,
            lessonTitle: `${lessonData.title} (${topicTitle})`,
            topicId: lessonData.topic_id,
            topicTitle: topicTitle,
            courseId: courseId,
            courseTitle: courseTitle
          }));
          allQuestions = questions;
        }
        // Case 3: Unknown format - log it for debugging
        else {
          console.log("Unknown practice_question format:", lessonData.practice_question);
        }
      } else {
        console.log("No practice_question found in lesson");
      }
      
      console.log("Total questions found:", allQuestions.length);
      setPracticeQuestions(allQuestions);
    } catch (error) {
      console.error("Error fetching lesson practice questions:", error);
    } finally {
      setLoading(false);
    }
  };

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
    const courseId = searchParams.get("course_id");
    const examIdsParam = searchParams.get("exam_ids");
    const mode = searchParams.get("mode") || "learning";
    const source = searchParams.get("source");
    const lessonId = searchParams.get("lessonId");
    
    // Parse exam_ids if provided
    const examIds = examIdsParam ? examIdsParam.split(",") : [];
    
    // Validate mode to ensure it's one of the supported values
    const validModes = ["learning", "test", "flashcards"];
    const validatedMode = validModes.includes(mode) ? mode : "learning";
    
    // If we have a lessonId, this takes priority
    if (lessonId) {
      // Find the course and topic from the practice questions if available
      const firstCard = practiceQuestions.length > 0 ? practiceQuestions[0] : null;
      const lessonCourseId = firstCard?.courseId;
      const lessonTopicId = firstCard?.topicId;
      const courseTitle = firstCard?.courseTitle;
      const topicTitle = firstCard?.topicTitle;
      
      console.log("Lesson info for navigation:", { 
        lessonId, 
        courseId: lessonCourseId, 
        topicId: lessonTopicId,
        courseTitle,
        topicTitle
      });
      
      return {
        examId: null,
        topicId: lessonTopicId,
        courseId: lessonCourseId,
        courseTitle,
        topicTitle,
        examIds: [],
        mode: validatedMode,
        isPracticeQuestions: true,
        initialCards: practiceQuestions,
        lessonId
      };
    }
    
    return {
      examId,
      topicId,
      courseId,
      examIds,
      mode: validatedMode,
      isPracticeQuestions: source === "practice",
      initialCards: source === "practice" ? practiceQuestions : []
    };
  }, [searchParams, practiceQuestions]);
  
  // Show loading state while fetching questions
  if ((props.isPracticeQuestions || searchParams.get("lessonId")) && loading) {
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
      courseId={props.courseId}
      courseTitle={props.courseTitle}
      topicTitle={props.topicTitle}
      examIds={props.examIds}
      mode={props.mode}
      initialCards={props.initialCards}
      lessonId={props.lessonId}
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