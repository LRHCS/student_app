"use client";
import { useState, useMemo, useEffect } from "react";
import Link from "next/link";
import { DndProvider } from "react-dnd";
import { HTML5Backend } from "react-dnd-html5-backend";
import { MdDelete, MdEdit, MdCheck, MdClose, MdShare, MdAdd } from "react-icons/md";
import { AiOutlinePlus } from "react-icons/ai";
import { supabase } from "../../utils/supabase/client";
import ProfileLink from "../../components/Header";
import PracticeQuestionsList from "./PracticeQuestionsList";
import { useDrag, useDrop } from "react-dnd";
import { CiEdit } from "react-icons/ci";
import ShareExamDialog from "../../components/ShareExamDialog";
import FlashcardList from "./FlashcardList";
import StudyMaterialsSection from "./StudyMaterialsSection";
import { useRouter } from 'next/navigation';
import { FaBookOpen, FaRobot } from 'react-icons/fa';
import { MdAutoAwesome } from 'react-icons/md';
import FeynmanAI from "../../components/FeynmanAI";
import FeynmanModal from '../../components/FeynmanModal';
const STATUS_LABELS = {
    0: "Not Started",
    1: "In Progress",
    2: "Completed",
};

// Helper function to calculate days until a date
const getDaysUntil = (date) => {
    if (!date) return null;
    
    // Ensure we're working with a valid date
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    
    // Parse the date string properly
    const targetDate = new Date(date);
    if (isNaN(targetDate.getTime())) return null;
    
    targetDate.setHours(0, 0, 0, 0);
    const diffTime = targetDate - today;
    const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));
    return diffDays;
};

// Helper function to format days until text
const formatDaysUntil = (daysUntil) => {
    if (daysUntil === null) return 'No date set';
    if (daysUntil < 0) return `${Math.abs(daysUntil)} days ago`;
    if (daysUntil === 0) return 'Today';
    if (daysUntil === 1) return 'Tomorrow';
    return `In ${daysUntil} days`;
};

// Lesson card component (Draggable)
const LessonCard = ({ lesson, moveLesson, exam, onDelete }) => {
    const [{ isDragging }, drag] = useDrag({
        type: "LESSON",
        item: { id: lesson.id, status: lesson.status },
        collect: (monitor) => ({
            isDragging: monitor.isDragging(),
        }),
    });

    // Find the topic for this lesson
    const topic = exam.topics.find(t => t.id === lesson.topic_id);
    
    // Create the URL-safe versions of the course and topic titles
    const courseTitle = encodeURIComponent(topic?.course?.title || '');
    const topicTitle = encodeURIComponent(topic?.title || '');

    return (
        <div
            ref={drag}
            className={`p-3 mb-2 bg-white rounded-md shadow-md cursor-pointer relative 
                ${isDragging ? "opacity-100" : ""} hover:shadow-lg transition-shadow`}
        >
            <Link 
                href={`/course/${courseTitle}/topic/${topicTitle}/notes/${lesson.id}`}
                className="font-semibold block pr-8"
            >
                {lesson.title}
            </Link>
            <button
                onClick={(e) => {
                    e.stopPropagation();
                    e.preventDefault();
                    onDelete(lesson.id);
                }}
                className="absolute top-3 right-3 text-red-500 hover:text-red-700 cursor-pointer"
                title="Delete Lesson"
            >
                <MdDelete />
            </button>
        </div>
    );
};

// Column component (Droppable)
const StatusColumn = ({ status, lessons, moveLesson, exam, addLesson, deleteLesson }) => {
    const [{ isOver }, drop] = useDrop({
        accept: "LESSON",
        drop: (item) => moveLesson(item.id, status),
        collect: (monitor) => ({
            isOver: monitor.isOver(),
        }),
    });
    const [isAddingLesson, setIsAddingLesson] = useState(false);
    const [newLessonTitle, setNewLessonTitle] = useState("");
    const [expandedTopics, setExpandedTopics] = useState(
        exam.topics.reduce((acc, topic) => ({ ...acc, [topic.id]: true }), {})
    );
    const [selectedTopicId, setSelectedTopicId] = useState(null);
    const [error, setError] = useState("");
    const [showTopicSelector, setShowTopicSelector] = useState(false);

    // Group lessons by topic
    const lessonsByTopic = useMemo(() => {
        return lessons.reduce((acc, lesson) => {
            if (!acc[lesson.topic_id]) {
                acc[lesson.topic_id] = [];
            }
            acc[lesson.topic_id].push(lesson);
            return acc;
        }, {});
    }, [lessons]);

    const handleAddLesson = () => {
        setError("");
        if (!selectedTopicId) {
            setError("Please select a topic");
            return;
        }
        if (!newLessonTitle.trim()) {
            setError("Please enter a title");
            return;
        }

        addLesson(status, newLessonTitle.trim(), selectedTopicId);
        setNewLessonTitle("");
        setIsAddingLesson(false);
        setSelectedTopicId(null);
        setShowTopicSelector(false);
    };

    const toggleTopic = (topicId) => {
        setExpandedTopics(prev => ({
            ...prev,
            [topicId]: !prev[topicId]
        }));
    };

    const handleTopicAdd = (topicId) => {
        setError("");
        setSelectedTopicId(topicId);
        setIsAddingLesson(true);
        setShowTopicSelector(false);
    };

    const handleColumnAddClick = () => {
        setError("");
        setIsAddingLesson(true);
        setShowTopicSelector(true);
        setSelectedTopicId(null);
    };

    const cancelAddLesson = () => {
        setIsAddingLesson(false);
        setNewLessonTitle("");
        setSelectedTopicId(null);
        setShowTopicSelector(false);
        setError("");
    };

    return (
        <div 
            ref={drop} 
            className={`w-full p-4 bg-gray-100 rounded-md ${isOver ? "bg-gray-200" : ""}
                mb-4 md:mb-0 md:mr-4 last:mr-0`}
        >
            <div className="flex items-center justify-between mb-4">
                <h2 className="text-lg font-bold">{STATUS_LABELS[status]}</h2>
                <button 
                    onClick={handleColumnAddClick}
                    className="p-1 text-gray-600 hover:text-gray-800 bg-white rounded-full shadow-sm hover:shadow-md transition-all"
                    title="Add Lesson"
                >
                    <AiOutlinePlus className="text-xl" />
                </button>
            </div>  

            {/* Add Lesson Form at Column Level */}
            {isAddingLesson && showTopicSelector && (
                <div className="mb-4 p-3 bg-white rounded-md shadow-md border border-gray-200 ">
                    <h3 className="font-medium text-gray-700 mb-2">Add Lesson to {STATUS_LABELS[status]}</h3>
                    
                    <div className="mb-3">
                        <label className="block text-sm font-medium text-gray-700 mb-1">Select Topic</label>
                        <select 
                            className="w-full p-2 border rounded mb-2 bg-white"
                            value={selectedTopicId || ""}
                            onChange={(e) => setSelectedTopicId(e.target.value)}
                        >
                            <option value="">-- Select a topic --</option>
                            {exam.topics.map(topic => (
                                <option key={topic.id} value={topic.id}>
                                    {topic.title}
                                </option>
                            ))}
                        </select>
                    </div>
                    
                    <div className="mb-3">
                        <label className="block text-sm font-medium text-gray-700 mb-1">Lesson Title</label>
                        <input
                            type="text"
                            value={newLessonTitle}
                            onChange={(e) => setNewLessonTitle(e.target.value)}
                            placeholder="Enter lesson title..."
                            className="w-full p-2 border rounded mb-2"
                            onKeyDown={(e) => {
                                if (e.key === 'Enter') {
                                    handleAddLesson();
                                } else if (e.key === 'Escape') {
                                    cancelAddLesson();
                                }
                            }}
                        />
                    </div>
                    
                    {error && (
                        <div className="text-red-500 text-sm mb-2">
                            {error}
                        </div>
                    )}
                    
                    <div className="flex justify-end gap-2">
                        <button
                            onClick={cancelAddLesson}
                            className="px-3 py-1 text-sm text-gray-600 hover:text-gray-800"
                        >
                            Cancel
                        </button>
                        <button
                            onClick={handleAddLesson}
                            className="px-3 py-1 text-sm bg-blue-500 text-white rounded hover:bg-blue-600"
                            disabled={!newLessonTitle.trim() || !selectedTopicId}
                        >
                            Add
                        </button>
                    </div>
                </div>
            )}

            <div className="space-y-3">
                {exam.topics.map((topic) => {
                    const topicLessons = lessonsByTopic[topic.id] || [];
                    const hasLessons = topicLessons.length > 0;

                    return (
                        <div key={topic.id} className="bg-white rounded-lg overflow-hidden shadow-sm">
                            <div 
                                className="flex items-center justify-between p-2 bg-gray-50 cursor-pointer hover:bg-gray-100 transition-colors"
                                onClick={() => toggleTopic(topic.id)}
                            >
                                <h3 className="font-medium text-gray-700 truncate">{topic.title}</h3>
                                <div className="flex items-center">
                                    <span className="text-sm text-gray-500 mr-2 truncate">
                                        {topicLessons.length} {topicLessons.length === 1 ? 'note' : 'notes'}
                                    </span>
                                    <svg 
                                        className={`w-4 h-4 text-gray-500 transform transition-transform ${expandedTopics[topic.id] ? 'rotate-180' : ''}`}
                                        fill="none" 
                                        stroke="currentColor" 
                                        viewBox="0 0 24 24"
                                    >
                                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M19 9l-7 7-7-7" />
                                    </svg>
                                </div>
                            </div>
                            {expandedTopics[topic.id] && (
                                <div className="p-2 space-y-2">
                                    {topicLessons.map((lesson) => (
                                        <LessonCard
                                            key={lesson.id}
                                            lesson={lesson}
                                            moveLesson={moveLesson}
                                            exam={exam}
                                            onDelete={deleteLesson}
                                        />
                                    ))}
                                    {topicLessons.length === 0 && !isAddingLesson && (
                                        <div className="text-gray-500 text-sm text-center py-2">
                                            No notes yet
                                        </div>
                                    )}
                                    
                                </div>
                            )}
                        </div>
                    );
                })}
            </div>
        </div>
    );
};

// Add this new component before the ExamClient component
const TopicDialog = ({ isOpen, onClose, onAdd, exam }) => {
    const [title, setTitle] = useState("");
    const [error, setError] = useState("");
    const [isSubmitting, setIsSubmitting] = useState(false);

    const handleSubmit = async (e) => {
        e.preventDefault();
        setError("");
        setIsSubmitting(true);

        try {
            await onAdd(title);
            setTitle("");
            onClose();
        } catch (err) {
            setError(err.message || "Failed to add topic");
        } finally {
            setIsSubmitting(false);
        }
    };

    if (!isOpen) return null;

    return (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
            <div className="bg-white rounded-lg p-6 w-full max-w-md">
                <h2 className="text-xl font-bold mb-4">Add New Topic</h2>
                <form onSubmit={handleSubmit}>
                    <div className="mb-4">
                        <label className="block text-sm font-medium text-gray-700 mb-1">
                            Topic Title
                        </label>
                        <input
                            type="text"
                            value={title}
                            onChange={(e) => setTitle(e.target.value)}
                            className="w-full p-2 border rounded"
                            placeholder="Enter topic title..."
                            required
                        />
                    </div>
                    {error && (
                        <div className="text-red-500 text-sm mb-4">
                            {error}
                        </div>
                    )}
                    <div className="flex justify-end gap-2">
                        <button
                            type="button"
                            onClick={onClose}
                            className="px-4 py-2 text-gray-600 hover:text-gray-800"
                        >
                            Cancel
                        </button>
                        <button
                            type="submit"
                            disabled={isSubmitting || !title.trim()}
                            className="px-4 py-2 bg-blue-600 text-white rounded hover:bg-blue-700 disabled:opacity-50"
                        >
                            {isSubmitting ? "Adding..." : "Add Topic"}
                        </button>
                    </div>
                </form>
            </div>
        </div>
    );
};

export default function ExamClient({ initialData }) {
    const [exam, setExam] = useState(initialData.exam);
    const [lessons, setLessons] = useState(initialData.lessons);
    const [isEditingDate, setIsEditingDate] = useState(false);
    const [editedDate, setEditedDate] = useState(initialData.exam.date || '');
    const [isEditingTitle, setIsEditingTitle] = useState(false);
    const [editedTitle, setEditedTitle] = useState(initialData.exam.title || '');
    const [currentUser, setCurrentUser] = useState(null);
    const [topicId, setTopicId] = useState(initialData.exam.topic?.id || null);
    const [showShareDialog, setShowShareDialog] = useState(false);
    const [isSharing, setIsSharing] = useState(false);
    const [shareUserIds, setShareUserIds] = useState('');
    const [flashcardCount, setFlashcardCount] = useState(initialData.exam.flashcards?.questions?.length || 0);
    const [error, setError] = useState("");
    const [showTopicDialog, setShowTopicDialog] = useState(false);
    const [examStatus, setExamStatus] = useState(initialData.exam.status || 0);
    const [isGeneratingExam, setIsGeneratingExam] = useState(false);
    const [isFeynmanOpen, setIsFeynmanOpen] = useState(false);
    const router = useRouter();
    // Add useEffect to get current user and ensure topic data is loaded
    useEffect(() => {
        const getCurrentUser = async () => {
            const { data: { session } } = await supabase.auth.getSession();
            if (session?.user) {
                setCurrentUser(session.user);
            }
        };
        const getExamStatus = async () => {
            const { data: examData, error: examError } = await supabase
                .from('exams')
                .select('status')
                .eq('id', initialData.exam.id)
                .single();
            if (examError) throw examError;
            setExamStatus(examData.status);
        }
        
        const fetchTopicData = async () => {
            try {
                // Get topics for this exam with properly joined course data
                const { data: topics, error: topicsError } = await supabase
                    .from('topics')
                    .select(`
                        *,
                        course:courses!topics_course_id_fkey (
                            id,
                            title
                        )
                    `)
                    .filter('exam_list', 'cs', `[{"id": "${initialData.exam.id}"}]`);

                if (topicsError) throw topicsError;

                // Update exam data with topics and properly map course data
                setExam(prev => ({
                    ...prev,
                    topics: (topics || []).map(topic => ({
                        ...topic,
                        course: topic.course // This will now be properly populated
                    }))
                }));

                // Get lessons for these topics
                if (topics && topics.length > 0) {
                    const { data: lessonsData, error: lessonsError } = await supabase
                        .from('lessons')
                        .select('*')
                        .in('topic_id', topics.map(t => t.id));

                    if (lessonsError) throw lessonsError;
                    setLessons(lessonsData || []);
                }
            } catch (error) {
                console.error('Error fetching topic data:', error);
                setError('Failed to load topic data');
            }
        };
        
        getCurrentUser();
        fetchTopicData();
    }, [initialData.exam.id]);

    // Add a useEffect specifically for loading and updating the flashcard count correctly
    useEffect(() => {
        const fetchFlashcardData = async () => {
            try {
                if (exam && exam.id) {
                    const { data, error } = await supabase
                        .from("exams")
                        .select("flashcards")
                        .eq("id", exam.id)
                        .single();
                    
                    if (error) throw error;
                    
                    if (data && data.flashcards && data.flashcards.questions) {
                        // Update the exam flashcards data
                        setExam(prev => ({
                            ...prev,
                            flashcards: data.flashcards
                        }));
                        
                        // Update the flashcard count
                        setFlashcardCount(data.flashcards.questions.length);
                    }
                }
            } catch (err) {
                console.error("Error fetching flashcard data:", err);
            }
        };
        
        fetchFlashcardData();
    }, [exam.id]);

    // Group lessons by topic
    const lessonsByTopic = useMemo(() => {
        return lessons.reduce((acc, lesson) => {
            if (!acc[lesson.topic_id]) {
                acc[lesson.topic_id] = [];
            }
            acc[lesson.topic_id].push(lesson);
            return acc;
        }, {});
    }, [lessons]);

    // Add console.log statements for debugging
    console.log('Initial lessons:', initialData.lessons);
    console.log('Current lessons state:', lessons);

    const moveLesson = async (lessonId, newStatus) => {
        setLessons((prevLessons) =>
            prevLessons.map((lesson) =>
                lesson.id === lessonId ? { ...lesson, status: newStatus } : lesson
            )
        );

        const { error } = await supabase
            .from("lessons")
            .update({ status: newStatus })
            .eq("id", lessonId);

        if (error) {
            console.error("Error updating lesson status:", error);
        }
    };

    const deleteLesson = async (lessonId) => {
        setLessons((prevLessons) =>
            prevLessons.filter((lesson) => lesson.id !== lessonId)
        );

        const { error } = await supabase
            .from("lessons")
            .delete()
            .eq("id", lessonId);

        if (error) {
            console.error("Error deleting lesson:", error);
        }
    };

    const addLesson = async (status, title, topicId) => {
        if (!currentUser) {
            console.error('No user found');
            return;
        }

        console.log('Adding new lesson with status:', status);
        console.log('Selected topic ID:', topicId);
        
        const newLesson = { 
            title: title,
            content: "",
            status: status,
            topic_id: topicId,
            uid: currentUser.id,
            exam_id: exam.id
        };
        
        console.log('New lesson data:', newLesson);
        
        try {
            // First insert the lesson
            const { data: insertedLesson, error: insertError } = await supabase
                .from("lessons")
                .insert(newLesson)
                .select('*')
                .single();

            if (insertError) throw insertError;

            // Then fetch the complete lesson data with related information
            const { data: lessonWithRelations, error: fetchError } = await supabase
                .from("lessons")
                .select(`
                    *,
                    topics!inner (
                        id,
                        title,
                        course:courses (
                            id,
                            title
                        )
                    )
                `)
                .eq('id', insertedLesson.id)
                .single();

            if (fetchError) throw fetchError;

            console.log('Inserted lesson with relations:', lessonWithRelations);
            setLessons([...lessons, lessonWithRelations]);

        } catch (error) {
            console.error("Error in lesson operation:", error);
            return;
        }
    };

    const handleDateUpdate = async () => {
        try {
            if (!editedDate) {
                // If date is empty, set it to null in the database
                const { error } = await supabase
                    .from("exams")
                    .update({ date: null })
                    .eq("id", exam.id);
                
                if (error) throw error;
                
                setExam({ ...exam, date: null });
            } else {
                // Validate date format
                const dateObj = new Date(editedDate);
                if (isNaN(dateObj.getTime())) {
                    return;
                }
                
                // Format date as ISO string for database
                const formattedDate = dateObj.toISOString().split('T')[0];
                
                const { error } = await supabase
                    .from("exams")
                    .update({ date: formattedDate })
                    .eq("id", exam.id);
                
                if (error) throw error;
                
                setExam({ ...exam, date: formattedDate });
            }
            
            setIsEditingDate(false);
        } catch (error) {
            console.error("Error updating date:", error);

        }
    };

    const handleTitleUpdate = async () => {
        try {
            if (!editedTitle.trim()) {
                return;
            }

            const { error } = await supabase
                .from("exams")
                .update({ title: editedTitle.trim() })
                .eq("id", exam.id);
            
            if (error) throw error;
            
            setExam(prev => ({
                ...prev,
                title: editedTitle.trim()
            }));
            setIsEditingTitle(false);
        } catch (error) {
            console.error("Error updating title:", error);
        }
    };

    const handleShareClick = () => {
        setShowShareDialog(true);
    };

    const handleShare = async (userIds) => {
        setIsSharing(true);
        try {
            // Get the current shared_list
            const { data: examData } = await supabase
                .from('exams')
                .select('shared_list')
                .eq('id', exam.id)
                .single();

            // Create a new Set from the existing shared_list (or empty array if null)
            // and add the new userIds
            const currentSharedList = examData?.shared_list || [];
            const updatedSharedList = [...new Set([...currentSharedList, ...userIds])];

            // Update the exam's shared_list
            const { error: examError } = await supabase
                .from('exams')
                .update({ shared_list: updatedSharedList })
                .eq('id', exam.id);

            if (examError) throw examError;

            // Update all associated lessons' shared_list
            const { error: lessonsError } = await supabase
                .from('lessons')
                .update({ shared_list: updatedSharedList })
                .eq('exam_id', exam.id);

            if (lessonsError) throw lessonsError;

            setShowShareDialog(false);
            alert('Exam shared successfully!');
        } catch (error) {
            console.error('Error sharing exam:', error);
            alert('Failed to share exam');
        } finally {
            setIsSharing(false);
        }
    };

    const handleAddTopic = async (title) => {
        try {
            // First get the course_id from the first existing topic (if any)
            let courseId = null;
            if (exam.topics && exam.topics.length > 0) {
                courseId = exam.topics[0].course_id;
            }

            // If no existing topics, we need to get the course_id from the exam's topic
            if (!courseId && exam.topic) {
                courseId = exam.topic.course_id;
            }

            if (!courseId) {
                throw new Error('No course found for this exam');
            }

            // Insert the new topic with the course_id
            const { data: newTopic, error: topicError } = await supabase
                .from('topics')
                .insert({
                    title: title,
                    exam_list: [{ id: exam.id }],
                    course_id: courseId,
                    uid: currentUser?.id
                })
                .select(`
                    *,
                    course:courses!topics_course_id_fkey (
                        id,
                        title
                    )
                `)
                .single();

            if (topicError) throw topicError;

            // Update the exam state with the new topic
            setExam(prev => ({
                ...prev,
                topics: [...(prev.topics || []), newTopic]
            }));

        } catch (error) {
            console.error('Error adding topic:', error);
            throw new Error(error.message || 'Failed to add topic');
        }
    };

    const handleRemoveTopic = async (topicId) => {
        try {
            // Get the current topic data
            const { data: topicData, error: fetchError } = await supabase
                .from('topics')
                .select('exam_list')
                .eq('id', topicId)
                .single();

            if (fetchError) throw fetchError;

            // Remove this exam from the exam_list array
            const updatedExamList = (topicData.exam_list || []).filter(e => e.id !== exam.id);

            // Update the topic with the new exam_list
            const { error: updateError } = await supabase
                .from('topics')
                .update({ exam_list: updatedExamList })
                .eq('id', topicId);

            if (updateError) throw updateError;

            // Update local state
            setExam(prev => ({
                ...prev,
                topics: prev.topics.filter(t => t.id !== topicId)
            }));

        } catch (error) {
            console.error('Error removing topic:', error);
            throw new Error(error.message || 'Failed to remove topic');
        }
    };

    const handleCreatePracticeExam = async () => {
        if (!exam.topics || exam.topics.length === 0) {
            alert('Please add at least one topic before creating a practice exam.');
            return;
        }

        setIsGeneratingExam(true);
        setError('');

        try {
            // Use the first topic for now - you could add a dialog to select which topic later
            const topic = exam.topics[0];
            

            
            // Navigate to the practice exam page
            router.push(`/course/${encodeURIComponent(topic.course?.title || '')}/topic/${encodeURIComponent(topic.title)}/practice-exam`);

        } catch (error) {
            console.error('Error generating practice exam:', error);
            setError('Failed to generate practice exam: ' + error.message);
        } finally {
            setIsGeneratingExam(false);
        }
    };

    return (
        <DndProvider backend={HTML5Backend}>
            <div className="p-4 md:p-6 mx-auto">
                <div className="mb-6">
                    <Link href="/dashboard" className="hover:underline mb-4 inline-block">
                        Dashboard
                    </Link>
                    <span className="mx-2">/</span>
                    <span className="font-bold ">{exam.title}</span>
                </div>
                <ProfileLink />
                <div className="mb-6">
                    <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 mb-5">
                        <div className="flex items-center gap-4">
                            {isEditingTitle ? (
                                <div className="flex items-center gap-2">
                                    <input
                                        type="text"
                                        value={editedTitle}
                                        onChange={(e) => setEditedTitle(e.target.value)}
                                        className="text-2xl sm:text-3xl font-bold p-1 border rounded"
                                        onKeyDown={(e) => {
                                            if (e.key === 'Enter') {
                                                handleTitleUpdate();
                                            } else if (e.key === 'Escape') {
                                                setIsEditingTitle(false);
                                                setEditedTitle(exam.title);
                                            }
                                        }}
                                    />
                                    <div className="flex gap-1">
                                        <button
                                            onClick={handleTitleUpdate}
                                            className="text-green-600 hover:text-green-800 p-1"
                                            title="Save title"
                                        >
                                            <MdCheck size={20} />
                                        </button>
                                        <button
                                            onClick={() => {
                                                setIsEditingTitle(false);
                                                setEditedTitle(exam.title);
                                            }}
                                            className="text-red-600 hover:text-red-800 p-1"
                                            title="Cancel"
                                        >
                                            <MdClose size={20} />
                                        </button>
                                    </div>
                                </div>
                            ) : (
                                <div className="flex items-center">
                                    <h1 className="text-2xl sm:text-3xl font-bold">{exam.title}</h1>
                                    <button
                                        onClick={() => setIsEditingTitle(true)}
                                        className="text-gray-500 hover:text-gray-700 p-2"
                                        title="Edit title"
                                    >
                                        <MdEdit size={20} />
                                    </button>
                                </div>
                            )}
                            <select
                                value={examStatus}
                                onChange={async (e) => {
                                    const newStatus = parseInt(e.target.value);
                                    try {
                                        const { error } = await supabase
                                            .from("exams")
                                            .update({ status: newStatus })
                                            .eq("id", exam.id);
                                        
                                        if (error) throw error;
                                        
                                        setExam(prev => ({
                                            ...prev,
                                            status: newStatus
                                        }));
                                        setExamStatus(newStatus);
                                    } catch (error) {
                                        console.error("Error updating exam status:", error);
                                    }
                                }}
                                className={`px-2 sm:px-3 py-1 text-sm border rounded-md ${
                                    examStatus === 0 ? 'bg-gray-200 text-gray-800' : 
                                    examStatus === 1 ? 'bg-blue-200 text-blue-800' : 
                                    'bg-green-200 text-green-800'
                                }`}
                            >
                                <option value="0" className="text-gray-800 bg-gray-200">Not Started</option>
                                <option value="1" className="text-blue-800 bg-blue-200">In Progress</option>
                                <option value="2" className="text-green-800 bg-green-200">Completed</option>
                            </select>
                        </div>
                        <div className="flex flex-wrap gap-2">
                            <button
                                onClick={handleCreatePracticeExam}
                                className="flex items-center justify-center flex-1 sm:flex-none px-3 py-2 text-sm bg-violet-600 text-white rounded-md hover:bg-violet-700 font-medium transition-colors min-w-[120px]"
                            >
                                <MdAutoAwesome className="mr-2" /> 
                                <span>Create Practice Exam</span>
                            </button>
                            <button
                                onClick={() => setIsFeynmanOpen(true)}
                                className="flex items-center justify-center flex-1 sm:flex-none px-3 py-2 text-sm bg-indigo-600 text-white rounded-md hover:bg-blue-700 font-medium transition-colors min-w-[120px]"
                            >
                                <FaRobot className="mr-2" /> 
                                <span>Talk with Feynman</span>
                            </button>
                            <button
                                onClick={handleShareClick}
                                className="flex items-center justify-center flex-1 sm:flex-none px-3 py-2 text-sm bg-blue-600 text-white rounded-md hover:bg-blue-700 font-medium transition-colors min-w-[120px]"
                            >
                                <MdShare className="mr-2" />
                                <span>Share</span>
                            </button>
                        </div>
                    </div>
                    <div className="flex flex-col  items-start gap-4 mb-4">
                        <div className="text-gray-600 flex items-center w-full sm:w-auto">
                            <span className="whitespace-nowrap">Date: </span>
                            {isEditingDate ? (
                                <div className="flex items-center flex-1 sm:flex-none">
                                    <input
                                        type="date"
                                        value={editedDate || ''}
                                        onChange={(e) => setEditedDate(e.target.value)}
                                        className="p-2 border rounded flex-1 sm:flex-none"
                                        min={new Date().toISOString().split('T')[0]}
                                    />
                                    <div className="flex ml-2">
                                        <button
                                            onClick={handleDateUpdate}
                                            className="text-green-600 hover:text-green-800 mr-2 p-2"
                                            title="Save date"
                                        >
                                            <MdCheck size={20} />
                                        </button>
                                        <button
                                            onClick={() => setIsEditingDate(false)}
                                            className="text-red-600 hover:text-red-800 p-2"
                                            title="Cancel"
                                        >
                                            <MdClose size={20} />
                                        </button>
                                    </div>
                                </div>
                            ) : (
                                <div className="flex items-center flex-1 sm:flex-none">
                                    <span className="">
                                        {exam.date 
                                            ? formatDaysUntil(getDaysUntil(exam.date)+1) 
                                            : 'No date set'}
                                    </span>
                                    <button
                                        onClick={() => {
                                            setEditedDate(exam.date || '');
                                            setIsEditingDate(true);
                                        }}
                                        className="text-gray-500 hover:text-gray-700 p-2"
                                        title="Edit date"
                                    >
                                        <MdEdit size={18} />
                                    </button>
                                </div>
                            )}
                        </div>
                        {(exam.topic || (exam.topics && exam.topics.length > 0)) && (
                            <div className="text-gray-700 w-full sm:w-auto">
                                <div className="flex items-center gap-2">
                                    <p className="whitespace-nowrap">Topic{exam.topics && exam.topics.length > 1 ? 's' : ''}: </p>
                                    <button
                                        onClick={() => setShowTopicDialog(true)}
                                        className="text-gray-500 hover:text-gray-700 p-2"
                                        title="Add new topic"
                                    >
                                        <MdAdd size={20} />
                                    </button>
                                </div>
                                {exam.topics && exam.topics.length > 0 ? (
                                    <div className="inline">
                                        {exam.topics.map((topic, index) => (
                                            <div key={topic.id} className="inline-flex items-center group">
                                                <span className="mx-1">•</span>
                                                <Link 
                                                    href={`/course/${encodeURIComponent(topic.course?.title || '')}/topic/${encodeURIComponent(topic.title || '')}`}
                                                    className="text-blue-600 hover:underline"
                                                >
                                                    {topic.title}
                                                </Link>
                                                <button
                                                    onClick={async () => {
                                                        if (window.confirm(`Are you sure you want to remove "${topic.title}" from this exam?`)) {
                                                            try {
                                                                await handleRemoveTopic(topic.id);
                                                            } catch (error) {
                                                                alert('Failed to remove topic: ' + error.message);
                                                            }
                                                        }
                                                    }}
                                                    className="ml-1 text-red-500 hover:text-red-700 opacity-0 group-hover:opacity-100 transition-opacity"
                                                    title="Remove topic"
                                                >
                                                    <MdDelete size={16} />
                                                </button>
                                            </div>
                                        ))}
                                    </div>
                                ) : (
                                    <Link 
                                        href={`/course/${encodeURIComponent(exam.topic?.course?.title || '')}/topic/${encodeURIComponent(exam.topic?.title || '')}`}
                                        className="text-blue-600 hover:underline"
                                    >
                                        {exam.topic?.title}
                                    </Link>
                                )}
                            </div>
                        )}
                    </div>
                </div>

                {/* Study Materials Section (combines Flashcards and Practice Questions) */}
                <StudyMaterialsSection topicId={topicId} examId={exam?.id} flashcardCount={flashcardCount}/>

                <h2 className="text-xl font-semibold mt-8 mb-4">Lessons</h2>
                <div className="flex flex-col lg:flex-row md:space-x justify-between">
                    {[0, 1, 2].map((status) => {
                        const filteredLessons = lessons.filter((lesson) => lesson?.status === status);
                        return (
                            <StatusColumn
                                key={status}
                                status={status}
                                lessons={filteredLessons}
                                moveLesson={moveLesson}
                                exam={exam}
                                addLesson={addLesson}
                                deleteLesson={deleteLesson}
                            />
                        );
                    })}
                </div>

                {/* Share Dialog */}
                <ShareExamDialog 
                    examId={exam.id}
                    isOpen={showShareDialog}
                    onClose={() => setShowShareDialog(false)}
                />

                <TopicDialog
                    isOpen={showTopicDialog}
                    onClose={() => setShowTopicDialog(false)}
                    onAdd={handleAddTopic}
                    exam={exam}
                />



                {/* Add the FeynmanModal */}
                <FeynmanModal
                    isOpen={isFeynmanOpen}
                    setIsOpen={setIsFeynmanOpen}
                    examId={exam.id}
                    topicId={topicId}
                />
            </div>
        </DndProvider>
    );
} 