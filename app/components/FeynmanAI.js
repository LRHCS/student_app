"use client";

import { useState, useEffect } from 'react';
import { supabase } from '../utils/supabase/client';
import { FaRobot, FaLightbulb, FaArrowRight } from 'react-icons/fa';
import { MdRefresh } from 'react-icons/md';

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
                    .select(`
                        *,
                    `)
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
        <div className="w-full max-w-4xl mx-auto p-4 bg-white rounded-lg shadow-lg">
            <div className="flex items-center justify-between mb-6">
                <div className="flex items-center">
                    <FaRobot className="text-blue-500 text-2xl mr-2" />
                    <h2 className="text-xl font-bold text-gray-800">Mr. Feynman AI</h2>
                </div>
                {currentConcept && (
                    <div className="flex items-center text-sm text-gray-600">
                        <FaLightbulb className="mr-2 text-yellow-500" />
                        <span>Exploring: {currentConcept}</span>
                    </div>
                )}
                <button
                    onClick={handleReset}
                    className="text-gray-600 hover:text-gray-800 transition-colors"
                    title="Start Over"
                >
                    <MdRefresh className="text-xl" />
                </button>
            </div>

            {examData && (
                <div className="mb-4 p-3 bg-blue-50 rounded-lg text-sm text-blue-800">
                    <p>We're discussing concepts from: <strong>{examData.title}</strong></p>
                    {examData.topics && examData.topics.length > 0 && (
                        <p className="mt-1">Topics: {examData.topics.map(t => t.title).join(', ')}</p>
                    )}
                </div>
            )}

            <div className="h-96 overflow-y-auto mb-4 p-4 bg-gray-50 rounded-lg">
                {conversation.map((message, index) => (
                    <div
                        key={index}
                        className={`mb-4 ${
                            message.role === 'assistant'
                                ? 'bg-blue-50 p-3 rounded-lg'
                                : 'bg-green-50 p-3 rounded-lg ml-4'
                        }`}
                    >
                        <div className="flex items-start">
                            {message.role === 'assistant' && (
                                <FaRobot className="text-blue-500 mt-1 mr-2" />
                            )}
                            <div className="flex-1">
                                <p className={`${
                                    message.role === 'assistant'
                                        ? 'text-gray-800'
                                        : 'text-gray-700'
                                }`}>
                                    {message.content}
                                </p>
                            </div>
                        </div>
                    </div>
                ))}
                {isLoading && (
                    <div className="flex items-center justify-center p-4">
                        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-500"></div>
                    </div>
                )}
            </div>

            <form onSubmit={handleSubmit} className="flex gap-2">
                <input
                    type="text"
                    value={userInput}
                    onChange={(e) => setUserInput(e.target.value)}
                    placeholder="Explain the concept in your own words..."
                    className="flex-1 p-3 border rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                    disabled={isLoading}
                />
                <button
                    type="submit"
                    disabled={isLoading || !userInput.trim()}
                    className="bg-blue-600 text-white px-6 py-3 rounded-lg hover:bg-blue-700 transition-colors flex items-center gap-2 disabled:opacity-50 disabled:cursor-not-allowed"
                >
                    Send
                    <FaArrowRight />
                </button>
            </form>
        </div>
    );
} 