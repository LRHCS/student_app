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

    // Process content to extract files and images
    let textContent = '';
    let fileUrls = [];
    
    try {
      // Parse content if it's JSON
      const parsedContent = Array.isArray(content) 
        ? content 
        : typeof content === 'string' 
          ? JSON.parse(content) 
          : null;
      
      if (Array.isArray(parsedContent)) {
        // Extract text content and file URLs from blocks
        parsedContent.forEach(block => {
          if (block.type === 'text' || block.type === 'heading' || 
              block.type === 'bullet-list' || block.type === 'numbered-list' || 
              block.type === 'checklist' || block.type === 'quote') {
            // Add text content
            textContent += block.content + '\n\n';
          } else if (block.type === 'image') {
            // Add image reference
            fileUrls.push({
              type: 'image',
              url: block.content
            });
            textContent += `[Image: ${fileUrls.length}]\n\n`;
          } else if (block.type === 'file' && block.properties?.fileUrl) {
            // Check if it's a PDF
            const fileType = block.properties.fileType || '';
            if (fileType.includes('pdf')) {
              fileUrls.push({
                type: 'pdf',
                url: block.properties.fileUrl,
                name: block.properties.fileName || 'Document'
              });
              textContent += `[PDF Document: ${block.properties.fileName || 'Document'}]\n\n`;
            } else if (fileType.includes('image')) {
              fileUrls.push({
                type: 'image',
                url: block.properties.fileUrl
              });
              textContent += `[Image: ${block.properties.fileName || 'Image'}]\n\n`;
            }
          }
        });
      } else {
        // If not in blocks format, use the content as is
        textContent = String(content);
      }
    } catch (parseError) {
      console.warn('Could not parse content as JSON, using as plain text:', parseError);
      textContent = String(content);
    }

    // Check if the note is blank or empty
    const trimmedText = textContent.trim();
    if (!trimmedText && fileUrls.length === 0) {
      return NextResponse.json(
        { error: "The note is blank. Please add some content before generating practice questions." },
        { status: 400 }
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
    
    // Generate questions using Claude API
    let generatedQuestions;
    try {
      // Create a user info section
      const userInfoSection = userBasicInfo && Object.keys(userBasicInfo).length > 0
        ? `
Student Information:
- Grade/Level: ${userBasicInfo.grade || 'Not specified'}
- Major/Field: ${userBasicInfo.major || 'Not specified'}
- Country: ${userBasicInfo.country || 'Not specified'}
- Language: ${userBasicInfo.language || 'Not specified'}
- Educational Program: ${userBasicInfo.educationProgram || 'Not specified'}

Please tailor the practice questions to be appropriate for this student's educational level and background.
`
        : '';

      // Prepare message with or without files
      let messageContent = [
        { 
          type: "text",
          text: `You are tasked with creating 5 high-quality practice questions based on a student's note. Each question should test understanding of the key concepts in the note and have a clear, concise answer.

Here is the student's note:

<student_note>
${textContent}
</student_note>

${userInfoSection}
Please generate 5 practice questions with their answers based on this content. Each question should be concise and focused on a single concept. The answer should be brief but complete. 

If there are any images or files in the attachments, incorporate their content into your questions as appropriate. For example, if there's an image of a diagram, you could ask about elements in the diagram.

IMPORTANT: You must maintain the exact same language, terminology, vocabulary, and writing style as in the student's original content. If the student's notes or attached materials are in a language other than English, you must create the questions and answers in that same language. If the student's preferred language is specified, consider that language preference when appropriate.

Format your response as valid JSON array of objects with ONLY question and answer fields. For example:
[
  {
    "question": "What is the capital of France?",
    "answer": "Paris"
  },
  {
    "question": "Who wrote Hamlet?",
    "answer": "William Shakespeare"
  }
]

Make sure your response contains only the JSON array and nothing else.`
        }
      ];
      
      // Add files if present
      if (fileUrls.length > 0) {
        for (const file of fileUrls) {
          if (file.type === 'image') {
            messageContent.push({
              type: "image",
              source: {
                type: "url",
                url: file.url
              }
            });
          } else if (file.type === 'pdf') {
            messageContent.push({
              type: "document",
              source: {
                type: "url",
                url: file.url
              }
            });
          }
        }
      }
      
      const msg = await anthropic.messages.create({
        model: "claude-3-5-haiku-20241022",
        max_tokens: 1000,
        temperature: 0.7,
        messages: [{ role: "user", content: messageContent }]
      });
      
      // Extract the content text and find the JSON part
      const responseText = msg.content[0].text.trim();
      
      // Try to extract JSON if it's not already properly formatted
      let jsonText = responseText;
      if (!jsonText.startsWith('[')) {
        // Try to find JSON between brackets
        const startIdx = responseText.indexOf('[');
        const endIdx = responseText.lastIndexOf(']');
        
        if (startIdx !== -1 && endIdx !== -1 && endIdx > startIdx) {
          jsonText = responseText.substring(startIdx, endIdx + 1);
        } else {
          throw new Error("Could not parse AI response as JSON");
        }
      }
      
      // Parse the JSON and add timestamp IDs
      const parsedQuestions = JSON.parse(jsonText);
      
      // Map and create proper questions array
      generatedQuestions = parsedQuestions.map(q => ({
        id: Date.now() + Math.floor(Math.random() * 10000).toString(),
        question: q.question,
        answer: q.answer
      }));
      
    } catch (err) {
      console.error("AI question generation error:", err);
      return NextResponse.json(
        { error: "AI question generation failed: " + err.message },
        { status: 500 }
      );
    }

    // Return the generated questions
    return NextResponse.json({ questions: generatedQuestions });
    
  } catch (error) {
    console.error("Unhandled error in generateQuestions API:", error);
    return NextResponse.json(
      { error: "Server error: " + (error.message || "Unknown error") },
      { status: 500 }
    );
  }
} 