import { createRouteHandlerClient } from '@supabase/auth-helpers-nextjs';
import { cookies } from 'next/headers';
import Anthropic from "@anthropic-ai/sdk";
import { NextResponse } from 'next/server';

// Debug info for environment variables (without exposing values)
console.log('Prestudy API Environment check:', {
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

    // Fetch user profile to get basic info
    const { data: userProfile, error: profileError } = await supabase
      .from("profiles")
      .select("user_basic_info")
      .eq("id", session.user.id)
      .single();

    if (profileError) {
      console.warn("Could not fetch user profile:", profileError);
    }

    // Get user basic info or empty object if not found
    const userBasicInfo = userProfile?.user_basic_info || {};

    // Check for Anthropic API key
    if (!process.env.NEXT_PUBLIC_ANTHROPIC_API_KEY) {
      console.log('No Anthropic API key found, using fallback content');
      return generateFallbackResponse();
    }
    
    // Parse request body
    const { lessonId, title, principles, topicTitle, courseTitle } = await request.json();
    
    console.log('Prestudy request received:', { 
      lessonId, 
      title: title || '[not provided]', 
      topicTitle: topicTitle || '[not provided]', 
      courseTitle: courseTitle || '[not provided]'
    });
    
    if (!lessonId) {
      console.error('Lesson ID is missing in request');
      return NextResponse.json({ error: 'Lesson ID is required' }, { status: 400 });
    }

    // Use default values in case some are undefined
    const noteTitle = title || 'Unnamed Note';
    const noteTopic = topicTitle || 'General Topic';
    const noteCourse = courseTitle || 'General Course';
    
    // Initialize Claude API client
    let anthropic;
    try {
      anthropic = new Anthropic({
        apiKey: process.env.NEXT_PUBLIC_ANTHROPIC_API_KEY,
      });
    } catch (err) {
      console.error("Failed to initialize Anthropic:", err);
      return generateFallbackResponse();
    }
    
    // Generate prestudy content using Claude API
    try {
      // Create the prompt for Claude with the principle guidelines
      const principlesText = principles 
        ? principles.map(p => `- ${p}`).join('\n') 
        : `- Focus on the easy stuff that builds a foundation\n- Get familiar with new terminology without memorization\n- Go wide to see the big picture across connected topics`;
      
      // Create a user info section
      const userInfoSection = userBasicInfo && Object.keys(userBasicInfo).length > 0
        ? `
Student Information:
- Grade/Level: ${userBasicInfo.grade || 'Not specified'}
- Major/Field: ${userBasicInfo.major || 'Not specified'}
- Country: ${userBasicInfo.country || 'Not specified'}
- Language: ${userBasicInfo.language || 'Not specified'}
- Educational Program: ${userBasicInfo.educationProgram || 'Not specified'}

Please tailor the prestudy guide to be appropriate for this student's educational level and background.
`
        : '';
      
      const messageContent = [
        { 
          type: "text", 
          text: `You are an expert educational assistant tasked with creating a prestudy guide for a student.

The topic is: "${noteTitle}" (part of topic "${noteTopic}" in course "${noteCourse}")

${userInfoSection}
Follow these prestudy principles:
${principlesText}

The prestudy should prepare someone to learn this topic by providing:
1. A broad overview that connects to previous knowledge (1-2 sentences)
2. Key foundational concepts they should understand first (including relevant equations if applicable)
3. Terminology with brief, simple definitions (3-5 key terms)
4. A simple real-world example that illustrates the concept (if applicable)

Keep it concise, practical, and focused on preparation rather than teaching the topic itself.
The language should be simple and easy to understand, using the same language as the topic.
If the student's preferred language is specified, consider that language preference when appropriate.
Maximum length: 150 words.

Format the response with markdown headings and bullet points.` 
        }
      ];

      const msg = await anthropic.messages.create({
        model: "claude-3-5-haiku-20241022",
        max_tokens: 400,
        temperature: 0.7,
        messages: [{ role: "user", content: messageContent }]
      });
      
      const prestudy = msg.content[0].text;
      return NextResponse.json({ success: true, prestudy });
      
    } catch (err) {
      console.error("Anthropic API error:", err);
      return generateFallbackResponse(noteTitle, noteTopic, noteCourse);
    }
    
  } catch (error) {
    console.error("Unhandled error in generate-prestudy API:", error);
    return generateFallbackResponse();
  }
}

// Fallback function if the AI service is unavailable
function generateFallbackResponse(title = 'this topic', topic = 'General Topic', course = 'General Course') {
  const prestudy = `# Prestudy Guide for "${title}"
Topic: ${topic}
Course: ${course}

## Key Foundational Concepts:
- Familiarize yourself with the basic terminology related to this topic
- Review fundamental principles that might be connected to this subject
- Look for everyday examples that demonstrate key ideas

## Approach Tips:
- Focus on understanding the easy, foundational concepts first
- Don't try to memorize everything - aim for familiarity with terms
- Try to see the big picture and how different ideas connect

Remember: The goal of prestudy is not to fully understand everything, but to prepare your mind for learning by creating mental hooks for new information to attach to.`;

  return NextResponse.json({ 
    success: true,
    prestudy,
    fallback: true
  }, { status: 200 });
} 