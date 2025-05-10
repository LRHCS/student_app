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

    const { topic, subject, complexity, style, additionalInstructions, fileContent } = await request.json();
    if (!topic) {
      return NextResponse.json({ error: 'Missing topic parameter.' }, { status: 400 });
    }

    const anthropic = new Anthropic({ apiKey: process.env.NEXT_PUBLIC_ANTHROPIC_API_KEY });

    // Create a user info section
    const userInfoSection = userBasicInfo && Object.keys(userBasicInfo).length > 0
      ? `
Student Information:
- Grade/Level: ${userBasicInfo.grade || 'Not specified'}
- Major/Field: ${userBasicInfo.major || 'Not specified'}
- Country: ${userBasicInfo.country || 'Not specified'}
- Language: ${userBasicInfo.language || 'Not specified'}
- Educational Program: ${userBasicInfo.educationProgram || 'Not specified'}

Please tailor the notes to be appropriate for this student's educational level and background.
`
      : '';

    let prompt = `You are an expert tutor creating detailed study notes on "${topic}" in ${subject || 'a relevant subject'}.
${userInfoSection}
Generate a well-structured, comprehensive study guide using EXACT markdown formatting as follows:

1. Use proper heading levels:
   ## For main sections (h2)
   ### For subsections (h3)

2. Lists must be properly formatted:
   - For bullet points, start lines with "- " (hyphen followed by space)
   - For numbered lists, use "1. ", "2. " etc.
   - Indent sublists with 2 spaces before the marker

3. Tables must use proper markdown table format:
   | Header 1 | Header 2 |
   |----------|----------|
   | Content  | Content  |

4. Math formulas:
   - Block math: $$ formula 

5. Code blocks:
   \`\`\`
   code here
   \`\`\`

6. Quotes:
   > Quote text here

7. Important formatting rules:
   - Leave an empty line between different sections
   - Use exact markdown syntax - no variations
   - Don't use bold/italic markers within headings
   - Start each main section with a heading
   - Keep table cells simple without formatting inside`;

    // Add file content context if provided
    if (fileContent) {
      prompt += `\n\nHere is additional context from the uploaded file that you should incorporate into the notes:\n${fileContent}\n\nPlease analyze this content and incorporate relevant information into the study notes while maintaining the specified formatting.`;
    }

    prompt += `\n\nTopic: ${topic}
Subject: ${subject || 'General'}
Complexity: ${complexity}
Style: ${style}
Additional Instructions: ${additionalInstructions || 'None'}

Generate the notes now, following the exact formatting rules above

Only return the notes, no title or any other comments
Let it just generate the useful specific things to this lesson and the users instructions , leave out everything else (no activity and no ressources)
`;

    const response = await anthropic.messages.create({
      model: "claude-3-5-haiku-20241022",
      max_tokens: 3500,
      temperature: 0.5,
      messages: [{ role: "user", content: prompt }],
    });

    const noteContent = response.content[0].text;
    const lines = noteContent.split('\n');
    const blocks = [];
    let currentTable = null;

    for (let i = 0; i < lines.length; i++) {
      const line = lines[i].trim();
      
      // Skip empty lines but add them as text blocks to maintain spacing
      if (line === '') {
        blocks.push({
          id: `note-${Date.now()}-${i}`,
          type: 'text',
          content: '',
          properties: {}
        });
        continue;
      }

      // Handle headings
      if (line.startsWith('#')) {
        const level = line.match(/^#+/)[0].length;
        const content = line.replace(/^#+\s*/, '');
        blocks.push({
          id: `note-${Date.now()}-${i}`,
          type: 'heading',
          content: content,
          properties: {
            level: level === 1 ? 'h1' : level === 2 ? 'h2' : 'h3'
          }
        });
        continue;
      }

      // Handle bullet lists
      if (line.match(/^[-*]\s/)) {
        const content = line.replace(/^[-*]\s/, '');
        blocks.push({
          id: `note-${Date.now()}-${i}`,
          type: 'bullet-list',
          content: content,
          properties: {
            indent: Math.floor((line.match(/^\s*/)[0].length) / 2)
          }
        });
        continue;
      }

      // Handle numbered lists
      if (line.match(/^\d+\.\s/)) {
        const content = line.replace(/^\d+\.\s/, '');
        blocks.push({
          id: `note-${Date.now()}-${i}`,
          type: 'numbered-list',
          content: content,
          properties: {
            indent: Math.floor((line.match(/^\s*/)[0].length) / 2)
          }
        });
        continue;
      }

      // Handle code blocks
      if (line.startsWith('```')) {
        let codeContent = [];
        i++;
        while (i < lines.length && !lines[i].trim().startsWith('```')) {
          codeContent.push(lines[i]);
          i++;
        }
        blocks.push({
          id: `note-${Date.now()}-${i}`,
          type: 'code',
          content: codeContent.join('\n'),
          properties: {}
        });
        continue;
      }

      // Handle math blocks
      if (line.startsWith('$$')) {
        const mathContent = line.replace(/^\$\$\s*|\s*\$\$$/g, '');
        blocks.push({
          id: `note-${Date.now()}-${i}`,
          type: 'math',
          content: mathContent,
          properties: {}
        });
        continue;
      }

      // Handle tables
      if (line.includes('|')) {
        if (!currentTable) {
          currentTable = {
            id: `note-${Date.now()}-${i}`,
            type: 'table',
            content: '',
            properties: {
              rows: []
            }
          };
        }
        
        // Split the line into cells and clean them
        const cells = line.split('|')
          .map(cell => cell.trim())
          .filter(cell => cell !== '');
        
        // Skip separator lines (---|---|---)
        if (!line.match(/^[\s|:-]+$/)) {
          currentTable.properties.rows.push(cells);
        }
        
        // If next line is not a table or this is the last line
        if (!lines[i + 1]?.includes('|') || i === lines.length - 1) {
          blocks.push(currentTable);
          currentTable = null;
        }
        continue;
      }

      // Handle quotes
      if (line.startsWith('>')) {
        const content = line.replace(/^>\s*/, '');
        blocks.push({
          id: `note-${Date.now()}-${i}`,
          type: 'quote',
          content: content,
          properties: {}
        });
        continue;
      }

      // Handle dividers
      if (line.match(/^[-*_]{3,}$/)) {
        blocks.push({
          id: `note-${Date.now()}-${i}`,
          type: 'divider',
          content: '',
          properties: {}
        });
        continue;
      }

      // Default to text block
      blocks.push({
        id: `note-${Date.now()}-${i}`,
        type: 'text',
        content: line,
        properties: {}
      });
    }

    return NextResponse.json({ success: true, blocks, raw: noteContent });
  } catch (error) {
    return NextResponse.json({ error: "Server error: " + (error.message || "Unknown error") }, { status: 500 });
  }
}
