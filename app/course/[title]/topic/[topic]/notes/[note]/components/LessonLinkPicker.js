import { useState, useEffect } from 'react';
import { MdClose, MdSearch, MdOutlineLibraryBooks } from 'react-icons/md';

const LessonLinkPicker = ({ isOpen, onClose, onSelect, lessons, currentLessonId }) => {
    const [searchQuery, setSearchQuery] = useState('');
    const [filteredLessons, setFilteredLessons] = useState([]);
    const [loading, setLoading] = useState(false);
    const [groupedLessons, setGroupedLessons] = useState({});

    useEffect(() => {
        if (isOpen) {
            setLoading(true);
            
            // Group lessons by topic
            const grouped = lessons.reduce((acc, lesson) => {
                if (!acc[lesson.topicTitle]) {
                    acc[lesson.topicTitle] = [];
                }
                acc[lesson.topicTitle].push(lesson);
                return acc;
            }, {});
            
            setGroupedLessons(grouped);
            setFilteredLessons(lessons);
            setLoading(false);
        }
    }, [isOpen, lessons]);

    useEffect(() => {
        if (searchQuery.trim() === '') {
            setFilteredLessons(lessons);
        } else {
            const filtered = lessons.filter(lesson => 
                lesson.title.toLowerCase().includes(searchQuery.toLowerCase())
            );
            setFilteredLessons(filtered);
        }
    }, [searchQuery, lessons]);

    const handleSelect = (lesson) => {
        onSelect(lesson);
        onClose();
    };

    if (!isOpen) return null;

    return (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black bg-opacity-50">
            <div className="bg-white rounded-lg shadow-xl max-w-2xl w-full max-h-[80vh] flex flex-col">
                <div className="flex items-center justify-between p-4 border-b">
                    <h2 className="text-xl font-semibold">Link to Lesson</h2>
                    <button onClick={onClose} className="p-1 rounded-full hover:bg-gray-100">
                        <MdClose className="text-gray-500 text-xl" />
                    </button>
                </div>
                
                <div className="p-4 border-b">
                    <div className="relative">
                        <input
                            type="text"
                            value={searchQuery}
                            onChange={(e) => setSearchQuery(e.target.value)}
                            placeholder="Search lessons..."
                            className="w-full pl-10 pr-4 py-2 border rounded-lg focus:ring-blue-500 focus:border-blue-500"
                        />
                        <MdSearch className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400 text-xl" />
                    </div>
                </div>
                
                <div className="overflow-y-auto flex-grow p-4">
                    {loading ? (
                        <div className="flex justify-center items-center h-32">
                            <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-500"></div>
                        </div>
                    ) : filteredLessons.length === 0 ? (
                        <div className="text-center text-gray-500 py-8">
                            No lessons found matching "{searchQuery}"
                        </div>
                    ) : searchQuery.trim() !== '' ? (
                        // Search results view
                        <div className="space-y-2">
                            <h3 className="font-medium text-sm text-gray-500">Search Results</h3>
                            {filteredLessons.map(lesson => (
                                <button
                                    key={lesson.id}
                                    onClick={() => handleSelect(lesson)}
                                    disabled={lesson.id === currentLessonId}
                                    className={`w-full text-left p-3 rounded-lg flex items-start gap-3 hover:bg-gray-50 transition-colors
                                        ${lesson.id === currentLessonId ? 'opacity-50 cursor-not-allowed' : ''}`}
                                >
                                    <MdOutlineLibraryBooks className="text-blue-500 text-xl flex-shrink-0 mt-0.5" />
                                    <div>
                                        <div className="font-medium">{lesson.title}</div>
                                        <div className="text-sm text-gray-500">
                                            Topic: {lesson.topicTitle}
                                        </div>
                                    </div>
                                </button>
                            ))}
                        </div>
                    ) : (
                        // Grouped by topic view
                        <div className="space-y-6">
                            {Object.entries(groupedLessons).map(([topicTitle, topicLessons]) => (
                                <div key={topicTitle}>
                                    <h3 className="font-medium text-sm text-gray-500 mb-2">{topicTitle}</h3>
                                    <div className="space-y-2">
                                        {topicLessons.map(lesson => (
                                            <button
                                                key={lesson.id}
                                                onClick={() => handleSelect(lesson)}
                                                disabled={lesson.id === currentLessonId}
                                                className={`w-full text-left p-3 rounded-lg flex items-start gap-3 hover:bg-gray-50 transition-colors
                                                    ${lesson.id === currentLessonId ? 'opacity-50 cursor-not-allowed' : ''}`}
                                            >
                                                <MdOutlineLibraryBooks className="text-blue-500 text-xl flex-shrink-0 mt-0.5" />
                                                <div className="font-medium">{lesson.title}</div>
                                            </button>
                                        ))}
                                    </div>
                                </div>
                            ))}
                        </div>
                    )}
                </div>
                
                <div className="border-t p-4 flex justify-end">
                    <button 
                        onClick={onClose}
                        className="px-4 py-2 text-gray-700 border rounded-lg hover:bg-gray-50"
                    >
                        Cancel
                    </button>
                </div>
            </div>
        </div>
    );
};

export default LessonLinkPicker; 