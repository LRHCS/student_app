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
    const { topicId, topicTitle, courseCategory = "general", difficulty = "medium" } = await request.json();
    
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

    // Process all lesson contents to extract files and text
    let processedLessons = [];
    let allFileUrls = [];
    
    try {
      for (const lesson of lessons) {
        const content = lesson.content;
        let textContent = '';
        let fileUrls = [];
        
        // Skip if no content
        if (!content) continue;
        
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
                  url: block.content,
                  lesson: lesson.title
                });
                textContent += `[Image in lesson "${lesson.title}"]\n\n`;
              } else if (block.type === 'file' && block.properties?.fileUrl) {
                // Check if it's a PDF
                const fileType = block.properties.fileType || '';
                if (fileType.includes('pdf')) {
                  fileUrls.push({
                    type: 'pdf',
                    url: block.properties.fileUrl,
                    name: block.properties.fileName || 'Document',
                    lesson: lesson.title
                  });
                  textContent += `[PDF Document: ${block.properties.fileName || 'Document'} in lesson "${lesson.title}"]\n\n`;
                } else if (fileType.includes('image')) {
                  fileUrls.push({
                    type: 'image',
                    url: block.properties.fileUrl,
                    lesson: lesson.title
                  });
                  textContent += `[Image: ${block.properties.fileName || 'Image'} in lesson "${lesson.title}"]\n\n`;
                }
              }
            });
          } else {
            // If not in blocks format, use the content as is
            textContent = String(content);
          }
        } catch (parseError) {
          console.warn(`Could not parse content as JSON for lesson "${lesson.title}":`, parseError);
          textContent = String(content);
        }
        
        processedLessons.push({
          title: lesson.title,
          content: textContent
        });
        
        // Add file URLs to the collection
        allFileUrls = [...allFileUrls, ...fileUrls];
      }
    } catch (processError) {
      console.error("Error processing lesson content:", processError);
      // Continue with whatever we have
    }

    // Prepare content for AI prompt
    const lessonContents = processedLessons.map(lesson => 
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
    
    // Define specialized prompts for different course categories
    const categoryPrompts = {
      theoretical: `
For theoretical subjects like languages, philosophy, literature, and humanities:
- Focus EXCLUSIVELY on calculation-based problem solving questions
- Convert abstract theoretical concepts into quantitative problems that require numerical solutions
- Include statistical analysis of data related to theoretical concepts
- For language courses, include problems involving computational linguistics or statistical analysis of text
- Include questions that require mathematical modeling of theoretical frameworks
- Ensure all questions have a clear numerical answer that can be calculated
- Include formulas and equations when necessary for solving the problems`,
      
      practical: `
For practical subjects like mathematics, physics, chemistry, and statistics:
- Include questions that test understanding of formulas, equations, and mathematical concepts
- More Problem-Solving Questions
- FOR EACH QUESTIONS, I NEED TO CALCULATE FOR THE ANSWER
`,
      
      coding: `
For coding and computer science subjects:
- Multiple choice questions should test understanding of programming concepts, syntax, and algorithms
- Include questions about code snippets where students identify outputs, errors, or best practices
- Short answer questions should focus on explaining algorithms, data structures, and programming concepts
- Essay questions should involve designing solutions to programming problems, analyzing code efficiency, or discussing software principles
- Include debugging questions where students identify and fix errors in provided code
- Ask students to trace through code execution and explain the output or behavior
- Problem-Solving Questions
- Include problem-solving questions with data, graphs, or diagrams to analyze`,
      
      general: `
For general or mixed subjects:
- Create a balanced mix of theoretical and practical questions
- Multiple choice questions should test both factual knowledge and conceptual understanding
- Short answer questions should focus on explaining key concepts and their applications
- Essay questions should require critical thinking and application of knowledge
- Include questions that connect different topics or concepts within the subject
- Include questions that require students to apply their knowledge to solve problems
`,
    };

    // Define difficulty level prompts
    const difficultyPrompts = {
      easy: `
Create easier questions that focus on:
- Basic recall of key concepts, definitions, and facts
- Simple applications of formulas or theories
- Straightforward interpretations and explanations
- Clear, direct problems with fewer steps to solve
- Topics covered explicitly in the material
- More hints and guidance in question prompts
- Fewer complex relationships between concepts`,

      medium: `
Create moderate difficulty questions that focus on:
- Both recall and application of concepts
- Deeper understanding of relationships between ideas
- Some multi-step problems that require combining concepts
- Analysis of examples not explicitly covered in materials
- Less explicit hints in question prompts
- Some synthesis of different parts of the material`,

      hard: `
Create extremely challenging questions at the level that would be difficult even for top-performing Chinese students:
- Complex multi-step problems requiring advanced reasoning and mathematical rigor
- Olympiad-level difficulty
- Little to no scaffolding or hints in the problem statement
- Questions that require identifying subtle edge cases or exceptions
- Involve deep analysis of advanced theoretical frameworks
- Questions comparable to national competition level in China
- Require precise reasoning and mathematical proof techniques
- Problems that integrate concepts across different subject areas
- Questions that challenge even highly prepared students
- Require identifying hidden patterns or principles not explicitly stated`
    };

    // Determine the appropriate specialized prompt based on course category
    const specializedPrompt = categoryPrompts[courseCategory] || categoryPrompts.general;
    
    // Determine the appropriate difficulty prompt
    const difficultyPrompt = difficultyPrompts[difficulty] || difficultyPrompts.medium;
    
    console.log(specializedPrompt);
    // Generate practice exam using Claude API
    let practiceExam;
    try {
      // Determine question counts based on category
      let promptTemplate;
      
      if (courseCategory === 'theoretical') {
        promptTemplate = `
Please create a structured practice exam with the following sections:
1. No multiple choice questions for theoretical subjects with calculation focus
2. No short answer questions for theoretical subjects with calculation focus
3. No essay questions for theoretical subjects with calculation focus
4. Specialized Questions (8 questions) - focus entirely on calculation-based problem solving questions for theoretical subjects that require numerical solutions`;
      } else if (courseCategory === 'practical' || courseCategory === 'coding') {
        promptTemplate = `
Please create a structured practice exam with the following sections:
1. No multiple choice questions for practical/coding subjects
2. No short answer questions for practical/coding subjects 
3. No essay questions for practical/coding subjects
4. Specialized Questions (7 questions) - focus entirely on specialized questions for ${courseCategory} subjects`;
      } else {
        // General category
        promptTemplate = `
Please create a structured practice exam with the following sections:
1. Multiple Choice Questions (3 questions)
2. Short Answer Questions (2 questions)
3. Essay/Long Form Question (1 question)
4. Specialized Questions (3 questions)`;
      }

      // Prepare message with or without files
      let messageContent = [
        { 
          type: "text",
          text: `Create a comprehensive practice exam for the topic "${topicTitle}". Use the following lessons and practice questions as your source material.

LESSONS:
${lessonContents}

PRACTICE QUESTIONS:
${questionContent}

COURSE CATEGORY: ${courseCategory}
${specializedPrompt}

DIFFICULTY LEVEL: ${difficulty}
${difficultyPrompt}

${promptTemplate}

For each question:
- Make sure it tests understanding of key concepts from the lessons
- Adjust the difficulty to match the selected level (${difficulty})
- For multiple choice, provide 4 options with one correct answer
- For short answer and essay questions, include a model answer or key points that should be addressed
- Make sure the questions are not too similar to each other
- Make sure the questions are not too similar to the practice questions
- Make sure the questions are not too similar to the lessons
- Make sure the questions are not too similar to the topic title
- Allow for multiple correct answers in multiple choice questions
- If there are any images or files in the lessons, incorporate relevant ones into your questions as appropriate
- IMPORTANT: You must maintain the exact same language, terminology, vocabulary, and writing style as in the student's original content. If the lessons or attached materials are in a language other than English, you must create the entire exam in that same language.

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
  ],
  "specialized": [
    {
      "type": "specialized_question_type",
      "question": "Question text",
      "data": {}, // Specialized data structure specific to the question type
      "solution": "Solution or answer"
    }
  ]
}

IMPORTANT: 
- For theoretical subjects: Keep multipleChoice, shortAnswer, and essay arrays populated as specified, but specialized should be an empty array [].
- For practical/coding subjects: multipleChoice, shortAnswer, and essay should be empty arrays [], while specialized should have 7 items.
- All arrays must be present in your output, even if empty.

For "specialized" questions, include question types that are relevant to the course category:
- For language courses: Translation exercises, text analysis, etc.
- For math/science: Problem solving with formulas
- For coding: Code debugging, algorithm tracing, code completion, etc.

${courseCategory === 'practical' || courseCategory === 'coding' 
  ? `For ${courseCategory} subjects, focus on creating 7 high-quality specialized questions that thoroughly test practical skills and application at the ${difficulty} difficulty level. Skip the other question types entirely.` 
  : courseCategory === 'theoretical'
  ? `For theoretical subjects, create 8 challenging calculation-based problem solving questions at the ${difficulty} difficulty level. Each problem should:
    - Have a clear numerical solution that can be calculated
    - Include any necessary formulas or equations
    - Require mathematical reasoning and calculation
    - Be presented with a "type" field that best describes the problem (use "numerical_analysis", "problem_solving", "formula_application")
    - Include sample solutions with step-by-step calculations
  Skip the traditional question types entirely.`
  : ''}

Make sure your response contains only the JSON object and nothing else.`
        }
      ];
      
      // Add files if present (limit to 5 images and 2 PDFs to avoid token limits)
      const imagesToInclude = allFileUrls
        .filter(file => file.type === 'image')
        .slice(0, 5);
        
      const pdfsToInclude = allFileUrls
        .filter(file => file.type === 'pdf')
        .slice(0, 2);
        
      // Add images
      if (imagesToInclude.length > 0) {
        for (const file of imagesToInclude) {
          messageContent.push({
            type: "image",
            source: {
              type: "url",
              url: file.url
            }
          });
        }
      }
      
      // Add PDFs
      if (pdfsToInclude.length > 0) {
        for (const file of pdfsToInclude) {
          messageContent.push({
            type: "document",
            source: {
              type: "url",
              url: file.url
            }
          });
        }
      }
      
      const msg = await anthropic.messages.create({
        model: "claude-3-5-haiku-20241022",
        max_tokens: 4000,
        temperature: 0.7,
        messages: [{ role: "user", content: messageContent }]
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
      
      // Ensure all expected arrays exist in the response, even if empty
      practiceExam = {
        title: practiceExam.title || `Practice Exam: ${topicTitle}`,
        description: practiceExam.description || "A practice exam to test your knowledge of the topic",
        multipleChoice: Array.isArray(practiceExam.multipleChoice) ? practiceExam.multipleChoice : [],
        shortAnswer: Array.isArray(practiceExam.shortAnswer) ? practiceExam.shortAnswer : [],
        essay: Array.isArray(practiceExam.essay) ? practiceExam.essay : [],
        specialized: Array.isArray(practiceExam.specialized) ? practiceExam.specialized : []
      };
      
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