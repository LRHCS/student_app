"use client";

import React, { useState, useEffect, useRef } from "react";
import { supabase } from "../../../../../../../utils/supabase/client";
import { MdKeyboardArrowUp, MdKeyboardArrowDown, MdEdit, MdSave, MdClose } from 'react-icons/md';
import Anthropic from "@anthropic-ai/sdk";
import { toast } from "react-hot-toast";
import { RiAiGenerate } from "react-icons/ri";

function NoteSummary({ lessonId, title, canEdit = true, isMobile = false }) {
  const [summary, setSummary] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [isExpanded, setIsExpanded] = useState(false);
  const [isEditing, setIsEditing] = useState(false);
  const [tempSummary, setTempSummary] = useState("");
  // New state variables for typing animation
  const [displayedSummary, setDisplayedSummary] = useState("");
  const [isTyping, setIsTyping] = useState(false);
  const [typingIndex, setTypingIndex] = useState(0);
  const summaryPreviewRef = useRef(null);
  
  // Function to get appropriate preview length based on screen size
  const getPreviewLength = () => {
    if (isMobile) {
      return window.innerWidth < 640 ? 15 : 25;
    }
    return 30;
  };
  
  const [previewLength, setPreviewLength] = useState(getPreviewLength());
  
  // Update preview length on window resize
  useEffect(() => {
    const handleResize = () => {
      setPreviewLength(getPreviewLength());
    };
    
    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, [isMobile]);

  const anthropic = new Anthropic({
    apiKey: process.env.NEXT_PUBLIC_ANTHROPIC_API_KEY,
    dangerouslyAllowBrowser: true
  });

  useEffect(() => {
    let isMounted = true;

    const fetchData = async () => {
      if (!lessonId) return;
      setIsLoading(true);
      
      try {
        const { data, error } = await supabase
          .from("lessons")
          .select("summary, last_summary_update")
          .eq("id", lessonId)
          .maybeSingle();

        if (error) throw error;
        if (isMounted) {
          setSummary(data?.summary || "");
          setDisplayedSummary(data?.summary || "");
        }
      } catch (error) {
        console.error("Error fetching summary:", error);
      } finally {
        if (isMounted) {
          setIsLoading(false);
        }
      }
    };

    fetchData();

    return () => {
      isMounted = false;
    };
  }, [lessonId]);

  // Typing animation effect
  useEffect(() => {
    if (isTyping && typingIndex < summary.length) {
      const typingTimer = setTimeout(() => {
        setDisplayedSummary(prev => prev + summary.charAt(typingIndex));
        setTypingIndex(prev => prev + 1);
      }, 30); // Adjust speed here (lower = faster)
      
      return () => clearTimeout(typingTimer);
    } else if (typingIndex >= summary.length) {
      setIsTyping(false);
      setTypingIndex(0);
    }
  }, [isTyping, typingIndex, summary]);

  const handleSave = async () => {
    // Get current timestamp in ISO format
    const now = new Date().toISOString();
    
    const { error } = await supabase
      .from("lessons")
      .update({ 
        summary: tempSummary,
        last_summary_update: now
      })
      .eq("id", lessonId);

    if (error) {
      console.error("Error updating summary:", error);
      toast.error("Failed to save summary. Please try again.");
    } else {
      setSummary(tempSummary);
      setDisplayedSummary(tempSummary);
      setIsEditing(false);
      toast.success("Summary saved successfully!");
    }
  };

  const handleGenerateSummary = async () => {
    try {
      setIsLoading(true);
      
      // Check if the lesson ID exists
      if (!lessonId) {
        toast.error("Missing lesson information. Please try again later.");
        return;
      }
      
      const response = await fetch("/api/noteSummary", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ lessonId }),
      });
      
      // Handle non-JSON responses (like HTML error pages)
      const contentType = response.headers.get("content-type");
      if (!contentType || !contentType.includes("application/json")) {
        throw new Error("Server error: Received non-JSON response");
      }
      
      const data = await response.json();
      
      if (!response.ok) {
        throw new Error(data.error || `Error: ${response.status}`);
      }
      
      if (data.summary) {
        setTempSummary(data.summary);
        setSummary(data.summary);
        // Reset displayed summary and start typing animation
        setDisplayedSummary("");
        setTypingIndex(0);
        setIsTyping(true);
        toast.success("Summary generated successfully!");
        
        // Get current timestamp in ISO format
        const now = new Date().toISOString();
        
        // Also save to database with timestamp
        const { error } = await supabase
          .from("lessons")
          .update({ 
            summary: data.summary,
            last_summary_update: now
          })
          .eq("id", lessonId);
          
        if (error) {
          console.error("Error saving generated summary:", error);
          toast.warning("Summary generated but couldn't be saved to database.");
        }
      } else {
        throw new Error("No summary was generated");
      }
    } catch (error) {
      console.error("Error generating summary:", error);
      toast.error(error.message || "Failed to generate summary. Please try again.");
    } finally {
      setIsLoading(false);
    }
  };

  const handleEdit = () => {
    if (!canEdit) return;
    setTempSummary(summary);
    setIsEditing(true);
  };

  const handleCancel = () => {
    setIsEditing(false);
    setTempSummary("");
  };

  const fetchNoteDetails = async (noteId) => {
    const { data: note } = await supabase
      .from('notes')
      .select(`
        *,
        topics(title),
        courses(title)
      `)
      .eq('uid', noteId)
      .single();

    return note;
  };

  return (
    <div className="bg-white border-t border-gray-200 relative">
      <div 
        className="flex items-center justify-between px-3 py-1.5 md:px-4 md:py-2 bg-gray-100 cursor-pointer hover:bg-gray-200"
        onClick={() => setIsExpanded(!isExpanded)}
      >
        <div className="flex items-center gap-1 md:gap-2">
          {isExpanded ? <MdKeyboardArrowDown size={18} /> : <MdKeyboardArrowUp size={18} />}
          <span className="text-sm font-medium">Note Summary</span>
        </div>
        <div className="flex items-center gap-1 md:gap-2 overflow-hidden">
          {!isExpanded && summary && (
            <span className="text-xs md:text-sm truncate max-w-[180px] md:max-w-[250px]" ref={summaryPreviewRef}>
              {summary.length > previewLength ? summary.substring(0, previewLength) + "..." : summary}
            </span>
          )}
        </div>
      </div>

      {isExpanded && (
        <div className="w-full bg-white border-t border-gray-200 shadow-lg">
          <div className="p-2 md:p-4">
            {isLoading ? (
              <div className="flex justify-center">
                <div className="w-5 h-5 md:w-6 md:h-6 border-2 border-blue-500 border-t-transparent rounded-full animate-spin"></div>
              </div>
            ) : isEditing ? (
              <div className="space-y-2">
                <textarea
                  value={tempSummary}
                  onChange={(e) => setTempSummary(e.target.value)}
                  placeholder="Write your summary here..."
                  className="w-full border rounded p-2 min-h-[80px] md:min-h-[100px] resize-none text-sm"
                />
                <div className="flex gap-2">
                  <button
                    onClick={handleSave}
                    className="flex items-center gap-1 bg-blue-500 text-white px-2 py-1 rounded text-xs md:text-sm hover:bg-blue-600"
                  >
                    <MdSave size={14} />
                    Save
                  </button>
                  <button
                    onClick={handleCancel}
                    className="flex items-center gap-1 bg-gray-300 text-black px-2 py-1 rounded text-xs md:text-sm hover:bg-gray-400"
                  >
                    <MdClose size={14} />
                    Cancel
                  </button>
                </div>
              </div>
            ) : (
              <div>
                <div className="flex flex-col md:flex-row md:justify-between md:items-start gap-2 mb-2">
                  <p className="text-xs md:text-sm text-gray-700 whitespace-pre-wrap">
                    {isTyping ? displayedSummary : (summary || (canEdit ? "No summary yet. Click edit to add one." : "No summary available."))}
                    {isTyping && <span className="animate-pulse">|</span>}
                  </p>
                  <div className="flex items-center gap-2 flex-wrap">
                  <button
                    onClick={handleGenerateSummary}
                    className="flex items-center gap-1 bg-violet-500 text-white px-2 py-1 rounded text-xs md:text-sm hover:bg-violet-600"
                    disabled={isLoading || isTyping}
                  >
                    {isLoading ? (
                      <>
                        <div className="w-3 h-3 md:w-4 md:h-4 border-2 border-white border-t-transparent rounded-full animate-spin"></div>
                        <span>Generating...</span>
                      </>
                    ) : isTyping ? (
                      <>
                        <div className="w-3 h-3 md:w-4 md:h-4 border-2 border-white border-t-transparent rounded-full animate-spin"></div>
                        <span>Typing...</span>
                      </>
                    ) : (
                      <>
                        <RiAiGenerate size={14} /> AI-Generate
                      </>
                    )}
                  </button>
                  {canEdit && (
                    <button
                      onClick={handleEdit}
                      className="flex items-center border border-gray-300 gap-1 bg-gray-100 text-gray-700 px-2 py-1 rounded text-xs md:text-sm hover:bg-gray-200"
                      disabled={isTyping}
                    >
                      <MdEdit size={14} />
                      Edit
                    </button>
                  )}
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

export default NoteSummary; 