/**
 * Utility functions for generating and managing embeddings
 */

/**
 * Generates an embedding for the given text using the Anthropic API
 * @param {string} text - The text to generate an embedding for
 * @returns {Promise<Array<number>|null>} - The embedding vector or null if failed
 */
export const generateEmbedding = async (text) => {
  try {
    if (!text || typeof text !== 'string' || text.trim() === '') {
      console.warn('Empty or invalid text provided for embedding generation');
      return null;
    }

    const response = await fetch('/api/generate-embedding', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ text }),
    });

    if (!response.ok) {
      const errorData = await response.json();
      console.error('Error generating embedding:', errorData);
      throw new Error(errorData.error || 'Failed to generate embedding');
    }

    const { embedding, success } = await response.json();
    
    if (!success || !embedding) {
      throw new Error('Invalid embedding response');
    }

    return embedding;
  } catch (error) {
    console.error('Embedding generation failed:', error);
    return null;
  }
};

/**
 * Updates embeddings for a lesson in the database
 * @param {object} supabase - Supabase client instance
 * @param {string} lessonId - ID of the lesson to update
 * @param {object} lessonData - Lesson data containing content, summary, and prestudy
 * @returns {Promise<boolean>} - Whether the update was successful
 */
export const updateLessonEmbeddings = async (supabase, lessonId, lessonData) => {
  try {
    const { content, summary, prestudy } = lessonData;
    const updateData = {};
    
    // Generate embeddings for each text field if it exists
    if (content) {
      const contentEmbedding = await generateEmbedding(content);
      if (contentEmbedding) {
        updateData.content_embedding = contentEmbedding;
      }
    }
    
    if (summary) {
      const summaryEmbedding = await generateEmbedding(summary);
      if (summaryEmbedding) {
        updateData.summary_embedding = summaryEmbedding;
      }
    }
    
    if (prestudy) {
      const prestudyEmbedding = await generateEmbedding(prestudy);
      if (prestudyEmbedding) {
        updateData.prestudy_embedding = prestudyEmbedding;
      }
    }
    
    // Only update if we have at least one embedding
    if (Object.keys(updateData).length > 0) {
      updateData.updated_at = new Date().toISOString();
      
      const { error } = await supabase
        .from('lessons')
        .update(updateData)
        .eq('id', lessonId);
      
      if (error) {
        console.error('Error updating lesson embeddings:', error);
        return false;
      }
      
      return true;
    }
    
    return false;
  } catch (error) {
    console.error('Failed to update lesson embeddings:', error);
    return false;
  }
};

/**
 * Updates embeddings for an exam in the database
 * @param {object} supabase - Supabase client instance
 * @param {string} examId - ID of the exam to update
 * @param {object} examData - Exam data containing flashcards
 * @returns {Promise<boolean>} - Whether the update was successful
 */
export const updateExamEmbeddings = async (supabase, examId, examData) => {
  try {
    const { flashcards } = examData;
    
    if (!flashcards) {
      console.warn('No flashcards data provided for embedding generation');
      return false;
    }
    
    // Extract text from flashcards for embedding
    let flashcardsText = '';
    
    if (typeof flashcards === 'string') {
      flashcardsText = flashcards;
    } else if (Array.isArray(flashcards)) {
      flashcardsText = flashcards.map(card => {
        if (typeof card === 'string') return card;
        return `${card.front || ''} ${card.back || ''}`;
      }).join(' ');
    } else if (typeof flashcards === 'object') {
      flashcardsText = JSON.stringify(flashcards);
    }
    
    if (!flashcardsText.trim()) {
      console.warn('Empty flashcards text after processing');
      return false;
    }
    
    // Generate embedding for flashcards
    const flashcardsEmbedding = await generateEmbedding(flashcardsText);
    
    if (!flashcardsEmbedding) {
      return false;
    }
    
    // Update the exam with the new embedding
    const { error } = await supabase
      .from('exams')
      .update({
        flashcards_embedding: flashcardsEmbedding,
        updated_at: new Date().toISOString()
      })
      .eq('id', examId);
    
    if (error) {
      console.error('Error updating exam embeddings:', error);
      return false;
    }
    
    return true;
  } catch (error) {
    console.error('Failed to update exam embeddings:', error);
    return false;
  }
}; 