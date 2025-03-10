"use client";

import { useState, useEffect, useRef } from "react";
import { supabase } from "../../utils/supabase/client";
import { MdKeyboardArrowUp, MdKeyboardArrowDown, MdAdd, MdDelete, MdEdit, MdClose, MdCheck } from "react-icons/md";
import Link from "next/link";
import toast from "react-hot-toast";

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

export default function FlashcardList({ examId, alwaysExpanded = false, onCountsUpdate = null }) {
    const [isExpanded, setIsExpanded] = useState(false);
    const [flashcards, setFlashcards] = useState([]);
    const [expandedAnswers, setExpandedAnswers] = useState({});
    const [loading, setLoading] = useState(true);
    const [dueCardsCount, setDueCardsCount] = useState(0);
    const [isModalOpen, setIsModalOpen] = useState(false);
    const [currentFlashcard, setCurrentFlashcard] = useState(null);
    const [isAddMode, setIsAddMode] = useState(false);
    
    useEffect(() => {
        if (examId) {
            fetchFlashcards();
        } else {
            setLoading(false);
            setFlashcards([]);
            setDueCardsCount(0);
        }
    }, [examId]);
    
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
        setLoading(true);
        
        try {
            const { data: examData, error: examError } = await supabase
                .from("exams")
                .select("flashcards")
                .eq("id", examId)
                .single();

            if (examError) throw examError;

            if (examData && examData.flashcards && examData.flashcards.questions) {
                const now = new Date();
                const cards = examData.flashcards.questions.map(card => ({
                    ...card,
                    nextReview: card.nextReview ? new Date(card.nextReview) : now
                }));

                // Calculate due cards
                const dueCards = cards.filter(card => {
                    const reviewDate = card.nextReview ? new Date(card.nextReview) : null;
                    return reviewDate && reviewDate <= now;
                });

                setDueCardsCount(dueCards.length);
                setFlashcards(cards);
            } else {
                setFlashcards([]);
                setDueCardsCount(0);
            }
        } catch (err) {
            console.error("Error fetching flashcards:", err);
            toast.error("Failed to load flashcards. Please try again.");
        } finally {
            setLoading(false);
        }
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
                nextReview: new Date().toISOString()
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
            
            // Show success toast
            toast.success("Flashcard added successfully!");
            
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
    
    // Function to handle saving flashcard (both add and update)
    const handleSaveFlashcard = (data) => {
        if (data.id) {
            updateFlashcard(data);
        } else {
            addFlashcard(data);
        }
    };
    
    // Function to edit a flashcard
    const handleEditFlashcard = (card) => {
        setCurrentFlashcard(card);
        setIsAddMode(false);
        setIsModalOpen(true);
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
                                href={`/flashcards?exam_id=${examId}&mode=normal`}
                                className="text-sm px-3 py-1.5 bg-white border border-gray-300 rounded-md 
                                    hover:bg-gray-50 transition-colors duration-200 flex-grow sm:flex-grow-0"
                            >
                                Flashcards
                            </Link>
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
                            <Link
                                href={`/flashcards?exam_id=${examId}&mode=test`}
                                className="text-sm px-3 py-1.5 bg-white border border-gray-300 rounded-md 
                                    hover:bg-gray-50 transition-colors duration-200 flex-grow sm:flex-grow-0"
                            >
                                Test Mode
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
                                        href={`/flashcards?exam_id=${examId}&mode=normal`}
                                        className="text-sm px-3 py-1.5 bg-white border border-gray-300 rounded-md 
                                            hover:bg-gray-50 transition-colors duration-200 flex-grow sm:flex-grow-0"
                                    >
                                        Flashcards
                                    </Link>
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
                                    <Link
                                        href={`/flashcards?exam_id=${examId}&mode=test`}
                                        className="text-sm px-3 py-1.5 bg-white border border-gray-300 rounded-md 
                                            hover:bg-gray-50 transition-colors duration-200 flex-grow sm:flex-grow-0"
                                    >
                                        Test Mode
                                    </Link>
                                </div>
                            )}
                        
                            {/* Add flashcard button */}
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

                            {/* Flashcards list */}
                            {flashcards.length > 0 ? (
                                flashcards.map((card) => (
                                    <div key={card.id} className="border rounded-lg p-3 sm:p-4 hover:shadow-md transition-shadow duration-200 group">
                                        <div className="flex justify-between mb-2">
                                            <div className="font-medium text-sm sm:text-base">{card.question}</div>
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
        </div>
    );
}; 