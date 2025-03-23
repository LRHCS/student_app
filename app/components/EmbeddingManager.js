import { useState, useEffect } from 'react';
import { useSupabaseClient } from '@supabase/auth-helpers-react';
import { generateEmbedding, updateLessonEmbeddings, updateExamEmbeddings } from '../utils/embeddingUtils';
import { FiCheckCircle, FiAlertCircle, FiLoader } from 'react-icons/fi';

/**
 * EmbeddingManager component
 * Handles generation and management of embeddings for content
 */
const EmbeddingManager = ({ 
  type = 'lesson', // 'lesson' or 'exam'
  contentId, 
  contentData,
  onComplete,
  autoUpdate = false,
  showStatus = false
}) => {
  const supabase = useSupabaseClient();
  const [status, setStatus] = useState('idle'); // 'idle', 'generating', 'success', 'error'
  const [errorMessage, setErrorMessage] = useState('');

  // Automatically generate embeddings when contentData changes if autoUpdate is true
  useEffect(() => {
    if (autoUpdate && contentId && contentData && Object.keys(contentData).length > 0) {
      generateEmbeddings();
    }
  }, [contentId, contentData, autoUpdate]);

  // Function to generate embeddings
  const generateEmbeddings = async () => {
    if (!contentId || !contentData) {
      setStatus('error');
      setErrorMessage('Missing content data or ID');
      return;
    }

    setStatus('generating');
    setErrorMessage('');

    try {
      let success = false;
      
      if (type === 'lesson') {
        success = await updateLessonEmbeddings(supabase, contentId, contentData);
      } else if (type === 'exam') {
        success = await updateExamEmbeddings(supabase, contentId, contentData);
      }

      if (success) {
        setStatus('success');
        if (onComplete) onComplete(true);
      } else {
        setStatus('error');
        setErrorMessage('Failed to update embeddings');
        if (onComplete) onComplete(false);
      }
    } catch (error) {
      console.error('Embedding generation error:', error);
      setStatus('error');
      setErrorMessage(error.message || 'Unknown error occurred');
      if (onComplete) onComplete(false, error);
    }
  };

  // Render nothing if not showing status
  if (!showStatus) {
    return null;
  }

  return (
    <div className="flex items-center mt-2">
      {status === 'generating' && (
        <div className="flex items-center text-blue-500">
          <FiLoader className="animate-spin mr-2" />
          <span className="text-sm">Generating embeddings...</span>
        </div>
      )}
      
      {status === 'success' && (
        <div className="flex items-center text-green-500">
          <FiCheckCircle className="mr-2" />
          <span className="text-sm">Embeddings updated</span>
        </div>
      )}
      
      {status === 'error' && (
        <div className="flex items-center text-red-500">
          <FiAlertCircle className="mr-2" />
          <span className="text-sm">{errorMessage || 'Error updating embeddings'}</span>
        </div>
      )}
      
      {status !== 'generating' && (
        <button
          onClick={generateEmbeddings}
          className="ml-2 px-3 py-1 text-xs bg-blue-100 hover:bg-blue-200 text-blue-800 rounded transition-colors"
        >
          Update Embeddings
        </button>
      )}
    </div>
  );
};

export default EmbeddingManager; 