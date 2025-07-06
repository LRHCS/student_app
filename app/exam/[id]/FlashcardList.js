"use client";

import { useState, useEffect, useRef } from "react";
import { supabase } from "../../utils/supabase/client";
import { MdKeyboardArrowUp, MdKeyboardArrowDown, MdAdd, MdDelete, MdEdit, MdClose, MdCheck, MdLock, MdUpload } from "react-icons/md";
import { AiFillStar, AiOutlineStar } from "react-icons/ai";
import Link from "next/link";
import toast from "react-hot-toast";
import { useUser } from "../../contexts/UserContext";

// Add Modal component for flashcards
const FlashcardModal = ({ isOpen, onClose, onSave, initialData = { question: "", answer: "" }, addMode = false }) => {
    const [formData, setFormData] = useState(initialData);
    const questionInputRef = useRef(null);
    
    useEffect(() => {
        // Reset form data when modal opens with initialData
        setFormData(initialData);
        
        // Focus the question input field when the modal opens
        if (isOpen && questionInputRef.current) {
            setTimeout(() => {
                questionInputRef.current.focus();
            }, 100);
        }
    }, [initialData, isOpen]);
    
    if (!isOpen) return null;
    
    const handleSave = () => {
        if (!formData.question.trim() || !formData.answer.trim()) return;
        
        onSave(formData);
        
        // If in add mode, clear the form and show success message with toast
        if (addMode) {
            setFormData({ question: "", answer: "" });
            toast.success("Flashcard added successfully!", {
                icon: '✅',
                duration: 2000,
            });
            
            // Focus back on the question input
            setTimeout(() => {
                if (questionInputRef.current) {
                    questionInputRef.current.focus();
                }
            }, 100);
        }
    };
    
    // Add keyboard shortcuts for saving and closing
    const handleKeyDown = (e) => {
        // Ctrl+Enter to save
        if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) {
            e.preventDefault();
            if (formData.question.trim() && formData.answer.trim()) {
                handleSave();
            }
        }
        // Escape to close
        else if (e.key === 'Escape') {
            e.preventDefault();
            onClose();
        }
    };
    
    return (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4 backdrop-blur-xl shadow-xl">
            <div 
                className="bg-white rounded-lg shadow-xl w-full max-w-xl p-6 mx-auto "
                onKeyDown={handleKeyDown}
            >
                <div className="flex justify-between items-center p-4 border-b">
                    <h2 className="font-semibold text-lg text-black text-xl">
                        {addMode ? "Add Flashcards" : "Edit Flashcard"}
                    </h2>
                    <button 
                        onClick={onClose}
                        className="text-gray-500 hover:text-gray-700"
                    >
                        <MdClose size={22} />
                    </button>
                </div>
                
                <div className="p-4">
                    <div className="space-y-4">
                        <div>
                            <label className="block text-sm font-medium text-gray-700 mb-1">
                                Question
                            </label>
                            <input
                                ref={questionInputRef}
                                className="w-full border border-gray-300 rounded-md p-2 focus:ring-blue-500 focus:border-blue-500"
                                placeholder="Enter question"
                                value={formData.question}
                                onChange={(e) => setFormData({...formData, question: e.target.value})}
                            />
                        </div>
                        
                        <div>
                            <label className="block text-sm font-medium text-gray-700 mb-1">
                                Answer
                            </label>
                            <textarea
                                className="w-full border border-gray-300 rounded-md p-2 min-h-[120px] focus:ring-blue-500 focus:border-blue-500"
                                placeholder="Enter answer"
                                value={formData.answer}
                                onChange={(e) => setFormData({...formData, answer: e.target.value})}
                            />
                        </div>
                    </div>
                    
                    <div className="mt-4 text-sm text-gray-500">
                        <span>Keyboard shortcuts: </span>
                        <span className="text-gray-600">Ctrl+Enter</span> to save, 
                        <span className="text-gray-600 ml-1">Esc</span> to close
                    </div>
                </div>
                
                <div className="flex justify-end gap-2 p-4 border-t">
                    <button 
                        className="px-4 py-2 bg-gray-200 text-gray-800 rounded-md hover:bg-gray-300 transition-colors"
                        onClick={onClose}
                    >
                        {addMode ? "Done" : "Cancel"}
                    </button>
                    <button 
                        className={`px-4 py-2 bg-blue-600 text-white rounded-md transition-colors ${
                            !formData.question.trim() || !formData.answer.trim() 
                                ? 'opacity-50 cursor-not-allowed' 
                                : 'hover:bg-blue-700'
                        }`}
                        onClick={handleSave}
                        disabled={!formData.question.trim() || !formData.answer.trim()}
                    >
                        {addMode ? "Add Card" : "Update"}
                    </button>
                </div>
            </div>
        </div>
    );
};

// Add a new modal component for Anki file import
const ImportModal = ({ isOpen, onClose, onImport, examId }) => {
    const [file, setFile] = useState(null);
    const [fileName, setFileName] = useState("");
    const [importing, setImporting] = useState(false);
    const [previewData, setPreviewData] = useState([]);
    const [error, setError] = useState(null);
    
    const fileInputRef = useRef(null);
    
    const handleFileChange = (e) => {
        const selectedFile = e.target.files[0];
        if (!selectedFile) return;
        
        setFile(selectedFile);
        setFileName(selectedFile.name);
        setError(null);
        
        // Preview the file content
        const reader = new FileReader();
        reader.onload = async (event) => {
            try {
                const content = event.target.result;
                
                // Use the API to parse the flashcards
                const response = await fetch('/api/parse-flashcards', {
                    method: 'POST',
                    headers: {
                        'Content-Type': 'application/json',
                    },
                    body: JSON.stringify({ text: content }),
                });
                
                if (!response.ok) {
                    throw new Error('Failed to parse flashcards');
                }
                
                const data = await response.json();
                
                if (!data.flashcards || data.flashcards.length === 0) {
                    throw new Error("No valid flashcards found in the file");
                }
                
                // Show a preview of the first 5 cards
                setPreviewData(data.flashcards.slice(0, 5).map(card => ({
                    front: card.question,
                    back: card.answer
                })));
                
            } catch (err) {
                console.error("File parse error:", err);
                setError(err.message || 'Failed to parse the file');
            }
        };
        reader.readAsText(selectedFile);
    };
    
    const processFile = async () => {
        if (!file) return;
        
        setImporting(true);
        setError(null);
        
        try {
            const reader = new FileReader();
            
            reader.onload = async (event) => {
                try {
                    const content = event.target.result;
                    
                    // Use the API to parse the flashcards
                    const response = await fetch('/api/parse-flashcards', {
                        method: 'POST',
                        headers: {
                            'Content-Type': 'application/json',
                        },
                        body: JSON.stringify({ text: content }),
                    });
                    
                    if (!response.ok) {
                        throw new Error('Failed to parse flashcards');
                    }
                    
                    const data = await response.json();
                    
                    if (!data.flashcards || data.flashcards.length === 0) {
                        throw new Error("No valid flashcards found in the file");
                    }
                    
                    // Enrich the flashcards with the required fields
                    const now = new Date().toISOString();
                    const enrichedFlashcards = data.flashcards.map((card, index) => ({
                        id: `imported-${Date.now()}-${index}`,
                        question: card.question,
                        answer: card.answer,
                        rating: "New",
                        interval: 0,
                        easeFactor: 2.5,
                        repetitions: 0,
                        lapses: 0,
                        state: "new",
                        lastRated: now,
                        nextReview: now,
                        starred: false
                    }));
                    
                    // Save the imported flashcards
                    await onImport(enrichedFlashcards);
                    
                    setImporting(false);
                    onClose();
                    
                    // Show success message
                    toast.success(`Successfully imported ${enrichedFlashcards.length} flashcards`, {
                        duration: 3000,
                    });
                    
                } catch (err) {
                    setError(err.message || "Failed to process file");
                    setImporting(false);
                }
            };
            
            reader.onerror = () => {
                setError("Error reading file");
                setImporting(false);
            };
            
            reader.readAsText(file);
            
        } catch (error) {
            setError("Error processing file");
            setImporting(false);
        }
    };
    
    if (!isOpen) return null;
    
    return (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4 backdrop-blur-xl shadow-xl">
            <div className="bg-white rounded-lg shadow-xl w-full max-w-xl p-6 mx-auto">
                <div className="flex justify-between items-center p-4 border-b">
                    <h2 className="font-semibold text-lg text-black text-xl">
                        Import Flashcards
                    </h2>
                    <button 
                        onClick={onClose}
                        className="text-gray-500 hover:text-gray-700"
                    >
                        <MdClose size={22} />
                    </button>
                </div>
                
                <div className="p-4">
                    <p className="text-gray-600 mb-4">
                        Import flashcards from an Anki export file (.txt). The file should be tab-separated with front text on the left and back text on the right.
                    </p>
                    
                    <div className="mb-4">
                        <div 
                            className="border-2 border-dashed border-gray-300 rounded-lg p-6 text-center cursor-pointer hover:border-blue-500 transition-colors"
                            onClick={() => fileInputRef.current?.click()}
                        >
                            <MdUpload className="mx-auto h-12 w-12 text-gray-400" />
                            <p className="mt-2 text-sm text-gray-600">
                                {fileName ? fileName : "Click to select a file or drag and drop"}
                            </p>
                        </div>
                        <input
                            ref={fileInputRef}
                            type="file"
                            accept=".txt"
                            className="hidden"
                            onChange={handleFileChange}
                        />
                    </div>
                    
                    {error && (
                        <div className="mb-4 p-3 bg-red-100 border border-red-300 text-red-700 rounded">
                            {error}
                        </div>
                    )}
                    
                    {previewData.length > 0 && (
                        <div className="mb-4">
                            <h3 className="font-medium mb-2">Preview:</h3>
                            <div className="border rounded-md overflow-hidden">
                                <table className="min-w-full divide-y divide-gray-200">
                                    <thead className="bg-gray-50">
                                        <tr>
                                            <th className="px-4 py-2 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                                                Front
                                            </th>
                                            <th className="px-4 py-2 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                                                Back
                                            </th>
                                        </tr>
                                    </thead>
                                    <tbody className="bg-white divide-y divide-gray-200">
                                        {previewData.map((card, i) => (
                                            <tr key={i}>
                                                <td className="px-4 py-2 text-sm text-gray-900">
                                                    {card.front}
                                                </td>
                                                <td className="px-4 py-2 text-sm text-gray-900">
                                                    {card.back}
                                                </td>
                                            </tr>
                                        ))}
                                    </tbody>
                                </table>
                                {previewData.length > 0 && (
                                    <div className="px-4 py-2 text-xs text-gray-500 border-t">
                                        Showing preview of {previewData.length} cards
                                    </div>
                                )}
                            </div>
                        </div>
                    )}
                </div>
                
                <div className="flex justify-end gap-2 p-4 border-t">
                    <button 
                        className="px-4 py-2 bg-gray-200 text-gray-800 rounded-md hover:bg-gray-300 transition-colors"
                        onClick={onClose}
                    >
                        Cancel
                    </button>
                    <button 
                        className={`px-4 py-2 bg-blue-600 text-white rounded-md transition-colors flex items-center ${
                            !file || importing ? 'opacity-50 cursor-not-allowed' : 'hover:bg-blue-700'
                        }`}
                        onClick={processFile}
                        disabled={!file || importing}
                    >
                        {importing ? (
                            <>
                                <span className="mr-2">Importing...</span>
                                <div className="h-4 w-4 border-2 border-white border-t-transparent rounded-full animate-spin"></div>
                            </>
                        ) : (
                            'Import'
                        )}
                    </button>
                </div>
            </div>
        </div>
    );
};

export default function FlashcardList({ examId, topicId, alwaysExpanded = false, onCountsUpdate = null }) {
    const [isExpanded, setIsExpanded] = useState(false);
    const [flashcards, setFlashcards] = useState([]);
    const [expandedAnswers, setExpandedAnswers] = useState({});
    const [loading, setLoading] = useState(true);
    const [dueCardsCount, setDueCardsCount] = useState(0);
    const [isModalOpen, setIsModalOpen] = useState(false);
    const [currentFlashcard, setCurrentFlashcard] = useState(null);
    const [isAddMode, setIsAddMode] = useState(false);
    const [sortBy, setSortBy] = useState('default');
    const { user } = useUser();
    const isSharedUser = user?.is_shared_user || false;
    const [examIds, setExamIds] = useState([]);
    const [error, setError] = useState(null);
    const [isImportModalOpen, setIsImportModalOpen] = useState(false);
    
    useEffect(() => {
        if (examId || topicId) {
            fetchFlashcards();
        } else {
            setLoading(false);
            setFlashcards([]);
            setDueCardsCount(0);
        }
    }, [examId, topicId]);
    
    // Report counts to parent component if needed
    useEffect(() => {
        if (onCountsUpdate && !loading) {
            onCountsUpdate(flashcards.length, dueCardsCount);
        }
    }, [flashcards.length, dueCardsCount, loading, onCountsUpdate]);

    useEffect(() => {
        if (flashcards.length > 0) {
            // Calculate due cards
            const now = new Date();
            const dueCards = flashcards.filter(card => {
                const reviewDate = card.nextReview ? new Date(card.nextReview) : null;
                return reviewDate && reviewDate <= now;
            });
            
            setDueCardsCount(dueCards.length);
        } else {
            setDueCardsCount(0);
        }
    }, [flashcards]);

    const fetchFlashcards = async () => {
        try {
            setLoading(true);
            setError(null);
            
            if (topicId) {
                // Get the topic-exam relationships
                const { data: topicExams, error: topicExamsError } = await supabase
                    .from("topic_exams")
                    .select(`
                        exam:exam_id (
                            id,
                            title,
                            flashcards
                        )
                    `)
                    .eq("topic_id", topicId);
                    
                if (topicExamsError) throw topicExamsError;
                
                if (!topicExams || topicExams.length === 0) {
                    // No exams found for this topic
                    setFlashcards([]);
                    return;
                }
                
                // Extract exam data and combine flashcards
                const allFlashcards = [];
                topicExams.forEach(te => {
                    if (te.exam?.flashcards?.questions && Array.isArray(te.exam.flashcards.questions)) {
                        allFlashcards.push(...te.exam.flashcards.questions.map(q => ({
                            ...q,
                            examTitle: te.exam.title,
                            examId: te.exam.id,
                            nextReview: q.nextReview ? new Date(q.nextReview) : new Date()
                        })));
                    }
                });
                
                setFlashcards(allFlashcards);
                setExamIds(topicExams.map(te => te.exam.id));
                
                // Calculate due cards
                const now = new Date();
                const dueCards = allFlashcards.filter(card => {
                    const reviewDate = card.nextReview ? new Date(card.nextReview) : null;
                    return reviewDate && reviewDate <= now;
                });
                
                setDueCardsCount(dueCards.length);
                
            } else if (examId) {
                // Fetch flashcards directly from the exam
                const { data: examData, error: examError } = await supabase
                    .from("exams")
                    .select("flashcards, title")
                    .eq("id", examId)
                    .single();
                    
                if (examError) throw examError;
                
                if (examData?.flashcards?.questions) {
                    const flashcardsWithMeta = examData.flashcards.questions.map(q => ({
                        ...q,
                        examTitle: examData.title,
                        examId: examId,
                        nextReview: q.nextReview ? new Date(q.nextReview) : new Date()
                    }));
                    
                    setFlashcards(flashcardsWithMeta);
                    setExamIds([examId]);
                    
                    // Calculate due cards
                    const now = new Date();
                    const dueCards = flashcardsWithMeta.filter(card => {
                        const reviewDate = card.nextReview ? new Date(card.nextReview) : null;
                        return reviewDate && reviewDate <= now;
                    });
                    
                    setDueCardsCount(dueCards.length);
                }
            }
        } catch (err) {
            console.error("Error fetching flashcards:", err);
            setError("Failed to load flashcards. Please try again.");
        } finally {
            setLoading(false);
        }
    };

    // New function to format date in a readable way with days
    const formatDate = (date) => {
        if (!date) return { text: 'Not scheduled', color: 'bg-gray-100' };
        
        const now = new Date();
        const reviewDate = new Date(date);
        
        // If date is invalid
        if (isNaN(reviewDate.getTime())) return { text: 'Invalid date', color: 'bg-gray-100' };
        
        // Calculate difference in days
        const diffTime = reviewDate - now;
        const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));
        
        // If review is overdue
        if (diffDays < 0) {
            const overdueDays = Math.abs(diffDays);
            return { 
                text: `Overdue by ${overdueDays} day${overdueDays !== 1 ? 's' : ''}`, 
                color: 'bg-red-100'
            };
        }
        
        // If review is today
        if (diffDays === 0) {
            return { 
                text: `Today at ${reviewDate.toLocaleTimeString([], {hour: '2-digit', minute:'2-digit'})}`,
                color: 'bg-green-100'
            };
        }
        
        // If review is tomorrow
        if (diffDays === 1) {
            return { 
                text: `Tomorrow at ${reviewDate.toLocaleTimeString([], {hour: '2-digit', minute:'2-digit'})}`,
                color: 'bg-blue-50'
            };
        }
        
        // If review is within a week
        if (diffDays <= 7) {
            return { 
                text: `In ${diffDays} days`, 
                color: 'bg-blue-50'
            };
        }
        
        // If review is within a month
        if (diffDays <= 30) {
            return { 
                text: `In ${diffDays} days`, 
                color: 'bg-indigo-50' 
            };
        }
        
        // Otherwise show in months
        const months = Math.floor(diffDays / 30);
        return { 
            text: `In ${months} month${months !== 1 ? 's' : ''}`, 
            color: 'bg-purple-50' 
        };
    };
    
    // New function to sort the flashcards
    const getSortedFlashcards = () => {
        if (sortBy === 'default' || flashcards.length === 0) {
            return flashcards;
        }
        
        const sorted = [...flashcards];
        
        if (sortBy === 'reviewTime') {
            return sorted.sort((a, b) => {
                const dateA = a.nextReview ? new Date(a.nextReview) : new Date();
                const dateB = b.nextReview ? new Date(b.nextReview) : new Date();
                return dateA - dateB;
            });
        }
        
        if (sortBy === 'reviewTimeDesc') {
            return sorted.sort((a, b) => {
                const dateA = a.nextReview ? new Date(a.nextReview) : new Date();
                const dateB = b.nextReview ? new Date(b.nextReview) : new Date();
                return dateB - dateA;
            });
        }
        
        if (sortBy === 'starred') {
            return sorted.sort((a, b) => {
                // Sort starred cards first
                if (a.starred && !b.starred) return -1;
                if (!a.starred && b.starred) return 1;
                return 0;
            });
        }
        
        return flashcards;
    };

    const addFlashcard = async (cardData) => {
        try {
            // Get current flashcards
            const { data: examData, error: examError } = await supabase
                .from("exams")
                .select("flashcards")
                .eq("id", examId)
                .single();

            if (examError) throw examError;

            // Prepare the flashcard data structure
            const currentFlashcards = examData?.flashcards?.questions || [];
            
            const newFlashcard = {
                id: Date.now().toString(),
                question: cardData.question,
                answer: cardData.answer,
                rating: "New",
                interval: 0,
                lastRated: new Date().toISOString(),
                nextReview: new Date().toISOString(),
                starred: cardData.starred || false
            };

            // Update with the new card
            const updatedFlashcards = [...currentFlashcards, newFlashcard];

            // Generate current timestamp for updated_at field
            const now = new Date().toISOString();

            // Save to database with updated timestamp
            const { error: updateError } = await supabase
                .from("exams")
                .update({
                    flashcards: { questions: updatedFlashcards },
                    updated_at: now
                })
                .eq("id", examId);

            if (updateError) throw updateError;

            // Update local state
            setFlashcards([...flashcards, newFlashcard]);

            
            // Modal will stay open in add mode
            if (!isAddMode) {
                setIsModalOpen(false);
            }
        } catch (err) {
            console.error("Error adding flashcard:", err);
            toast.error("Failed to add flashcard. Please try again.");
        }
    };

    const updateFlashcard = async (cardData) => {
        if (!cardData.id) return;

        try {
            // Get current flashcards
            const { data: examData, error: examError } = await supabase
                .from("exams")
                .select("flashcards")
                .eq("id", examId)
                .single();

            if (examError) throw examError;

            // Update the card
            const currentFlashcards = examData?.flashcards?.questions || [];
            const updatedFlashcards = currentFlashcards.map(card => 
                card.id === cardData.id 
                    ? { ...card, question: cardData.question, answer: cardData.answer } 
                    : card
            );

            // Generate current timestamp for updated_at field
            const now = new Date().toISOString();

            // Save to database with updated timestamp
            const { error: updateError } = await supabase
                .from("exams")
                .update({
                    flashcards: { questions: updatedFlashcards },
                    updated_at: now
                })
                .eq("id", examId);

            if (updateError) throw updateError;

            // Update local state
            setFlashcards(flashcards.map(card => 
                card.id === cardData.id 
                    ? { ...card, question: cardData.question, answer: cardData.answer } 
                    : card
            ));
            
            // Show success toast
            toast.success("Flashcard updated successfully!");
            
            // Close modal
            setIsModalOpen(false);
            setCurrentFlashcard(null);
        } catch (err) {
            console.error("Error updating flashcard:", err);
            toast.error("Failed to update flashcard. Please try again.");
        }
    };

    const deleteFlashcard = async (cardId) => {
        try {
            // Get current flashcards
            const { data: examData, error: examError } = await supabase
                .from("exams")
                .select("flashcards")
                .eq("id", examId)
                .single();

            if (examError) throw examError;

            // Remove the card
            const currentFlashcards = examData?.flashcards?.questions || [];
            const updatedFlashcards = currentFlashcards.filter(card => card.id !== cardId);

            // Generate current timestamp for updated_at field
            const now = new Date().toISOString();

            // Save to database with updated timestamp
            const { error: updateError } = await supabase
                .from("exams")
                .update({
                    flashcards: { questions: updatedFlashcards },
                    updated_at: now
                })
                .eq("id", examId);

            if (updateError) throw updateError;

            // Update local state
            setFlashcards(flashcards.filter(card => card.id !== cardId));
            
            // Show success toast
            toast.success("Flashcard deleted successfully!");
            
        } catch (err) {
            console.error("Error deleting flashcard:", err);
            toast.error("Failed to delete flashcard. Please try again.");
        }
    };
    
    // Toggle star status for a flashcard
    const toggleStarred = async (cardId) => {
        try {
            // Get current flashcards
            const { data: examData, error: examError } = await supabase
                .from("exams")
                .select("flashcards")
                .eq("id", examId)
                .single();

            if (examError) throw examError;

            // Update the star status for the selected card
            const currentFlashcards = examData?.flashcards?.questions || [];
            const updatedFlashcards = currentFlashcards.map(card => 
                card.id === cardId 
                    ? { ...card, starred: card.starred ? false : true } 
                    : card
            );

            // Generate current timestamp for updated_at field
            const now = new Date().toISOString();

            // Save to database with updated timestamp
            const { error: updateError } = await supabase
                .from("exams")
                .update({
                    flashcards: { questions: updatedFlashcards },
                    updated_at: now
                })
                .eq("id", examId);

            if (updateError) throw updateError;

            // Update local state
            setFlashcards(flashcards.map(card => 
                card.id === cardId 
                    ? { ...card, starred: card.starred ? false : true } 
                    : card
            ));
            
            // Show success toast
            toast.success(updatedFlashcards.find(c => c.id === cardId)?.starred 
                ? "Flashcard starred!" 
                : "Flashcard unstarred", 
                { duration: 1500 }
            );
            
        } catch (err) {
            console.error("Error toggling star status:", err);
            toast.error("Failed to update star status. Please try again.");
        }
    };

    // Function to handle saving flashcard (both add and update)
    const handleSaveFlashcard = (data) => {
        if (data.id) {
            updateFlashcard(data);
        } else {
            // Add starred property with default value false when creating new flashcard
            addFlashcard({ ...data, starred: false });
        }
    };
    
    // Function to edit a flashcard
    const handleEditFlashcard = (card) => {
        setCurrentFlashcard(card);
        setIsAddMode(false);
        setIsModalOpen(true);
    };

    // Function to render learning mode link
    const renderLearningModeLink = () => {
        if (isSharedUser) {
            // Render disabled learning mode link for shared users
            return (
                <div className="text-sm px-3 py-1.5 bg-gray-100 border border-gray-300 rounded-md 
                    text-gray-500 flex items-center justify-center gap-1 cursor-not-allowed relative"
                    title="Learning Mode is not available for shared accounts"
                >
                    <MdLock size={14} />
                    <span>Learning Mode</span>
                    <span className="absolute -top-2 -right-2 bg-gray-400 text-white text-xs rounded-full w-5 h-5 flex items-center justify-center">
                        {dueCardsCount}
                    </span>
                </div>
            );
        }
        
        // Regular learning mode link for normal users
        return (
            <Link
                href={`/flashcards?exam_id=${examId}&mode=learning`}
                className="text-sm px-3 py-1.5 bg-white border border-gray-300 rounded-md 
                    hover:bg-gray-50 transition-colors duration-200 relative flex-grow sm:flex-grow-0"
            >
                Learning Mode
                <span className={`absolute -top-2 -right-2 ${dueCardsCount > 0 ? 'bg-blue-500' : 'bg-gray-400'} text-white text-xs rounded-full w-5 h-5 flex items-center justify-center`}>
                    {dueCardsCount}
                </span>
            </Link>
        );
    };

    // Add helper function to determine flashcard status and next review info
    const getFlashcardStatusInfo = (card) => {
        if (!card.rating || card.rating === "New") {
            return {
                status: "New",
                statusColor: "bg-green-100 text-green-800",
                nextReview: null
            };
        }

        const now = new Date();
        const reviewDate = card.nextReview ? new Date(card.nextReview) : null;

        if (!reviewDate) {
            return {
                status: "Not Scheduled",
                statusColor: "bg-gray-100 text-gray-800",
                nextReview: null
            };
        }

        if (reviewDate < now) {
            const overdueDays = Math.ceil((now - reviewDate) / (1000 * 60 * 60 * 24));
            return {
                status: "Overdue",
                statusColor: "bg-red-100 text-red-800",
                nextReview: reviewDate,
                overdueDays
            };
        }

        const diffDays = Math.ceil((reviewDate - now) / (1000 * 60 * 60 * 24));

        switch (card.rating) {
            case "Learning":
                return {
                    status: "Learning",
                    statusColor: "bg-blue-100 text-blue-800",
                    nextReview: reviewDate,
                    diffDays
                };
            case "Review":
                return {
                    status: "Review",
                    statusColor: "bg-purple-100 text-purple-800",
                    nextReview: reviewDate,
                    diffDays
                };
            case "Lapsed":
                return {
                    status: "Lapsed",
                    statusColor: "bg-yellow-100 text-yellow-800",
                    nextReview: reviewDate,
                    diffDays
                };
            default:
                return {
                    status: card.rating,
                    statusColor: "bg-gray-100 text-gray-800",
                    nextReview: reviewDate,
                    diffDays
                };
        }
    };

    const importFlashcards = async (newFlashcards) => {
        try {
            // Get current flashcards
            const { data: examData, error: examError } = await supabase
                .from("exams")
                .select("flashcards")
                .eq("id", examId)
                .single();

            if (examError) throw examError;

            // Prepare the flashcard data structure
            const currentFlashcards = examData?.flashcards?.questions || [];
            
            // Merge the new cards with existing ones
            const updatedFlashcards = [...currentFlashcards, ...newFlashcards];

            // Generate current timestamp for updated_at field
            const now = new Date().toISOString();

            // Save to database with updated timestamp
            const { error: updateError } = await supabase
                .from("exams")
                .update({
                    flashcards: { questions: updatedFlashcards },
                    updated_at: now
                })
                .eq("id", examId);

            if (updateError) throw updateError;

            // Update local state
            setFlashcards([...flashcards, ...newFlashcards]);
            
            return true;
        } catch (err) {
            console.error("Error importing flashcards:", err);
            toast.error("Failed to import flashcards. Please try again.");
            return false;
        }
    };

    return (
        <div className={`${!alwaysExpanded ? "mb-6 bg-white rounded-lg shadow-md" : ""}`}>
            {!alwaysExpanded && (
                <div 
                    className="flex flex-col sm:flex-row sm:items-center sm:justify-between px-3 sm:px-4 py-3 bg-gray-100 rounded-t-lg gap-2"
                >
                    <div 
                        className="flex items-center gap-2 cursor-pointer hover:bg-gray-200 px-2 py-1 rounded w-full sm:w-auto"
                        onClick={() => setIsExpanded(!isExpanded)}
                    >
                        {isExpanded ? <MdKeyboardArrowDown size={20} /> : <MdKeyboardArrowUp size={20} />}
                        <span className="font-medium">Flashcards</span>
                        <span className="text-gray-500 text-sm ml-2">
                            {loading ? ("Loading...") : 
                            `${flashcards.length} card${flashcards.length !== 1 ? 's' : ''}`}
                        </span>
                    </div>
                    {examId && (
                        <div className="flex flex-wrap gap-2 w-full sm:w-auto justify-start sm:justify-end">
                            <Link
                                href={`/flashcards?exam_id=${examId}&mode=flashcards`}
                                className="text-sm px-3 py-1.5 bg-white border border-gray-300 rounded-md 
                                    hover:bg-gray-50 transition-colors duration-200 flex-grow sm:flex-grow-0"
                            >
                                Flashcards
                            </Link>
                            {renderLearningModeLink()}
                            <Link
                                href={`/flashcards?exam_id=${examId}&mode=test`}
                                className="text-sm px-3 py-1.5 bg-white border border-gray-300 rounded-md 
                                    hover:bg-gray-50 transition-colors duration-200 flex-grow sm:flex-grow-0"
                            >
                                Test Mode
                            </Link>
                            <Link
                                href={`/integrated-learning?exam_id=${examId}`}
                                className="text-sm px-3 py-1.5 bg-white border border-indigo-300 rounded-md 
                                    hover:bg-indigo-50 transition-colors duration-200 flex-grow sm:flex-grow-0 text-indigo-700 font-medium"
                            >
                                Infinite Learning
                            </Link>
                            <Link
                                href={`/matching-game?exam_id=${examId}`}
                                className="text-sm px-3 py-1.5 bg-white border border-gray-300 rounded-md 
                                    hover:bg-gray-50 transition-colors duration-200 flex-grow sm:flex-grow-0 text-indigo-700 border-indigo-300"
                            >
                                Matching Game
                            </Link>
                            <Link
                                href={`/flashcard-race?exam_id=${examId}`}
                                className="text-sm px-3 py-1.5 bg-white border border-gray-300 rounded-md 
                                    hover:bg-gray-50 transition-colors duration-200 flex-grow sm:flex-grow-0 text-purple-700 border-purple-300"
                            >
                                Flashcard Race
                            </Link>
                            <Link
                                href={`/timed-challenge?exam_id=${examId}`}
                                className="text-sm px-3 py-1.5 bg-white border border-gray-300 rounded-md 
                                    hover:bg-gray-50 transition-colors duration-200 flex-grow sm:flex-grow-0 text-orange-700 border-orange-300"
                            >
                                Timed Challenge
                            </Link>
                            <Link
                                href={`/flashcard-poker?exam_id=${examId}`}
                                className="text-sm px-3 py-1.5 bg-white border border-gray-300 rounded-md 
                                    hover:bg-gray-50 transition-colors duration-200 flex-grow sm:flex-grow-0 text-blue-700 border-blue-300"
                            >
                                Flashcard Poker
                            </Link>
                        </div>
                    )}
                </div>
            )}

            {(isExpanded || alwaysExpanded) && (
                <div className="p-3 sm:p-4 space-y-4 max-h-[70vh] sm:max-h-[60vh] md:max-h-[40vh] overflow-y-auto">
                    {loading ? (
                        <div className="text-center py-8">
                            <div className="inline-block h-8 w-8 animate-spin rounded-full border-4 border-solid border-current border-r-transparent align-[-0.125em] motion-reduce:animate-[spin_1.5s_linear_infinite]"></div>
                            <p className="mt-2 text-gray-600">Loading flashcards...</p>
                        </div>
                    ) : (
                        <>
                            {/* Add links for study modes when in alwaysExpanded mode */}
                            {alwaysExpanded && examId && (
                                <div className="flex flex-wrap gap-2 mb-4">
                                    <Link
                                        href={`/flashcards?exam_id=${examId}&mode=flashcards`}
                                        className="text-sm px-3 py-1.5 bg-white border border-gray-300 rounded-md 
                                            hover:bg-gray-50 transition-colors duration-200 flex-grow sm:flex-grow-0"
                                    >
                                        Flashcards
                                    </Link>
                                    {renderLearningModeLink()}
                                    <Link
                                        href={`/flashcards?exam_id=${examId}&mode=test`}
                                        className="text-sm px-3 py-1.5 bg-white border border-gray-300 rounded-md 
                                            hover:bg-gray-50 transition-colors duration-200 flex-grow sm:flex-grow-0"
                                    >
                                        Test Mode
                                    </Link>
                                    <Link
                                        href={`/integrated-learning?exam_id=${examId}`}
                                        className="text-sm px-3 py-1.5 bg-white border border-indigo-300 rounded-md 
                                            hover:bg-indigo-50 transition-colors duration-200 flex-grow sm:flex-grow-0 text-indigo-700 font-medium"
                                    >
                                        Infinite Learning
                                    </Link>
                                    <Link
                                        href={`/matching-game?exam_id=${examId}`}
                                        className="text-sm px-3 py-1.5 bg-white border border-gray-300 rounded-md 
                                            hover:bg-gray-50 transition-colors duration-200 flex-grow sm:flex-grow-0 text-indigo-700 border-indigo-300"
                                    >
                                        Matching Game
                                    </Link>
                                    <Link
                                        href={`/flashcard-race?exam_id=${examId}`}
                                        className="text-sm px-3 py-1.5 bg-white border border-gray-300 rounded-md 
                                            hover:bg-gray-50 transition-colors duration-200 flex-grow sm:flex-grow-0 text-purple-700 border-purple-300"
                                    >
                                        Flashcard Race
                                    </Link>
                                    <Link
                                        href={`/timed-challenge?exam_id=${examId}`}
                                        className="text-sm px-3 py-1.5 bg-white border border-gray-300 rounded-md 
                                            hover:bg-gray-50 transition-colors duration-200 flex-grow sm:flex-grow-0 text-orange-700 border-orange-300"
                                    >
                                        Timed Challenge
                                    </Link>
                                    <Link
                                        href={`/flashcard-poker?exam_id=${examId}`}
                                        className="text-sm px-3 py-1.5 bg-white border border-gray-300 rounded-md 
                                            hover:bg-gray-50 transition-colors duration-200 flex-grow sm:flex-grow-0 text-blue-700 border-blue-300"
                                    >
                                        Flashcard Poker
                                    </Link>
                                </div>
                            )}
                        
                            {/* Sorting options */}
                            {flashcards.length > 0 && (
                                <div className="flex items-center justify-between mb-4">
                                    <div className="flex items-center gap-2">
                                        <label htmlFor="sort-select" className="text-sm text-gray-600">Sort by:</label>
                                        <select 
                                            id="sort-select"
                                            className="text-sm border border-gray-300 rounded-md px-2 py-1 focus:ring-blue-500 focus:border-blue-500"
                                            value={sortBy}
                                            onChange={(e) => setSortBy(e.target.value)}
                                        >
                                            <option value="default">Default</option>
                                            <option value="reviewTime">Next review (ascending)</option>
                                            <option value="reviewTimeDesc">Next review (descending)</option>
                                            <option value="starred">Starred first</option>
                                        </select>
                                    </div>
                                </div>
                            )}

                            {/* Add and Import buttons */}
                            <div className="flex flex-col sm:flex-row gap-2">
                            <button 
                                className="w-full bg-blue-50 hover:bg-blue-100 text-blue-700 font-medium p-3 rounded-lg border border-blue-200 flex items-center justify-center gap-2 transition-colors"
                                onClick={() => {
                                    setCurrentFlashcard(null);
                                    setIsAddMode(true);
                                    setIsModalOpen(true);
                                }}
                            >
                                <MdAdd size={20} />
                                <span>Add Flashcard</span>
                            </button>
                                
                                <button 
                                    className="w-full bg-indigo-50 hover:bg-indigo-100 text-indigo-700 font-medium p-3 rounded-lg border border-indigo-200 flex items-center justify-center gap-2 transition-colors"
                                    onClick={() => setIsImportModalOpen(true)}
                                >
                                    <MdUpload size={20} />
                                    <span>Import from File</span>
                                </button>
                            </div>

                            {/* Flashcards list */}
                            {getSortedFlashcards().length > 0 ? (
                                getSortedFlashcards().map((card) => (
                                    <div key={card.id} className="border rounded-lg p-3 sm:p-4 hover:shadow-md transition-shadow duration-200 group">
                                        <div className="flex flex-col gap-2 mb-2">
                                            <div className="flex justify-between">
                                                <div className="font-medium text-sm sm:text-base flex items-center gap-2">
                                                    <button 
                                                        className="text-yellow-400 hover:text-yellow-500 focus:outline-none"
                                                        onClick={() => toggleStarred(card.id)}
                                                        title={card.starred ? "Unstar this flashcard" : "Star this flashcard"}
                                                    >
                                                        {card.starred ? <AiFillStar size={20} /> : <AiOutlineStar size={20} />}
                                                    </button>
                                                    {card.question}
                                                </div>
                                                <div className="flex gap-1 opacity-0 group-hover:opacity-100 transition-opacity duration-200">
                                                    <button 
                                                        className="p-1 text-blue-600 hover:bg-blue-50 rounded"
                                                        onClick={() => handleEditFlashcard(card)}
                                                    >
                                                        <MdEdit size={18} />
                                                    </button>
                                                    <button 
                                                        className="p-1 text-red-600 hover:bg-red-50 rounded"
                                                        onClick={() => deleteFlashcard(card.id)}
                                                    >
                                                        <MdDelete size={18} />
                                                    </button>
                                                </div>
                                            </div>
                                            
                                            {/* Add status and next review date */}
                                            <div className="flex items-center gap-2 text-xs">
                                                {(() => {
                                                    const { status, statusColor, nextReview, overdueDays } = getFlashcardStatusInfo(card);
                                                    return (
                                                        <>
                                                            <span className={`px-2 py-1 rounded-full ${statusColor}`}>
                                                                {status}
                                                            </span>
                                                            <span className="text-gray-600">
                                                                {nextReview ? formatDate(nextReview).text : "Not scheduled"}
                                                            </span>
                                                        </>
                                                    );
                                                })()}
                                            </div>
                                        </div>
                                        
                                        <div 
                                            className="cursor-pointer text-gray-600 hover:text-gray-900"
                                            onClick={() => setExpandedAnswers(prev => ({ 
                                                ...prev, 
                                                [card.id]: !prev[card.id] 
                                            }))}
                                        >
                                            <div className="flex items-center gap-1">
                                                {expandedAnswers[card.id] ? 
                                                    <MdKeyboardArrowDown size={16} /> : 
                                                    <MdKeyboardArrowUp size={16} />
                                                }
                                                <span className="text-sm">Answer</span>
                                            </div>
                                            {expandedAnswers[card.id] && (
                                                <p className="mt-2 pl-3 sm:pl-5 text-sm sm:text-base text-gray-700 whitespace-pre-wrap">
                                                    {card.answer}
                                                </p>
                                            )}
                                        </div>
                                    </div>
                                ))
                            ) : (
                                <div className="text-gray-500 text-center py-4 mt-4">
                                    No flashcards available. Add some using the button above.
                                </div>
                            )}
                        </>
                    )}
                </div>
            )}
            
            {/* Flashcard Add/Edit Modal */}
            <FlashcardModal 
                isOpen={isModalOpen}
                onClose={() => {
                    setIsModalOpen(false);
                    setCurrentFlashcard(null);
                    setIsAddMode(false);
                }}
                onSave={handleSaveFlashcard}
                initialData={currentFlashcard || { question: "", answer: "" }}
                addMode={isAddMode}
            />
            
            {/* Import Modal */}
            <ImportModal
                isOpen={isImportModalOpen}
                onClose={() => setIsImportModalOpen(false)}
                onImport={importFlashcards}
                examId={examId}
            />
        </div>
    );
}; 