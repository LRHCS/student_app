"use client";

import { useState, useEffect, useRef, useCallback, Suspense } from "react";
import { MdArrowBack, MdCheck, MdClose, MdRefresh, MdTimer, MdInfo } from "react-icons/md";
import { FaTrophy } from "react-icons/fa";
import { FiUser, FiUsers } from "react-icons/fi";
import confetti from "canvas-confetti";
import toast from "react-hot-toast";
import Image from "next/image";
import { createClientComponentClient } from '@supabase/auth-helpers-nextjs';
import { useUser } from '../contexts/UserContext';
import { useSearchParams } from 'next/navigation';
import Link from "next/link";

// Game invitation notification component
function GameInvitationNotification({ invitation, onAccept, onDecline }) {
  return (
    <div className="fixed bottom-4 right-4 bg-white rounded-lg shadow-lg p-4 z-50 w-80 border-l-4 border-blue-500 animate-slide-in">
      <div className="flex items-start">
        <div className="flex-1">
          <h3 className="font-bold text-gray-900">Game Invitation</h3>
          <p className="text-sm text-gray-600 mt-1">
            {invitation.senderName} has invited you to a Flashcard Race game!
          </p>
        </div>
      </div>
      <div className="mt-3 flex space-x-2">
        <button 
          onClick={onAccept}
          className="flex-1 bg-blue-500 hover:bg-blue-600 text-white py-2 px-4 rounded-md text-sm font-medium transition-colors"
        >
          Accept
        </button>
        <button 
          onClick={onDecline}
          className="flex-1 bg-gray-200 hover:bg-gray-300 text-gray-800 py-2 px-4 rounded-md text-sm font-medium transition-colors"
        >
          Decline
        </button>
      </div>
    </div>
  );
}

// SearchParams wrapper to safely use search params
function FlashcardRaceGameContent({ flashcards, onBack, practiceMode, userId, examId }) {
  const searchParams = useSearchParams();
  
  return (
    <FlashcardRaceGameInner 
      flashcards={flashcards}
      onBack={onBack}
      practiceMode={practiceMode}
      userId={userId}
      examId={examId}
      searchParams={searchParams}
    />
  );
}

// Main component with suspense
export default function FlashcardRaceGame(props) {
  return (
    <Suspense fallback={<div className="flex items-center justify-center min-h-screen"><div className="animate-spin w-10 h-10 border-4 border-blue-500 border-t-transparent rounded-full"></div></div>}>
      <FlashcardRaceGameContent {...props} />
    </Suspense>
  );
}

// Inner component that handles all the logic
function FlashcardRaceGameInner({ flashcards, onBack, practiceMode, userId, examId, searchParams }) {
  // Get friends from user context
  const { friends: contextFriends, user } = useUser();
  const supabase = createClientComponentClient();
  
  // Game state
  const [gameState, setGameState] = useState("setup"); // setup, waiting, waiting_room, playing, player1win, player2win
  const [currentCard, setCurrentCard] = useState(null);
  const [cardIndex, setCardIndex] = useState(0);
  const [inputValue, setInputValue] = useState("");
  const [progress, setProgress] = useState({
    player1: 0,
    player2: 0,
  });
  const [timeElapsed, setTimeElapsed] = useState(0);
  const [recentAnswers, setRecentAnswers] = useState([]);
  const [answerOptions, setAnswerOptions] = useState([]);
  const [selectedOption, setSelectedOption] = useState(null);
  const [gameMode, setGameMode] = useState("typing"); // typing or matching
  
  // Waiting room states
  const [readyStatus, setReadyStatus] = useState({
    player1: false,  // Current user
    player2: false   // Opponent
  });
  const [reviewCardIndex, setReviewCardIndex] = useState(0);
  
  // Multiplayer settings
  const [opponentType, setOpponentType] = useState("ai"); // ai or friend
  const [selectedFriendId, setSelectedFriendId] = useState(null);
  const [opponentName, setOpponentName] = useState("AI");
  const [opponentAvatar, setOpponentAvatar] = useState(null);
  
  // Invitation system
  const [sentInvitation, setSentInvitation] = useState(null);
  const [receivedInvitation, setReceivedInvitation] = useState(null);
  const [invitationStatus, setInvitationStatus] = useState(null);
  
  // Game session for multiplayer
  const [gameSession, setGameSession] = useState(null);
  const [isPlayer1, setIsPlayer1] = useState(true); // Whether current user is player1 in the session
  
  // Exam info
  const [examTitle, setExamTitle] = useState("");

  useEffect(() => {
    // Fetch exam details if examId is provided
    const fetchExamDetails = async () => {
      if (examId) {
        try {
          const { data, error } = await supabase
            .from('exams')
            .select('title')
            .eq('id', examId)
            .single();
            
          if (data && !error) {
            setExamTitle(data.title);
          }
        } catch (error) {
          console.error("Error fetching exam details:", error);
        }
      }
    };
    
    fetchExamDetails();
  }, [examId, supabase]);
  
  // Refs
  const timerRef = useRef(null);
  const inputRef = useRef(null);
  const aiTimerRef = useRef(null);
  const gameContainerRef = useRef(null);
  
  // AI behavior settings
  const aiAnswerTime = { min: 2000, max: 5000 }; // Time range for AI to answer
  const aiCorrectRate = 0.7; // 70% chance to answer correctly

  // Calculate level from XP
  const calculateLevel = (xp) => {
    if (!xp) return 1;
    return Math.floor(Math.sqrt(xp / 100)) + 1;
  };

  // Get color for level indicator based on level
  const getLevelColor = (level) => {
    if (level >= 100) return 'bg-yellow-500';
    if (level >= 80) return 'bg-orange-500';
    if (level >= 60) return 'bg-red-500';
    if (level >= 40) return 'bg-purple-500';
    if (level >= 20) return 'bg-indigo-500';
    if (level >= 10) return 'bg-blue-500';
    if (level >= 5) return 'bg-green-500';
    return 'bg-gray-500';
  };

  // Check URL for invitation parameter
  useEffect(() => {
    const checkForInvitation = async () => {
      const invitationId = searchParams.get('invitation');
      
      if (invitationId) {
        console.log("Found invitation ID in URL:", invitationId);
        
        // Fetch invitation details
        const { data: invitation, error } = await supabase
          .from('game_invitations')
          .select('*')
          .eq('id', invitationId)
          .single();
          
        if (error) {
          console.error("Error fetching invitation:", error);
          return;
        }
        
        console.log("Fetched invitation details:", invitation);
        
        if (invitation) {
          // Set opponent information
          const isSender = invitation.sender_id === user?.id;
          const opponentId = isSender ? invitation.receiver_id : invitation.sender_id;
          
          // Find opponent in friends list
          const opponent = contextFriends.find(f => f.id === opponentId);
          
          setOpponentName(opponent?.display_name || (isSender ? "Friend" : invitation.sender_name));
          setOpponentAvatar(opponent?.avatar || null);
          setOpponentType("friend");
          
          // Enter waiting room
          setGameState("waiting_room");
        }
      }
    };
    
    if (user) {
      checkForInvitation();
    }
  }, [user, contextFriends, supabase, searchParams]);

  // Send game invitation to friend
  const sendInvitation = async () => {
    if (!selectedFriendId || !user) return;
    
    try {
      // Get the exam ID either from props or from the first flashcard
      const gameExamId = examId || (flashcards[0] && flashcards[0].exam_id) || null;
      
      console.log("Sending invitation with exam ID:", gameExamId);
      
      if (!gameExamId) {
        console.error("No exam ID available for invitation");
        toast.error("Cannot send invitation: missing exam information.");
        return false;
      }
      
      const invitation = {
        sender_id: user.id,
        receiver_id: selectedFriendId,
        status: 'pending',
        game_type: 'flashcard_race',
        sent_at: new Date().toISOString(),
        sender_name: user.display_name || 'A friend',
        metadata: {
          exam_id: gameExamId
        }
      };
      
      console.log("Invitation object:", invitation);
      
      // Save the invitation to the database
      const { data, error } = await supabase
        .from('game_invitations')
        .insert(invitation)
        .select()
        .single();
      
      if (error) {
        console.error("Failed to send invitation:", error);
        toast.error("Failed to send invitation to friend.");
        return false;
      }
      
      console.log("Saved invitation:", data);
      
      // Set the sent invitation
      setSentInvitation(data);
      setInvitationStatus('waiting');
      setGameState('waiting');
      
      // Show toast notification
      toast.success(`Invitation sent to ${selectedFriendId === data.receiver_id ? contextFriends.find(f => f.id === selectedFriendId)?.display_name || 'your friend' : 'your friend'}`);
      
      return true;
    } catch (error) {
      console.error("Error sending invitation:", error);
      toast.error("An error occurred while sending invitation.");
      return false;
    }
  };
  
  // Effect to listen for invitation acceptance
  useEffect(() => {
    if (!sentInvitation || !user) return;
    
    console.log("Setting up listener for invitation acceptance");
    
    // Listen for changes to the sent invitation
    const invitationChannel = supabase
      .channel(`sent-invitation-${sentInvitation.id}`)
      .on(
        'postgres_changes',
        { 
          event: 'UPDATE', 
          schema: 'public', 
          table: 'game_invitations',
          filter: `id=eq.${sentInvitation.id}`
        },
        (payload) => {
          console.log("Invitation updated:", payload.new);
          
          // If invitation is accepted, enter the waiting room instead of waiting state
          if (payload.new.status === 'accepted') {
            // Get the friend who accepted
            const acceptingFriend = contextFriends.find(f => f.id === payload.new.receiver_id);
            
            // Set up the game with the friend who accepted
            setOpponentName(acceptingFriend?.display_name || "Friend");
            setOpponentAvatar(acceptingFriend?.avatar || null);
            
            // Enter waiting room
            setGameState("waiting_room");
            
            toast.success("Your friend accepted the game invitation! Both players please get ready.");
          } 
          else if (payload.new.status === 'declined') {
            setInvitationStatus('declined');
            setGameState("setup");
            setSentInvitation(null);
            toast.error("Your friend declined the game invitation.");
          }
        }
      )
      .subscribe();
      
    return () => {
      supabase.removeChannel(invitationChannel);
    };
  }, [sentInvitation, user, contextFriends, supabase]);

  // Listen for opponent's ready status
  useEffect(() => {
    if (gameState !== "waiting_room" || !user) return;
    
    // Get invitation ID either from URL (when joining as receiver) or from state (when sending)
    let invitationId = searchParams.get('invitation') || (sentInvitation?.id);
    
    if (!invitationId) return;
    
    console.log("Setting up ready status listener for invitation:", invitationId);
    
    // Subscribe to changes on this invitation
    const channel = supabase
      .channel(`invitation-${invitationId}`)
      .on(
        'postgres_changes',
        { 
          event: 'UPDATE', 
          schema: 'public', 
          table: 'game_invitations',
          filter: `id=eq.${invitationId}`
        },
        async (payload) => {
          console.log("Invitation updated for ready status check:", payload.new);
          
          // Check ready states
          const invitation = payload.new;
          const isSender = invitation.sender_id === user?.id;
          
          const senderReady = invitation.metadata?.sender_ready || false;
          const receiverReady = invitation.metadata?.receiver_ready || false;
          
          console.log("Ready status:", { senderReady, receiverReady, isSender });
          
          // Update opponent ready status
          setReadyStatus({
            player1: isSender ? senderReady : receiverReady,
            player2: isSender ? receiverReady : senderReady
          });
          
          // If both are ready, start the game after 3 seconds
          if (senderReady && receiverReady) {
            console.log("Both players ready, starting game in 3 seconds");
            toast.success("Both players ready! Starting game in 3 seconds...");
            setTimeout(() => {
              console.log("Starting game after both players ready");
              startPlayingGame();
            }, 3000);
          }
        }
      )
      .subscribe();
      
    // Initial status check
    const checkInitialStatus = async () => {
      try {
        const { data: invitation, error } = await supabase
          .from('game_invitations')
          .select('*')
          .eq('id', invitationId)
          .single();
          
        if (error || !invitation) {
          console.error("Error fetching invitation for initial status check:", error);
          return;
        }
        
        console.log("Initial invitation state:", invitation);
        
        const isSender = invitation.sender_id === user?.id;
        const senderReady = invitation.metadata?.sender_ready || false;
        const receiverReady = invitation.metadata?.receiver_ready || false;
        
        // Update ready status based on current user's role
        setReadyStatus({
          player1: isSender ? senderReady : receiverReady,
          player2: isSender ? receiverReady : senderReady
        });
        
        // Store invitation for later use
        if (!sentInvitation) {
          setSentInvitation(invitation);
        }
        
        // Check if both are already ready (in case we missed the update)
        if (senderReady && receiverReady) {
          console.log("Both players already ready on initial check, starting game");
          toast.success("Both players ready! Starting game...");
          startPlayingGame();
        }
      } catch (error) {
        console.error("Error in initial status check:", error);
      }
    };
    
    checkInitialStatus();
      
    return () => {
      supabase.removeChannel(channel);
    };
  }, [gameState, user, supabase, sentInvitation, searchParams]);

  // Handle user marking themselves as ready
  const handleReady = async () => {
    try {
      // Get the invitation ID either from URL or from state
      let invitationId = searchParams.get('invitation') || (sentInvitation?.id);
      
      if (!invitationId) {
        console.error("No invitation ID found for ready status update");
        return;
      }
      
      console.log("Updating ready status for invitation:", invitationId);
      
      // Fetch current invitation state
      const { data: invitation } = await supabase
        .from('game_invitations')
        .select('*')
        .eq('id', invitationId)
        .single();
        
      if (!invitation) {
        console.error("Invitation not found");
        return;
      }
      
      // Determine if current user is sender or receiver
      const isSender = invitation.sender_id === user?.id;
      const playerField = isSender ? 'sender_ready' : 'receiver_ready';
      
      console.log(`User is ${isSender ? 'sender' : 'receiver'}, updating ${playerField}`);
      
      // Get existing metadata
      const currentMetadata = invitation.metadata || {};
      
      // Update invitation with ready status
      const updates = {
        metadata: {
          ...currentMetadata,
          [playerField]: true
        }
      };
      
      console.log("Updating invitation with:", updates);
      
      const { error } = await supabase
        .from('game_invitations')
        .update(updates)
        .eq('id', invitationId);
        
      if (error) {
        console.error("Error updating ready status:", error);
        toast.error("Failed to update ready status");
        return;
      }
      
      // Update local state
      setReadyStatus(prev => ({
        ...prev,
        player1: true
      }));
      
      toast.success("You're ready! Waiting for opponent...");
      
    } catch (error) {
      console.error("Error marking as ready:", error);
      toast.error("Failed to update ready status");
    }
  };
  
  // Start game with selected settings
  const startGame = async () => {
    // If playing against a friend, send invitation first
    if (opponentType === "friend" && selectedFriendId) {
      const invitationSent = await sendInvitation();
      if (!invitationSent) return;
      
      // Don't start the game yet, wait for invitation to be accepted
      return;
    }
    
    // Otherwise, play vs AI or continue as normal
    if (opponentType === "ai" || !selectedFriendId) {
      setOpponentName("AI");
      setOpponentAvatar(null);
      
      // Give AI a head start in competitive mode
      setProgress({
        player1: 0,
        player2: practiceMode ? 0 : 10,
      });
      
      // Start playing immediately for AI mode
      startPlayingGame();
    }
  };
  
  // Create a game session when both players are ready
  const createGameSession = async () => {
    try {
      // Get invitation ID either from URL or from state
      let invitationId = searchParams.get('invitation') || (sentInvitation?.id);
      
      if (!invitationId) {
        console.error("No invitation ID found for creating game session");
        return;
      }
      
      // Get the invitation to determine player IDs
      const { data: invitation } = await supabase
        .from('game_invitations')
        .select('*')
        .eq('id', invitationId)
        .single();
        
      if (!invitation) {
        console.error("Invitation not found");
        return;
      }
      
      // Check if a session already exists for this invitation
      const { data: existingSession } = await supabase
        .from('flashcard_race_sessions')
        .select('*')
        .eq('invitation_id', invitationId)
        .maybeSingle();
      
      if (existingSession) {
        console.log("Found existing game session:", existingSession);
        setGameSession(existingSession);
        setIsPlayer1(user.id === existingSession.player1_id);
        return existingSession;
      }
      
      // Create the game session
      const { data: session, error } = await supabase
        .from('flashcard_race_sessions')
        .insert({
          invitation_id: invitationId,
          player1_id: invitation.sender_id,
          player2_id: invitation.receiver_id,
          player1_progress: 0,
          player2_progress: 0,
          player1_recent_answers: [],
          player2_recent_answers: [],
          player1_card_index: 0,
          player2_card_index: 0,
          state: 'playing'
        })
        .select()
        .single();
        
      if (error) {
        console.error("Error creating game session:", error);
        return;
      }
      
      console.log("Game session created:", session);
      
      // Store session and determine if current user is player1
      setGameSession(session);
      setIsPlayer1(user.id === session.player1_id);
      
      return session;
    } catch (error) {
      console.error("Error in createGameSession:", error);
    }
  };
  
  // Get session by invitation ID
  const getSessionByInvitationId = async (invitationId) => {
    if (!invitationId) return null;
    
    try {
      const { data, error } = await supabase
        .from('flashcard_race_sessions')
        .select('*')
        .eq('invitation_id', invitationId)
        .maybeSingle();
        
      if (error) {
        console.error("Error fetching session by invitation ID:", error);
        return null;
      }
      
      return data;
    } catch (error) {
      console.error("Error in getSessionByInvitationId:", error);
      return null;
    }
  };

  // Subscribe to game session updates
  const subscribeToGameSession = (invitationId) => {
    if (!invitationId) return null;
    
    console.log("Subscribing to game session for invitation:", invitationId);
    
    try {
      const channel = supabase
        .channel(`game-session-${invitationId}`)
        .on(
          'postgres_changes',
          {
            event: '*', // Listen for all events
            schema: 'public',
            table: 'flashcard_race_sessions',
            filter: `invitation_id=eq.${invitationId}`
          },
          (payload) => {
            if (!payload.new) return;
            console.log("Game session updated:", payload.new);
            
            // Update local state based on session data
            const session = payload.new;
            setGameSession(session);
            
            // Update progress
            setProgress({
              player1: session.player1_progress,
              player2: session.player2_progress
            });
            
            // Update recent answers
            const player1Answers = session.player1_recent_answers || [];
            const player2Answers = session.player2_recent_answers || [];
            
            // Combine and sort by time
            const combinedAnswers = [...player1Answers, ...player2Answers]
              .sort((a, b) => new Date(b.time) - new Date(a.time))
              .slice(0, 5);
              
            setRecentAnswers(combinedAnswers);
            
            // Check for game end
            if (session.state === 'finished' && session.winner) {
              const userWon = session.winner === user.id;
              handleGameEnd(userWon ? "player1win" : "player2win");
            }
            
            // Update card index for current player if needed
            if (isPlayer1 && session.player1_card_index !== cardIndex) {
              setCardIndex(session.player1_card_index);
              setCurrentCard(flashcards[session.player1_card_index % flashcards.length]);
              setGameMode(Math.random() > 0.5 ? "typing" : "matching");
            } else if (!isPlayer1 && session.player2_card_index !== cardIndex) {
              setCardIndex(session.player2_card_index);
              setCurrentCard(flashcards[session.player2_card_index % flashcards.length]);
              setGameMode(Math.random() > 0.5 ? "typing" : "matching");
            }
          }
        )
        .subscribe();
        
      return channel;
    } catch (error) {
      console.error("Error subscribing to game session:", error);
      return null;
    }
  };
  
  // Actually start the gameplay
  const startPlayingGame = async () => {
    console.log("startPlayingGame called with:", { opponentType, practiceMode, gameState });
    
    // Get invitation ID for multiplayer
    let invitationId = null;
    if (opponentType === "friend" && !practiceMode) {
      invitationId = searchParams.get('invitation') || (sentInvitation?.id);
    }
    
    // Create or get game session if playing with a friend
    if (opponentType === "friend" && !practiceMode && invitationId) {
      console.log("Creating/getting game session for multiplayer with invitation:", invitationId);
      
      // First check if a session already exists
      let session = await getSessionByInvitationId(invitationId);
      
      if (!session) {
        console.log("No existing session found, creating new one");
        session = await createGameSession();
      } else {
        console.log("Using existing session:", session);
        setGameSession(session);
        setIsPlayer1(user.id === session.player1_id);
      }
      
      if (!session) {
        console.error("Failed to create or get game session");
        toast.error("Failed to start game. Please try again.");
        return;
      }
      
      console.log("Game session ready:", session.id);
      
      // Subscribe to the session immediately
      const sessionChannel = subscribeToGameSession(invitationId);
      
      // Store channel in ref for cleanup
      if (sessionChannel) {
        console.log("Subscription to game session established");
      }
    }
    
    // Update game state to playing
    console.log("Setting game state to playing");
    setGameState("playing");
    
    // Initialize the first card
    if (flashcards.length > 0) {
      console.log("Setting initial card");
      setCurrentCard(flashcards[0]);
      setGameMode(Math.random() > 0.5 ? "typing" : "matching");
    }
    
    // Start the timer
    console.log("Starting timer");
    if (timerRef.current) {
      clearInterval(timerRef.current);
    }
    timerRef.current = setInterval(() => {
      setTimeElapsed(prev => prev + 1);
    }, 1000);
    
    // Start AI answering if playing against AI in multiplayer mode
    if (opponentType === "ai" && !practiceMode) {
      console.log("Starting AI answering");
      scheduleAiAnswer();
    }
  };
  
  // Navigate to next/previous flashcard in review mode
  const navigateReviewCards = (direction) => {
    if (direction === 'next') {
      setReviewCardIndex(prev => (prev + 1) % flashcards.length);
    } else {
      setReviewCardIndex(prev => (prev - 1 + flashcards.length) % flashcards.length);
    }
  };
  
  // Accept an invitation (for the receiver)
  const acceptInvitation = async () => {
    if (!receivedInvitation) return;
    
    try {
      // Update the invitation status in the database
      const { error } = await supabase
        .from('game_invitations')
        .update({ status: 'accepted' })
        .eq('id', receivedInvitation.id);
        
      if (error) {
        console.error("Failed to accept invitation:", error);
        toast.error("Failed to accept invitation.");
        return;
      }
      
      // Update local state
      setInvitationStatus('accepted');
      
      // Set up the game with the friend who sent the invitation
      const invitingSender = contextFriends.find(f => f.id === receivedInvitation.sender_id);
      
      setOpponentName(invitingSender?.display_name || receivedInvitation.sender_name || "Friend");
      setOpponentAvatar(invitingSender?.avatar || null);
      setOpponentType("friend");
      
      // Enter waiting room instead of starting the game immediately
      setGameState("waiting_room");
      
      // Clear notification
      setReceivedInvitation(null);
      
      toast.success("You've joined the game. Please review the flashcards and mark yourself as ready when you want to start.");
      
    } catch (error) {
      console.error("Error accepting invitation:", error);
      toast.error("An error occurred while accepting invitation.");
    }
  };
  
  // Decline an invitation
  const declineInvitation = async () => {
    if (!receivedInvitation) return;
    
    try {
      // Update the invitation status in the database
      const { error } = await supabase
        .from('game_invitations')
        .update({ status: 'declined' })
        .eq('id', receivedInvitation.id);
        
      if (error) {
        console.error("Failed to decline invitation:", error);
        toast.error("Failed to decline invitation.");
        return;
      }
      
      // Clear notification
      setReceivedInvitation(null);
      
      toast.success("Invitation declined");
      
    } catch (error) {
      console.error("Error declining invitation:", error);
      toast.error("An error occurred while declining invitation.");
    }
  };
  
  // Listen for game invitations and status changes
  useEffect(() => {
    if (!user) return;
    
    // Listen for new invitations sent to this user
    const invitationChannel = supabase
      .channel('invitation_notifications')
      .on(
        'postgres_changes',
        { 
          event: 'INSERT', 
          schema: 'public', 
          table: 'game_invitations',
          filter: `receiver_id=eq.${user.id}` 
        },
        (payload) => {
          // Check if invitation came from a study group chat
          const invitationFromChat = payload.new.metadata?.group_id;
          
          // Only show notification for non-chat invitations
          if (!invitationFromChat) {
            // Show notification for new invitation
            setReceivedInvitation({
              ...payload.new,
              senderName: payload.new.sender_name || 'A friend'
            });
          }
        }
      )
      .on(
        'postgres_changes',
        { 
          event: 'UPDATE', 
          schema: 'public', 
          table: 'game_invitations',
          filter: `sender_id=eq.${user.id}` 
        },
        (payload) => {
          // Handle status updates for invitations you've sent
          if (sentInvitation && payload.new.id === sentInvitation.id) {
            if (payload.new.status === 'accepted') {
              setInvitationStatus('accepted');
              
              // Get the friend who accepted
              const acceptingFriend = contextFriends.find(f => f.id === payload.new.receiver_id);
              
              // Set up the game with the friend who accepted
              setOpponentName(acceptingFriend?.display_name || "Friend");
              setOpponentAvatar(acceptingFriend?.avatar || null);
              
              // Enter waiting room instead of starting the game immediately
              setGameState("waiting_room");
              
              toast.success("Your friend accepted the game invitation! Both players please get ready.");
            } 
            else if (payload.new.status === 'declined') {
              setInvitationStatus('declined');
              setGameState("setup");
              setSentInvitation(null);
              toast.error("Your friend declined the game invitation.");
            }
          }
        }
      )
      .subscribe();
      
    // Cleanup subscription
    return () => {
      supabase.removeChannel(invitationChannel);
    };
  }, [user, sentInvitation, supabase, contextFriends, flashcards]);
  
  // Effect to prepare game cards when game starts
  useEffect(() => {
    if (gameState === "playing" && flashcards.length > 0) {
      console.log("FlashcardRaceGame initialized with", flashcards.length, "flashcards");
      
      // Ensure we have enough cards for the game by repeating them if needed
      let gameCards = [...flashcards];
      
      // If we have fewer than 10 cards, repeat them to ensure a better game experience
      if (gameCards.length < 10) {
        console.log("Not enough flashcards, repeating to reach minimum count");
        while (gameCards.length < 10) {
          // Add copies of the existing cards until we have enough
          const cardsToAdd = gameCards.length < 5 ? 
            gameCards.map(card => ({...card, id: `${card.id}_copy_${Math.random()}`})) : 
            [];
          gameCards = [...gameCards, ...cardsToAdd];
          
          // Safety check to avoid infinite loop
          if (gameCards.length === flashcards.length) break;
        }
        console.log("After repeating, have", gameCards.length, "cards for the game");
      }
    }
    
    return () => {
      clearInterval(timerRef.current);
      if (aiTimerRef.current) {
        clearTimeout(aiTimerRef.current);
      }
    };
  }, [flashcards, gameState]);
  
  // Generate answer options when current card changes in matching mode
  useEffect(() => {
    if (gameState === "playing" && gameMode === "matching" && currentCard) {
      generateAnswerOptions();
    }
  }, [currentCard, gameMode, gameState]);
  
  // Generate multiple choice options
  const generateAnswerOptions = () => {
    // Always include the correct answer
    const correctAnswer = currentCard.answer;
    
    // Get 3 other random answers from other cards
    const otherAnswers = flashcards
      .filter(card => card.id !== currentCard.id)
      .map(card => card.answer)
      .filter(answer => answer !== correctAnswer) // Ensure no duplicates of correct answer
      .sort(() => Math.random() - 0.5) // Shuffle
      .slice(0, 3); // Take up to 3
    
    // Combine and shuffle
    const options = [correctAnswer, ...otherAnswers].sort(() => Math.random() - 0.5);
    
    setAnswerOptions(options);
    setSelectedOption(null); // Reset selection
  };
  
  // Handle option selection
  const handleOptionSelect = (option) => {
    setSelectedOption(option);
  };
  
  // Handle keyboard input for submitting answer
  const handleKeyDown = (e) => {
    if (e.key === "Enter") {
      // Compare input with answer
      const userAnswer = inputValue.trim().toLowerCase();
      const correctAnswer = currentCard.answer.trim().toLowerCase();
      const isCorrect = userAnswer === correctAnswer;
      handleAnswer(isCorrect);
    }
  };
  
  // Handle submit after selecting an option
  const handleSubmitOption = () => {
    if (selectedOption === null) return;
    
    const isCorrect = selectedOption === currentCard.answer;
    handleAnswer(isCorrect);
  };
  
  // Schedule AI answer in multiplayer mode
  const scheduleAiAnswer = () => {
    if (practiceMode || opponentType !== "ai" || gameState !== "playing") return;
    
    // Clear any existing timer
    if (aiTimerRef.current) {
      clearTimeout(aiTimerRef.current);
    }
    
    // Set random delay between answers (2-5 seconds)
    const randomTime = Math.floor(
      Math.random() * (aiAnswerTime.max - aiAnswerTime.min) + aiAnswerTime.min
    );
    
    console.log(`AI will answer in ${randomTime}ms`);
    
    // Schedule the AI answer
    aiTimerRef.current = setTimeout(() => {
      handleAiAnswer();
    }, randomTime);
  };
  
  // Handle AI answering
  const handleAiAnswer = () => {
    if (gameState !== "playing") return;
    
    console.log("AI is answering now!");
    
    // Determine if AI answers correctly based on a simple 50/50 chance
    const randomValue = Math.floor(Math.random() * 101); // Random number between 0-100
    const isCorrect = randomValue <= 50; // 0-50 is correct, 51-100 is wrong
    
    console.log(`AI answered ${isCorrect ? "correctly" : "incorrectly"} (random value: ${randomValue})`);
    
    // Update AI progress
    const newProgress = {
      ...progress,
      player2: Math.max(0, Math.min(progressGoal, progress.player2 + (isCorrect ? correctMovement : incorrectMovement)))
    };
    
    setProgress(newProgress);
    
    // Add to recent answers
    setRecentAnswers(prev => [
      { 
        player_id: 'ai',
        player_name: opponentName,
        isCorrect, 
        time: new Date() 
      },
      ...prev.slice(0, 4)
    ]);
    
    // Check for win condition
    if (newProgress.player2 >= progressGoal) {
      handleGameEnd("player2win");
      return;
    }
    
    // Schedule next AI answer
    scheduleAiAnswer();
  };
  
  // Process user answer
  const handleAnswer = async (isCorrect) => {
    console.log("User answered:", isCorrect ? "correct" : "incorrect");
    
    // Clear input and selection
    setInputValue("");
    setSelectedOption(null);
    
    // If playing with a friend online, update game session
    if (opponentType === "friend" && !practiceMode && gameSession) {
      await updateGameSession(isCorrect);
      
      // Show feedback toast
      if (isCorrect) {
        toast.success("Correct!");
      } else {
        toast.error("Incorrect!");
      }
      
      // No need to update local state as subscription will handle that
      return;
    }
    
    // For AI mode or practice mode, update local state
    const newProgress = {
      ...progress,
      player1: Math.max(0, Math.min(progressGoal, progress.player1 + (isCorrect ? correctMovement : incorrectMovement)))
    };
    
    setProgress(newProgress);
    
    // Add to recent answers
    setRecentAnswers(prev => [
      { 
        player_id: user.id,
        player_name: user.display_name || "You",
        isCorrect, 
        time: new Date() 
      },
      ...prev.slice(0, 4)
    ]);
    
    // Show feedback toast
    if (isCorrect) {
      toast.success("Correct!");
    } else {
      toast.error("Incorrect!");
    }
    
    // Move to next card and randomize game mode again
    const nextIndex = (cardIndex + 1) % flashcards.length;
    setCardIndex(nextIndex);
    setCurrentCard(flashcards[nextIndex]);
    setGameMode(Math.random() > 0.5 ? "typing" : "matching");
    
    // Check for win condition
    if (newProgress.player1 >= progressGoal) {
      handleGameEnd("player1win");
      return;
    }
  };
  
  // Handle game end
  const handleGameEnd = async (result) => {
    setGameState(result);
    clearInterval(timerRef.current);
    if (aiTimerRef.current) {
      clearTimeout(aiTimerRef.current);
    }
    
    // Clean up the game session after a short delay to ensure results are recorded
    if (gameSession?.id) {
      setTimeout(async () => {
        try {
          await supabase
            .from('flashcard_race_sessions')
            .delete()
            .eq('id', gameSession.id);
            
          console.log("Game session deleted after completion:", gameSession.id);
        } catch (error) {
          console.error("Error deleting game session after completion:", error);
        }
      }, 5000); // 5 second delay to allow any final updates to sync
    }
    
    // Shoot confetti if player wins
    if (result === "player1win") {
      const duration = 3 * 1000;
      const animationEnd = Date.now() + duration;
      
      const randomInRange = (min, max) => {
        return Math.random() * (max - min) + min;
      };
      
      const interval = setInterval(() => {
        const timeLeft = animationEnd - Date.now();
        
        if (timeLeft <= 0) {
          return clearInterval(interval);
        }
        
        const particleCount = 50 * (timeLeft / duration);
        
        confetti({
          particleCount,
          origin: { x: randomInRange(0.1, 0.3), y: 0.5 },
          angle: randomInRange(55, 125),
          spread: randomInRange(50, 70),
          colors: ['#FFD700', '#FFA500', '#FF4500'],
        });
        
        confetti({
          particleCount,
          origin: { x: randomInRange(0.7, 0.9), y: 0.5 },
          angle: randomInRange(55, 125),
          spread: randomInRange(50, 70),
          colors: ['#00BFFF', '#1E90FF', '#0000FF'],
        });
      }, 250);
    }
  };
  
  // Restart the game
  const handleRestart = async () => {
    // Clean up any active game sessions
    if (gameSession?.id) {
      try {
        // Delete the game session when restarting
        await supabase
          .from('flashcard_race_sessions')
          .delete()
          .eq('id', gameSession.id);
          
        console.log("Game session deleted on restart:", gameSession.id);
      } catch (error) {
        console.error("Error cleaning up game session on restart:", error);
      }
    }
    
    // Go back to setup screen
    setGameState("setup");
    setCardIndex(0);
    setInputValue("");
    setTimeElapsed(0);
    setRecentAnswers([]);
    setGameSession(null);
    
    // Clear timers
    clearInterval(timerRef.current);
    if (aiTimerRef.current) {
      clearTimeout(aiTimerRef.current);
    }
  };
  
  // Format time for display
  const formatTime = (seconds) => {
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${mins.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
  };
  
  // Cancel invitation when navigating away
  const handleBack = async () => {
    // Clean up any active game sessions
    if (gameSession) {
      try {
        // If we're in an active multiplayer session, delete it
        if (gameSession.state === 'playing') {
          await supabase
            .from('flashcard_race_sessions')
            .delete()
            .eq('id', gameSession.id);
          
          console.log("Game session deleted on exit:", gameSession.id);
        }
      } catch (error) {
        console.error("Error cleaning up game session:", error);
      }
    }
    
    // Cancel any pending invitations
    if (sentInvitation && invitationStatus === 'waiting') {
      try {
        await supabase
          .from('game_invitations')
          .update({ status: 'canceled' })
          .eq('id', sentInvitation.id);
      } catch (error) {
        console.error("Error canceling invitation:", error);
      }
    }
    
    onBack();
  };
  
  // Add cleanup on window close/refresh
  useEffect(() => {
    // Function to handle cleanup when window is closed
    const handleWindowClose = async () => {
      if (gameSession?.id && gameSession.state === 'playing') {
        try {
          // Delete the session when window is closed
          await supabase
            .from('flashcard_race_sessions')
            .delete()
            .eq('id', gameSession.id);
            
          console.log("Game session deleted on window close:", gameSession.id);
        } catch (error) {
          console.error("Error deleting game session on window close:", error);
        }
      }
    };
    
    // Add event listener for beforeunload
    window.addEventListener('beforeunload', handleWindowClose);
    
    // Cleanup
    return () => {
      // Try to delete the session when component unmounts
      if (gameSession?.id && gameSession.state === 'playing') {
        supabase
          .from('flashcard_race_sessions')
          .delete()
          .eq('id', gameSession.id)
          .then(() => console.log("Game session deleted on component unmount:", gameSession.id))
          .catch(error => console.error("Error deleting game session on unmount:", error));
      }
      
      window.removeEventListener('beforeunload', handleWindowClose);
    };
  }, [gameSession, supabase]);
  
  // Update game session with player's progress and answers
  const updateGameSession = async (isCorrect) => {
    if (!gameSession || !user) return;
    
    try {
      // Determine which player fields to update
      const playerPrefix = isPlayer1 ? 'player1' : 'player2';
      
      // Calculate new progress
      const currentProgress = isPlayer1 ? gameSession.player1_progress : gameSession.player2_progress;
      const newProgress = Math.max(0, Math.min(progressGoal, currentProgress + (isCorrect ? correctMovement : incorrectMovement)));
      
      // Get current answers array
      const currentAnswers = isPlayer1 ? gameSession.player1_recent_answers : gameSession.player2_recent_answers;
      
      // Add new answer to the beginning with actual player ID and name
      const newAnswer = { 
        player_id: user.id,
        player_name: user.display_name || "Player",
        isCorrect, 
        time: new Date().toISOString() 
      };
      
      const updatedAnswers = [newAnswer, ...(currentAnswers || []).slice(0, 4)];
      
      // Calculate next card index
      const currentCardIndex = isPlayer1 ? gameSession.player1_card_index : gameSession.player2_card_index;
      const nextCardIndex = (currentCardIndex + 1) % flashcards.length;
      
      // Check if this is a winning move
      const isWinningMove = newProgress >= progressGoal;
      
      // Prepare update object
      const updates = {
        [`${playerPrefix}_progress`]: newProgress,
        [`${playerPrefix}_recent_answers`]: updatedAnswers,
        [`${playerPrefix}_card_index`]: nextCardIndex,
        updated_at: new Date().toISOString()
      };
      
      // If player won, update state and winner
      if (isWinningMove) {
        updates.state = 'finished';
        updates.winner = user.id;
      }
      
      console.log("Updating game session:", updates);
      
      // Update the session
      const { error } = await supabase
        .from('flashcard_race_sessions')
        .update(updates)
        .eq('id', gameSession.id);
        
      if (error) {
        console.error("Error updating game session:", error);
      }
      
      // No need to update local state here as the subscription will handle that
    } catch (error) {
      console.error("Error in updateGameSession:", error);
    }
  };
  
  // Cleanup game session subscription
  useEffect(() => {
    let sessionChannel = null;
    
    const setupSessionSubscription = async () => {
      // Get invitation ID for subscription
      let invitationId = searchParams.get('invitation') || (sentInvitation?.id);
      
      if (!invitationId || gameState !== "playing" || opponentType !== "friend" || practiceMode) {
        return;
      }
      
      console.log("Setting up game session subscription for invitation:", invitationId);
      sessionChannel = subscribeToGameSession(invitationId);
    };
    
    setupSessionSubscription();
    
    return () => {
      if (sessionChannel) {
        console.log("Cleaning up game session subscription");
        supabase.removeChannel(sessionChannel);
      }
    };
  }, [gameState, opponentType, practiceMode, sentInvitation, user, searchParams]);
  
  // If no flashcards, show error
  if (flashcards.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center min-h-screen p-4">
        <div className="text-center">
          <h2 className="text-2xl font-bold mb-4">Cannot Start Game</h2>
          <p className="text-red-500">
            No flashcards available for this game. Please add flashcards to the exam first.
          </p>
          <button 
            onClick={onBack}
            className="mt-6 px-4 py-2 bg-blue-500 text-white rounded hover:bg-blue-600 transition"
          >
            Go Back
          </button>
        </div>
      </div>
    );
  }
  
  // Game settings
  const progressGoal = 100;
  const correctMovement = 10;
  const incorrectMovement = -5;
  
  // Render waiting room screen
  if (gameState === "waiting_room") {
    return (
      <div className="flex flex-col h-full">
        {/* Header bar */}
        <div className="bg-gray-800 text-white p-4 flex justify-between items-center">
          <button 
            onClick={handleBack}
            className="flex items-center hover:bg-gray-700 p-2 rounded"
          >
            <MdArrowBack className="mr-1" /> Leave
          </button>
          <h1 className="text-xl font-bold">Waiting Room</h1>
          <div className="w-10"></div> {/* Empty div for balance */}
        </div>
        
        {/* Waiting Room Content */}
        <div className="flex-1 flex flex-col md:flex-row p-4 gap-4">
          {/* Flashcard Preview Section */}
          <div className="flex-1 flex flex-col">
            <div className="mb-4 p-4 bg-white rounded-lg shadow-md">
              <h2 className="text-xl font-bold mb-2">Review Flashcards</h2>
              <p className="text-gray-600 mb-4">
                Take a moment to review some of the flashcards before the game starts.
              </p>
              
              {/* Card browser */}
              <div className="bg-gray-50 p-6 rounded-lg mb-4">
                <div className="text-sm text-gray-500 mb-2">
                  Card {reviewCardIndex + 1} of {flashcards.length}
                </div>
                
                <div className="mb-4">
                  <h3 className="text-lg font-semibold mb-2">Question:</h3>
                  <div className="text-xl">{flashcards[reviewCardIndex]?.question}</div>
                </div>
                
                <div className="mb-4">
                  <h3 className="text-lg font-semibold mb-2">Answer:</h3>
                  <div className="text-xl text-blue-600">{flashcards[reviewCardIndex]?.answer}</div>
                </div>
                
                <div className="flex justify-between mt-4">
                  <button 
                    onClick={() => navigateReviewCards('prev')}
                    className="px-4 py-2 bg-gray-200 hover:bg-gray-300 rounded-lg transition"
                  >
                    Previous
                  </button>
                  <button 
                    onClick={() => navigateReviewCards('next')}
                    className="px-4 py-2 bg-gray-200 hover:bg-gray-300 rounded-lg transition"
                  >
                    Next
                  </button>
                </div>
              </div>
            </div>
            
            {/* Ready button */}
            <div className="bg-white p-6 rounded-lg shadow-md text-center">
              <h2 className="text-lg font-bold mb-3">Ready to start?</h2>
              <p className="text-gray-600 mb-4">
                Once both players are ready, the game will begin.
              </p>
              <button
                onClick={handleReady}
                disabled={readyStatus.player1}
                className={`px-8 py-3 rounded-lg transition text-white font-medium
                  ${readyStatus.player1 
                    ? 'bg-green-400 cursor-not-allowed' 
                    : 'bg-green-500 hover:bg-green-600'}`}
              >
                {readyStatus.player1 ? "You're Ready!" : "I'm Ready"}
              </button>
            </div>
          </div>
          
          {/* Status and Opponent Section */}
          <div className="md:w-64 bg-white rounded-lg shadow-md p-4">
            <h3 className="font-bold mb-4">Game Status</h3>
            
            {/* Player status */}
            <div className="mb-4">
              <h4 className="text-sm font-medium text-gray-500 mb-2">Players</h4>
              
              <div className="space-y-3">
                {/* Current player */}
                <div className="flex items-center justify-between">
                  <div className="flex items-center">
                    <div className="relative w-8 h-8 mr-2">
                      {user?.avatar ? (
                        <Image
                          src={user.avatar}
                          alt={user.display_name || 'You'}
                          fill
                          className="rounded-full object-cover"
                        />
                      ) : (
                        <div className="w-8 h-8 rounded-full bg-blue-100 flex items-center justify-center">
                          <span className="text-blue-600 font-bold">
                            {(user?.display_name || 'You').charAt(0)}
                          </span>
                        </div>
                      )}
                    </div>
                    <span className="font-medium">You</span>
                  </div>
                  <div className={`w-3 h-3 rounded-full ${readyStatus.player1 ? 'bg-green-500' : 'bg-yellow-500'}`}></div>
                </div>
                
                {/* Opponent */}
                <div className="flex items-center justify-between">
                  <div className="flex items-center">
                    <div className="relative w-8 h-8 mr-2">
                      {opponentAvatar ? (
                        <Image
                          src={opponentAvatar}
                          alt={opponentName}
                          fill
                          className="rounded-full object-cover"
                        />
                      ) : (
                        <div className="w-8 h-8 rounded-full bg-red-100 flex items-center justify-center">
                          <span className="text-red-600 font-bold">
                            {opponentName.charAt(0)}
                          </span>
                        </div>
                      )}
                    </div>
                    <span className="font-medium">{opponentName}</span>
                  </div>
                  <div className={`w-3 h-3 rounded-full ${readyStatus.player2 ? 'bg-green-500' : 'bg-yellow-500'}`}></div>
                </div>
              </div>
            </div>
            
            {/* Status message */}
            <div className="mt-6 p-3 bg-blue-50 rounded-lg">
              <p className="text-sm text-blue-700">
                {!readyStatus.player1 && !readyStatus.player2 
                  ? "Waiting for players to get ready..."
                  : readyStatus.player1 && !readyStatus.player2
                    ? "You're ready! Waiting for opponent..."
                    : !readyStatus.player1 && readyStatus.player2
                      ? "Your opponent is ready! Click 'I'm Ready' to begin."
                      : "Both players ready! Game starting soon..."}
              </p>
            </div>
          </div>
        </div>
      </div>
    );
  }
  
  // Render waiting screen while waiting for friend to accept
  if (gameState === "waiting") {
    return (
      <div className="flex flex-col h-full">
        {/* Header bar */}
        <div className="bg-gray-800 text-white p-4 flex justify-between items-center">
          <button 
            onClick={handleBack}
            className="flex items-center hover:bg-gray-700 p-2 rounded"
          >
            <MdArrowBack className="mr-1" /> Cancel
          </button>
          <h1 className="text-xl font-bold">Waiting for Response</h1>
          <div className="w-10"></div> {/* Empty div for balance */}
        </div>
        
        {/* Waiting content */}
        <div className="flex-1 p-6 flex flex-col items-center justify-center">
          <div className="w-full max-w-md bg-white rounded-lg shadow-md p-8 text-center">
            <div className="animate-spin mb-6 mx-auto">
              <div className="w-16 h-16 border-4 border-blue-500 border-t-transparent rounded-full"></div>
            </div>
            <h2 className="text-2xl font-bold mb-3">Waiting for response...</h2>
            <p className="text-gray-600 mb-6">
              We've sent an invitation to your friend. The game will start when they accept.
            </p>
            <button 
              onClick={handleBack}
              className="px-6 py-2 bg-gray-500 text-white rounded-lg hover:bg-gray-600 transition"
            >
              Cancel Invitation
            </button>
          </div>
        </div>
      </div>
    );
  }
  
  // Render game setup screen
  if (gameState === "setup") {
    return (
      <div className="flex flex-col h-full">
        {/* Header bar */}
        <div className="bg-gray-800 text-white p-4 flex justify-between items-center">
          <button 
            onClick={onBack}
            className="flex items-center hover:bg-gray-700 p-2 rounded"
          >
            <MdArrowBack className="mr-1" /> Back
          </button>
          <h1 className="text-xl font-bold">Flashcard Race Setup</h1>
          <div className="w-10"></div> {/* Empty div for balance */}
        </div>
        
        {/* Setup content */}
        <div className="flex-1 p-6 flex flex-col items-center">
          <div className="w-full max-w-md bg-white rounded-lg shadow-md p-6">
            <h2 className="text-2xl font-bold mb-6 text-center">Game Setup</h2>
            
            <div className="mb-6">
              <h3 className="text-lg font-medium mb-3">Game Mode</h3>
              <div className="grid grid-cols-2 gap-4">
                <button 
                  onClick={() => setOpponentType("ai")}
                  className={`p-4 rounded-lg border-2 flex flex-col items-center justify-center transition
                    ${opponentType === "ai" 
                      ? "border-blue-500 bg-blue-50" 
                      : "border-gray-300 hover:border-blue-300"}
                  `}
                >
                  <FiUser size={24} className="mb-2" />
                  <span>Play vs AI</span>
                </button>
                <button 
                  onClick={() => setOpponentType("friend")}
                  className={`p-4 rounded-lg border-2 flex flex-col items-center justify-center transition
                    ${opponentType === "friend" 
                      ? "border-blue-500 bg-blue-50" 
                      : "border-gray-300 hover:border-blue-300"}
                  `}
                >
                  <FiUsers size={24} className="mb-2" />
                  <span>Play vs Friend</span>
                </button>
              </div>
            </div>
            
            {/* Friend selection - show only when "play vs friend" is selected */}
            {opponentType === "friend" && (
              <div className="mb-6">
                <h3 className="text-lg font-medium mb-3">Select Friend</h3>
                {!contextFriends || contextFriends.length === 0 ? (
                  <div className="bg-gray-50 p-4 rounded-lg text-center">
                    <p className="text-gray-600">No friends found. You can still play with a simulated friend opponent.</p>
                  </div>
                ) : (
                  <div className="max-h-60 overflow-y-auto">
                    {contextFriends.map(friend => (
                      <div 
                        key={friend.id}
                        onClick={() => setSelectedFriendId(friend.id)}
                        className={`p-3 flex items-center rounded-lg mb-2 cursor-pointer transition
                          ${selectedFriendId === friend.id 
                            ? "bg-blue-100" 
                            : "hover:bg-gray-50"}
                        `}
                      >
                        <div className="relative w-10 h-10 mr-3">
                          {friend.avatar ? (
                            <Image
                              src={friend.avatar}
                              alt={friend.display_name || 'User'}
                              fill
                              className="rounded-full object-cover"
                            />
                          ) : (
                            <div className="w-10 h-10 rounded-full bg-gray-200 flex items-center justify-center">
                              <FiUser size={18} className="text-gray-400" />
                            </div>
                          )}
                          {friend.xp && (
                            <div className={`absolute -bottom-1 -right-1 w-5 h-5 rounded-full ${getLevelColor(calculateLevel(friend.xp))} flex items-center justify-center text-xs text-white font-bold border border-white`}>
                              {calculateLevel(friend.xp)}
                            </div>
                          )}
                        </div>
                        <span>{friend.display_name || 'Anonymous User'}</span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}
            
            <div className="flex justify-center">
              <button 
                onClick={startGame}
                className="px-8 py-3 bg-blue-500 text-white rounded-lg hover:bg-blue-600 transition text-lg font-medium"
              >
                Start Game
              </button>
            </div>
          </div>
        </div>
      </div>
    );
  }
  
  // Game UI rendering for gameplay
  return (
    <div ref={gameContainerRef} className="flex flex-col h-full">
      {/* Header bar */}
      <div className="bg-gray-800 text-white p-4 flex justify-between items-center">
        <button 
          onClick={handleBack}
          className="flex items-center hover:bg-gray-700 p-2 rounded"
        >
          <MdArrowBack className="mr-1" /> Back
        </button>
        <h1 className="text-xl font-bold">
          Flashcard Race {practiceMode ? "(Practice)" : opponentType === "friend" ? "(Multiplayer)" : ""}
        </h1>
        <div className="flex items-center">
          <div className="mr-4">
            <MdTimer className="inline mr-1" />
            {formatTime(timeElapsed)}
          </div>
          <button 
            onClick={handleRestart}
            className="flex items-center hover:bg-gray-700 p-2 rounded"
          >
            <MdRefresh className="mr-1" /> Restart
          </button>
        </div>
      </div>
      
      {/* Exam Link - Only show when playing and exam exists */}
      {examId && examTitle && (gameState === "playing" || gameState === "player1win" || gameState === "player2win") && (
        <div className="px-4 py-2 bg-blue-50 border-b">
          <Link 
            href={`/exam/${examId}`} 
            className="text-blue-600 hover:underline flex items-center text-sm"
          >
            <MdInfo className="mr-1" /> Exam: {examTitle}
          </Link>
        </div>
      )}
      
      {/* Game container */}
      <div className="flex-1 flex flex-col md:flex-row p-4 gap-4">
        {/* Main game area */}
        <div className="flex-1 flex flex-col">
          {/* Progress bars */}
          <div className="mb-4 bg-gray-100 p-4 rounded-lg">
            <div className="mb-3">
              <div className="flex justify-between mb-1">
                <div className="font-medium">Your Progress</div>
                <div>{Math.round(progress.player1)}%</div>
              </div>
              <div className="w-full bg-gray-200 h-4 rounded-full overflow-hidden">
                <div 
                  className="bg-blue-500 h-full transition-all duration-500 ease-out"
                  style={{ width: `${progress.player1}%` }}
                ></div>
              </div>
            </div>
            
            <div>
              <div className="flex justify-between mb-1">
                <div className="flex items-center">
                  <span className="font-medium mr-2">{opponentName}</span>
                  {opponentAvatar && (
                    <div className="relative w-5 h-5">
                      <Image
                        src={opponentAvatar}
                        alt={opponentName}
                        fill
                        className="rounded-full object-cover"
                      />
                    </div>
                  )}
                </div>
                <div>{Math.round(progress.player2)}%</div>
              </div>
              <div className="w-full bg-gray-200 h-4 rounded-full overflow-hidden">
                <div 
                  className="bg-red-500 h-full transition-all duration-500 ease-out"
                  style={{ width: `${progress.player2}%` }}
                ></div>
              </div>
            </div>
          </div>
          
          {/* Flashcard */}
          <div className="flex-1 bg-white rounded-lg shadow-md p-6 mb-4 flex flex-col">
            <div className="text-sm text-gray-500 mb-2">
              Card {cardIndex + 1} of {flashcards.length}
            </div>
            
            <div className="flex-1 flex flex-col">
              {/* Question */}
              <div className="mb-4">
                <h3 className="text-lg font-semibold mb-2">Question:</h3>
                <div className="text-xl">{currentCard?.question}</div>
              </div>
              
              {/* Game Mode Indicator */}
              <div className="mb-2 text-center">
                <span className="text-xs bg-blue-100 text-blue-800 px-2 py-1 rounded-full">
                  {gameMode === "typing" ? "Typing Mode" : "Matching Mode"}
                </span>
              </div>
              
              {/* Answer section - directly show input or options */}
              <div className="mt-4">
                {gameMode === "typing" ? (
                  /* Typing answer input */
                  <div>
                    <p className="text-gray-600 mb-2">Type your answer:</p>
                    <input
                      ref={inputRef}
                      type="text"
                      value={inputValue}
                      onChange={(e) => setInputValue(e.target.value)}
                      onKeyDown={handleKeyDown}
                      placeholder="Type your answer and press Enter"
                      className="w-full p-3 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                      autoFocus
                    />
                    <div className="flex gap-2 mt-3">
                      <button
                        onClick={() => handleAnswer(inputValue.trim().toLowerCase() === currentCard.answer.trim().toLowerCase())}
                        className="flex-1 py-2 bg-green-500 text-white rounded-lg hover:bg-green-600 transition flex items-center justify-center"
                      >
                        <MdCheck className="mr-1" /> Submit Answer
                      </button>
                      <button
                        onClick={() => handleAnswer(false)}
                        className="flex-1 py-2 bg-red-500 text-white rounded-lg hover:bg-red-600 transition flex items-center justify-center"
                      >
                        <MdClose className="mr-1" /> Skip
                      </button>
                    </div>
                  </div>
                ) : (
                  /* Matching answer options */
                  <div>
                    <p className="text-gray-600 mb-2">Select the correct answer:</p>
                    <div className="space-y-2">
                      {answerOptions.map((option, index) => (
                        <div 
                          key={index}
                          onClick={() => handleOptionSelect(option)}
                          className={`p-3 border rounded-lg cursor-pointer transition-colors ${
                            selectedOption === option 
                              ? 'bg-blue-100 border-blue-400' 
                              : 'hover:bg-gray-50'
                          }`}
                        >
                          {option}
                        </div>
                      ))}
                    </div>
                    <div className="flex gap-2 mt-4">
                      <button
                        onClick={handleSubmitOption}
                        disabled={selectedOption === null}
                        className={`w-full py-2 bg-green-500 text-white rounded-lg transition flex items-center justify-center
                          ${selectedOption === null ? 'opacity-50 cursor-not-allowed' : 'hover:bg-green-600'}`}
                      >
                        <MdCheck className="mr-1" /> Submit Selection
                      </button>
                    </div>
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
        
        {/* Sidebar with recent answers */}
        <div className="md:w-64 bg-white rounded-lg shadow-md p-4">
          <h3 className="font-bold mb-3">Recent Answers</h3>
          {recentAnswers.length > 0 ? (
            <ul className="space-y-2">
              {recentAnswers.map((answer, index) => (
                <li 
                  key={index}
                  className={`p-2 rounded flex items-center justify-between ${
                    answer.isCorrect ? 'bg-green-50' : 'bg-red-50'
                  }`}
                >
                  <div>
                    <span className="font-medium">
                      {answer.player_id === user?.id ? "You" : answer.player_name}
                    </span>
                    <span className="text-xs block text-gray-500">
                      {new Date(answer.time).toLocaleTimeString()}
                    </span>
                  </div>
                  {answer.isCorrect ? (
                    <MdCheck className="text-green-500 text-xl" />
                  ) : (
                    <MdClose className="text-red-500 text-xl" />
                  )}
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-gray-500 text-sm">No answers yet</p>
          )}
          
          {/* Multiplayer status indicator */}
          {opponentType === "friend" && !practiceMode && (
            <div className="mt-4 pt-4 border-t">
              <h4 className="font-medium text-sm mb-2">Multiplayer Status</h4>
              <div className="flex items-center">
                <div className="w-2 h-2 rounded-full bg-green-500 mr-2"></div>
                <span className="text-sm text-gray-600">
                  {gameSession ? "Connected" : "Connecting..."}
                </span>
              </div>
            </div>
          )}
        </div>
      </div>
      
      {/* Game over overlay */}
      {(gameState === "player1win" || gameState === "player2win") && (
        <div className="absolute inset-0 bg-black bg-opacity-70 flex items-center justify-center z-10">
          <div className="bg-white rounded-lg shadow-xl p-6 max-w-md w-full text-center">
            <div className="text-5xl mb-4">
              {gameState === "player1win" ? (
                <FaTrophy className="text-yellow-500 mx-auto" />
              ) : (
                <FaTrophy className="text-red-500 mx-auto" />
              )}
            </div>
            
            <h2 className="text-2xl font-bold mb-2">
              {gameState === "player1win" 
                ? "You Win!" 
                : practiceMode ? "Goal Reached!" : `${opponentName} Wins!`}
            </h2>
            
            <p className="text-gray-600 mb-6">
              {gameState === "player1win" 
                ? "Congratulations! You've completed the race first!" 
                : practiceMode ? "The opponent has reached the goal." : `${opponentName} completed the race first.`}
            </p>
            
            <div className="mb-4">
              <p className="font-medium">Time: {formatTime(timeElapsed)}</p>
            </div>
            
            <div className="flex gap-3">
              <button
                onClick={handleRestart}
                className="flex-1 py-3 bg-blue-500 text-white rounded-lg hover:bg-blue-600 transition"
              >
                Play Again
              </button>
              <button
                onClick={onBack}
                className="flex-1 py-3 bg-gray-500 text-white rounded-lg hover:bg-gray-600 transition"
              >
                Exit
              </button>
            </div>
          </div>
        </div>
      )}
      
      {/* Game invitation notification */}
      {receivedInvitation && (
        <GameInvitationNotification 
          invitation={receivedInvitation} 
          onAccept={acceptInvitation}
          onDecline={declineInvitation}
        />
      )}
    </div>
  );
} 