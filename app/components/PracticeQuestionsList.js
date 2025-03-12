import React, { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { FaChevronDown, FaChevronRight, FaQuestion, FaPlayCircle } from 'react-icons/fa';

const PracticeQuestionsList = ({ practiceQuestionLessons }) => {
    const router = useRouter();
    const [expandedCourses, setExpandedCourses] = useState({});
    const [expandedExams, setExpandedExams] = useState({});
    const [selectedLessons, setSelectedLessons] = useState([]);
    const [groupedQuestions, setGroupedQuestions] = useState({});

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
            
            grouped[courseName][examName].push(lesson);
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

    return (
        <div className="bg-white rounded-lg shadow-md p-4">
            {/* Header with start button */}
            <div className="flex justify-between items-center mb-4">
                <h3 className="text-lg font-semibold">Practice Questions</h3>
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
                                                    {lessons.map(lesson => (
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
                                                                <div className="text-sm text-gray-500 flex items-center mt-1">
                                                                    <FaQuestion className="mr-1 text-blue-500" size={12} />
                                                                    <span>{lesson.questionCount} questions</span>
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
