"use client";

import { useState, useEffect } from "react";
import { MdKeyboardArrowDown, MdKeyboardArrowUp, MdSchool, MdQuiz, MdOutlineFlashOn } from "react-icons/md";
import { AiFillStar, AiOutlineStar } from "react-icons/ai";
import { supabase } from "../../utils/supabase/client";
import { useRouter } from "next/navigation";
import { validateQuestionFormat } from "../../utils/questionMigration";
import { toast } from "react-hot-toast";

export default function PracticeQuestionsList({ examId, topicId, alwaysExpanded = false, onCountUpdate = null }) {
    console.log('examId:', examId, 'topicId:', topicId);
    const [isExpanded, setIsExpanded] = useState(false);
    const [questions, setQuestions] = useState([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState(null);
    const [expandedAnswers, setExpandedAnswers] = useState({});
    const [dueCardsCount, setDueCardsCount] = useState(0);
    const router = useRouter();
    
    // Remove flashcard mode state since we'll navigate to another page
    // const [flashcardMode, setFlashcardMode] = useState(null);
    // const [flashcards, setFlashcards] = useState([]);

    // Add function to calculate due cards count
    const calculateDueCount = (questions) => {
        const now = new Date();
        return questions.filter(q => {
            // Count cards that are:
            // 1. New
            if (!q.state || q.state === "new") return true; 
            
            // 2. Have a review date that's due
            if (q.nextReview) {
                const reviewDate = new Date(q.nextReview);
                return reviewDate <= now;
            }
            
            return false;
        }).length;
    };

    useEffect(() => {
        if (examId || topicId) {
            fetchQuestions();
        }
    }, [examId, topicId]);

    useEffect(() => {
        // Update due cards count whenever questions change
        if (!loading && questions.length > 0) {
            const dueCount = calculateDueCount(questions);
            setDueCardsCount(dueCount);
            
            // If onCountUpdate is provided, pass both total count and due count
            if (onCountUpdate) {
                onCountUpdate(questions.length, dueCount);
            }
        }
    }, [questions, loading]);

    const processQuestions = (lesson, topicTitle) => {
        if (!lesson.practice_question?.questions) return [];
        
        return lesson.practice_question.questions.map(q => {
            const validatedQuestion = validateQuestionFormat(q);
            return {
                ...validatedQuestion,
                lessonTitle: `${lesson.title} (${topicTitle})`
            };
        });
    };

    const fetchQuestions = async () => {
        try {
            setLoading(true);
            
            if (topicId) {
                const { data: lessonsData, error: lessonsError } = await supabase
                    .from('lessons')
                    .select('id, title, topic_id, practice_question')
                    .eq('topic_id', topicId)
                    .not('practice_question', 'is', null);
                    
                if (lessonsError) throw lessonsError;
                
                const { data: topicData } = await supabase
                    .from('topics')
                    .select('title')
                    .eq('id', topicId)
                    .single();
                
                const topicTitle = topicData?.title || 'Unknown Topic';
                
                let allQuestions = [];
                lessonsData.forEach(lesson => {
                    const processedQuestions = processQuestions(lesson, topicTitle);
                    allQuestions = [...allQuestions, ...processedQuestions];
                });
                
                setQuestions(allQuestions);
                setLoading(false);
                return;
            }
            
            if (examId) {
                // Fetch topics where the exam_list jsonb array contains the examId
                console.log('Searching for examId:', examId);
                
                const { data: topicsData, error: topicsError } = await supabase
                    .from('topics')
                    .select('id, title, exam_list')
                    .filter('exam_list', 'cs', JSON.stringify([{id: examId}]));
                
                if (topicsError) throw topicsError;
                
                console.log('topics data:', topicsData);
                
                if (!topicsData || topicsData.length === 0) {
                    setQuestions([]);
                    return;
                }
                
                // Get all topic IDs
                const topicIds = topicsData.map(topic => topic.id);
                console.log('Topic IDs:', topicIds);
                
                // Fetch lessons with practice questions for these topics
                const { data: lessonsData, error: lessonsError } = await supabase
                    .from('lessons')
                    .select('id, title, topic_id, practice_question')
                    .in('topic_id', topicIds)
                    .not('practice_question', 'is', null);
                    
                if (lessonsError) throw lessonsError;
                
                console.log('Lessons data:', lessonsData);
                
                // Process practice questions from each lesson
                let allQuestions = [];
                
                lessonsData.forEach(lesson => {
                    // Find the parent topic for this lesson
                    const parentTopic = topicsData.find(topic => topic.id === lesson.topic_id);
                    const topicTitle = parentTopic ? parentTopic.title : 'Unknown Topic';
                    
                    const processedQuestions = processQuestions(lesson, topicTitle);
                    allQuestions = [...allQuestions, ...processedQuestions];
                });
                
                console.log('Processed questions:', allQuestions);
                setQuestions(allQuestions);
            }
        } catch (error) {
            console.error('Error fetching questions:', error);
            setError('Failed to load questions. Please try again later.');
        } finally {
            setLoading(false);
        }
    };

    // Navigate to flashcard page with the selected mode
    const navigateToFlashcardMode = (mode) => {
        // Update to include topicId in the URL if it's available
        const queryParams = topicId 
            ? `mode=${mode}&topic_id=${topicId}&source=practice`
            : `mode=${mode}&exam_id=${examId}&source=practice`;
        router.push(`/flashcards?${queryParams}`);
    };

    // Add helper function to determine question status and next review info
    const getQuestionStatusInfo = (question) => {
        if (!question.state || question.state === "new") {
            return {
                status: "New",
                statusColor: "bg-green-100 text-green-800",
                nextReview: null
            };
        }

        const now = new Date();
        const reviewDate = question.nextReview ? new Date(question.nextReview) : null;

        if (!reviewDate) {
            return {
                status: "Not Scheduled",
                statusColor: "bg-gray-100 text-gray-800",
                nextReview: null
            };
        }

        if (reviewDate < now) {
            const overdueDays = Math.ceil((now - reviewDate) / (1000 * 60 * 60 * 24));
            return {
                status: "Overdue",
                statusColor: "bg-red-100 text-red-800",
                nextReview: reviewDate,
                overdueDays
            };
        }

        const diffDays = Math.ceil((reviewDate - now) / (1000 * 60 * 60 * 24));
        
        if (question.state === "learning") {
            return {
                status: "Learning",
                statusColor: "bg-blue-100 text-blue-800",
                nextReview: reviewDate,
                diffDays
            };
        }

        if (question.state === "review") {
            return {
                status: "Review",
                statusColor: "bg-purple-100 text-purple-800",
                nextReview: reviewDate,
                diffDays
            };
        }

        if (question.state === "lapsed") {
            return {
                status: "Lapsed",
                statusColor: "bg-yellow-100 text-yellow-800",
                nextReview: reviewDate,
                diffDays
            };
        }

        return {
            status: "Scheduled",
            statusColor: "bg-gray-100 text-gray-800",
            nextReview: reviewDate,
            diffDays
        };
    };

    // Add function to format the next review date
    const formatNextReview = (date, overdueDays) => {
        if (!date) return "Not scheduled";
        
        const now = new Date();
        const diffDays = Math.ceil((date - now) / (1000 * 60 * 60 * 24));
        
        if (overdueDays) {
            return `Overdue by ${overdueDays} day${overdueDays !== 1 ? 's' : ''}`;
        }
        
        if (diffDays === 0) {
            return `Today at ${date.toLocaleTimeString([], {hour: '2-digit', minute:'2-digit'})}`;
        }
        
        if (diffDays === 1) {
            return `Tomorrow at ${date.toLocaleTimeString([], {hour: '2-digit', minute:'2-digit'})}`;
        }
        
        if (diffDays <= 7) {
            return `In ${diffDays} days`;
        }
        
        if (diffDays <= 30) {
            const weeks = Math.floor(diffDays / 7);
            return `In ${weeks} week${weeks !== 1 ? 's' : ''}`;
        }
        
        const months = Math.floor(diffDays / 30);
        return `In ${months} month${months !== 1 ? 's' : ''}`;
    };

    // Add function to toggle star status
    const toggleStarred = async (questionId, lessonId) => {
        try {
            // Get current questions from the lesson
            const { data: lesson, error: lessonError } = await supabase
                .from('lessons')
                .select('practice_question')
                .eq('id', lessonId)
                .single();
                
            if (lessonError) throw lessonError;
            
            if (lesson?.practice_question?.questions) {
                // Update the star status for the selected question
                const updatedQuestions = lesson.practice_question.questions.map(q => 
                    q.id === questionId 
                        ? { ...q, starred: !q.starred }
                        : q
                );
                
                // Generate current timestamp
                const now = new Date().toISOString();
                
                // Save to database
                const { error: updateError } = await supabase
                    .from('lessons')
                    .update({
                        practice_question: {
                            ...lesson.practice_question,
                            questions: updatedQuestions
                        },
                        updated_at: now
                    })
                    .eq('id', lessonId);
                    
                if (updateError) throw updateError;
                
                // Update local state
                setQuestions(questions.map(q => 
                    q.id === questionId 
                        ? { ...q, starred: !q.starred }
                        : q
                ));
                
                // Show success toast
                toast.success(
                    updatedQuestions.find(q => q.id === questionId)?.starred 
                        ? "Question starred!" 
                        : "Question unstarred",
                    { duration: 1500 }
                );
            }
        } catch (err) {
            console.error("Error toggling star status:", err);
            toast.error("Failed to update star status. Please try again.");
        }
    };

    // Add sorting options
    const [sortBy, setSortBy] = useState('default');

    // Modify the existing questions display to include sorting and star functionality
    const getSortedQuestions = () => {
        if (sortBy === 'default' || questions.length === 0) {
            return questions;
        }
        
        const sorted = [...questions];
        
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
        
        if (sortBy === 'starred') {
            return sorted.sort((a, b) => {
                if (a.starred && !b.starred) return -1;
                if (!a.starred && b.starred) return 1;
                return 0;
            });
        }
        
        return questions;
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
                    
                    {/* Add flashcard mode buttons */}
                    {questions.length > 0 && (
                        <div className="flex space-x-2 mt-2 sm:mt-0">
                            <button
                                onClick={() => navigateToFlashcardMode("learning")}
                                className="text-sm px-3 py-1.5 bg-white border border-gray-300 rounded-md 
                                    hover:bg-gray-50 transition-colors duration-200 flex-grow sm:flex-grow-0"
                                title="Study with spaced repetition"
                            >
                                <MdSchool size={16} />
                                <span className="hidden sm:inline">Study</span>
                            </button>
                            <button
                                onClick={() => navigateToFlashcardMode("test")}
                                className="text-sm px-3 py-1.5 bg-white border border-gray-300 rounded-md 
                                    hover:bg-gray-50 transition-colors duration-200 flex-grow sm:flex-grow-0"
                                title="Test your knowledge"
                            >
                                <MdQuiz size={16} />
                                <span className="hidden sm:inline">Test</span>
                            </button>
                            <button
                                onClick={() => navigateToFlashcardMode("flashcards")}
                                className="text-sm px-3 py-1.5 bg-white border border-gray-300 rounded-md 
                                    hover:bg-gray-50 transition-colors duration-200 flex-grow sm:flex-grow-0"
                                title="Review as flashcards"
                            >
                                <MdOutlineFlashOn size={16} />
                                <span className="hidden sm:inline">Cards</span>
                            </button>
                        </div>
                    )}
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
                        <>
                            <div className="flex flex-col gap-4 mb-4">


                                {/* Mode selection buttons */}
                                {alwaysExpanded && (
                                    <div className="flex flex-wrap gap-2">
                                        <button
                                            onClick={() => navigateToFlashcardMode("flashcards")}
                                            className="text-sm px-3 py-1.5 bg-white border border-gray-300 rounded-md hover:bg-gray-50 transition-colors duration-200 flex items-center gap-1"
                                        >
                                            
                                            <span>Flashcards</span>
                                        </button>
                                        <button
                                            onClick={() => navigateToFlashcardMode("learning")}
                                            className="text-sm px-3 py-1.5 bg-white border border-gray-300 rounded-md hover:bg-gray-50 transition-colors duration-200 flex items-center gap-1 relative"
                                        >
                                            
                                            <span>Learning Mode</span>
                                            <span className={`absolute -top-2 -right-2 ${dueCardsCount > 0 ? 'bg-blue-500' : 'bg-gray-400'} text-white text-xs rounded-full w-5 h-5 flex items-center justify-center`}>
                                                {dueCardsCount}
                                            </span>
                                        </button>
                                        <button
                                            onClick={() => navigateToFlashcardMode("test")}
                                            className="text-sm px-3 py-1.5 bg-white border border-gray-300 rounded-md hover:bg-gray-50 transition-colors duration-200 flex items-center gap-1"
                                        >
                                            
                                            <span>Test Mode</span>
                                        </button>
                                    </div>
                                )}
                            </div>
                                {/* Sorting options */}
                                <div className="flex items-center gap-2">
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
                                        <option value="starred">Starred first</option>
                                    </select>
                                </div>
                            {/* Questions list */}
                            {getSortedQuestions().map((q) => (
                                <div key={q.id} className="border rounded-lg p-3 sm:p-4 hover:shadow-md transition-shadow duration-200 mb-4">
                                    <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 mb-2">
                                        <div className="text-xs sm:text-sm text-gray-500">
                                            From: {q.lessonTitle}
                                        </div>
                                        <div className="flex items-center gap-2 text-xs sm:text-sm">
                                            {(() => {
                                                const { status, statusColor, nextReview, overdueDays } = getQuestionStatusInfo(q);
                                                return (
                                                    <>
                                                        <span className={`px-2 py-1 rounded-full ${statusColor}`}>
                                                            {status}
                                                        </span>
                                                        <span className="text-gray-600">
                                                            {nextReview ? formatNextReview(nextReview, overdueDays) : "Not scheduled"}
                                                        </span>
                                                    </>
                                                );
                                            })()}
                                        </div>
                                    </div>
                                    <div className="flex items-center gap-2">
                                        <button 
                                            className="text-yellow-400 hover:text-yellow-500 focus:outline-none"
                                            onClick={() => toggleStarred(q.id, q.sourceId)}
                                            title={q.starred ? "Unstar this question" : "Star this question"}
                                        >
                                            {q.starred ? <AiFillStar size={20} /> : <AiOutlineStar size={20} />}
                                        </button>
                                        <div className="font-medium mb-2 text-sm sm:text-base">{q.question}</div>
                                    </div>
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
                            ))}
                        </>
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