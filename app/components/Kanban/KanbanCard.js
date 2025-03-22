import React from "react";
import Link from "next/link";
import { useDrag } from "react-dnd";
import { FaBook, FaClipboardCheck, FaFileAlt, FaQuestion } from "react-icons/fa";

const KanbanCard = ({ task, onEdit, onDelete }) => {
    const [{ isDragging }, drag] = useDrag({
        type: "CARD",
        item: task,
        collect: (monitor) => ({
            isDragging: monitor.isDragging(),
        }),
    });

    // Create URLs for different task types
    let taskUrl = "#";
    let taskIcon = null;

    if (task.type === "exam") {
        taskUrl = `/exam/${task.id}`;
        taskIcon = <FaFileAlt className="text-blue-500" />;
    } else if (task.type === "assignment") {
        taskIcon = <FaClipboardCheck className="text-green-500" />;
    } else if (task.type === "lesson") {
        // Updated URL format: /course/[Course Name]/topic/[Topic Name]/notes/[Lesson ID]
        if (task.course_name && task.topic_name) {
            taskUrl = `/course/${encodeURIComponent(task.course_name)}/topic/${encodeURIComponent(task.topic_name)}/notes/${task.id}`;
        } else {
            // Fallback to the old URL format if course_name or topic_name is missing
            taskUrl = `/lessons/${task.id}`;
        }
        taskIcon = <FaBook className="text-purple-500" />;
    }

    const dueDate = task.date ? new Date(task.date) : null;
    const createdDate = task.created_at ? new Date(task.created_at) : null;
    
    // Calculate days until due date
    const getDueDateText = () => {
        if (!dueDate) return "";
        
        const today = new Date();
        today.setHours(0, 0, 0, 0);
        
        const dueDay = new Date(dueDate);
        dueDay.setHours(0, 0, 0, 0);
        
        const diffTime = dueDay - today;
        const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24)) + 1;
        
        if (diffDays < 0) {
            return "Overdue";
        } else if (diffDays === 0) {
            return "Due today";
        } else if (diffDays === 1) {
            return "Due tomorrow";
        } else {
            return `Due in ${diffDays} days`;
        }
    };

    // Get the appropriate color for the due date text
    const getDueDateColor = () => {
        if (!dueDate) return "text-gray-500";
        
        const today = new Date();
        today.setHours(0, 0, 0, 0);
        
        const dueDay = new Date(dueDate);
        dueDay.setHours(0, 0, 0, 0);
        
        const diffTime = dueDay - today;
        const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));
        
        if (diffDays < 0) {
            return "text-red-600 font-medium";
        } else if (diffDays <= 2) {
            return "text-amber-600 font-medium";
        } else {
            return "text-green-600";
        }
    };

    return (
        <div
            ref={drag}
            style={{ opacity: isDragging ? 0.5 : 1 }}
            className="bg-white p-4 rounded shadow mb-2 cursor-move"
        >
            <div className="flex justify-between items-start">
                <div className="flex-1">
                    <div className="flex items-center gap-2">
                        {taskIcon}
                        {task.type === "exam" || task.type === "lesson" ? (
                            <Link href={taskUrl} className="text-lg font-semibold text-blue-600 hover:text-blue-800">
                                {task.title || `Untitled ${task.type.charAt(0).toUpperCase() + task.type.slice(1)}`}
                            </Link>
                        ) : (
                            <div className="font-semibold">{task.title || "Untitled Assignment"}</div>
                        )}
                    </div>
                    
                    {dueDate && (
                        <div className={`text-xs md:text-sm mt-1 ${getDueDateColor()}`}>
                            {getDueDateText()}
                        </div>
                    )}
                    
                    {!dueDate && createdDate && task.type === "lesson" && (
                        <div className="text-xs md:text-sm text-gray-500 mt-1">
                            Created: {createdDate.toLocaleDateString()}
                        </div>
                    )}
                    
                    {(task.topic_name || task.course_name) && (
                        <div className="text-xs md:text-sm text-gray-600 mt-1">
                            {task.course_name && <span>{task.course_name}</span>}
                            {task.topic_name && (
                                <>
                                    {task.course_name && <span> - </span>}
                                    <span className="truncate block max-w-[200px] overflow-hidden">{task.topic_name}</span>
                                </>
                            )}
                        </div>
                    )}

                    {/* Display question count for practice questions */}
                    {task.questionCount > 0 && (
                        <div className="text-xs md:text-sm text-gray-600 mt-1 flex items-center">
                            <FaQuestion className="mr-1 text-blue-500" />
                            <span>{task.questionCount} questions</span>
                        </div>
                    )}
                </div>
                <div className="flex space-x-1 md:space-x-2">
                    <button
                        onClick={onEdit}
                        className="text-gray-400 hover:text-gray-600 p-1 md:p-2"
                    >
                        <svg className="w-3 h-3 md:w-4 md:h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M15.232 5.232l3.536 3.536m-2.036-5.036a2.5 2.5 0 113.536 3.536L6.5 21.036H3v-3.572L16.732 3.732z" />
                        </svg>
                    </button>
                    <button
                        onClick={onDelete}
                        className="text-gray-400 hover:text-red-600 p-1 md:p-2"
                    >
                        <svg className="w-3 h-3 md:w-4 md:h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
                        </svg>
                    </button>
                </div>
            </div>
        </div>
    );
};

export default KanbanCard;
