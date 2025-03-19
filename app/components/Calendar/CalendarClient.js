"use client"

import { useState, useEffect } from "react";
import { supabase } from "../../utils/supabase/client";
import { IoMdAdd } from "react-icons/io";
import { GrFormPreviousLink, GrFormNextLink } from "react-icons/gr";
import { PiExam } from "react-icons/pi";
import { MdOutlineAssignment } from "react-icons/md";
import { AiOutlineEdit, AiOutlineDelete } from "react-icons/ai";
import LoadingCard from "../LoadingCard";
import Link from "next/link";
import toast from "react-hot-toast";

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

// Helper function to format date for display
const formatDate = (dateString) => {
    const date = new Date(dateString);
    return date.toLocaleDateString('default', { 
        month: 'long', 
        day: 'numeric',
        year: 'numeric'
    });
};

const hasContent = (date, exams, assignments) => {
    return exams.some(item => item.date.startsWith(date)) || 
           assignments.some(item => item.date.startsWith(date));
};

const DayContentModal = ({ date, exams, assignments, onClose, updateAssignmentStatus, updateExamStatus }) => (
    <div className="fixed inset-0 flex items-center justify-center bg-black bg-opacity-50 backdrop-blur-md">
        <div className="p-4 rounded shadow-lg w-11/12 max-w-md max-h-[80vh] overflow-y-auto bg-white text-black border border-gray-700 rounded-lg">
            <div className="flex justify-between items-center mb-4">
                <h3 className="font-bold text-lg">{formatDate(date)}</h3>
                <button onClick={onClose} className="text-gray-500 hover:text-gray-700 text-xl">
                    &times;
                </button>
            </div>
            <div className="space-y-4">
                {exams.length > 0 && (
                    <div>
                        <h4 className="font-bold mb-2">Exams</h4>
                        {exams.map((item) => (
                            <div
                                key={`exam-${item.id}`}
                                className="flex items-center justify-between p-2 border rounded-lg"
                            >
                                <div className="flex items-center gap-2 p-2 border rounded-lg cursor-pointer hover:bg-gray-900"
                                    onClick={() => window.location.href = `/exam/${item.id}`}
                                >
                                    <PiExam className="text-xl" />
                                    <span>{item.title}</span>
                                </div>
                                <div className="flex gap-2">
                                    <select
                                        value={item.status || 0}
                                        onChange={(e) => updateExamStatus(item.id, Number(e.target.value))}
                                        className={`text-xs p-1 rounded ${getStatusText(item.status).color}`}
                                        title="Status"
                                    >
                                        <option className="bg-gray-200" value={0} title="Not Started">Not Started</option>
                                        <option className="bg-yellow-200" value={1} title="In Progress">In Progress</option>
                                        <option className="bg-green-200" value={2} title="Completed">Completed</option>
                                    </select>
                                </div>
                            </div>
                        ))}
                    </div>
                )}
                
                {assignments.length > 0 && (
                    <div>
                        <h4 className="font-bold mb-2">Assignments</h4>
                        {assignments.map((item) => (
                            <div
                                key={`assignment-${item.id}`}
                                className="flex items-center justify-between p-2 border rounded-lg"
                            >
                                <div className="flex items-center gap-2">
                                    <MdOutlineAssignment className="text-xl" />
                                    <span>{item.title}</span>
                                </div>
                                                                                <select
                                                    value={item.status || 0}
                                                    onChange={(e) => updateAssignmentStatus(item.id, Number(e.target.value))}
                                                    className={`text-xs p-1 rounded ${getStatusText(item.status).color}`}
                                                    title="Status"
                                                >
                                                    <option className="bg-gray-200" value={0} title="Not Started">Not Started</option>
                                                    <option className="bg-yellow-200" value={1} title="In Progress">In Progress</option>
                                                    <option className="bg-green-200" value={2} title="Completed">Completed</option>
                                                </select>
                            </div>
                        ))}
                    </div>
                )}
                {!exams.length && !assignments.length && (
                    <p className="text-gray-500 text-center">No events for this day</p>
                )}
            </div>
        </div>
    </div>
);

const StatusIndicator = ({ status, isMobile }) => {
    const statusColors = {
        0: 'bg-gray-500',
        1: 'bg-yellow-200',
        2: 'bg-green-200'
    };

    if (isMobile) {
        return (
            <div className={`w-3 h-3 rounded-full ${statusColors[status || 0]}`} />
        );
    }

    return (
        <div className={`text-xs px-2 py-1 rounded ${statusColors[status || 0]}`}>
            {getStatusText(status).text}
        </div>
    );
};

const Calendar = ({ exam, assignments: initialAssignments, courses: initialCourses, topics: initialTopics }) => {
    const [currentDate, setCurrentDate] = useState(new Date());
    const [exams, setExams] = useState(exam || []);
    const [assignments, setAssignments] = useState(initialAssignments || []);
    const [courses, setCourses] = useState(initialCourses || []);
    const [topics, setTopics] = useState(initialTopics || []);
    const [selectedCourse, setSelectedCourse] = useState("");
    const [selectedExam, setSelectedExam] = useState(null);
    const [selectedDate, setSelectedDate] = useState(null);
    // New states to track which exam/assignment is hovered:
    const [hoveredExamId, setHoveredExamId] = useState(null);
    const [hoveredAssignmentId, setHoveredAssignmentId] = useState(null);
    
    // NEW: State to store current user's id
    const [userId, setUserId] = useState(null);

    // NEW: State for storing exam-topic-course relationships
    const [examTopicMap, setExamTopicMap] = useState({});
    const [assignmentTopicMap, setAssignmentTopicMap] = useState({});
    const [topicCourseMap, setTopicCourseMap] = useState({});

    // NEW: Fetch the current user id on mount
    useEffect(() => {
        async function fetchUser() {
            const { data: { user }, error } = await supabase.auth.getUser();
            if (error) {
                console.error("Error fetching user:", error);
            } else if (user) {
                setUserId(user.id);
            }
        }
        fetchUser();
    }, []);

    // Define fetchRelationships outside useEffect so it can be called from anywhere
    const fetchRelationships = async () => {
        if (!userId) return;
        
        // Fetch exam-topic relationships
        const { data: examTopics } = await supabase
            .from("exam_topics")
            .select("*");
        
        if (examTopics) {
            const examMap = {};
            examTopics.forEach(et => {
                examMap[et.exam_id] = et.topic_id;
            });
            setExamTopicMap(examMap);
        }

        // Fetch assignments with their topic_ids
        const { data: assignmentsWithTopics } = await supabase
            .from("assignments")
            .select("id, topic_id")
            .eq("uid", userId);
        
        if (assignmentsWithTopics) {
            const assignmentMap = {};
            assignmentsWithTopics.forEach(a => {
                if (a.topic_id) {
                    assignmentMap[a.id] = a.topic_id;
                }
            });
            setAssignmentTopicMap(assignmentMap);
        }

        // Build topic-course map
        const topicMap = {};
        topics.forEach(topic => {
            topicMap[topic.id] = topic.course_id;
        });
        setTopicCourseMap(topicMap);
    };

    // NEW: Fetch relationships between exams, topics, and courses
    useEffect(() => {
        fetchRelationships();
    // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [exams, assignments, topics, userId]);

    // Helper function to get course name for an item
    const getCourseName = (item, itemType) => {
        try {
            let topicId;
            if (itemType === 'exam') {
                topicId = examTopicMap[item.id];
            } else {
                // Try to get topic_id from our map first, then fall back to the item itself
                topicId = assignmentTopicMap[item.id] || item.topic_id;
            }
            
            if (!topicId) return "";
            
            const courseId = topicCourseMap[topicId];
            if (!courseId) return "";
            
            const course = courses.find(c => c.id === courseId);
            return course ? course.title : "";
        } catch (error) {
            console.error("Error getting course name:", error);
            return "";
        }
    };

    // For handling add modal for exam/assignment
    const [isChoosingModal, setIsChoosingModal] = useState(false);
    const [modalType, setModalType] = useState(null); // 'exam' or 'assignment'
    const [newExam, setNewExam] = useState({ title: "", date: "", topic_ids: [] });
    const [newAssignment, setNewAssignment] = useState({ title: "", date: "", topic_id: "" });

    // NEW: Loading state for the calendar data
    const [loading, setLoading] = useState(true);

    // Helper function to initiate the drag event with item data.
    const handleDragStart = (e, item, type) => {
        e.dataTransfer.setData("application/json", JSON.stringify({ id: item.id, type }));
    };

    // Allow drop by preventing default behavior.
    const handleDragOver = (e) => {
        e.preventDefault();
    };

    // Handle drop event: update the item's date in the backend and local state.
    const handleDrop = async (e, dropDate) => {
        e.preventDefault();
        const data = e.dataTransfer.getData("application/json");
        if (data) {
            const { id, type } = JSON.parse(data);
            
            if (type === "exam") {
                const { error, data: updatedExam } = await supabase
                    .from("exams")
                    .update({ date: dropDate })
                    .eq("id", id)
                    .eq("uid", userId)
                    .select()
                    .single();

                if (!error && updatedExam) {
                    setExams((prev) => prev.map((exam) => (exam.id === id ? updatedExam : exam)));
                } else {
                    console.error("Error updating exam date:", error);
                }
            } else if (type === "assignment") {
                // First update the assignment
                const { error: updateError } = await supabase
                    .from("assignments")
                    .update({ date: dropDate })
                    .eq("id", id)
                    .eq("uid", userId);

                if (!updateError) {
                    // Then fetch the updated assignment
                    const { data: updatedAssignment, error: fetchError } = await supabase
                        .from("assignments")
                        .select("*")
                        .eq("id", id)
                        .eq("uid", userId)
                        .single();

                    if (!fetchError && updatedAssignment) {
                        setAssignments((prev) =>
                            prev.map((assignment) => 
                                assignment.id === id ? updatedAssignment : assignment
                            )
                        );
                    } else {
                        console.error("Error fetching updated assignment:", fetchError);
                    }
                } else {
                    console.error("Error updating assignment date:", updateError);
                }
            }
        }
    };

    // Add this useEffect to mark past assignments as completed
    useEffect(() => {
        const now = new Date();
        now.setHours(0, 0, 0, 0);
    
        const updatedAssignments = assignments.map(assignment => {
            const assignmentDate = new Date(assignment.date);
            assignmentDate.setHours(0, 0, 0, 0);
            
            if (assignmentDate < now && assignment.status !== 2) {
                return { ...assignment, status: 2, isPast: true };
            }
            return { ...assignment, isPast: assignmentDate < now };
        });
    
        setAssignments(updatedAssignments);
        setLoading(false);
    }, [initialAssignments]);
    
    // NEW: Add this useEffect to mark past exams
    useEffect(() => {
        const now = new Date();
        now.setHours(0, 0, 0, 0);
    
        const updatedExams = (exam || []).map((examItem) => {
            const examDate = new Date(examItem.date);
            examDate.setHours(0, 0, 0, 0);
            return { ...examItem, isPast: examDate < now };
        });
    
        setExams(updatedExams);
    }, [exam]);

    // ----------------------------
    // Navigation Functions
    // ----------------------------
    const prevMonth = () =>
        setCurrentDate(new Date(currentDate.getFullYear(), currentDate.getMonth() - 1, 1));
    const nextMonth = () =>
        setCurrentDate(new Date(currentDate.getFullYear(), currentDate.getMonth() + 1, 1));

    const goToCurrentMonth = () => {
        setCurrentDate(new Date());
    };

    const daysInMonth = new Date(
        currentDate.getFullYear(),
        currentDate.getMonth() + 1,
        0
    ).getDate();
    const firstDayOfMonth = new Date(
        currentDate.getFullYear(),
        currentDate.getMonth(),
        1
    ).getDay();
    const weekDays = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
    // Convert from JavaScript's day format (Sun=0) to Monday-first format
    const adjustedFirstDay = firstDayOfMonth === 0 ? 6 : firstDayOfMonth - 1;

    // Calculate days from previous month to display
    const daysInPrevMonth = new Date(
        currentDate.getFullYear(),
        currentDate.getMonth(),
        0
    ).getDate();

    // Calculate days from next month to display
    const totalCells = 42; // 6 rows x 7 days
    const daysFromNextMonth = totalCells - (adjustedFirstDay + daysInMonth);

    // ----------------------------
    // Handling Cell Clicks and Modal Choice
    // ----------------------------
    const handleAddClick = (date) => {
        // When clicking plus icon, record the date for new item and show choice modal
        setNewExam({ ...newExam, date });
        setNewAssignment({ ...newAssignment, date });
        setIsChoosingModal(true);
    };

    const chooseItemType = (type) => {
        // type is either 'exam' or 'assignment'
        setModalType(type);
        setIsChoosingModal(false);
    };

    // ----------------------------
    // Detailed Exam View: Using redirect
    // ----------------------------
    // Instead of opening a modal, we simply redirect to a separate page.
    const handleExamClick = (e, examId) => {
        e.stopPropagation(); // Prevent triggering the day click
        window.location.href = `/exam/${examId}`;
    };

    // ----------------------------
    // Submit Handlers for Adding Items
    // ----------------------------
    const handleSubmitExam = async (e) => {
        e.preventDefault();
        
        if (newExam.id) {
            // Update existing exam
            const { data, error } = await supabase
                .from("exams")
                .update({
                    title: newExam.title,
                    date: newExam.date,
                    uid: userId
                })
                .eq('id', newExam.id)
                .eq('uid', userId)
                .select()
                .single();

            if (!error && data) {
                // Update the relationships in exam_topics table
                if (newExam.topic_ids && newExam.topic_ids.length > 0) {
                    // First delete existing relationships
                    await supabase
                        .from("exam_topics")
                        .delete()
                        .eq("exam_id", newExam.id);
                    
                    // Then create new relationships for each selected topic
                    const examTopicsPromises = newExam.topic_ids.map(topic_id => 
                        supabase
                            .from("exam_topics")
                            .insert([{
                                exam_id: newExam.id,
                                topic_id: topic_id,
                                created_at: new Date().toISOString()
                            }])
                    );
                    
                    await Promise.all(examTopicsPromises);
                }
                
                setExams(exams.map(exam => 
                    exam.id === newExam.id ? data : exam
                ));
                
                // Update exam-topic relationships in state
                fetchRelationships();
                
                resetModals();
                toast.success('Exam updated successfully!');
            } else {
                console.error("Error updating exam:", error);
                toast.error('Failed to update exam. Please try again.');
            }
        } else {
            // Create new exam
            const { data, error } = await supabase
                .from("exams")
                .insert([{ 
                    title: newExam.title, 
                    date: newExam.date, 
                    uid: userId,
                    status: 0
                }])
                .select()
                .single();

            if (!error && data) {
                // Create the relationships in exam_topics table
                if (newExam.topic_ids && newExam.topic_ids.length > 0) {
                    const examTopicsPromises = newExam.topic_ids.map(topic_id => 
                        supabase
                            .from("exam_topics")
                            .insert([{
                                exam_id: data.id,
                                topic_id: topic_id,
                                created_at: new Date().toISOString()
                            }])
                    );
                    
                    await Promise.all(examTopicsPromises);
                }
                
                setExams([...exams, data]);
                
                // Update exam-topic relationships in state
                fetchRelationships();
                
                resetModals();
                toast.success('Exam created successfully!');
            } else {
                console.error("Error creating exam:", error);
                toast.error('Failed to create exam. Please try again.');
            }
        }
    };

    const handleSubmitAssignment = async (e) => {
        e.preventDefault();
        
        if (newAssignment.id) {
            // Update existing assignment
            const { data, error } = await supabase
                .from("assignments")
                .update({
                    title: newAssignment.title,
                    date: newAssignment.date,
                    topic_id: newAssignment.topic_id,
                    uid: userId
                })
                .eq('id', newAssignment.id)
                .eq('uid', userId)
                .select()
                .single();

            if (!error && data) {
                setAssignments(assignments.map(assignment => 
                    assignment.id === newAssignment.id ? { ...data, status: assignment.status } : assignment
                ));
                resetModals();
                toast.success('Assignment updated successfully!');
            } else {
                console.error("Error updating assignment:", error);
                toast.error('Failed to update assignment. Please try again.');
            }
        } else {
            // Create new assignment
            const { data, error } = await supabase
                .from("assignments")
                .insert([{ ...newAssignment, status: 0, uid: userId }])
                .select()
                .single();

            if (!error && data) {
                setAssignments([...assignments, data]);
                resetModals();
                toast.success('Assignment created successfully!');
            } else {
                console.error("Error creating assignment:", error);
                toast.error('Failed to create assignment. Please try again.');
            }
        }
    };

    const updateAssignmentStatus = async (assignmentId, newStatus) => {
        const { error } = await supabase
            .from("assignments")
            .update({ 
                status: newStatus,
                updated_at: new Date().toISOString() 
            })
            .eq("id", assignmentId)
            .eq("uid", userId);

        if (error) {
            console.error("Error updating assignment status:", error);
            toast.error('Failed to update assignment status.');
            return;
        }

        setAssignments(assignments.map(assignment => 
            assignment.id === assignmentId 
                ? { ...assignment, status: newStatus, updated_at: new Date().toISOString() }
                : assignment
        ));
        toast.success('Assignment status updated!');
    };

    const updateExamStatus = async (examId, newStatus) => {
        const { error } = await supabase
            .from("exams")
            .update({ status: newStatus })
            .eq("id", examId)
            .eq("uid", userId);

        if (!error) {
            // Update the local state
            setExams((prev) =>
                prev.map((exam) => (exam.id === examId ? { ...exam, status: newStatus } : exam))
            );
            toast.success('Exam status updated!');
        } else {
            console.error("Error updating exam status:", error);
            toast.error('Failed to update exam status.');
        }
    };

    const resetModals = () => {
        setModalType(null);
        setIsChoosingModal(false);
        setNewExam({ title: "", date: "", topic_ids: [] });
        setNewAssignment({ title: "", date: "", topic_id: "" });
        setShowNewTopicForm(false);
        setNewTopicTitle("");
        setTopicCreationError("");
    };

    // Add this function to handle click events
    const handleDayClick = (date, dayExams, isMobile) => {
        if (isMobile) {
            setSelectedDate(date);
        }
    };

    // Add states for delete confirmation modal
    const [showDeleteConfirmation, setShowDeleteConfirmation] = useState(false);
    const [itemToDelete, setItemToDelete] = useState(null);
    const [deleteType, setDeleteType] = useState(null); // 'exam' or 'assignment'

    const handleDeleteExam = async (examId) => {
        // Show confirmation modal instead of using window.confirm
        setItemToDelete(examId);
        setDeleteType('exam');
        setShowDeleteConfirmation(true);
    };

    const handleDeleteAssignment = async (assignmentId) => {
        // Show confirmation modal instead of using window.confirm
        setItemToDelete(assignmentId);
        setDeleteType('assignment');
        setShowDeleteConfirmation(true);
    };

    // New function to handle the actual deletion after confirmation
    const confirmDelete = async () => {
        try {
            if (deleteType === 'exam' && itemToDelete) {
                const { error } = await supabase
                    .from("exams")
                    .delete()
                    .eq("id", itemToDelete)
                    .eq("uid", userId);

                if (!error) {
                    setExams(exams.filter(exam => exam.id !== itemToDelete));
                    toast.success('Exam deleted successfully!');
                } else {
                    console.error("Error deleting exam:", error);
                    toast.error('Failed to delete exam. Please try again.');
                }
            } else if (deleteType === 'assignment' && itemToDelete) {
                const { error } = await supabase
                    .from("assignments")
                    .delete()
                    .eq("id", itemToDelete)
                    .eq("uid", userId);

                if (!error) {
                    setAssignments(assignments.filter(assignment => assignment.id !== itemToDelete));
                    toast.success('Assignment deleted successfully!');
                } else {
                    console.error("Error deleting assignment:", error);
                    toast.error('Failed to delete assignment. Please try again.');
                }
            }

            // Reset the state
            setShowDeleteConfirmation(false);
            setItemToDelete(null);
            setDeleteType(null);
        } catch (error) {
            console.error(`Error deleting ${deleteType}:`, error);
            toast.error(`Failed to delete ${deleteType}`);
        }
    };

    const handleEditExam = (exam) => {
        // First, fetch the current topic_ids for this exam
        const getExamTopics = async (examId) => {
            const { data } = await supabase
                .from("exam_topics")
                .select("topic_id")
                .eq("exam_id", examId);
            
            return data ? data.map(et => et.topic_id) : [];
        };
        
        getExamTopics(exam.id).then(topic_ids => {
            setNewExam({
                title: exam.title,
                date: exam.date,
                topic_ids: topic_ids,
                id: exam.id
            });
            setModalType("exam");
        });
    };

    const handleEditAssignment = (assignment) => {
        setNewAssignment({
            title: assignment.title,
            date: assignment.date,
            topic_id: assignment.topic_id,
            id: assignment.id
        });
        setModalType("assignment");
    };

    // NEW: State for showing new topic form
    const [showNewTopicForm, setShowNewTopicForm] = useState(false);
    const [newTopicTitle, setNewTopicTitle] = useState("");
    const [topicCreationError, setTopicCreationError] = useState("");
    const [isCreatingTopic, setIsCreatingTopic] = useState(false);

    // NEW: Function to handle creating a new topic
    const handleCreateTopic = async () => {
        if (selectedCourse) {
            setIsCreatingTopic(true);
            setTopicCreationError("");
            
            const { data, error } = await supabase
                .from("topics")
                .insert([{
                    title: newTopicTitle,
                    course_id: selectedCourse,
                    uid: userId
                }])
                .select()
                .single();

            setIsCreatingTopic(false);

            if (!error && data) {
                setTopics([...topics, data]);
                setNewExam(prev => ({
                    ...prev,
                    topic_ids: [...prev.topic_ids, data.id]
                }));
                setNewTopicTitle("");
                setShowNewTopicForm(false);
            } else {
                console.error("Error creating topic:", error);
                setTopicCreationError(error.message || "Failed to create topic. Please try again.");
            }
        }
    };

    if (loading) {
        return (
            <div className="flex items-center justify-center min-h-[400px]">
                <LoadingCard className="min-w-[300px]" />
            </div>
        );
    }

    return (
        <div className="mx-auto p-4 rounded-lg">
            {/* Navigation header */}
            <div className="flex justify-around items-center mb-4">
                <div className="flex items-center gap-4">
                    <button 
                        className="text-2xl hover:bg-gray-100 p-2 rounded-full transition-colors " 
                        onClick={prevMonth}
                        title="Previous Month"
                    >
                        <GrFormPreviousLink />
                    </button>
                    <h2 className="font-bold text-xl">
                        {currentDate.toLocaleString("default", { month: "long", year: "numeric" })}
                    </h2>                
                    <button 
                        onClick={goToCurrentMonth}
                        title="Today"
                        className="px-4 py-2 text-sm bg-gray-100 hover:bg-gray-200 rounded-full transition-colors"
                    >
                        Today
                    </button> 
                    <button 
                        className="text-2xl hover:bg-gray-100 p-2 rounded-full transition-colors" 
                        onClick={nextMonth}
                        title="Next Month"
                    >
                        <GrFormNextLink />
                    </button>
                </div>

            </div>

            {/* Calendar grid with responsive design */}
            <div className="grid grid-cols-7 gap-2 border border-gray-400 rounded-lg p-4">
                {weekDays.map((day) => (
                    <div key={day} className="font-bold text-center p-2 h-8">
                        <span className="hidden sm:inline">{day}</span>
                        <span className="sm:hidden">{day[0]}</span>
                    </div>
                ))}
                {/* Previous month days */}
                {Array(adjustedFirstDay).fill(null).map((_, i) => {
                    const prevMonthDay = daysInPrevMonth - adjustedFirstDay + i + 1;
                    const prevMonthDate = new Date(
                        currentDate.getFullYear(),
                        currentDate.getMonth() - 1,
                        prevMonthDay
                    ).toISOString().split('T')[0];
                    
                    const dayExams = exams.filter((item) => item.date.startsWith(prevMonthDate));
                    const dayAssignments = assignments.filter((item) => item.date.startsWith(prevMonthDate));
                    
                    return (
                        <div
                            key={`prev-${i}`}
                            onDragOver={handleDragOver}
                            onDrop={(e) => handleDrop(e, prevMonthDate)}
                            onClick={() => {
                                const isMobile = window.innerWidth < 1024;
                                handleDayClick(prevMonthDate, dayExams, isMobile);
                            }}
                            className="border p-2 relative group cursor-pointer border border-gray-300 rounded-lg p-2 sm:min-h-24 min-h-12 text-gray-400"
                        >
                            {/* Add button */}
                            <button
                                title="Add Event"
                                onClick={(e) => {
                                    e.stopPropagation();
                                    handleAddClick(prevMonthDate);
                                }}
                                className="absolute top-1 right-1 opacity-0 group-hover:opacity-100 hover:bg-gray-200 rounded-full p-1"
                            >
                                <IoMdAdd className="text-gray-600" />
                            </button>

                            <div className="flex flex-col items-center sm:items-start">
                                <span className="">
                                    {prevMonthDay}
                                </span>
                                
                                {/* Content for mobile and medium screens */}
                                <div className="lg:hidden mt-1 flex flex-wrap gap-1 justify-center rounded-lg p-2">
                                    {dayExams.length > 0 && (
                                        <div className="w-3 h-3 rounded-full bg-blue-400" 
                                             title={`${dayExams.length} exam${dayExams.length > 1 ? 's' : ''}`} />
                                    )}
                                    {dayAssignments.map((item) => (
                                        <StatusIndicator 
                                            key={item.id} 
                                            status={item.status} 
                                            isMobile={true}
                                        />
                                    ))}
                                </div>

                                {/* Full content for larger screens */}
                                <div className="hidden lg:block w-full ">
                                    {dayExams.map((item) => (
                                        <div 
                                            key={`exam-${item.id}`}
                                            draggable={true}
                                            onDragStart={(e) => handleDragStart(e, item, "exam")}
                                            className={`flex items-center justify-between mt-1 p-1 text-sm rounded-lg 
                                            ${item.isPast 
                                                    ? 'bg-gray-100 text-gray-500 border-none' 
                                                    : 'hover:bg-gray-100'} cursor-pointer relative`}
                                            onMouseEnter={() => setHoveredExamId(item.id)}
                                            onMouseLeave={() => setHoveredExamId(null)}
                                        >
                                            <Link 
                                                href={`/exam/${item.id}`}
                                                className="flex flex-col gap-1 w-full border border-gray-400 rounded-lg p-2"
                                            >
                                                <div className="flex items-center gap-2">
                                                    <PiExam className="text-xl" />
                                                    {item.title}
                                                </div>
                                                {getCourseName(item, 'exam') && (
                                                    <div className="text-xs text-gray-500  ml-7">
                                                        {getCourseName(item, 'exam')}
                                                    </div>
                                                )}
                                                                                            <div className="" onClick={(e) => e.stopPropagation()}>

                                            </div>
                                            </Link>
                                            {/* Hover Actions - Only show when this specific item is hovered */}
                                            {hoveredExamId === item.id && (
                                                <div className="absolute right-0 top-1/2 -translate-y-1/2 flex items-center gap-1 bg-white shadow-md rounded-md p-1 mr-2">
                                                    <button
                                                        onClick={(e) => {
                                                            e.stopPropagation();
                                                            handleEditExam(item);
                                                        }}
                                                        className="p-1 hover:bg-gray-100 rounded-full text-gray-600"
                                                        title="Edit"
                                                    >
                                                        <AiOutlineEdit size={16} />
                                                    </button>
                                                    <button
                                                        onClick={(e) => {
                                                            e.stopPropagation();
                                                            handleDeleteExam(item.id);
                                                        }}
                                                        className="p-1 hover:bg-gray-100 rounded-full text-red-500"
                                                        title="Delete"
                                                    >
                                                        <AiOutlineDelete size={16} />
                                                    </button>
                                                </div>
                                            )}

                                        </div>
                                    ))}
                                    {dayAssignments.map((item) => (
                                        <div 
                                            key={`assignment-${item.id}`}
                                            draggable={true}
                                            onDragStart={(e) => handleDragStart(e, item, "assignment")}
                                            className={`flex items-center justify-between mt-1 p-1 text-sm rounded-lg 
                                                ${item.isPast 
                                                    ? 'bg-gray-100 text-gray-500 border-none' 
                                                    : 'hover:bg-gray-100'} cursor-pointer relative`}
                                            onMouseEnter={() => setHoveredAssignmentId(item.id)}
                                            onMouseLeave={() => setHoveredAssignmentId(null)}
                                        >
                                            <div className="flex flex-col gap-1 w-full border border-gray-400 rounded-lg p-2">
                                                <div className="flex items-center gap-2">
                                                    <MdOutlineAssignment className="text-xl" />
                                                    {item.title}
                                                </div>
                                                {getCourseName(item, 'assignment') && (
                                                    <div className="text-xs text-gray-500  ml-7">
                                                        {getCourseName(item, 'assignment')}
                                                    </div>
                                                )}
                                                                                            <div className="" onClick={(e) => e.stopPropagation()}>
                                                <select
                                                    value={item.status || 0}
                                                    onChange={(e) => updateAssignmentStatus(item.id, Number(e.target.value))}
                                                    className={`text-xs p-1 rounded ${getStatusText(item.status).color}`}
                                                    title="Status"
                                                >
                                                    <option className="bg-gray-200" value={0} title="Not Started">Not Started</option>
                                                    <option className="bg-yellow-200" value={1} title="In Progress">In Progress</option>
                                                    <option className="bg-green-200" value={2} title="Completed">Completed</option>
                                                </select>
                                            </div>
                                            </div>
                                            {hoveredAssignmentId === item.id && (
                                                <div className="absolute right-0 top-1/2 -translate-y-1/2 flex items-center gap-1 bg-white shadow-md rounded-md p-1 mr-2">
                                                    <button
                                                        onClick={(e) => {
                                                            e.stopPropagation();
                                                            handleEditAssignment(item);
                                                        }}
                                                        className="p-1 hover:bg-gray-100 rounded-full text-gray-600"
                                                        title="Edit"
                                                    >
                                                        <AiOutlineEdit size={16} />
                                                    </button>
                                                    <button
                                                        onClick={(e) => {
                                                            e.stopPropagation();
                                                            handleDeleteAssignment(item.id);
                                                        }}
                                                        className="p-1 hover:bg-gray-100 rounded-full text-red-500"
                                                        title="Delete"
                                                    >
                                                        <AiOutlineDelete size={16} />
                                                    </button>
                                                </div>
                                            )}

                                        </div>
                                    ))}
                                </div>
                            </div>
                        </div>
                    );
                })}
                {/* Current month days */}
                {[...Array(daysInMonth)].map((_, day) => {
                    const date = new Date(
                        currentDate.getFullYear(),
                        currentDate.getMonth(),
                        day + 1
                    ).toISOString().split('T')[0];
                    
                    const dayExams = exams.filter((item) => item.date.startsWith(date));
                    const dayAssignments = assignments.filter((item) => item.date.startsWith(date));
                    const hasEvents = hasContent(date, exams, assignments);

                    return (
                        <div
                            key={day}
                            onDragOver={handleDragOver}
                            onDrop={(e) => handleDrop(e, date)}
                            onClick={() => {
                                const isMobile = window.innerWidth < 1024;
                                handleDayClick(date, dayExams, isMobile);
                            }}
                            className={`border p-2 relative group cursor-pointer border border-gray-300 rounded-lg p-2
                                ${(() => {
                                    // Get today's date in local timezone without time component
                                    const today = new Date();
                                    const todayStr = new Date(today.getFullYear(), today.getMonth(), today.getDate()).toISOString().split('T')[0];
                                    return date === todayStr ? "bg-gray-300 rounded " : "";
                                })()}
                                sm:min-h-24 min-h-12 rounded-lg `}
                        >
                            {/* Add button */}
                            <button
                                title="Add Event"
                                onClick={(e) => {
                                    e.stopPropagation();
                                    handleAddClick(date);
                                }}
                                className="absolute top-1 right-1 opacity-0 group-hover:opacity-100 hover:bg-gray-200 rounded-full p-1"
                            >
                                <IoMdAdd className="text-gray-600" />
                            </button>

                            <div className="flex flex-col items-center sm:items-start">
                                <span className="">
                                    {new Date(currentDate.getFullYear(), currentDate.getMonth(), day + 1).getDate()}
                                </span>
                                
                                {/* Content for mobile and medium screens */}
                                <div className="lg:hidden mt-1 flex flex-wrap gap-1 justify-center rounded-lg p-2">
                                    {dayExams.length > 0 && (
                                        <div className="w-3 h-3 rounded-full bg-blue-400" 
                                             title={`${dayExams.length} exam${dayExams.length > 1 ? 's' : ''}`} />
                                    )}
                                    {dayAssignments.map((item) => (
                                        <StatusIndicator 
                                            key={item.id} 
                                            status={item.status} 
                                            isMobile={true}
                                        />
                                    ))}
                                </div>

                                {/* Full content for larger screens */}
                                <div className="hidden lg:block w-full">
                                    {dayExams.map((item) => (
                                        <div 
                                            key={`exam-${item.id}`}
                                            draggable={true}
                                            onDragStart={(e) => handleDragStart(e, item, "exam")}
                                            className={`flex items-center justify-between mt-1 p-1 text-sm rounded-lg 
                                            ${item.isPast 
                                                    ? 'bg-gray-100 text-gray-500 border-none' 
                                                    : 'hover:bg-gray-100'} cursor-pointer relative`}
                                            onMouseEnter={() => setHoveredExamId(item.id)}
                                            onMouseLeave={() => setHoveredExamId(null)}
                                        >
                                            <Link 
                                                href={`/exam/${item.id}`}
                                                className="flex flex-col gap-1 w-full border border-gray-400 rounded-lg p-2"
                                            >
                                                <div className="flex items-center gap-2">
                                                    <PiExam className="text-xl" />
                                                    {item.title}
                                                </div>
                                                {getCourseName(item, 'exam') && (
                                                    <div className="text-xs text-gray-500  ml-7">
                                                        {getCourseName(item, 'exam')}
                                                    </div>
                                                )}
                                                <div className="" onClick={(e) => e.stopPropagation()}>

                                                </div>
                                            </Link>
                                            {/* Hover Actions - Only show when this specific item is hovered */}
                                            {hoveredExamId === item.id && (
                                                <div className="absolute right-0 top-1/2 -translate-y-1/2 flex items-center gap-1 bg-white shadow-md rounded-md p-1 mr-2">
                                                    <button
                                                        onClick={(e) => {
                                                            e.stopPropagation();
                                                            handleEditExam(item);
                                                        }}
                                                        className="p-1 hover:bg-gray-100 rounded-full text-gray-600"
                                                        title="Edit"
                                                    >
                                                        <AiOutlineEdit size={16} />
                                                    </button>
                                                    <button
                                                        onClick={(e) => {
                                                            e.stopPropagation();
                                                            handleDeleteExam(item.id);
                                                        }}
                                                        className="p-1 hover:bg-gray-100 rounded-full text-red-500"
                                                        title="Delete"
                                                    >
                                                        <AiOutlineDelete size={16} />
                                                    </button>
                                                </div>
                                            )}

                                        </div>
                                    ))}
                                    {dayAssignments.map((item) => (
                                        <div 
                                            key={`assignment-${item.id}`}
                                            draggable={true}
                                            onDragStart={(e) => handleDragStart(e, item, "assignment")}
                                            className={`flex items-center justify-between mt-1 p-1 text-sm rounded-lg 
                                                ${item.isPast 
                                                    ? 'bg-gray-100 text-gray-500 border-none' 
                                                    : 'hover:bg-gray-100'} cursor-pointer relative`}
                                            onMouseEnter={() => setHoveredAssignmentId(item.id)}
                                            onMouseLeave={() => setHoveredAssignmentId(null)}
                                        >
                                            <div className="flex flex-col gap-1 w-full border border-gray-400 rounded-lg p-2">
                                                <div className="flex items-center gap-2">
                                                    <MdOutlineAssignment className="text-xl" />
                                                    {item.title}
                                                </div>
                                                {getCourseName(item, 'assignment') && (
                                                    <div className="text-xs text-gray-500  ml-7">
                                                        {getCourseName(item, 'assignment')}
                                                    </div>
                                                )}
                                                                                            <div className="" onClick={(e) => e.stopPropagation()}>
                                                <select
                                                    value={item.status || 0}
                                                    onChange={(e) => updateAssignmentStatus(item.id, Number(e.target.value))}
                                                    className={`text-xs p-1 rounded ${getStatusText(item.status).color}`}
                                                    title="Status"
                                                >
                                                    <option className="bg-gray-200" value={0} title="Not Started">Not Started</option>
                                                    <option className="bg-yellow-200" value={1} title="In Progress">In Progress</option>
                                                    <option className="bg-green-200" value={2} title="Completed">Completed</option>
                                                </select>
                                            </div>                                            </div>
                                            {hoveredAssignmentId === item.id && (
                                                <div className="absolute right-0 top-1/2 -translate-y-1/2 flex items-center gap-1 bg-white shadow-md rounded-md p-1 mr-2">
                                                    <button
                                                        onClick={(e) => {
                                                            e.stopPropagation();
                                                            handleEditAssignment(item);
                                                        }}
                                                        className="p-1 hover:bg-gray-100 rounded-full text-gray-600"
                                                        title="Edit"
                                                    >
                                                        <AiOutlineEdit size={16} />
                                                    </button>
                                                    <button
                                                        onClick={(e) => {
                                                            e.stopPropagation();
                                                            handleDeleteAssignment(item.id);
                                                        }}
                                                        className="p-1 hover:bg-gray-100 rounded-full text-red-500"
                                                        title="Delete"
                                                    >
                                                        <AiOutlineDelete size={16} />
                                                    </button>
                                                </div>
                                            )}

                                        </div>
                                    ))}
                                </div>
                            </div>
                        </div>
                    );
                })}
                {/* Next month days */}
                {Array(daysFromNextMonth).fill(null).map((_, i) => {
                    const nextMonthDay = i + 1;
                    const nextMonthDate = new Date(
                        currentDate.getFullYear(),
                        currentDate.getMonth() + 1,
                        nextMonthDay
                    ).toISOString().split('T')[0];
                    
                    const dayExams = exams.filter((item) => item.date.startsWith(nextMonthDate));
                    const dayAssignments = assignments.filter((item) => item.date.startsWith(nextMonthDate));
                    
                    return (
                        <div
                            key={`next-${i}`}
                            onDragOver={handleDragOver}
                            onDrop={(e) => handleDrop(e, nextMonthDate)}
                            onClick={() => {
                                const isMobile = window.innerWidth < 1024;
                                handleDayClick(nextMonthDate, dayExams, isMobile);
                            }}
                            className="border p-2 relative group cursor-pointer border border-gray-300 rounded-lg p-2 sm:min-h-24 min-h-12 text-gray-400"
                        >
                            {/* Add button */}
                            <button
                                title="Add Event"
                                onClick={(e) => {
                                    e.stopPropagation();
                                    handleAddClick(nextMonthDate);
                                }}
                                className="absolute top-1 right-1 opacity-0 group-hover:opacity-100 hover:bg-gray-200 rounded-full p-1"
                            >
                                <IoMdAdd className="text-gray-600" />
                            </button>

                            <div className="flex flex-col items-center sm:items-start">
                                <span className="">
                                    {nextMonthDay}
                                </span>
                                
                                {/* Content for mobile and medium screens */}
                                <div className="lg:hidden mt-1 flex flex-wrap gap-1 justify-center rounded-lg p-2">
                                    {dayExams.length > 0 && (
                                        <div className="w-3 h-3 rounded-full bg-blue-400" 
                                             title={`${dayExams.length} exam${dayExams.length > 1 ? 's' : ''}`} />
                                    )}
                                    {dayAssignments.map((item) => (
                                        <StatusIndicator 
                                            key={item.id} 
                                            status={item.status} 
                                            isMobile={true}
                                        />
                                    ))}
                                </div>

                                {/* Full content for larger screens */}
                                <div className="hidden lg:block w-full">
                                    {dayExams.map((item) => (
                                        <div 
                                            key={`exam-${item.id}`}
                                            draggable={true}
                                            onDragStart={(e) => handleDragStart(e, item, "exam")}
                                            className={`flex items-center justify-between mt-1 p-1 text-sm rounded-lg 
                                            ${item.isPast 
                                                    ? 'bg-gray-100 text-gray-500 border-none' 
                                                    : 'hover:bg-gray-100'} cursor-pointer relative`}
                                            onMouseEnter={() => setHoveredExamId(item.id)}
                                            onMouseLeave={() => setHoveredExamId(null)}
                                        >
                                            <Link 
                                                href={`/exam/${item.id}`}
                                                className="flex flex-col gap-1 w-full border border-gray-400 rounded-lg p-2"
                                            >
                                                <div className="flex items-center gap-2">
                                                    <PiExam className="text-xl" />
                                                    {item.title}
                                                </div>
                                                {getCourseName(item, 'exam') && (
                                                    <div className="text-xs text-gray-500 ml-7">
                                                        {getCourseName(item, 'exam')}
                                                    </div>
                                                )}
                                                <div className="" onClick={(e) => e.stopPropagation()}>

                                                </div>
                                            </Link>
                                            {/* Hover Actions */}
                                            {hoveredExamId === item.id && (
                                                <div className="absolute right-0 top-1/2 -translate-y-1/2 flex items-center gap-1 bg-white shadow-md rounded-md p-1 mr-2">
                                                    <button
                                                        onClick={(e) => {
                                                            e.stopPropagation();
                                                            handleEditExam(item);
                                                        }}
                                                        className="p-1 hover:bg-gray-100 rounded-full text-gray-600"
                                                        title="Edit"
                                                    >
                                                        <AiOutlineEdit size={16} />
                                                    </button>
                                                    <button
                                                        onClick={(e) => {
                                                            e.stopPropagation();
                                                            handleDeleteExam(item.id);
                                                        }}
                                                        className="p-1 hover:bg-gray-100 rounded-full text-red-500"
                                                        title="Delete"
                                                    >
                                                        <AiOutlineDelete size={16} />
                                                    </button>
                                                </div>
                                            )}
                                        </div>
                                    ))}
                                    {dayAssignments.map((item) => (
                                        <div 
                                            key={`assignment-${item.id}`}
                                            draggable={true}
                                            onDragStart={(e) => handleDragStart(e, item, "assignment")}
                                            className={`flex items-center justify-between mt-1 p-1 text-sm rounded-lg 
                                                ${item.isPast 
                                                    ? 'bg-gray-100 text-gray-500 border-none' 
                                                    : 'hover:bg-gray-100'} cursor-pointer relative`}
                                            onMouseEnter={() => setHoveredAssignmentId(item.id)}
                                            onMouseLeave={() => setHoveredAssignmentId(null)}
                                        >
                                            <div className="flex flex-col gap-1 w-full border border-gray-400 rounded-lg p-2">
                                                <div className="flex items-center gap-2">
                                                    <MdOutlineAssignment className="text-xl" />
                                                    {item.title}
                                                </div>
                                                {getCourseName(item, 'assignment') && (
                                                    <div className="text-xs text-gray-500  ml-7">
                                                        {getCourseName(item, 'assignment')}
                                                    </div>
                                                )}
                                                                                            <div className="" onClick={(e) => e.stopPropagation()}>
                                                <select
                                                    value={item.status || 0}
                                                    onChange={(e) => updateAssignmentStatus(item.id, Number(e.target.value))}
                                                    className={`text-xs p-1 rounded ${getStatusText(item.status).color}`}
                                                    title="Status"
                                                >
                                                    <option className="bg-gray-200" value={0} title="Not Started">Not Started</option>
                                                    <option className="bg-yellow-200" value={1} title="In Progress">In Progress</option>
                                                    <option className="bg-green-200" value={2} title="Completed">Completed</option>
                                                </select>
                                            </div>
                                            </div>
                                            {hoveredAssignmentId === item.id && (
                                                <div className="absolute right-0 top-1/2 -translate-y-1/2 flex items-center gap-1 bg-white shadow-md rounded-md p-1 mr-2">
                                                    <button
                                                        onClick={(e) => {
                                                            e.stopPropagation();
                                                            handleEditAssignment(item);
                                                        }}
                                                        className="p-1 hover:bg-gray-100 rounded-full text-gray-600"
                                                        title="Edit"
                                                    >
                                                        <AiOutlineEdit size={16} />
                                                    </button>
                                                    <button
                                                        onClick={(e) => {
                                                            e.stopPropagation();
                                                            handleDeleteAssignment(item.id);
                                                        }}
                                                        className="p-1 hover:bg-gray-100 rounded-full text-red-500"
                                                        title="Delete"
                                                    >
                                                        <AiOutlineDelete size={16} />
                                                    </button>
                                                </div>
                                            )}

                                        </div>
                                    ))}
                                </div>
                            </div>
                        </div>
                    );
                })}
            </div>

            {/* Mobile view modal */}
            {selectedDate && window.innerWidth < 1024 && (
                <DayContentModal
                    date={selectedDate}
                    exams={exams.filter(item => item.date.startsWith(selectedDate))}
                    assignments={assignments.filter(item => item.date.startsWith(selectedDate))}
                    onClose={() => setSelectedDate(null)}
                    updateAssignmentStatus={updateAssignmentStatus}
                    updateExamStatus={updateExamStatus}
                />
            )}

            {/* Choice Modal: Ask user whether to add Exam or Assignment */}
            {isChoosingModal && (
                <div className="fixed inset-0 flex items-center justify-center bg-black bg-opacity-50 backdrop-blur-sm">
                    <div className="bg-white p-4 rounded shadow-md w-80">
                        <h3 className="text-xl mb-4">What would you like to add?</h3>
                        <div className="flex justify-around">
                            <button onClick={() => chooseItemType("exam")} className="px-4 py-2 border rounded" title="Add Exam">
                                Exam
                            </button>
                            <button onClick={() => chooseItemType("assignment")} className="px-4 py-2 border rounded" title="Add Assignment">
                                Assignment
                            </button>
                        </div>
                        <button className="mt-4 text-sm text-gray-500" onClick={resetModals} title="Cancel">
                            Cancel
                        </button>
                    </div>
                </div>
            )}

            {/* Form Modal: Either for Exam or Assignment */}
            {modalType === "exam" && (
                <div className="fixed inset-0 flex items-center justify-center bg-black bg-opacity-50 backdrop-blur-xl">
                    <form className="bg-white p-4 rounded shadow-md w-96" onSubmit={handleSubmitExam}>
                        <h3 className="text-xl mb-4">{newExam.id ? "Edit Exam" : "Add Exam"}</h3>
                        <label className="block mb-2" htmlFor="Exam Title">
                            Exam Title:
                            <input
                                type="text"
                                value={newExam.title}
                                onChange={(e) => setNewExam({ ...newExam, title: e.target.value })}
                                className="w-full p-2 border rounded"
                                required
                            />
                        </label>
                        <label className="block mb-2" htmlFor="Course">
                            Course:
                            <select
                                value={selectedCourse}
                                onChange={async (e) => {
                                    const courseId = e.target.value;
                                    setSelectedCourse(courseId);
                                    const { data } = await supabase.from("topics").select("*").eq("course_id", courseId);
                                    if (data) setTopics(data);
                                    setNewExam({ ...newExam, topic_ids: [] });
                                }}
                                className="w-full p-2 border rounded"
                                required
                                htmlFor="course"
                            >
                                <option value="">Select a course</option>
                                {courses.map((course) => (
                                    <option key={course.id} value={course.id} id={course.id}>
                                        {course.title}
                                    </option>
                                ))}
                            </select>
                        </label>
                        <label className="block mb-4">
                            <span className="block mb-1">Topics:</span>
                            <div className="max-h-40 overflow-y-auto border rounded p-2">
                                {topics.filter(topic => !selectedCourse || topic.course_id === selectedCourse).map(topic => (
                                    <div key={topic.id} className="flex items-center mb-2">
                                        <input
                                            type="checkbox"
                                            id={`topic-${topic.id}`}
                                            value={topic.id}
                                            checked={newExam.topic_ids.includes(topic.id)}
                                            onChange={(e) => {
                                                const topicId = topic.id;
                                                setNewExam(prev => ({
                                                    ...prev,
                                                    topic_ids: e.target.checked
                                                        ? [...prev.topic_ids, topicId]
                                                        : prev.topic_ids.filter(id => id !== topicId)
                                                }));
                                            }}
                                            className="h-4 w-4 text-blue-600 focus:ring-blue-500 border-gray-300 rounded"
                                            disabled={!selectedCourse}
                                        />
                                        <label htmlFor={`topic-${topic.id}`} className="ml-2 block text-sm text-gray-900">
                                            {topic.title}
                                        </label>
                                    </div>
                                ))}
                            </div>
                            {topics.length === 0 && selectedCourse && (
                                <p className="text-sm text-red-500">No topics available for this course. Please add topics first.</p>
                            )}
                            {selectedCourse && (
                                <div className="mt-2 flex items-center">
                                    <button 
                                        type="button" 
                                        onClick={() => setShowNewTopicForm(true)}
                                        className="px-3 py-1 text-sm bg-green-500 text-white rounded hover:bg-green-600 transition"
                                    >
                                        + Create New Topic
                                    </button>
                                </div>
                            )}
                        </label>
                        
                        {/* New Topic Form */}
                        {showNewTopicForm && selectedCourse && (
                            <div className="mb-4 p-3 border rounded bg-gray-50">
                                <div className="flex justify-between items-center mb-2">
                                    <h4 className="font-medium">Create New Topic</h4>
                                    <button 
                                        type="button" 
                                        onClick={() => {
                                            setShowNewTopicForm(false);
                                            setTopicCreationError("");
                                        }}
                                        className="text-gray-500 hover:text-gray-700"
                                    >
                                        ×
                                    </button>
                                </div>
                                <div className="mb-2">
                                    <input
                                        type="text"
                                        value={newTopicTitle}
                                        onChange={(e) => setNewTopicTitle(e.target.value)}
                                        placeholder="Topic title"
                                        className="w-full p-2 border rounded"
                                        disabled={isCreatingTopic}
                                    />
                                </div>
                                {topicCreationError && (
                                    <div className="mb-2 text-sm text-red-500">
                                        {topicCreationError}
                                    </div>
                                )}
                                <button 
                                    type="button" 
                                    onClick={handleCreateTopic}
                                    disabled={!newTopicTitle.trim() || isCreatingTopic}
                                    className="px-3 py-1 bg-blue-500 text-white rounded hover:bg-blue-600 transition disabled:bg-gray-300 disabled:cursor-not-allowed"
                                >
                                    {isCreatingTopic ? 'Creating...' : 'Create Topic'}
                                </button>
                            </div>
                        )}
                        
                        <div className="flex justify-between mt-4">
                            <button type="submit" className="px-4 py-2 border rounded" title="Add Exam">
                                {newExam.id ? "Update Exam" : "Add Exam"}
                            </button>
                            <button type="button" onClick={resetModals} className="px-4 py-2 border rounded" title="Cancel">
                                Cancel
                            </button>
                        </div>
                    </form>
                </div>
            )}

            {modalType === "assignment" && (
                <div className="fixed inset-0 flex items-center justify-center bg-black bg-opacity-50">
                    <form className="bg-white p-4 rounded shadow-md w-96" onSubmit={handleSubmitAssignment}>
                        <h3 className="text-xl mb-4">Add Assignment</h3>
                        <label className="block mb-2">
                            Assignment Title:
                            <input
                                type="text"
                                value={newAssignment.title}
                                onChange={(e) => setNewAssignment({ ...newAssignment, title: e.target.value })}
                                className="w-full p-2 border rounded"
                                required
                            />
                        </label>
                        <label className="block mb-2">
                            Course:
                            <select
                                value={selectedCourse}
                                onChange={async (e) => {
                                    const courseId = e.target.value;
                                    setSelectedCourse(courseId);
                                    const { data } = await supabase.from("topics").select("*").eq("course_id", courseId);
                                    if (data) setTopics(data);
                                    setNewAssignment({ ...newAssignment, topic_id: "" });
                                }}
                                className="w-full p-2 border rounded"
                                required
                            >
                                <option value="">Select a course</option>
                                {courses.map((course) => (
                                    <option key={course.id} value={course.id}>
                                        {course.title}
                                    </option>
                                ))}
                            </select>
                        </label>
                        <label className="block mb-2">
                            Topic:
                            <select
                                value={newAssignment.topic_id}
                                onChange={(e) => setNewAssignment({ ...newAssignment, topic_id: e.target.value })}
                                className="w-full p-2 border rounded"
                                required
                                disabled={!selectedCourse}
                            >
                                <option value="">Select a topic</option>
                                {topics.map((topic) => (
                                    <option key={topic.id} value={topic.id}>
                                        {topic.title}
                                    </option>
                                ))}
                            </select>
                        </label>
                        <div className="flex justify-between mt-4">
                            <button type="submit" className="px-4 py-2 border rounded" title="Add Assignment">
                                Add Assignment
                            </button>
                            <button type="button" onClick={resetModals} className="px-4 py-2 border rounded" title="Cancel">
                                Cancel
                            </button>
                        </div>
                    </form>
                </div>
            )}

            {/* Delete Confirmation Modal */}
            {showDeleteConfirmation && (
                <div className="fixed inset-0 flex items-center justify-center bg-black bg-opacity-50 z-50 backdrop-blur-sm">
                    <div className="bg-white p-6 rounded-lg shadow-lg w-96">
                        <h3 className="text-xl font-semibold mb-4">Confirm Deletion</h3>
                        <p className="mb-6">
                            Are you sure you want to delete this {deleteType}? This action cannot be undone.
                        </p>
                        <div className="flex justify-end gap-3">
                            <button
                                onClick={() => setShowDeleteConfirmation(false)}
                                className="px-4 py-2 border rounded-md hover:bg-gray-50"
                            >
                                Cancel
                            </button>
                            <button
                                onClick={confirmDelete}
                                className="px-4 py-2 bg-red-500 text-white rounded-md hover:bg-red-600"
                            >
                                Delete
                            </button>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
};

export default Calendar;