import { useState, useEffect } from 'react';
import { supabase } from '../../utils/supabase/client';

const EditTaskModal = ({ isOpen, onClose, task, onUpdate }) => {
    const [title, setTitle] = useState(task?.title || '');
    const [date, setDate] = useState(task?.date || '');
    const [selectedTopic, setSelectedTopic] = useState(task?.topic_id || '');
    const [topics, setTopics] = useState([]);

    useEffect(() => {
        loadTopics();
    }, []);

    const loadTopics = async () => {
        const { data, error } = await supabase
            .from('topics')
            .select(`
                id,
                title,
                course_id,
                courses (
                    title
                )
            `);
        if (data) setTopics(data);
    };

    const handleSubmit = async (e) => {
        e.preventDefault();
        
        const updates = {
            title,
            date,
            topic_id: selectedTopic || null,
            updated_at: new Date().toISOString()
        };

        let response;
        if (task.type === 'exam') {
            response = await supabase
                .from('exams')
                .update(updates)
                .match({ id: task.id })
                .select(`
                    *,
                    topics (
                        title,
                        courses (
                            title
                        )
                    )
                `);
        } else if (task.type === 'assignment') {
            response = await supabase
                .from('assignments')
                .update(updates)
                .match({ id: task.id })
                .select(`
                    *,
                    topics (
                        title,
                        courses (
                            title
                        )
                    )
                `);
        } else {
            response = await supabase
                .from('lessons')
                .update(updates)
                .match({ id: task.id })
                .select(`
                    *,
                    topics (
                        title,
                        courses (
                            title
                        )
                    )
                `);
        }

        if (response.data) {
            const updatedTask = {
                ...response.data[0],
                type: task.type,
                topic_name: response.data[0].topics?.title || "Unknown Topic",
                course_name: response.data[0].topics?.courses?.title || "Unknown Course"
            };
            onUpdate(updatedTask);
            onClose();
        }
    };

    if (!isOpen) return null;

    return (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
            <div className="bg-white rounded-lg p-6 w-full max-w-md">
                <h2 className="text-xl font-bold mb-4">
                    Edit {task.type.charAt(0).toUpperCase() + task.type.slice(1)}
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
                    {task.type !== 'lesson' && (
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
                        <label className="block text-sm font-medium text-gray-700">Topic</label>
                        <select
                            value={selectedTopic}
                            onChange={(e) => setSelectedTopic(e.target.value)}
                            className="mt-1 block w-full rounded-md border-gray-300 shadow-sm focus:border-blue-500 focus:ring-blue-500"
                            required
                        >
                            <option value="">Select a topic</option>
                            {topics.map((topic) => (
                                <option key={topic.id} value={topic.id}>
                                    {topic.courses.title} - {topic.title}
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
                            Save Changes
                        </button>
                    </div>
                </form>
            </div>
        </div>
    );
};

export default EditTaskModal; 