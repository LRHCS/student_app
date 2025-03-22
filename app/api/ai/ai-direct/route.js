import { NextResponse } from 'next/server';
import { createRouteHandlerClient } from '@supabase/auth-helpers-nextjs';
import { cookies } from 'next/headers';

/**
 * Direct AI response endpoint for complex or conversational queries
 */
export async function POST(request) {
  try {
    // Check authentication
    const cookieStore = cookies();
    const supabase = createRouteHandlerClient({ cookies: () => cookieStore });
    const { data: { session } } = await supabase.auth.getSession();
    
    if (!session) {
      return NextResponse.json(
        { error: 'Unauthorized - Please log in to use the AI assistant.' },
        { status: 401 }
      );
    }

    // Parse request
    const { query, history } = await request.json();
    
    if (!query || typeof query !== 'string') {
      return NextResponse.json(
        { error: 'Missing or invalid query. Please provide a valid text query.' },
        { status: 400 }
      );
    }

    // Generate response from Anthropic API
    const response = await fetchAnthropicResponse(query, history);
    
    // Return the response
    return NextResponse.json({ response });
  } catch (error) {
    console.error('Direct AI response error:', error);
    return NextResponse.json(
      { error: `An error occurred: ${error.message}` },
      { status: 500 }
    );
  }
}

/**
 * Fetch a response from Anthropic's Claude AI
 * @param {string} query - The user's query
 * @param {Array} history - Previous conversation history
 * @returns {Promise<string>} - The AI response
 */
async function fetchAnthropicResponse(query, history = []) {
  try {
    // Format conversation history for Anthropic API
    const messages = [
      ...history.map(msg => ({
        role: msg.role === 'assistant' ? 'assistant' : 'user',
        content: msg.content
      })),
      { role: 'user', content: query }
    ];
    
    // Only include the last 10 messages maximum
    const limitedMessages = messages.slice(-10);
    
    // Call Anthropic API
    const response = await fetch('https://api.anthropic.com/v1/messages', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-api-key': process.env.NEXT_PUBLIC_ANTHROPIC_API_KEY,
        'anthropic-version': '2023-06-01'
      },
      body: JSON.stringify({
        model: 'claude-3-5-haiku-20241022',
        max_tokens: 1000,
        messages: limitedMessages,
        system: `You are an AI study assistant that helps students with learning and education. 
        You can help with managing courses, topics, lessons, assignments, and exams, and you can generate 
        mind maps, study materials, practice questions, and summaries. Be helpful, clear, and concise in your responses.
        Focus specifically on the educational context and avoid discussing unrelated topics.`,
        temperature: 0.7
      })
    });

    const data = await response.json();
    
    if (!response.ok) {
      console.error('Error from Anthropic API:', data);
      throw new Error(data.error?.message || 'Failed to get AI response');
    }
    
    return data.content[0].text;
  } catch (error) {
    console.error('Anthropic API error:', error);
    throw error;
  }
} 