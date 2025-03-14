"use client";

import { useState, useEffect } from "react";
import KanbanBoard from "./Kanban/KanbanBoard";
import PomodoroTimer from "./Pomodoro/PomodoroTimer";
import Link from "next/link";
import { useTimerContext } from "../contexts/TimerContext";
import Header from "./Header";
import { supabase } from "../utils/supabase/client";
import { FaBook, FaClipboardCheck, FaGraduationCap, FaChevronDown, FaChevronRight, FaBars, FaPlayCircle, FaQuestion } from "react-icons/fa";
import { IoMdFlashlight } from "react-icons/io";
import { MdMergeType } from "react-icons/md";
import { useRouter } from "next/navigation";
import toast from "react-hot-toast";
import PracticeQuestionsList from './PracticeQuestionsList';
import DeleteModal from './DeleteModal';

const ClientLearningSession = ({ initialData }) => {
    const [sessionStarted, setSessionStarted] = useState(false);
    const [data] = useState(initialData);
    const [activeTab, setActiveTab] = useState("lessons");
    const [todayLessons, setTodayLessons] = useState([]);
    const [flashcardLessons, setFlashcardLessons] = useState([]);
    const [practiceQuestionLessons, setPracticeQuestionLessons] = useState([]);
    const [practiceExams, setPracticeExams] = useState([]);
    const [groupedFlashcardLessons, setGroupedFlashcardLessons] = useState({});
    const [groupedPracticeQuestions, setGroupedPracticeQuestions] = useState({});
    const [expandedCourses, setExpandedCourses] = useState({});
    const [expandedPracticeCourses, setExpandedPracticeCourses] = useState({});
    const [selectedLessons, setSelectedLessons] = useState([]);
    const [selectedPracticeLessons, setSelectedPracticeLessons] = useState([]);
    const [selectedExam, setSelectedExam] = useState(null);
    const [isLoading, setIsLoading] = useState(true);
    const [examsLoading, setExamsLoading] = useState(true);
    const [practiceQuestionsLoading, setPracticeQuestionsLoading] = useState(true);
    const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
    const [deleteModalOpen, setDeleteModalOpen] = useState(false);
    const [itemToDelete, setItemToDelete] = useState(null);
    const timerContext = useTimerContext();
    const isTimerRunning = timerContext?.isActive || false;
    const router = useRouter();
    const [loadingExamId, setLoadingExamId] = useState(null);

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
                const { data: examsData, error } = await supabase
                    .from("exams")
                    .select(`
                        id, 
                        title,
                        flashcards,
                        exam_topics (
                            topics (
                                title,
                                courses (
                                    title
                                )
                            )
                        )
                    `)
                    .not('flashcards', 'is', null);
                
                if (error) throw error;
                
                // Filter exams that actually have flashcards
                const examsWithFlashcards = examsData.filter(
                    exam => exam.flashcards?.questions?.length > 0
                ).map(exam => {
                    // Get unique courses from exam topics
                    const courses = [...new Set(
                        exam.exam_topics
                            ?.map(et => et.topics?.courses?.title)
                            .filter(Boolean) || []
                    )];
                    
                    return {
                        id: exam.id,
                        title: exam.title,
                        course_names: courses,
                        questionCount: exam.flashcards?.questions?.length || 0
                    };
                });
                
                setFlashcardLessons(examsWithFlashcards);
                
                // Group exams by course
                const grouped = {};
                examsWithFlashcards.forEach(exam => {
                    exam.course_names.forEach(courseName => {
                        if (!grouped[courseName]) {
                            grouped[courseName] = [];
                        }
                        grouped[courseName].push(exam);
                    });
                });
                
                setGroupedFlashcardLessons(grouped);
                
                // Initialize expanded state for all courses
                const initialExpandedState = {};
                Object.keys(grouped).forEach(course => {
                    initialExpandedState[course] = true;
                });
                setExpandedCourses(initialExpandedState);
                
            } catch (error) {
                console.error("Error fetching flashcard exams:", error);
            }
        };

        const fetchPracticeQuestionLessons = async () => {
            try {
                setPracticeQuestionsLoading(true);
                const { data: lessonsData, error } = await supabase
                    .from("lessons")
                    .select("id, title, topics(title, courses(title)), practice_question, exam_id, exams(title), created_at, status")
                    .not('practice_question', 'is', null);
                
                if (error) throw error;
                
                console.log("Raw practice question lessons data:", lessonsData);
                
                // Filter lessons that actually have questions in their practice_question
                const lessonsWithPracticeQuestions = lessonsData.filter(
                    lesson => lesson.practice_question && 
                             lesson.practice_question.questions && 
                             lesson.practice_question.questions.length > 0
                ).map(lesson => ({
                    ...lesson,
                    topic_name: lesson.topics?.title || "Unknown Topic",
                    course_name: lesson.topics?.courses?.title || "Unknown Course",
                    exam_name: lesson.exams?.title || "No Exam",
                    questionCount: lesson.practice_question?.questions?.length || 0,
                    status: lesson.status || 0 // Ensure status is set
                }));
                
                console.log("Processed practice question lessons:", lessonsWithPracticeQuestions);
                
                setPracticeQuestionLessons(lessonsWithPracticeQuestions);
                
                // Group lessons by course and then by exam
                const grouped = {};
                lessonsWithPracticeQuestions.forEach(lesson => {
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
                
                setGroupedPracticeQuestions(grouped);
                
                // Initialize expanded state for all courses
                const initialExpandedState = {};
                Object.keys(grouped).forEach(course => {
                    initialExpandedState[course] = true;
                });
                setExpandedPracticeCourses(initialExpandedState);
                
            } catch (error) {
                console.error("Error fetching practice question lessons:", error);
            } finally {
                setPracticeQuestionsLoading(false);
            }
        };

        fetchFlashcardLessons();
        fetchPracticeQuestionLessons();
    }, []);

    // Fetch practice exams
    useEffect(() => {
        const fetchPracticeExams = async () => {
            setExamsLoading(true);
            try {
                // Get current date in YYYY-MM-DD format
                const today = new Date().toISOString().split('T')[0];
                
                const { data: examsData, error } = await supabase
                    .from("exams")
                    .select(`
                        id, 
                        title,
                        date,
                        status,
                        exam_topics (
                            topic_id,
                            topics (
                                id,
                                title,
                                courses (
                                    id,
                                    title
                                )
                            )
                        )
                    `)
                    .gte('date', today) // Get exams with date from today onwards
                    .order('date', { ascending: true });
                
                if (error) throw error;
                
                // Add course information and format dates
                const formattedExams = examsData.map(exam => {
                    // Get unique courses from exam topics
                    const courses = [...new Set(
                        exam.exam_topics
                            ?.map(et => et.topics?.courses?.title)
                            .filter(Boolean) || []
                    )];
                    
                    // Format date for display
                    const formattedDate = new Date(exam.date).toLocaleDateString('en-US', {
                        year: 'numeric',
                        month: 'short',
                        day: 'numeric'
                    });
                    
                    // Calculate days until exam
                    const daysUntil = Math.ceil((new Date(exam.date) - new Date()) / (1000 * 60 * 60 * 24));
                    
                    return {
                        ...exam,
                        courses,
                        formattedDate,
                        daysUntil,
                        courseNames: courses.join(", ")
                    };
                });
                
                setPracticeExams(formattedExams);
            } catch (error) {
                console.error("Error fetching practice exams:", error);
            } finally {
                setExamsLoading(false);
            }
        };

        fetchPracticeExams();
    }, []);

    // Toggle course expansion
    const toggleCourseExpansion = (courseName) => {
        setExpandedCourses(prev => ({
            ...prev,
            [courseName]: !prev[courseName]
        }));
    };

    // Toggle course expansion for practice questions
    const togglePracticeCourseExpansion = (courseName) => {
        setExpandedPracticeCourses(prev => ({
            ...prev,
            [courseName]: !prev[courseName]
        }));
    };

    // Toggle lesson selection for merged flashcards
    const toggleLessonSelection = (examId) => {
        setSelectedLessons(prev => {
            if (prev.includes(examId)) {
                return prev.filter(id => id !== examId);
            } else {
                return [...prev, examId];
            }
        });
    };

    // Toggle practice lesson selection
    const togglePracticeLessonSelection = (lessonId) => {
        setSelectedPracticeLessons(prev => {
            if (prev.includes(lessonId)) {
                return prev.filter(id => id !== lessonId);
            } else {
                return [...prev, lessonId];
            }
        });
    };

    // Handle selecting an exam for practice
    const handleSelectExam = (examId) => {
        setSelectedExam(examId === selectedExam ? null : examId);
    };

    // Generate URL for merged flashcards
    const getMergedFlashcardsUrl = (mode = "normal") => {
        if (selectedLessons.length === 0) return "/flashcards";
        return `/flashcards?exams=${selectedLessons.join(",")}&mode=${mode}`;
    };

    // Generate URL for merged practice questions
    const getMergedPracticeQuestionsUrl = (mode = "normal") => {
        if (selectedPracticeLessons.length === 0) return "/flashcards";
        return `/flashcards?lessons=${selectedPracticeLessons.join(",")}&mode=${mode}`;
    };

    // Generate URL for practice exam
    const getPracticeExamUrl = (examId) => {
        return `/practice-exam?exam=${examId}`;
    };

    // Handle starting a practice exam - sends request to generatePracticeExam API
    const handleStartPracticeExam = async (exam) => {
        // Set loading state for this specific exam
        setLoadingExamId(exam.id);
        
        // Extract topics from the exam
        const topics = exam.exam_topics.map(et => ({
            id: et.topics.id,
            title: et.topics.title
        }));
        
        if (topics.length === 0) {
            toast.error("No topics found for this exam.");
            setLoadingExamId(null);
            return;
        }
        
        // For now, use the first topic - you may want to enhance this to handle multiple topics
        const firstTopic = topics[0];
        
        try {

            
            
            // Redirect to the practice exam page
            router.push(`/course/${encodeURIComponent(exam.exam_topics[0].topics.courses.title)}/topic/${encodeURIComponent(firstTopic.title)}/practice-exam`);
            
        } catch (error) {
            toast.error(error.message || "Failed to generate practice exam");
            console.error("Error generating practice exam:", error);
            // Reset loading state if there's an error
            setLoadingExamId(null);
        }
    };

    // Handle open delete modal
    const handleDeleteItem = (item) => {
        setItemToDelete(item);
        setDeleteModalOpen(true);
    };

    // Handle confirm delete
    const handleConfirmDelete = async () => {
        if (!itemToDelete) return;
        
        try {
            const table = itemToDelete.type === 'exam' ? 'exams' : 
                        itemToDelete.type === 'assignment' ? 'assignments' : 'lessons';
            
            const { error } = await supabase
                .from(table)
                .delete()
                .match({ id: itemToDelete.id });

            if (error) {
                throw error;
            }

            // Update the appropriate state list
            if (itemToDelete.type === 'lesson') {
                setTodayLessons(prevLessons => prevLessons.filter(lesson => lesson.id !== itemToDelete.id));
                toast.success("Lesson deleted successfully");
            } else if (itemToDelete.type === 'exam') {
                // Handle exam deletion
                if (data && data.exams) {
                    // Update the data object if it contains exams
                    data.exams = data.exams.filter(exam => exam.id !== itemToDelete.id);
                }
                setPracticeExams(prevExams => prevExams.filter(exam => exam.id !== itemToDelete.id));
                toast.success("Exam deleted successfully");
            } else if (itemToDelete.type === 'assignment') {
                // Handle assignment deletion
                if (data && data.assignments) {
                    // Update the data object if it contains assignments
                    data.assignments = data.assignments.filter(assignment => assignment.id !== itemToDelete.id);
                }
                toast.success("Assignment deleted successfully");
            }
            
            // Close the modal
            setDeleteModalOpen(false);
            setItemToDelete(null);
            
        } catch (error) {
            console.error("Error deleting item:", error);
            toast.error("Failed to delete. Please try again.");
        }
    };

    // Close delete modal
    const closeDeleteModal = () => {
        setDeleteModalOpen(false);
        setItemToDelete(null);
    };

    return (
        <div className="p-4">
            <div className="absolute top-4 left-4">
                <Link href={"./dashboard"} className="font-bold hover:underline h-12 w-12">
                    Dashboard
                </Link>
                <span> / </span>
            </div>
            <Header />

            {/* Delete Modal */}
            <DeleteModal 
                isOpen={deleteModalOpen}
                onClose={closeDeleteModal}
                onConfirm={handleConfirmDelete}
                itemName={itemToDelete?.title || "this item"}
                itemType={itemToDelete?.type || "item"}
            />

            {/* Inline Pomodoro Timer at the top */}
            <div className="mt-16 mb-6">
                <PomodoroTimer 
                    initiallyMinimized={false}
                    inline={true}
                    onStart={handleTimerStart}
                />
            </div>

            {/* Mobile Dropdown Menu - Visible only on small screens */}
            <div className="md:hidden mb-4 border-b pb-2">
                <div 
                    className="flex items-center justify-between p-3 bg-white rounded-lg shadow-sm cursor-pointer"
                    onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
                >
                    <div className="flex items-center">
                        {activeTab === "tasks" && <FaBook className="mr-2" />}
                        {activeTab === "lessons" && <FaBook className="mr-2" />}
                        {activeTab === "flashcards" && <IoMdFlashlight className="mr-2" />}
                        {activeTab === "practicequestions" && <FaClipboardCheck className="mr-2" />}
                        {activeTab === "practiceexams" && <FaGraduationCap className="mr-2" />}
                        <span className="font-medium capitalize">{
                            activeTab === "practicequestions" 
                                ? "Practice Questions" 
                                : activeTab === "practiceexams" 
                                    ? "Practice Exams" 
                                    : activeTab
                        }</span>
                    </div>
                    <FaChevronDown className={`text-gray-500 transition-transform duration-200 ${mobileMenuOpen ? 'transform rotate-180' : ''}`} />
                </div>
                
                {/* Dropdown Menu Items */}
                {mobileMenuOpen && (
                    <div className="bg-white rounded-b-lg shadow-md mt-1 border overflow-hidden">
                        <button
                            className={`w-full text-left px-4 py-3 flex items-center ${activeTab === "tasks" ? "bg-blue-50" : "hover:bg-gray-50"}`}
                            onClick={() => {
                                setActiveTab("tasks");
                                setMobileMenuOpen(false);
                            }}
                        >
                            <FaBook className="mr-3 text-blue-500" />
                            <span>Assignments & Exams</span>
                        </button>
                        
                        <button
                            className={`w-full text-left px-4 py-3 flex items-center ${activeTab === "lessons" ? "bg-blue-50" : "hover:bg-gray-50"}`}
                            onClick={() => {
                                setActiveTab("lessons");
                                setMobileMenuOpen(false);
                            }}
                        >
                            <FaBook className="mr-3 text-blue-500" />
                            <span>Today's Lessons</span>
                        </button>
                        
                        <button
                            className={`w-full text-left px-4 py-3 flex items-center ${activeTab === "flashcards" ? "bg-blue-50" : "hover:bg-gray-50"}`}
                            onClick={() => {
                                setActiveTab("flashcards");
                                setMobileMenuOpen(false);
                            }}
                        >
                            <IoMdFlashlight className="mr-3 text-blue-500" />
                            <span>Flashcards</span>
                        </button>
                        
                        <button
                            className={`w-full text-left px-4 py-3 flex items-center ${activeTab === "practicequestions" ? "bg-blue-50" : "hover:bg-gray-50"}`}
                            onClick={() => {
                                setActiveTab("practicequestions");
                                setMobileMenuOpen(false);
                            }}
                        >
                            <FaClipboardCheck className="mr-3 text-blue-500" />
                            <span>Practice Questions</span>
                        </button>
                        
                        <button
                            className={`w-full text-left px-4 py-3 flex items-center ${activeTab === "practiceexams" ? "bg-blue-50" : "hover:bg-gray-50"}`}
                            onClick={() => {
                                setActiveTab("practiceexams");
                                setMobileMenuOpen(false);
                            }}
                        >
                            <FaGraduationCap className="mr-3 text-blue-500" />
                            <span>Practice Exams</span>
                        </button>
                    </div>
                )}
            </div>

            {/* Desktop Tabs Navigation - Hidden on mobile */}
            <div className="hidden md:flex flex-wrap justify-center border-b mb-4 overflow-x-auto">
                <button
                    className={`px-3 py-2 flex items-center space-x-1 text-sm sm:text-base sm:px-4 ${
                        activeTab === "tasks" 
                            ? "border-b-2 border-blue-500 text-blue-600 font-medium" 
                            : "text-gray-600 hover:text-blue-500"
                    }`}
                    onClick={() => setActiveTab("tasks")}
                >
                    <div className="flex items-center gap-1 sm:gap-2">
                        <FaBook className="text-xs sm:text-base" />
                        <span className="whitespace-nowrap">Assignments</span>
                    </div>
                </button>

                <button
                    className={`px-3 py-2 flex items-center text-sm sm:text-base sm:px-4 ${
                        activeTab === "lessons" 
                            ? "text-blue-600 border-b-2 border-blue-500 font-medium" 
                            : "text-gray-600 hover:text-blue-500"
                    }`}
                    onClick={() => setActiveTab("lessons")}
                >
                    <div className="flex items-center gap-1 sm:gap-2">
                        <FaBook className="text-xs sm:text-base" />
                        <span className="whitespace-nowrap">Today's Lessons</span>
                    </div>
                </button>
                <button
                    className={`px-3 py-2 flex items-center text-sm sm:text-base sm:px-4 ${
                        activeTab === "flashcards" 
                            ? "text-blue-600 border-b-2 border-blue-500 font-medium" 
                            : "text-gray-600 hover:text-blue-500"
                    }`}
                    onClick={() => setActiveTab("flashcards")}
                >
                    <div className="flex items-center gap-1 sm:gap-2">
                        <IoMdFlashlight className="text-xs sm:text-base" />
                        <span className="whitespace-nowrap">Flashcards</span>
                    </div>
                </button>
                <button
                    className={`px-3 py-2 flex items-center text-sm sm:text-base sm:px-4 ${
                        activeTab === "practicequestions" 
                            ? "text-blue-600 border-b-2 border-blue-500 font-medium" 
                            : "text-gray-600 hover:text-blue-500"
                    }`}
                    onClick={() => setActiveTab("practicequestions")}
                >
                    <div className="flex items-center gap-1 sm:gap-2">
                        <FaClipboardCheck className="text-xs sm:text-base" />
                        <span className="whitespace-nowrap">Practice</span>
                    </div>
                </button>
                <button
                    className={`px-3 py-2 flex items-center text-sm sm:text-base sm:px-4 ${
                        activeTab === "practiceexams" 
                            ? "text-blue-600 border-b-2 border-blue-500 font-medium" 
                            : "text-gray-600 hover:text-blue-500"
                    }`}
                    onClick={() => setActiveTab("practiceexams")}
                >
                    <div className="flex items-center gap-1 sm:gap-2">
                        <FaGraduationCap className="text-xs sm:text-base" />
                        <span className="whitespace-nowrap">Exams</span>
                    </div>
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
                        ) : (
                            <div>
                                {/* Always show KanbanBoard even when there are no lessons */}
                                <KanbanBoard 
                                    data={{ lessons: todayLessons }} 
                                    mode="lessons"
                                    onDeleteTask={handleDeleteItem}
                                    onAddTask={(newLesson) => {
                                        // Get the current date range (Monday to Sunday of current week)
                                        const today = new Date();
                                        const monday = new Date(today);
                                        monday.setDate(today.getDate() - today.getDay() + (today.getDay() === 0 ? -6 : 1));
                                        monday.setHours(0, 0, 0, 0);
                                        
                                        const sunday = new Date(monday);
                                        sunday.setDate(monday.getDate() + 6);
                                        sunday.setHours(23, 59, 59, 999);
                                        
                                        // Get the lesson's creation date
                                        const lessonDate = new Date(newLesson.created_at);
                                        
                                        // Only add the lesson if it's within the current week
                                        if (lessonDate >= monday && lessonDate <= sunday) {
                                            setTodayLessons(prevLessons => [...prevLessons, newLesson]);
                                            toast.success("Lesson added successfully");
                                        }
                                    }}
                                />
                                {todayLessons.length === 0 && (
                                    <div className="text-center py-4 text-gray-500">
                                        <p>No lessons created this week. Add a new lesson using the '+' button in each column.</p>
                                    </div>
                                )}
                            </div>
                        )}
                    </div>
                )}

                {/* Assignments & Exams Tab */}
                {activeTab === "tasks" && (
                    <div>
                        <h2 className="text-xl font-semibold mb-4">Assignments & Exams</h2>
                        <KanbanBoard 
                            data={data} 
                            mode="tasks"
                            onDeleteTask={handleDeleteItem} 
                        />
                    </div>
                )}

                {/* Flashcards Tab */}
                {activeTab === "flashcards" && (
                    <div>
                        <h2 className="text-xl font-semibold mb-4">Flashcards</h2>
                        
                        {/* Flashcard Modes - Made responsive for mobile */}
                        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 sm:gap-4 mb-6">
                            <Link 
                                href={getMergedFlashcardsUrl("normal")}
                                className={`flex flex-col items-center justify-center p-4 sm:p-6 bg-white rounded-lg shadow-md border hover:shadow-lg transition ${
                                    selectedLessons.length === 0 ? "opacity-50 cursor-not-allowed" : ""
                                }`}
                                onClick={e => {
                                    if (selectedLessons.length === 0) e.preventDefault();
                                }}
                            >
                                <IoMdFlashlight className="text-2xl sm:text-3xl mb-2 text-blue-500" />
                                <h3 className="font-medium text-sm sm:text-base">Normal Mode</h3>
                                <p className="text-xs sm:text-sm text-gray-500 text-center mt-1">
                                    Review flashcards at your own pace
                                </p>
                            </Link>
                            
                            <Link 
                                href={getMergedFlashcardsUrl("learning")}
                                className={`flex flex-col items-center justify-center p-4 sm:p-6 bg-white rounded-lg shadow-md border hover:shadow-lg transition ${
                                    selectedLessons.length === 0 ? "opacity-50 cursor-not-allowed" : ""
                                }`}
                                onClick={e => {
                                    if (selectedLessons.length === 0) e.preventDefault();
                                }}
                            >
                                <FaGraduationCap className="text-2xl sm:text-3xl mb-2 text-green-500" />
                                <h3 className="font-medium text-sm sm:text-base">Learning Mode</h3>
                                <p className="text-xs sm:text-sm text-gray-500 text-center mt-1">
                                    Space-repetition based learning
                                </p>
                            </Link>
                            
                            <Link 
                                href={getMergedFlashcardsUrl("test")}
                                className={`flex flex-col items-center justify-center p-4 sm:p-6 bg-white rounded-lg shadow-md border hover:shadow-lg transition ${
                                    selectedLessons.length === 0 ? "opacity-50 cursor-not-allowed" : ""
                                }`}
                                onClick={e => {
                                    if (selectedLessons.length === 0) e.preventDefault();
                                }}
                            >
                                <FaClipboardCheck className="text-2xl sm:text-3xl mb-2 text-purple-500" />
                                <h3 className="font-medium text-sm sm:text-base">Test Mode</h3>
                                <p className="text-xs sm:text-sm text-gray-500 text-center mt-1">
                                    Test your knowledge
                                </p>
                            </Link>
                        </div>

                        {/* Merge Flashcards Section */}
                        <div className="bg-white p-3 sm:p-4 rounded-lg shadow-md border mb-6">
                            <div className="flex items-center mb-4">
                                <MdMergeType className="text-xl sm:text-2xl mr-2 text-blue-500" />
                                <h3 className="text-base sm:text-lg font-medium">Merge & Study</h3>
                            </div>
                            <p className="text-xs sm:text-sm text-gray-600 mb-4">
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
                                                        {exams.length} lessons
                                                    </div>
                                                </div>
                                                
                                                {/* Course Content - Exams and their flashcards */}
                                                {expandedCourses[courseName] && (
                                                    <div className="divide-y">
                                                        {exams.map(exam => (
                                                            <div 
                                                                key={exam.id}
                                                                className={`p-3 border-b flex items-center justify-between cursor-pointer transition ${
                                                                    selectedLessons.includes(exam.id) 
                                                                        ? "bg-blue-50" 
                                                                        : "bg-white hover:bg-gray-50"
                                                                }`}
                                                                onClick={() => toggleLessonSelection(exam.id)}
                                                            >
                                                                <div className="flex items-center">
                                                                    {selectedLessons.includes(exam.id) && (
                                                                        <FaPlayCircle className="mr-2 text-blue-500" />
                                                                    )}
                                                                    {exam.title}
                                                                </div>
                                                                <div className="text-sm text-gray-500">
                                                                    {exam.questionCount} questions
                                                                </div>
                                                            </div>
                                                        ))}
                                                    </div>
                                                )}
                                            </div>
                                        ))}
                                    </div>
                                ) : (
                                    <div className="text-center py-8 text-gray-500">
                                        <p>No flashcards found.</p>
                                    </div>
                                )}
                            </div>
                        </div>
                    </div>
                )}

                {/* Practice Questions Tab */}
                {activeTab === "practicequestions" && (
                    <div>
                        <h2 className="text-xl font-semibold mb-4">Practice Questions</h2>
                        
                        {/* Practice Question Modes - Made responsive for mobile */}
                        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 sm:gap-4 mb-6">
                            <Link 
                                href={getMergedPracticeQuestionsUrl("normal")}
                                className={`flex flex-col items-center justify-center p-4 sm:p-6 bg-white rounded-lg shadow-md border hover:shadow-lg transition ${
                                    selectedPracticeLessons.length === 0 ? "opacity-50 cursor-not-allowed" : ""
                                }`}
                                onClick={e => {
                                    if (selectedPracticeLessons.length === 0) e.preventDefault();
                                }}
                            >
                                <FaClipboardCheck className="text-2xl sm:text-3xl mb-2 text-blue-500" />
                                <h3 className="font-medium text-sm sm:text-base">Normal Mode</h3>
                                <p className="text-xs sm:text-sm text-gray-500 text-center mt-1">
                                    Review questions as flashcards at your own pace
                                </p>
                            </Link>
                            
                            <Link 
                                href={getMergedPracticeQuestionsUrl("learning")}
                                className={`flex flex-col items-center justify-center p-4 sm:p-6 bg-white rounded-lg shadow-md border hover:shadow-lg transition ${
                                    selectedPracticeLessons.length === 0 ? "opacity-50 cursor-not-allowed" : ""
                                }`}
                                onClick={e => {
                                    if (selectedPracticeLessons.length === 0) e.preventDefault();
                                }}
                            >
                                <FaGraduationCap className="text-2xl sm:text-3xl mb-2 text-green-500" />
                                <h3 className="font-medium text-sm sm:text-base">Learning Mode</h3>
                                <p className="text-xs sm:text-sm text-gray-500 text-center mt-1">
                                    Space-repetition flashcards for effective learning
                                </p>
                            </Link>
                            
                            <Link 
                                href={getMergedPracticeQuestionsUrl("test")}
                                className={`flex flex-col items-center justify-center p-4 sm:p-6 bg-white rounded-lg shadow-md border hover:shadow-lg transition ${
                                    selectedPracticeLessons.length === 0 ? "opacity-50 cursor-not-allowed" : ""
                                }`}
                                onClick={e => {
                                    if (selectedPracticeLessons.length === 0) e.preventDefault();
                                }}
                            >
                                <FaQuestion className="text-2xl sm:text-3xl mb-2 text-purple-500" />
                                <h3 className="font-medium text-sm sm:text-base">Test Mode</h3>
                                <p className="text-xs sm:text-sm text-gray-500 text-center mt-1">
                                    Test your knowledge with timed flashcards
                                </p>
                            </Link>
                        </div>

                        {/* Merge Practice Questions Section */}
                        <div className="bg-white p-3 sm:p-4 rounded-lg shadow-md border mb-6">
                            <div className="flex items-center mb-4">
                                <MdMergeType className="text-xl sm:text-2xl mr-2 text-blue-500" />
                                <h3 className="text-base sm:text-lg font-medium">Merge & Practice</h3>
                            </div>
                            <p className="text-xs sm:text-sm text-gray-600 mb-4">
                                Select multiple lessons to merge their practice questions and review them as flashcards.
                            </p>
                            
                            <div className="overflow-y-auto">
                                {practiceQuestionsLoading ? (
                                    <div className="flex justify-center py-8">
                                        <div className="animate-spin rounded-full h-10 w-10 border-t-2 border-b-2 border-blue-500"></div>
                                    </div>
                                ) : Object.keys(groupedPracticeQuestions).length > 0 ? (
                                    <div className="space-y-4">
                                        {Object.entries(groupedPracticeQuestions).map(([courseName, examGroups]) => (
                                            <div key={courseName} className="border rounded-md overflow-hidden">
                                                {/* Course Header - Clickable to expand/collapse */}
                                                <div 
                                                    className="bg-gray-100 p-3 flex items-center justify-between cursor-pointer hover:bg-gray-200"
                                                    onClick={() => togglePracticeCourseExpansion(courseName)}
                                                >
                                                    <div className="font-medium flex items-center">
                                                        {expandedPracticeCourses[courseName] ? 
                                                            <FaChevronDown className="mr-2 text-blue-500" /> : 
                                                            <FaChevronRight className="mr-2 text-blue-500" />
                                                        }
                                                        {courseName}
                                                    </div>
                                                    <div className="text-sm text-gray-500">
                                                        {Object.values(examGroups).flat().length} lessons
                                                    </div>
                                                </div>
                                                
                                                {/* Course Content - Exams and their lessons */}
                                                {expandedPracticeCourses[courseName] && (
                                                    <div className="divide-y">
                                                        {Object.entries(examGroups).map(([examName, lessons]) => (
                                                            <div key={`${courseName}-${examName}`} className="px-3 py-2 bg-gray-50">
                                                                <div className="font-medium text-sm text-gray-700 mb-1">{examName}</div>
                                                                <div className="divide-y">
                                                                    {lessons.map(lesson => (
                                                                        <div 
                                                                            key={lesson.id}
                                                                            className={`p-3 border-b flex items-center justify-between cursor-pointer transition ${
                                                                                selectedPracticeLessons.includes(lesson.id) 
                                                                                    ? "bg-blue-50" 
                                                                                    : "bg-white hover:bg-gray-50"
                                                                            }`}
                                                                            onClick={() => togglePracticeLessonSelection(lesson.id)}
                                                                        >
                                                                            <div className="flex items-center">
                                                                                {selectedPracticeLessons.includes(lesson.id) && (
                                                                                    <FaPlayCircle className="mr-2 text-blue-500" />
                                                                                )}
                                                                                {lesson.title}
                                                                            </div>
                                                                            <div className="text-sm text-gray-500">
                                                                                {lesson.questionCount || 0} questions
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
                                    <div className="text-center py-8 bg-gray-50 rounded-lg border border-gray-200">
                                        <FaQuestion className="mx-auto text-gray-400 text-3xl mb-2" />
                                        <p className="text-gray-600 font-medium">No practice questions available</p>
                                        <p className="text-sm text-gray-500 mt-1 px-4">
                                            Practice questions will appear here when you complete lessons with practice questions.
                                            You can select multiple lessons to merge their questions for flashcard review.
                                        </p>
                                    </div>
                                )}
                            </div>
                        </div>
                    </div>
                )}

                {/* Practice Exams Tab */}
                {activeTab === "practiceexams" && (
                    <div>
                        <h2 className="text-xl font-semibold mb-4 sm:mb-6">Practice Exams</h2>
                        
                        {examsLoading ? (
                            <div className="flex justify-center items-center h-40">
                                <div className="animate-spin rounded-full h-10 w-10 sm:h-12 sm:w-12 border-t-2 border-b-2 border-blue-500"></div>
                            </div>
                        ) : practiceExams.length > 0 ? (
                            <div className="space-y-3 sm:space-y-4">
                                <div className="grid grid-cols-1 gap-3 sm:gap-4">
                                    {practiceExams.map(exam => (
                                        <div 
                                            key={exam.id} 
                                            className={`border rounded-lg shadow-sm transition duration-200 ${
                                                selectedExam === exam.id 
                                                    ? "border-blue-500 bg-blue-50" 
                                                    : "hover:shadow-md"
                                            }`}
                                        >
                                            <div 
                                                className="p-3 sm:p-4 cursor-pointer flex justify-between items-start sm:items-center"
                                                onClick={() => handleSelectExam(exam.id)}
                                            >
                                                <div>
                                                    <h3 className="font-semibold text-base sm:text-lg">{exam.title}</h3>
                                                    <div className="text-xs sm:text-sm text-gray-600 mt-1">
                                                        <div>Courses: {exam.courseNames}</div>
                                                        <div className="flex flex-wrap items-center mt-1 gap-2">
                                                            <span 
                                                                className={`inline-flex items-center px-2 py-0.5 sm:px-2.5 sm:py-0.5 rounded-full text-xs font-medium ${
                                                                    exam.daysUntil <= 7 
                                                                        ? "bg-red-100 text-red-800" 
                                                                        : exam.daysUntil <= 14 
                                                                            ? "bg-yellow-100 text-yellow-800" 
                                                                            : "bg-green-100 text-green-800"
                                                                }`}
                                                            >
                                                                {exam.daysUntil <= 0 
                                                                    ? "Today" 
                                                                    : exam.daysUntil === 1 
                                                                        ? "Tomorrow" 
                                                                        : `${exam.daysUntil} days left`
                                                                }
                                                            </span>
                                                            <span className="text-gray-500">{exam.formattedDate}</span>
                                                        </div>
                                                    </div>
                                                </div>
                                                <div>
                                                    <input 
                                                        type="radio" 
                                                        checked={selectedExam === exam.id}
                                                        onChange={() => {}}
                                                        className="h-5 w-5 text-blue-600"
                                                    />
                                                </div>
                                            </div>
                                            
                                            {selectedExam === exam.id && (
                                                <div className="p-4 bg-gray-50 border-t flex justify-end">
                                                    <button
                                                        onClick={() => handleStartPracticeExam(exam)}
                                                        disabled={loadingExamId === exam.id}
                                                        className={`px-4 py-2 bg-blue-600 text-white rounded font-medium transition flex items-center ${
                                                            loadingExamId === exam.id ? 'opacity-75 cursor-not-allowed' : 'hover:bg-blue-700'
                                                        }`}
                                                    >
                                                        {loadingExamId === exam.id ? (
                                                            <>
                                                                <div className="animate-spin mr-2 h-5 w-5 border-t-2 border-b-2 border-white rounded-full"></div>
                                                                Generating...
                                                            </>
                                                        ) : (
                                                            <>
                                                                <FaPlayCircle className="mr-2" />
                                                                Start Practice Exam
                                                            </>
                                                        )}
                                                    </button>
                                                </div>
                                            )}
                                        </div>
                                    ))}
                                </div>
                            </div>
                        ) : (
                            <div className="bg-gray-50 p-6 rounded-lg text-center">
                                <h3 className="text-lg font-medium text-gray-600 mb-2">No upcoming exams found</h3>
                                <p className="text-gray-500">Check back later for upcoming exams or ask your instructor to schedule exams.</p>
                            </div>
                        )}
                    </div>
                )}
            </div>
        </div>
    );
};

export default ClientLearningSession;