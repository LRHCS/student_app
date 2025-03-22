'use client';

import { useState, useRef, useEffect } from 'react';
import { FiSend, FiUser, FiCpu, FiHelpCircle } from 'react-icons/fi';
import { MdOutlineClear } from 'react-icons/md';
import { IoIosArrowDown } from 'react-icons/io';
import { createClientComponentClient } from '@supabase/auth-helpers-nextjs';
import { useUser } from '../../contexts/UserContext';

const AssistantChat = () => {
  const [messages, setMessages] = useState([
    {
      role: 'assistant',
      content: "Hello ${user.display_name}! I'm your AI study assistant. What can I help you with today?",
      timestamp: new Date(),
    },
  ]);
  const [input, setInput] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [isChatOpen, setIsChatOpen] = useState(false);
  const messagesEndRef = useRef(null);
  const inputRef = useRef(null);
  const supabase = createClientComponentClient();
  const { user } = useUser();

  // Update greeting message with user's name when it becomes available
  useEffect(() => {
    if (user?.display_name) {
      setMessages([{
        role: 'assistant',
        content: `Hello ${user.display_name}! I'm your AI study assistant. What can I help you with today?`,
        timestamp: new Date(),
      }]);
    }
  }, [user]);

  // Scroll to bottom of chat when new messages are added
  useEffect(() => {
    scrollToBottom();
  }, [messages]);

  // Focus input when chat is opened
  useEffect(() => {
    if (isChatOpen && inputRef.current) {
      inputRef.current.focus();
    }
  }, [isChatOpen]);

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  };

  const handleInputChange = (e) => {
    setInput(e.target.value);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!input.trim()) return;

    const userMessage = {
      role: 'user',
      content: input.trim(),
      timestamp: new Date(),
    };

    setMessages((prev) => [...prev, userMessage]);
    setInput('');
    setIsLoading(true);

    try {
      // First analyze intent using our new intent analyzer
      const intentResponse = await analyzeUserIntent(userMessage.content);
      console.log('Intent analysis result:', intentResponse);
      
      // Check if this is a complex query or if the intent analyzer couldn't confidently classify it
      const isComplex = isComplexQuery(userMessage.content) || intentResponse.confidence < 0.4;
      
      if (isComplex) {
        // Send directly to Anthropic API for complex queries
        const directResponse = await fetchDirectAIResponse(userMessage.content);
        
        setMessages((prev) => [
          ...prev,
          {
            role: 'assistant',
            content: directResponse,
            success: true,
            timestamp: new Date(),
          },
        ]);
      } else {
        // For well-recognized intents, use the backend intent handler
        const response = await fetch('/api/ai-assistant', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({ 
            userInput: userMessage.content,
            intentAnalysis: intentResponse // Pass the pre-analyzed intent
          }),
        });

        if (!response.ok) {
          throw new Error(`API error: ${response.status}`);
        }

        const data = await response.json();

        setMessages((prev) => [
          ...prev,
          {
            role: 'assistant',
            content: data.message || "Sorry, I couldn't process that request.",
            data: data.data || null,
            success: data.success,
            lowConfidence: data.lowConfidence,
            intent: intentResponse.intent,
            timestamp: new Date(),
          },
        ]);
      }
    } catch (error) {
      console.error('Error sending message:', error);
      setMessages((prev) => [
        ...prev,
        {
          role: 'assistant',
          content: 'Sorry, there was an error processing your request.',
          success: false,
          timestamp: new Date(),
        },
      ]);
    } finally {
      setIsLoading(false);
    }
  };

  /**
   * Analyzes the user intent using the new intent analyzer API
   * @param {string} query - The user's query text
   * @returns {Promise<Object>} - The analyzed intent
   */
  const analyzeUserIntent = async (query) => {
    try {
      const response = await fetch('/api/ai/intent-analyzer', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ userInput: query })
      });

      if (!response.ok) {
        throw new Error(`Intent analyzer API error: ${response.status}`);
      }

      return await response.json();
    } catch (error) { 
      console.error('Intent analysis error:', error);
      // Return a default unknown intent with low confidence
      return { 
        intent: 'unknown', 
        params: {}, 
        confidence: 0.1 
      };
    }
  };

  /**
   * Determines if a query is complex and should be handled directly by AI
   * @param {string} query - The user's query text
   * @returns {boolean} - True if the query is complex
   */
  const isComplexQuery = (query) => {
    // Check for specific patterns that indicate complexity
    const complexPatterns = [
      // Long, multi-part queries
      query.length > 150,
      
      // Questions about capabilities
      /what can you do/i.test(query),
      /how (do|can) (you|this)/i.test(query),
      
      // Questions requiring explanation
      /why/i.test(query) && query.includes('?'),
      /explain/i.test(query),
      
      // Ambiguous commands that need contextual understanding
      /help me with/i.test(query),
      /I'm struggling with/i.test(query),
      /need assistance/i.test(query),
      
      // Complex requests that don't fit standard patterns
      /need you to/i.test(query) && query.length > 50
    ];
    
    // Return true if any complexity patterns match
    return complexPatterns.some(pattern => !!pattern);
  };
  
  /**
   * Fetches a direct response from the AI for complex queries
   * @param {string} query - The user's query
   * @returns {Promise<string>} - The AI response
   */
  const fetchDirectAIResponse = async (query) => {
    try {
      const response = await fetch('/api/ai-direct', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ 
          query,
          // Provide conversation context if needed
          history: messages.slice(-5).map(m => ({ 
            role: m.role, 
            content: m.content 
          }))
        }),
      });
      
      if (!response.ok) {
        throw new Error('Failed to get direct AI response');
      }
      
      const data = await response.json();
      return data.response || "I'm sorry, I couldn't generate a good response for that question.";
    } catch (error) {
      console.error('Error getting direct AI response:', error);
      return "I'm sorry, I had trouble connecting to my AI brain. Could you try asking in a different way?";
    }
  };

  const clearChat = () => {
    const greeting = user?.display_name 
      ? `Hello ${user.display_name}! I'm your AI study assistant. What can I help you with today?`
      : "Hello! I'm your AI study assistant. What can I help you with today?";
      
    setMessages([
      {
        role: 'assistant',
        content: greeting,
        timestamp: new Date(),
      },
    ]);
  };

  const toggleChat = () => {
    setIsChatOpen((prev) => !prev);
  };

  const handleHelpClick = () => {
    setMessages((prev) => [
      ...prev,
      {
        role: 'user',
        content: 'help',
        timestamp: new Date(),
      },
    ]);

    // Simulate API call for help
    setIsLoading(true);
    setTimeout(() => {
      setMessages((prev) => [
        ...prev,
        {
          role: 'assistant',
          content: `I understand natural language! Just tell me what you want to do in your own words. Here are some examples:

1. Creating Content:
   - "Create a new course about Physics"
   - "I need a new topic called Hydrogen in my Chemistry course"
   - "Add a lesson on Vectors to the Calculus topic"
   - "Make a new assignment for the Programming topic due next week"

2. Viewing Content:
   - "Show me all my courses"
   - "What topics do I have in Physics?"
   - "Let me see the lessons in the Algebra topic"
   - "When is my Biology exam?"

3. AI Study Features:
   - "Make a mind map for my Algebra lesson"
   - "I need to prepare for my Spanish lesson tomorrow"
   - "Give me practice questions about photosynthesis"
   - "Create a practice test for my Calculus final"
   - "Summarize my Renaissance lecture notes"

You can phrase your requests in many different ways - I'll figure out what you mean!`,
          success: true,
          timestamp: new Date(),
        },
      ]);
      setIsLoading(false);
    }, 600);
  };

  const formatTime = (date) => {
    return date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  };

  const renderIntentInfo = (message) => {
    if (message.role !== 'assistant' || !message.intent) return null;
    
    return (
      <div className="text-xs text-gray-400 mt-1">
        <span className="font-medium">Intent:</span> {message.intent}
      </div>
    );
  };

  return (
    <div className="fixed bottom-5 right-5 z-50">
      {/* Chat toggle button */}
      <button
        onClick={toggleChat}
        className={`flex items-center justify-center w-14 h-14 rounded-full shadow-lg transition-transform hover:scale-105 ${
          isChatOpen ? 'bg-violet-600 rotate-180' : 'bg-violet-600'
        }`}
      >
        <FiCpu className="text-white text-2xl" />
      </button>

      {/* Chat window */}
      {isChatOpen && (
        <div className="absolute bottom-16 right-0 w-96 h-[500px] bg-white rounded-lg shadow-xl flex flex-col overflow-hidden border border-gray-200">
          {/* Chat header */}
          <div className="flex items-center justify-between bg-violet-600 text-white px-4 py-3">
            <div className="flex items-center">
              <FiCpu className="text-xl mr-2" />
              <h3 className="font-medium">Study Assistant</h3>
            </div>
            <div className="flex items-center">
              <button
                onClick={handleHelpClick}
                className="mr-2 text-white hover:text-violet-200 transition-colors"
                title="Help"
              >
                <FiHelpCircle />
              </button>
              <button
                onClick={toggleChat}
                className="text-white hover:text-violet-200 transition-colors"
                title="Clear chat"
              >
                <MdOutlineClear />
              </button>
            </div>
          </div>

          {/* Chat messages area */}
          <div className="flex-1 overflow-y-auto p-4 bg-gray-50 space-y-4">
            {messages.map((message, index) => (
              <div
                key={index}
                className={`flex ${
                  message.role === 'user' ? 'justify-end' : 'justify-start'
                }`}
              >
                <div
                  className={`max-w-[80%] rounded-lg px-4 py-2 flex flex-col relative ${
                    message.role === 'user'
                      ? 'bg-violet-600 text-white'
                      : 'bg-white text-gray-700 border border-gray-200'
                  }`}
                >
                  <div 
                    className={`text-sm whitespace-pre-wrap ${
                      !message.success && message.role === 'assistant' ? 'text-black' : ''
                    }`}
                  >
                    {message.content}
                  </div>
                  {renderIntentInfo(message)}
                  <div
                    className={`text-xs mt-1 ${
                      message.role === 'user'
                        ? 'text-violet-200 text-right'
                        : 'text-gray-400 text-left'
                    }`}
                  >
                    {formatTime(message.timestamp)}
                  </div>
                </div>
              </div>
            ))}
            <div ref={messagesEndRef} />
            {isLoading && (
              <div className="flex justify-start">
                <div className="max-w-[80%] bg-white text-gray-700 rounded-lg px-4 py-2 border border-gray-200">
                  <div className="flex items-center space-x-2">
                    <div className="w-2 h-2 bg-violet-600 rounded-full animate-bounce"></div>
                    <div className="w-2 h-2 bg-violet-600 rounded-full animate-bounce" style={{ animationDelay: '0.2s' }}></div>
                    <div className="w-2 h-2 bg-violet-600 rounded-full animate-bounce" style={{ animationDelay: '0.4s' }}></div>
                  </div>
                </div>
              </div>
            )}
          </div>

          {/* Chat input area */}
          <form onSubmit={handleSubmit} className="border-t border-gray-200 p-3 bg-white">
            <div className="flex items-center bg-gray-100 rounded-full px-4 py-2">
              <input
                ref={inputRef}
                type="text"
                value={input}
                onChange={handleInputChange}
                placeholder="Ask me anything..."
                className="flex-1 bg-transparent outline-none"
                disabled={isLoading}
              />
              <button
                type="submit"
                disabled={isLoading || !input.trim()}
                className={`ml-2 text-lg ${
                  isLoading || !input.trim() ? 'text-gray-400' : 'text-violet-600'
                }`}
              >
                <FiSend />
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};

export default AssistantChat; 