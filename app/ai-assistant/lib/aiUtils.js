    /**
 * AI Utilities for AI assistant
 * These functions wrap the existing AI endpoints for use by the AI assistant
 */

// Generate mind map from lesson content
export async function generateMindMap(lessonId) {
  try {
    const response = await fetch('/api/generateMindMap', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ lessonId }),
    });

    const data = await response.json();
    
    if (!response.ok) {
      throw new Error(data.error || 'Error generating mind map');
    }
    
    return data;
  } catch (error) {
    console.error('Mind map generation error:', error);
    throw error;
  }
}

// Generate pre-study material
export async function generatePrestudy(lessonId, topic, course) {
  try {
    const response = await fetch('/api/generate-prestudy', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ 
        lessonId,
        topicName: topic,
        courseName: course 
      }),
    });

    const data = await response.json();
    
    if (!response.ok) {
      throw new Error(data.error || 'Error generating pre-study material');
    }
    
    return data;
  } catch (error) {
    console.error('Pre-study generation error:', error);
    throw error;
  }
}

// Generate practice questions
export async function generateQuestions(lessonId, count = 5) {
  try {
    const response = await fetch('/api/generateQuestions', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ 
        lessonId,
        questionCount: count 
      }),
    });

    const data = await response.json();
    
    if (!response.ok) {
      throw new Error(data.error || 'Error generating practice questions');
    }
    
    return data;
  } catch (error) {
    console.error('Question generation error:', error);
    throw error;
  }
}

// Generate practice exam
export async function generatePracticeExam(examId, numberOfQuestions = 10) {
  try {
    const response = await fetch('/api/generatePracticeExam', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ 
        examId,
        numberOfQuestions 
      }),
    });

    const data = await response.json();
    
    if (!response.ok) {
      throw new Error(data.error || 'Error generating practice exam');
    }
    
    return data;
  } catch (error) {
    console.error('Practice exam generation error:', error);
    throw error;
  }
}

// Generate note summary
export async function generateNoteSummary(lessonId) {
  try {
    const response = await fetch('/api/noteSummary', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ lessonId }),
    });

    const data = await response.json();
    
    if (!response.ok) {
      throw new Error(data.error || 'Error generating note summary');
    }
    
    return data;
  } catch (error) {
    console.error('Note summary generation error:', error);
    throw error;
  }
} 