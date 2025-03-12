import { createRouteHandlerClient } from '@supabase/auth-helpers-nextjs';
import { cookies } from 'next/headers';
import Anthropic from "@anthropic-ai/sdk";
import { NextResponse } from 'next/server';

// Debug info for environment variables (without exposing values)
console.log('API Environment check:', {
  supabaseUrl: !!process.env.NEXT_PUBLIC_SUPABASE_URL,
  supabaseKey: !!process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY,
  anthropicKey: !!process.env.NEXT_PUBLIC_ANTHROPIC_API_KEY
});

export async function POST(request) {
  try {
    const cookieStore = cookies();
    const supabase = createRouteHandlerClient({ cookies: () => cookieStore });
    
    // Check if user is authenticated
    const { data: { session } } = await supabase.auth.getSession();
    if (!session) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    // Check for Anthropic API key
    if (!process.env.NEXT_PUBLIC_ANTHROPIC_API_KEY) {
      return NextResponse.json(
        { error: "AI service configuration error. Please check server configuration." },
        { status: 500 }
      );
    }
    
    // Parse request body
    const { lessonId } = await request.json();
    
    if (!lessonId) {
      return NextResponse.json({ error: 'Lesson ID is required' }, { status: 400 });
    }

    // Fetch lesson content from Supabase
    const { data, error } = await supabase
      .from("lessons")
      .select("content")
      .eq("id", lessonId)
      .single();
    
    if (error) {
      return NextResponse.json(
        { error: "Database error: " + error.message },
        { status: 500 }
      );
    }

    const content = data?.content;
    if (!content) {
      return NextResponse.json(
        { error: "No content found for this lesson" },
        { status: 404 }
      );
    }

    // Initialize Claude API client
    let anthropic;
    try {
      anthropic = new Anthropic({
        apiKey: process.env.NEXT_PUBLIC_ANTHROPIC_API_KEY,
      });
    } catch (err) {
      return NextResponse.json(
        { error: "Failed to initialize AI service: " + err.message },
        { status: 500 }
      );
    }
    
    // Generate summary using Claude API
    let summary;
    try {
      const msg = await anthropic.messages.create({
        model: "claude-3-5-haiku-20241022",
        max_tokens: 150,
        temperature: 0.7,
        messages: [
          { 
            role: "user", 
            content: `You are tasked with creating a concise and engaging summary of a student's note using the Feynman Technique. The Feynman Technique involves explaining a concept in simple terms as if teaching it to someone else, which helps to identify gaps in understanding and reinforce learning.

Here is the student's note:

<student_note>
${content}
</student_note>

To create the summary:
1. Read the student's note carefully.
2. Identify the main concept or idea being discussed.
3. Imagine you are explaining this concept to someone who has no prior knowledge of the subject.
4. Use simple language and avoid jargon or complex terms.
5. Focus on the core ideas and their relationships.
6. If possible, use an analogy or real-world example to illustrate the concept.
7. The Language should be the same as the student's note

Your summary should be 2-3 sentences long and capture the essence of the note in an engaging and easy-to-understand manner. Aim to make the concept accessible to a general audience while maintaining accuracy.
only return the summary, no other text or comments`
          }
        ]
      });
      
      summary = msg.content[0].text;
    } catch (err) {
      return NextResponse.json(
        { error: "AI summary generation failed: " + err.message },
        { status: 500 }
      );
    }

    // Return the summary
    return NextResponse.json({ success: true, summary });
    
  } catch (error) {
    console.error("Unhandled error in noteSummary API:", error);
    return NextResponse.json(
      { error: "Server error: " + (error.message || "Unknown error") },
      { status: 500 }
    );
  }
}
