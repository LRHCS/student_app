"use client";

import { useState, useEffect } from "react";
import KanbanBoard from "./Kanban/KanbanBoard";
import PomodoroTimer from "./PomodoroTimer";
import Link from "next/link";
import { useTimerContext } from "../contexts/TimerContext";
import Header from "./Header";
import { supabase } from "../utils/supabase/client";
import { FaBook, FaClipboardCheck, FaGraduationCap, FaChevronDown, FaChevronRight } from "react-icons/fa";
import { IoMdFlashlight } from "react-icons/io";
import { MdMergeType } from "react-icons/md";

const ClientLearningSession = ({ initialData }) => {
    const [sessionStarted, setSessionStarted] = useState(false);
    const [data] = useState(initialData);
    const [activeTab, setActiveTab] = useState("lessons");
    const [todayLessons, setTodayLessons] = useState([]);
    const [flashcardLessons, setFlashcardLessons] = useState([]);
    const [groupedFlashcardLessons, setGroupedFlashcardLessons] = useState({});
    const [expandedCourses, setExpandedCourses] = useState({});
    const [selectedLessons, setSelectedLessons] = useState([]);
    const [isLoading, setIsLoading] = useState(true);
    const timerContext = useTimerContext();
    const isTimerRunning = timerContext?.isActive || false;

    const handleTimerStart = () => {
        setSessionStarted(true);
    };

    // Fetch today's lessons
    useEffect(() => {
        const fetchTodayLessons = async () => {
            setIsLoading(true);
            try {
                // Get the current date
                const today = new Date();
                
                // Get Monday of current week
                const monday = new Date(today);
                monday.setDate(today.getDate() - today.getDay() + (today.getDay() === 0 ? -6 : 1));
                monday.setHours(0, 0, 0, 0);
                
                // Get Sunday of current week
                const sunday = new Date(monday);
                sunday.setDate(monday.getDate() + 6);
                sunday.setHours(23, 59, 59, 999);
                
                // Convert to ISO strings for Supabase query
                const weekStart = monday.toISOString();
                const weekEnd = sunday.toISOString();
                
                const { data: lessonsData, error } = await supabase
                    .from("lessons")
                    .select("*, topics(title, courses(title))")
                    .gte('created_at', weekStart)
                    .lte('created_at', weekEnd);
                
                if (error) throw error;
                
                // Process the lessons to include course and topic info
                const processedLessons = lessonsData.map(lesson => ({
                    ...lesson,
                    topic_name: lesson.topics?.title || "Unknown Topic",
                    course_name: lesson.topics?.courses?.title || "Unknown Course",
                    type: "lesson"
                }));
                
                setTodayLessons(processedLessons);
            } catch (error) {
                console.error("Error fetching this week's lessons:", error);
            } finally {
                setIsLoading(false);
            }
        };

        fetchTodayLessons();
    }, []);

    // Fetch lessons with flashcards
    useEffect(() => {
        const fetchFlashcardLessons = async () => {
            try {
                const { data: lessonsData, error } = await supabase
                    .from("lessons")
                    .select("id, title, topics(title, courses(title)), practice_question, exam_id, exams(title)")
                    .not('practice_question', 'is', null);
                
                if (error) throw error;
                
                // Filter lessons that actually have questions in their practice_question
                const lessonsWithFlashcards = lessonsData.filter(
                    lesson => lesson.practice_question?.questions?.length > 0
                ).map(lesson => ({
                    ...lesson,
                    topic_name: lesson.topics?.title || "Unknown Topic",
                    course_name: lesson.topics?.courses?.title || "Unknown Course",
                    exam_name: lesson.exams?.title || "No Exam",
                    questionCount: lesson.practice_question?.questions?.length || 0
                }));
                
                setFlashcardLessons(lessonsWithFlashcards);
                
                // Group lessons by course and then by exam
                const grouped = {};
                lessonsWithFlashcards.forEach(lesson => {
                    const courseName = lesson.course_name;
                    const examName = lesson.exam_name;
                    
                    if (!grouped[courseName]) {
                        grouped[courseName] = {};
                    }
                    
                    if (!grouped[courseName][examName]) {
                        grouped[courseName][examName] = [];
                    }
                    
                    grouped[courseName][examName].push(lesson);
                });
                
                setGroupedFlashcardLessons(grouped);
                
                // Initialize expanded state for all courses
                const initialExpandedState = {};
                Object.keys(grouped).forEach(course => {
                    initialExpandedState[course] = true;
                });
                setExpandedCourses(initialExpandedState);
                
            } catch (error) {
                console.error("Error fetching flashcard lessons:", error);
            }
        };

        fetchFlashcardLessons();
    }, []);

    // Toggle course expansion
    const toggleCourseExpansion = (courseName) => {
        setExpandedCourses(prev => ({
            ...prev,
            [courseName]: !prev[courseName]
        }));
    };

    // Toggle lesson selection for merged flashcards
    const toggleLessonSelection = (lessonId) => {
        setSelectedLessons(prev => {
            if (prev.includes(lessonId)) {
                return prev.filter(id => id !== lessonId);
            } else {
                return [...prev, lessonId];
            }
        });
    };

    // Generate URL for merged flashcards
    const getMergedFlashcardsUrl = (mode = "normal") => {
        if (selectedLessons.length === 0) return "/flashcards";
        return `/flashcards?lessons=${selectedLessons.join(",")}&mode=${mode}`;
    };

    return (
        <div className="p-4">
            <div className="absolute top-4 left-4">
                <Link href={"../"} className="font-bold hover:underline h-12 w-12">
                    Dashboard
                </Link>
                <span> / </span>
            </div>
            <Header />

            {/* Inline Pomodoro Timer at the top */}
            <div className="mt-16 mb-6">
                <PomodoroTimer 
                    initiallyMinimized={false}
                    inline={true}
                    onStart={handleTimerStart}
                />
            </div>

            {/* Tabs Navigation */}
            <div className="flex border-b mb-4 justify-center">
                <button
                    className={`px-4 py-2 flex items-center space-x-2 ${
                        activeTab === "lessons" 
                            ? "border-b-2 border-blue-500 text-blue-600 font-medium" 
                            : "text-gray-600 hover:text-blue-500"
                    }`}
                    onClick={() => setActiveTab("lessons")}
                >
                    <FaBook />
                    <span>This Week's Lessons ({todayLessons.length})</span>
                </button>
                <button
                    className={`px-4 py-2 flex items-center space-x-2 ${
                        activeTab === "tasks" 
                            ? "border-b-2 border-blue-500 text-blue-600 font-medium" 
                            : "text-gray-600 hover:text-blue-500"
                    }`}
                    onClick={() => setActiveTab("tasks")}
                >
                    <FaClipboardCheck />
                    <span>Assignments & Exams</span>
                </button>
                <button
                    className={`px-4 py-2 flex items-center space-x-2 ${
                        activeTab === "flashcards" 
                            ? "border-b-2 border-blue-500 text-blue-600 font-medium" 
                            : "text-gray-600 hover:text-blue-500"
                    }`}
                    onClick={() => setActiveTab("flashcards")}
                >
                    <IoMdFlashlight />
                    <span>Flashcards</span>
                </button>
            </div>

            {/* Tab Content */}
            <div className="rounded-lg h-full">
                {/* This Week's Lessons Tab */}
                {activeTab === "lessons" && (
                    <div>
                        <h2 className="text-xl font-semibold mb-4">This Week's Lessons (Complete your lessons notes)</h2>
                        {isLoading ? (
                            <div className="flex justify-center py-8">
                                <div className="animate-spin rounded-full h-12 w-12 border-t-2 border-b-2 border-blue-500"></div>
                            </div>
                        ) : todayLessons.length > 0 ? (
                            <div>
                                <KanbanBoard 
                                    data={{ lessons: todayLessons }} 
                                    mode="lessons"
                                />
                            </div>
                        ) : (
                            <div className="text-center py-8 text-gray-500">
                                <p>No lessons created this week.</p>
                            </div>
                        )}
                    </div>
                )}

                {/* Assignments & Exams Tab */}
                {activeTab === "tasks" && (
                    <div>
                        <h2 className="text-xl font-semibold mb-4">Assignments & Exams</h2>
                        <KanbanBoard data={data} mode="tasks" />
                    </div>
                )}

                {/* Flashcards Tab */}
                {activeTab === "flashcards" && (
                    <div>
                        <h2 className="text-xl font-semibold mb-4">Flashcards</h2>
                        
                        {/* Flashcard Modes */}
                        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-6">
                            <Link 
                                href={getMergedFlashcardsUrl("normal")}
                                className={`flex flex-col items-center justify-center p-6 bg-white rounded-lg shadow-md border hover:shadow-lg transition ${
                                    selectedLessons.length === 0 ? "opacity-50 cursor-not-allowed" : ""
                                }`}
                                onClick={e => {
                                    if (selectedLessons.length === 0) e.preventDefault();
                                }}
                            >
                                <IoMdFlashlight className="text-3xl mb-2 text-blue-500" />
                                <h3 className="font-medium">Normal Mode</h3>
                                <p className="text-sm text-gray-500 text-center mt-1">
                                    Review flashcards at your own pace
                                </p>
                            </Link>
                            
                            <Link 
                                href={getMergedFlashcardsUrl("learning")}
                                className={`flex flex-col items-center justify-center p-6 bg-white rounded-lg shadow-md border hover:shadow-lg transition ${
                                    selectedLessons.length === 0 ? "opacity-50 cursor-not-allowed" : ""
                                }`}
                                onClick={e => {
                                    if (selectedLessons.length === 0) e.preventDefault();
                                }}
                            >
                                <FaGraduationCap className="text-3xl mb-2 text-green-500" />
                                <h3 className="font-medium">Learning Mode</h3>
                                <p className="text-sm text-gray-500 text-center mt-1">
                                    Space-repetition based learning
                                </p>
                            </Link>
                            
                            <Link 
                                href={getMergedFlashcardsUrl("test")}
                                className={`flex flex-col items-center justify-center p-6 bg-white rounded-lg shadow-md border hover:shadow-lg transition ${
                                    selectedLessons.length === 0 ? "opacity-50 cursor-not-allowed" : ""
                                }`}
                                onClick={e => {
                                    if (selectedLessons.length === 0) e.preventDefault();
                                }}
                            >
                                <FaClipboardCheck className="text-3xl mb-2 text-purple-500" />
                                <h3 className="font-medium">Test Mode</h3>
                                <p className="text-sm text-gray-500 text-center mt-1">
                                    Test your knowledge
                                </p>
                            </Link>
                        </div>

                        {/* Merge Flashcards Section */}
                        <div className="bg-white p-4 rounded-lg shadow-md border mb-6 ">
                            <div className="flex items-center mb-4">
                                <MdMergeType className="text-2xl mr-2 text-blue-500" />
                                <h3 className="text-lg font-medium">Merge & Learn</h3>
                            </div>
                            <p className="text-gray-600 mb-4">
                                Select multiple lessons to merge their flashcards and learn them together.
                            </p>
                            
                            <div className="overflow-y-auto">
                                {Object.keys(groupedFlashcardLessons).length > 0 ? (
                                    <div className="space-y-4">
                                        {Object.entries(groupedFlashcardLessons).map(([courseName, exams]) => (
                                            <div key={courseName} className="border rounded-md overflow-hidden">
                                                {/* Course Header - Clickable to expand/collapse */}
                                                <div 
                                                    className="bg-gray-100 p-3 flex items-center justify-between cursor-pointer hover:bg-gray-200"
                                                    onClick={() => toggleCourseExpansion(courseName)}
                                                >
                                                    <div className="font-medium flex items-center">
                                                        {expandedCourses[courseName] ? 
                                                            <FaChevronDown className="mr-2 text-blue-500" /> : 
                                                            <FaChevronRight className="mr-2 text-blue-500" />
                                                        }
                                                        {courseName}
                                                    </div>
                                                    <div className="text-sm text-gray-500">
                                                        {Object.values(exams).flat().length} lessons
                                                    </div>
                                                </div>
                                                
                                                {/* Course Content - Exams and their lessons */}
                                                {expandedCourses[courseName] && (
                                                    <div className="divide-y">
                                                        {Object.entries(exams).map(([examName, lessons]) => (
                                                            <div key={`${courseName}-${examName}`} className="p-2">
                                                                {/* Exam Header */}
                                                                <div className="px-2 py-1 mb-2">
                                                                    <div className="font-medium text-sm text-gray-700">
                                                                        {examName}
                                                                    </div>
                                                                </div>
                                                                
                                                                {/* Lessons under this exam */}
                                                                <div className="space-y-2 pl-4">
                                                                    {lessons.map(lesson => (
                                                                        <div 
                                                                            key={lesson.id}
                                                                            className={`p-3 border rounded-md flex items-center justify-between cursor-pointer transition ${
                                                                                selectedLessons.includes(lesson.id) 
                                                                                    ? "bg-blue-50 border-blue-300" 
                                                                                    : "bg-white hover:bg-gray-50"
                                                                            }`}
                                                                            onClick={() => toggleLessonSelection(lesson.id)}
                                                                        >
                                                                            <div>
                                                                                <div className="font-medium">{lesson.title}</div>
                                                                                <div className="text-xs text-gray-500">
                                                                                    {lesson.topic_name}
                                                                                </div>
                                                                            </div>
                                                                            <div className="flex items-center">
                                                                                <span className="text-gray-500 text-sm mr-2">
                                                                                    {lesson.questionCount} cards
                                                                                </span>
                                                                                <input 
                                                                                    type="checkbox" 
                                                                                    checked={selectedLessons.includes(lesson.id)}
                                                                                    onChange={() => {}} // Controlled component
                                                                                    className="h-5 w-5 text-blue-600 rounded"
                                                                                />
                                                                            </div>
                                                                        </div>
                                                                    ))}
                                                                </div>
                                                            </div>
                                                        ))}
                                                    </div>
                                                )}
                                            </div>
                                        ))}
                                    </div>
                                ) : (
                                    <div className="text-center py-4 text-gray-500">
                                        <p>No lessons with flashcards found.</p>
                                    </div>
                                )}
                            </div>
                            
                            <div className="mt-4 flex justify-between items-center">
                                <div className="text-sm">
                                    <span className="font-medium">{selectedLessons.length}</span> lessons selected
                                </div>
                                <div className="space-x-2">
                                    <button 
                                        className="px-3 py-1 text-gray-600 border rounded hover:bg-gray-50"
                                        onClick={() => setSelectedLessons([])}
                                    >
                                        Clear
                                    </button>
                                    <Link 
                                        href={getMergedFlashcardsUrl()}
                                        className={`px-3 py-1 bg-blue-500 text-white rounded hover:bg-blue-600 inline-block ${
                                            selectedLessons.length === 0 ? "opacity-50 cursor-not-allowed" : ""
                                        }`}
                                        onClick={e => {
                                            if (selectedLessons.length === 0) e.preventDefault();
                                        }}
                                    >
                                        Start Learning
                                    </Link>
                                </div>
                            </div>
                        </div>
                    </div>
                )}
            </div>
        </div>
    );
};

export default ClientLearningSession; 