"use client";
import { useState, useEffect, useRef } from 'react';
import { MdLightbulb, MdSave, MdInfo, MdKeyboardArrowDown, MdKeyboardArrowUp } from 'react-icons/md';
import { supabase } from '../../../../../../../utils/supabase/client';
import { toast } from 'react-hot-toast';
import { useUser } from '../../../../../../../contexts/UserContext';
import { RiRobot2Line } from 'react-icons/ri';

export default function NoteHeader({ lessonId, title, canEdit, topicTitle, courseTitle }) {
  const [prestudyContent, setPrestudyContent] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [isGenerating, setIsGenerating] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');
  const [showPrestudy, setShowPrestudy] = useState(false);
  const prestudyTextareaRef = useRef(null);
  const { user } = useUser();

  // Principles for the AI prestudy
  const prestudyPrinciples = [
    "Focus on the easy stuff. Easy = your brain already knows how to make sense of it.",
    "Get familiar with new terminology (but don't memorise).",
    "Go wide. See the big picture across connected topics."
  ];

  // Fetch the prestudy content when the component mounts
  useEffect(() => {
    const fetchPrestudyContent = async () => {
      if (!lessonId) return;
      
      setIsLoading(true);
      try {
        const { data, error } = await supabase  
          .from('lessons')
          .select('prestudy')
          .eq('id', lessonId)
          .single();
          
        if (error) throw error;
        
        if (data && data.prestudy) {
          setPrestudyContent(data.prestudy);
          // Remove the auto-expansion - always start collapsed
          // setShowPrestudy(!!data.prestudy);
        }
      } catch (error) {
        console.error('Error fetching prestudy content:', error);
        setErrorMessage('Failed to load existing prestudy content');
      } finally {
        setIsLoading(false);
      }
    };
    
    fetchPrestudyContent();
  }, [lessonId]);

  // Save the prestudy content to the database
  const savePrestudy = async () => {
    if (!lessonId || !canEdit) return;
    
    setIsSaving(true);
    setErrorMessage('');
    try {
      const { error } = await supabase
        .from('lessons')
        .update({ 
          prestudy: prestudyContent,
          updated_at: new Date().toISOString()
        })
        .eq('id', lessonId);
        
      if (error) throw error;
      
      toast.success('Prestudy saved successfully');
    } catch (error) {
      console.error('Error saving prestudy content:', error);
      toast.error('Failed to save prestudy');
      setErrorMessage('Failed to save prestudy: ' + (error.message || 'Unknown error'));
    } finally {
      setIsSaving(false);
    }
  };

  // Generate prestudy content using AI
  const generatePrestudy = async () => {
    if (!lessonId || !canEdit) return;
    
    setIsGenerating(true);
    setErrorMessage('');
    
    console.log('Generating prestudy for:', {
      lessonId,
      title,
      topicTitle,
      courseTitle
    });
    
    try {
      // API call to your AI endpoint - wrap the entire fetch in try/catch for network errors
      let data;
      try {
        const response = await fetch('/api/generate-prestudy', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            lessonId,
            title,
            topicTitle,
            courseTitle,
            principles: prestudyPrinciples
          }),
        });
        
        data = await response.json();
        
        // Check for API-level error (non-success)
        if (!response.ok) {
          console.error('Error response from API:', data);
          throw new Error(data.error || 'Failed to generate prestudy content');
        }

        // Also check for application-level error
        if (!data.success) {
          console.error('Non-success response from API:', data);
          throw new Error(data.error || 'Failed to generate prestudy content');
        }
        
        // Check if we received a fallback response
        if (data.fallback) {
          console.log('API returned fallback content');
          toast.info('Using basic prestudy template - AI service unavailable');
        }
      } catch (networkError) {
        console.error('Network error during API call:', networkError);
        throw new Error('Network error: Could not connect to the AI service. Please try again later.');
      }
      
      // Handle missing prestudy in response
      if (!data.prestudy) {
        console.error('No prestudy content in response:', data);
        throw new Error('No prestudy content received');
      }
      
      // Update state with the generated content
      setPrestudyContent(data.prestudy);
      
      // Automatically expand the section if it's not already expanded
      if (!showPrestudy) {
        setShowPrestudy(true);
      }
      
      // Save the generated content
      await savePrestudy();
      
      if (!data.fallback) {
        toast.success('Prestudy generated successfully');
      }
    } catch (error) {
      console.error('Error generating prestudy content:', error);
      toast.error('Failed to generate prestudy');
      setErrorMessage('Error: ' + (error.message || 'Failed to generate prestudy'));
      
      // Set a simple fallback content if generation failed
      if (!prestudyContent) {
        setPrestudyContent(`# Prestudy Guide for "${title || 'this topic'}"

## Key Foundational Concepts:
- Focus on understanding basic concepts first
- Get familiar with terminology without trying to memorize
- Look for connections with what you already know`);
      }
    } finally {
      setIsGenerating(false);
    }
  };

  const togglePrestudy = () => {
    setShowPrestudy(!showPrestudy);
  };

  return (
    <div className="note-header sticky top-0 border-b border-gray-300 bg-white shadow-sm ">
      <div className="mx-auto">
        <div className="prestudy-section border-t border-gray-200">
          <div className="flex items-center justify-between px-3 py-1.5 md:px-4 md:py-2 cursor-pointer hover:bg-gray-50" onClick={togglePrestudy}>
            <div className="flex items-center gap-1 md:gap-2">
              <h3 className="text-sm font-medium">Prestudy Notes</h3>
            </div>
            <div className="flex items-center gap-1 md:gap-2">
              {showPrestudy ? (
                <MdKeyboardArrowUp className="text-gray-500 text-lg md:text-xl" />
              ) : (
                <MdKeyboardArrowDown className="text-gray-500 text-lg md:text-xl" />
              )}
            </div>
          </div>
          
          {showPrestudy && (
            <div className="px-3 py-2 md:px-4 md:py-3 animate-fadeIn">
              {!canEdit && (
                <div className="text-xs text-gray-500 mb-1 md:mb-2">View-only mode. You don't have permission to edit this note.</div>
              )}
              
              <div className="flex flex-col xs:flex-row xs:items-center gap-2 mb-2 justify-between">
                <div className="flex items-start xs:items-center gap-1 md:gap-2">
                  <MdInfo className="text-blue-600 text-xs md:text-sm mt-0.5 xs:mt-0" />
                  <div className="text-xs text-gray-600">
                    <span className="font-medium">Tips:</span> Focus on easy concepts, get familiar with terminology. Also Write down any questions you have.
                  </div>
                </div>
                {canEdit && (
                  <button
                    onClick={(e) => {
                      e.stopPropagation(); // Prevent toggle when clicking the button
                      generatePrestudy();
                    }}
                    disabled={isGenerating}
                    className="flex items-center gap-1 px-2 py-1 md:px-3 md:py-1.5 text-xs bg-violet-600 text-white rounded-md hover:bg-violet-700 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
                  >
                    <RiRobot2Line className="text-white text-sm md:text-xl" />
                    {isGenerating ? 'Generating...' : 'Generate AI'}
                  </button>
                )}
              </div>
              
              {errorMessage && (
                <div className="mb-2 md:mb-3 p-1.5 md:p-2 bg-red-50 border border-red-200 rounded text-xs text-red-600">
                  {errorMessage}
                </div>
              )}
              
              <div className="relative h-[15vh] md:h-[50vh] mb-1">
                <textarea
                  ref={prestudyTextareaRef}
                  value={prestudyContent}
                  onChange={(e) => setPrestudyContent(e.target.value)}
                  disabled={!canEdit || isLoading}
                  placeholder="Enter prestudy notes here or generate with AI..."
                  className="w-full h-[15vh] md:h-[50vh] p-2 md:p-3 border border-blue-200 rounded-md bg-white focus:ring-2 focus:ring-blue-300 focus:border-blue-300 focus:outline-none resize-y text-xs md:text-sm font-medium text-gray-700 notebook-paper"
                  style={{
                    backgroundImage: 'linear-gradient(#e8f4ff 1px, transparent 1px)',
                    backgroundSize: '100% 2rem',
                    backgroundPositionY: '1rem',
                    lineHeight: '2rem',
                    padding: '1rem 1rem 1rem 3.5rem',
                    borderLeft: '2px solid #fad4c0',
                  }}
                />
                
                {/* Notebook style vertical red line */}
                <div className="absolute top-0 left-0 bottom-0 w-8 md:w-10 bg-red-100 rounded-l-md" 
                    style={{ 
                      borderRight: '1px solid #e2725b',
                      opacity: 0.6
                    }}>
                </div>
                
                {isLoading && (
                  <div className="absolute inset-0 flex items-center justify-center bg-white bg-opacity-70">
                    <div className="animate-pulse text-blue-600 text-xs md:text-sm">Loading...</div>
                  </div>
                )}
              </div>
              
              {canEdit && (
                <div className="flex justify-end mt-1 md:mt-2">
                  <button
                    onClick={savePrestudy}
                    disabled={isSaving}
                    className="flex items-center gap-1 px-2 py-1 md:px-3 md:py-1.5 text-xs bg-green-600 text-white rounded-md hover:bg-green-700 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
                  >
                    <MdSave className="text-xs md:text-sm" />
                    <span>{isSaving ? 'Saving...' : 'Save'}</span>
                  </button>
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
} 