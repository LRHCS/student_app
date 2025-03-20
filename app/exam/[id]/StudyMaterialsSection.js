"use client";

import { useState, useEffect } from "react";
import { MdKeyboardArrowUp, MdKeyboardArrowDown } from "react-icons/md";
import PracticeQuestionsList from "./PracticeQuestionsList";
import FlashcardList from "./FlashcardList";
import { useRouter } from "next/navigation";

export default function StudyMaterialsSection({ topicId, examId, flashcardCount }) {
    const router = useRouter();
    const [isExpanded, setIsExpanded] = useState(false);
    const [activeTab, setActiveTab] = useState('flashcards'); // 'flashcards' or 'questions'
    const [questionsCount, setQuestionsCount] = useState(0);
    const [flashcardsCount, setFlashcardsCount] = useState(0);
    const [dueLearningCount, setDueLearningCount] = useState(0);
    const [forceRefresh, setForceRefresh] = useState(0);

    // Function to update counts from child components
    const updateFlashcardCounts = (totalCount, dueCount) => {
        setFlashcardsCount(totalCount);
        setDueLearningCount(dueCount);
    };
    
    const updateQuestionsCount = (count) => {
        setQuestionsCount(count);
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

    return (
        <div className="mb-6 bg-white rounded-lg shadow-md">
            {/* Hidden FlashcardList to update counts even when collapsed */}
            <div className="hidden">
                <FlashcardList 
                    examId={examId}
                    alwaysExpanded={true}
                    onCountsUpdate={updateFlashcardCounts}
                    key={`hidden-flashcards-initial`}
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
                    <div className="flex gap-2 ml-2 ">
                        <span className="text-gray-500 text-sm">
                            {flashcardCount} flashcards
                        </span>
                        <span className="text-gray-500 text-sm">
                            {questionsCount} questions
                        </span>
                        
                            <span className="bg-blue-500 text-white text-xs px-2 py-0.5 rounded-full">
                                {dueLearningCount} due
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
                                <FlashcardList 
                                    examId={examId}
                                    alwaysExpanded={true}
                                    onCountsUpdate={updateFlashcardCounts}
                                    key={`flashcards-${forceRefresh}`}
                                />
                            </div>
                        ) : (
                            <div className="questions-container">
                                {topicId ? (
                                    <PracticeQuestionsList 
                                        examId={topicId}
                                        alwaysExpanded={true}
                                        onCountUpdate={updateQuestionsCount}
                                    />
                                ) : (
                                    <div className="text-gray-500 text-center py-8">
                                        No topic associated with this exam. Please add a topic to access practice questions.
                                    </div>
                                )}
                            </div>
                        )}
                    </div>
                </div>
            )}
        </div>
    );
} 