'use client';

import { useState, useEffect } from 'react';
import { useSupabaseClient } from '@supabase/auth-helpers-react';
import { generateEmbedding } from '../utils/embeddingUtils';
import { FiRefreshCw, FiCheck, FiAlertTriangle, FiLoader, FiInfo } from 'react-icons/fi';

export default function LessonEmbeddingUpdater({ lessonId, content, summary, prestudy }) {
  const supabase = useSupabaseClient();
  const [status, setStatus] = useState('idle'); // idle, loading, success, error
  const [message, setMessage] = useState('');
  const [embeddingStatus, setEmbeddingStatus] = useState({
    content: false,
    summary: false,
    prestudy: false
  });

  // Check if embeddings exist when component mounts
  useEffect(() => {
    const checkEmbeddings = async () => {
      if (!lessonId) return;
      
      try {
        const { data, error } = await supabase
          .from('lessons')
          .select('content_embedding, summary_embedding, prestudy_embedding')
          .eq('id', lessonId)
          .single();
          
        if (error) throw error;
        
        setEmbeddingStatus({
          content: !!data.content_embedding,
          summary: !!data.summary_embedding,
          prestudy: !!data.prestudy_embedding
        });
      } catch (error) {
        console.error('Error checking embeddings:', error);
      }
    };
    
    checkEmbeddings();
  }, [lessonId, supabase]);

  const updateEmbeddings = async () => {
    if (!lessonId) {
      setStatus('error');
      setMessage('No lesson ID provided');
      return;
    }

    setStatus('loading');
    setMessage('Generating embeddings...');

    try {
      // Create an object to store the updates
      const updates = {
        updated_at: new Date().toISOString()
      };

      // Generate content embedding
      if (content) {
        const contentEmbedding = await generateEmbedding(content);
        if (contentEmbedding) {
          updates.content_embedding = contentEmbedding;
        }
      }

      // Generate summary embedding
      if (summary) {
        const summaryEmbedding = await generateEmbedding(summary);
        if (summaryEmbedding) {
          updates.summary_embedding = summaryEmbedding;
        }
      }

      // Generate prestudy embedding
      if (prestudy) {
        const prestudyEmbedding = await generateEmbedding(prestudy);
        if (prestudyEmbedding) {
          updates.prestudy_embedding = prestudyEmbedding;
        }
      }

      // Update the lesson with the new embeddings
      const { error } = await supabase
        .from('lessons')
        .update(updates)
        .eq('id', lessonId);

      if (error) throw error;

      // Update embedding status
      setEmbeddingStatus({
        content: !!updates.content_embedding,
        summary: !!updates.summary_embedding,
        prestudy: !!updates.prestudy_embedding
      });

      setStatus('success');
      setMessage('Embeddings updated successfully');
    } catch (error) {
      console.error('Error updating embeddings:', error);
      setStatus('error');
      setMessage(`Error: ${error.message || 'Unknown error'}`);
    }
  };

  return (
    <div className="mb-4 p-4 border rounded-lg bg-white shadow-sm">
      <h3 className="text-lg font-medium text-gray-900 mb-2">Lesson Embeddings</h3>
      
      <div className="mb-3">
        <div className="grid grid-cols-3 gap-2 mb-3">
          <div className={`p-2 rounded-md flex items-center ${embeddingStatus.content ? 'bg-green-50 text-green-700' : 'bg-gray-50 text-gray-500'}`}>
            <span className="mr-2">{embeddingStatus.content ? <FiCheck /> : <FiInfo />}</span>
            Content
          </div>
          <div className={`p-2 rounded-md flex items-center ${embeddingStatus.summary ? 'bg-green-50 text-green-700' : 'bg-gray-50 text-gray-500'}`}>
            <span className="mr-2">{embeddingStatus.summary ? <FiCheck /> : <FiInfo />}</span>
            Summary
          </div>
          <div className={`p-2 rounded-md flex items-center ${embeddingStatus.prestudy ? 'bg-green-50 text-green-700' : 'bg-gray-50 text-gray-500'}`}>
            <span className="mr-2">{embeddingStatus.prestudy ? <FiCheck /> : <FiInfo />}</span>
            Prestudy
          </div>
        </div>
        
        <div className="flex items-center">
          <div className="text-sm text-gray-600 flex-1">
            {!embeddingStatus.content && !embeddingStatus.summary && !embeddingStatus.prestudy 
              ? "This lesson doesn't have any embeddings yet. Update embeddings to enable semantic search."
              : "Update embeddings when you've made significant changes to the lesson content."}
          </div>
          
          <button
            onClick={updateEmbeddings}
            disabled={status === 'loading'}
            className={`px-4 py-2 rounded-md text-sm font-medium flex items-center ${
              status === 'loading'
                ? 'bg-gray-200 text-gray-500 cursor-not-allowed'
                : 'bg-blue-600 text-white hover:bg-blue-700'
            }`}
          >
            {status === 'loading' ? (
              <>
                <FiLoader className="mr-2 animate-spin" />
                Updating...
              </>
            ) : (
              <>
                <FiRefreshCw className="mr-2" />
                Update Embeddings
              </>
            )}
          </button>
        </div>
      </div>
      
      {status === 'success' && (
        <div className="p-3 bg-green-50 text-green-800 rounded-md flex items-center">
          <FiCheck className="mr-2" />
          {message}
        </div>
      )}
      
      {status === 'error' && (
        <div className="p-3 bg-red-50 text-red-800 rounded-md flex items-center">
          <FiAlertTriangle className="mr-2" />
          {message}
        </div>
      )}
    </div>
  );
} 