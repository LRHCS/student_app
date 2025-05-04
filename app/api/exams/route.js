import { createRouteHandlerClient } from '@supabase/auth-helpers-nextjs';
import { cookies } from 'next/headers';
import { NextResponse } from 'next/server';

// Create a new exam
export async function POST(request) {
  const supabase = createRouteHandlerClient({ cookies });
  
  // Get the current user
  const { data: { user }, error: userError } = await supabase.auth.getUser();
  
  if (userError || !user) {
    return NextResponse.json(
      { error: 'You must be logged in to create an exam' },
      { status: 401 }
    );
  }
  
  try {
    // Get data from request
    const { title, date, courseId, topics } = await request.json();
    
    // Validate required fields
    if (!title || !date) {
      return NextResponse.json(
        { error: 'Title and date are required' },
        { status: 400 }
      );
    }
    
    // Insert the exam
    const { data: examData, error: examError } = await supabase
      .from('exams')
      .insert({
        title: title,
        uid: user.id,
        date: date,
        status: 0,
        shared_list: []
      })
      .select('id')
      .single();
    
    if (examError) {
      console.error('Error creating exam:', examError);
      return NextResponse.json(
        { error: 'Failed to create exam' },
        { status: 500 }
      );
    }
    
    // Create topics and link them to the exam if provided
    if (topics && topics.length > 0) {
      const topicPromises = topics.map(async (topicTitle) => {
        // Create topic
        const { data: topicData, error: topicError } = await supabase
          .from('topics')
          .insert({
            title: topicTitle,
            course_id: courseId || null,
            uid: user.id
          })
          .select('id')
          .single();
          
        if (topicError) {
          console.error('Error creating topic:', topicError);
          return null;
        }
        
        // Link topic to exam in the topic_exams table
        if (topicData) {
          const { error: linkError } = await supabase
            .from('topic_exams')
            .insert({
              topic_id: topicData.id,
              exam_id: examData.id
            });
            
          if (linkError) {
            console.error('Error linking topic to exam:', linkError);
          }
          
          return topicData;
        }
        
        return null;
      });
      
      await Promise.all(topicPromises);
    }
    
    return NextResponse.json({
      success: true,
      examId: examData.id
    });
    
  } catch (error) {
    console.error('Error in exam creation:', error);
    return NextResponse.json(
      { error: 'An unexpected error occurred' },
      { status: 500 }
    );
  }
}

// Update an existing exam
export async function PUT(request) {
  const supabase = createRouteHandlerClient({ cookies });
  
  // Get the current user
  const { data: { user }, error: userError } = await supabase.auth.getUser();
  
  if (userError || !user) {
    return NextResponse.json(
      { error: 'You must be logged in to update an exam' },
      { status: 401 }
    );
  }
  
  try {
    // Get data from request
    const { examId, title, date, courseId, topics } = await request.json();
    
    // Validate required fields
    if (!examId || !title || !date) {
      return NextResponse.json(
        { error: 'Exam ID, title, and date are required' },
        { status: 400 }
      );
    }
    
    // Verify the exam exists and belongs to the user
    const { data: existingExam, error: examCheckError } = await supabase
      .from('exams')
      .select('id')
      .eq('id', examId)
      .eq('uid', user.id)
      .single();
      
    if (examCheckError || !existingExam) {
      return NextResponse.json(
        { error: 'Exam not found or you do not have permission to update it' },
        { status: 404 }
      );
    }
    
    // Update the exam
    const { error: updateError } = await supabase
      .from('exams')
      .update({
        title: title,
        date: date,
        updated_at: new Date().toISOString()
      })
      .eq('id', examId);
      
    if (updateError) {
      console.error('Error updating exam:', updateError);
      return NextResponse.json(
        { error: 'Failed to update exam' },
        { status: 500 }
      );
    }
    
    // Get the existing topic relationships
    const { data: existingTopicExams, error: topicExamsError } = await supabase
      .from('topic_exams')
      .select('topic_id')
      .eq('exam_id', examId);
      
    if (!topicExamsError) {
      // Delete existing topic relationships for this exam
      await supabase
        .from('topic_exams')
        .delete()
        .eq('exam_id', examId);
        
      // Collect the topic IDs to check if we need to delete orphaned topics
      const topicIds = existingTopicExams.map(te => te.topic_id);
      
      // Create new topics and link them to the exam if provided
      if (topics && topics.length > 0) {
        const topicPromises = topics.map(async (topicTitle) => {
          // Create topic
          const { data: topicData, error: topicError } = await supabase
            .from('topics')
            .insert({
              title: topicTitle,
              course_id: courseId || null,
              uid: user.id
            })
            .select('id')
            .single();
            
          if (topicError) {
            console.error('Error creating topic:', topicError);
            return null;
          }
          
          // Link topic to exam in the topic_exams table
          if (topicData) {
            const { error: linkError } = await supabase
              .from('topic_exams')
              .insert({
                topic_id: topicData.id,
                exam_id: examId
              });
              
            if (linkError) {
              console.error('Error linking topic to exam:', linkError);
            }
            
            return topicData;
          }
          
          return null;
        });
        
        await Promise.all(topicPromises);
      }
      
      // Check if any of the previous topics are now orphaned (not linked to any exams)
      if (topicIds.length > 0) {
        for (const topicId of topicIds) {
          const { count, error: countError } = await supabase
            .from('topic_exams')
            .select('*', { count: 'exact' })
            .eq('topic_id', topicId);
            
          if (!countError && count === 0) {
            // Topic is orphaned, check if it's used elsewhere before deleting
            const { count: usageCount, error: usageError } = await supabase
              .from('topic_exams')
              .select('*', { count: 'exact' })
              .eq('topic_id', topicId);
              
            if (!usageError && usageCount === 0) {
              // Safe to delete the orphaned topic
              await supabase
                .from('topics')
                .delete()
                .eq('id', topicId)
                .eq('uid', user.id); // Only delete if it belongs to the user
            }
          }
        }
      }
    }
    
    return NextResponse.json({
      success: true,
      examId: examId
    });
    
  } catch (error) {
    console.error('Error in exam update:', error);
    return NextResponse.json(
      { error: 'An unexpected error occurred' },
      { status: 500 }
    );
  }
}

// Delete an exam
export async function DELETE(request) {
  const supabase = createRouteHandlerClient({ cookies });
  
  // Get exam ID from query parameter
  const { searchParams } = new URL(request.url);
  const examId = searchParams.get('id');
  
  if (!examId) {
    return NextResponse.json(
      { error: 'Exam ID is required' },
      { status: 400 }
    );
  }
  
  // Get the current user
  const { data: { user }, error: userError } = await supabase.auth.getUser();
  
  if (userError || !user) {
    return NextResponse.json(
      { error: 'You must be logged in to delete an exam' },
      { status: 401 }
    );
  }
  
  try {
    // Verify the exam exists and belongs to the user
    const { data: existingExam, error: examCheckError } = await supabase
      .from('exams')
      .select('id')
      .eq('id', examId)
      .eq('uid', user.id)
      .single();
      
    if (examCheckError || !existingExam) {
      return NextResponse.json(
        { error: 'Exam not found or you do not have permission to delete it' },
        { status: 404 }
      );
    }
    
    // Get the topic relationships before deleting
    const { data: topicExams, error: topicExamsError } = await supabase
      .from('topic_exams')
      .select('topic_id')
      .eq('exam_id', examId);
    
    const topicIds = topicExamsError ? [] : topicExams.map(te => te.topic_id);
    
    // Delete topic relationships
    await supabase
      .from('topic_exams')
      .delete()
      .eq('exam_id', examId);
    
    // Delete the exam
    const { error: deleteError } = await supabase
      .from('exams')
      .delete()
      .eq('id', examId)
      .eq('uid', user.id);
      
    if (deleteError) {
      console.error('Error deleting exam:', deleteError);
      return NextResponse.json(
        { error: 'Failed to delete exam' },
        { status: 500 }
      );
    }
    
    // Check for orphaned topics and delete them if necessary
    if (topicIds.length > 0) {
      for (const topicId of topicIds) {
        const { count, error: countError } = await supabase
          .from('topic_exams')
          .select('*', { count: 'exact' })
          .eq('topic_id', topicId);
          
        if (!countError && count === 0) {
          // Topic is orphaned, delete it
          await supabase
            .from('topics')
            .delete()
            .eq('id', topicId)
            .eq('uid', user.id); // Only delete if it belongs to the user
        }
      }
    }
    
    return NextResponse.json({
      success: true
    });
    
  } catch (error) {
    console.error('Error in exam deletion:', error);
    return NextResponse.json(
      { error: 'An unexpected error occurred' },
      { status: 500 }
    );
  }
}

// Get user exams
export async function GET(request) {
  const supabase = createRouteHandlerClient({ cookies });
  
  // Get the current user
  const { data: { user }, error: userError } = await supabase.auth.getUser();
  
  if (userError || !user) {
    return NextResponse.json(
      { error: 'You must be logged in to view exams' },
      { status: 401 }
    );
  }
  
  try {
    // Get user's exams
    const { data: exams, error } = await supabase
      .from('exams')
      .select(`
        id, 
        title, 
        date, 
        status,
        topic_exams(
          topic_id,
          topics(id, title)
        )
      `)
      .eq('uid', user.id)
      .order('date', { ascending: true });
    
    if (error) {
      console.error('Error fetching exams:', error);
      return NextResponse.json(
        { error: 'Failed to fetch exams' },
        { status: 500 }
      );
    }
    
    return NextResponse.json({ exams });
    
  } catch (error) {
    console.error('Error in fetching exams:', error);
    return NextResponse.json(
      { error: 'An unexpected error occurred' },
      { status: 500 }
    );
  }
} 