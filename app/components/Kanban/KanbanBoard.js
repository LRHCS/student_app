import { useState, useMemo, useEffect, useRef } from "react";
import { DndProvider, useDrop } from "react-dnd";
import KanbanCard from "./KanbanCard";
import { supabase } from "../../utils/supabase/client";
import { HTML5Backend } from "react-dnd-html5-backend";
import { TouchBackend } from 'react-dnd-touch-backend';
import EditTaskModal from "./EditTaskModal";
import AddTaskModal from "./AddTaskModal";
import CustomDragLayer from "./CustomDragLayer";

// Add a function to detect touch device
const isTouchDevice = () => {
    if (typeof window === 'undefined') return false;
    return 'ontouchstart' in window || navigator.maxTouchPoints > 0;
};

const statuses = [
    { id: 0, title: "Not Started" },
    { id: 1, title: "In Progress" },
    { id: 2, title: "Finished" },
];

const KanbanBoard = ({ data, mode = "tasks", onDeleteTask, onAddTask, onTaskMoved }) => {
    const [currentUser, setCurrentUser] = useState(null);
    const [tasks, setTasks] = useState([]);

    // Update the useEffect to handle the user session and tasks
    useEffect(() => {
        const getCurrentUser = async () => {
            const { data: { session } } = await supabase.auth.getSession();
            if (session?.user) {
                setCurrentUser(session.user);
                
                // Debug the data for practice questions
                if (mode === "practicequestions") {
                    console.log("Practice Questions Data:", data);
                }
                
                // Process tasks only when we have both user and data
                const userTasks = [
                    ...(mode === "tasks" ? (data.assignments || []).map(a => ({ ...a, type: "assignment" })) : []),
                    ...(mode === "tasks" ? (data.exams || []).map(e => ({ ...e, type: "exam" })) : []),
                    ...(mode === "lessons" ? (data.lessons || []).map(l => ({ ...l, type: "lesson" })) : []),
                    ...(mode === "practicequestions" ? (data || []).map(l => ({ ...l, type: "lesson" })) : [])
                ];
                setTasks(userTasks);
            }
        };
        getCurrentUser();
    }, [data, mode]);

    const [editingTask, setEditingTask] = useState(null);
    const [addingTask, setAddingTask] = useState(null);
    const [addingTaskType, setAddingTaskType] = useState(null);
    const [collapsedGroups, setCollapsedGroups] = useState({
        assignments: false,
        exams: false,
        lessons: false,
        'practice questions': false
    });
    const [selectedStatus, setSelectedStatus] = useState(0); // For mobile view

    // Track heights per status and group type
    const heightsRef = useRef({
        assignments: {},
        exams: {},
        lessons: {},
        'practice questions': {}
    });

    const updateGroupHeight = (status, groupType, height) => {
        // Make sure the group type exists
        if (!heightsRef.current[groupType]) {
            heightsRef.current[groupType] = {};
        }
        
        const currentMax = Math.max(
            ...Object.values(heightsRef.current[groupType]),
            height
        );
        
        // Update all columns for this group type to the maximum height
        Object.keys(heightsRef.current[groupType]).forEach(key => {
            heightsRef.current[groupType][key] = currentMax;
        });
    };

    const toggleGroup = (group) => {
        setCollapsedGroups(prev => ({
            ...prev,
            [group]: !prev[group]
        }));
    };

    const deleteTask = async (task) => {
        if (onDeleteTask) {
            onDeleteTask(task);
            return;
        }
        
        if (confirm('Are you sure you want to delete this task?')) {
            const table = task.type === 'exam' ? 'exams' : 
                         task.type === 'assignment' ? 'assignments' : 'lessons';
            const { error } = await supabase
                .from(table)
                .delete()
                .match({ id: task.id });

            if (!error) {
                setTasks(prevTasks => prevTasks.filter(t => t.id !== task.id));
            }
        }
    };

    const moveTask = async (task, newStatus) => {
        let table;
        if (task.type === "exam") {
            table = "exams";
        } else if (task.type === "assignment") {
            table = "assignments";
        } else {
            table = "lessons";
        }

        // Update both status and updated_at fields
        await supabase.from(table).update({ 
            status: newStatus, 
            updated_at: new Date().toISOString() 
        }).match({ id: task.id });

        const updatedTask = { ...task, status: newStatus, updated_at: new Date().toISOString() };
        
        // Update local tasks state
        setTasks((prevTasks) =>
            prevTasks.map((t) =>
                t.id === task.id ? updatedTask : t
            )
        );
        
        // Call the callback if provided
        if (onTaskMoved && typeof onTaskMoved === 'function') {
            onTaskMoved(updatedTask);
        }
    };

    const addNewTask = async (type, status) => {
        if (!currentUser) {
            alert("Please log in to add tasks");
            return;
        }
        setAddingTask(status);
        setAddingTaskType(type);
    };

    const handleTaskUpdate = (updatedTask) => {
        setTasks((prevTasks) =>
            prevTasks.map((t) =>
                t.id === updatedTask.id ? updatedTask : t
            )
        );
    };

    const handleAddTask = (newTask) => {
        const taskWithUser = {
            ...newTask,
            uid: currentUser.id
        };
        setTasks(prevTasks => [...prevTasks, taskWithUser]);
        
        // Pass the new task up to the parent component if the callback exists
        if (onAddTask && typeof onAddTask === 'function') {
            onAddTask(taskWithUser);
        }
    };

    const TaskGroup = ({ title, tasks, status }) => {
        const groupKey = title.toLowerCase();
        const isCollapsed = collapsedGroups[groupKey];
        const contentRef = useRef(null);

        // Initialize the group if it doesn't exist
        useEffect(() => {
            if (!heightsRef.current[groupKey]) {
                heightsRef.current[groupKey] = {};
            }
        }, [groupKey]);

        useEffect(() => {
            if (contentRef.current && !isCollapsed) {
                const height = contentRef.current.scrollHeight;
                // Make sure the group and status exist
                if (!heightsRef.current[groupKey]) {
                    heightsRef.current[groupKey] = {};
                }
                heightsRef.current[groupKey][status] = height;
                updateGroupHeight(status, groupKey, height);
            }
        }, [tasks.length, isCollapsed, status, groupKey]);

        // Safely access the height
        const currentHeight = heightsRef.current[groupKey] ? 
            (heightsRef.current[groupKey][status] || 0) : 0;

        return (
            <div className="mb-6 border rounded-lg overflow-hidden">
                <div 
                    className="flex justify-between items-center p-3 bg-gray-50 cursor-pointer h-full"
                    onClick={() => toggleGroup(groupKey)}
                >
                    <div className="flex items-center space-x-2">
                        <svg 
                            className={`w-4 h-4 transform transition-transform ${isCollapsed ? '-rotate-90' : ''}`} 
                            fill="none" 
                            stroke="currentColor" 
                            viewBox="0 0 24 24"
                        >
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M19 9l-7 7-7-7" />
                        </svg>
                        <h3 className="text-md font-medium text-gray-700">{title}</h3>
                        <span className="text-sm text-gray-500">({tasks.length})</span>
                    </div>
                    <button 
                        onClick={(e) => {
                            e.stopPropagation();
                            addNewTask(title, status);
                        }}
                        className="px-2 py-1 text-xl font-bold hover:bg-gray-300 rounded-full transition"
                    >
                        +  
                    </button>
                </div>
                <div 
                    className={`transition-all duration-300 ${isCollapsed ? 'h-0' : ''}`}
                    style={{ 
                        height: isCollapsed ? 0 : currentHeight,
                        overflow: isCollapsed ? 'hidden' : 'visible'
                    }}
                >
                    <div ref={contentRef} className="p-3 space-y-3">
                        {tasks.map((task) => (
                            <KanbanCard 
                                key={task.id} 
                                task={task} 
                                onEdit={() => setEditingTask(task)}
                                onDelete={() => deleteTask(task)}
                            />
                        ))}
                        {tasks.length === 0 && (
                            <div className="text-gray-400 text-sm italic">
                                No {title.toLowerCase()} yet
                            </div>
                        )}
                    </div>
                </div>
            </div>
        );
    };

    const KanbanColumn = ({ status, tasks, moveTask }) => {
        const [{ isOver }, drop] = useDrop({
            accept: "CARD",
            drop: (task) => moveTask(task, status.id),
            collect: (monitor) => ({
                isOver: monitor.isOver(),
            }),
        });

        const sortedTasks = useMemo(() => {
            const tasksInColumn = tasks.filter((task) => {
                const dueDate = task.date ? new Date(task.date) : null;
                // Include task if it doesn't have a due date or if the due date is in the future
                return task.status === status.id && (!dueDate || dueDate >= new Date());
            });

            const assignments = tasksInColumn
                .filter(task => task.type === "assignment")
                .sort((a, b) => new Date(a.date || '9999') - new Date(b.date || '9999'));

            const exams = tasksInColumn
                .filter(task => task.type === "exam")
                .sort((a, b) => new Date(a.date || '9999') - new Date(b.date || '9999'));
                
            const lessons = tasksInColumn
                .filter(task => task.type === "lesson")
                .sort((a, b) => {
                    // For practice questions mode, sort by course and topic
                    if (mode === "practicequestions") {
                        // First sort by course name
                        if (a.course_name !== b.course_name) {
                            return a.course_name.localeCompare(b.course_name);
                        }
                        // Then by topic name
                        if (a.topic_name !== b.topic_name) {
                            return a.topic_name.localeCompare(b.topic_name);
                        }
                        // Finally by title
                        return a.title.localeCompare(b.title);
                    }
                    // Default sort by creation date
                    return new Date(a.created_at || '9999') - new Date(b.created_at || '9999');
                });

            return { assignments, exams, lessons };
        }, [tasks, status.id]);

        return (
            <div ref={drop} className={`p-4 border h-full rounded bg-gray-100 ${isOver ? "bg-gray-200" : ""}`}>
                <h2 className="text-lg font-bold mb-4">{status.title}</h2>               
                {mode === "lessons" && (
                    <TaskGroup 
                        title="Lessons" 
                        tasks={sortedTasks.lessons} 
                        status={status.id} 
                    />
                )}
                {mode === "practicequestions" && (
                    <TaskGroup 
                        title="Practice Questions" 
                        tasks={sortedTasks.lessons} 
                        status={status.id} 
                    />
                )}
                {mode === "tasks" && (
                    <>
                        <TaskGroup 
                            title="Assignments" 
                            tasks={sortedTasks.assignments} 
                            status={status.id} 
                        />
                        <TaskGroup 
                            title="Exams" 
                            tasks={sortedTasks.exams} 
                            status={status.id} 
                        />
                    </>
                )}
            </div>
        );
    };

    // Mobile status selector
    const StatusSelector = () => (
        <div className="md:hidden mb-4">
            <label htmlFor="status-selector" className="block text-sm font-medium text-gray-700 mb-1">
                Status
            </label>
            <select
                id="status-selector"
                className="block w-full pl-3 pr-10 py-2 text-base border-gray-300 focus:outline-none focus:ring-blue-500 focus:border-blue-500 sm:text-sm rounded-md"
                value={selectedStatus}
                onChange={(e) => setSelectedStatus(parseInt(e.target.value))}
            >
                {statuses.map((status) => (
                    <option key={status.id} value={status.id}>
                        {status.title}
                    </option>
                ))}
            </select>
        </div>
    );

    const closeModals = () => {
        setEditingTask(null);
        setAddingTask(null);
        setAddingTaskType(null);
    };

    const backend = isTouchDevice() ? TouchBackend : HTML5Backend;

    return (
        <DndProvider backend={backend}>
            <div>
                <CustomDragLayer />
                <StatusSelector />
                <div className="hidden md:grid grid-cols-1 lg:grid-cols-3 gap-8">
                    {statuses.map((status) => (
                        <KanbanColumn
                            key={status.id}
                            status={status}
                            tasks={tasks}
                            moveTask={moveTask}
                        />
                    ))}
                </div>
                
                {/* Mobile view */}
                <div className="md:hidden">
                    <KanbanColumn
                        status={statuses.find(s => s.id === selectedStatus)}
                        tasks={tasks}
                        moveTask={moveTask}
                    />
                </div>

                {editingTask && (
                    <EditTaskModal
                        isOpen={Boolean(editingTask)}
                        onClose={closeModals}
                        task={editingTask}
                        onUpdate={handleTaskUpdate}
                    />
                )}
                {addingTask !== null && (
                    <AddTaskModal
                        isOpen
                        onClose={closeModals}
                        type={addingTaskType.toLowerCase()}
                        status={addingTask}
                        onAdd={handleAddTask}
                    />
                )}
            </div>
        </DndProvider>
    );
};

export default KanbanBoard;
