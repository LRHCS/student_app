import { serve } from 'https://deno.land/std@0.177.0/http/server.ts'
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.38.4'

const ANTHROPIC_API_KEY = Deno.env.get('ANTHROPIC_API_KEY')
const SUPABASE_URL = Deno.env.get('SUPABASE_URL')
const SUPABASE_ANON_KEY = Deno.env.get('SUPABASE_ANON_KEY')
const CLAUDE_API_URL = 'https://api.anthropic.com/v1/messages'

interface RequestData {
  lesson_id: string
}

serve(async (req: Request) => {
  try {
    // Check for API key
    if (!ANTHROPIC_API_KEY) {
      return new Response(
        JSON.stringify({ error: 'Anthropic API key not configured' }),
        { status: 500, headers: { 'Content-Type': 'application/json' } }
      )
    }

    // Create a Supabase client
    const supabase = createClient(
      SUPABASE_URL!,
      SUPABASE_ANON_KEY!,
      {
        global: {
          headers: {
            Authorization: req.headers.get('Authorization')!,
          },
        },
      }
    )

    // Parse request data
    const requestData: RequestData = await req.json()
    const { lesson_id } = requestData

    if (!lesson_id) {
      return new Response(
        JSON.stringify({ error: 'lesson_id is required' }),
        { status: 400, headers: { 'Content-Type': 'application/json' } }
      )
    }

    // Fetch the note content from Supabase
    const { data: lesson, error } = await supabase
      .from('lessons')
      .select('content, title')
      .eq('id', lesson_id)
      .maybeSingle()

    if (error || !lesson) {
      return new Response(
        JSON.stringify({ error: error?.message || 'Lesson not found' }),
        { status: 404, headers: { 'Content-Type': 'application/json' } }
      )
    }

    // Parse the content (it's stored as a JSON string)
    const blocks = JSON.parse(lesson.content || '[]')
    
    // Extract text from blocks to send to Claude
    let extractedText = `Title: ${lesson.title}\n\nContent:\n`
    blocks.forEach((block: any) => {
      if (block.content && block.content.trim()) {
        const prefix = block.type === 'heading' ? '# ' : 
                       block.type === 'bullet-list' ? '• ' : ''
        extractedText += `${prefix}${block.content}\n`
      }
    })

    // Set up prompt for Claude with the Feynman Technique instruction
    const system = `You are an expert at summarizing complex information using the Feynman Technique, which involves explaining concepts in simple, clear language as if teaching to a beginner. Your summary should be exactly 2 sentences long and capture the key points in the simplest possible way.`

    // Call Anthropic API
    const response = await fetch(CLAUDE_API_URL, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-api-key': ANTHROPIC_API_KEY,
        'anthropic-version': '2023-06-01',
      },
      body: JSON.stringify({
        model: 'claude-3-5-sonnet-20240620',
        max_tokens: 150,
        system,
        messages: [
          {
            role: 'user',
            content: `Summarize the following note in exactly 2 sentences using the Feynman Technique (simple, clear language). Focus on the core concepts only:\n\n${extractedText}`
          }
        ]
      })
    })

    if (!response.ok) {
      const errorData = await response.json()
      return new Response(
        JSON.stringify({ error: 'Error calling Anthropic API', details: errorData }),
        { status: 500, headers: { 'Content-Type': 'application/json' } }
      )
    }

    const claudeResponse = await response.json()
    const summary = claudeResponse.content[0].text

    // Update the summary field in the lessons table
    const { error: updateError } = await supabase
      .from('lessons')
      .update({ summary })
      .eq('id', lesson_id)

    if (updateError) {
      return new Response(
        JSON.stringify({ error: 'Error updating summary', details: updateError }),
        { status: 500, headers: { 'Content-Type': 'application/json' } }
      )
    }

    return new Response(
      JSON.stringify({ summary }),
      { status: 200, headers: { 'Content-Type': 'application/json' } }
    )
  } catch (error) {
    console.error('Unexpected error:', error)
    return new Response(
      JSON.stringify({ error: 'Unexpected error occurred', details: error.message }),
      { status: 500, headers: { 'Content-Type': 'application/json' } }
    )
  }
}) 