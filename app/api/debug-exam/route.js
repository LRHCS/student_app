import { createRouteHandlerClient } from '@supabase/auth-helpers-nextjs';
import { cookies } from 'next/headers';
import { NextResponse } from 'next/server';

// This is a debug endpoint to check exam data directly
export async function GET(request) {
  try {
    const url = new URL(request.url);
    const examId = url.searchParams.get('examId');
    
    if (!examId) {
      return NextResponse.json({ error: 'No examId provided' }, { status: 400 });
    }
    
    const cookieStore = cookies();
    const supabase = createRouteHandlerClient({ cookies: () => cookieStore });
    
    // Get the exam directly
    const { data: exam, error } = await supabase
      .from('exams')
      .select('*')
      .eq('id', examId)
      .single();
    
    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }
    
    if (!exam) {
      return NextResponse.json({ error: 'Exam not found' }, { status: 404 });
    }
    
    // Process and return sanitized data
    const flashcardsInfo = exam.flashcards ? {
      type: typeof exam.flashcards,
      isArray: Array.isArray(exam.flashcards),
      hasQuestions: exam.flashcards.questions ? true : false,
      questionsCount: exam.flashcards.questions ? 
        (Array.isArray(exam.flashcards.questions) ? exam.flashcards.questions.length : 'not an array') : 0,
      keys: exam.flashcards ? Object.keys(exam.flashcards) : [],
      sampleData: exam.flashcards.questions && Array.isArray(exam.flashcards.questions) && exam.flashcards.questions.length > 0 ?
        exam.flashcards.questions[0] : null
    } : 'null or undefined';
    
    return NextResponse.json({
      id: exam.id,
      title: exam.title,
      flashcardsInfo,
      // Add other useful fields but keep data minimal
      updatedAt: exam.updated_at,
    });
    
  } catch (error) {
    console.error('Debug API error:', error);
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
} 