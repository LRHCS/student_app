"use client";

import { useState, useEffect } from "react";
import { MdKeyboardArrowDown, MdKeyboardArrowUp } from "react-icons/md";
import { supabase } from "../../utils/supabase/client";

export default function PracticeQuestionsList({ examId, alwaysExpanded = false, onCountUpdate = null }) {
    const [isExpanded, setIsExpanded] = useState(false);
    const [questions, setQuestions] = useState([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState(null);
    const [expandedAnswers, setExpandedAnswers] = useState({});
    const [dueCardsCount, setDueCardsCount] = useState(0);

    useEffect(() => {
        if (examId) {
            fetchQuestions();
        }
    }, [examId]);

    useEffect(() => {
        if (onCountUpdate) {
            onCountUpdate(questions.length);
        }
    }, [questions, onCountUpdate]);

    const fetchQuestions = async () => {
        setLoading(true);
        setError(null);
        
        try {
            console.log("Fetching questions for exam:", examId);
            
            // Get topics that contain this exam
            const { data: topics, error: topicsError } = await supabase
                .from("topics")
                .select("id")
                .contains('exam_list', [{id: examId}]);

            console.log("Found topics:", topics);

            if (topicsError) throw topicsError;

            if (!topics || topics.length === 0) {
                console.log("No topics found for this exam");
                setQuestions([]);
                setLoading(false);
                return;
            }

            // Get lessons for these topics
            const { data: lessonsData, error: lessonsError } = await supabase
                .from("lessons")
                .select("id, title, practice_question")
                .in("topic_id", topics.map(t => t.id));

            console.log("Found lessons:", lessonsData);

            if (lessonsError) throw lessonsError;

            if (lessonsData) {
                const now = new Date();
                const allQuestions = lessonsData.reduce((acc, lesson) => {
                    if (lesson.practice_question?.questions && Array.isArray(lesson.practice_question.questions)) {
                        return [...acc, ...lesson.practice_question.questions.map(q => ({
                            ...q,
                            lessonTitle: lesson.title,
                            nextReview: q.nextReview ? new Date(q.nextReview) : now
                        }))];
                    }
                    return acc;
                }, []);

                console.log("Processed questions:", allQuestions);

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
        <div className={`${!alwaysExpanded ? "mb-6 bg-white rounded-lg shadow-md" : ""}`}>
            {!alwaysExpanded && (
                <div 
                    className="flex flex-col sm:flex-row sm:items-center sm:justify-between px-3 sm:px-4 py-3 bg-gray-100 rounded-t-lg gap-2"
                >
                    <div 
                        className="flex items-center gap-2 cursor-pointer hover:bg-gray-200 px-2 py-1 rounded w-full sm:w-auto"
                        onClick={() => setIsExpanded(!isExpanded)}
                    >
                        {isExpanded ? <MdKeyboardArrowDown size={20} /> : <MdKeyboardArrowUp size={20} />}
                        <span className="font-medium">Practice Questions</span>
                        <span className="text-gray-500 text-sm ml-2">
                            {loading ? ("Loading...") : 
                            `${questions.length} question${questions.length !== 1 ? 's' : ''}`}
                        </span>
                    </div>
                </div>
            )}

            {(isExpanded || alwaysExpanded) && (
                <div className="p-4">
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
                            <div key={q.id} className="border rounded-lg p-3 sm:p-4 hover:shadow-md transition-shadow duration-200 mb-4">
                                <div className="text-xs sm:text-sm text-gray-500 mb-2">
                                    From: {q.lessonTitle}
                                </div>
                                <div className="font-medium mb-2 text-sm sm:text-base">{q.question}</div>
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
                                        <p className="mt-2 pl-3 sm:pl-5 text-sm sm:text-base text-gray-700 whitespace-pre-wrap">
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
}