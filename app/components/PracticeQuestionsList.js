import React, { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { FaChevronDown, FaChevronRight, FaQuestion, FaPlayCircle, FaSort } from 'react-icons/fa';

const PracticeQuestionsList = ({ practiceQuestionLessons }) => {
    const router = useRouter();
    const [expandedCourses, setExpandedCourses] = useState({});
    const [expandedExams, setExpandedExams] = useState({});
    const [selectedLessons, setSelectedLessons] = useState([]);
    const [groupedQuestions, setGroupedQuestions] = useState({});
    const [sortBy, setSortBy] = useState('default');

    useEffect(() => {
        // Group lessons by course and then by exam
        const grouped = {};
        
        practiceQuestionLessons.forEach(lesson => {
            const courseName = lesson.course_name || 'Unknown Course';
            const examName = lesson.exam_name || 'No Exam';
            
            if (!grouped[courseName]) {
                grouped[courseName] = {};
            }
            
            if (!grouped[courseName][examName]) {
                grouped[courseName][examName] = [];
            }
            
            // Add next review time information if available
            const lessonWithReview = {
                ...lesson,
                nextReview: lesson.nextReview ? new Date(lesson.nextReview) : null
            };
            
            grouped[courseName][examName].push(lessonWithReview);
        });
        
        setGroupedQuestions(grouped);
    }, [practiceQuestionLessons]);

    const toggleCourseExpansion = (courseName) => {
        setExpandedCourses(prev => ({
            ...prev,
            [courseName]: !prev[courseName]
        }));
    };

    const toggleExamExpansion = (courseName, examName) => {
        const key = `${courseName}-${examName}`;
        setExpandedExams(prev => ({
            ...prev,
            [key]: !prev[key]
        }));
    };

    const toggleLessonSelection = (lessonId) => {
        setSelectedLessons(prev => {
            if (prev.includes(lessonId)) {
                return prev.filter(id => id !== lessonId);
            } else {
                return [...prev, lessonId];
            }
        });
    };

    const getMergedPracticeQuestionsUrl = (mode = "normal") => {
        const lessonIds = selectedLessons.join(',');
        return `/practice-questions?lessonIds=${lessonIds}&mode=${mode}`;
    };

    const startPracticeQuestions = () => {
        if (selectedLessons.length > 0) {
            router.push(getMergedPracticeQuestionsUrl());
        }
    };

    // Function to format date in a readable way with days
    const formatDate = (date) => {
        if (!date) return { text: 'Not scheduled', color: 'bg-gray-100' };
        
        const now = new Date();
        const reviewDate = new Date(date);
        
        // If date is invalid
        if (isNaN(reviewDate.getTime())) return { text: 'Not scheduled', color: 'bg-gray-100' };
        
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

    // Function to sort lessons in an exam group
    const getSortedLessons = (lessons) => {
        if (sortBy === 'default' || !lessons || lessons.length === 0) {
            return lessons;
        }
        
        const sorted = [...lessons];
        
        if (sortBy === 'reviewTime') {
            return sorted.sort((a, b) => {
                const dateA = a.nextReview ? new Date(a.nextReview) : new Date(8640000000000000); // Far future for null dates
                const dateB = b.nextReview ? new Date(b.nextReview) : new Date(8640000000000000);
                return dateA - dateB;
            });
        }
        
        if (sortBy === 'reviewTimeDesc') {
            return sorted.sort((a, b) => {
                const dateA = a.nextReview ? new Date(a.nextReview) : new Date(8640000000000000);
                const dateB = b.nextReview ? new Date(b.nextReview) : new Date(8640000000000000);
                return dateB - dateA;
            });
        }
        
        if (sortBy === 'title') {
            return sorted.sort((a, b) => a.title.localeCompare(b.title));
        }
        
        return lessons;
    };

    return (
        <div className="bg-white rounded-lg shadow-md p-4">
            {/* Header with start and sort button */}
            <div className="flex justify-between items-center mb-4">
                <h3 className="text-lg font-semibold">Practice Questions</h3>
                <div className="flex items-center gap-3 ">
                    <div className="flex items-center mb-4">
                        <label htmlFor="sort-select" className="text-sm text-gray-600 mr-2">Sort:</label>
                        <select 
                            id="sort-select"
                            className="text-sm border border-gray-300 rounded-md px-2 py-1 focus:ring-blue-500 focus:border-blue-500"
                            value={sortBy}
                            onChange={(e) => setSortBy(e.target.value)}
                        >
                            <option value="default">Default</option>
                            <option value="title">By title</option>
                            <option value="reviewTime">Next review (ascending)</option>
                            <option value="reviewTimeDesc">Next review (descending)</option>
                        </select>
                    </div>
                    <button
                        onClick={startPracticeQuestions}
                        disabled={selectedLessons.length === 0}
                        className={`px-4 py-2 rounded-md text-white flex items-center ${
                            selectedLessons.length > 0 
                                ? 'bg-blue-600 hover:bg-blue-700' 
                                : 'bg-gray-400 cursor-not-allowed'
                        }`}
                    >
                        <FaPlayCircle className="mr-2" />
                        Start Practice
                    </button>
                </div>
            </div>

            {/* Selected count */}
            {selectedLessons.length > 0 && (
                <div className="mb-4 text-sm text-blue-600">
                    {selectedLessons.length} lesson{selectedLessons.length !== 1 ? 's' : ''} selected
                </div>
            )}

            {/* Course and exam list */}
            <div className="space-y-4">
                {Object.keys(groupedQuestions).length > 0 ? (
                    Object.entries(groupedQuestions).map(([courseName, exams]) => (
                        <div key={courseName} className="border rounded-lg overflow-hidden">
                            {/* Course header */}
                            <div 
                                className="flex items-center justify-between p-3 bg-gray-50 cursor-pointer"
                                onClick={() => toggleCourseExpansion(courseName)}
                            >
                                <div className="flex items-center">
                                    {expandedCourses[courseName] ? (
                                        <FaChevronDown className="mr-2 text-gray-500" />
                                    ) : (
                                        <FaChevronRight className="mr-2 text-gray-500" />
                                    )}
                                    <span className="font-medium">{courseName}</span>
                                </div>
                                <span className="text-sm text-gray-500">
                                    {Object.values(exams).flat().length} lessons
                                </span>
                            </div>

                            {/* Exams within course */}
                            {expandedCourses[courseName] && (
                                <div className="p-2">
                                    {Object.entries(exams).map(([examName, lessons]) => (
                                        <div key={`${courseName}-${examName}`} className="ml-4 mb-2 border rounded-lg overflow-hidden">
                                            {/* Exam header */}
                                            <div 
                                                className="flex items-center justify-between p-2 bg-gray-50 cursor-pointer"
                                                onClick={() => toggleExamExpansion(courseName, examName)}
                                            >
                                                <div className="flex items-center">
                                                    {expandedExams[`${courseName}-${examName}`] ? (
                                                        <FaChevronDown className="mr-2 text-gray-500" />
                                                    ) : (
                                                        <FaChevronRight className="mr-2 text-gray-500" />
                                                    )}
                                                    <span>{examName}</span>
                                                </div>
                                                <span className="text-sm text-gray-500">
                                                    {lessons.length} lessons
                                                </span>
                                            </div>

                                            {/* Lessons within exam */}
                                            {expandedExams[`${courseName}-${examName}`] && (
                                                <div className="p-2">
                                                    {getSortedLessons(lessons).map(lesson => (
                                                        <div 
                                                            key={lesson.id}
                                                            className={`p-2 mb-1 rounded-md cursor-pointer flex items-center ${
                                                                selectedLessons.includes(lesson.id) 
                                                                    ? 'bg-blue-50 border border-blue-200' 
                                                                    : 'hover:bg-gray-50'
                                                            }`}
                                                            onClick={() => toggleLessonSelection(lesson.id)}
                                                        >
                                                            <div className="flex-1">
                                                                <div className="flex items-center">
                                                                    {selectedLessons.includes(lesson.id) && (
                                                                        <FaPlayCircle className="mr-2 text-blue-500" />
                                                                    )}
                                                                    <span>{lesson.title}</span>
                                                                </div>
                                                                <div className="text-sm text-gray-500 flex flex-wrap items-center gap-x-3 mt-1">
                                                                    <div className="flex items-center">
                                                                        <FaQuestion className="mr-1 text-blue-500" size={12} />
                                                                        <span>{lesson.questionCount} questions</span>
                                                                    </div>
                                                                    {lesson.nextReview && (
                                                                        <div className="flex items-center">
                                                                            <span>Next review:</span>
                                                                            {(() => {
                                                                                const { text, color } = formatDate(lesson.nextReview);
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
                                                        </div>
                                                    ))}
                                                </div>
                                            )}
                                        </div>
                                    ))}
                                </div>
                            )}
                        </div>
                    ))
                ) : (
                    <div className="text-center py-8 text-gray-500">
                        <p>No practice questions found.</p>
                    </div>
                )}
            </div>
        </div>
    );
};

export default PracticeQuestionsList;
