"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { AiOutlinePlus } from "../../../../config/icons";
import { CiEdit } from "react-icons/ci";
import { RiDeleteBin5Line } from "react-icons/ri";
import { supabase } from "../../../../utils/supabase/client";
import ProfileLink from "../../../../components/Header";
import PracticeQuestionsList from "../../../../exam/[id]/PracticeQuestionsList";
import FlashcardsList from "../../../../exam/[id]/FlashcardsList";
import { PiCardsFill, PiExam } from "../../../../config/icons";
import { Card } from "../../../../UI";
import toast from "react-hot-toast";
import { FaFileAlt, FaChevronUp, FaChevronDown } from "react-icons/fa";
import { PiRobot } from "react-icons/pi";
import Header from "../../../../components/Header";
import { MdEdit, MdClose } from "react-icons/md";
export default function TopicClient({ initialData }) {
    const [lessons, setLessons] = useState(initialData.lessons);
    const [assignments, setAssignments] = useState(initialData.assignments);
    const [relatedExams, setRelatedExams] = useState(initialData.relatedExams || []);
    const [activeTab, setActiveTab] = useState('questions');
    const [studyMaterialsExpanded, setStudyMaterialsExpanded] = useState(true);
    const router = useRouter();

    // Modal type can now be: "edit", "delete", "addLesson", "addAssignment", "editExam"
    const [modalType, setModalType] = useState(null);
    const [selectedLesson, setSelectedLesson] = useState(null);
    const [editTitle, setEditTitle] = useState("");
    const [selectedExam, setSelectedExam] = useState(null);
    const [editExamTitle, setEditExamTitle] = useState("");

    // New states for adding items:
    const [newLessonTitle, setNewLessonTitle] = useState("");
    const [newAssignmentTitle, setNewAssignmentTitle] = useState("");
    const [newAssignmentDueDate, setNewAssignmentDueDate] = useState("");

    // Define assignment statuses using numbers, as in your KanbanBoard
    const assignmentStatuses = [
        { id: 0, title: "Not Started" },
        { id: 1, title: "In Progress" },
        { id: 2, title: "Finished" },
    ];

    // -----------------------------------------------------------
    // NEW: Compute upcoming assignments by filtering out past due ones
    const todayMidnight = new Date();
    todayMidnight.setHours(0, 0, 0, 0);
    const upcomingAssignments = assignments.filter(a => {
        // If no dueDate is available, skip this assignment
        if (!a.dueDate) return false;
        const dueDate = new Date(a.dueDate);
        dueDate.setHours(0, 0, 0, 0);
        return dueDate >= todayMidnight;
    });
    // -----------------------------------------------------------

    // Removed old addLesson() which used a prompt.
    // New handler for adding lesson via modal:
    const handleAddLessonSubmit = async () => {
        if (!newLessonTitle) return;
        // Get the current user to satisfy the row-level security policy (auth.uid() = uid)
        const { data: { user } } = await supabase.auth.getUser();
        if (!user) return console.error("User is not authenticated");

        const { data, error } = await supabase
            .from('lessons')
            .insert([{ 
                title: newLessonTitle, 
                topic_id: initialData.topic.id,
                uid: user.id,
                status: 0, // Default status "Not Started"
            }])
            .select();

        if (error) {
            console.error('Error adding lesson:', error);
            toast.error('Failed to create lesson. Please try again.');
        } else {
            setLessons([...lessons, data[0]]);
            setModalType(null);
            toast.success('Lesson created successfully!');
        }
    };

    // New handler for adding Assignment via modal:
    const handleAddAssignmentSubmit = async () => {
        if (!newAssignmentTitle || !newAssignmentDueDate) return;
        // Get the current user to satisfy the row-level security policy (auth.uid() = uid)
        const { data: { user } } = await supabase.auth.getUser();
        if (!user) return console.error("User is not authenticated");

        const { data, error } = await supabase
            .from('assignments')
            .insert([{ 
                title: newAssignmentTitle, 
                date: newAssignmentDueDate,
                topic_id: initialData.topic.id,
                uid: user.id, // added uid to satisfy the RLS policy
            }])
            .select();

        if (error) {
            console.error('Error adding assignment:', error);
            toast.error('Failed to create assignment. Please try again.');
        } else {
            // Make sure the new assignment has the same format as the server-provided assignments
            const newAssignment = {
                ...data[0],
                formattedDate: new Date(data[0].date).toLocaleDateString(),
                dueDate: data[0].date || null
            };
            
            setAssignments([...assignments, newAssignment]);
            setModalType(null);
            toast.success('Assignment created successfully!');
        }
    };

    // Modal-based functions for edit and delete actions
    const handleEditSubmit = async (lessonId) => {
        if (!editTitle) return;

        const { error } = await supabase
            .from('lessons')
            .update({ title: editTitle })
            .eq('id', lessonId);

        if (error) {
            console.error('Error updating lesson title:', error);
            toast.error('Failed to update lesson. Please try again.');
        } else {
            setLessons(lessons.map(lesson => 
                lesson.id === lessonId ? { ...lesson, title: editTitle } : lesson
            ));
            setModalType(null);
            setSelectedLesson(null);
            toast.success('Lesson updated successfully!');
        }
    };

    const handleDeleteConfirm = async (lessonId) => {
        const { error } = await supabase
            .from('lessons')
            .delete()
            .eq('id', lessonId);

        if (error) {
            console.error('Error deleting lesson:', error);
            toast.error('Failed to delete lesson. Please try again.');
        } else {
            setLessons(lessons.filter(lesson => lesson.id !== lessonId));
            setModalType(null);
            setSelectedLesson(null);
            toast.success('Lesson deleted successfully!');
        }
    };

    const handleInlineAssignmentStatusChange = async (assignment, newStatus) => {
        const { error } = await supabase
            .from('assignments')
            .update({ 
                status: newStatus,
                updated_at: new Date().toISOString()
            })
            .eq('id', assignment.id);

        if (error) {
            console.error('Error updating assignment status:', error);
            toast.error('Failed to update assignment status. Please try again.');
        } else {
            setAssignments(assignments.map(a =>
                a.id === assignment.id ? { ...a, status: newStatus, updated_at: new Date().toISOString() } : a
            ));
            toast.success('Assignment status updated!');
        }
    };

    // Add this new function after handleInlineAssignmentStatusChange
    const handleDeleteAssignment = async (assignmentId) => {
        const { error } = await supabase
            .from('assignments')
            .delete()
            .eq('id', assignmentId);

        if (error) {
            console.error('Error deleting assignment:', error);
            toast.error('Failed to delete assignment. Please try again.');
        } else {
            setAssignments(assignments.filter(a => a.id !== assignmentId));
            toast.success('Assignment deleted successfully!');
        }
    };

    const handleEditExamSubmit = async (examId) => {
        if (!editExamTitle) return;

        const { error } = await supabase
            .from('exams')
            .update({ title: editExamTitle })
            .eq('id', examId);

        if (error) {
            console.error('Error updating exam title:', error);
            toast.error('Failed to update exam. Please try again.');
        } else {
            setRelatedExams(relatedExams.map(exam => 
                exam.id === examId ? { ...exam, title: editExamTitle } : exam
            ));
            setModalType(null);
            setSelectedExam(null);
            toast.success('Exam updated successfully!');
        }
    };

    return (
        <div className="mx-auto p-4 sm:p-6 relative">
            <Header />
            <div className="mb-6">
                <Link href="../../../" className="hover:underline">
                    Dashboard
                </Link>
                <span> / </span>
                <Link href=".." className="hover:underline">
                    {initialData.courseTitle}
                </Link>
                <span> /</span>
                <span className="font-bold"> {initialData.topicTitle}</span>
            </div>

            <div className="flex mb-6 items-center">
                <h1 className="text-3xl font-bold w-fit sm:w-auto">
                    {initialData.topicTitle}
                </h1>

            </div>

            {/* Study Tools Section */}
            <div className="mb-6">
                    
                    {/* Combined Practice Questions and Flashcards Panel */}
                    <div className="bg-gray-50 rounded-lg p-4 sm:p-5 border border-gray-400">
                        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 mb-4">
                            <h3 className="text-xl font-semibold">Study Materials</h3>
                            <div className="flex flex-wrap gap-2 items-center">
                                {studyMaterialsExpanded && (
                                    <div className="flex flex-wrap gap-2">
                                        <button 
                                            onClick={() => setActiveTab('questions')}
                                            className={`px-3 py-1.5 sm:px-4 sm:py-2 rounded-lg text-sm font-medium transition-colors ${
                                                activeTab === 'questions' 
                                                ? 'bg-blue-500 text-white' 
                                                : 'bg-white text-gray-700 hover:bg-gray-100'
                                            }`}
                                        >
                                            Practice Questions
                                        </button>
                                        <button 
                                            onClick={() => setActiveTab('flashcards')}
                                            className={`px-3 py-1.5 sm:px-4 sm:py-2 rounded-lg text-sm font-medium transition-colors ${
                                                activeTab === 'flashcards' 
                                                ? 'bg-blue-500 text-white' 
                                                : 'bg-white text-gray-700 hover:bg-gray-100'
                                            }`}
                                        >
                                            Flashcards
                                        </button>
                                    </div>
                                )}
                                <button 
                                    onClick={() => setStudyMaterialsExpanded(!studyMaterialsExpanded)}
                                    className="p-1 rounded-full hover:bg-gray-200 transition-colors" 
                                    aria-label={studyMaterialsExpanded ? "Collapse" : "Expand"}
                                >
                                    {studyMaterialsExpanded ? (
                                        <FaChevronUp className="text-gray-600" />
                                    ) : (
                                        <FaChevronDown className="text-gray-600" />
                                    )}
                                </button>
                            </div>
                        </div>
                        {studyMaterialsExpanded && (
                            <div className="mt-4">
                                {activeTab === 'questions' ? (
                                    <PracticeQuestionsList examId={initialData.topic.id} alwaysExpanded={true} />
                                ) : (
                                    <FlashcardsList topicId={initialData.topic.id} alwaysExpanded={true} />
                                )}
                            </div>
                        )}
                    </div>
                </div>

            {/* Related Exams Section */}
            <div className="mb-8">
                <div className="bg-white rounded-lg relative">
                    <div className="flex items-center justify-between">
                    <h2 className="text-2xl font-semibold mb-4 flex items-center">
                        Exams
                    </h2>
                    <Link 
                            href={`/course/${encodeURIComponent(initialData.courseTitle)}/topic/${encodeURIComponent(initialData.topicTitle)}/practice-exam`}
                            className="inline-flex items-center bg-violet-600 hover:bg-violet-700 text-white font-medium py-2 px-4 rounded-md transition-colors whitespace-nowrap flex-shrink-0"
                        >
                            <PiRobot className="mr-2" /> Create Practice Exam
                        </Link>
                    </div>

                    {relatedExams.length > 0 ? (
                        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                            {relatedExams.map(exam => (
                                <Link 
                                    href={`/exam/${exam.id}`}
                                    key={exam.id}
                                    className="block"
                                >
                                    <Card className="p-4 relative group transition-all duration-300 hover:shadow-lg">
                                        <div className="flex justify-between items-start">
                                            <h3 className="font-medium text-lg group-hover:text-blue-600 transition-colors">
                                                {exam.title}
                                            </h3>
                                            <div className="px-2 py-1 text-xs font-medium rounded-full" 
                                                style={{
                                                    backgroundColor: exam.status === 0 ? "#f3f4f6" : 
                                                                      exam.status === 1 ? "#dbeafe" : 
                                                                      "#dcfce7",
                                                    color: exam.status === 0 ? "#1f2937" : 
                                                           exam.status === 1 ? "#1e40af" : 
                                                           "#166534"
                                                }}>
                                                {exam.status === 0 ? "Not Started" : 
                                                exam.status === 1 ? "In Progress" : 
                                                "Completed"}
                                            </div>
                                        </div>
                                        {exam.formattedDate && (
                                            <p className="text-sm text-gray-500 mt-2">
                                                Date: {exam.formattedDate}
                                            </p>
                                        )}
                                        <div className="absolute top-2 right-2 opacity-0 group-hover:opacity-100 transition-opacity duration-200 flex gap-2">
                                            <button
                                                onClick={(e) => {
                                                    e.preventDefault();
                                                    e.stopPropagation();
                                                    setSelectedExam(exam);
                                                    setEditExamTitle(exam.title);
                                                    setModalType("editExam");
                                                }}
                                                className="p-2 text-gray-950"
                                            >
                                                <MdEdit className="text-sm" />
                                            </button>
                                        </div>
                                    </Card>
                                </Link>
                            ))}
                        </div>
                    ) : (
                        <p className="text-gray-500">No exams are associated with this topic.</p>
                    )}
                </div>
            </div>

            {/* Lessons Section */}
            <div>
                <div className="flex items-center mb-4">
                    <h2 className="text-2xl font-semibold">Lessons</h2>
                    {/* Updated + button for adding a Lesson */}
                    <button
                        onClick={() => {
                            setModalType("addLesson");
                            setNewLessonTitle("");
                        }}
                        className="text-xl text-gray-500 hover:text-gray-700 ml-2"
                    >
                        <AiOutlinePlus className="text-2xl" />
                    </button> 
                </div>

                <div className="flex gap-4 flex-wrap">
                    {lessons.map((lesson) => (
                        <Card
                            key={lesson.id}
                            className="p-4 relative group flex items-center justify-between w-full"
                        >
                            <Link
                                href={`${initialData.topicTitle}/notes/${lesson.id}`}
                                className="text-lg font-medium hover:text-blue-600 transition-colors"
                            >
                                {lesson.title}
                            </Link>
                            <div className="absolute top-2 right-2 opacity-0 group-hover:opacity-100 transition-opacity duration-200 flex gap-2">
                                <button
                                    onClick={() => {
                                        setSelectedLesson(lesson);
                                        setEditTitle(lesson.title);
                                        setModalType("edit");
                                    }}
                                    className="p-2 text-gray-950"
                                >
                                    <MdEdit className="text-sm" />
                                </button>
                                <button
                                    onClick={() => {
                                        setSelectedLesson(lesson);
                                        setModalType("delete");
                                    }}
                                    className="p-2 text-red-700 rounded"
                                >
                                    <MdClose className="text-sm" />
                                </button>
                            </div>
                        </Card>
                    ))}
                </div>
            </div>

            {/* assignments Section */}
            <div className="mt-8">
                <div className="flex items-center mb-4">
                    <h2 className="text-2xl font-semibold mr-2">Assignments</h2>
                    {/* New + button for adding an Assignment */}
                    <button 
                        onClick={() => {
                            setModalType("addAssignment");
                            setNewAssignmentTitle("");
                            setNewAssignmentDueDate("");
                        }} 
                        className="text-xl text-gray-500 hover:text-gray-700"
                    >
                        <AiOutlinePlus className="text-2xl" />
                    </button>
                </div>
                {upcomingAssignments.length > 0 ? (
                    <div className="flex flex-wrap gap-4">
                        {upcomingAssignments.map(assignment => (
                            <Card 
                                key={assignment.id} 
                                className="p-4 relative group transition-shadow duration-200 hover:shadow-lg w-full sm:w-auto"
                            >
                                <div className="flex flex-col">
                                    <span className="font-medium text-lg hover:text-blue-600 transition-colors">{assignment.title}</span>
                                    <span className="text-sm text-gray-500 mb-2">
                                        {assignment.formattedDate}
                                    </span>
                                    <div className="mt-2">
                                        <select
                                            value={assignment.status ?? 0}
                                            onChange={(e) => handleInlineAssignmentStatusChange(assignment, Number(e.target.value))}
                                            className="text-sm border border-gray-300 p-1 rounded"
                                            style={{
                                                backgroundColor: (assignment.status ?? 0) === 0 ? "#f3f4f6" : 
                                                                 (assignment.status ?? 0) === 1 ? "#dbeafe" : 
                                                                 "#dcfce7"
                                            }}
                                        >
                                            <option value={0} className="bg-gray-100">Not Started</option>
                                            <option value={1} className="bg-blue-100">In Progress</option>
                                            <option value={2} className="bg-green-100">Finished</option>
                                        </select>
                                    </div>
                                </div>
                                <button
                                    onClick={() => handleDeleteAssignment(assignment.id)}
                                    className="absolute top-2 right-2 p-2 text-red-700 opacity-0 group-hover:opacity-100 transition-opacity duration-200"
                                >
                                    <RiDeleteBin5Line />
                                </button>
                            </Card>
                        ))}
                    </div>
                ) : (
                    <p className="text-gray-500">No assignments found.</p>
                )}
            </div>

            {/* Modal for Editing Lesson */}
            {modalType === "edit" && selectedLesson && (
                <div className="fixed inset-0 flex items-center justify-center bg-black bg-opacity-50 z-50">
                    <div className="bg-white rounded-lg shadow-lg p-6 w-11/12 max-w-md">
                        <h2 className="text-xl font-semibold mb-4">Edit Lesson Name</h2>
                        <input
                            type="text"
                            value={editTitle}
                            onChange={(e) => setEditTitle(e.target.value)}
                            className="w-full p-2 border border-gray-300 rounded mb-4"
                            placeholder="Enter new lesson name"
                        />
                        <div className="flex justify-end space-x-2">
                            <button
                                onClick={() => setModalType(null)}
                                className="px-4 py-2 bg-gray-300 rounded hover:bg-gray-400"
                            >
                                Cancel
                            </button>
                            <button 
                                onClick={() => handleEditSubmit(selectedLesson.id)}
                                className="px-4 py-2 bg-blue-500 text-white rounded hover:bg-blue-600"
                            >
                                Save
                            </button>
                        </div>
                    </div>
                </div>
            )}

            {/* Modal for Confirming Deletion */}
            {modalType === "delete" && selectedLesson && (
                <div className="fixed inset-0 flex items-center justify-center bg-black bg-opacity-50 z-50">
                    <div className="bg-white rounded-lg shadow-lg p-6 w-11/12 max-w-md">
                        <h2 className="text-xl font-semibold mb-4">Confirm Delete</h2>
                        <p className="mb-4">Are you sure you want to delete the lesson "{selectedLesson.title}"?</p>
                        <div className="flex justify-end space-x-2">
                            <button
                                onClick={() => setModalType(null)}
                                className="px-4 py-2 bg-gray-300 rounded hover:bg-gray-400"
                            >
                                Cancel
                            </button>
                            <button
                                onClick={() => handleDeleteConfirm(selectedLesson.id)}
                                className="px-4 py-2 bg-red-500 text-white rounded hover:bg-red-600"
                            >
                                Delete
                            </button>
                        </div>
                    </div>
                </div>
            )}

            {/* Modal for Adding Lesson */}
            {modalType === "addLesson" && (
                <div className="fixed inset-0 flex items-center justify-center bg-black bg-opacity-50 z-50">
                    <div className="bg-white rounded-lg shadow-lg p-6 w-11/12 max-w-md">
                        <h2 className="text-xl font-semibold mb-4">Add Lesson</h2>
                        <input
                            type="text"
                            value={newLessonTitle}
                            onChange={(e) => setNewLessonTitle(e.target.value)}
                            className="w-full p-2 border border-gray-300 rounded mb-4"
                            placeholder="Enter lesson name"
                        />
                        <div className="flex justify-end space-x-2">
                            <button
                                onClick={() => setModalType(null)}
                                className="px-4 py-2 bg-gray-300 rounded hover:bg-gray-400"
                            >
                                Cancel
                            </button>
                            <button
                                onClick={handleAddLessonSubmit}
                                className="px-4 py-2 bg-blue-500 text-white rounded hover:bg-blue-600"
                            >
                                Save
                            </button>
                        </div>
                    </div>
                </div>
            )}

            {/* Modal for Adding Assignment */}
            {modalType === "addAssignment" && (
                <div className="fixed inset-0 flex items-center justify-center bg-black bg-opacity-50 z-50">
                    <div className="bg-white rounded-lg shadow-lg p-6 w-11/12 max-w-md">
                        <h2 className="text-xl font-semibold mb-4">Add Assignment</h2>
                        <input
                            type="text"
                            value={newAssignmentTitle}
                            onChange={(e) => setNewAssignmentTitle(e.target.value)}
                            className="w-full p-2 border border-gray-300 rounded mb-4"
                            placeholder="Enter assignment name"
                        />
                        <input
                            type="date"
                            value={newAssignmentDueDate}
                            onChange={(e) => setNewAssignmentDueDate(e.target.value)}
                            className="w-full p-2 border border-gray-300 rounded mb-4"
                        />
                        <div className="flex justify-end space-x-2">
                            <button
                                onClick={() => setModalType(null)}
                                className="px-4 py-2 bg-gray-300 rounded hover:bg-gray-400"
                            >
                                Cancel
                            </button>
                            <button
                                onClick={handleAddAssignmentSubmit}
                                className="px-4 py-2 bg-blue-500 text-white rounded hover:bg-blue-600"
                            >
                                Save
                            </button>
                        </div>
                    </div>
                </div>
            )}

            {/* Modal for Editing Exam */}
            {modalType === "editExam" && selectedExam && (
                <div className="fixed inset-0 flex items-center justify-center bg-black bg-opacity-50 z-50">
                    <div className="bg-white rounded-lg shadow-lg p-6 w-11/12 max-w-md">
                        <h2 className="text-xl font-semibold mb-4">Edit Exam Name</h2>
                        <input
                            type="text"
                            value={editExamTitle}
                            onChange={(e) => setEditExamTitle(e.target.value)}
                            className="w-full p-2 border border-gray-300 rounded mb-4"
                            placeholder="Enter new exam name"
                        />
                        <div className="flex justify-end space-x-2">
                            <button
                                onClick={() => setModalType(null)}
                                className="px-4 py-2 bg-gray-300 rounded hover:bg-gray-400"
                            >
                                Cancel
                            </button>
                            <button 
                                onClick={() => handleEditExamSubmit(selectedExam.id)}
                                className="px-4 py-2 bg-blue-500 text-white rounded hover:bg-blue-600"
                            >
                                Save
                            </button>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
} 