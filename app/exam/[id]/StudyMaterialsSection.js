"use client";

import { useState, useEffect } from "react";
import { MdKeyboardArrowUp, MdKeyboardArrowDown } from "react-icons/md";
import PracticeQuestionsList from "./PracticeQuestionsList";
import FlashcardList from "./FlashcardList";
import { useRouter } from "next/navigation";
import Link from 'next/link';
import { useUser } from "../../contexts/UserContext";
import { MdLock } from "react-icons/md";
import toast from "react-hot-toast";

export default function StudyMaterialsSection({ topicId, examId, flashcardCount }) {
    const router = useRouter();
    const [isExpanded, setIsExpanded] = useState(false);
    const [activeTab, setActiveTab] = useState('flashcards'); // 'flashcards' or 'questions'
    const [questionsCount, setQuestionsCount] = useState(0);
    const [flashcardsCount, setFlashcardsCount] = useState(0);
    const [dueLearningCount, setDueLearningCount] = useState(0);
    const [duePracticeCount, setDuePracticeCount] = useState(0);
    const [forceRefresh, setForceRefresh] = useState(0);
    const { user } = useUser();
    const isSharedUser = user?.is_shared_user || false;
    const [quizletUrl, setQuizletUrl] = useState('');
    const [isImporting, setIsImporting] = useState(false);
    const [importError, setImportError] = useState('');

    // Function to update counts from child components
    const updateFlashcardCounts = (totalCount, dueCount) => {
        setFlashcardsCount(totalCount);
        setDueLearningCount(dueCount);
    };
    
    const updateQuestionsCount = (total, dueCount) => {
        setQuestionsCount(total);
        setDuePracticeCount(dueCount);
    };

    // Toggle expansion and force refresh when expanded
    const toggleExpansion = () => {
        const newExpandedState = !isExpanded;
        setIsExpanded(newExpandedState);
        if (newExpandedState) {
            // Force a refresh when expanding
            setForceRefresh(prev => prev + 1);
        }
    };

    // Function to import flashcards from Quizlet
    const importFromQuizlet = async () => {
        if (!quizletUrl || !quizletUrl.includes('quizlet.com')) {
            setImportError('Please enter a valid Quizlet URL');
            return;
        }

        try {
            setIsImporting(true);
            setImportError('');
            
            const response = await fetch(`/api/flashcards/quizlet?url=${encodeURIComponent(quizletUrl)}`);
            
            if (!response.ok) {
                const errorData = await response.text();
                try {
                    const jsonError = JSON.parse(errorData);
                    throw new Error(jsonError.error || 'Failed to import from Quizlet');
                } catch (e) {
                    throw new Error(`Failed to import: ${response.status} ${response.statusText}`);
                }
            }
            
            const data = await response.json();
            
            // Get the flashcards from the response in the correct format
            const flashcardsToImport = data.flashcards || data.words || [];
            
            if (flashcardsToImport.length === 0) {
                throw new Error('No flashcards found in the Quizlet set');
            }
            
            // Store the flashcards in your database
            const saveResponse = await fetch('/api/flashcards/import', {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                },
                body: JSON.stringify({
                    examId,
                    topicId,
                    flashcards: flashcardsToImport.map(card => ({
                        front: card.front,
                        back: card.back
                    }))
                }),
            });
            
            if (!saveResponse.ok) {
                const saveErrorData = await saveResponse.text();
                try {
                    const jsonError = JSON.parse(saveErrorData);
                    throw new Error(jsonError.error || 'Failed to save flashcards');
                } catch (e) {
                    throw new Error(`Failed to save: ${saveResponse.status} ${saveResponse.statusText}`);
                }
            }
            
            const saveData = await saveResponse.json();
            
            // Reset form and refresh flashcards
            setQuizletUrl('');
            setForceRefresh(prev => prev + 1);
            
            // Show success message
            toast.success(`Successfully imported ${flashcardsToImport.length} flashcards!`);
        } catch (error) {
            console.error('Import error:', error);
            setImportError(error.message || 'Failed to import flashcards');
        } finally {
            setIsImporting(false);
        }
    };

    // Function to render learning mode link for practice questions
    const renderPracticeLearningLink = () => {
        if (isSharedUser) {
            return (
                <div className="text-sm px-3 py-1.5 bg-gray-100 border border-gray-300 rounded-md 
                    text-gray-500 flex items-center justify-center gap-1 cursor-not-allowed relative"
                    title="Learning Mode is not available for shared accounts"
                >
                    <MdLock size={14} />
                    <span>Learning Mode</span>
                    <span className="absolute -top-2 -right-2 bg-gray-400 text-white text-xs rounded-full w-5 h-5 flex items-center justify-center">
                        {duePracticeCount}
                    </span>
                </div>
            );
        }
        
        return (
            <Link
                href={`/practice-learning?exam_id=${examId}&mode=learning`}
                className="text-sm px-3 py-1.5 bg-white border border-gray-300 rounded-md 
                    hover:bg-gray-50 transition-colors duration-200 relative flex-grow sm:flex-grow-0"
            >
                Learning Mode
                <span className={`absolute -top-2 -right-2 ${duePracticeCount > 0 ? 'bg-blue-500' : 'bg-gray-400'} text-white text-xs rounded-full w-5 h-5 flex items-center justify-center`}>
                    {duePracticeCount}
                </span>
            </Link>
        );
    };

    return (
        <div className="mb-6 bg-white rounded-lg shadow-md">
            {/* Hidden components to update counts even when collapsed */}
            <div className="hidden">
                <FlashcardList 
                    examId={examId}
                    topicId={topicId}
                    alwaysExpanded={true}
                    onCountsUpdate={updateFlashcardCounts}
                    key={`hidden-flashcards-initial`}
                />
                <PracticeQuestionsList 
                    examId={examId}
                    topicId={topicId}
                    alwaysExpanded={true}
                    onCountUpdate={updateQuestionsCount}
                    key={`hidden-questions-initial`}
                />
            </div>
            
            <div 
                className="flex flex-col sm:flex-row sm:items-center sm:justify-between px-3 sm:px-4 py-3 bg-gray-100 rounded-t-lg gap-2"
            >
                <div 
                    className="flex items-center gap-2 cursor-pointer hover:bg-gray-200 px-2 py-1 rounded w-full sm:w-auto"
                    onClick={toggleExpansion}
                >
                    {isExpanded ? <MdKeyboardArrowDown size={20} /> : <MdKeyboardArrowUp size={20} />}
                    <span className="font-medium">Materials</span>
                    <div className="flex gap-2 ml-2">
                        <span className="text-gray-500 text-sm">
                            {flashcardCount} flashcards
                        </span>
                        <span className="text-gray-500 text-sm">
                            {questionsCount} questions
                        </span>

                            <span className="bg-blue-500 text-white text-xs px-2 py-0.5 rounded-full">
                                {dueLearningCount + duePracticeCount} due
                            </span>
                    </div>
                </div>
            </div>

            {isExpanded && (
                <div className="p-0">
                    {/* Tabs */}
                    <div className="flex border-b max-w-[40vw] mx-auto sm:max-w-full">
                        <button 
                            className={`px-4 py-2 font-medium text-sm flex-1 ${
                                activeTab === 'flashcards' 
                                    ? 'border-b-2 border-blue-500 text-blue-600' 
                                    : 'text-gray-500 hover:text-gray-700'
                            }`}
                            onClick={() => setActiveTab('flashcards')}
                        >
                            Flashcards
                        </button>
                        <button 
                            className={`px-4 py-2 font-medium text-sm flex-1 ${
                                activeTab === 'questions' 
                                    ? 'border-b-2 border-blue-500 text-blue-600' 
                                    : 'text-gray-500 hover:text-gray-700'
                            }`}
                            onClick={() => setActiveTab('questions')}
                        >
                            Practice Questions
                        </button>
                    </div>

                    {/* Content */} 
                    <div className="p-0">
                        {activeTab === 'flashcards' ? (
                            <div className="flashcards-container">
                                {/* Quizlet Import Form */}
                                {!isSharedUser && (
                                    <div className="p-4 border-b">
                                        <h3 className="text-sm font-medium mb-2">Import from Quizlet</h3>
                                        <div className="flex flex-col sm:flex-row gap-2">
                                            <input
                                                type="text"
                                                value={quizletUrl}
                                                onChange={(e) => setQuizletUrl(e.target.value)}
                                                placeholder="Paste Quizlet URL here"
                                                className="flex-grow px-3 py-2 border rounded text-sm"
                                                disabled={isImporting}
                                            />
                                            <button
                                                onClick={importFromQuizlet}
                                                disabled={isImporting || !quizletUrl}
                                                className={`px-4 py-2 rounded text-sm font-medium ${
                                                    isImporting || !quizletUrl
                                                        ? 'bg-gray-200 text-gray-500 cursor-not-allowed'
                                                        : 'bg-blue-500 text-white hover:bg-blue-600'
                                                }`}
                                            >
                                                {isImporting ? 'Importing...' : 'Import'}
                                            </button>
                                        </div>
                                        {importError && (
                                            <p className="text-red-500 text-xs mt-1">{importError}</p>
                                        )}
                                    </div>
                                )}
                                
                                <FlashcardList 
                                    examId={examId}
                                    topicId={topicId}
                                    alwaysExpanded={true}
                                    onCountsUpdate={updateFlashcardCounts}
                                    key={`flashcards-${forceRefresh}`}
                                />
                            </div>
                        ) : (
                            <div className="questions-container">

                                <PracticeQuestionsList 
                                    examId={examId}
                                    topicId={topicId}
                                    alwaysExpanded={true}
                                    onCountUpdate={updateQuestionsCount}
                                />
                            </div>
                        )}
                    </div>
                </div>
            )}
        </div>
    );
} 