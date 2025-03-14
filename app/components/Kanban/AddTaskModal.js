import { useState, useEffect } from 'react';
import { supabase } from '../../utils/supabase/client';

const AddTaskModal = ({ isOpen, onClose, status, type, onAdd }) => {
    const [title, setTitle] = useState('');
    const [date, setDate] = useState('');
    const [selectedCourse, setSelectedCourse] = useState('');
    const [selectedTopic, setSelectedTopic] = useState('');
    const [courses, setCourses] = useState([]);
    const [topics, setTopics] = useState([]);
    const [currentUser, setCurrentUser] = useState(null);

    useEffect(() => {
        const getCurrentUser = async () => {
            const { data: { session } } = await supabase.auth.getSession();
            if (session?.user) {
                setCurrentUser(session.user);
            }
        };
        getCurrentUser();
    }, []);

    useEffect(() => {
        const loadCourses = async () => {
            const { data, error } = await supabase
                .from('courses')
                .select('id, title');
            if (data) setCourses(data);
        };
        loadCourses();
    }, []);

    useEffect(() => {
        const loadTopics = async () => {
            if (selectedCourse) {
                const { data, error } = await supabase
                    .from('topics')
                    .select('id, title')
                    .eq('course_id', selectedCourse);
                if (data) setTopics(data);
            } else {
                setTopics([]);
            }
        };
        loadTopics();
    }, [selectedCourse]);

    const handleSubmit = async (e) => {
        e.preventDefault();
        
        if (!currentUser) {
            alert('Please log in to add tasks');
            return;
        }

        // For lessons, we only need title and topic_id, not course_id
        // For other types (exams, assignments), we include all fields
        const newTask = {
            title,
            status,
            uid: currentUser.id,
            created_at: new Date().toISOString()
        };

        // Add additional fields based on task type
        if (type === 'lessons' || type === 'lesson') {
            // For lessons, only include topic_id (not course_id)
            newTask.topic_id = selectedTopic;
        } else {
            // For exams and assignments, include date and both IDs
            newTask.date = date;
            newTask.course_id = selectedCourse;
            newTask.topic_id = selectedTopic;
        }

        // Add to appropriate table based on type
        const table = type === 'exam' ? 'exams' : 
                     type === 'assignment' ? 'assignments' : 'lessons';
        const { data, error } = await supabase
            .from(table)
            .insert([newTask])
            .select(`
                *,
                topics (
                    title,
                    courses (
                        title
                    )
                )
            `)
            .single();

        if (error) {
            console.error('Error adding task:', error);
            alert('Failed to add task');
        } else {
            const processedTask = {
                ...data,
                type: type.toLowerCase(),
                topic_name: data.topics?.title || "Unknown Topic",
                course_name: data.topics?.courses?.title || "Unknown Course"
            };
            onAdd(processedTask);
            onClose();
        }

        // Reset form
        setTitle('');
        setDate('');
        setSelectedCourse('');
        setSelectedTopic('');
    };

    if (!isOpen) return null;

    return (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
            <div className="bg-white rounded-lg p-6 w-full max-w-md">
                <h2 className="text-xl font-bold mb-4">
                    Add New {type.charAt(0).toUpperCase() + type.slice(1)}
                </h2>
                <form onSubmit={handleSubmit} className="space-y-4">
                    <div>
                        <label className="block text-sm font-medium text-gray-700">Title</label>
                        <input
                            type="text"
                            value={title}
                            onChange={(e) => setTitle(e.target.value)}
                            className="mt-1 block w-full rounded-md border-gray-300 shadow-sm focus:border-blue-500 focus:ring-blue-500"
                            required
                        />
                    </div>
                    {type !== 'lessons' && type !== 'lesson' && (
                        <div>
                            <label className="block text-sm font-medium text-gray-700">Due Date</label>
                            <input
                                type="date"
                                value={date}
                                onChange={(e) => setDate(e.target.value)}
                                className="mt-1 block w-full rounded-md border-gray-300 shadow-sm focus:border-blue-500 focus:ring-blue-500"
                                required
                            />
                        </div>
                    )}
                    <div>
                        <label className="block text-sm font-medium text-gray-700">
                            {type === 'lessons' || type === 'lesson' ? 'Course' : 'Course'}
                        </label>
                        <select
                            value={selectedCourse}
                            onChange={(e) => setSelectedCourse(e.target.value)}
                            className="mt-1 block w-full rounded-md border-gray-300 shadow-sm focus:border-blue-500 focus:ring-blue-500"
                            required
                        >
                            <option value="">Select a course</option>
                            {courses.map((course) => (
                                <option key={course.id} value={course.id}>
                                    {course.title}
                                </option>
                            ))}
                        </select>

                    </div>
                    <div>
                        <label className="block text-sm font-medium text-gray-700">Topic</label>
                        <select
                            value={selectedTopic}
                            onChange={(e) => setSelectedTopic(e.target.value)}
                            className="mt-1 block w-full rounded-md border-gray-300 shadow-sm focus:border-blue-500 focus:ring-blue-500"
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
                    </div>
                    <div className="flex justify-end space-x-2 mt-4">
                        <button
                            type="button"
                            onClick={onClose}
                            className="px-4 py-2 border border-gray-300 rounded-md text-gray-700 hover:bg-gray-50"
                        >
                            Cancel
                        </button>
                        <button
                            type="submit"
                            className="px-4 py-2 bg-blue-500 text-white rounded-md hover:bg-blue-600"
                        >
                            Add {type.charAt(0).toUpperCase() + type.slice(1)}
                        </button>
                    </div>
                </form>
            </div>
        </div>
    );
};

export default AddTaskModal; 