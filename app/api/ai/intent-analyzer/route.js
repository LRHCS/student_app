import { NextResponse } from 'next/server';
import { INTENT_TYPES } from '../../../ai-assistant/lib/intentUtils';

export async function POST(request) {
  try {
    // Extract the user input from the request
    const { userInput } = await request.json();
    
    if (!userInput || typeof userInput !== 'string') {
      return NextResponse.json(
        { error: 'Invalid input. Please provide a valid userInput string.' },
        { status: 400 }
      );
    }
    
    // Get the API key from environment variables
    const apiKey = process.env.NEXT_PUBLIC_ANTHROPIC_API_KEY || process.env.NEXT_PUBLIC_ANTHROPIC_API_KEY;
    
    if (!apiKey) {
      console.error('No Anthropic API key found in environment variables');
      return NextResponse.json(
        { error: 'API key not configured' },
        { status: 500 }
      );
    }
    
    // Create the prompt for Claude
    const prompt = generatePrompt(userInput);
    
    // Make the request to Anthropic
    const response = await fetch('https://api.anthropic.com/v1/messages', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-api-key': apiKey,
        'anthropic-version': '2023-06-01'
      },
      body: JSON.stringify({
        model: 'claude-3-5-haiku-20241022',
        max_tokens: 1000,
        messages: [{ role: 'user', content: prompt }],
        temperature: 0.1,
        system: "You are an expert at identifying intents and extracting parameters from user queries. Always respond with valid JSON."
      })
    });
    
    if (!response.ok) {
      const errorText = await response.text();
      console.error('Error from Anthropic API:', errorText);
      return NextResponse.json(
        { error: `API request failed with status ${response.status}` },
        { status: response.status }
      );
    }
    
    const data = await response.json();
    
    if (!data.content || !data.content[0] || !data.content[0].text) {
      console.error('Unexpected response structure from Anthropic API:', JSON.stringify(data));
      return NextResponse.json(
        { error: 'Unexpected response structure from Anthropic API' },
        { status: 500 }
      );
    }
    
    // Parse the response
    const result = parseAIResponse(data.content[0].text);
    
    // Return the result
    return NextResponse.json(result);
    
  } catch (error) {
    console.error('Intent analysis API error:', error);
    return NextResponse.json(
      { 
        error: error.message || 'An unexpected error occurred',
        intent: INTENT_TYPES.UNKNOWN,
        params: {},
        confidence: 0.1
      },
      { status: 500 }
    );
  }
}

function generatePrompt(userInput) {
  return `You are an AI assistant analyzing user input for a study app.

User Message: "${userInput}"

Your task:
1. Check if the user input is a question that can be answered by a RAG, prioritize this.
2. Identify the intent (e.g., create, update, generate, RAG).
3. Determine the entity (e.g., topic, course, exam).
4. Extract relevant details (names, titles, IDs, dates).
5. Handle synonyms, typos, and variations.
6. Support complex requests.
7. If uncertain, rank top 2 possible intents with confidence scores.

Respond strictly in this JSON format without any additional text or explanations:
{
  "intent": "one of the intent types listed below",
  "params": { /* Extracted parameters like courseTitle, topicTitle, lessonTitle, date, etc. */ },
  "confidence": 0.0 to 1.0,
  "alternatives": [
    { "intent": "another likely intent", "confidence": 0.0 to 1.0 }
  ]
}

Available Intent Types:
${Object.values(INTENT_TYPES).join(', ')}

Examples:
For "create a new course titled Math 101":
{
  "intent": "create_course",
  "params": {
    "title": "Math 101"
  },
  "confidence": 0.95,
  "alternatives": []
}

For "delete the topic Basketball in EF Sport":
{
  "intent": "delete_topic",
  "params": {
    "topicTitle": "Basketball",
    "courseTitle": "EF Sport"
  },
  "confidence": 0.97,
  "alternatives": []
}`;
}

function parseAIResponse(aiResponse) {
  try {
    // More robust JSON extraction
    let jsonString = aiResponse;
    
    // If there's text before or after the JSON, extract just the JSON part
    const jsonStartIndex = aiResponse.indexOf('{');
    const jsonEndIndex = aiResponse.lastIndexOf('}');
    
    if (jsonStartIndex >= 0 && jsonEndIndex >= 0) {
      jsonString = aiResponse.substring(jsonStartIndex, jsonEndIndex + 1);
    }
    
    // Remove any markdown code block formatting
    jsonString = jsonString.replace(/```json\s*/g, '').replace(/```\s*/g, '');
    
    const result = JSON.parse(jsonString);
    
    // Validate the response structure
    if (!result.intent) {
      console.error('Missing intent in AI response');
      return { intent: INTENT_TYPES.UNKNOWN, params: {}, confidence: 0.1 };
    }
    
    if (!result.params) {
      result.params = {};
    }
    
    if (result.confidence === undefined) {
      result.confidence = 0.5;
    }
    
    if (!Object.values(INTENT_TYPES).includes(result.intent)) {
      console.warn(`Received invalid intent: ${result.intent}, defaulting to UNKNOWN`);
      result.intent = INTENT_TYPES.UNKNOWN;
      result.confidence = 0.1;
    }
    
    return result;
  } catch (error) {
    console.error('Error parsing AI response:', error, 'Raw response:', aiResponse);
    return { intent: INTENT_TYPES.UNKNOWN, params: {}, confidence: 0.1 };
  }
} 