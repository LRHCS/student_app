"use client";

import { useState } from "react";
import { supabase } from "../../utils/supabase/client";
import { FaPaperPlane } from "react-icons/fa";

export default function FeedbackForm({ userId, displayName }) {
    const [feedback, setFeedback] = useState("");
    const [feedbackLoading, setFeedbackLoading] = useState(false);
    const [successMessage, setSuccessMessage] = useState(null);

    async function submitFeedback(e) {
        e.preventDefault();
        
        if (!feedback.trim()) {
            return;
        }
        
        try {
            setFeedbackLoading(true);
            
            const { error } = await supabase
                .from("feedback")
                .insert({ 
                    feedback,
                    uid: userId,
                    display_name: displayName
                });
                
            if (error) throw error;
            
            setFeedback("");
            setSuccessMessage("Thank you for your feedback!");
            
            // Clear success message after 3 seconds
            setTimeout(() => {
                setSuccessMessage(null);
            }, 3000);
            
        } catch (error) {
            alert(error.message);
        } finally {
            setFeedbackLoading(false);
        }
    }

    return (
        <form onSubmit={submitFeedback} className="space-y-4">
            <div>
                <label className="block text-sm font-medium text-gray-700">
                    Share Your Feedback
                </label>
                <textarea
                    value={feedback}
                    onChange={(e) => setFeedback(e.target.value)}
                    placeholder="We'd love to hear your thoughts..."
                    rows="4"
                    className="mt-1 block w-full rounded-md border-gray-300 shadow-sm focus:border-blue-500 focus:ring-blue-500"
                    required
                />
            </div>
            
            {successMessage && (
                <div className="p-3 bg-green-50 text-green-800 rounded-md border border-green-200">
                    {successMessage}
                </div>
            )}
            
            <button
                type="submit"
                disabled={feedbackLoading}
                className="w-full flex justify-center py-2 px-4 border border-transparent rounded-md shadow-sm text-sm font-medium text-white bg-blue-600 hover:bg-blue-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-blue-500 items-center gap-2"
            >
                {feedbackLoading ? (
                    "Submitting..."
                ) : (
                    <>
                        <FaPaperPlane /> Submit Feedback
                    </>
                )}
            </button>
        </form>
    );
} 