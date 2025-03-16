import { createRouteHandlerClient } from '@supabase/auth-helpers-nextjs';
import { cookies } from 'next/headers';
import Anthropic from "@anthropic-ai/sdk";
import { NextResponse } from 'next/server';

// Debug info for environment variables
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
      .select("content, title")
      .eq("id", lessonId)
      .single();
    
    if (error) {
      return NextResponse.json(
        { error: "Database error: " + error.message },
        { status: 500 }
      );
    }

    const content = data?.content;
    const title = data?.title || "Main Topic";
    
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
        { error: "The note is blank. Please add some content before generating a mind map." },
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
    
    // Generate mindmap using Claude API
    let mindmapData;
    try {
      // Prepare message with or without files
      let messageContent = [
        { 
          type: "text",
          text: `You are tasked with creating a mind map structure based on a student's note. You will format your output as valid JSON that can be directly parsed without additional processing.

Here is the student's note:

<student_note>
${textContent}
</student_note>

The main topic of this note is: "${title}"

Create a JSON structure representing a mind map with: 
- [ ]  List the Key Terms
- [ ]  Outline the Terms (Main Topics, Sub Topics), Only use Keywords
    1. Grouping
        1. Put Related things together
- [ ]  Main topics
- [ ]  Find the Thought Process (Flow of ideas, know the starting point)
    - How does the main Terms relate to each other
    - Cause / Effect of something other
    - Part of something
    - Location / Timing
    1. Relational
        1. How Ideas are related together (important enough)
    2. Directional
        1. Arrow
- [ ]  Find the Relationships

The exact JSON format must be:

{
  "nodes": [
    {
      "id": "1",
      "label": "${title}",
      "isCenter": true,
      "position": { "x": 0, "y": 0 }
    },
    {
      "id": "2",
      "label": "First key concept",
      "isCenter": false,
      "position": { "x": 200, "y": -150 }
    }
    // more nodes with proper positioning
  ],
  "connections": [
    {
      "id": "connection1",
      "start": "1",
      "end": "2"
    }
    // more connections between nodes
  ]
}

Requirements:
1. The central node must have id "1" and be positioned at (0,0)
2. Generate unique IDs for other nodes (use timestamp-style numbers like "1741635096337")
3. Position nodes in a radial layout:
   - Main concept nodes: ~200-250 pixels from center
   - Detail nodes: ~400-450 pixels from center
   - Space them evenly around the circle
4. Keep node labels concise (1-5 words)
5. Ensure all connections have valid start and end node IDs
6. Do not include any comments in the JSON structure
7. No More than 3000 tokens.(This is important, do not exceed this limit), this is about 15 Nodes
8. IMPORTANT: Maintain the same language, terminology, vocabulary, and writing style as in the student's original content. If the student's notes are in a language other than English, use that same language for all node labels.
9. If there are any images or files in the note, incorporate their content into the mind map nodes as appropriate.

IMPORTANT: Your entire response must be a single, valid, parseable JSON object with no additional text, explanation, or markdown. The JSON should start with { and end with } with nothing before or after.`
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
        max_tokens: 3000,
        temperature: 0.7,
        messages: [{ role: "user", content: messageContent }]
      });
      
      // Extract and clean the response text
      let responseText = msg.content[0].text.trim();
      
      // Try to extract JSON if it's surrounded by other text
      const jsonStartIndex = responseText.indexOf('{');
      const jsonEndIndex = responseText.lastIndexOf('}');
      
      if (jsonStartIndex !== -1 && jsonEndIndex !== -1 && jsonEndIndex > jsonStartIndex) {
        responseText = responseText.substring(jsonStartIndex, jsonEndIndex + 1);
      }
      
      // Try to parse the JSON
      try {
        mindmapData = JSON.parse(responseText);
      } catch (jsonError) {
        console.error("Initial JSON parse error:", jsonError);
        
        // Last resort: Try to fix common JSON issues
        try {
          // Replace single quotes with double quotes
          let fixedText = responseText.replace(/'/g, '"');
          
          // Remove trailing commas in arrays/objects
          fixedText = fixedText.replace(/,\s*}/g, '}').replace(/,\s*]/g, ']');
          
          mindmapData = JSON.parse(fixedText);
          console.log("JSON fixed and parsed successfully");
        } catch (fixError) {
          console.error("Failed to fix JSON:", fixError);
          throw new Error("Failed to parse AI response as valid mindmap JSON");
        }
      }
      
      // Validate the JSON structure
      if (!mindmapData.nodes || !Array.isArray(mindmapData.nodes) || mindmapData.nodes.length === 0) {
        throw new Error("Invalid mindmap data: missing or empty nodes array");
      }
      
      if (!mindmapData.connections || !Array.isArray(mindmapData.connections)) {
        throw new Error("Invalid mindmap data: missing or invalid connections array");
      }
      
      // Fix missing properties or add defaults
      mindmapData.nodes = mindmapData.nodes.map((node, index) => {
        // Ensure each node has the required properties
        const fixedNode = {
          id: node.id || (index === 0 ? "1" : Date.now() + Math.floor(Math.random() * 10000).toString()),
          label: node.label || (index === 0 ? title : "Node " + index),
          isCenter: index === 0 ? true : !!node.isCenter,
          position: node.position || { x: 0, y: 0 }
        };
        
        // Ensure the central node is correctly set
        if (index === 0) {
          fixedNode.id = "1";
          fixedNode.isCenter = true;
          fixedNode.position = { x: 0, y: 0 };
          fixedNode.label = title;
        }
        
        return fixedNode;
      });
      
      // Ensure all connections reference valid nodes
      const nodeIds = new Set(mindmapData.nodes.map(n => n.id));
      mindmapData.connections = mindmapData.connections.filter(conn => {
        return nodeIds.has(conn.start) && nodeIds.has(conn.end);
      });
      
      // If there are no connections but we have nodes, create default connections
      if (mindmapData.connections.length === 0 && mindmapData.nodes.length > 1) {
        const centralNode = mindmapData.nodes.find(n => n.isCenter) || mindmapData.nodes[0];
        
        mindmapData.connections = mindmapData.nodes
          .filter(n => n.id !== centralNode.id)
          .map(n => ({
            id: n.id, 
            start: centralNode.id,
            end: n.id
          }));
      }
      
    } catch (err) {
      console.error("AI mindmap generation error:", err);
      return NextResponse.json(
        { error: "AI mindmap generation failed: " + err.message },
        { status: 500 }
      );
    }

    // Return the generated mindmap
    return NextResponse.json(mindmapData);
    
  } catch (error) {
    console.error("Unhandled error in generateMindMap API:", error);
    return NextResponse.json(
      { error: "Server error: " + (error.message || "Unknown error") },
      { status: 500 }
    );
  }
} 