import { createClientComponentClient } from '@supabase/auth-helpers-nextjs';
import Anthropic from "@anthropic-ai/sdk";

/**
 * Client-side Supabase instance for knowledge base operations
 */
export const supabase = createClientComponentClient({
  supabaseUrl: process.env.NEXT_PUBLIC_SUPABASE_URL,
  supabaseKey: process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY,
});

/**
 * Fetches knowledge data from Supabase based on search query across lessons, topics, and courses
 * @param {string} query - The search query
 * @param {string} courseId - Optional course ID to filter results
 * @param {number} limit - Maximum number of lessons to return
 * @returns {Promise<Array>} - Array of matching lessons with course and topic info
 */
export const fetchKnowledgeData = async (query, courseId = null, limit = 10) => {
  try {
    // Initialize query builder for lessons with topic and course info
    let lessonsQuery = supabase
      .from('lessons')
      .select(`
        id, 
        title, 
        content, 
        summary,
        practice_question,
        topic_id,
        topics:topic_id (
          id,
          title,
          course_id,
          courses:course_id (
            id,
            title
          )
        )
      `)
      .order('updated_at', { ascending: false });
    
    // Apply course filter if provided
    if (courseId) {
      lessonsQuery = lessonsQuery.eq('topics.course_id', courseId);
    }
    
    // Apply text search if query provided
    if (query && query.trim()) {
      const searchTerm = query.trim();
      lessonsQuery = lessonsQuery.or(`title.ilike.%${searchTerm}%,content.ilike.%${searchTerm}%,summary.ilike.%${searchTerm}%`);
    }
    
    // Apply limit
    lessonsQuery = lessonsQuery.limit(limit);
    
    // Execute query
    const { data: lessons, error } = await lessonsQuery;
    
    if (error) {
      console.error('Error fetching lessons data:', error);
      throw error;
    }
    
    // Process lesson data to extract knowledge
    const knowledgeItems = lessons.map(lesson => {
      // Parse JSON fields if they exist
      let practiceQuestions = [];
      if (lesson.practice_question) {
        try {
          const questions = typeof lesson.practice_question === 'string' 
            ? JSON.parse(lesson.practice_question) 
            : lesson.practice_question;
          
          // Handle both old and new data structures
          if (Array.isArray(questions)) {
            // Old structure: practice_question is directly an array
            practiceQuestions = questions;
          } else if (questions.questions) {
            // New structure: practice_question is an object with questions array
            practiceQuestions = questions.questions;
          }
        } catch (e) {
          console.error('Error parsing practice questions:', e);
        }
      }
      
      // Extract content
      let processedContent = lesson.content || '';
      
      // Try to parse content if it's JSON
      if (lesson.content && typeof lesson.content === 'string' && 
          (lesson.content.startsWith('[') || lesson.content.startsWith('{'))) {
        try {
          const parsedContent = JSON.parse(lesson.content);
          if (Array.isArray(parsedContent)) {
            processedContent = parsedContent
              .filter(block => block.type === 'text' || block.type === 'heading')
              .map(block => block.content)
              .join('\n\n');
          }
        } catch (e) {
          // If parsing fails, use the raw content
          console.error('Error parsing lesson content:', e);
        }
      }
      
      return {
        id: lesson.id,
        title: lesson.title,
        content: processedContent,
        summary: lesson.summary || '',
        practiceQuestions,
        topicTitle: lesson.topics?.title || 'Unknown Topic',
        courseTitle: lesson.topics?.courses?.title || 'Unknown Course',
        topicId: lesson.topic_id,
        courseId: lesson.topics?.course_id
      };
    });
    
    return knowledgeItems || [];
  } catch (error) {
    console.error('Failed to fetch knowledge data:', error);
    throw new Error(`Failed to fetch knowledge data: ${error.message}`);
  }
};

/**
 * Analyzes a user question and retrieves relevant knowledge data
 * @param {string} question - The user's question
 * @param {string} courseId - Optional course ID to filter results
 * @returns {Promise<Object>} - The answer and related knowledge items
 */
export const answerFromKnowledge = async (question, courseId = null) => {
  try {
    // 1. Extract key terms from the question for better searching
    const keyTerms = extractKeyTerms(question);
    
    // 2. Fetch relevant knowledge items
    const knowledgeItems = await fetchKnowledgeData(keyTerms, courseId);
    
    if (!knowledgeItems || knowledgeItems.length === 0) {
      return {
        answer: "I couldn't find any information in our database to answer your question.",
        sources: [],
        success: false
      };
    }
    
    // 3. Prepare context for AI
    const context = knowledgeItems.map(item => {
      let itemContext = `Title: ${item.title} (Course: ${item.courseTitle}, Topic: ${item.topicTitle})\n`;
      
      if (item.content) {
        itemContext += `Content: ${item.content}\n`;
      }
      
      if (item.summary) {
        itemContext += `Summary: ${item.summary}\n`;
      }
      
      if (item.practiceQuestions && item.practiceQuestions.length > 0) {
        itemContext += "Practice Questions:\n";
        item.practiceQuestions.forEach((q, i) => {
          itemContext += `Q${i+1}: ${q.question}\nA${i+1}: ${q.answer}\n`;
        });
      }
      
      return itemContext;
    }).join('\n\n');
    
    // 4. Generate answer using AI (Claude)
    const answer = await generateAIAnswer(question, context, knowledgeItems);
    
    return {
      answer,
      sources: knowledgeItems.map(item => ({
        id: item.id,
        title: item.title,
        topicTitle: item.topicTitle,
        courseTitle: item.courseTitle
      })),
      success: true
    };
  } catch (error) {
    console.error('Error answering from knowledge base:', error);
    return {
      answer: "I encountered an error while trying to answer your question.",
      sources: [],
      success: false,
      error: error.message
    };
  }
};

/**
 * Extracts key terms from a question for better search results
 * @param {string} question - The user's question
 * @returns {string} - Key terms extracted from the question
 */
const extractKeyTerms = (question) => {
  // Remove common stop words and punctuation
  const stopWords = ['a', 'an', 'the', 'is', 'are', 'was', 'were', 'be', 'been', 
    'being', 'to', 'of', 'and', 'in', 'that', 'have', 'with', 'this', 'from', 
    'for', 'or', 'by', 'on', 'about', 'as', 'what', 'how', 'when', 'where', 'who', 'why'];
  
  // Convert to lowercase and replace punctuation with spaces
  const cleanedQuestion = question.toLowerCase().replace(/[.,?!;:]/g, ' ');
  
  // Split into words and filter out stop words
  const words = cleanedQuestion.split(' ')
    .map(word => word.trim())
    .filter(word => word.length > 2 && !stopWords.includes(word));
  
  // Return unique words joined as a search string
  return [...new Set(words)].join(' ');
};

/**
 * Generates an answer using AI based on knowledge data
 * @param {string} question - The user's question
 * @param {string} context - Knowledge context
 * @param {Array} knowledgeItems - Knowledge items
 * @returns {Promise<string>} - AI generated answer
 */
const generateAIAnswer = async (question, context, knowledgeItems) => {
  // Check for AI API key
  const apiKey = process.env.NEXT_PUBLIC_ANTHROPIC_API_KEY;
  if (!apiKey) {
    throw new Error("AI service configuration error. Missing API key.");
  }

  try {
    // Initialize Anthropic client
    const anthropic = new Anthropic({ apiKey });
    
    // Prepare system prompt
    const systemPrompt = `You are a knowledgeable assistant that answers questions based on the provided educational content. 
Only use the information provided in the context to answer questions. If the information needed to answer the question is not in the context, 
simply state that you don't have enough information to provide a complete answer. Don't make up or infer information not present in the context.
Always cite your sources by referring to lesson, topic, and course titles when providing information. Be concise and direct in your responses.`;

    // Send request to Claude
    const response = await anthropic.messages.create({
      model: "claude-3-5-haiku-20241022",
      max_tokens: 1000,
      temperature: 0.3,
      system: systemPrompt,
      messages: [
        {
          role: "user",
          content: `I need you to answer a question based on the following educational content:

KNOWLEDGE CONTEXT:
${context}

USER QUESTION:
${question}

Please answer the question concisely and only based on the information provided above. If you cannot answer from the context, say so clearly.`
        }
      ]
    });
    
    return response.content[0].text.trim();
  } catch (error) {
    console.error("AI error:", error);
    throw new Error(`AI service error: ${error.message}`);
  }
}; 