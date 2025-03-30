import { NextResponse } from 'next/server';
import { createRouteHandlerClient } from '@supabase/auth-helpers-nextjs';
import { cookies } from 'next/headers';
import crypto from 'crypto';

/**
 * Generates a deterministic embedding vector based on text content
 * This creates a vector that can be used for testing and development
 * @param {string} text - The text to generate an embedding for
 * @returns {Array<number>} - The normalized embedding vector
 */
function generatePlaceholderEmbedding(text) {
  if (!text || typeof text !== 'string' || text.trim() === '') {
    console.warn('Empty or invalid text provided for embedding generation');
    return null;
  }

  try {
    // Create a hash of the text to ensure deterministic vectors
    const hash = crypto.createHash('sha256').update(text).digest('hex');
    
    // Generate a deterministic vector of 1536 dimensions (standard embedding size)
    const vector = new Array(1536).fill(0);
    
    // Fill the vector based on the hash
    for (let i = 0; i < hash.length - 1; i++) {
      const value = parseInt(hash.substring(i, i + 2), 16);
      const position = i * (1536 / hash.length);
      if (position < 1536) {
        vector[Math.floor(position)] = (value / 255) * 2 - 1; // Scale to range [-1, 1]
      }
    }
    
    // Normalize the vector (so it has unit length)
    const magnitude = Math.sqrt(vector.reduce((sum, val) => sum + val * val, 0));
    const normalizedVector = vector.map(val => val / magnitude);
    
    return normalizedVector;
  } catch (error) {
    console.error('Error generating placeholder embedding:', error);
    return null;
  }
}

export async function POST(request) {
  try {
    // Check auth
    const cookieStore = cookies();
    const supabase = createRouteHandlerClient({ cookies: () => cookieStore });
    
    // Verify user is authenticated
    const { data: { session } } = await supabase.auth.getSession();
    if (!session) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    // Get request data
    const { text } = await request.json();
    
    if (!text || typeof text !== 'string') {
      return NextResponse.json(
        { error: 'Missing or invalid text parameter' },
        { status: 400 }
      );
    }

    // Generate a deterministic embedding vector
    const embedding = generatePlaceholderEmbedding(text);
    
    if (!embedding) {
      return NextResponse.json(
        { error: 'Failed to generate embedding' },
        { status: 500 }
      );
    }

    // Return the embedding vector
    return NextResponse.json({ 
      embedding,
      success: true
    });
  } catch (error) {
    console.error('Error generating embedding:', error);
    return NextResponse.json(
      { error: `Failed to generate embedding: ${error.message}` },
      { status: 500 }
    );
  }
} 