"use client";

import { useState, useEffect } from "react";
import KanbanBoard from "./Kanban/KanbanBoard";
import PomodoroTimer from "./Pomodoro/PomodoroTimer";
import Link from "next/link";
import { useTimerContext } from "../contexts/TimerContext";
import Header from "./Header";
import { supabase } from "../utils/supabase/client";
import { FaBook, FaClipboardCheck, FaGraduationCap, FaChevronDown, FaChevronRight, FaBars, FaPlayCircle, FaQuestion, FaEdit, FaBrain, FaPlus, FaCheckSquare, FaCheck, FaComments } from "react-icons/fa";
import { IoMdFlashlight } from "react-icons/io";
import { MdMergeType, MdRefresh, MdTimer, MdCheck, MdClose, MdArrowBack, MdHelp, MdPlayArrow, MdInfo, MdFullscreen, MdFullscreenExit, MdGames } from "react-icons/md";
import { useRouter } from "next/navigation";
import toast from "react-hot-toast";
import PracticeQuestionsList from './PracticeQuestionsList';
import DeleteModal from './DeleteModal';
import FeynmanModal from './FeynmanModal';

const ClientLearningSession = ({ initialData }) => {
    const [sessionStarted, setSessionStarted] = useState(false);
    const [data, setData] = useState(initialData);
    const router = useRouter();
    const searchParams = new URLSearchParams(window.location.search);
    const initialTab = searchParams.get('tab') || "tasks";
    const [activeTab, setActiveTab] = useState(initialTab);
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
    const [loadingExamId, setLoadingExamId] = useState(null);
    const [courses, setCourses] = useState([]);
    const [topics, setTopics] = useState([]);
    const [selectedCourse, setSelectedCourse] = useState(null);
    const [expandedTopics, setExpandedTopics] = useState({});
    const [lessonsWithPrestudy, setLessonsWithPrestudy] = useState([]);
    const [prestudyContent, setPrestudyContent] = useState('');
    const [selectedLesson, setSelectedLesson] = useState(null);
    const [isGeneratingPrestudy, setIsGeneratingPrestudy] = useState(false);
    const [selectedCourseTitle, setSelectedCourseTitle] = useState('');
    const [selectedTopicTitle, setSelectedTopicTitle] = useState('');
    const [loadingPrestudy, setLoadingPrestudy] = useState(false);
    const [isAddingTopic, setIsAddingTopic] = useState(false);
    const [isAddingLesson, setIsAddingLesson] = useState(false);
    const [newTopicTitle, setNewTopicTitle] = useState('');
    const [newLessonTitle, setNewLessonTitle] = useState('');
    const [currentUser, setCurrentUser] = useState(null);
    const [gameMenuOpen, setGameMenuOpen] = useState(false);
    const [feynmanModalOpen, setFeynmanModalOpen] = useState(false);
    const [selectedExamForFeynman, setSelectedExamForFeynman] = useState(null);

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

                // Get date from 7 days ago for finished lessons
                const sevenDaysAgo = new Date(today);
                sevenDaysAgo.setDate(today.getDate() - 7);
                sevenDaysAgo.setHours(0, 0, 0, 0);

                // Fetch lessons with exam information including status
                const { data: lessonsData, error } = await supabase
                    .from("lessons")
                    .select("*, topics(title, courses(title)), exams(date, title, status)"); // Added exams.status

                if (error) throw error;

                // Filter lessons based on status and exam status
                const filteredLessons = lessonsData.filter(lesson => {
                    // For status 0 and 1, include all lessons regardless of date
                    if (lesson.status === 0 || lesson.status === 1) {
                        return true;
                    }
                    // For status 2 (finished), only include lessons where the exam is not yet completed
                    else if (lesson.status === 2) {
                        // If the lesson doesn't have an exam, use the 7-day creation date filter
                        if (!lesson.exams) {
                            const lessonDate = new Date(lesson.created_at);
                            return lessonDate >= sevenDaysAgo;
                        }

                        // Check if the exam status indicates it's not completed (assuming status 2 means completed)
                        // Also check if the exam date is in the future as a secondary check (optional but safer)
                        const examStatus = lesson.exams.status;
                        const examDate = lesson.exams.date ? new Date(lesson.exams.date) : null;
                        
                        // Keep the lesson if the exam is not marked as completed (status != 2)
                        // AND (optionally) if the exam date is still in the future
                        return examStatus !== 2 && (examDate ? examDate > today : true); 
                    }
                    // Include all other statuses (though this shouldn't typically happen)
                    return true;
                });

                // Process the lessons to include course and topic info
                const processedLessons = filteredLessons.map(lesson => ({
                    ...lesson,
                    topic_name: lesson.topics?.title || "Unknown Topic",
                    course_name: lesson.topics?.courses?.title || "Unknown Course",
                    exam_date: lesson.exams?.date,
                    exam_title: lesson.exams?.title,
                    exam_status: lesson.exams?.status, // Added exam_status
                    type: "lesson"
                }));

                setTodayLessons(processedLessons);
            } catch (error) {
                console.error("Error fetching lessons:", error);
                toast.error("Failed to load lessons with updated filters.");
            } finally {
                setIsLoading(false);
            }
        };

        fetchTodayLessons();
    }, []);

    // Fetch lessons with flashcards
    useEffect(() => {
        const fetchFlashcard = async () => {
            try {
                const { data: examsData, error } = await supabase
                    .from("exams")
                    .select("id, title, flashcards, updated_at, date")
                    .not('flashcards', 'is', null);

                if (error) throw error;

                // Process exams with flashcards
                const processedExams = examsData
                    .filter(exam => exam.flashcards && exam.flashcards.questions.length > 0)
                    // Filter out exams whose date is in the past (if date exists)
                    .filter(exam => {
                        if (!exam.date) return true; // No date, include
                        const examDate = new Date(exam.date);
                        const today = new Date();
                        examDate.setHours(0,0,0,0);
                        today.setHours(0,0,0,0);
                        return examDate >= today;
                    })
                    .map(exam => ({
                        id: exam.id,
                        title: exam.title,
                        questionCount: exam.flashcards.questions.length,
                        course_name: "My Flashcards",
                        updated_at: exam.updated_at
                    }));

                // Group by course (in this case, all under "My Flashcards")
                const grouped = {
                    "My Flashcards": processedExams
                };

                setFlashcardLessons(processedExams);
                setGroupedFlashcardLessons(grouped);

                // Initialize expanded state for the default course
                setExpandedCourses({
                    "My Flashcards": true
                });
            } catch (error) {
                console.error('Error fetching flashcard lessons:', error);
                toast.error('Failed to load flashcard lessons');    
            }
        };

        const fetchPracticeQuestionLessons = async () => {
            try {
                setPracticeQuestionsLoading(true);
                const { data: lessonsData, error } = await supabase
                    .from("lessons")
                    .select(`
                        id, 
                        title, 
                        topics(
                            id,
                            title, 
                            courses(id, title)
                        ), 
                        practice_question,
                        exam_id,
                        exams(id, title, status, date),
                        created_at,
                        status
                    `)
                    .not('practice_question', 'is', null);
                
                if (error) throw error;
                
                // Filter lessons that actually have questions in their practice_question
                const lessonsWithPracticeQuestions = lessonsData.filter(
                    lesson => lesson.practice_question && 
                             lesson.practice_question.questions && 
                             lesson.practice_question.questions.length > 0
                )
                // Filter out lessons whose exam is past due (if exam exists)
                .filter(lesson => {
                    if (!lesson.exams || !lesson.exams.date) return true; // No exam or no date, include
                    const examDate = new Date(lesson.exams.date);
                    const today = new Date();
                    // Set time to 00:00:00 for both dates to compare only the date part
                    examDate.setHours(0,0,0,0);
                    today.setHours(0,0,0,0);
                    return examDate >= today;
                })
                .map(lesson => ({
                    ...lesson,
                    topic_id: lesson.topics?.id || "unknown",
                    topic_name: lesson.topics?.title || "Unknown Topic",
                    course_name: lesson.topics?.courses?.title || "Unknown Course",
                    exam_name: lesson.exams?.title || "No Exam",
                    exam_id: lesson.exams?.id || null,
                    exam_status: lesson.exams?.status || 0,
                    exam_date: lesson.exams?.date || null,
                    questionCount: lesson.practice_question?.questions?.length || 0,
                    status: lesson.status || 0
                }));
                
                setPracticeQuestionLessons(lessonsWithPracticeQuestions);
                
                // Group lessons by course -> exam -> topic
                const grouped = {};
                lessonsWithPracticeQuestions.forEach(lesson => {
                    const courseName = lesson.course_name;
                    const examName = lesson.exam_name;
                    const examId = lesson.exam_id;
                    const topicId = lesson.topic_id;
                    const topicName = lesson.topic_name;
                    
                    if (!grouped[courseName]) {
                        grouped[courseName] = {};
                    }
                    
                    if (!grouped[courseName][examName]) {
                        grouped[courseName][examName] = {
                            exam_id: examId,
                            topics: {}
                        };
                    }
                    
                    if (!grouped[courseName][examName].topics[topicId]) {
                        grouped[courseName][examName].topics[topicId] = {
                            name: topicName,
                            lessons: []
                        };
                    }
                    
                    grouped[courseName][examName].topics[topicId].lessons.push(lesson);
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

        fetchFlashcard();
        fetchPracticeQuestionLessons();
    }, []);

    // Fetch practice exams
    useEffect(() => {
        const fetchPracticeExams = async () => {
            try {
                setExamsLoading(true);
                const today = new Date().toISOString(); // Get today's date in ISO format

                const { data: examsData, error } = await supabase
                    .from("exams")
                    .select(`
                        id,
                        title,
                        date,
                        status,
                        updated_at
                    `)
                    .gt('date', today) // Only fetch exams with a date after today
                    .order('date', { ascending: true });
                    

                if (error) throw error;

                if (examsData) {
                    // Process exams
                    const processedExams = examsData.map(exam => {
                        // Calculate days until exam
                        const examDate = exam.date ? new Date(exam.date) : null;
                        const today = new Date();
                        const timeDiff = examDate ? examDate.getTime() - today.getTime() : null;
                        const daysUntil = examDate ? Math.ceil(timeDiff / (1000 * 3600 * 24)) : null;
                        
                        // Format the date
                        const formattedDate = examDate ? examDate.toLocaleDateString('en-US', {
                            year: 'numeric',
                            month: 'short',
                            day: 'numeric'
                        }) : 'No date set'; 

                        return {
                            ...exam,
                            daysUntil: daysUntil,
                            formattedDate: formattedDate,
                            course_name: "My Exams" // Since we don't have course info, use a default group
                        };
                    });
                    
                    // Group exams
                    const examsByGroup = {
                        "My Exams": processedExams
                    };
                    
                    setPracticeExams(examsByGroup);
                }
            } catch (error) {
                console.error('Error fetching practice exams:', error);
                toast.error('Failed to load practice exams');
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
                return [];
            } else {
                return [examId];
            }
        });
    };

    // Toggle practice lesson selection
    const handlePracticeLessonToggle = (lessonId) => {
        setSelectedPracticeLessons(prev => {
            if (prev.includes(lessonId)) {
                return prev.filter(id => id !== lessonId);
            } else {
                return [...prev, lessonId];
            }
        });
    };

    const handleSelectAllPracticeLessons = () => {
        if (selectedPracticeLessons.length === practiceQuestionLessons.length) {
            setSelectedPracticeLessons([]);
        } else {
            setSelectedPracticeLessons(practiceQuestionLessons.map(lesson => lesson.id));
        }
    };

    // Handle selecting an exam for practice
    const handleSelectExam = (examId) => {
        setSelectedExam(examId === selectedExam ? null : examId);
    };

    // Generate URL for merged flashcards
    const getMergedFlashcardsUrl = (mode = "flashcards") => {
        if (selectedLessons.length === 0) return "#";
        
        // Create URL parameters using the selected exam ID
        const params = new URLSearchParams({
            mode: mode,
            exam_id: selectedLessons[0],
            source: 'flashcards'
        });

        return `/flashcards?${params.toString()}`;
    };

    // Generate URL for matching game
    const getMatchingGameUrl = () => {
        if (selectedLessons.length === 0) return "/matching-game";
        
        // Create URL parameters using the selected exam ID
        const params = new URLSearchParams({
            exam_id: selectedLessons[0],
            source: 'flashcards'
        });
        
        return `/matching-game?${params.toString()}`;
    };

    // Generate URL for merged practice questions
    const getMergedPracticeQuestionsUrl = (mode = "flashcards") => {
        if (selectedPracticeLessons.length === 0) return "#";

        // Create URL parameters using the selected topic ID
        const params = new URLSearchParams({
            mode: mode,
            topic_id: selectedPracticeLessons[0],
            source: 'practice'
        });

        return `/flashcards?${params.toString()}`;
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
        const topics = exam.topics.map(t => ({
            id: t.id,
            title: t.title
        }));
        
        if (topics.length === 0) {
            toast.error("No topics found for this exam.");
            setLoadingExamId(null);
            return;
        }
        
        // For now, use the first topic - you may want to enhance this to handle multiple topics
        const firstTopic = topics[0];
        
        try {
            // Use window.location instead of router to avoid possible router issues
            window.location.href = `/course/${encodeURIComponent(exam.topics[0].courses.title)}/topic/${encodeURIComponent(firstTopic.title)}/practice-exam`;
            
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

    // Add useEffect to handle URL parameter changes
    useEffect(() => {
        const searchParams = new URLSearchParams(window.location.search);
        const tab = searchParams.get('tab');
        if (tab) {
            setActiveTab(tab);
        }
    }, []);

    // Modify tab click handlers to update URL
    const handleTabChange = (tab) => {
        setActiveTab(tab);
        // Remove router.push which might be causing navigation issues
        // router.push(`/lsession?tab=${tab}`, undefined, { shallow: true });
    };

    // New function to fetch courses for prestudy tab
    const fetchCoursesAndTopics = async () => {
        try {
            const { data: coursesData, error: coursesError } = await supabase
                .from("courses")
                .select("id, title");
            
            if (coursesError) throw coursesError;
            
            setCourses(coursesData || []);
        } catch (error) {
            console.error("Error fetching courses:", error);
            toast.error("Failed to load courses");
        }
    };

    // New function to fetch topics when a course is selected
    const fetchTopicsForCourse = async (courseId, courseTitle) => {
        try {
            const { data: topicsData, error: topicsError } = await supabase
                .from("topics")
                .select("id, title")
                .eq("course_id", courseId);
            
            if (topicsError) throw topicsError;
            
            setTopics(topicsData || []);
            setSelectedCourseTitle(courseTitle);
            
            // Initialize expanded state
            const initialExpandedState = {};
            topicsData.forEach(topic => {
                initialExpandedState[topic.id] = false;
            });
            setExpandedTopics(initialExpandedState);
        } catch (error) {
            console.error("Error fetching topics:", error);
            toast.error("Failed to load topics");
        }
    };

    // New function to toggle topic expansion
    const toggleTopicExpansion = (topicId) => {
        setExpandedTopics(prev => ({
            ...prev,
            [topicId]: !prev[topicId]
        }));
    };

    // New function to fetch lessons with prestudy for a topic
    const fetchLessonsWithPrestudy = async (topicId, topicTitle) => {
        try {
            setLoadingPrestudy(true);
            const { data: lessonsData, error: lessonsError } = await supabase
                .from("lessons")
                .select("id, title, prestudy, created_at")
                .eq("topic_id", topicId);
            
            if (lessonsError) throw lessonsError;
            
            setLessonsWithPrestudy(lessonsData || []);
            setSelectedTopicTitle(topicTitle);
            setSelectedLesson(null);
            setPrestudyContent('');
        } catch (error) {
            console.error("Error fetching lessons with prestudy:", error);
            toast.error("Failed to load lessons");
        } finally {
            setLoadingPrestudy(false);
        }
    };

    // New function to select a lesson and show its prestudy
    const handleSelectPrestudy = (lesson) => {
        setSelectedLesson(lesson);
        setPrestudyContent(lesson.prestudy || '');
    };

    // New function to generate prestudy for a lesson
    const generatePrestudy = async (lesson) => {
        try {
            setIsGeneratingPrestudy(true);
            
            const response = await fetch('/api/generate-prestudy', {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                },
                body: JSON.stringify({
                    lessonId: lesson.id,
                    title: lesson.title,
                    topicTitle: selectedTopicTitle,
                    courseTitle: selectedCourseTitle
                }),
            });
            
            const data = await response.json();
            
            if (!response.ok) {
                throw new Error(data.error || 'Failed to generate prestudy');
            }
            
            // Update the UI with the generated prestudy
            setPrestudyContent(data.prestudy);
            
            // Update the lesson in state
            setLessonsWithPrestudy(prevLessons => 
                prevLessons.map(l => 
                    l.id === lesson.id ? { ...l, prestudy: data.prestudy } : l
                )
            );
            
            // Update the selected lesson
            setSelectedLesson(prev => ({ ...prev, prestudy: data.prestudy }));
            
            // Save to database
            const { error: saveError } = await supabase
                .from("lessons")
                .update({ prestudy: data.prestudy })
                .eq("id", lesson.id);
            
            if (saveError) {
                console.error("Error saving prestudy:", saveError);
                toast.error("Generated prestudy but failed to save. Try again.");
                return;
            }
            
            toast.success("Prestudy generated successfully!");
            
        } catch (error) {
            console.error("Error generating prestudy:", error);
            toast.error(error.message || "Failed to generate prestudy");
        } finally {
            setIsGeneratingPrestudy(false);
        }
    };

    // New function to save edited prestudy
    const savePrestudy = async () => {
        if (!selectedLesson) return;
        
        try {
            setIsGeneratingPrestudy(true);
            
            // Save to database
            const { error } = await supabase
                .from("lessons")
                .update({ prestudy: prestudyContent })
                .eq("id", selectedLesson.id);
            
            if (error) {
                throw error;
            }
            
            // Update the lesson in state
            setLessonsWithPrestudy(prevLessons => 
                prevLessons.map(l => 
                    l.id === selectedLesson.id ? { ...l, prestudy: prestudyContent } : l
                )
            );
            
            // Update the selected lesson
            setSelectedLesson(prev => ({ ...prev, prestudy: prestudyContent }));
            
            toast.success("Prestudy saved successfully!");
            
        } catch (error) {
            console.error("Error saving prestudy:", error);
            toast.error("Failed to save prestudy");
        } finally {
            setIsGeneratingPrestudy(false);
        }
    };

    // Load courses when prestudy tab is selected
    useEffect(() => {
        if (activeTab === "prestudy") {
            fetchCoursesAndTopics();
        }
    }, [activeTab]);

    // Add prestudy tab to mobile dropdown menu items
    const mobilePrestudyButton = (
        <button
            className={`w-full text-left px-4 py-3 flex items-center ${activeTab === "prestudy" ? "bg-blue-50" : "hover:bg-gray-50"}`}
            onClick={() => {
                handleTabChange("prestudy");
                setMobileMenuOpen(false);
            }}
        >
            <FaBrain className="mr-3 text-blue-500" />
            <span>Prestudy</span>
        </button>
    );

    // Add prestudy to desktop tabs
    const desktopPrestudyButton = (
        <button
            className={`px-3 py-2 flex items-center text-sm sm:text-base sm:px-4 ${
                activeTab === "prestudy" 
                    ? "text-blue-600 border-b-2 border-blue-500 font-medium" 
                    : "text-gray-600 hover:text-blue-500"
            }`}
            onClick={() => handleTabChange("prestudy")}
        >
            <div className="flex items-center gap-1 sm:gap-2">
                <FaBrain className="text-xs sm:text-base" />
                <span className="whitespace-nowrap">Prestudy</span>
            </div>
        </button>
    );

    // Get current user for creating topics and lessons
    useEffect(() => {
        const getCurrentUser = async () => {
            const { data: { session } } = await supabase.auth.getSession();
            if (session?.user) {
                setCurrentUser(session.user);
            }
        };
        
        getCurrentUser();
    }, []);

    // Add new function to create a topic
    const handleAddTopic = async () => {
        if (!newTopicTitle || !selectedCourse || !currentUser) {
            toast.error('Please provide a topic title and select a course');
            return;
        }

        try {
            const { data, error } = await supabase
                .from("topics")
                .insert([{ 
                    title: newTopicTitle, 
                    course_id: selectedCourse, 
                    uid: currentUser.id,
                }])
                .select();

            if (error) {
                console.error("Error adding topic:", error);
                toast.error('Failed to create topic. Please try again.');
                return;
            }

            if (data && data[0]) {
                // Update topics list
                setTopics(prevTopics => [...prevTopics, data[0]]);
                
                // Initialize expanded state for new topic
                setExpandedTopics(prev => ({
                    ...prev,
                    [data[0].id]: true
                }));
                
                // Reset form
                setNewTopicTitle("");
                setIsAddingTopic(false);
                
            }
        } catch (error) {
            console.error("Error adding topic:", error);
            toast.error('An unexpected error occurred. Please try again.');
        }
    };

    // Add new function to create a lesson
    const handleAddLesson = async () => {
        if (!newLessonTitle || !selectedTopicTitle || !currentUser) {
            toast.error('Please provide a lesson title and select a topic');
            return;
        }

        try {
            // Find the selected topic id
            const selectedTopicId = topics.find(t => t.title === selectedTopicTitle)?.id;
            
            if (!selectedTopicId) {
                toast.error('Invalid topic selected');
                return;
            }

            const { data, error } = await supabase
                .from("lessons")
                .insert([{ 
                    title: newLessonTitle, 
                    topic_id: selectedTopicId,
                    uid: currentUser.id,
                    status: 0,
                    created_at: new Date().toISOString()
                }])
                .select();

            if (error) {
                console.error("Error adding lesson:", error);
                toast.error('Failed to create lesson. Please try again.');
                return;
            }

            if (data && data[0]) {
                // Update lessons list
                setLessonsWithPrestudy(prevLessons => [...prevLessons, data[0]]);
                
                // Reset form
                setNewLessonTitle("");
                setIsAddingLesson(false);
                            }
        } catch (error) {
            console.error("Error adding lesson:", error);
            toast.error('An unexpected error occurred. Please try again.');
        }
    };

    // Function to format markdown-like text for display without ReactMarkdown
    const formatPrestudyContent = (content) => {
        if (!content) return '';
        
        // Split into lines
        const lines = content.split('\n');
        
        // Process each line to add basic styling
        return lines.map((line, index) => {
            // Heading 1
            if (line.startsWith('# ')) {
                return (
                    <h1 key={index} className="text-xl font-bold mb-3">
                        {line.substring(2)}
                    </h1>
                );
            }
            
            // Heading 2
            if (line.startsWith('## ')) {
                return (
                    <h2 key={index} className="text-lg font-bold mb-2 mt-4">
                        {line.substring(3)}
                    </h2>
                );
            }
            
            // Heading 3
            if (line.startsWith('### ')) {
                return (
                    <h3 key={index} className="text-base font-bold mb-2 mt-3">
                        {line.substring(4)}
                    </h3>
                );
            }
            
            // List item
            if (line.startsWith('- ')) {
                return (
                    <div key={index} className="flex mb-1">
                        <span className="mr-2">•</span>
                        <span>{line.substring(2)}</span>
                    </div>
                );
            }
            
            // Empty line
            if (line.trim() === '') {
                return <div key={index} className="h-4"></div>;
            }
            
            // Regular paragraph
            return <p key={index} className="mb-2">{line}</p>;
        });
    };

    return (
        <div className="p-4">
            <div className="absolute top-4 left-4">
                <Link href={"/dashboard"} className="font-bold hover:underline h-12 w-12">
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
                    onClick={(e) => {
                        e.preventDefault();
                        setMobileMenuOpen(!mobileMenuOpen);
                    }}
                >
                    <div className="flex items-center">
                        {activeTab === "tasks" && <FaBook className="mr-2" />}
                        {activeTab === "lessons" && <FaBook className="mr-2" />}
                        {activeTab === "flashcards" && <IoMdFlashlight className="mr-2" />}
                        {activeTab === "practicequestions" && <FaClipboardCheck className="mr-2" />}
                        {activeTab === "practiceexams" && <FaGraduationCap className="mr-2" />}
                        {activeTab === "prestudy" && <FaBrain className="mr-2" />}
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
                                handleTabChange("tasks");
                                setMobileMenuOpen(false);
                            }}
                        >
                            <FaBook className="mr-3 text-blue-500" />
                            <span>Assignments & Exams</span>
                        </button>
                        
                        <button
                            className={`w-full text-left px-4 py-3 flex items-center ${activeTab === "lessons" ? "bg-blue-50" : "hover:bg-gray-50"}`}
                            onClick={() => {
                                handleTabChange("lessons");
                                setMobileMenuOpen(false);
                            }}
                        >
                            <FaBook className="mr-3 text-blue-500" />
                            <span>Lessons</span>
                        </button>
                        
                        <button
                            className={`w-full text-left px-4 py-3 flex items-center ${activeTab === "flashcards" ? "bg-blue-50" : "hover:bg-gray-50"}`}
                            onClick={() => {
                                handleTabChange("flashcards");
                                setMobileMenuOpen(false);
                            }}
                        >
                            <IoMdFlashlight className="mr-3 text-blue-500" />
                            <span>Flashcards</span>
                        </button>
                        
                        <button
                            className={`w-full text-left px-4 py-3 flex items-center ${activeTab === "practicequestions" ? "bg-blue-50" : "hover:bg-gray-50"}`}
                            onClick={() => {
                                handleTabChange("practicequestions");
                                setMobileMenuOpen(false);
                            }}
                        >
                            <FaClipboardCheck className="mr-3 text-blue-500" />
                            <span>Practice Questions</span>
                        </button>
                        
                        <button
                            className={`w-full text-left px-4 py-3 flex items-center ${activeTab === "practiceexams" ? "bg-blue-50" : "hover:bg-gray-50"}`}
                            onClick={() => {
                                handleTabChange("practiceexams");
                                setMobileMenuOpen(false);
                            }}
                        >
                            <FaGraduationCap className="mr-3 text-blue-500" />
                            <span>Practice Exams</span>
                        </button>

                        {mobilePrestudyButton}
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
                    onClick={() => handleTabChange("tasks")}
                >
                    <div className="flex items-center gap-1 sm:gap-2">
                        <FaBook className="text-xs sm:text-base" />
                        <span className="whitespace-nowrap">Assignments & Exams</span>
                    </div>
                </button>

                <button
                    className={`px-3 py-2 flex items-center text-sm sm:text-base sm:px-4 ${
                        activeTab === "lessons" 
                            ? "text-blue-600 border-b-2 border-blue-500 font-medium" 
                            : "text-gray-600 hover:text-blue-500"
                    }`}
                    onClick={() => handleTabChange("lessons")}
                >
                    <div className="flex items-center gap-1 sm:gap-2">
                        <FaBook className="text-xs sm:text-base" />
                        <span className="whitespace-nowrap">Lessons</span>
                    </div>
                </button>
                <button
                    className={`px-3 py-2 flex items-center text-sm sm:text-base sm:px-4 ${
                        activeTab === "flashcards" 
                            ? "text-blue-600 border-b-2 border-blue-500 font-medium" 
                            : "text-gray-600 hover:text-blue-500"
                    }`}
                    onClick={() => handleTabChange("flashcards")}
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
                    onClick={() => handleTabChange("practicequestions")}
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
                    onClick={() => handleTabChange("practiceexams")}
                >
                    <div className="flex items-center gap-1 sm:gap-2">
                        <FaGraduationCap className="text-xs sm:text-base" />
                        <span className="whitespace-nowrap">Exams</span>
                    </div>
                </button>
                
                {desktopPrestudyButton}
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
                                    onTaskMoved={(updatedLesson) => {
                                        // Update local state when lesson status changes
                                        setTodayLessons(prevLessons => 
                                            prevLessons.map(lesson => 
                                                lesson.id === updatedLesson.id 
                                                    ? { ...lesson, status: updatedLesson.status } 
                                                    : lesson
                                            )
                                        );
                                    }}
                                    onAddTask={(newLesson) => {
                                        // Only add finished lessons (status 2) if created within past 7 days
                                        if (newLesson.status === 2) {
                                            const lessonDate = new Date(newLesson.created_at);
                                            const sevenDaysAgo = new Date();
                                            sevenDaysAgo.setDate(sevenDaysAgo.getDate() - 7);
                                            
                                            if (lessonDate >= sevenDaysAgo) {
                                                setTodayLessons(prevLessons => [...prevLessons, newLesson]);
                                                toast.success("Lesson added successfully");
                                            }
                                        } else {
                                            // For status 0 and 1, add all lessons regardless of date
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
                            onTaskMoved={(updatedTask) => {
                                // Update local state when task status changes
                                setData(prevData => {
                                    const newData = { ...prevData };
                                    if (updatedTask.type === "assignment") {
                                        newData.assignments = newData.assignments.map(item => 
                                            item.id === updatedTask.id ? { ...item, status: updatedTask.status } : item
                                        );
                                    } else if (updatedTask.type === "exam") {
                                        newData.exams = newData.exams.map(item => 
                                            item.id === updatedTask.id ? { ...item, status: updatedTask.status } : item
                                        );
                                    }
                                    return newData;
                                });
                            }}
                        />
                    </div>
                )}

                {/* Flashcards Tab */}
                {activeTab === "flashcards" && (
                    <div>
                        <h2 className="text-xl font-semibold mb-4">Flashcards</h2>
                        
                        {/* Flashcard Modes - Made responsive for mobile */}
                        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4 mb-6">
                            <Link 
                                href={getMergedFlashcardsUrl("flashcards")}
                                className={`flex flex-col items-center justify-center p-4 sm:p-6 bg-white rounded-lg shadow-md border hover:shadow-lg transition ${
                                    selectedLessons.length === 0 ? "opacity-50 cursor-not-allowed" : ""
                                }`}
                                onClick={e => {
                                    if (selectedLessons.length === 0) {
                                        e.preventDefault();
                                        return false;
                                    }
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
                                    if (selectedLessons.length === 0) {
                                        e.preventDefault();
                                        return false;
                                    }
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
                                    if (selectedLessons.length === 0) {
                                        e.preventDefault();
                                        return false;
                                    }
                                }}
                            >
                                <FaQuestion className="text-2xl sm:text-3xl mb-2 text-purple-500" />
                                <h3 className="font-medium text-sm sm:text-base">Test Mode</h3>
                                <p className="text-xs sm:text-sm text-gray-500 text-center mt-1">
                                    Test your knowledge
                                </p>
                            </Link>
                            
                            <div className="relative">
                                <button 
                                    className={`w-full h-full flex flex-col items-center justify-center p-4 sm:p-6 bg-white rounded-lg shadow-md border hover:shadow-lg transition ${
                                        selectedLessons.length === 0 ? "opacity-50 cursor-not-allowed" : ""
                                    }`}
                                    onClick={(e) => {
                                        e.preventDefault();
                                        if (selectedLessons.length === 0) return;
                                        setGameMenuOpen(prevState => !prevState);
                                    }}
                                >
                                    <MdGames className="text-2xl sm:text-3xl mb-2 text-orange-500" />
                                    <h3 className="font-medium text-sm sm:text-base">Games</h3>
                                    <p className="text-xs sm:text-sm text-gray-500 text-center mt-1">
                                        Fun ways to test your knowledge
                                    </p>
                                </button>
                                
                                {/* Game selection dropdown */}
                                {gameMenuOpen && selectedLessons.length > 0 && (
                                    <div className="absolute top-full left-0 w-full mt-1 bg-white rounded-lg shadow-lg border z-10">
                                        <Link 
                                            href={getMatchingGameUrl()}
                                            className="flex items-center p-3 hover:bg-gray-50 transition"
                                            onClick={() => setGameMenuOpen(false)}
                                        >
                                            <MdGames className="text-orange-500 mr-2" />
                                            <span>Matching Game</span>
                                        </Link>
                                        <Link 
                                            href={`/flashcard-race?exam_id=${selectedLessons[0]}`}
                                            className="flex items-center p-3 hover:bg-gray-50 transition"
                                            onClick={() => setGameMenuOpen(false)}
                                        >
                                            <MdGames className="text-purple-500 mr-2" />
                                            <span>Flashcard Race</span>
                                        </Link>
                                        <Link 
                                            href={`/timed-challenge?exam_id=${selectedLessons[0]}`}
                                            className="flex items-center p-3 hover:bg-gray-50 transition"
                                            onClick={() => setGameMenuOpen(false)}
                                        >
                                            <MdTimer className="text-blue-500 mr-2" />
                                            <span>Timed Challenge</span>
                                        </Link>
                                    </div>
                                )}
                            </div>
                        </div>

                        {/* Flashcard Sets Section */}
                        <div className="bg-white p-3 sm:p-4 rounded-lg shadow-md border mb-6">
                            <div className="flex items-center mb-4">
                                <IoMdFlashlight className="text-xl sm:text-2xl mr-2 text-blue-500" />
                                <h3 className="text-base sm:text-lg font-medium">Available Flashcard Sets</h3>
                            </div>
                            <p className="text-xs sm:text-sm text-gray-600 mb-4">
                                Select a flashcard set to study.
                            </p>
                            
                            <div className="overflow-y-auto">
                                {flashcardLessons.length > 0 ? (
                                    <div className="grid gap-3">
                                        {flashcardLessons.map(exam => (
                                            <div 
                                                key={exam.id}
                                                className={`p-3 border rounded-lg flex items-center justify-between cursor-pointer transition ${
                                                    selectedLessons.includes(exam.id) 
                                                        ? "bg-blue-50 border-blue-200" 
                                                        : "bg-white hover:bg-gray-50"
                                                }`}
                                                onClick={(e) => {
                                                    e.preventDefault();
                                                    toggleLessonSelection(exam.id);
                                                }}
                                            >
                                                <div className="flex items-center">
                                                    <div className={`w-5 h-5 rounded-full border-2 mr-3 flex items-center justify-center ${
                                                        selectedLessons.includes(exam.id) 
                                                            ? "border-blue-500 bg-blue-500" 
                                                            : "border-gray-300"
                                                    }`}>
                                                        {selectedLessons.includes(exam.id) && (
                                                            <FaCheck className="text-white text-sm" />
                                                        )}
                                                    </div>
                                                    <div>
                                                        <div className="font-medium">{exam.title}</div>
                                                        <div className="text-sm text-gray-500">
                                                            {exam.questionCount} questions
                                                        </div>
                                                    </div>
                                                </div>
                                                <div className="text-sm text-gray-500">
                                                    {new Date(exam.updated_at).toLocaleDateString()}
                                                </div>
                                            </div>
                                        ))}
                                    </div>
                                ) : (
                                    <div className="text-center py-8 text-gray-500">
                                        <p>No flashcard sets found.</p>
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
                        
                        {/* Practice Question Modes */}
                        <div className="grid grid-cols-1 sm:grid-cols-2 sm:grid-cols-3 gap-3 sm:gap-4 mb-6">
                            <Link 
                                href={getMergedPracticeQuestionsUrl("flashcards")}
                                className={`flex flex-col items-center justify-center p-4 sm:p-6 bg-white rounded-lg shadow-md border hover:shadow-lg transition ${
                                    selectedPracticeLessons.length === 0 ? "opacity-50 cursor-not-allowed" : ""
                                }`}
                                onClick={e => {
                                    if (selectedPracticeLessons.length === 0) {
                                        e.preventDefault();
                                        return false;
                                    }
                                }}
                            >
                                <FaClipboardCheck className="text-2xl sm:text-3xl mb-2 text-blue-500" />
                                <h3 className="font-medium text-sm sm:text-base">Flashcards</h3>
                                <p className="text-xs sm:text-sm text-gray-500 text-center mt-1">
                                    Practice at your own pace
                                </p>
                            </Link>
                            
                            <Link 
                                href={getMergedPracticeQuestionsUrl("learning")}
                                className={`flex flex-col items-center justify-center p-4 sm:p-6 bg-white rounded-lg shadow-md border hover:shadow-lg transition ${
                                    selectedPracticeLessons.length === 0 ? "opacity-50 cursor-not-allowed" : ""
                                }`}
                                onClick={e => {
                                    if (selectedPracticeLessons.length === 0) {
                                        e.preventDefault();
                                        e.stopPropagation();
                                        return false;
                                    }
                                }}
                            >
                                <FaGraduationCap className="text-2xl sm:text-3xl mb-2 text-green-500" />
                                <h3 className="font-medium text-sm sm:text-base">Learning Mode</h3>
                                <p className="text-xs sm:text-sm text-gray-500 text-center mt-1">
                                    Space-repetition based learning
                                </p>
                            </Link>
                            
                            <Link 
                                href={getMergedPracticeQuestionsUrl("test")}
                                className={`flex flex-col items-center justify-center p-4 sm:p-6 bg-white rounded-lg shadow-md border hover:shadow-lg transition ${
                                    selectedPracticeLessons.length === 0 ? "opacity-50 cursor-not-allowed" : ""
                                }`}
                                onClick={e => {
                                    if (selectedPracticeLessons.length === 0) {
                                        e.preventDefault();
                                        return false;
                                    }
                                }}
                            >
                                <FaQuestion className="text-2xl sm:text-3xl mb-2 text-purple-500" />
                                <h3 className="font-medium text-sm sm:text-base">Test Mode</h3>
                                <p className="text-xs sm:text-sm text-gray-500 text-center mt-1">
                                    Test your knowledge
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
                                Select topics to practice questions from your lessons.
                            </p>
                            
                            <div className="overflow-y-auto">
                                {Object.keys(groupedPracticeQuestions).length > 0 ? (
                                    <div className="space-y-4">
                                        {Object.entries(groupedPracticeQuestions).map(([courseName, examGroups]) => (
                                            <div key={courseName} className="border rounded-md overflow-hidden">
                                                {/* Course Header */}
                                                <div 
                                                    className="bg-gray-100 p-3 flex items-center justify-between cursor-pointer hover:bg-gray-200"
                                                    onClick={(e) => {
                                                        e.preventDefault();
                                                        togglePracticeCourseExpansion(courseName);
                                                    }}
                                                >
                                                    <div className="font-medium flex items-center">
                                                        {expandedPracticeCourses[courseName] ? 
                                                            <FaChevronDown className="mr-2 text-blue-500" /> : 
                                                            <FaChevronRight className="mr-2 text-blue-500" />
                                                        }
                                                        {courseName}
                                                    </div>
                                                    <div className="text-sm text-gray-500">
                                                        {Object.keys(examGroups).length} exams
                                                    </div>
                                                </div>
                                                
                                                {/* Course Content - Exams and Topics */}
                                                {expandedPracticeCourses[courseName] && (
                                                    <div className="divide-y">
                                                        {Object.entries(examGroups).map(([examName, examData]) => {
                                                            const topics = examData.topics;
                                                            const totalTopics = Object.keys(topics).length;
                                                            
                                                            // Calculate total questions for this exam
                                                            const totalQuestions = Object.values(topics).reduce((sum, topic) => 
                                                                sum + topic.lessons.reduce((lessonSum, lesson) => 
                                                                    lessonSum + (lesson.questionCount || 0), 0
                                                                ), 0
                                                            );
                                                            
                                                            return (
                                                                <div key={examName} className="bg-white">
                                                                    <div className="p-3 border-b bg-gray-50">
                                                                        <div className="flex items-center justify-between">
                                                                            <div>
                                                                                <div className="font-medium">{examName}</div>
                                                                                <div className="text-xs text-gray-500">
                                                                                    {totalTopics} topics · {totalQuestions} questions
                                                                                </div>
                                                                            </div>
                                                                        </div>
                                                                    </div>
                                                                    
                                                                    {/* Topics List */}
                                                                    <div className="pl-4">
                                                                        {Object.entries(topics).map(([topicId, topicData]) => {
                                                                            const topicQuestions = topicData.lessons.reduce((sum, lesson) => 
                                                                                sum + (lesson.questionCount || 0), 0
                                                                            );
                                                                            
                                                                            return (
                                                                                <div 
                                                                                    key={topicId}
                                                                                    className={`p-3 border-b cursor-pointer transition ${
                                                                                        selectedPracticeLessons.includes(topicId) 
                                                                                            ? "bg-blue-50" 
                                                                                            : "hover:bg-gray-50"
                                                                                    }`}
                                                                                    onClick={(e) => {
                                                                                        e.preventDefault();
                                                                                        handlePracticeLessonToggle(topicId);
                                                                                    }}
                                                                                >
                                                                                    <div className="flex items-center justify-between">
                                                                                        <div className="flex items-center">
                                                                                            {selectedPracticeLessons.includes(topicId) && (
                                                                                                <FaPlayCircle className="mr-2 text-blue-500" />
                                                                                            )}
                                                                                            <div>
                                                                                                <div className="font-medium">{topicData.name}</div>
                                                                                                <div className="text-xs text-gray-500">
                                                                                                    {topicQuestions} questions from {topicData.lessons.length} lessons
                                                                                                </div>
                                                                                            </div>
                                                                                        </div>
                                                                                    </div>
                                                                                </div>
                                                                            );
                                                                        })}
                                                                    </div>
                                                                </div>
                                                            );
                                                        })}
                                                    </div>
                                                )}
                                            </div>
                                        ))}
                                    </div>
                                ) : (
                                    <div className="text-center py-8 text-gray-500">
                                        <p>No practice questions found.</p>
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
                        ) : Object.keys(practiceExams).length > 0 ? (
                            <div className="space-y-3 sm:space-y-4">
                                {Object.entries(practiceExams).map(([courseName, exams]) => (
                                    <div key={courseName} className="border rounded-lg shadow-sm p-4">
                                        <h3 className="font-semibold text-lg mb-3">{courseName}</h3>
                                        <div className="grid grid-cols-1 gap-3 sm:gap-4">
                                            {exams.map(exam => (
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
                                                            <h3 className="font-semibold text-base sm:text-lg">
                                                                <Link href={`/exam/${exam.id}`} className="text-blue-600 hover:underline">
                                                                    {exam.title}
                                                                </Link>
                                                            </h3>
                                                            <div className="text-xs sm:text-sm text-gray-600 mt-1">
                                                                <div className="flex flex-wrap items-center mt-1 gap-2">
                                                                    {exam.daysUntil !== null ? (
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
                                                                    ) : null}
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
                                                        <div className="p-4 bg-gray-50 border-t flex justify-end gap-2 items-center">
                                                            <button
                                                                onClick={() => {
                                                                    setSelectedExamForFeynman(exam);
                                                                    setFeynmanModalOpen(true);
                                                                }}
                                                                className="px-4 py-2 bg-green-600 text-white rounded font-medium transition flex items-center hover:bg-green-700"
                                                            >
                                                                <FaComments className="mr-2" />
                                                                Talk with Feynman
                                                            </button>
                                                            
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
                                ))}
                            </div>
                        ) : (
                            <div className="bg-gray-50 p-6 rounded-lg text-center">
                                <h3 className="text-lg font-medium text-gray-600 mb-2">No upcoming exams found</h3>
                                <p className="text-gray-500">Check back later for upcoming exams or ask your instructor to schedule exams.</p>
                            </div>
                        )}
                    </div>
                )}

                {/* Prestudy Tab */}
                {activeTab === "prestudy" && (
                    <div>
                        <h2 className="text-xl font-semibold mb-4">Prestudy Materials</h2>
                        <p className="text-gray-600 mb-6">
                            Create and edit prestudy materials to prepare for your lessons. A good prestudy will help you
                            get familiar with key concepts before diving deep into the full material.
                        </p>
                        
                        <div className="grid md:grid-cols-3 gap-6">
                            {/* Left Panel - Course/Topic Selection */}
                            <div className="md:col-span-1 bg-white rounded-lg shadow border p-4">
                                <div className="flex justify-between items-center mb-4">
                                    <h3 className="font-medium text-lg">Select Course & Topic</h3>
                                    
                                    {selectedCourse && !isAddingTopic && (
                                        <button
                                            className="p-1.5 text-blue-600 hover:bg-blue-50 rounded-full transition"
                                            onClick={() => setIsAddingTopic(true)}
                                            title="Add new topic"
                                        >
                                            <FaPlus />
                                        </button>
                                    )}
                                </div>
                                
                                {/* Course Selection */}
                                <div className="mb-4">
                                    <label className="block text-sm font-medium text-gray-700 mb-1">
                                        Course
                                    </label>
                                    <select
                                        className="w-full p-2 border rounded-md"
                                        value={selectedCourse || ""}
                                        onChange={(e) => {
                                            const courseId = e.target.value;
                                            if (courseId) {
                                                setSelectedCourse(courseId);
                                                const course = courses.find(c => c.id === parseInt(courseId));
                                                fetchTopicsForCourse(courseId, course?.title || '');
                                            } else {
                                                setSelectedCourse(null);
                                                setTopics([]);
                                                setLessonsWithPrestudy([]);
                                                setSelectedLesson(null);
                                                setPrestudyContent('');
                                            }
                                        }}
                                    >
                                        <option value="">Select a course</option>
                                        {courses.map(course => (
                                            <option key={course.id} value={course.id}>
                                                {course.title}
                                            </option>
                                        ))}
                                    </select>
                                </div>
                                
                                {/* Add Topic Form */}
                                {isAddingTopic && (
                                    <div className="mb-4 p-3 bg-blue-50 rounded-md border border-blue-100">
                                        <div className="font-medium text-sm text-blue-700 mb-2">Add New Topic</div>
                                        <input
                                            type="text"
                                            value={newTopicTitle}
                                            onChange={(e) => setNewTopicTitle(e.target.value)}
                                            placeholder="Topic title"
                                            className="w-full p-2 mb-2 border rounded-md"
                                        />
                                        <div className="flex justify-end gap-2">
                                            <button
                                                className="px-3 py-1.5 text-sm text-gray-600 hover:bg-gray-100 rounded border transition"
                                                onClick={() => {
                                                    setIsAddingTopic(false);
                                                    setNewTopicTitle('');
                                                }}
                                            >
                                                Cancel
                                            </button>
                                            <button
                                                className="px-3 py-1.5 text-sm bg-blue-600 text-white rounded hover:bg-blue-700 transition"
                                                onClick={handleAddTopic}
                                            >
                                                Add Topic
                                            </button>
                                        </div>
                                    </div>
                                )}
                                
                                {/* Topic List */}
                                {selectedCourse && (
                                    <div>
                                        <label className="block text-sm font-medium text-gray-700 mb-2">
                                            Topics
                                        </label>
                                        
                                        {topics.length > 0 ? (
                                            <div className="border rounded-md overflow-hidden divide-y">
                                                {topics.map(topic => (
                                                    <div key={topic.id} className="bg-white">
                                                        <div 
                                                            className="p-3 flex items-center justify-between cursor-pointer hover:bg-gray-50"
                                                            onClick={(e) => {
                                                                e.preventDefault();
                                                                toggleTopicExpansion(topic.id);
                                                            }}
                                                        >
                                                            <span className="font-medium">{topic.title}</span>
                                                            <div>
                                                                {expandedTopics[topic.id] ? (
                                                                    <FaChevronDown className="text-gray-500" />
                                                                ) : (
                                                                    <FaChevronRight className="text-gray-500" />
                                                                )}
                                                            </div>
                                                        </div>
                                                        
                                                        {expandedTopics[topic.id] && (
                                                            <div className="p-3 bg-gray-50 border-t">
                                                                <button
                                                                    className="w-full py-2 px-3 bg-blue-50 text-blue-600 rounded border border-blue-200 hover:bg-blue-100 transition flex items-center justify-center"
                                                                    onClick={() => fetchLessonsWithPrestudy(topic.id, topic.title)}
                                                                >
                                                                    <FaBook className="mr-2" />
                                                                    View Lessons
                                                                </button>
                                                            </div>
                                                        )}
                                                    </div>
                                                ))}
                                            </div>
                                        ) : (
                                            <div className="text-center py-4 text-gray-500 bg-gray-50 rounded-md">
                                                No topics found for this course.
                                            </div>
                                        )}
                                    </div>
                                )}
                            </div>
                            
                            {/* Middle Panel - Lessons */}
                            <div className="md:col-span-1 bg-white rounded-lg shadow border p-4">
                                <div className="flex justify-between items-center mb-4">
                                    <h3 className="font-medium text-lg">
                                        {selectedTopicTitle ? `Lessons: ${selectedTopicTitle}` : 'Lessons'}
                                    </h3>
                                    
                                    {selectedTopicTitle && !isAddingLesson && (
                                        <button
                                            className="p-1.5 text-blue-600 hover:bg-blue-50 rounded-full transition"
                                            onClick={() => setIsAddingLesson(true)}
                                            title="Add new lesson"
                                        >
                                            <FaPlus />
                                        </button>
                                    )}
                                </div>
                                
                                {/* Add Lesson Form */}
                                {isAddingLesson && (
                                    <div className="mb-4 p-3 bg-blue-50 rounded-md border border-blue-100">
                                        <div className="font-medium text-sm text-blue-700 mb-2">Add New Lesson</div>
                                        <input
                                            type="text"
                                            value={newLessonTitle}
                                            onChange={(e) => setNewLessonTitle(e.target.value)}
                                            placeholder="Lesson title"
                                            className="w-full p-2 mb-2 border rounded-md"
                                        />
                                        <div className="flex justify-end gap-2">
                                            <button
                                                className="px-3 py-1.5 text-sm text-gray-600 hover:bg-gray-100 rounded border transition"
                                                onClick={() => {
                                                    setIsAddingLesson(false);
                                                    setNewLessonTitle('');
                                                }}
                                            >
                                                Cancel
                                            </button>
                                            <button
                                                className="px-3 py-1.5 text-sm bg-blue-600 text-white rounded hover:bg-blue-700 transition"
                                                onClick={handleAddLesson}
                                            >
                                                Add Lesson
                                            </button>
                                        </div>
                                    </div>
                                )}
                                
                                {loadingPrestudy ? (
                                    <div className="flex justify-center py-8">
                                        <div className="animate-spin rounded-full h-10 w-10 border-t-2 border-b-2 border-blue-500"></div>
                                    </div>
                                ) : lessonsWithPrestudy.length > 0 ? (
                                    <div className="space-y-2">
                                        {lessonsWithPrestudy.map(lesson => (
                                            <div 
                                                key={lesson.id}
                                                className={`p-3 border rounded-md cursor-pointer transition ${
                                                    selectedLesson?.id === lesson.id 
                                                        ? "border-blue-500 bg-blue-50" 
                                                        : "hover:bg-gray-50"
                                                }`}
                                                onClick={(e) => {
                                                    e.preventDefault();
                                                    handleSelectPrestudy(lesson);
                                                }}
                                            >
                                                <div className="font-medium">{lesson.title}</div>
                                                <div className="text-xs text-gray-500 mt-1">
                                                    {new Date(lesson.created_at).toLocaleDateString()}
                                                </div>
                                                <div className="flex items-center mt-2">
                                                    <div className={`h-2 rounded-full flex-grow ${
                                                        lesson.prestudy ? "bg-green-500" : "bg-gray-300"
                                                    }`}></div>
                                                    <span className="text-xs ml-2">
                                                        {lesson.prestudy ? "Prestudy ready" : "No prestudy"}
                                                    </span>
                                                </div>
                                            </div>
                                        ))}
                                    </div>
                                ) : selectedTopicTitle ? (
                                    <div className="text-center py-8 text-gray-500 bg-gray-50 rounded-md">
                                        <p>No lessons found for this topic.</p>
                                        <p className="text-sm mt-2">Add lessons to create prestudy materials.</p>
                                    </div>
                                ) : (
                                    <div className="text-center py-8 text-gray-500 bg-gray-50 rounded-md">
                                        <p>Select a topic to view its lessons.</p>
                                    </div>
                                )}
                            </div>
                            
                            {/* Right Panel - Prestudy Editor */}
                            <div className="md:col-span-1 bg-white rounded-lg shadow border p-4">
                                <div className="flex justify-between items-center mb-4">
                                    <h3 className="font-medium text-lg">Prestudy Content</h3>
                                    
                                    {selectedLesson && (
                                        <div className="flex gap-2">
                                            <button
                                                className="p-2 text-sm text-blue-600 bg-blue-50 rounded border border-blue-200 hover:bg-blue-100 transition flex items-center"
                                                onClick={() => generatePrestudy(selectedLesson)}
                                                disabled={isGeneratingPrestudy}
                                            >
                                                {isGeneratingPrestudy ? (
                                                    <>
                                                        <div className="animate-spin h-4 w-4 mr-2 border-t-2 border-b-2 border-blue-600 rounded-full"></div>
                                                        Generating...
                                                    </>
                                                ) : (
                                                    <>
                                                        <FaBrain className="mr-2" />
                                                        Generate
                                                    </>
                                                )}
                                            </button>
                                            
                                            <button
                                                className="p-2 text-sm text-green-600 bg-green-50 rounded border border-green-200 hover:bg-green-100 transition flex items-center"
                                                onClick={savePrestudy}
                                                disabled={isGeneratingPrestudy || !selectedLesson}
                                            >
                                                <FaEdit className="mr-2" />
                                                Save
                                            </button>
                                        </div>
                                    )}
                                </div>
                                
                                {selectedLesson ? (
                                    <div>
                                        <div className="bg-gray-50 border rounded-md p-3 mb-4">
                                            <div className="font-medium">{selectedLesson.title}</div>
                                            <div className="text-sm text-gray-500">
                                                {selectedTopicTitle} · {selectedCourseTitle}
                                            </div>
                                        </div>
                                        
                                        <div className="mb-3">
                                            <label className="block text-sm font-medium text-gray-700 mb-2">
                                                Edit Prestudy Content
                                            </label>
                                            <textarea
                                                value={prestudyContent}
                                                onChange={(e) => setPrestudyContent(e.target.value)}
                                                className="w-full h-64 p-3 border rounded-md font-mono text-sm"
                                                placeholder="# Prestudy for this lesson

## Key Concepts
- Concept 1
- Concept 2

## Terminology
- Term 1: Definition
- Term 2: Definition"
                                            ></textarea>
                                        </div>
                                        
                                        <div>
                                            <label className="block text-sm font-medium text-gray-700 mb-2">
                                                Preview
                                            </label>
                                            <div className="border rounded-md p-4 bg-gray-50 prose max-w-none h-64 overflow-y-auto">
                                                {prestudyContent ? (
                                                    <div className="prestudy-content">
                                                        {formatPrestudyContent(prestudyContent)}
                                                    </div>
                                                ) : (
                                                    <div className="text-gray-400 italic">
                                                        Prestudy content will be displayed here
                                                    </div>
                                                )}
                                            </div>
                                        </div>
                                    </div>
                                ) : (
                                    <div className="text-center py-12 text-gray-500 bg-gray-50 rounded-md h-full flex flex-col items-center justify-center">
                                        <FaBrain className="text-3xl mb-3 text-gray-400" />
                                        <p>Select a lesson to view or edit its prestudy content</p>
                                        <p className="text-sm mt-2">
                                            Prestudy helps you prepare for lessons by introducing key concepts
                                        </p>
                                    </div>
                                )}
                            </div>
                        </div>
                    </div>
                )}

            </div>

            {/* Add Feynman Modal at the end of the component, just before the final closing div */}
            <FeynmanModal 
                isOpen={feynmanModalOpen}
                setIsOpen={setFeynmanModalOpen}
                examId={selectedExamForFeynman?.id}
                topicId={selectedExamForFeynman?.topic_id}
            />
        </div>
    );
};

export default ClientLearningSession;