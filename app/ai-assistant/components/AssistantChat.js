'use client';

import { useState, useRef, useEffect } from 'react';
import { FiSend, FiUser, FiCpu, FiHelpCircle } from 'react-icons/fi';
import { MdOutlineClear } from 'react-icons/md';
import { IoIosArrowDown } from 'react-icons/io';
import { createClientComponentClient } from '@supabase/auth-helpers-nextjs';
import { useUser } from '../../contexts/UserContext';
import { FaSearch, FaBook, FaClipboardList, FaSpinner, FaPaperPlane } from 'react-icons/fa';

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
  const [searchResults, setSearchResults] = useState([]);
  const [showSearchResults, setShowSearchResults] = useState(false);
  const messagesEndRef = useRef(null);
  const inputRef = useRef(null);
  const supabase = createClientComponentClient();
  const { user } = useUser();
  const [isGeneratingEmbedding, setIsGeneratingEmbedding] = useState(false);
  const [adminNotice, setAdminNotice] = useState(null);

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

  // Effect to monitor embedding generation status
  useEffect(() => {
    if (isGeneratingEmbedding) {
      const timer = setTimeout(() => {
        setIsGeneratingEmbedding(false);
      }, 5000); // Reset after 5 seconds to prevent stuck state
      
      return () => clearTimeout(timer);
    }
  }, [isGeneratingEmbedding]);

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  };

  const handleInputChange = (e) => {
    setInput(e.target.value);
  };

  /**
   * Generates and downloads the SQL file for vector search functions
   */
  const downloadSQLFile = () => {
    const sqlContent = `-- Create extension if not already created
CREATE EXTENSION IF NOT EXISTS vector;

-- Function to search lessons using vector similarity
CREATE OR REPLACE FUNCTION search_lessons(
  query_embedding vector,
  similarity_threshold float DEFAULT 0.5,
  match_count int DEFAULT 5
) 
RETURNS TABLE (
  id uuid,
  title text,
  content text,
  summary text,
  prestudy text,
  type text,
  content_similarity float,
  summary_similarity float,
  prestudy_similarity float
)
LANGUAGE plpgsql
AS $$
BEGIN
  RETURN QUERY
  SELECT 
    l.id,
    l.title,
    l.content,
    l.summary,
    l.prestudy,
    'lesson' as type,
    CASE WHEN l.content_embedding IS NOT NULL 
      THEN 1 - (l.content_embedding <=> query_embedding) 
      ELSE 0 
    END AS content_similarity,
    CASE WHEN l.summary_embedding IS NOT NULL 
      THEN 1 - (l.summary_embedding <=> query_embedding) 
      ELSE 0 
    END AS summary_similarity,
    CASE WHEN l.prestudy_embedding IS NOT NULL 
      THEN 1 - (l.prestudy_embedding <=> query_embedding) 
      ELSE 0 
    END AS prestudy_similarity
  FROM 
    lessons l
  WHERE 
    -- At least one embedding exists and exceeds threshold
    (
      (l.content_embedding IS NOT NULL AND (1 - (l.content_embedding <=> query_embedding)) > similarity_threshold) OR
      (l.summary_embedding IS NOT NULL AND (1 - (l.summary_embedding <=> query_embedding)) > similarity_threshold) OR
      (l.prestudy_embedding IS NOT NULL AND (1 - (l.prestudy_embedding <=> query_embedding)) > similarity_threshold)
    )
  ORDER BY 
    GREATEST(
      COALESCE(1 - (l.content_embedding <=> query_embedding), 0),
      COALESCE(1 - (l.summary_embedding <=> query_embedding), 0),
      COALESCE(1 - (l.prestudy_embedding <=> query_embedding), 0)
    ) DESC
  LIMIT match_count;
END;
$$;

-- Function to search exams using vector similarity
CREATE OR REPLACE FUNCTION search_exams(
  query_embedding vector,
  similarity_threshold float DEFAULT 0.5,
  match_count int DEFAULT 3
) 
RETURNS TABLE (
  id uuid,
  title text,
  flashcards jsonb,
  type text,
  similarity float
)
LANGUAGE plpgsql
AS $$
BEGIN
  RETURN QUERY
  SELECT 
    e.id,
    e.title,
    e.flashcards,
    'exam' as type,
    CASE WHEN e.flashcards_embedding IS NOT NULL 
      THEN 1 - (e.flashcards_embedding <=> query_embedding) 
      ELSE 0 
    END AS similarity
  FROM 
    exams e
  WHERE 
    e.flashcards_embedding IS NOT NULL AND
    (1 - (e.flashcards_embedding <=> query_embedding)) > similarity_threshold
  ORDER BY 
    similarity DESC
  LIMIT match_count;
END;
$$;

-- Function to search courses using vector similarity
CREATE OR REPLACE FUNCTION search_courses(
  query_embedding vector,
  similarity_threshold float DEFAULT 0.5,
  match_count int DEFAULT 3
) 
RETURNS TABLE (
  id uuid,
  title text,
  type text,
  similarity float
)
LANGUAGE plpgsql
AS $$
BEGIN
  RETURN QUERY
  SELECT 
    c.id,
    c.title,
    'course' as type,
    CASE WHEN c.title_embedding IS NOT NULL 
      THEN 1 - (c.title_embedding <=> query_embedding) 
      ELSE 0 
    END AS similarity
  FROM 
    courses c
  WHERE 
    c.title_embedding IS NOT NULL AND
    (1 - (c.title_embedding <=> query_embedding)) > similarity_threshold
  ORDER BY 
    similarity DESC
  LIMIT match_count;
END;
$$;

-- Function to search topics using vector similarity
CREATE OR REPLACE FUNCTION search_topics(
  query_embedding vector,
  similarity_threshold float DEFAULT 0.5,
  match_count int DEFAULT 3
) 
RETURNS TABLE (
  id uuid,
  title text,
  course_id uuid,
  type text,
  similarity float
)
LANGUAGE plpgsql
AS $$
BEGIN
  RETURN QUERY
  SELECT 
    t.id,
    t.title,
    t.course_id,
    'topic' as type,
    CASE WHEN t.title_embedding IS NOT NULL 
      THEN 1 - (t.title_embedding <=> query_embedding) 
      ELSE 0 
    END AS similarity
  FROM 
    topics t
  WHERE 
    t.title_embedding IS NOT NULL AND
    (1 - (t.title_embedding <=> query_embedding)) > similarity_threshold
  ORDER BY 
    similarity DESC
  LIMIT match_count;
END;
$$;`;

    // Create a Blob from the SQL content
    const blob = new Blob([sqlContent], { type: 'text/plain' });
    
    // Create a download link and trigger it
    const link = document.createElement('a');
    link.href = URL.createObjectURL(blob);
    link.download = 'vector_search_functions.sql';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  /**
   * Performs a semantic search using vector embeddings or falls back to a mock search if unavailable
   * @param {string} query - The user's query
   * @returns {Promise<Array>} - The search results
   */
  const performSemanticSearch = async (query) => {
    try {
      setIsGeneratingEmbedding(true);
      console.log('Starting semantic search for query:', query);
      
      // Generate an embedding for the query
      const embeddingResponse = await fetch('/api/generate-embedding', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ text: query }),
      });
      
      if (!embeddingResponse.ok) {
        console.error('Failed to generate embedding, status:', embeddingResponse.status);
        setIsGeneratingEmbedding(false);
        return performMockSearch(query);
      }
      
      const embeddingData = await embeddingResponse.json();
      console.log('Generated embedding successfully');
      
      if (!embeddingData.embedding) {
        console.error('No embedding returned from API');
        setIsGeneratingEmbedding(false);
        return performMockSearch(query);
      }
      
      let lessons = [];
      let exams = [];
      let courses = [];
      let topics = [];
      let hasSearchFunctionError = false;
      
      try {
        // Search for similar lessons
        const lessonsResponse = await supabase.rpc('search_lessons', {
          query_embedding: embeddingData.embedding,
          similarity_threshold: 0.5,
          match_count: 5,
        });
        
        if (lessonsResponse.error) {
          console.error('Error searching lessons:', lessonsResponse.error);
          hasSearchFunctionError = true;
        } else {
          lessons = lessonsResponse.data || [];
          console.log(`Found ${lessons.length} lesson results`);
        }

        // Search for similar exams
        const examsResponse = await supabase.rpc('search_exams', {
          query_embedding: embeddingData.embedding,
          similarity_threshold: 0.5,
          match_count: 3,
        });
        
        if (examsResponse.error) {
          console.error('Error searching exams:', examsResponse.error);
          hasSearchFunctionError = true;
        } else {
          exams = examsResponse.data || [];
          console.log(`Found ${exams.length} exam results`);
        }

        // Search for similar courses
        const coursesResponse = await supabase.rpc('search_courses', {
          query_embedding: embeddingData.embedding,
          similarity_threshold: 0.5,
          match_count: 3,
        });
        
        if (coursesResponse.error) {
          console.error('Error searching courses:', coursesResponse.error);
          hasSearchFunctionError = true;
        } else {
          courses = coursesResponse.data || [];
          console.log(`Found ${courses.length} course results`);
        }

        // Search for similar topics
        const topicsResponse = await supabase.rpc('search_topics', {
          query_embedding: embeddingData.embedding,
          similarity_threshold: 0.5,
          match_count: 3,
        });
        
        if (topicsResponse.error) {
          console.error('Error searching topics:', topicsResponse.error);
          hasSearchFunctionError = true;
        } else {
          topics = topicsResponse.data || [];
          console.log(`Found ${topics.length} topic results`);
        }
      } catch (error) {
        console.error('Exception when searching:', error);
        hasSearchFunctionError = true;
      }
      
      // If all searches failed, use mock search
      if (hasSearchFunctionError && lessons.length === 0 && exams.length === 0 && 
          courses.length === 0 && topics.length === 0) {
        console.log('Vector search functions not available, using mock search');
        setIsGeneratingEmbedding(false);
        
        if (user?.account_type === 'admin') {
          setAdminNotice({
            message: 'Vector search functions are not set up in the database. Using basic keyword search as fallback.',
            action: downloadSQLFile,
            actionText: 'Download SQL file to add search functions',
            type: 'warning'
          });
        }
        
        return performMockSearch(query);
      }
      
      const combinedResults = [
        ...lessons,
        ...exams,
        ...courses.map(course => ({
          ...course,
          content: `Course: ${course.title}`,
          type: 'course'
        })),
        ...topics.map(topic => ({
          ...topic,
          content: `Topic: ${topic.title}`,
          type: 'topic'
        }))
      ];
      
      // Sort by similarity
      const sortedResults = combinedResults.sort((a, b) => {
        const aMaxSim = Math.max(
          a.content_similarity || 0,
          a.summary_similarity || 0,
          a.prestudy_similarity || 0,
          a.similarity || 0
        );
        
        const bMaxSim = Math.max(
          b.content_similarity || 0,
          b.summary_similarity || 0,
          b.prestudy_similarity || 0,
          b.similarity || 0
        );
        
        return bMaxSim - aMaxSim;
      });
      
      console.log(`Found ${sortedResults.length} total related results`);
      
      setIsGeneratingEmbedding(false);
      return sortedResults;
    } catch (error) {
      console.error('Error in semantic search:', error);
      setIsGeneratingEmbedding(false);
      return performMockSearch(query);
    }
  };

  /**
   * Performs a basic keyword search when vector search is unavailable
   * @param {string} query - The user's query
   * @returns {Promise<Array>} - Mock search results
   */
  const performMockSearch = async (query) => {
    console.log('Performing mock keyword search for:', query);
    
    try {
      // Normalize query for basic text search
      const normalizedQuery = query.toLowerCase().trim();
      const queryWords = normalizedQuery.split(/\s+/).filter(word => word.length > 3);
      
      if (queryWords.length === 0) {
        return [];
      }
      
      // Get some lessons to search through
      const { data: lessons } = await supabase
        .from('lessons')
        .select('id, title, content, summary, prestudy')
        .limit(20);
        
      // Get some exams to search through
      const { data: exams } = await supabase
        .from('exams')
        .select('id, title, flashcards')
        .limit(10);

      // Get some courses to search through
      const { data: courses } = await supabase
        .from('courses')
        .select('id, title')
        .limit(10);

      // Get some topics to search through
      const { data: topics } = await supabase
        .from('topics')
        .select('id, title, course_id')
        .limit(10);
      
      // Basic text matching function - calculates percentage of query words found in text
      const calculateSimilarity = (text, queryWords) => {
        if (!text) return 0;
        const normalizedText = text.toLowerCase();
        let matches = 0;
        
        for (const word of queryWords) {
          if (normalizedText.includes(word)) {
            matches++;
          }
        }
        
        return matches / queryWords.length; // 0-1 score
      };
      
      // Convert lessons to search result format
      const lessonResults = (lessons || []).map(lesson => {
        const contentSimilarity = calculateSimilarity(lesson.content, queryWords);
        const summarySimilarity = calculateSimilarity(lesson.summary, queryWords);
        const prestudySimilarity = calculateSimilarity(lesson.prestudy, queryWords);
        
        return {
          id: lesson.id,
          title: lesson.title,
          content: lesson.content,
          summary: lesson.summary,
          prestudy: lesson.prestudy,
          type: 'lesson',
          content_similarity: contentSimilarity,
          summary_similarity: summarySimilarity,
          prestudy_similarity: prestudySimilarity
        };
      }).filter(lesson => 
        lesson.content_similarity > 0.2 || 
        lesson.summary_similarity > 0.2 || 
        lesson.prestudy_similarity > 0.2
      );
      
      // Convert exams to search result format
      const examResults = (exams || []).map(exam => {
        let flashcardsText = '';
        
        // Extract text from flashcards if they exist
        if (exam.flashcards && Array.isArray(exam.flashcards)) {
          flashcardsText = exam.flashcards.map(card => 
            `${card.question || card.front || ''} ${card.answer || card.back || ''}`
          ).join(' ');
        } else if (exam.flashcards) {
          flashcardsText = JSON.stringify(exam.flashcards);
        }
        
        const similarity = calculateSimilarity(flashcardsText, queryWords);
        
        return {
          id: exam.id,
          title: exam.title,
          flashcards: exam.flashcards,
          type: 'exam',
          similarity: similarity
        };
      }).filter(exam => exam.similarity > 0.2);

      // Convert courses to search result format
      const courseResults = (courses || []).map(course => {
        const similarity = calculateSimilarity(course.title, queryWords);
        
        return {
          id: course.id,
          title: course.title,
          content: `Course: ${course.title}`,
          type: 'course',
          similarity: similarity
        };
      }).filter(course => course.similarity > 0.2);

      // Convert topics to search result format
      const topicResults = (topics || []).map(topic => {
        const similarity = calculateSimilarity(topic.title, queryWords);
        
        return {
          id: topic.id,
          title: topic.title,
          content: `Topic: ${topic.title}`,
          course_id: topic.course_id,
          type: 'topic',
          similarity: similarity
        };
      }).filter(topic => topic.similarity > 0.2);
      
      // Combine and sort by highest similarity
      const combinedResults = [
        ...lessonResults,
        ...examResults,
        ...courseResults,
        ...topicResults
      ].sort((a, b) => {
        const aMaxSim = Math.max(
          a.content_similarity || 0,
          a.summary_similarity || 0,
          a.prestudy_similarity || 0,
          a.similarity || 0
        );
        
        const bMaxSim = Math.max(
          b.content_similarity || 0,
          b.summary_similarity || 0,
          b.prestudy_similarity || 0,
          b.similarity || 0
        );
        
        return bMaxSim - aMaxSim;
      });
      
      console.log(`Mock search found ${combinedResults.length} results`);
      return combinedResults.slice(0, 5); // Limit to top 5 results
    } catch (error) {
      console.error('Error in mock search:', error);
      return [];
    }
  };

  /**
   * Enhances an AI response with retrieved context
   * @param {string} query - The user's query
   * @param {Array} searchResults - The retrieved search results
   * @returns {Promise<string>} - The enhanced AI response
   */
  const generateEnhancedResponse = async (query, searchResults) => {
    try {
      console.log(`Generating enhanced response with ${searchResults?.length || 0} search results`);
      
      if (!searchResults || searchResults.length === 0) {
        console.log('No search results available, using direct AI response');
        return await getDirectOrFallbackResponse(query);
      }
      
      // Format the context from search results
      const formattedContext = searchResults.map((result, index) => {
        let contextStr = `SOURCE ${index + 1}: "${result.title || 'Untitled'}" (${result.type})\n`;
        
        // Include most similar content based on embedding match
        if (result.content) {
          contextStr += `CONTENT: ${result.content.substring(0, 800)}\n`;
        }
        
        if (result.summary) {
          contextStr += `SUMMARY: ${result.summary}\n`;
        }
        
        if (result.prestudy) {
          contextStr += `PRESTUDY: ${result.prestudy.substring(0, 400)}\n`;
        }
        
        if (result.flashcards) {
          contextStr += 'FLASHCARDS: ';
          if (Array.isArray(result.flashcards)) {
            const flashcardSample = result.flashcards.slice(0, 3);
            flashcardSample.forEach(card => {
              contextStr += `Q: ${card.question || card.front} A: ${card.answer || card.back}; `;
            });
          } else if (typeof result.flashcards === 'object') {
            contextStr += JSON.stringify(result.flashcards).substring(0, 300);
          }
        }
        
        return contextStr;
      }).join('\n---\n');
      
      console.log('Using the following context for AI response:', 
        formattedContext.substring(0, 100) + '...');
      
      try {
        // Get enhanced response from AI with the context
        const response = await fetch('/api/ai/ai-direct', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({ 
            query,
            context: formattedContext,
            history: messages.slice(-5).map(m => ({ 
              role: m.role, 
              content: m.content 
            })),
            includeLinks: true
          }),
        });
        
        if (!response.ok) {
          console.error(`Failed to get enhanced AI response: ${response.status}`);
          // Fall back to direct response without context
          return await getDirectOrFallbackResponse(query);
        }
        
        const data = await response.json();
        
        if (!data.response) {
          console.warn('No response received from AI endpoint');
          return "I found some information in your notes, but I'm having trouble formulating an answer. Let me know if you'd like to see the sources directly.";
        }
        
        return data.response;
      } catch (error) {
        console.error('Error making request to AI endpoint:', error);
        // Even if the enhanced method fails, try the direct response
        return await getDirectOrFallbackResponse(query);
      }
    } catch (error) {
      console.error('Error generating enhanced response:', error);
      return "I tried to search your notes but encountered an error. Let me answer based on my general knowledge instead.";
    }
  };

  /**
   * Determines if RAG (Retrieval Augmented Generation) should be used
   * @param {string} query - The user's query
   * @returns {boolean} - Whether to use RAG
   */
  const shouldUseRAG = (query) => {
    if (!query) return false;
    
    // Enable RAG more often for testing
    const lowerQuery = query.toLowerCase();
    
    // Explicit search intents
    const searchIntents = [
      'find', 'search', 'look up', 'what do my notes say about', 
      'what did i learn about', 'tell me about', 'how does', 
      'explain', 'what is', 'can you help me understand',
      'according to', 'based on my', 'from my lessons'
    ];
    
    // Check for explicit search intent
    if (searchIntents.some(intent => lowerQuery.includes(intent))) {
      console.log('RAG triggered by explicit search intent:', 
        searchIntents.find(intent => lowerQuery.includes(intent)));
      return true;
    }
    
    // For testing - use RAG more often
    if (lowerQuery.includes('?')) {
      console.log('RAG triggered by question mark');
      return true;
    }
    
    // For longer queries, increase probability
    if (query.length > 30) {
      console.log('RAG triggered by longer query');
      return true;
    }
    
    // Random chance (20%) to use RAG for other queries to help with testing
    if (Math.random() < 0.2) {
      console.log('RAG triggered randomly');
      return true;
    }
    
    return false;
  };

  const handleSend = async (e) => {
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
    setSearchResults([]);
    setShowSearchResults(false);

    try {
      // First analyze intent using our intent analyzer
      const intentResponse = await analyzeUserIntent(userMessage.content);
      console.log('Intent analysis result:', intentResponse);
      
      // Check if this query would benefit from RAG search
      const useRAG = shouldUseRAG(userMessage.content);
      
      // Check if this is a complex query or if the intent analyzer couldn't confidently classify it
      const isComplex = isComplexQuery(userMessage.content) || intentResponse.confidence < 0.4;
      
      if (useRAG) {
        try {
          // Perform semantic search on lessons and exams
          const lessonResults = await performSemanticSearch(userMessage.content);
          
          // Store search results for display
          setSearchResults(lessonResults);
          setShowSearchResults(lessonResults.length > 0);
          
          // Get enhanced response with the retrieved context
          const ragResponse = await generateEnhancedResponse(userMessage.content, lessonResults);
          
          setMessages((prev) => [
            ...prev,
            {
              role: 'assistant',
              content: ragResponse,
              hasSearchResults: lessonResults.length > 0,
              success: true,
              timestamp: new Date(),
            },
          ]);
        } catch (error) {
          console.error('Error in RAG flow:', error);
          // Fall back to direct response if RAG fails
          const fallbackResponse = await getDirectOrFallbackResponse(userMessage.content);
          
          setMessages((prev) => [
            ...prev,
            {
              role: 'assistant',
              content: fallbackResponse,
              success: true,
              timestamp: new Date(),
            },
          ]);
        }
      } else if (isComplex) {
        // Send directly to Anthropic API for complex queries
        const directResponse = await getDirectOrFallbackResponse(userMessage.content);
        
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
        try {
          const response = await fetch('/api/ai/ai-assistant', {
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
        } catch (error) {
          console.error('Error with intent-based handler:', error);
          // Fall back to direct response
          const fallbackResponse = await getDirectOrFallbackResponse(userMessage.content);
          
          setMessages((prev) => [
            ...prev,
            {
              role: 'assistant',
              content: fallbackResponse,
              success: true,
              timestamp: new Date(),
            },
          ]);
        }
      }
    } catch (error) {
      console.error('Error sending message:', error);
      setMessages((prev) => [
        ...prev,
        {
          role: 'assistant',
          content: 'Sorry, there was an error processing your request. Please try again in a moment.',
          success: false,
          timestamp: new Date(),
        },
      ]);
    } finally {
      setIsLoading(false);
    }
  };

  /**
   * Gets a direct response from the AI or falls back to a generic response if the API fails
   * @param {string} query - The user's query
   * @returns {Promise<string>} - The AI response or fallback message
   */
  const getDirectOrFallbackResponse = async (query) => {
    try {
      return await fetchDirectAIResponse(query);
    } catch (error) {
      console.error('Failed to get direct AI response:', error);
      return `I apologize, but I'm currently having trouble connecting to the AI service. 
      
Based on your question, I'd recommend:
1. Check your study materials on this topic
2. Try asking a more specific question 
3. Try again in a few minutes when the service might be restored`;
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
      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), 15000); // 15-second timeout
      
      const response = await fetch('/api/ai/ai-direct', {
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
        signal: controller.signal
      });
      
      clearTimeout(timeoutId);
      
      if (!response.ok) {
        console.error(`Failed to get direct AI response: ${response.status}`);
        throw new Error(`API error: ${response.status}`);
      }
      
      const data = await response.json();
      
      if (!data || !data.response) {
        console.warn('Empty or invalid response from AI endpoint');
        throw new Error('Invalid response format');
      }
      
      return data.response;
    } catch (error) {
      console.error('Error getting direct AI response:', error);
      
      // Check if this was a timeout
      if (error.name === 'AbortError') {
        throw new Error('Request timed out');
      }
      
      // Throw the error so the calling function can handle it
      throw error;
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
    setSearchResults([]);
    setShowSearchResults(false);
    setAdminNotice(null);
  };

  const toggleChat = () => {
    setIsChatOpen((prev) => !prev);
    if (isChatOpen) {
      // If closing the chat, clear admin notices
      setAdminNotice(null);
    }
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

4. Searching Your Notes:
   - "Find my notes about mitochondria"
   - "Search my lessons for information on World War II"
   - "What do my notes say about Newton's laws?"
   - "Find flashcards related to Spanish verbs"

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

  // Toggle search results visibility
  const toggleSearchResults = () => {
    setShowSearchResults(prev => !prev);
  };

  /**
   * Handles keydown events in the input field
   * @param {Event} e - The keydown event
   */
  const handleKeyDown = (e) => {
    // Submit on Enter without Shift key
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSend(e);
    }
  };

  return (
    <div className="fixed bottom-5 right-5 z-50">
      {/* Admin Notice */}
      {adminNotice && (
        <div className={`fixed top-4 right-4 max-w-md p-3 rounded-lg shadow-lg z-50 border ${
          adminNotice.type === 'warning' ? 'bg-yellow-50 border-yellow-300' : 
          adminNotice.type === 'error' ? 'bg-red-50 border-red-300' : 
          'bg-blue-50 border-blue-300'
        }`}>
          <div className="flex justify-between items-start">
            <div className="flex-1 mr-4">
              <p className="text-sm font-medium">
                {adminNotice.message}
              </p>
              {adminNotice.link && (
                <a 
                  href={adminNotice.link} 
                  target="_blank" 
                  rel="noopener noreferrer"
                  className="text-xs mt-1 text-violet-600 hover:underline"
                >
                  {adminNotice.linkText || 'Learn more'}
                </a>
              )}
              {adminNotice.action && (
                <button 
                  onClick={adminNotice.action}
                  className="text-xs mt-1 text-violet-600 hover:underline"
                >
                  {adminNotice.actionText || 'Take action'}
                </button>
              )}
            </div>
            <button 
              onClick={() => setAdminNotice(null)} 
              className="text-gray-400 hover:text-gray-600"
            >
              <span className="sr-only">Close</span>
              <MdOutlineClear />
            </button>
          </div>
        </div>
      )}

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
                onClick={clearChat}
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
                  {/* Show "View Sources" button if message has search results */}
                  {message.role === 'assistant' && message.hasSearchResults && index === messages.length - 1 && (
                    <>
                      <button 
                        onClick={toggleSearchResults}
                        className="text-xs text-violet-600 mt-2 font-medium flex items-center"
                      >
                        {showSearchResults ? 'Hide Sources' : 'View Sources'}
                        <IoIosArrowDown className={`ml-1 transition-transform ${showSearchResults ? 'rotate-180' : ''}`} />
                      </button>
                      
                      {/* Search Results Display - moved outside button */}
                      {showSearchResults && searchResults && searchResults.length > 0 && (
                        <div className="mt-3 p-3 rounded-lg border border-violet-300 bg-violet-50 text-sm">
                          <div className="flex items-center justify-between mb-2">
                            <div className="flex items-center text-violet-800">
                              <FaSearch className="mr-2" />
                              <h3 className="font-medium">Found {searchResults.length} related resources</h3>
                            </div>
                            <button 
                              onClick={toggleSearchResults}
                              className="text-xs text-violet-600 hover:text-violet-800"
                              title="Close"
                            >
                              <MdOutlineClear />
                            </button>
                          </div>
                          <div className="flex flex-col gap-2 max-h-[300px] overflow-y-auto pr-1">
                            {searchResults.map((result, index) => (
                              <div key={`${result.id}-${index}`} 
                                className="p-2 rounded bg-white border border-violet-200 hover:shadow-md transition-shadow">
                                <div className="flex justify-between items-start">
                                  <div className="font-medium text-violet-700">
                                    {result.title || 'Untitled'} 
                                    <span className="ml-1 px-1.5 py-0.5 text-xs bg-violet-100 rounded-full text-violet-700">
                                      {result.type}
                                    </span>
                                  </div>
                                  <div className="text-xs text-gray-500">
                                    #{index + 1}
                                  </div>
                                </div>

                                {/* Similarity Scores 
                                <div className="grid grid-cols-3 gap-2 my-1.5 text-xs">
                                  {result.content_similarity !== undefined && (
                                    <div className="flex flex-col">
                                      <div className="flex justify-between mb-0.5">
                                        <span>Content</span>
                                        <span>{Math.round((result.content_similarity || 0) * 100)}%</span>
                                      </div>
                                      <div className="w-full bg-gray-200 rounded-full h-1.5">
                                        <div 
                                          className="bg-violet-500 h-1.5 rounded-full" 
                                          style={{ width: `${Math.round((result.content_similarity || 0) * 100)}%` }} 
                                        />
                                      </div>
                                    </div>
                                  )}
                                  
                                  {result.summary_similarity !== undefined && (
                                    <div className="flex flex-col">
                                      <div className="flex justify-between mb-0.5">
                                        <span>Summary</span>
                                        <span>{Math.round((result.summary_similarity || 0) * 100)}%</span>
                                      </div>
                                      <div className="w-full bg-gray-200 rounded-full h-1.5">
                                        <div 
                                          className="bg-green-500 h-1.5 rounded-full" 
                                          style={{ width: `${Math.round((result.summary_similarity || 0) * 100)}%` }} 
                                        />
                                      </div>
                                    </div>
                                  )}
                                  
                                  {result.prestudy_similarity !== undefined && (
                                    <div className="flex flex-col">
                                      <div className="flex justify-between mb-0.5">
                                        <span>Prestudy</span>
                                        <span>{Math.round((result.prestudy_similarity || 0) * 100)}%</span>
                                      </div>
                                      <div className="w-full bg-gray-200 rounded-full h-1.5">
                                        <div 
                                          className="bg-blue-500 h-1.5 rounded-full" 
                                          style={{ width: `${Math.round((result.prestudy_similarity || 0) * 100)}%` }} 
                                        />
                                      </div>
                                    </div>
                                  )}

                                  {result.similarity !== undefined && (
                                    <div className="flex flex-col">
                                      <div className="flex justify-between mb-0.5">
                                        <span>Match</span>
                                        <span>{Math.round((result.similarity || 0) * 100)}%</span>
                                      </div>
                                      <div className="w-full bg-gray-200 rounded-full h-1.5">
                                        <div 
                                          className="bg-amber-500 h-1.5 rounded-full" 
                                          style={{ width: `${Math.round((result.similarity || 0) * 100)}%` }} 
                                        />
                                      </div>
                                    </div>
                                  )}
                                </div>*/}
                                
                                {/* Content Snippet */}
                                {result.content && (
                                  <div className="mt-1 text-xs text-gray-600 line-clamp-2">
                                    {result.content.substring(0, 100)}...
                                  </div>
                                )}
                              </div>
                            ))}
                          </div>
                        </div>
                      )}
                    </>
                  )}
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
          <form onSubmit={handleSend} className="border-t border-gray-200 p-3 bg-white">
            <div className="flex items-end w-full mt-4 relative">
              <div className="flex-grow">
                <textarea
                  ref={inputRef}
                  className={`w-full border ${isGeneratingEmbedding ? 'border-violet-300 bg-violet-50' : 'border-gray-300'} 
                    rounded-lg p-3 pr-12 resize-none focus:outline-none focus:ring-2 focus:ring-violet-500`}
                  placeholder={"Ask something..."}
                  value={input}
                  onChange={(e) => setInput(e.target.value)}
                  onKeyDown={handleKeyDown}
                  rows={Math.min(4, Math.max(1, input.split('\n').length))}
                  disabled={isLoading || isGeneratingEmbedding}
                />
                {isGeneratingEmbedding && (
                  <div className="absolute right-14 bottom-3 text-violet-500 animate-pulse">
                    <FaSearch />
                  </div>
                )}
              </div>
              <button
                className={`ml-2 p-3 rounded-lg ${
                  isLoading || !input.trim() || isGeneratingEmbedding
                    ? 'bg-gray-300 cursor-not-allowed'
                    : 'bg-violet-600 hover:bg-violet-700'
                } text-white transition-colors duration-200`}
                onClick={handleSend}
                disabled={isLoading || !input.trim() || isGeneratingEmbedding}
              >
                {isLoading ? <FaSpinner className="animate-spin" /> : <FaPaperPlane />}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};

export default AssistantChat; 