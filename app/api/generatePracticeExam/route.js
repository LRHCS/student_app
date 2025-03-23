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
    // Define specialized prompts for different course categories
const categoryPrompts = {
  theoretical: `
For subjects like philosophy, literature, languages, and humanities, create questions that:

Encourage deep critical thinking and engagement with complex ideas.
Analyze, interpret, and evaluate texts, arguments, or artistic expressions.
Require students to construct arguments rather than memorize facts.
Focus on the application of concepts to real-world cultural, ethical, and societal issues.
Avoid simple recall questions—instead, prompt discussion, comparison, and synthesis of ideas.
Guidelines for Each Subject:

Philosophy:
Analyze famous philosophical arguments (e.g., Plato's Cave, Kant's Categorical Imperative).
Debate ethical dilemmas and moral philosophy (e.g., Utilitarianism vs. Deontology).
Apply philosophical ideas to modern societal issues (e.g., AI and consciousness, free will vs. determinism).

Literature:
Close-read and interpret passages from literary works.
Compare themes, symbols, and character developments across different texts.
Analyze literary styles, historical influences, and authorial intent.

Languages & Linguistics:
Analyze the evolution of language over time and cultural influences on vocabulary.
Examine grammar, syntax, and linguistic structures in different languages.
Discuss translation theory and challenges in literary adaptation.
Explore semiotics and meaning in communication.

Humanities (History, Art, Culture, Ethics, etc.):
Analyze historical events through different ideological lenses.
Discuss the impact of art, music, and media on societal change.
Debate ethical dilemmas in history, politics, and cultural development.
Explore comparative religion and its effects on different civilizations.`,

  practical: `
For practical subjects like **mathematics, physics, chemistry, engineering, and statistics**:
- **Only** include real-world, **hands-on** problem-solving questions.
- **No direct theoretical questions**—theory should be a **tool** to solve applied problems.
- Design **scenarios** where students must **apply formulas, calculations, and concepts** to real-life situations.
- Questions must be **calculation-heavy** and require solving for numerical answers.
- **Example areas**:
  - **Physics**: Mechanics, electromagnetism, thermodynamics—calculating real-world forces, energy, motion, resistance, etc.
  - **Chemistry**: Reaction rates, material properties, stoichiometry—solving for precise chemical quantities.
  - **Mathematics**: Engineering-based optimization, financial modeling, statistical data analysis.
  - **Statistics**: Predictive modeling, real-world data interpretation, risk analysis.
  - **Engineering**: Structural load calculations, electrical circuit analysis, fluid dynamics.
- **Each question must require step-by-step calculations.**
- **No multiple-choice or essay questions**—all questions should require numerical problem-solving.`,

  coding: `
For coding and computer science subjects:
- Multiple-choice questions should test **programming concepts, syntax, and algorithms**.
- Include **code snippets** where students must identify outputs, errors, or best practices.
- Short answer questions should focus on **explaining algorithms, data structures, and software principles**.
- Essay questions should require:
  - **Designing solutions to programming problems**.
  - **Analyzing code efficiency and optimization**.
  - **Explaining real-world software development principles**.
- Include debugging questions where students must **identify and fix errors** in provided code.
- **Trace through code execution and explain behavior/output**.
- Include problem-solving questions with **data, graphs, or diagrams to analyze**.`,

  general: `
For general or mixed subjects:
- **Balanced mix** of theoretical and practical questions.
- **Multiple-choice** should test both **factual knowledge** and **conceptual understanding**.
- **Short answer** should explain **key concepts and applications**.
- **Essay questions** should involve **critical thinking and problem application**.
- Include **interdisciplinary questions** connecting **multiple topics**.
- **Require students to apply knowledge** to solve problems.` 
};

// Define difficulty level prompts
const difficultyPrompts = {
  easy: `
Create easier questions that focus on:
- **Basic recall** of key concepts, definitions, and facts.
- **Simple applications** of formulas or theories.
- **Straightforward problems** with fewer steps to solve.
- **Explicit guidance** in question prompts.
- **Direct and clear problem statements**.`,
  
  medium: `
Create moderate difficulty questions that focus on:
- **Application** of concepts in problem-solving.
- **Multi-step calculations** that require combining concepts.
- **Deeper understanding** of relationships between ideas.
- **Scenarios that mimic real-world situations**.
- **Less explicit hints** in problem prompts.`,
  
  hard: `
Create **extremely challenging** questions at **national competition level**:
- **Multi-step problems** requiring **advanced reasoning**.
- **Olympiad-level difficulty**.
- **Minimal guidance or scaffolding**.
- **Deep theoretical analysis and mathematical rigor**.
- **Complex problems integrating multiple subject areas**.
- **Hidden patterns, edge cases, and exceptions**.
- **Proof-based reasoning required for solutions**.` 
};

// Determine the appropriate specialized prompt based on course category
const specializedPrompt = categoryPrompts[courseCategory] || categoryPrompts.general;

// Determine the appropriate difficulty prompt
const difficultyPrompt = difficultyPrompts[difficulty] || difficultyPrompts.medium;

console.log(specializedPrompt);

// Generate practice exam using API
let practiceExam;
try {
  let promptTemplate;

  if (courseCategory === 'theoretical') {
    promptTemplate = `
Please create a structured practice exam with the following sections:
1. Just **3 short answer**, and **4 essay questions**.

`;
  } 
  else if (courseCategory === 'practical' || courseCategory === 'coding') {
    promptTemplate = `
Please create a structured practice exam with the following sections:
1. **No multiple choice, short answer, or essay questions**.
2. **Specialized Questions (8 questions)** - Focus **entirely** on **calculation-based** problem-solving questions.
3. All problems **must require numerical solutions** using formulas, equations, and quantitative analysis.
4. **Specialized Questions (7 questions)** - **Real-world application** of concepts in ${courseCategory}.
5. **For practical subjects**, create **7 high-quality problem-solving questions**:
   - **Physics**: Engineering-style calculations, motion analysis, electrical circuit analysis.
   - **Chemistry**: Industrial chemical reactions, materials science, environmental chemistry.
   - **Mathematics**: Engineering problems, statistical modeling, real-world problem-solving.
   - **Statistics**: Predicting trends, interpreting financial or healthcare data.
   - **Engineering**: Construction load balancing, aerodynamics, robotics optimization.
6. **For coding subjects**, create:
   - **Algorithm design challenges**.
   - **Debugging exercises with broken code snippets**.
   - **Code completion tasks** requiring logical thinking.
   - **Data structure problems with real-world applications**.`;
  } 
  else {
    promptTemplate = `
Please create a structured practice exam with the following sections:
1. **Multiple Choice Questions (3 questions)**.
2. **Short Answer Questions (2 questions)**.
3. **Essay/Long Form Question (1 question)**.
4. **Specialized Questions (3 questions)**.`;
  }

  // User basic info section
  const userInfoPrompt = userBasicInfo && Object.keys(userBasicInfo).length > 0 
    ? `
STUDENT INFORMATION:
- Grade/Level: ${userBasicInfo.grade || 'Not specified'}
- Major/Field: ${userBasicInfo.major || 'Not specified'}
- Country: ${userBasicInfo.country || 'Not specified'}
- Language: ${userBasicInfo.language || 'Not specified'}
- Educational Program: ${userBasicInfo.educationProgram || 'Not specified'}

Please tailor the exam to be appropriate for this student's educational level and background.
`
    : '';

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
${userInfoPrompt}
${promptTemplate}

For each question:
- Ensure **real-world application** (especially for practical subjects).
- Ensure difficulty level matches **${difficulty}**.
- For multiple choice, provide **4 options with at least 1 correct answer**.
- For short answer and essay, include **model answers or key points**.
- Ensure **questions do not repeat** content from lessons or practice exercises.
- Allow for **multiple correct answers** in multiple choice where applicable.
- Maintain **the exact same language, terminology, vocabulary, and writing style** as the original content.
- If the source material is **not in English**, generate the exam in the **same language**.
- If the student's preferred language is specified, consider that language preference when appropriate.

Format your response as **valid JSON**:
{
  "title": "Practice Exam: [Topic Title]",
  "description": "Brief description of the exam content and purpose",
  "multipleChoice": [
    {
      "question": "Question text",
      "options": ["Option A", "Option B", "Option C", "Option D"],
      "correctAnswer": "Option A",
      "explanation": "Explanation of why this answer is correct"
    }
  ],
  "shortAnswer": [
    {
      "question": "Question text",
      "modelAnswer": "Model answer text"
    }
  ],
  "essay": [
    {
      "question": "Question text",
      "keyPoints": ["Key point 1", "Key point 2", "Key point 3"]
    }
  ],
  "specialized": [
    {
      "type": "specialized_question_type",
      "question": "Real-world applied question text",
      "data": {},
      "solution": "Step-by-step solution"
    }
  ]
}

Make sure your response contains **only the JSON object** and nothing else.` 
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