import { Anthropic } from '@anthropic-ai/sdk';
import { NextResponse } from 'next/server';

export async function POST(request) {
  try {
    const { sentence, word, language = 'german' } = await request.json();
    const anthropic = new Anthropic({
      apiKey: process.env.NEXT_PUBLIC_ANTHROPIC_API_KEY,
    });
    
    if (!process.env.NEXT_PUBLIC_ANTHROPIC_API_KEY) {
      console.error('ANTHROPIC_API_KEY is missing in environment variables');
      return NextResponse.json({ 
        error: 'Server configuration error: API key missing' 
      }, { status: 500 });
    }

    if (!sentence || !word) {
      return NextResponse.json(
        { error: 'Missing required parameters' },
        { status: 400 }
      );
    }

    // Construct the system prompt for Claude
    const systemPrompt = `You are a helpful language learning assistant. Analyze sentences for grammatical correctness, proper use of vocabulary, and natural flow. Provide feedback in a friendly, encouraging tone. Focus specifically on how well the word is used in context.
      
    Format your response as JSON with these fields:
    - feedback: A helpful comment about the sentence construction
    - corrections: Any grammatical corrections needed
    - score: A number from 0 to 1 indicating quality (0 = incorrect, 1 = perfect)
    - improved: An improved version of the sentence if the score is less than 0.8
    
    The user  should use the word "${word}": "${sentence}"
    
    Respond with properly formatted JSON only.`;

    // Generate response using Claude
    const response = await anthropic.messages.create({
      model: "claude-3-5-haiku-20241022",
      max_tokens: 500,
      temperature: 0.5,
      messages: [{ role: "user", content: systemPrompt }],
    });

    // Extract just the text content from the response
    const responseText = response.content[0].text;
    
    // Parse the JSON response
    const result = JSON.parse(responseText);

    return NextResponse.json({ 
      feedback: result.feedback,
      corrections: result.corrections,
      score: result.score,
      improved: result.improved || null
    }, {
      status: 200
    });

  } catch (error) {
    console.error('Error in sentence analysis route:', error);
    return NextResponse.json({ 
      error: 'Failed to analyze sentence' 
    }, { 
      status: 500 
    });
  }
}