"use client";

import { useState, useEffect } from "react";
import { MdKeyboardArrowDown, MdKeyboardArrowUp, MdSchool, MdQuiz, MdOutlineFlashOn } from "react-icons/md";
import { supabase } from "../../utils/supabase/client";
import { useRouter } from "next/navigation";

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

    useEffect(() => {
        if (examId || topicId) {
            fetchQuestions();
        }
    }, [examId, topicId]);

    useEffect(() => {
        if (onCountUpdate) {
            onCountUpdate(questions.length);
        }
    }, [questions, onCountUpdate]);

    const fetchQuestions = async () => {
        try {
            setLoading(true);
            
            // If topicId is directly provided, use it directly
            if (topicId) {
                // Fetch lessons with practice questions for this topic
                const { data: lessonsData, error: lessonsError } = await supabase
                    .from('lessons')
                    .select('id, title, topic_id, practice_question')
                    .eq('topic_id', topicId)
                    .not('practice_question', 'is', null);
                    
                if (lessonsError) {
                    throw lessonsError;
                }
                
                console.log('Lessons data from topic:', lessonsData);
                
                // Get the topic title
                const { data: topicData } = await supabase
                    .from('topics')
                    .select('title')
                    .eq('id', topicId)
                    .single();
                
                const topicTitle = topicData?.title || 'Unknown Topic';
                
                // Process practice questions from each lesson
                let allQuestions = [];
                
                lessonsData.forEach(lesson => {
                    // Check if practice_question contains questions array
                    if (lesson.practice_question && lesson.practice_question.questions) {
                        // Map each question to the expected format
                        const lessonQuestions = lesson.practice_question.questions.map(q => ({
                            id: q.id || `${lesson.id}-${Math.random().toString(36).substr(2, 9)}`,
                            lessonTitle: `${lesson.title} (${topicTitle})`,
                            question: q.question,
                            answer: q.answer
                        }));
                        
                        allQuestions = [...allQuestions, ...lessonQuestions];
                    }
                });
                
                console.log('Processed questions from topic:', allQuestions);
                setQuestions(allQuestions);
                setLoading(false);
                return;
            }
            
            // If we're using examId, use the existing implementation
            if (examId) {
                // Fetch topics where the exam_list jsonb array contains the examId
                console.log('Searching for examId:', examId);
                
                const { data: topicsData, error: topicsError } = await supabase
                    .from('topics')
                    .select('id, title, exam_list')
                    .filter('exam_list', 'cs', JSON.stringify([{id: examId}]))
                
                if (topicsError) {
                    throw topicsError;
                }
                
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
                    
                if (lessonsError) {
                    throw lessonsError;
                }
                
                console.log('Lessons data:', lessonsData);
                
                // Process practice questions from each lesson
                let allQuestions = [];
                
                lessonsData.forEach(lesson => {
                    // Find the parent topic for this lesson
                    const parentTopic = topicsData.find(topic => topic.id === lesson.topic_id);
                    const topicTitle = parentTopic ? parentTopic.title : 'Unknown Topic';
                    
                    // Check if practice_question contains questions array
                    if (lesson.practice_question && lesson.practice_question.questions) {
                        // Map each question to the expected format
                        const lessonQuestions = lesson.practice_question.questions.map(q => ({
                            id: q.id || `${lesson.id}-${Math.random().toString(36).substr(2, 9)}`,
                            lessonTitle: `${lesson.title} (${topicTitle})`,
                            question: q.question,
                            answer: q.answer
                        }));
                        
                        allQuestions = [...allQuestions, ...lessonQuestions];
                    }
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
        // Store questions data in localStorage to retrieve on the flashcards page
        try {
            localStorage.setItem('practice_questions', JSON.stringify(questions));
            // Update to include topicId in the URL if it's available
            const queryParams = topicId 
                ? `mode=${mode}&topic_id=${topicId}&source=practice`
                : `mode=${mode}&exam_id=${examId}&source=practice`;
            router.push(`/flashcards?${queryParams}`);
        } catch (err) {
            console.error("Error storing practice questions:", err);
            // Fallback: Pass limited data through URL parameters
            const idParam = topicId ? `topic_id=${topicId}` : `exam_id=${examId}`;
            router.push(`/flashcards?mode=${mode}&${idParam}`);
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
                            {/* Add mode selection for always expanded view */}
                            {alwaysExpanded && questions.length > 0 && (
                                <div className="flex flex-wrap gap-2 w-full sm:w-auto justify-start mb-4">
                                    <button
                                        onClick={() => navigateToFlashcardMode("flashcards")}
                                        className="text-sm px-3 py-1.5 bg-white border border-gray-300 rounded-md 
                                    hover:bg-gray-50 transition-colors duration-200 flex-grow sm:flex-grow-0"
                                    >
                                        <span>Flashcards</span>
                                    </button>
                                    <button
                                        onClick={() => navigateToFlashcardMode("test")}
                                        className="text-sm px-3  py-1.5 bg-white border border-gray-300 rounded-md 
                                    hover:bg-gray-50 transition-colors duration-200 flex-grow sm:flex-grow-0"
                                    >
                                        <span>Test Mode</span>
                                    </button>

                                </div>
                            )}
                            
                            {questions.map((q) => (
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