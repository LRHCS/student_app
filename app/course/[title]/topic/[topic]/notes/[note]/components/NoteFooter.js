"use client";

import React, { useEffect, useRef, useState } from 'react';
import NoteSummary from './NoteSummary';
import PracticeQuestion from './PracticeQuestion';
import { FaMicrophone, FaStop, FaSave, FaTrash } from 'react-icons/fa';

function AudioNotes({ lessonId, canEdit }) {
  const [isRecording, setIsRecording] = useState(false);
  const [audioBlob, setAudioBlob] = useState(null);
  const [audioURL, setAudioURL] = useState('');
  const mediaRecorderRef = useRef(null);
  const audioChunksRef = useRef([]);

  const startRecording = async () => {
    try {
      // Check if MediaRecorder API is available
      if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
        throw new Error('Media Devices API not supported in this browser.');
      }
      
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      
      // Check if MediaRecorder is available
      if (typeof MediaRecorder === 'undefined') {
        throw new Error('MediaRecorder API not supported in this browser.');
      }
      
      const mediaRecorder = new MediaRecorder(stream);
      mediaRecorderRef.current = mediaRecorder;
      audioChunksRef.current = [];

      mediaRecorder.ondataavailable = (event) => {
        if (event.data.size > 0) {
          audioChunksRef.current.push(event.data);
        }
      };

      mediaRecorder.onstop = () => {
        if (audioChunksRef.current.length === 0) return;
        
        const audioBlob = new Blob(audioChunksRef.current, { type: 'audio/mpeg' });
        const audioUrl = URL.createObjectURL(audioBlob);
        setAudioBlob(audioBlob);
        setAudioURL(audioUrl);
      };
      
      // Make sure we get data when recording stops
      mediaRecorder.addEventListener('dataavailable', (event) => {
        if (event.data.size > 0) {
          audioChunksRef.current.push(event.data);
        }
      });

      // Set the timeslice parameter to get data during recording (every 1 second)
      mediaRecorder.start(1000);
      setIsRecording(true);
    } catch (error) {
      console.error('Error accessing microphone:', error);
      alert(`Unable to access microphone: ${error.message}`);
    }
  };

  const stopRecording = () => {
    if (mediaRecorderRef.current && isRecording) {
      try {
        mediaRecorderRef.current.stop();
        setIsRecording(false);
        
        // Stop all audio tracks
        if (mediaRecorderRef.current.stream) {
          mediaRecorderRef.current.stream.getTracks().forEach(track => track.stop());
        }
      } catch (error) {
        console.error('Error stopping recording:', error);
        setIsRecording(false);
      }
    }
  };

  const saveRecording = async () => {
    if (!audioBlob) return;
    
    try {
      // Here you would typically upload to Supabase or another storage
      // For now, we'll just download the file locally
      const a = document.createElement('a');
      a.href = audioURL;
      a.download = `audio-note-${lessonId || 'unknown'}-${new Date().toISOString().replace(/:/g, '-')}.mp3`;
      document.body.appendChild(a);
      a.click();
      
      // Reset recording after saving
      resetRecording();
    } catch (error) {
      console.error('Error saving recording:', error);
      alert('Failed to save recording. Please try again.');
    }
  };

  const resetRecording = () => {
    if (audioURL) {
      try {
        URL.revokeObjectURL(audioURL);
      } catch (error) {
        console.error('Error revoking URL:', error);
      }
    }
    setAudioURL('');
    setAudioBlob(null);
  };

  // Clean up URLs and media streams when component unmounts
  useEffect(() => {
    return () => {
      if (audioURL) {
        try {
          URL.revokeObjectURL(audioURL);
        } catch (error) {
          console.error('Error cleaning up:', error);
        }
      }
      
      if (mediaRecorderRef.current && mediaRecorderRef.current.stream) {
        try {
          mediaRecorderRef.current.stream.getTracks().forEach(track => track.stop());
        } catch (error) {
          console.error('Error stopping tracks:', error);
        }
      }
    };
  }, [audioURL]);

  return (
    <div className="audio-notes border-t border-gray-200 py-3 px-4">
      <div className="flex items-center justify-between">
        <h3 className="text-sm font-medium text-gray-700">Audio Notes</h3>
        <div className="flex space-x-3">
          {!isRecording && !audioURL && canEdit && (
            <button
              onClick={startRecording}
              className="flex items-center gap-1 bg-red-500 text-white px-3 py-1.5 rounded-md hover:bg-red-600 transition-colors"
              type="button"
            >
              <FaMicrophone className="text-sm" />
              <span className="text-xs">Record</span>
            </button>
          )}
          
          {isRecording && canEdit && (
            <button
              onClick={stopRecording}
              className="flex items-center gap-1 bg-gray-700 text-white px-3 py-1.5 rounded-md hover:bg-gray-800 transition-colors"
              type="button"
            >
              <FaStop className="text-sm" />
              <span className="text-xs">Stop</span>
            </button>
          )}
          
          {audioURL && (
            <>
              <audio src={audioURL} controls className="max-w-[200px] h-8" />
              {canEdit && (
                <>
                  <button
                    onClick={saveRecording}
                    className="flex items-center gap-1 bg-green-500 text-white px-3 py-1.5 rounded-md hover:bg-green-600 transition-colors"
                    type="button"
                  >
                    <FaSave className="text-sm" />
                    <span className="text-xs">Save</span>
                  </button>
                  <button
                    onClick={resetRecording}
                    className="flex items-center gap-1 bg-gray-500 text-white px-3 py-1.5 rounded-md hover:bg-gray-600 transition-colors"
                    type="button"
                  >
                    <FaTrash className="text-sm" />
                    <span className="text-xs">Discard</span>
                  </button>
                </>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
}

function NoteFooter({ lessonId, title, canEdit = true }) {
  const practiceRef = useRef(null);

  useEffect(() => {
    const updatePracticeHeight = () => {
      if (practiceRef.current) {
        const height = practiceRef.current.offsetHeight;
        document.documentElement.style.setProperty('--practice-height', `${height}px`);
      }
    };

    // Initial update
    updatePracticeHeight();

    // Update on resize
    const observer = new ResizeObserver(updatePracticeHeight);
    if (practiceRef.current) {
      observer.observe(practiceRef.current);
    }

    return () => {
      observer.disconnect();
    };
  }, []);

  return (
    <div className="note-footer flex-shrink-0 sticky bottom-0 bg-white z-100 max-h-[90vh] flex flex-col">
      {!canEdit && (
        <div className="bg-gray-100 text-gray-600 text-sm px-4 py-1 text-center border-t border-gray-200">
          View-only mode. You don't have permission to edit this note.
        </div>
      )}
      <div className="flex-shrink-0">
        <AudioNotes lessonId={lessonId} canEdit={canEdit} />
        <NoteSummary lessonId={lessonId} title={title} canEdit={canEdit} />
      </div>
      <div className="flex-1 overflow-auto">
        <PracticeQuestion lessonId={lessonId} title={title} canEdit={canEdit} ref={practiceRef} />
      </div>
    </div>
  );
}

export default NoteFooter; 