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

const KanbanBoard = ({ data }) => {
    const [currentUser, setCurrentUser] = useState(null);
    const [tasks, setTasks] = useState([]);

    // Update the useEffect to handle the user session and tasks
    useEffect(() => {
        const getCurrentUser = async () => {
            const { data: { session } } = await supabase.auth.getSession();
            if (session?.user) {
                setCurrentUser(session.user);
                
                // Process tasks only when we have both user and data
                const userTasks = [
                    ...(data.assignments || [])
                        .map(a => ({ ...a, type: "assignment" })),
                    ...(data.exams || [])
                        .map(e => ({ ...e, type: "exam" }))
                ];
                setTasks(userTasks);
            }
        };
        getCurrentUser();
    }, [data]);

    const [editingTask, setEditingTask] = useState(null);
    const [addingTask, setAddingTask] = useState(null);
    const [addingTaskType, setAddingTaskType] = useState(null);
    const [collapsedGroups, setCollapsedGroups] = useState({
        assignments: false,
        exams: false
    });
    const [selectedStatus, setSelectedStatus] = useState(0); // For mobile view

    // Track heights per status and group type
    const heightsRef = useRef({
        assignments: {},
        exams: {}
    });

    const updateGroupHeight = (status, groupType, height) => {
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
        if (confirm('Are you sure you want to delete this task?')) {
            const table = task.type === 'exam' ? 'Exams' : 'Assignments';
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
        if (task.type === "exam") {
            await supabase.from("Exams").update({ status: newStatus }).match({ id: task.id });
        } else {
            await supabase.from("Assignments").update({ status: newStatus }).match({ id: task.id });
        }

        setTasks((prevTasks) =>
            prevTasks.map((t) =>
                t.id === task.id ? { ...t, status: newStatus } : t
            )
        );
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
            user_id: currentUser.id
        };
        setTasks(prevTasks => [...prevTasks, taskWithUser]);
    };

    const TaskGroup = ({ title, tasks, status }) => {
        const groupKey = title.toLowerCase();
        const isCollapsed = collapsedGroups[groupKey];
        const contentRef = useRef(null);

        useEffect(() => {
            if (contentRef.current && !isCollapsed) {
                const height = contentRef.current.scrollHeight;
                heightsRef.current[groupKey][status] = height;
                updateGroupHeight(status, groupKey, height);
            }
        }, [tasks.length, isCollapsed, status, groupKey]);

        const currentHeight = heightsRef.current[groupKey][status] || 0;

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

            return { assignments, exams };
        }, [tasks, status.id]);

        return (
            <div ref={drop} className={`p-4 border h-full rounded bg-gray-100 ${isOver ? "bg-gray-200" : ""}`}>
                <h2 className="text-lg font-bold mb-4">{status.title}</h2>               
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
            </div>
        );
    };

    // Mobile status selector
    const StatusSelector = () => (
        <div className="md:hidden mb-4">
            <select 
                value={selectedStatus}
                onChange={(e) => setSelectedStatus(Number(e.target.value))}
                className="w-full p-2 border rounded-lg bg-white"
            >
                {statuses.map((status) => (
                    <option key={status.id} value={status.id}>
                        {status.title}
                    </option>
                ))}
            </select>
        </div>
    );

    return (
        <DndProvider
            backend={isTouchDevice() ? TouchBackend : HTML5Backend}
            options={isTouchDevice() ? { enableMouseEvents: true } : undefined}
        >
            <div className="">
                <StatusSelector />
                <div className="">
                    {/* Mobile: Show only selected status */}
                    <div className="lg:hidden">
                        <KanbanColumn 
                            status={statuses[selectedStatus]} 
                            tasks={tasks} 
                            moveTask={moveTask} 
                        />
                    </div>

                    {/* Desktop: Show all statuses */}
                    <div className="hidden lg:grid lg:grid-cols-3 lg:gap-4">
                        {statuses.map((status) => (
                            <KanbanColumn 
                                key={status.id} 
                                status={status} 
                                tasks={tasks} 
                                moveTask={moveTask} 
                            />
                        ))}
                    </div>
                </div>
            </div>
            <EditTaskModal
                isOpen={!!editingTask}
                onClose={() => setEditingTask(null)}
                task={editingTask}
                onUpdate={handleTaskUpdate}
            />
            <AddTaskModal
                isOpen={addingTask !== null}
                onClose={() => {
                    setAddingTask(null);
                    setAddingTaskType(null);
                }}
                status={addingTask}
                type={addingTaskType}
                onAdd={handleAddTask}
            />
            <CustomDragLayer />
        </DndProvider>
    );
};

export default KanbanBoard;
