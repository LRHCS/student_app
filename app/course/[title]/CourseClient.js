"use client";
import { useState, useEffect } from "react";
import Link from "next/link";
import { Card } from "../../UI";
import { CiEdit } from "react-icons/ci";
import { RiDeleteBin5Line } from "react-icons/ri";
import { AiOutlinePlus } from "react-icons/ai";
import { supabase } from "../../utils/supabase/client";
import Header from "../../components/Header";
import { useUser } from "../../contexts/UserContext";
// Helper function for status text
const getStatusText = (status) => {
    switch (status) {
        case 0:
            return { text: 'Not Started', color: 'bg-gray-200' };
        case 1:
            return { text: 'In Progress', color: 'bg-yellow-200' };
        case 2:
            return { text: 'Completed', color: 'bg-green-200' };
        default:
            return { text: 'Unknown', color: 'bg-gray-200' };
    }
};

export default function CourseClient({ initialData }) {
    const [topics, setTopics] = useState(initialData.topics);
    const [courseId] = useState(initialData.courseId);
    const [exams, setExams] = useState(initialData.exams);
    const [assignments, setAssignments] = useState(initialData.assignments);
    const [examLessons, setExamLessons] = useState(initialData.examLessons);
    const [isModalOpen, setIsModalOpen] = useState(false);
    const [modalMode, setModalMode] = useState("add");
    const [currentTopic, setCurrentTopic] = useState(null);
    const [newTopicTitle, setNewTopicTitle] = useState("");
    const [newExamData, setNewExamData] = useState({ title: '', date: '', topic_id: '' });
    const [newAssignmentData, setNewAssignmentData] = useState({ title: '', date: '', topic_id: '' });
    const {user: currentUser} = useUser();
    const [isLoading, setIsLoading] = useState(true);
    const [isAddingNote, setIsAddingNote] = useState(false);

    // Add a useEffect to check user authentication
    useEffect(() => {
        if (currentUser !== undefined) {
            setIsLoading(false);
        }
    }, [currentUser]);

    // Add console.log to debug the initial data
    useEffect(() => {
        console.log("Initial Data:", initialData);
        console.log("Exams:", exams);
        console.log("assignments:", assignments);
    }, [initialData, exams, assignments]);

    // Add this new useEffect to fetch updated data
    useEffect(() => {
        const fetchUpdatedData = async () => {
            try {
                // Fetch exams
                const { data: examData, error: examError } = await supabase
                    .from("exams")
                    .select("*")
                    .eq("uid", currentUser.id);

                if (examError) throw examError;
                // Filter exams to only those with topic_id in the current course topics
                const validTopicIds = topics.map(topic => topic.id);
                const filteredExamData = examData.filter(exam => validTopicIds.includes(exam.topic_id));
                setExams(filteredExamData);

                // Fetch assignments
                const { data: assignmentData, error: assignmentError } = await supabase
                    .from("assignments")
                    .select("*")
                    .eq("uid", currentUser.id);

                if (assignmentError) throw assignmentError;
                // Filter assignments to only those with topic_id in the current course topics
                const filteredAssignmentData = assignmentData.filter(assignment => validTopicIds.includes(assignment.topic_id));
                setAssignments(filteredAssignmentData);

                // Fetch lessons for exams
                const { data: lessonData, error: lessonError } = await supabase
                    .from("lessons")
                    .select("*")
                    .eq("uid", currentUser.id);
                if (lessonError) throw lessonError;

                // Group lessons by exam_id
                const groupedLessons = lessonData.reduce((acc, lesson) => {
                    if (!acc[lesson.exam_id]) {
                        acc[lesson.exam_id] = [];
                    }
                    acc[lesson.exam_id].push(lesson);
                    return acc;
                }, {});

                setExamLessons(groupedLessons);

            } catch (error) {
                console.error("Error fetching updated data:", error);
            }
        };

        if (currentUser?.id) {
            fetchUpdatedData();
        }
    }, [currentUser?.id]); // Only run when user ID changes

    // Modify the filtering logic to handle undefined dates
    const today = new Date().toISOString().split("T")[0];
    const filteredExams = exams?.filter((exam) => {
        if (!exam.date) return true;
        return new Date(exam.date) >= new Date(today);
    }) || [];
    
    const filteredAssignments = assignments?.filter((assignment) => {
        if (!assignment.date) return true;
        return new Date(assignment.date) >= new Date(today);
    }) || [];

    const openModal = (mode, topic = null) => {
        setModalMode(mode);
        setCurrentTopic(topic);
        setNewTopicTitle(topic ? topic.title : "");
        setIsModalOpen(true);
    };

    const closeModal = () => {
        setIsModalOpen(false);
        setNewTopicTitle("");
        setCurrentTopic(null);
    };

    const handleSubmit = async (e) => {
        e.preventDefault();
        if (modalMode === "add") {
            await addTopic();
        } else if (modalMode === "edit") {
            await editTopic();
        } else if (modalMode === "delete") {
            await deleteTopic();
        } else if (modalMode === "addExam") {
            await addExam();
        } else if (modalMode === "addAssignment") {
            await addAssignment();
        }
        closeModal();
    };

    const addTopic = async () => {
        console.log("Adding topic, current user:", currentUser.id);
        if (isLoading) {
            console.log("Loading user data...");
            return;
        }

        if (!currentUser?.id) {
            console.error("No user logged in. User state:", currentUser.id);
            return;
        }

        if (!newTopicTitle || !courseId) {
            console.error("Missing required fields");
            return;
        }

        try {
            const { data, error } = await supabase
                .from("topics")
                .insert([{ 
                    title: newTopicTitle, 
                    course_id: courseId, 
                    uid: currentUser.id,
                }])
                .select();

            if (error) {
                console.error("Error adding topic:", error);
                return;
            }

            if (data && data[0]) {
                setTopics([...topics, data[0]]);
                setNewTopicTitle("");
            }
        } catch (error) {
            console.error("Error adding topic:", error);
        }
    };

    const editTopic = async () => {
        if (newTopicTitle && currentTopic) {
            const { error } = await supabase
                .from("topics")
                .update({ title: newTopicTitle })
                .eq("id", currentTopic.id);

            if (error) {
                console.error("Error updating topic:", error);
                return;
            }

            setTopics(
                topics.map((topic) =>
                    topic.id === currentTopic.id ? { ...topic, title: newTopicTitle } : topic
                )
            );
        }
    };

    const deleteTopic = async () => {
        if (currentTopic) {
            const { error } = await supabase
                .from("topics")
                .delete()
                .eq("id", currentTopic.id);

            if (error) {
                console.error("Error deleting topic:", error);
                return;
            }

            setTopics(topics.filter((topic) => topic.id !== currentTopic.id));
        }
    };

    const addExam = async () => {
        if (newExamData.title && newExamData.date && newExamData.topic_id) {
            const { data, error } = await supabase
                .from("exams")
                .insert([{
                    title: newExamData.title,
                    date: newExamData.date,
                    topic_id: newExamData.topic_id,
                    uid: currentUser.id,

                }])
                .select();

            if (error) {
                console.error("Error adding exam:", error);
                return;
            }

            setExams([...exams, data[0]]);
            setNewExamData({ title: '', date: '', topic_id: '' });
        }
    };

    const addAssignment = async () => {
        if (newAssignmentData.title && newAssignmentData.date && newAssignmentData.topic_id) {
            const { data, error } = await supabase
                .from("assignments")
                .insert([{
                    title: newAssignmentData.title,
                    date: newAssignmentData.date,
                    topic_id: newAssignmentData.topic_id,
                    uid: currentUser.id,
                    status: 0
                }])
                .select();

            if (error) {
                console.error("Error adding assignment:", error);
                return;
            }

            setAssignments([...assignments, data[0]]);
            setNewAssignmentData({ title: '', date: '', topic_id: '' });
        }
    };

    const updateAssignmentStatus = async (assignmentId, newStatus) => {
        const { error } = await supabase
            .from("assignments")
            .update({ status: newStatus })
            .eq("id", assignmentId);

        if (error) {
            console.error("Error updating assignment status:", error);
            return;
        }

        setAssignments(assignments.map(assignment => 
            assignment.id === assignmentId 
                ? { ...assignment, status: newStatus }
                : assignment
        ));
    };

    const updateLessonStatus = async (lessonId, newStatus) => {
        const { error } = await supabase
            .from("lessons")
            .update({ status: newStatus })
            .eq("id", lessonId);

        if (error) {
            console.error("Error updating lesson status:", error);
            return;
        }

        setExamLessons(prevLessons => {
            const newLessons = { ...prevLessons };
            Object.keys(newLessons).forEach(examId => {
                newLessons[examId] = newLessons[examId].map(lesson =>
                    lesson.id === lessonId ? { ...lesson, status: newStatus } : lesson
                );
            });
            return newLessons;
        });
    };

    const deleteLesson = async (lessonId) => {
        if (!window.confirm("Are you sure you want to delete this note?")) return;

        const { error } = await supabase
            .from("lessons")
            .delete()
            .eq("id", lessonId);

        if (error) {
            console.error("Error deleting lesson:", error);
            return;
        }

        setExamLessons(prevLessons => {
            const newLessons = { ...prevLessons };
            Object.keys(newLessons).forEach(examId => {
                newLessons[examId] = newLessons[examId].filter(lesson => lesson.id !== lessonId);
            });
            return newLessons;
        });
    };

    const updateExamDate = async (examId, newDate) => {
        const { error } = await supabase
            .from("exams")
            .update({ date: newDate })
            .eq("id", examId);

        if (error) {
            console.error("Error updating exam date:", error);
            return;
        }

        setExams(exams.map(exam => 
            exam.id === examId 
                ? { ...exam, date: newDate }
                : exam
        ));
    };

    const updateAssignmentDate = async (assignmentId, newDate) => {
        const { error } = await supabase
            .from("assignments")
            .update({ date: newDate })
            .eq("id", assignmentId);

        if (error) {
            console.error("Error updating assignment date:", error);
            return;
        }

        setAssignments(assignments.map(assignment => 
            assignment.id === assignmentId 
                ? { ...assignment, date: newDate }
                : assignment
        ));
    };

    const addNote = async (examId, topic_id, noteData) => {
        try {
            const { data, error } = await supabase
                .from("lessons")
                .insert([{
                    title: noteData.title,
                    content: noteData.content,
                    exam_id: examId,
                    topic_id: topic_id,
                    status: 0,
                    uid: currentUser.id
                }])
                .select();

            if (error) throw error;

            // Update the examLessons state
            setExamLessons(prev => ({
                ...prev,
                [examId]: [...(prev[examId] || []), data[0]]
            }));

            return data[0];
        } catch (error) {
            console.error("Error adding note:", error);
            throw error;
        }
    };

    // Add loading state to UI
    if (isLoading) {
        return (
            <div className="flex items-center justify-center min-h-screen">
                <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-gray-900"></div>
            </div>
        );
    }

    return (
        <div className="p-4 relative">
            <div className="flex items-center justify-between">
                <div >
                    <Link href="../../dashboard" className="hover:underline mb-4 inline-block">
                        Dashboard
                    </Link>
                    <span> /</span>
                    <span className="font-bold"> {initialData.title}</span>
                </div>

                <Header />
            </div>


            <div className="flex items-center">
                <h1 className="text-3xl font-bold m-4 mb-6 ml-0 align-middle text-center">
                    {initialData.title} 
                </h1>
                <button
                    onClick={() => openModal("add")}
                    className="text-xl text-gray-500 bold hover:text-gray-700"
                >
                    <AiOutlinePlus className="text-2xl" />
                </button>
            </div>

            {/* topics List */}
            <ul className="flex-wrap flex-row flex gap-4 mb-8">
                {topics.map((topic) => (
                    <Card key={topic.id} className="p-4 relative group flex items-center justify-between w-full">
                        <Link href={`/course/${initialData.title}/topic/${topic.title}`} className="text-lg font-medium">
                            {topic.title}
                        </Link>
                        <div className="absolute top-2 right-2 opacity-0 group-hover:opacity-100 transition-opacity duration-200 flex gap-2">
                            <button onClick={() => openModal("edit", topic)} className="p-2 text-gray-950">
                                <CiEdit />
                            </button>
                            <button onClick={() => openModal("delete", topic)} className="p-2 text-red-700 rounded">
                                <RiDeleteBin5Line />
                            </button>
                        </div>
                    </Card>
                ))}
            </ul>

            {/* Revised Exams and assignments Lists Container */}
            <div className="flex flex-col md:flex-row w-full gap-4">
                {/* Exams List */}
                <div className="w-full md:w-1/2">
                    <div className="flex items-center mb-2">
                        <h2 className="text-2xl font-bold">Exams</h2>
                        <button
                            onClick={() => openModal("addExam")}
                            className="ml-2 text-xl text-gray-500 bold hover:text-gray-700"
                        >
                            <AiOutlinePlus className="text-2xl" />
                        </button>
                    </div>
                    <div className="space-y-4">
                        {filteredExams.length > 0 ? (
                            filteredExams.map((exam) => (
                                <div key={exam.id} className="p-4 hover:shadow-lg transition-shadow duration-200 border border-gray-200 rounded-md">
                                    <div className="flex items-center justify-between mb-3">
                                        <div className="space-y-1">
                                            <Link 
                                                href={`/exam/${exam.id}`} 
                                                className="text-lg font-semibold hover:text-blue-600 transition-colors duration-200"
                                            >
                                                {exam.title}
                                            </Link>
                                            <p className="text-sm text-gray-600">
                                                Due: {new Date(exam.date).toLocaleDateString('en-US', {
                                                    weekday: 'long',
                                                    year: 'numeric',
                                                    month: 'long',
                                                    day: 'numeric'
                                                })}
                                            </p>
                                        </div>

                                    </div>
                                    
                                    {/* Notes/Lessons section header with add button */}
                                    <div className="flex items-center justify-between mt-4 mb-2">
                                        <h3 className="text-sm font-medium text-gray-700">Study Notes</h3>
                                        <Link 
                                            href={`/course/${encodeURIComponent(initialData.title)}/topic/${encodeURIComponent(topics.find(t => t.id === exam.topic_id)?.title || '')}/notes/new?examId=${exam.id}`}
                                            className="inline-flex items-center gap-1 text-sm text-blue-600 hover:text-blue-800 transition-colors duration-200"
                                        >
                                            <AiOutlinePlus className="w-4 h-4" />
                                            Add Note
                                        </Link>
                                    </div>
                                    
                                    {/* Notes/Lessons list */}
                                    {examLessons[exam.id]?.length > 0 ? (
                                        <div className="space-y-2">
                                            {examLessons[exam.id].map((lesson) => (
                                                <div 
                                                    key={lesson.id} 
                                                    className="flex items-center justify-between p-3 bg-gray-50 rounded-md hover:bg-gray-100 transition-colors duration-200"
                                                >
                                                    <Link 
                                                        href={`/course/${encodeURIComponent(initialData.title)}/topic/${encodeURIComponent(topics.find(t => t.id === lesson.topic_id)?.title || '')}/notes/${lesson.id}`}
                                                        className="text-sm hover:text-blue-600 transition-colors duration-200 flex-1"
                                                    >
                                                        {lesson.title}
                                                    </Link>
                                                    <div className="flex items-center gap-3">
                                                        <select
                                                            value={lesson.status || 0}
                                                            onChange={(e) => updateLessonStatus(lesson.id, Number(e.target.value))}
                                                            className={`text-sm px-2 py-1 rounded-md transition-colors duration-200 ${getStatusText(lesson.status).color} border border-gray-200 focus:ring-2 focus:ring-blue-500 focus:border-blue-500 outline-none`}
                                                        >
                                                            <option value={0}>Not Started</option>
                                                            <option value={1}>In Progress</option>
                                                            <option value={2}>Completed</option>
                                                        </select>
                                                        <button
                                                            onClick={() => deleteLesson(lesson.id)}
                                                            className="text-red-600 hover:text-red-800 p-1.5 rounded-md hover:bg-red-50 transition-colors duration-200"
                                                            aria-label="Delete lesson"
                                                        >
                                                            <RiDeleteBin5Line className="w-4 h-4" />
                                                        </button>
                                                    </div>
                                                </div>
                                            ))}
                                        </div>
                                    ) : (
                                        <p className="text-sm text-gray-500 italic">No notes available</p>
                                    )}
                                </div>
                            ))
                        ) : (
                            <div className="text-center py-8 bg-gray-50 rounded-lg">
                                <p className="text-gray-500">No exams found for this course.</p>
                            </div>
                        )}
                    </div>
                </div>

                <div className="w-full md:w-1/2">
                    {/* assignments List */}
                    <div className="flex items-center mb-2">
                        <h2 className="text-2xl font-bold">Assignments</h2>
                        <button
                            onClick={() => openModal("addAssignment")}
                            className="ml-2 text-xl text-gray-500 bold hover:text-gray-700"
                        >
                            <AiOutlinePlus className="text-2xl" />
                        </button>
                    </div>
                    <div className="space-y-4">
                        {filteredAssignments.length > 0 ? (
                            filteredAssignments.map((assignment) => (
                                <div key={assignment.id} className="p-4 hover:shadow-lg transition-shadow duration-200 border border-gray-200 rounded-md">
                                    <div className="flex items-center justify-between">
                                        <Link href={`/assignment/${assignment.id}`} className="text-lg font-semibold hover:text-blue-600">
                                            {assignment.title}
                                        </Link>
                                        <div className="flex items-center gap-4">
                                            <select
                                                value={assignment.status || 0}
                                                onChange={(e) => updateAssignmentStatus(assignment.id, Number(e.target.value))}
                                                className={`text-sm p-2 rounded ${getStatusText(assignment.status).color}`}
                                            >
                                                <option value={0}>Not Started</option>
                                                <option value={1}>In Progress</option>
                                                <option value={2}>Completed</option>
                                            </select>

                                            <p className="text-sm text-gray-600">
                                                {new Date(assignment.date).toLocaleDateString('en-US', {
                                                    weekday: 'long',
                                                    year: 'numeric',
                                                    month: 'long',
                                                    day: 'numeric'
                                                })}
                                            </p>
                                        </div>
                                    </div>
                                </div>
                            ))
                        ) : (
                            <div className="text-center py-8 bg-gray-50 rounded-lg">
                                <p className="text-gray-500">No assignments found for this course.</p>
                            </div>
                        )}
                    </div>
                </div>
            </div>

            {/* Modal for Topic/Exam/Assignment CRUD */}
            {isModalOpen && (
                <div className="fixed inset-0 bg-black bg-opacity-50 flex justify-center items-center">
                    <div className="bg-white p-6 rounded-lg">
                        <h2 className="text-xl font-bold mb-4">
                            {modalMode === "add"
                                ? "Add New Topic"
                                : modalMode === "edit"
                                    ? "Edit Topic"
                                    : modalMode === "delete"
                                        ? "Delete Topic"
                                        : modalMode === "addExam"
                                            ? "Add New Exam"
                                            : "Add New Assignment"}
                        </h2>
                        <form onSubmit={handleSubmit}>
                            {modalMode === "addExam" && (
                                <>
                                    <input
                                        type="text"
                                        value={newExamData.title}
                                        onChange={(e) => setNewExamData({...newExamData, title: e.target.value})}
                                        className="w-full p-2 border rounded mb-4"
                                        placeholder="Exam title"
                                        required
                                    />
                                    <input
                                        type="date"
                                        value={newExamData.date}
                                        onChange={(e) => setNewExamData({...newExamData, date: e.target.value})}
                                        className="w-full p-2 border rounded mb-4"
                                        required
                                    />
                                    <select
                                        value={newExamData.topic_id}
                                        onChange={(e) => setNewExamData({...newExamData, topic_id: e.target.value})}
                                        className="w-full p-2 border rounded mb-4"
                                        required
                                    >
                                        <option value="">Select a topic</option>
                                        {topics.map(topic => (
                                            <option key={topic.id} value={topic.id}>{topic.title}</option>
                                        ))}
                                    </select>
                                </>
                            )}
                            {modalMode === "addAssignment" && (
                                <>
                                    <input
                                        type="text"
                                        value={newAssignmentData.title}
                                        onChange={(e) => setNewAssignmentData({...newAssignmentData, title: e.target.value})}
                                        className="w-full p-2 border rounded mb-4"
                                        placeholder="Assignment title"
                                        required
                                    />
                                    <input
                                        type="date"
                                        value={newAssignmentData.date}
                                        onChange={(e) => setNewAssignmentData({...newAssignmentData, date: e.target.value})}
                                        className="w-full p-2 border rounded mb-4"
                                        required
                                    />
                                    <select
                                        value={newAssignmentData.topic_id}
                                        onChange={(e) => setNewAssignmentData({...newAssignmentData, topic_id: e.target.value})}
                                        className="w-full p-2 border rounded mb-4"
                                        required
                                    >
                                        <option value="">Select a topic</option>
                                        {topics.map(topic => (
                                            <option key={topic.id} value={topic.id}>{topic.title}</option>
                                        ))}
                                    </select>
                                </>
                            )}
                            {(modalMode !== "delete" && modalMode !== "addExam" && modalMode !== "addAssignment") && (
                                <input
                                    type="text"
                                    value={newTopicTitle}
                                    onChange={(e) => setNewTopicTitle(e.target.value)}
                                    className="w-full p-2 border rounded mb-4"
                                    placeholder="Topic title"
                                    required
                                />
                            )}
                            {modalMode === "delete" && (
                                <p>Are you sure you want to delete this topic?</p>
                            )}
                            <div className="flex justify-end gap-2">
                                <button
                                    type="button"
                                    onClick={closeModal}
                                    className="px-4 py-2 bg-gray-200 rounded"
                                >
                                    Cancel
                                </button>
                                <button
                                    type="submit"
                                    className={`px-4 py-2 rounded text-white ${
                                        modalMode === "delete" ? "bg-red-500" : "bg-blue-500"
                                    }`}
                                >
                                    {modalMode === "add" ? "Add" : 
                                     modalMode === "edit" ? "Save" : 
                                     modalMode === "delete" ? "Delete" :
                                     "Add"}
                                </button>
                            </div>
                        </form>
                    </div>
                </div>
            )}
        </div>
    );
} 