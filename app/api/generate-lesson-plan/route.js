import { NextResponse } from 'next/server';
import { createRouteHandlerClient } from '@supabase/auth-helpers-nextjs';
import { cookies } from 'next/headers';
import Anthropic from '@anthropic-ai/sdk';

export async function POST(request) {
  try {
    // Using route handler client with cookies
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
    const userBasicInfo = userProfile?.user_basic_info || {};

    // Log request information
    console.log(`Generating lesson plan. Request from user: ${session.user.id}`);

    // Get request data
    const { 
      topic, 
      subject,
      level = 'intermediate', // beginner, intermediate, advanced
      numberOfLessons = 5,
      additionalInstructions = '',
    } = await request.json();

    // Validate required fields
    if (!topic) {
      return NextResponse.json({ error: 'Topic is required' }, { status: 400 });
    }

    // Initialize Anthropic client
    const anthropic = new Anthropic({
      apiKey: process.env.NEXT_PUBLIC_ANTHROPIC_API_KEY,
    });
    
    if (!process.env.NEXT_PUBLIC_ANTHROPIC_API_KEY) {
      console.error('ANTHROPIC_API_KEY is missing in environment variables');
      return NextResponse.json({ 
        error: 'Server configuration error: API key missing' 
      }, { status: 500 });
    }

    // Create a user info section
    const userInfoSection = userBasicInfo && Object.keys(userBasicInfo).length > 0
      ? `
Student Information:
- Grade/Level: ${userBasicInfo.grade || 'Not specified'}
- Major/Field: ${userBasicInfo.major || 'Not specified'}
- Country: ${userBasicInfo.country || 'Not specified'}
- Language: ${userBasicInfo.language || 'Not specified'}
- Educational Program: ${userBasicInfo.educationProgram || 'Not specified'}

Please tailor the lesson plan to be appropriate for this student's educational level and background.
`
      : '';

    // Construct the prompt for Claude
    const systemPrompt = `You are an expert educator and curriculum designer. Your task is to create a comprehensive lesson plan for a ${level} level course on "${topic}"${subject ? ` in the subject of ${subject}` : ''}. 
    
The lesson plan should include ${numberOfLessons} sequential lessons that build upon each other in a logical progression.

${additionalInstructions}
${userInfoSection}

Your response must be formatted as a JSON array with this specific structure:
[
  {
    "title": "Lesson 1 Title",
    "keyPoints": ["Key point 1", "Key point 2", "Key point 3"]
  },
  ...
]

Make the lessons engaging, educational, and appropriate for the specified level. Ensure a coherent progression through the topic. Focus on providing clear, concise key points that capture the essential concepts of each lesson.`;

    // Call the Claude API
    const response = await anthropic.messages.create({
      model: 'claude-3-5-haiku-20241022',
      max_tokens: 4000,
      temperature: 0.7,
      system: systemPrompt,
      messages: [
        {
          role: 'user',
          content: `Create a detailed lesson plan for ${topic} with ${numberOfLessons} lessons.`
        }
      ]
    });

    // Extract and parse the JSON response
    const content = response.content[0].text;
    const jsonMatch = content.match(/\[\s*\{.*\}\s*\]/s);
    
    if (!jsonMatch) {
      return NextResponse.json({ 
        error: 'Failed to generate properly formatted lesson plan' 
      }, { status: 500 });
    }

    const lessonPlan = JSON.parse(jsonMatch[0]);

    // Return the generated lesson plan
    return NextResponse.json({
      success: true,
      lessonPlan,
      topic,
      subject,
      level
    });

  } catch (error) {
    console.error('Error generating lesson plan:', error);
    return NextResponse.json({ 
      error: 'Failed to generate lesson plan',
      details: error.message 
    }, { status: 500 });
  }
} 