"use client";

import { useState, useEffect } from "react";
import { supabase } from "../../utils/supabase/client";
import { MdKeyboardArrowUp, MdKeyboardArrowDown } from "react-icons/md";
import Link from "next/link";

export default function FlashcardsList({ topicId, alwaysExpanded = false, onCountUpdate = null }) {
    const [isExpanded, setIsExpanded] = useState(false);
    const [flashcards, setFlashcards] = useState([]);
    const [expandedAnswers, setExpandedAnswers] = useState({});
    const [loading, setLoading] = useState(true);
    const [dueCardsCount, setDueCardsCount] = useState(0);
    const [error, setError] = useState(null);
    const [examIds, setExamIds] = useState([]);

    useEffect(() => {
        if (topicId) {
            fetchFlashcards();
        } else {
            setLoading(false);
            setFlashcards([]);
            setDueCardsCount(0);
        }
    }, [topicId]);
    
    // Report count to parent component if needed
    useEffect(() => {
        if (onCountUpdate && !loading) {
            onCountUpdate(flashcards.length);
        }
    }, [flashcards.length, loading, onCountUpdate]);

    const fetchFlashcards = async () => {
        setLoading(true);
        setError(null);
        
        try {
            // First, get all examIds associated with this topicId
            const { data: examsTopics, error: examsTopicsError } = await supabase
                .from("exam_topics")
                .select("exam_id")
                .eq("topic_id", topicId);
                
            if (examsTopicsError) {
                throw examsTopicsError;
            }
            
            if (!examsTopics || examsTopics.length === 0) {
                // No exams found for this topic
                setFlashcards([]);
                return;
            }
            
            // Extract examIds
            const examIds = examsTopics.map(et => et.exam_id);
            
            // Fetch flashcards from all related exams
            const { data: relatedExams, error: relatedExamsError } = await supabase
                .from("exams")
                .select("id, title, flashcards")
                .in("id", examIds)
                .not("flashcards", "is", null);
                
            if (relatedExamsError) {
                throw relatedExamsError;
            }
            
            // Combine flashcards from all exams
            const allFlashcards = [];
            relatedExams?.forEach(exam => {
                if (exam.flashcards?.questions && Array.isArray(exam.flashcards.questions)) {
                    allFlashcards.push(...exam.flashcards.questions.map(q => ({
                        ...q,
                        examTitle: exam.title,
                        examId: exam.id
                    })));
                }
            });
            
            setFlashcards(allFlashcards);
            
            // Store exam IDs for later use with View All and Learning Mode
            setExamIds(examIds);
            
            // Calculate due cards
            const now = new Date();
            const dueCards = allFlashcards.filter(card => {
                const reviewDate = card.nextReview ? new Date(card.nextReview) : null;
                return reviewDate && reviewDate <= now;
            });
            
            setDueCardsCount(dueCards.length);
            
        } catch (err) {
            console.error("Error fetching flashcards:", err);
            setError("Failed to load flashcards. Please try again.");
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
                        <span className="font-medium">Flashcards</span>
                        <span className="text-gray-500 text-sm ml-2">
                            {loading ? ("Loading...") : 
                            `${flashcards.length} card${flashcards.length !== 1 ? 's' : ''}`}
                        </span>
                    </div>
                    {topicId && (
                        <div className="flex flex-wrap gap-2 w-full sm:w-auto justify-start sm:justify-end">
                            <Link
                                href={`/flashcards?topic_id=${topicId}&exam_ids=${examIds.join(',')}&mode=normal`}
                                className="text-sm px-3 py-1.5 bg-white border border-gray-300 rounded-md 
                                    hover:bg-gray-50 transition-colors duration-200 flex-grow sm:flex-grow-0"
                            >
                                View All
                            </Link>
                            <Link
                                href={`/flashcards?topic_id=${topicId}&exam_ids=${examIds.join(',')}&mode=learning`}
                                className="text-sm px-3 py-1.5 bg-white border border-gray-300 rounded-md 
                                    hover:bg-gray-50 transition-colors duration-200 relative flex-grow sm:flex-grow-0"
                            >
                                Learning Mode
                                <span className={`absolute -top-2 -right-2 ${dueCardsCount > 0 ? 'bg-blue-500' : 'bg-gray-400'} text-white text-xs rounded-full w-5 h-5 flex items-center justify-center`}>
                                    {dueCardsCount}
                                </span>
                            </Link>
                        </div>
                    )}
                </div>
            )}

            {(isExpanded || alwaysExpanded) && (
                <div className="p-3 sm:p-4 space-y-4 max-h-[70vh] sm:max-h-[60vh] md:max-h-[40vh] overflow-y-auto">
                    {/* Add links for study modes when in alwaysExpanded mode */}
                    {alwaysExpanded && topicId && (
                        <div className="flex flex-wrap gap-2 mb-4">
                            <Link
                                href={`/flashcards?topic_id=${topicId}&exam_ids=${examIds.join(',')}&mode=normal`}
                                className="text-sm px-3 py-1.5 bg-white border border-gray-300 rounded-md 
                                    hover:bg-gray-50 transition-colors duration-200 flex-grow sm:flex-grow-0"
                            >
                                View All
                            </Link>
                            <Link
                                href={`/flashcards?topic_id=${topicId}&exam_ids=${examIds.join(',')}&mode=learning`}
                                className="text-sm px-3 py-1.5 bg-white border border-gray-300 rounded-md 
                                    hover:bg-gray-50 transition-colors duration-200 relative flex-grow sm:flex-grow-0"
                            >
                                Learning Mode
                                <span className={`absolute -top-2 -right-2 ${dueCardsCount > 0 ? 'bg-blue-500' : 'bg-gray-400'} text-white text-xs rounded-full w-5 h-5 flex items-center justify-center`}>
                                    {dueCardsCount}
                                </span>
                            </Link>
                        </div>
                    )}

                    {loading ? (
                        <div className="text-gray-500 text-center py-4">
                            Loading flashcards...
                        </div>
                    ) : error ? (
                        <div className="text-red-500 text-center py-4">
                            {error}
                        </div>
                    ) : flashcards.length > 0 ? (
                        flashcards.map((card) => (
                            <div key={card.id} className="border rounded-lg p-3 sm:p-4 hover:shadow-md transition-shadow duration-200">
                                {card.examTitle && (
                                    <div className="text-xs sm:text-sm text-gray-500 mb-2">
                                        From: {card.examTitle}
                                    </div>
                                )}
                                <div className="font-medium mb-2 text-sm sm:text-base">{card.question}</div>
                                <div 
                                    className="cursor-pointer text-gray-600 hover:text-gray-900"
                                    onClick={() => setExpandedAnswers(prev => ({ 
                                        ...prev, 
                                        [card.id]: !prev[card.id] 
                                    }))}
                                >
                                    <div className="flex items-center gap-1">
                                        {expandedAnswers[card.id] ? 
                                            <MdKeyboardArrowDown size={16} /> : 
                                            <MdKeyboardArrowUp size={16} />
                                        }
                                        <span className="text-sm">Answer</span>
                                    </div>
                                    {expandedAnswers[card.id] && (
                                        <p className="mt-2 pl-3 sm:pl-5 text-sm sm:text-base text-gray-700 whitespace-pre-wrap">
                                            {card.answer}
                                        </p>
                                    )}
                                </div>
                                {card.rating && (
                                    <div className="mt-2 text-xs text-gray-500">
                                        Status: {card.rating}
                                    </div>
                                )}
                            </div>
                        ))
                    ) : !topicId ? (
                        <div className="text-gray-500 text-center py-4">
                            No topic selected. Please select a topic to view flashcards.
                        </div>
                    ) : (
                        <div className="text-gray-500 text-center py-4">
                            No flashcards available for this topic.
                        </div>
                    )}
                </div>
            )}
        </div>
    );
}; 