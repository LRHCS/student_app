"use client";

import { useState, useEffect } from "react";
import { supabase } from "../../../../utils/supabase/client";
import { MdKeyboardArrowUp, MdKeyboardArrowDown, MdSort } from "react-icons/md";
import Link from "next/link";
import { toast } from "react-hot-toast";

export default function FlashcardsList({ topicId, alwaysExpanded = false, onCountUpdate = null }) {
    const [isExpanded, setIsExpanded] = useState(false);
    const [flashcards, setFlashcards] = useState([]);
    const [expandedAnswers, setExpandedAnswers] = useState({});
    const [loading, setLoading] = useState(true);
    const [dueCardsCount, setDueCardsCount] = useState(0);
    const [error, setError] = useState(null);
    const [examIds, setExamIds] = useState([]);
    const [sortBy, setSortBy] = useState('default');
    const [exams, setExams] = useState([]);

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
            // Get exams from topic_exams junction table
            const { data: topicExams, error: topicExamsError } = await supabase
                .from('topic_exams')
                .select(`
                    exam:exam_id (
                        id,
                        title,
                        flashcards
                    )
                `)
                .eq('topic_id', topicId);
                
            if (topicExamsError) {
                throw topicExamsError;
            }
            
            if (!topicExams || topicExams.length === 0) {
                // No exams found for this topic
                setFlashcards([]);
                return;
            }
            
            // Combine flashcards from all exams
            const allFlashcards = [];
            topicExams.forEach(te => {
                const exam = te.exam;
                if (exam.flashcards?.questions && Array.isArray(exam.flashcards.questions)) {
                    allFlashcards.push(...exam.flashcards.questions.map(q => ({
                        ...q,
                        examTitle: exam.title,
                        examId: exam.id,
                        nextReview: q.nextReview ? new Date(q.nextReview) : new Date()
                    })));
                }
            });
            
            setFlashcards(allFlashcards);
            
            // Store exam IDs for later use with View All and Learning Mode
            setExamIds(topicExams.map(te => te.exam.id));
            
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

    const fetchExams = async () => {
        try {
            // Fetch exams associated with this topic through topic_exams
            const { data: topicExams, error: topicExamsError } = await supabase
                .from('topic_exams')
                .select(`
                    exam:exam_id (
                        id,
                        title,
                        flashcards
                    )
                `)
                .eq('topic_id', topicId);

            if (topicExamsError) throw topicExamsError;

            // Transform the data to match the expected format
            const exams = topicExams
                .map(te => te.exam)
                .filter(exam => exam.flashcards?.questions?.length > 0);

            setExamIds(exams.map(exam => exam.id));
            setLoading(false);

        } catch (error) {
            console.error('Error fetching exams:', error);
            toast.error('Failed to fetch exams');
            setLoading(false);
        }
    };

    useEffect(() => {
        fetchExams();
    }, [topicId]);

    // Function to format date in a readable way with days
    const formatDate = (date) => {
        if (!date) return { text: 'Not scheduled', color: 'bg-gray-100' };
        
        const now = new Date();
        const reviewDate = new Date(date);
        
        // If date is invalid
        if (isNaN(reviewDate.getTime())) return { text: 'Invalid date', color: 'bg-gray-100' };
        
        // Calculate difference in days
        const diffTime = reviewDate - now;
        const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));
        
        // If review is overdue
        if (diffDays < 0) {
            const overdueDays = Math.abs(diffDays);
            return { 
                text: `Overdue by ${overdueDays} day${overdueDays !== 1 ? 's' : ''}`, 
                color: 'bg-red-100'
            };
        }
        
        // If review is today
        if (diffDays === 0) {
            return { 
                text: `Today at ${reviewDate.toLocaleTimeString([], {hour: '2-digit', minute:'2-digit'})}`,
                color: 'bg-green-100'
            };
        }
        
        // If review is tomorrow
        if (diffDays === 1) {
            return { 
                text: `Tomorrow at ${reviewDate.toLocaleTimeString([], {hour: '2-digit', minute:'2-digit'})}`,
                color: 'bg-blue-50'
            };
        }
        
        // If review is within a week
        if (diffDays <= 7) {
            return { 
                text: `In ${diffDays} days`, 
                color: 'bg-blue-50'
            };
        }
        
        // If review is within a month
        if (diffDays <= 30) {
            return { 
                text: `In ${diffDays} days`, 
                color: 'bg-indigo-50' 
            };
        }
        
        // Otherwise show in months
        const months = Math.floor(diffDays / 30);
        return { 
            text: `In ${months} month${months !== 1 ? 's' : ''}`, 
            color: 'bg-purple-50' 
        };
    };
    
    // Function to sort the flashcards
    const getSortedFlashcards = () => {
        if (sortBy === 'default' || flashcards.length === 0) {
            return flashcards;
        }
        
        const sorted = [...flashcards];
        
        if (sortBy === 'reviewTime') {
            return sorted.sort((a, b) => {
                const dateA = a.nextReview ? new Date(a.nextReview) : new Date();
                const dateB = b.nextReview ? new Date(b.nextReview) : new Date();
                return dateA - dateB;
            });
        }
        
        if (sortBy === 'reviewTimeDesc') {
            return sorted.sort((a, b) => {
                const dateA = a.nextReview ? new Date(a.nextReview) : new Date();
                const dateB = b.nextReview ? new Date(b.nextReview) : new Date();
                return dateB - dateA;
            });
        }
        
        return flashcards;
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
                                href={`/flashcards?topic_id=${topicId}&exam_ids=${examIds.join(',')}&mode=flashcards`}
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
                                href={`/flashcards?topic_id=${topicId}&exam_ids=${examIds.join(',')}&mode=flashcards`}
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
                        <>
                            {/* Sorting options */}
                            <div className="flex items-center justify-between mb-4">
                                <div className="flex items-center gap-2 mb-4">
                                    <label htmlFor="sort-select" className="text-sm text-gray-600">Sort by:</label>
                                    <select 
                                        id="sort-select"
                                        className="text-sm border border-gray-300 rounded-md px-2 py-1 focus:ring-blue-500 focus:border-blue-500"
                                        value={sortBy}
                                        onChange={(e) => setSortBy(e.target.value)}
                                    >
                                        <option value="default">Default</option>
                                        <option value="reviewTime">Next review (ascending)</option>
                                        <option value="reviewTimeDesc">Next review (descending)</option>
                                    </select>
                                </div>
                            </div>
                        
                            {/* Flashcards list */}
                            {getSortedFlashcards().map((card) => (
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
                                    <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-xs text-gray-500">
                                        {card.rating && (
                                            <div>Status: {card.rating}</div>
                                        )}
                                        {card.nextReview && (
                                            <div className="flex items-center">
                                                <span>Next review:</span>
                                                {(() => {
                                                    const { text, color } = formatDate(card.nextReview);
                                                    return (
                                                        <span className={`ml-1 px-2 py-0.5 rounded-full ${color} ${text.includes('Overdue') ? 'text-red-700 font-medium' : ''}`}>
                                                            {text}
                                                        </span>
                                                    );
                                                })()}
                                            </div>
                                        )}
                                    </div>
                                </div>
                            ))}
                        </>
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