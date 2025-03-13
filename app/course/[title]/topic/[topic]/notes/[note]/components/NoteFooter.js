"use client";

import React, { useEffect, useRef, useState } from 'react';
import NoteSummary from './NoteSummary';
import PracticeQuestion from './PracticeQuestion';
import { FaMicrophone, FaStop, FaSave, FaTrash, FaFileAlt, FaPlay } from 'react-icons/fa';
import { useSupabaseClient } from '@supabase/auth-helpers-react';

function AudioNotes({ lessonId, canEdit }) {
  const [isRecording, setIsRecording] = useState(false);
  const [audioBlob, setAudioBlob] = useState(null);
  const [audioURL, setAudioURL] = useState('');
  const [existingAudios, setExistingAudios] = useState([]);
  const [isTranscribing, setIsTranscribing] = useState(false);
  const [transcript, setTranscript] = useState('');
  const [isLoading, setIsLoading] = useState(true);
  const mediaRecorderRef = useRef(null);
  const audioChunksRef = useRef([]);
  const { supabase } = useSupabaseClient();

  // Fetch existing audio notes when component mounts
  useEffect(() => {
    if (lessonId) {
      fetchExistingAudioNotes();
    }
  }, [lessonId]);

  // Fetch existing audio notes from Supabase storage
  const fetchExistingAudioNotes = async () => {
    try {
      setIsLoading(true);
      const { data: { user } } = await supabase.auth.getUser();
      
      if (!user?.id) {
        setIsLoading(false);
        return;
      }

      // List all files in the audio_note bucket with path containing lessonId
      const { data, error } = await supabase.storage
        .from('audio_note')
        .list(`${user.id}/${lessonId}`);

      if (error) {
        console.error('Error fetching audio notes:', error);
        setIsLoading(false);
        return;
      }

      // Filter audio files only (mp3)
      const audioFiles = data.filter(file => file.name.endsWith('.mp3'));
      setExistingAudios(audioFiles);
      setIsLoading(false);
    } catch (error) {
      console.error('Error checking for existing audio notes:', error);
      setIsLoading(false);
    }
  };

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

  const transcribeAudio = async () => {
    if (!audioBlob) return;
    
    try {
      setIsTranscribing(true);
      
      // Check if Web Speech API is available
      if (!window.SpeechRecognition && !window.webkitSpeechRecognition) {
        throw new Error('Speech recognition is not supported in this browser.');
      }
      
      // Create a SpeechRecognition instance
      const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
      const recognition = new SpeechRecognition();
      
      // Configure recognition
      recognition.continuous = true;
      recognition.interimResults = true;
      recognition.lang = 'en-US'; // Set language (you might want to make this configurable)
      
      let fullTranscript = '';
      
      recognition.onresult = (event) => {
        let interimTranscript = '';
        
        for (let i = event.resultIndex; i < event.results.length; i++) {
          const transcript = event.results[i][0].transcript;
          if (event.results[i].isFinal) {
            fullTranscript += transcript + ' ';
          } else {
            interimTranscript += transcript;
          }
        }
        
        setTranscript(fullTranscript + interimTranscript);
      };
      
      recognition.onerror = (event) => {
        console.error('Speech recognition error:', event.error);
        setIsTranscribing(false);
      };
      
      recognition.onend = () => {
        setIsTranscribing(false);
      };
      
      // Since we can't directly feed an audio blob to Web Speech API,
      // we'll play the audio and have the recognition listen to it
      const audio = new Audio(audioURL);
      audio.play();
      
      recognition.start();
      
      // Stop recognition when audio ends
      audio.onended = () => {
        recognition.stop();
      };
      
    } catch (error) {
      console.error('Error transcribing audio:', error);
      alert(`Unable to transcribe audio: ${error.message}`);
      setIsTranscribing(false);
    }
  };

  const saveRecording = async () => {
    if (!audioBlob) return;
    
    try {
      // Get current user
      const { data: { user } } = await supabase.auth.getUser();
      if (!user?.id) {
        throw new Error('User is not authenticated');
      }

      // Create file name with timestamp
      const timestamp = new Date().toISOString();
      const fileName = `audio-note-${timestamp}.mp3`;
      const filePath = `${user.id}/${lessonId}/${fileName}`;
      
      // Upload audio file to Supabase storage
      const { error: uploadError } = await supabase.storage
        .from('audio_note')
        .upload(filePath, audioBlob);

      if (uploadError) {
        throw uploadError;
      }

      // If we have a transcript, save it as well
      if (transcript) {
        const transcriptFileName = `audio-note-${timestamp}.txt`;
        const transcriptPath = `${user.id}/${lessonId}/${transcriptFileName}`;
        
        // Create a text file with the transcript
        const transcriptBlob = new Blob([transcript], { type: 'text/plain' });
        
        // Upload transcript to Supabase storage
        const { error: transcriptError } = await supabase.storage
          .from('audio_note')
          .upload(transcriptPath, transcriptBlob);

        if (transcriptError) {
          console.error('Error uploading transcript:', transcriptError);
          // Continue even if transcript upload fails
        }
      }

      // Refresh the list of audio notes
      await fetchExistingAudioNotes();
      
      // Reset recording and transcript
      resetRecording();
      setTranscript('');
      
    } catch (error) {
      console.error('Error saving recording:', error);
      alert('Failed to save recording. Please try again.');
    }
  };

  const playExistingAudio = async (fileName) => {
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user?.id) return;
      
      // Get the public URL for the audio file
      const { data } = supabase.storage
        .from('audio_note')
        .getPublicUrl(`${user.id}/${lessonId}/${fileName}`);
      
      if (data) {
        // Create and play audio element
        const audio = new Audio(data.publicUrl);
        audio.play();
      }
    } catch (error) {
      console.error('Error playing audio:', error);
      alert('Error playing audio file.');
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
    setTranscript('');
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
      <div className="flex items-center justify-between mb-3">
        <h3 className="text-sm font-medium text-gray-700">Audio Notes</h3>
        <div className="flex space-x-3">
          {!isRecording && !audioURL && canEdit && (
            <button
              onClick={startRecording}
              className="flex items-center gap-1 bg-red-500 text-white px-3 py-1.5 rounded-md hover:bg-red-600 transition-colors"
              type="button"
              disabled={isLoading}
            >
              <FaMicrophone className="text-sm" />
              <span className="text-xs">{isLoading ? 'Loading...' : 'Record'}</span>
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
                  {!transcript && !isTranscribing && (
                    <button
                      onClick={transcribeAudio}
                      className="flex items-center gap-1 bg-blue-500 text-white px-3 py-1.5 rounded-md hover:bg-blue-600 transition-colors"
                      type="button"
                    >
                      <FaFileAlt className="text-sm" />
                      <span className="text-xs">Transcribe</span>
                    </button>
                  )}
                  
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
      
      {isTranscribing && (
        <div className="mt-2 mb-3">
          <div className="flex items-center">
            <span className="text-sm text-blue-500 mr-2">Transcribing...</span>
            <div className="animate-spin h-4 w-4 border-2 border-blue-500 rounded-full border-t-transparent"></div>
          </div>
        </div>
      )}
      
      {transcript && (
        <div className="mt-2 mb-3 p-3 bg-gray-50 rounded-md">
          <h4 className="text-xs font-medium text-gray-500 mb-1">Transcript:</h4>
          <p className="text-sm text-gray-700">{transcript}</p>
        </div>
      )}
      
      {/* Display existing audio notes */}
      {existingAudios.length > 0 && (
        <div className="mt-3">
          <h4 className="text-xs font-medium text-gray-500 mb-2">Saved Audio Notes:</h4>
          <div className="space-y-2">
            {existingAudios.map((audio, index) => (
              <div key={index} className="flex items-center p-2 bg-gray-50 rounded-md">
                <button
                  onClick={() => playExistingAudio(audio.name)}
                  className="flex items-center gap-1 text-blue-500 hover:text-blue-700"
                >
                  <FaPlay className="text-xs" />
                  <span className="text-xs">{audio.name}</span>
                </button>
              </div>
            ))}
          </div>
        </div>
      )}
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