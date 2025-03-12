import { createRouteHandlerClient } from '@supabase/auth-helpers-nextjs';
import { cookies } from 'next/headers';
import Anthropic from "@anthropic-ai/sdk";
import { NextResponse } from 'next/server';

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
    const { topicId, topicTitle } = await request.json();
    
    if (!topicId) {
      return NextResponse.json({ error: 'Topic ID is required' }, { status: 400 });
    }

    // Fetch topic lessons from Supabase
    const { data: lessons, error: lessonsError } = await supabase
      .from("lessons")
      .select("content, title, practice_question")
      .eq("topic_id", topicId)
    
    if (lessonsError) {
      return NextResponse.json(
        { error: "Database error fetching lessons: " + lessonsError.message },
        { status: 500 }
      );
    }

    // Extract practice questions from lessons
    let practiceQuestions = [];
    try {
      lessons.forEach(lesson => {
        if (lesson.practice_question && lesson.practice_question.questions) {
          practiceQuestions = [...practiceQuestions, ...lesson.practice_question.questions];
        }
      });
      
      console.log(`Found ${practiceQuestions.length} practice questions from ${lessons.length} lessons`);
    } catch (err) {
      console.error("Error extracting practice questions:", err);
      console.error("Lesson structure sample:", lessons.length > 0 ? JSON.stringify(lessons[0]) : "No lessons");
      // Continue even if there's an error - we'll just have fewer questions
      practiceQuestions = [];
    }

    // Prepare content for AI prompt
    const lessonContents = lessons?.map(lesson => 
      `LESSON: ${lesson.title}\n${lesson.content}`
    ).join('\n\n') || '';
    
    const questionContent = practiceQuestions?.map(q => 
      `Q: ${q.question}\nA: ${q.answer}`
    ).join('\n\n') || '';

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
    
    // Generate practice exam using Claude API
    let practiceExam;
    try {
      const msg = await anthropic.messages.create({
        model: "claude-3-5-haiku-20241022",
        max_tokens: 4000,
        temperature: 0.7,
        messages: [
          { 
            role: "user", 
            content: `Create a comprehensive practice exam for the topic "${topicTitle}". Use the following lessons and practice questions as your source material.

LESSONS:
${lessonContents}

PRACTICE QUESTIONS:
${questionContent}

Please create a structured practice exam with the following sections:
1. Multiple Choice Questions (8 questions)
2. Short Answer Questions (5 questions)
3. Essay/Long Form Question (1-2 questions)

For each question:
- Make sure it tests understanding of key concepts from the lessons
- Include a variety of difficulty levels
- For multiple choice, provide 4 options with one correct answer
- For short answer and essay questions, include a model answer or key points that should be addressed
- Make sure the questions are not too easy or too difficult
- Make sure the questions are not too similar to each other
- Make sure the questions are not too similar to the practice questions
- Make sure the questions are not too similar to the lessons
- Make sure the questions are not too similar to the topic title
- Allow for multiple correct answers in multiple choice questions
- 

Format your response as valid JSON with the following structure:
{
  "title": "Practice Exam: [Topic Title]",
  "description": "Brief description of the exam content and purpose",
  "multipleChoice": [
    {
      "question": "Question text",
      "options": ["Option A", "Option B", "Option C", "Option D"],
      "correctAnswer": "Option A, Option B",
      "explanation": "Explanation of why this is correct"
    }
  ],
  "shortAnswer": [
    {
      "question": "Question text",
      "modelAnswer": "Expected answer text"
    }
  ],
  "essay": [
    {
      "question": "Question text",
      "keyPoints": ["Point 1", "Point 2", "Point 3"]
    }
  ]
}

Make sure your response contains only the JSON object and nothing else.`
          }
        ]
      });
      
      // Extract the content text and find the JSON part
      const responseText = msg.content[0].text.trim();
      
      // Try to extract JSON if it's not already properly formatted
      let jsonText = responseText;
      if (!jsonText.startsWith('{')) {
        // Try to find JSON between brackets
        const startIdx = responseText.indexOf('{');
        const endIdx = responseText.lastIndexOf('}');
        
        if (startIdx !== -1 && endIdx !== -1 && endIdx > startIdx) {
          jsonText = responseText.substring(startIdx, endIdx + 1);
        } else {
          throw new Error("Could not parse AI response as JSON");
        }
      }
      
      // Parse the JSON
      practiceExam = JSON.parse(jsonText);
      
    } catch (err) {
      console.error("AI exam generation error:", err);
      return NextResponse.json(
        { error: "AI exam generation failed: " + err.message },
        { status: 500 }
      );
    }

    // Return the generated practice exam
    return NextResponse.json({ exam: practiceExam });
    
  } catch (error) {
    console.error("Unhandled error in generatePracticeExam API:", error);
    return NextResponse.json(
      { error: "Server error: " + (error.message || "Unknown error") },
      { status: 500 }
    );
  }
} 