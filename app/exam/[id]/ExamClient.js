"use client";
import { useState } from "react";
import Link from "next/link";
import { DndProvider } from "react-dnd";
import { HTML5Backend } from "react-dnd-html5-backend";
import { MdDelete, MdEdit, MdCheck, MdClose } from "react-icons/md";
import { AiOutlinePlus } from "react-icons/ai";
import { supabase } from "../../utils/supabase/client";
import ProfileLink from "../../components/Header";
import PracticeQuestionsList from "./PracticeQuestionsList";
import { useDrag, useDrop } from "react-dnd";

const STATUS_LABELS = {
    0: "Not Started",
    1: "In Progress",
    2: "Good",
    3: "Completed",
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

    return (
        <div
            ref={drag}
            className={`p-3 mb-2 bg-white rounded-md shadow-md cursor-pointer relative 
                ${isDragging ? "opacity-100" : ""} hover:shadow-lg transition-shadow`}
        >
            <Link 
                href={`/course/${exam.course.title}/topic/${exam.topic.title}/notes/${lesson.id}`} 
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

    const handleAddLesson = () => {
        if (newLessonTitle.trim()) {
            addLesson(status, newLessonTitle.trim());
            setNewLessonTitle("");
            setIsAddingLesson(false);
        }
    };

    return (
        <div 
            ref={drop} 
            className={`w-full md:w-1/4 p-4 bg-gray-100 rounded-md ${isOver ? "bg-gray-200" : ""}
                mb-4 md:mb-0 md:mr-4 last:mr-0`}
        >
            <div className="flex items-center justify-between mb-4">
                <h2 className="text-lg font-bold">{STATUS_LABELS[status]}</h2>
                <button 
                    onClick={() => setIsAddingLesson(true)} 
                    className="p-1 hover:bg-gray-200 rounded-full"
                    title="Add Note"
                >
                    <AiOutlinePlus className="text-xl text-gray-500 hover:text-gray-700" />
                </button>
            </div>

            {isAddingLesson && (
                <div className="mb-4 p-2 bg-white rounded-md shadow-md">
                    <input
                        type="text"
                        value={newLessonTitle}
                        onChange={(e) => setNewLessonTitle(e.target.value)}
                        placeholder="Enter lesson title..."
                        className="w-full p-2 border rounded mb-2"
                        autoFocus
                        onKeyDown={(e) => {
                            if (e.key === 'Enter') {
                                handleAddLesson();
                            } else if (e.key === 'Escape') {
                                setIsAddingLesson(false);
                                setNewLessonTitle("");
                            }
                        }}
                    />
                    <div className="flex justify-end gap-2">
                        <button
                            onClick={() => {
                                setIsAddingLesson(false);
                                setNewLessonTitle("");
                            }}
                            className="px-3 py-1 text-sm text-gray-600 hover:text-gray-800"
                        >
                            Cancel
                        </button>
                        <button
                            onClick={handleAddLesson}
                            className="px-3 py-1 text-sm bg-blue-500 text-white rounded hover:bg-blue-600"
                            disabled={!newLessonTitle.trim()}
                        >
                            Add
                        </button>
                    </div>
                </div>
            )}

            <div className="space-y-2">
                {lessons.map((lesson) => (
                    <LessonCard
                        key={lesson.id}
                        lesson={lesson}
                        moveLesson={moveLesson}
                        exam={exam}
                        onDelete={deleteLesson}
                    />
                ))}
            </div>
        </div>
    );
};

export default function ExamClient({ initialData }) {
    const [exam, setExam] = useState(initialData.exam);
    const [lessons, setLessons] = useState(initialData.lessons);
    const [isEditingDate, setIsEditingDate] = useState(false);
    const [editedDate, setEditedDate] = useState(exam.date);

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

    const addLesson = async (status, title) => {
        // Add console.log to debug the new lesson data
        console.log('Adding new lesson with status:', status);
        
        const newLesson = { 
            title: title,
            content: "",
            status: 0, // Always set initial status to 0 (Not Started)
            topic_id: exam.topic.id
        };
        
        console.log('New lesson data:', newLesson);
        
        const { data, error } = await supabase
            .from("lessons")
            .insert(newLesson)
            .select(); // Add select() to get the inserted data

        if (error) {
            console.error("Error adding lesson:", error);
            return;
        }

        console.log('Inserted lesson:', data);

        const { data: updatedLessons, error: fetchError } = await supabase
            .from("lessons")
            .select("id, title, content, status")
            .eq("topic_id", exam.topic.id);

        if (fetchError) {
            console.error("Error fetching updated lessons:", fetchError);
            return;
        }

        console.log('Updated lessons:', updatedLessons);
        setLessons(updatedLessons || []);
    };

    const handleDateUpdate = async () => {
        const { error } = await supabase
            .from("exams")
            .update({ date: editedDate })
            .eq("id", exam.id);

        if (error) {
            console.error("Error updating exam date:", error);
            return;
        }

        // Format the date consistently
        const formattedDate = new Date(editedDate).toLocaleDateString('en-GB', {
            day: '2-digit',
            month: '2-digit',
            year: 'numeric'
        });

        setExam(prev => ({ ...prev, date: formattedDate }));
        setIsEditingDate(false);
    };

    return (
        <DndProvider backend={HTML5Backend}>
            <div className="p-4 md:p-6 mx-auto">
                <div className="mb-6">
                    <Link href="/dashboard" className="hover:underline mb-4 inline-block">
                        Dashboard
                    </Link>
                    <span className="mx-2">/</span>
                    <span className="font-bold">{exam.title}</span>
                </div>
                <ProfileLink />
                <div className="mb-6">
                    <h1 className="text-2xl font-bold mb-2">{exam.title}</h1>
                    <div className="flex items-center gap-2">
                        <div className="text-gray-600 flex items-center">
                            <span>Date: </span>
                            {isEditingDate ? (
                                <div className="inline-flex items-center gap-2 ml-2">
                                    <input
                                        type="date"
                                        value={editedDate}
                                        onChange={(e) => setEditedDate(e.target.value)}
                                        className="border rounded px-2 py-1"
                                        autoFocus
                                    />
                                    <button
                                        onClick={handleDateUpdate}
                                        className="text-green-500 hover:text-green-700"
                                        title="Save"
                                    >
                                        <MdCheck size={20} />
                                    </button>
                                    <button
                                        onClick={() => {
                                            setIsEditingDate(false);
                                            setEditedDate(exam.date);
                                        }}
                                        className="text-red-500 hover:text-red-700"
                                        title="Cancel"
                                    >
                                        <MdClose size={20} />
                                    </button>
                                </div>
                            ) : (
                                <>
                                    <span className="ml-2">{exam.date}</span>
                                    <button
                                        onClick={() => {
                                            setEditedDate(exam.date);
                                            setIsEditingDate(true);
                                        }}
                                        className="ml-2 text-gray-500 hover:text-gray-700"
                                        title="Edit date"
                                    >
                                        <MdEdit size={18} />
                                    </button>
                                </>
                            )}
                        </div>
                    </div>
                    {exam.topic && <div className="text-gray-700">Topic: {exam.topic.title}</div>}
                </div>


                <PracticeQuestionsList examId={exam.topic_id} />


                <h2 className="text-xl font-semibold mt-8 mb-4">Lessons</h2>
                <div className="flex flex-col md:flex-row md:space-x-4">
                    {[0, 1, 2, 3].map((status) => {
                        // Add console.log for filtered lessons
                        const filteredLessons = lessons.filter((lesson) => lesson?.status === status);
                        console.log(`Lessons for status ${status}:`, filteredLessons);
                        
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
            </div>
        </DndProvider>
    );
} 