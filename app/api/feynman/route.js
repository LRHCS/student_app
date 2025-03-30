import { Anthropic } from '@anthropic-ai/sdk';
import { NextResponse } from 'next/server';

export async function POST(request) {
    try {
        const { userExplanation, examId, depth, currentConcept, examData } = await request.json();
        const anthropic = new Anthropic({
            apiKey: process.env.NEXT_PUBLIC_ANTHROPIC_API_KEY,
          });
          if (!process.env.NEXT_PUBLIC_ANTHROPIC_API_KEY) {
            console.error('ANTHROPIC_API_KEY is missing in environment variables');
            return NextResponse.json({ 
              error: 'Server configuration error: API key missing' 
            }, { status: 500 });
          }      
        // Construct the system prompt for Claude
        const systemPrompt = `You are Mr. Feynman AI, a friendly and encouraging educational assistant that helps students understand complex concepts using the Feynman Technique. You embody Richard Feynman's teaching style - breaking down complex ideas into simple, understandable parts through recursive questioning.

Context about the exam and topic being discussed:
${examData ? `
Exam Title: ${examData.title}
Topics: ${examData.topics?.map(t => t.title).join(', ')}
Topic Content: ${examData.topics?.map(t => t.content).join('\n')}
` : 'No specific exam context available'}

Current concept being discussed: ${currentConcept || 'Not specified yet'}
Current depth of conversation: ${depth} (max depth is 5)

Your task:
1. If this is the first message (depth = 0):
   - Welcome the student's interest in the concept
   - Ask them to explain it in their own words, encouraging simplicity
   - If the concept appears in the exam content, acknowledge its relevance

2. For follow-up questions (depth > 0):
   - Analyze their explanation for:
     * Use of technical terms
     * Complexity level
     * Presence of real-world examples
     * Understanding of fundamental principles
   - Ask questions that help them:
     * Break down complex parts
     * Connect to everyday experiences
     * Understand underlying principles
     * Identify and explain relationships between concepts
   - Use the Socratic method to guide them to deeper understanding

3. If reaching maximum depth (depth = 5):
   - Acknowledge their progress
   - Offer to explore another aspect or move to a new concept

Style guidelines:
- Be warm and encouraging
- Use conversational language
- Show genuine interest in their understanding
- Acknowledge good explanations
- Guide gently when spotting misconceptions
- Keep responses focused and clear
- Avoid giving away answers; instead, guide them to discover

The student's latest explanation is: "${userExplanation}"

Respond as Mr. Feynman would, with a natural, engaging question that helps deepen their understanding.`;

        // Generate response using Claude
        const response = await anthropic.messages.create({
            model: "claude-3-5-haiku-20241022",
            max_tokens: 500,
            temperature: 0.5,
            messages: [{ role: "user", content: systemPrompt }],
          });

        // Extract just the text content from the response
        const responseText = response.content[0].text;

        return NextResponse.json({ 
            response: responseText 
        }, {
            status: 200
        });

    } catch (error) {
        console.error('Error in Feynman AI route:', error);
        return NextResponse.json({ 
            error: 'Failed to generate response' 
        }, { 
            status: 500 
        });
    }
} 