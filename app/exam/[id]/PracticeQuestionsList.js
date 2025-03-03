"use client";

import { useState, useEffect } from "react";
import { supabase } from "../../utils/supabase/client";
import { MdKeyboardArrowUp, MdKeyboardArrowDown } from "react-icons/md";
import Link from "next/link";

export default function PracticeQuestionsList({ examId }) {
    const [isExpanded, setIsExpanded] = useState(false);
    const [questions, setQuestions] = useState([]);
    const [expandedAnswers, setExpandedAnswers] = useState({});
    const [loading, setLoading] = useState(true);
    const [dueCardsCount, setDueCardsCount] = useState(0);
    const [error, setError] = useState(null);

    useEffect(() => {
        if (examId) {
            fetchQuestions();
        } else {
            setLoading(false);
            setQuestions([]);
            setDueCardsCount(0);
        }
    }, [examId]);

    const fetchQuestions = async () => {
        setLoading(true);
        setError(null);
        
        try {
            // First approach: Try to get questions from lessons related to this topic
            let { data: lessonsData, error: lessonsError } = await supabase
                .from("lessons")
                .select("id, title, practice_question, topic_id")
                .eq("topic_id", examId);

            // If no lessons found with topic_id, try using exam_id
            if ((!lessonsData || lessonsData.length === 0) && !lessonsError) {
                const { data: examsTopics } = await supabase
                    .from("exam_topics")
                    .select("exam_id")
                    .eq("topic_id", examId)
                    .single();
                
                if (examsTopics?.exam_id) {
                    const { data: examLessons } = await supabase
                        .from("lessons")
                        .select("id, title, practice_question")
                        .eq("exam_id", examsTopics.exam_id);
                    
                    lessonsData = examLessons || [];
                }
            }

            if (lessonsData) {
                const now = new Date();
                const allQuestions = lessonsData.reduce((acc, lesson) => {
                    if (lesson.practice_question?.questions) {
                        return [...acc, ...lesson.practice_question.questions.map(q => ({
                            ...q,
                            lessonTitle: lesson.title,
                            nextReview: q.nextReview ? new Date(q.nextReview) : now
                        }))];
                    }
                    return acc;
                }, []);

                // Calculate due cards
                const dueCards = allQuestions.filter(card => {
                    const reviewDate = card.nextReview ? new Date(card.nextReview) : null;
                    return reviewDate && reviewDate <= now;
                });

                setDueCardsCount(dueCards.length);
                setQuestions(allQuestions);
            }
        } catch (err) {
            console.error("Error fetching practice questions:", err);
            setError("Failed to load questions. Please try again.");
        } finally {
            setLoading(false);
        }
    };

    return (
        <div className="mb-6 bg-white rounded-lg shadow-md">
            <div 
                className="flex items-center justify-between px-4 py-3 bg-gray-100 rounded-t-lg"
            >
                <div 
                    className="flex items-center gap-2 cursor-pointer hover:bg-gray-200 px-2 py-1 rounded"
                    onClick={() => setIsExpanded(!isExpanded)}
                >
                    {isExpanded ? <MdKeyboardArrowDown size={20} /> : <MdKeyboardArrowUp size={20} />}
                    <span className="font-medium">Practice Questions</span>
                </div>
                <div className="flex items-center gap-3">
                    <span className="text-gray-500 text-sm">
                        {loading ? ("Loading...") : 
                         `${questions.length} question${questions.length !== 1 ? 's' : ''}`}
                    </span>
                    <div className="flex gap-2">
                        {examId && (
                            <>
                                <Link
                                    href={`/flashcards?topic_id=${examId}&mode=normal`}
                                    className="text-sm px-3 py-1.5 bg-white border border-gray-300 rounded-md 
                                        hover:bg-gray-50 transition-colors duration-200"
                                >
                                    Flashcards
                                </Link>
                                <Link
                                    href={`/flashcards?topic_id=${examId}&mode=learning`}
                                    className="text-sm px-3 py-1.5 bg-white border border-gray-300 rounded-md 
                                        hover:bg-gray-50 transition-colors duration-200 relative"
                                >
                                    Learning Mode
                                    <span className={`absolute -top-2 -right-2 ${dueCardsCount > 0 ? 'bg-blue-500' : 'bg-gray-400'} text-white text-xs rounded-full w-5 h-5 flex items-center justify-center`}>
                                        {dueCardsCount}
                                    </span>
                                </Link>
                                <Link
                                    href={`/flashcards?topic_id=${examId}&mode=test`}
                                    className="text-sm px-3 py-1.5 bg-white border border-gray-300 rounded-md 
                                        hover:bg-gray-50 transition-colors duration-200"
                                >
                                    Test Mode
                                </Link>
                            </>
                        )}
                    </div>
                </div>
            </div>

            {isExpanded && (
                <div className="p-4 space-y-4 max-h-[60vh] md:max-h-[40vh] overflow-y-auto">
                    {loading ? (
                        <div className="text-gray-500 text-center py-4">
                            Loading questions...
                        </div>
                    ) : error ? (
                        <div className="text-red-500 text-center py-4">
                            {error}
                        </div>
                    ) : questions.length > 0 ? (
                        questions.map((q) => (
                            <div key={q.id} className="border rounded-lg p-4 hover:shadow-md transition-shadow duration-200">
                                <div className="text-sm text-gray-500 mb-2">
                                    From: {q.lessonTitle}
                                </div>
                                <div className="font-medium mb-2">{q.question}</div>
                                <div 
                                    className="cursor-pointer text-gray-600 hover:text-gray-900"
                                    onClick={() => setExpandedAnswers(prev => ({ 
                                        ...prev, 
                                        [q.id]: !prev[q.id] 
                                    }))}
                                >
                                    <div className="flex items-center gap-1">
                                        {expandedAnswers[q.id] ? 
                                            <MdKeyboardArrowDown size={16} /> : 
                                            <MdKeyboardArrowUp size={16} />
                                        }
                                        <span className="text-sm">Answer</span>
                                    </div>
                                    {expandedAnswers[q.id] && (
                                        <p className="mt-2 pl-5 text-gray-700 whitespace-pre-wrap">
                                            {q.answer}
                                        </p>
                                    )}
                                </div>
                            </div>
                        ))
                    ) : !examId ? (
                        <div className="text-gray-500 text-center py-4">
                            No topic selected. Please select a topic to view practice questions.
                        </div>
                    ) : (
                        <div className="text-gray-500 text-center py-4">
                            No practice questions available. Create a lesson and add questions to it.
                        </div>
                    )}
                </div>
            )}
        </div>
    );
};