import { createServerComponentClient } from '@supabase/auth-helpers-nextjs';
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
    // Using server component client with cookies for better auth handling
    const supabase = createServerComponentClient({ cookies });
    
    // Get the authenticated user directly
    const { data: { user }, error: userError } = await supabase.auth.getUser();
    
    if (userError) {
      console.error('Authentication error:', userError);
      return NextResponse.json({ 
        error: 'Authentication error', 
        details: userError.message 
      }, { status: 401 });
    }
    
    if (!user) {
      console.log('No authenticated user found');
      return NextResponse.json({ 
        error: 'You must be logged in to use this feature' 
      }, { status: 401 });
    }
    
    // Fetch user profile to get basic information
    const { data: profile, error: profileError } = await supabase
      .from('profiles')
      .select('user_basic_info, display_name')
      .eq('id', user.id)
      .single();
      
    if (profileError) {
      console.error('Error fetching user profile:', profileError);
    }
    
    // Extract user basic info and provide defaults if not available
    const userBasicInfo = profile?.user_basic_info || {};
    const displayName = profile?.display_name || 'student';
    
    // Log request with user info
    console.log(`Generating notes for user: ${user.id}`, { 
      displayName, 
      hasUserBasicInfo: Object.keys(userBasicInfo).length > 0 
    });

    // Parse request
    const { topic, subject, complexity, style, additionalInstructions } = await request.json();
    
    if (!topic) {
      return NextResponse.json(
        { error: 'Missing topic parameter. Please provide a topic for your notes.' },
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

    // Build prompt for note generation with user context
    const prompt = buildPrompt(topic, subject, complexity, style, additionalInstructions, userBasicInfo, displayName);

    // Generate notes using Claude API
    let noteContent;
    try {
      const response = await anthropic.messages.create({
        model: "claude-3-5-haiku-20241022",
        max_tokens: 2000,
        temperature: 0.7,
        messages: [{ role: "user", content: prompt }],
        system: `You are an educational AI that specializes in creating well-structured study notes tailored to each student's needs.
                Your notes should be factually accurate, well-organized, and optimized for learning.
                Always include a balanced mix of definitions, explanations, examples, and key points.
                Focus on making the content educational, clear, and memorable for the specific student.
                
                When creating notes, use a variety of block types to enhance readability and learning:
                - Use headings (# Heading 1, ## Heading 2, ### Heading 3) for clear structure
                - Use bullet points (- item) and numbered lists (1. item) for organized information
                - For mathematical content, use LaTeX notation between $$ tags (e.g., $$E = mc^2$$)
                - Use code blocks with triple backticks for programming or technical content
                - Create tables using markdown format when presenting structured data
                - Format important information as callouts using > symbol
                - Present complex concepts progressively using collapsible sections
                
                When given information about a student's learning style, preferences, or background,
                adjust your content accordingly without explicitly mentioning this personalization.`
      });
      
      noteContent = response.content[0].text;
    } catch (err) {
      return NextResponse.json(
        { error: "AI note generation failed: " + err.message },
        { status: 500 }
      );
    }

    // Process the raw text into a structured format for the note editor
    const blocks = processNoteContent(noteContent);

    // Return the generated note blocks
    return NextResponse.json({ 
      success: true, 
      blocks: blocks,
      raw: noteContent // Include raw content for reference
    });
    
  } catch (error) {
    console.error("Unhandled error in generate-notes API:", error);
    return NextResponse.json(
      { error: "Server error: " + (error.message || "Unknown error") },
      { status: 500 }
    );
  }
}

/**
 * Builds a prompt for the AI to generate notes, incorporating user information
 */
function buildPrompt(topic, subject = '', complexity = 'medium', style = 'balanced', additionalInstructions = '', userBasicInfo = {}, displayName = 'student') {
  let prompt = `Create specific, focused study notes about "${topic}"`;
  
  if (subject) {
    prompt += ` in the subject of ${subject}`;
  }
  
  prompt += `.\n\nImportant instructions:
- Focus ONLY on the specific topic, not basic or introductory information
- Target a ${complexity} complexity level with a ${style} approach
- Assume the reader already has foundational knowledge of the subject
- Skip general introductions and focus directly on the core concepts
- Concentrate on specific details, insights, and advanced understanding
- Include specific examples, relevant formulas, and technical details where appropriate
- Use mathematical notation with LaTeX between $$ symbols where appropriate (e.g., $$E = mc^2$$)
- If including code examples, use code blocks with triple backticks and language name
- For complex topics, create visual organization with tables or structured lists
- For important insights or warnings, use callout blocks`;

  // Add personalization based on user basic info if available
  if (Object.keys(userBasicInfo).length > 0) {
    prompt += `\n\nPersonalize these notes for ${displayName} with the following characteristics:`;
    
    if (userBasicInfo.grade) {
      prompt += `\n- Grade level: ${userBasicInfo.grade}`;
    }
    
    if (userBasicInfo.major) {
      prompt += `\n- Major: ${userBasicInfo.major}`;
    }
    
    if (userBasicInfo.country ) {
      prompt += `\n- Country: ${userBasicInfo.country}`;
    }
    
    if (userBasicInfo.language) {
      prompt += `\n- Language: ${userBasicInfo.language}`;
    }
    
    if (userBasicInfo.educationProgram) {
      prompt += `\n- Education program: ${userBasicInfo.educationProgram}`;
    }
    
    // Add instruction to incorporate the personalization without explicitly mentioning it
    prompt += `\n\nImportant: Do NOT mention these characteristics directly in the notes. Instead, subtly tailor the content, examples, and presentation to match these preferences.`;
  }
  
  if (additionalInstructions) {
    prompt += `\n\nAdditional specific instructions: ${additionalInstructions}`;
  }
  
  prompt += `\n\nOrganize the notes with clear headings, subheadings, bullet points, and concise paragraphs. Prioritize depth over breadth, and technical accuracy over general explanations.

Structure the content with a focus on:
- Specific definitions and terminology unique to this topic
- Technical details and mechanisms
- Advanced concepts and their applications
- Specific examples that demonstrate complex principles
- Relationships to other advanced topics (but not basic information)
- Mathematical formulas and equations with LaTeX notation where relevant`;

  return prompt;
}

/**
 * Processes the raw note content into blocks for the note editor
 */
function processNoteContent(content) {
  const lines = content.split('\n');
  const blocks = [];
  let currentIndex = 0;
  
  // Helper function to generate unique IDs
  const generateId = () => `note-${Date.now()}-${Math.floor(Math.random() * 10000)}`;

  // Track if we're inside a code block
  let inCodeBlock = false;
  let currentCodeBlock = { content: '', language: '' };
  
  // Track if we're inside a table
  let inTable = false;
  let currentTable = { rows: [] };

  // Track if we're in a math block
  let inMathBlock = false;
  let currentMathContent = '';
  
  // Process line by line to create appropriate blocks
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i].trim();
    
    // Skip empty lines unless they terminate a special block
    if (line === '') {
      if (inCodeBlock || inMathBlock || inTable) {
        // Empty line inside special blocks are preserved
        if (inCodeBlock) {
          currentCodeBlock.content += '\n';
        } else if (inMathBlock) {
          currentMathContent += '\n';
        }
      } else {
        continue; // Skip empty lines outside special blocks
      }
    }
    
    // Handle code blocks
    if (line.startsWith('```')) {
      if (!inCodeBlock) {
        // Start of code block
        inCodeBlock = true;
        // Extract language if specified (e.g., ```javascript)
        currentCodeBlock.language = line.substring(3).trim();
        continue;
      } else {
        // End of code block
        inCodeBlock = false;
        blocks.push({
          id: generateId(),
          type: 'code',
          content: currentCodeBlock.content,
          properties: { language: currentCodeBlock.language }
        });
        currentCodeBlock = { content: '', language: '' };
        continue;
      }
    }
    
    // Add content to current code block if we're inside one
    if (inCodeBlock) {
      currentCodeBlock.content += (currentCodeBlock.content ? '\n' : '') + line;
      continue;
    }
    
    // Handle math blocks
    if (line.includes('$$')) {
      // Single line math block
      if (line.startsWith('$$') && line.endsWith('$$') && line.length > 4) {
        const mathContent = line.substring(2, line.length - 2).trim();
        blocks.push({
          id: generateId(),
          type: 'math',
          content: mathContent,
          properties: {}
        });
        continue;
      }
      
      // Multi-line math block start
      if (line.startsWith('$$') && !inMathBlock) {
        inMathBlock = true;
        currentMathContent = line.substring(2).trim();
        continue;
      }
      
      // Multi-line math block end
      if (line.endsWith('$$') && inMathBlock) {
        inMathBlock = false;
        currentMathContent += ' ' + line.substring(0, line.length - 2).trim();
        blocks.push({
          id: generateId(),
          type: 'math',
          content: currentMathContent,
          properties: {}
        });
        currentMathContent = '';
        continue;
      }
    }
    
    // Add content to current math block if we're inside one
    if (inMathBlock) {
      currentMathContent += ' ' + line;
      continue;
    }
    
    // Handle tables
    if (line.includes('|') && (line.startsWith('|') || line.trim().startsWith('|'))) {
      // If this is a separator line (e.g., |---|---|), skip it
      if (line.replace(/\|/g, '').trim().replace(/[-:]/g, '') === '') {
        continue;
      }
      
      // Start tracking table if not already
      if (!inTable) {
        inTable = true;
        currentTable = { rows: [] };
      }
      
      // Parse the table row
      const cells = line.split('|').filter(cell => cell.trim() !== '').map(cell => cell.trim());
      currentTable.rows.push(cells);
      
      // If this is the last line or next line doesn't look like a table row, end the table
      if (i === lines.length - 1 || !lines[i+1].includes('|')) {
        inTable = false;
        blocks.push({
          id: generateId(),
          type: 'table',
          content: '',
          properties: { rows: currentTable.rows }
        });
        currentTable = { rows: [] };
      }
      continue;
    }
    
    // Handle callouts/quotes
    if (line.startsWith('> ')) {
      blocks.push({
        id: generateId(),
        type: 'callout',
        content: line.substring(2),
        properties: {}
      });
      continue;
    }
    
    // Handle headings
    if (line.startsWith('# ')) {
      blocks.push({
        id: generateId(),
        type: 'heading',
        content: line.substring(2),
        properties: {}
      });
      continue;
    } else if (line.startsWith('## ')) {
      blocks.push({
        id: generateId(),
        type: 'heading',
        content: line.substring(3),
        properties: { level: 'h2' }
      });
      continue;
    } else if (line.startsWith('### ')) {
      blocks.push({
        id: generateId(),
        type: 'heading',
        content: line.substring(4),
        properties: { level: 'h3' }
      });
      continue;
    }
    
    // Handle bullet lists
    if (line.startsWith('- ') || line.startsWith('* ')) {
      blocks.push({
        id: generateId(),
        type: 'bullet-list',
        content: line.substring(2),
        properties: {}
      });
      continue;
    }
    
    // Handle numbered lists
    if (/^\d+\.\s/.test(line)) {
      blocks.push({
        id: generateId(),
        type: 'numbered-list',
        content: line.substring(line.indexOf(' ') + 1),
        properties: {}
      });
      continue;
    }
    
    // Handle inline math expressions
    if (line.includes('$') && line.indexOf('$') !== line.lastIndexOf('$')) {
      let inlineMathPattern = /\$([^$]+)\$/g;
      let mathMatches = [...line.matchAll(inlineMathPattern)];
      
      // Only create special math block if it's a standalone equation, not embedded in text
      if (mathMatches.length === 1 && mathMatches[0][0].trim() === line.trim()) {
        blocks.push({
          id: generateId(),
          type: 'math',
          content: mathMatches[0][1].trim(),
          properties: {}
        });
        continue;
      }
    }
    
    // Default to paragraph for anything else
    blocks.push({
      id: generateId(),
      type: 'text',
      content: line,
      properties: {}
    });
    
    currentIndex++;
  }
  
  // Handle any unclosed blocks
  if (inCodeBlock) {
    blocks.push({
      id: generateId(),
      type: 'code',
      content: currentCodeBlock.content,
      properties: { language: currentCodeBlock.language }
    });
  }
  
  if (inMathBlock) {
    blocks.push({
      id: generateId(),
      type: 'math',
      content: currentMathContent,
      properties: {}
    });
  }
  
  // If no blocks were created, create a default paragraph
  if (blocks.length === 0) {
    blocks.push({
      id: generateId(),
      type: 'text',
      content: content.trim() || 'Your notes were generated here.',
      properties: {}
    });
  }
  
  return blocks;
} 