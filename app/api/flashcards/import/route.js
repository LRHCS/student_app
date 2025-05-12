import { NextResponse } from 'next/server';
import { PrismaClient } from '@prisma/client';
import { createRouteHandlerClient } from '@supabase/auth-helpers-nextjs';
import { cookies } from 'next/headers';

const prisma = new PrismaClient();

export async function POST(request) {
  try {
    // Get user session using Supabase auth
    const cookieStore = cookies();
    const supabase = createRouteHandlerClient({ cookies: () => cookieStore });
    const { data: { session } } = await supabase.auth.getSession();
    
    if (!session || !session.user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    // Parse request body
    const { examId, topicId, flashcards } = await request.json();

    // Validate input
    if (!examId || !topicId || !flashcards || !Array.isArray(flashcards) || flashcards.length === 0) {
      return NextResponse.json({ error: 'Invalid request data' }, { status: 400 });
    }

    // Create flashcards in database
    const result = await prisma.$transaction(async (prisma) => {
      // Create a new flashcard set
      const flashcardSet = await prisma.flashcardSet.create({
        data: {
          name: 'Imported from Quizlet',
          userId: session.user.id,
          examId: parseInt(examId),
          topicId: parseInt(topicId),
        },
      });

      // Create all flashcards
      const createdFlashcards = await Promise.all(
        flashcards.map(async (card) => {
          return prisma.flashcard.create({
            data: {
              front: card.front,
              back: card.back,
              setId: flashcardSet.id,
              userId: session.user.id,
              examId: parseInt(examId),
              topicId: parseInt(topicId),
            },
          });
        })
      );

      return { flashcardSet, count: createdFlashcards.length };
    });

    return NextResponse.json({ 
      success: true, 
      message: `Successfully imported ${result.count} flashcards`, 
      data: result 
    });
  } catch (error) {
    console.error('Import error:', error);
    return NextResponse.json({ error: 'Failed to import flashcards' }, { status: 500 });
  }
} 