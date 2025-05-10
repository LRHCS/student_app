"use client";

import { useState, useEffect } from "react";
import { createClientComponentClient } from '@supabase/auth-helpers-nextjs';
import { useUser } from '../contexts/UserContext';
import toast from "react-hot-toast";
import { useRouter } from 'next/navigation';
import Image from "next/image";

export default function GameInvitationNotifier() {
  const { user } = useUser();
  const supabase = createClientComponentClient();
  const router = useRouter();
  const [invitations, setInvitations] = useState([]);

  // Handle accepting an invitation
  const handleAccept = async (invitation) => {
    try {
      console.log("Accepting invitation:", invitation);
      
      // Update invitation status
      const { error } = await supabase
        .from('game_invitations')
        .update({ status: 'accepted' })
        .eq('id', invitation.id);
        
      if (error) {
        console.error("Failed to accept invitation:", error);
        toast.error("Failed to accept invitation.");
        return;
      }
      
      // Remove from local state
      setInvitations(prev => prev.filter(inv => inv.id !== invitation.id));
      
      // Get the exam ID
      let examId = null;
      if (typeof invitation.metadata === 'string') {
        try {
          const parsedMetadata = JSON.parse(invitation.metadata);
          examId = parsedMetadata.exam_id;
        } catch (e) {
          console.error("Failed to parse metadata string:", e);
        }
      } else if (invitation.metadata && typeof invitation.metadata === 'object') {
        examId = invitation.metadata.exam_id;
      }
      
      // If exam ID was found, ensure the user has access
      if (examId && user) {
        console.log("Ensuring user has access to exam:", examId);
        
        try {
          // First check if user already has access by trying to read the exam
          const { data: examCheck, error: examCheckError } = await supabase
            .from('exams')
            .select('id, title')
            .eq('id', examId)
            .single();
            
          if (examCheckError) {
            console.log("User doesn't have direct access to exam, will try to grant access");
            
            // Try multiple approaches to share the exam
            
            // Approach 1: Use exam_shares table if it exists
            const { error: shareError } = await supabase
              .from('exam_shares')
              .insert({
                exam_id: examId,
                user_id: user.id,
                role: 'viewer',
                source: 'game_invitation',
                created_by: invitation.sender_id
              });
              
            if (shareError) {
              console.log("exam_shares approach failed:", shareError.message);
              
              // Approach 2: Update the shared_list array in the exams table
              const { data: examUpdate, error: examUpdateError } = await supabase
                .rpc('add_user_to_exam_shared_list', { 
                  p_exam_id: examId, 
                  p_user_id: user.id 
                });
                
              if (examUpdateError) {
                console.log("shared_list RPC approach failed:", examUpdateError.message);
                
                // Approach 3: Direct update of shared_list
                const { data: directUpdate, error: directUpdateError } = await supabase
                  .from('exams')
                  .select('shared_list')
                  .eq('id', examId)
                  .single();
                  
                if (!directUpdateError && directUpdate) {
                  // Get current shared_list
                  const currentSharedList = directUpdate.shared_list || [];
                  
                  // Add user to shared_list if not already there
                  if (!currentSharedList.includes(user.id)) {
                    const { error: updateError } = await supabase
                      .from('exams')
                      .update({ shared_list: [...currentSharedList, user.id] })
                      .eq('id', examId);
                      
                    if (updateError) {
                      console.error("All sharing approaches failed:", updateError);
                      toast.error("Failed to gain access to the exam. Try again or contact the sender.");
                      return;
                    } else {
                      console.log("Successfully shared exam using shared_list update");
                    }
                  } else {
                    console.log("User already in shared_list");
                  }
                } else {
                  console.error("Failed to read exam shared_list:", directUpdateError);
                  toast.error("Failed to gain access to the exam. Try again or contact the sender.");
                  return;
                }
              } else {
                console.log("Successfully shared exam using RPC function");
              }
            } else {
              console.log("Successfully shared exam using exam_shares table");
            }
          } else {
            console.log("User already has access to exam");
          }
          
          toast.success("Exam shared with you for this game!");
        } catch (accessError) {
          console.error("Error sharing exam:", accessError);
          toast.error("Failed to gain access to the exam. Try again or contact the sender.");
          return;
        }
      }
      
      // Show success message
      toast.success("Invitation accepted!");
      
      // Navigate to the appropriate game page
      if (invitation.game_type === 'flashcard_race') {
        // If this is from the flashcard system, we need an exam ID
        console.log("Invitation metadata:", invitation.metadata);
        
        // Try multiple ways to access the exam_id
        let examId = null;
        
        // Check if metadata is a string that needs parsing
        if (typeof invitation.metadata === 'string') {
          try {
            const parsedMetadata = JSON.parse(invitation.metadata);
            examId = parsedMetadata.exam_id;
          } catch (e) {
            console.error("Failed to parse metadata string:", e);
          }
        } 
        // If metadata is an object
        else if (invitation.metadata && typeof invitation.metadata === 'object') {
          examId = invitation.metadata.exam_id;
        }
        
        console.log("Found exam ID:", examId);
        
        if (!examId) {
          // Fallback: Get the latest invitation directly from the database to ensure we have fresh data
          const { data: latestInvitation, error: fetchError } = await supabase
            .from('game_invitations')
            .select('*')
            .eq('id', invitation.id)
            .single();
            
          if (!fetchError && latestInvitation && latestInvitation.metadata) {
            console.log("Fetched latest invitation metadata:", latestInvitation.metadata);
            
            if (typeof latestInvitation.metadata === 'string') {
              try {
                const parsedMetadata = JSON.parse(latestInvitation.metadata);
                examId = parsedMetadata.exam_id;
              } catch (e) {
                console.error("Failed to parse latest metadata string:", e);
              }
            } else {
              examId = latestInvitation.metadata.exam_id;
            }
          }
        }
        
        if (!examId) {
          toast.error("Missing game information. Please try again.");
          return;
        }
        
        // Navigate to the flashcard race game page with the invitation ID
        console.log("Navigating to game with exam ID:", examId);
        router.push(`/flashcard-race?exam_id=${examId}&invitation=${invitation.id}`);
      }
    } catch (error) {
      console.error("Error accepting invitation:", error);
      toast.error("An error occurred while accepting invitation.");
    }
  };

  // Handle declining an invitation
  const handleDecline = async (invitation) => {
    try {
      // Update invitation status
      const { error } = await supabase
        .from('game_invitations')
        .update({ status: 'declined' })
        .eq('id', invitation.id);
        
      if (error) {
        console.error("Failed to decline invitation:", error);
        toast.error("Failed to decline invitation.");
        return;
      }
      
      // Remove from local state
      setInvitations(prev => prev.filter(inv => inv.id !== invitation.id));
      
      // Show success message
      toast.success("Invitation declined");
    } catch (error) {
      console.error("Error declining invitation:", error);
      toast.error("An error occurred while declining invitation.");
    }
  };

  // Set up real-time listener for new invitations
  useEffect(() => {
    if (!user) return;
    
    // Fetch existing pending invitations first
    const fetchPendingInvitations = async () => {
      const { data, error } = await supabase
        .from('game_invitations')
        .select('*')
        .eq('receiver_id', user.id)
        .eq('status', 'pending');
        
      if (error) {
        console.error("Error fetching pending invitations:", error);
      } else if (data) {
        setInvitations(data.map(inv => ({
          ...inv,
          senderName: inv.sender_name || 'A friend'
        })));
      }
    };
    
    fetchPendingInvitations();
    
    // Listen for new invitations
    const invitationChannel = supabase
      .channel('global_invitation_notifications')
      .on(
        'postgres_changes',
        { 
          event: 'INSERT', 
          schema: 'public', 
          table: 'game_invitations',
          filter: `receiver_id=eq.${user.id}` 
        },
        (payload) => {
          // Add new invitation to the list
          setInvitations(prev => [
            ...prev, 
            {
              ...payload.new,
              senderName: payload.new.sender_name || 'A friend'
            }
          ]);
        }
      )
      .on(
        'postgres_changes',
        { 
          event: 'UPDATE', 
          schema: 'public', 
          table: 'game_invitations',
          filter: `receiver_id=eq.${user.id}` 
        },
        (payload) => {
          // If status changed, remove from the list
          if (payload.new.status !== 'pending') {
            setInvitations(prev => prev.filter(inv => inv.id !== payload.new.id));
          }
        }
      )
      .subscribe();
      
    // Cleanup subscription
    return () => {
      supabase.removeChannel(invitationChannel);
    };
  }, [user, supabase]);

  if (!user || invitations.length === 0) return null;

  return (
    <div className="fixed bottom-4 right-4 z-50 space-y-4">
      {invitations.map(invitation => (
        <div 
          key={invitation.id} 
          className="bg-white rounded-lg shadow-lg p-4 w-80 border-l-4 border-blue-500 animate-slide-in"
        >
          <div className="flex items-start">
            <div className="flex-1">
              <h3 className="font-bold text-gray-900">Game Invitation</h3>
              <p className="text-sm text-gray-600 mt-1">
                {invitation.senderName} has invited you to a {" "}
                {invitation.game_type === 'flashcard_race' ? 'Flashcard Race' : 'game'}!
              </p>
            </div>
          </div>
          <div className="mt-3 flex space-x-2">
            <button 
              onClick={() => handleAccept(invitation)}
              className="flex-1 bg-blue-500 hover:bg-blue-600 text-white py-2 px-4 rounded-md text-sm font-medium transition-colors"
            >
              Accept
            </button>
            <button 
              onClick={() => handleDecline(invitation)}
              className="flex-1 bg-gray-200 hover:bg-gray-300 text-gray-800 py-2 px-4 rounded-md text-sm font-medium transition-colors"
            >
              Decline
            </button>
          </div>
        </div>
      ))}
    </div>
  );
} 