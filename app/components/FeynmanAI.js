"use client";

import { useState, useEffect } from 'react';
import { supabase } from '../utils/supabase/client';
import { FaLightbulb, FaArrowRight } from 'react-icons/fa';
import { MdRefresh } from 'react-icons/md';
import Image from 'next/image';
import Feynman from "../../public/characters/Feynman.png"

export default function FeynmanAI({ examId, topicId }) {
    const [conversation, setConversation] = useState([]);
    const [userInput, setUserInput] = useState('');
    const [isLoading, setIsLoading] = useState(false);
    const [currentConcept, setCurrentConcept] = useState(null);
    const [depth, setDepth] = useState(0);
    const [examData, setExamData] = useState(null);
    const MAX_DEPTH = 5;

    useEffect(() => {
        // Initialize conversation with a greeting
        setConversation([{
            role: 'assistant',
            content: "Hi! I'm Mr. Feynman, your learning companion. I'll help you understand complex concepts by breaking them down through questions. What concept from your exam would you like to explore?"
        }]);

        // Fetch exam data
        const fetchExamData = async () => {
            try {
                const { data, error } = await supabase
                    .from('exams')
                    .select('*')
                    .eq('id', examId)
                    .single();

                if (error) throw error;
                setExamData(data);
            } catch (error) {
                console.error('Error fetching exam data:', error);
            }
        };

        if (examId) {
            fetchExamData();
        }
    }, [examId]);

    const generateFeynmanResponse = async (userExplanation) => {
        try {
            const response = await fetch('/api/feynman', {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                },
                body: JSON.stringify({
                    userExplanation,
                    examId,
                    depth,
                    currentConcept,
                    examData
                }),
            });

            if (!response.ok) {
                throw new Error('Failed to get AI response');
            }

            const data = await response.json();
            return data.response || "I encountered an error processing your response. Could you try explaining that again?";
        } catch (error) {
            console.error('Error generating response:', error);
            return "I encountered an error. Could you try explaining that again?";
        }
    };

    const handleSubmit = async (e) => {
        e.preventDefault();
        if (!userInput.trim()) return;

        const userMessage = userInput;
        setUserInput('');
        setIsLoading(true);

        // Add user message to conversation
        setConversation(prev => [...prev, {
            role: 'user',
            content: userMessage
        }]);

        // Set current concept on first message
        if (depth === 0) {
            setCurrentConcept(userMessage);
        }

        // Generate AI response
        const aiResponse = await generateFeynmanResponse(userMessage);
        setDepth(prev => prev + 1);

        // Add AI response to conversation
        setConversation(prev => [...prev, {
            role: 'assistant',
            content: aiResponse
        }]);

        setIsLoading(false);
    };

    const handleReset = () => {
        setConversation([{
            role: 'assistant',
            content: "Let's start fresh! What concept would you like to explore?"
        }]);
        setDepth(0);
        setCurrentConcept(null);
    };

    return (
        <div className="w-full max-w-4xl mx-auto p-3 sm:p-6 bg-white rounded-lg shadow-lg">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 sm:gap-0 mb-4 sm:mb-6">
                <div className="flex items-center gap-3">
                    <div className="relative w-10 h-10 sm:w-12 sm:h-12">
                        <Image
                            src={Feynman}
                            alt="Feynman character"
                            width={48}
                            height={48}
                            className="object-contain"
                        />
                    </div>
                    <div>
                        <h2 className="text-lg sm:text-xl font-bold text-gray-800">Mr. Feynman</h2>
                        <p className="text-xs sm:text-sm text-gray-600">Your Learning Companion</p>
                    </div>
                </div>
                <div className="flex items-center justify-between sm:justify-end w-full sm:w-auto gap-4">
                    {currentConcept && (
                        <div className="flex items-center text-xs sm:text-sm text-gray-600 truncate max-w-[200px] sm:max-w-none">
                            <FaLightbulb className="mr-2 text-yellow-500 flex-shrink-0" />
                            <span className="truncate">Exploring: {currentConcept}</span>
                        </div>
                    )}
                    <button
                        onClick={handleReset}
                        className="text-gray-600 hover:text-gray-800 transition-colors p-2 rounded-full hover:bg-gray-100 flex-shrink-0"
                        title="Start Over"
                    >
                        <MdRefresh className="text-xl" />
                    </button>
                </div>
            </div>

            {examData && (
                <div className="mb-4 p-3 sm:p-4 bg-blue-50 rounded-lg text-xs sm:text-sm text-blue-800 border border-blue-100">
                    <p className="font-medium truncate">We're discussing: <strong>{examData.title}</strong></p>
                    {examData.topics && examData.topics.length > 0 && (
                        <p className="mt-1 truncate">Topics: {examData.topics.map(t => t.title).join(', ')}</p>
                    )}
                </div>
            )}

            <div className="h-[60vh] sm:h-96 overflow-y-auto mb-4 sm:mb-6 p-3 sm:p-4 bg-gray-50 rounded-lg border border-gray-100">
                {conversation.map((message, index) => (
                    <div
                        key={index}
                        className={`mb-3 sm:mb-4 ${
                            message.role === 'assistant'
                                ? 'bg-blue-50 p-3 sm:p-4 rounded-lg border-l-4 border-blue-400'
                                : 'bg-green-50 p-3 sm:p-4 rounded-lg ml-2 sm:ml-4 border-l-4 border-green-400'
                        }`}
                    >
                        <div className="flex items-start gap-2 sm:gap-3">
                            {message.role === 'assistant' && (
                                <div className="relative w-16 h-16 sm:w-20 sm:h-20 mt-1 flex-shrink-0">
                                    <Image
                                        src={Feynman}
                                        alt="Feynman character"
                                        width={80}
                                        height={80}
                                        className="object-contain"
                                    />
                                </div>
                            )}
                            <div className="flex-1 min-w-0">
                                <p className={`text-sm sm:text-base ${
                                    message.role === 'assistant'
                                        ? 'text-gray-800'
                                        : 'text-gray-700'
                                } break-words`}>
                                    {message.content}
                                </p>
                            </div>
                        </div>
                    </div>
                ))}
                {isLoading && (
                    <div className="flex items-center justify-center p-4">
                        <div className="animate-spin rounded-full h-6 w-6 sm:h-8 sm:w-8 border-b-2 border-blue-500"></div>
                    </div>
                )}
            </div>

            <form onSubmit={handleSubmit} className="flex flex-col sm:flex-row gap-2 sm:gap-3">
                <input
                    type="text"
                    value={userInput}
                    onChange={(e) => setUserInput(e.target.value)}
                    placeholder="Explain in your own words..."
                    className="flex-1 p-3 sm:p-4 border rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 bg-gray-50 text-sm sm:text-base"
                    disabled={isLoading}
                />
                <button
                    type="submit"
                    disabled={isLoading || !userInput.trim()}
                    className="w-full sm:w-auto bg-blue-600 text-white px-4 py-3 rounded-lg hover:bg-blue-700 transition-colors flex items-center justify-center gap-2 disabled:opacity-50 disabled:cursor-not-allowed font-medium text-sm sm:text-base"
                >
                    Send
                    <FaArrowRight className="text-sm" />
                </button>
            </form>
        </div>
    );
} 