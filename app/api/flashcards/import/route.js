import { NextResponse } from 'next/server';
import { createRouteHandlerClient } from '@supabase/auth-helpers-nextjs';
import { cookies } from 'next/headers';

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
    if (!examId || !flashcards || !Array.isArray(flashcards) || flashcards.length === 0) {
      return NextResponse.json({ error: 'Invalid request data' }, { status: 400 });
    }

    // First, get the current exam to check if it exists and belongs to the user
    const { data: exam, error: examError } = await supabase
      .from('exams')
      .select('id, flashcards')
      .eq('id', examId)
      .eq('uid', session.user.id)
      .single();

    if (examError || !exam) {
      return NextResponse.json({ 
        error: 'Exam not found or you do not have permission to update it',
        details: examError?.message 
      }, { status: 404 });
    }

    // Prepare the flashcards data
    const formattedFlashcards = flashcards.map((card, index) => ({
      id: `imported-${Date.now()}-${index}`,
      question: card.front,
      answer: card.back,
      rating: "New",
      interval: 0,
      lastRated: new Date().toISOString(),
      nextReview: new Date().toISOString(),
      starred: false
    }));

    // Update the existing flashcards array or create a new one
    let updatedFlashcardsData;
    
    if (Array.isArray(exam.flashcards)) {
      // Previous format was direct array - convert to questions object
      updatedFlashcardsData = { 
        questions: [...formattedFlashcards] 
      };
    } else if (exam.flashcards?.questions && Array.isArray(exam.flashcards.questions)) {
      // Already has questions array
      updatedFlashcardsData = {
        questions: [...exam.flashcards.questions, ...formattedFlashcards]
      };
    } else {
      // No existing flashcards or invalid format
      updatedFlashcardsData = {
        questions: formattedFlashcards
      };
    }

    // Update the exam with the new flashcards
    const { data: updatedExam, error: updateError } = await supabase
      .from('exams')
      .update({ 
        flashcards: updatedFlashcardsData,
        updated_at: new Date().toISOString()
      })
      .eq('id', examId)
      .select()
      .single();

    if (updateError) {
      return NextResponse.json({ 
        error: 'Failed to update exam with new flashcards',
        details: updateError.message 
      }, { status: 500 });
    }

    return NextResponse.json({ 
      success: true, 
      message: `Successfully imported ${formattedFlashcards.length} flashcards`, 
      data: {
        count: formattedFlashcards.length,
        examId
      }
    });
  } catch (error) {
    console.error('Import error:', error);
    return NextResponse.json({ error: 'Failed to import flashcards', details: error.message }, { status: 500 });
  }
} 