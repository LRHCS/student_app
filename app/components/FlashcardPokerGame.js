"use client";

import { useState, useEffect, useRef, useCallback, Suspense } from "react";
import { MdArrowBack, MdCheck, MdClose, MdRefresh, MdTimer, MdInfo, MdShield, MdLocalHospital, MdWhatshot } from "react-icons/md";
import { GiPokerHand, GiHeartPlus, GiHeartMinus } from "react-icons/gi";
import { FaTrophy, FaHeart } from "react-icons/fa";
import { FiUser, FiUsers } from "react-icons/fi";
import confetti from "canvas-confetti";
import toast from "react-hot-toast";
import Image from "next/image";
import { createClientComponentClient } from '@supabase/auth-helpers-nextjs';
import { useUser } from '../contexts/UserContext';
import { useSearchParams } from 'next/navigation';
import Link from "next/link";

// Special card types
const CARD_TYPES = {
  NORMAL: "normal",
  HEALING: "healing",
  DOUBLE_DAMAGE: "double_damage",
  SHIELD: "shield",
  DRAIN: "drain",
  CUSTOM: "custom"
};

// Game invitation notification component
function GameInvitationNotification({ invitation, onAccept, onDecline }) {
  console.log("Rendering invitation notification:", invitation);
  return (
    <div className="fixed top-1/2 left-1/2 transform -translate-x-1/2 -translate-y-1/2 bg-white rounded-lg shadow-xl p-6 z-50 w-96 border-l-4 border-blue-500 animate-bounce-in">
      <div className="flex items-start">
        <div className="flex-1">
          <h3 className="font-bold text-gray-900 text-xl mb-2">Game Invitation</h3>
          <p className="text-gray-600 mb-4">
            <span className="font-medium">{invitation.senderName}</span> has invited you to a Flashcard Poker game!
          </p>
          <p className="text-sm text-gray-500 mb-4">
            Join the game to test your knowledge in a competitive flashcard battle.
          </p>
        </div>
      </div>
      <div className="mt-3 flex space-x-4">
        <button 
          onClick={() => {
            console.log("Accept button clicked");
            onAccept();
          }}
          className="flex-1 bg-blue-500 hover:bg-blue-600 text-white py-3 px-4 rounded-md font-medium transition-colors"
        >
          Accept Challenge
        </button>
        <button 
          onClick={() => {
            console.log("Decline button clicked");
            onDecline();
          }}
          className="flex-1 bg-gray-200 hover:bg-gray-300 text-gray-800 py-3 px-4 rounded-md font-medium transition-colors"
        >
          Decline
        </button>
      </div>
    </div>
  );
}

// SearchParams wrapper to safely use search params
function FlashcardPokerGameContent({ flashcards, onBack, practiceMode, userId, examId }) {
  const searchParams = useSearchParams();
  
  return (
    <FlashcardPokerGameInner 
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
export default function FlashcardPokerGame(props) {
  return (
    <Suspense fallback={<div className="flex items-center justify-center min-h-screen"><div className="animate-spin w-10 h-10 border-4 border-blue-500 border-t-transparent rounded-full"></div></div>}>
      <FlashcardPokerGameContent {...props} />
    </Suspense>
  );
}

// Inner component that handles all the logic
function FlashcardPokerGameInner({ flashcards, onBack, practiceMode, userId, examId, searchParams }) {
  // Get friends from user context
  const { friends: contextFriends, user } = useUser();
  const supabase = createClientComponentClient();
  
  // Game state
  const [gameState, setGameState] = useState("setup"); // setup, waiting, waiting_room, playing, player1win, player2win
  const [playerHealth, setPlayerHealth] = useState({
    player1: 100, // Current user
    player2: 100  // Opponent
  });
  const [playerShields, setPlayerShields] = useState({
    player1: 0,
    player2: 0
  });
  const [playerHand, setPlayerHand] = useState([]);
  const [opponentHandSize, setOpponentHandSize] = useState(0);
  const [playedCard, setPlayedCard] = useState(null);
  const [answerStatus, setAnswerStatus] = useState(null); // null, correct, incorrect
  const [timeElapsed, setTimeElapsed] = useState(0);
  const [actionLog, setActionLog] = useState([]);
  
  // Waiting room states
  const [readyStatus, setReadyStatus] = useState({
    player1: false,  // Current user
    player2: false   // Opponent
  });
  
  // Multiplayer settings
  const [opponentType, setOpponentType] = useState("ai"); // ai or friend
  const [selectedFriendId, setSelectedFriendId] = useState(null);
  const [opponentName, setOpponentName] = useState("AI");
  const [opponentAvatar, setOpponentAvatar] = useState(null);
  const [currentTurn, setCurrentTurn] = useState(null); // 'player1' or 'player2'
  
  // Player answer input
  const [answerInput, setAnswerInput] = useState("");
  
  // Invitation system
  const [sentInvitation, setSentInvitation] = useState(null);
  const [receivedInvitation, setReceivedInvitation] = useState(null);
  const [invitationStatus, setInvitationStatus] = useState(null);
  
  // Game session for multiplayer
  const [gameSession, setGameSession] = useState(null);
  const [isPlayer1, setIsPlayer1] = useState(true); // Whether current user is player1 in the session
  
  // Exam info
  const [examTitle, setExamTitle] = useState("");
  
  // Card being answered
  const [cardBeingAnswered, setCardBeingAnswered] = useState(null);
  const [answerTimeout, setAnswerTimeout] = useState(null);
  
  // Refs
  const timerRef = useRef(null);
  const inputRef = useRef(null);
  const aiTimerRef = useRef(null);
  const gameContainerRef = useRef(null);
  
  // Game settings
  const MAX_HAND_SIZE = 5;
  const BASE_DAMAGE = 10;
  const HEAL_AMOUNT = 15;
  const SHIELD_AMOUNT = 10;
  const MAX_TIME_TO_ANSWER = 15; // seconds
  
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
  
  // Prepare game cards by adding special abilities
  const prepareGameCards = (originalCards) => {
    // First clone the cards to avoid modifying the originals
    const baseCards = [...originalCards].map(card => ({
      ...card,
      type: CARD_TYPES.NORMAL,
      damage: BASE_DAMAGE
    }));
    
    // Create special cards
    const specialCards = [];
    
    // Add healing cards
    for (let i = 0; i < Math.min(3, Math.floor(baseCards.length / 10)); i++) {
      const randomCard = { ...baseCards[Math.floor(Math.random() * baseCards.length)] };
      randomCard.id = `healing_${i}_${Date.now()}`;
      randomCard.type = CARD_TYPES.HEALING;
      randomCard.healAmount = HEAL_AMOUNT;
      specialCards.push(randomCard);
    }
    
    // Add double damage cards
    for (let i = 0; i < Math.min(2, Math.floor(baseCards.length / 15)); i++) {
      const randomCard = { ...baseCards[Math.floor(Math.random() * baseCards.length)] };
      randomCard.id = `double_${i}_${Date.now()}`;
      randomCard.type = CARD_TYPES.DOUBLE_DAMAGE;
      randomCard.damage = BASE_DAMAGE * 2;
      specialCards.push(randomCard);
    }
    
    // Add shield cards
    for (let i = 0; i < Math.min(2, Math.floor(baseCards.length / 15)); i++) {
      const randomCard = { ...baseCards[Math.floor(Math.random() * baseCards.length)] };
      randomCard.id = `shield_${i}_${Date.now()}`;
      randomCard.type = CARD_TYPES.SHIELD;
      randomCard.shieldAmount = SHIELD_AMOUNT;
      specialCards.push(randomCard);
    }
    
    // Add drain cards
    for (let i = 0; i < Math.min(1, Math.floor(baseCards.length / 20)); i++) {
      const randomCard = { ...baseCards[Math.floor(Math.random() * baseCards.length)] };
      randomCard.id = `drain_${i}_${Date.now()}`;
      randomCard.type = CARD_TYPES.DRAIN;
      randomCard.damage = Math.floor(BASE_DAMAGE * 0.7);
      randomCard.drainAmount = Math.floor(BASE_DAMAGE * 0.5);
      specialCards.push(randomCard);
    }
    
    // Combine all cards and shuffle
    const allCards = [...baseCards, ...specialCards];
    return allCards.sort(() => Math.random() - 0.5);
  };
  
  // Deal cards to player
  const dealCards = (deckCards, currentHand = [], count = 1) => {
    if (deckCards.length === 0 || currentHand.length >= MAX_HAND_SIZE) {
      return { updatedHand: currentHand, updatedDeck: deckCards };
    }
    
    const cardsNeeded = Math.min(count, MAX_HAND_SIZE - currentHand.length);
    const newCards = deckCards.slice(0, cardsNeeded);
    const remainingDeck = deckCards.slice(cardsNeeded);
    
    return {
      updatedHand: [...currentHand, ...newCards],
      updatedDeck: remainingDeck
    };
  };
  
  // Fetch exam details
  useEffect(() => {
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
  
  // Check URL for invitation parameter
  useEffect(() => {
    const checkForInvitation = async () => {
      // Try to get invitation ID from URL or localStorage
      const invitationId = searchParams.get('invitation') || 
                         localStorage.getItem('flashcard_poker_accepted_invitation');
      
      if (!invitationId) {
        console.log("No invitation ID found in URL or localStorage");
        return;
      }
      
      console.log("Found invitation ID:", invitationId, "Source:", 
                searchParams.get('invitation') ? "URL" : "localStorage");
      
      try {
        // Fetch invitation details
        const { data: invitation, error } = await supabase
          .from('game_invitations')
          .select('*')
          .eq('id', invitationId)
          .single();
          
        if (error) {
          console.error("Error fetching invitation:", error);
          toast.error("Failed to load game invitation. Please try again.");
          return;
        }
        
        if (!invitation) {
          console.error("Invitation not found with ID:", invitationId);
          toast.error("Game invitation not found");
          return;
        }
        
        console.log("Fetched invitation details:", invitation);
        
        // Set invitation in state for future use
        setSentInvitation(invitation);
        
        // Set opponent information
        const isSender = invitation.sender_id === user?.id;
        const isReceiver = invitation.receiver_id === user?.id;
        
        if (!isSender && !isReceiver) {
          console.error("Current user is not part of this invitation");
          toast.error("You are not part of this game");
          return;
        }
        
        const opponentId = isSender ? invitation.receiver_id : invitation.sender_id;
        
        // Find opponent in friends list
        const opponent = contextFriends.find(f => f.id === opponentId);
        
        setOpponentName(opponent?.display_name || (isSender ? "Friend" : invitation.sender_name));
        setOpponentAvatar(opponent?.avatar || null);
        setOpponentType("friend");
        
        // Check localStorage for recently accepted invitation
        const storedAcceptedId = localStorage.getItem('flashcard_poker_accepted_invitation');
        const lastAccepted = localStorage.getItem('flashcard_poker_last_accepted');
        const wasRecentlyAccepted = storedAcceptedId === invitationId && lastAccepted && 
          (new Date().getTime() - new Date(lastAccepted).getTime() < 5 * 60 * 1000); // 5 minute threshold
        
        console.log("Invitation status check:", {
          status: invitation.status,
          isSender,
          isReceiver,
          storedAcceptedId,
          wasRecentlyAccepted
        });
        
        // CRITICAL FIX: For invited players after accepting invitation
        if (isReceiver && (invitation.status === 'accepted' || wasRecentlyAccepted)) {
          console.log("USER IS INVITED PLAYER WITH ACCEPTED INVITATION - ENTERING WAITING ROOM");
          setGameState("waiting_room");
          toast.success("You've joined the game. Please mark yourself as ready when you want to start.");
        } 
        // If this is a receiver and the invitation is still pending, show accept option
        else if (isReceiver && invitation.status === 'pending') {
          console.log("User is the receiver of a pending invitation");
          setReceivedInvitation(invitation);
        } 
        // If invitation is already accepted and user is sender, enter waiting room
        else if (isSender && invitation.status === 'accepted') {
          console.log("Invitation is already accepted (sender), entering waiting room");
          setGameState("waiting_room");
        }
        // If invitation is just created and user is sender, wait for acceptance
        else if (isSender && invitation.status === 'pending') {
          console.log("User is sender of pending invitation, waiting for acceptance");
          setInvitationStatus('waiting');
          setGameState('waiting');
        }
        
        // Check for existing game session
        const checkForExistingSession = async () => {
          const { data: session } = await supabase
            .from('poker_game_sessions')
            .select('*')
            .eq('invitation_id', invitationId)
            .maybeSingle();
            
          if (session) {
            console.log("Found existing game session from invitation:", session);
            
            // If game is already in playing state, join directly
            if (session.state === 'playing') {
              setGameSession(session);
              setIsPlayer1(user.id === session.player1_id);
              
              // Update game state to playing
              setGameState("playing");
              
              // Initialize player hand from session
              setPlayerHand(user.id === session.player1_id ? session.player1_hand : session.player2_hand);
              setOpponentHandSize((user.id === session.player1_id ? session.player2_hand : session.player1_hand).length);
              
              // Initialize health and shields
              setPlayerHealth({
                player1: user.id === session.player1_id ? session.player1_health : session.player2_health,
                player2: user.id === session.player1_id ? session.player2_health : session.player1_health
              });
              
              setPlayerShields({
                player1: user.id === session.player1_id ? session.player1_shields : session.player2_shields,
                player2: user.id === session.player1_id ? session.player2_shields : session.player1_shields
              });
              
              // Set current turn
              setCurrentTurn(session.current_turn === user.id ? 'player1' : 'player2');
              
              // Set up subscription to the session
              subscribeToGameSession(invitationId);
            }
          }
        };
        
        checkForExistingSession();
      } catch (error) {
        console.error("Error in checkForInvitation:", error);
        toast.error("Failed to process game invitation");
      }
    };
    
    if (user) {
      checkForInvitation();
    }
  }, [user, contextFriends, supabase, searchParams, toast]);
  
  // Send game invitation to friend
  const sendInvitation = async () => {
    if (!selectedFriendId || !user) {
      toast.error("Please select a friend to invite.");
      return false;
    }
    
    try {
      // Get the exam ID either from props or from the first flashcard
      const gameExamId = examId || (flashcards[0] && flashcards[0].exam_id) || null;
      
      console.log("Sending invitation with exam ID:", gameExamId);
      
      if (!gameExamId) {
        console.error("No exam ID available for invitation");
        toast.error("Cannot send invitation: missing exam information.");
        return false;
      }
      
      // Get the friend's name for better user experience
      const selectedFriend = contextFriends.find(f => f.id === selectedFriendId);
      const friendName = selectedFriend?.display_name || 'your friend';
      
      // First check if there's already a pending invitation to this friend
      const { data: existingInvitations, error: checkError } = await supabase
        .from('game_invitations')
        .select('*')
        .eq('sender_id', user.id)
        .eq('receiver_id', selectedFriendId)
        .eq('game_type', 'flashcard_poker')
        .eq('status', 'pending');
        
      if (checkError) {
        console.error("Error checking existing invitations:", checkError);
      } else if (existingInvitations && existingInvitations.length > 0) {
        console.log("Found existing invitation:", existingInvitations[0]);
        
        // Update the existing invitation instead of creating a new one
        const { data: updatedInvitation, error: updateError } = await supabase
          .from('game_invitations')
          .update({
            sent_at: new Date().toISOString(),
            metadata: {
              ...existingInvitations[0].metadata,
              exam_id: gameExamId
            }
          })
          .eq('id', existingInvitations[0].id)
          .select()
          .single();
          
        if (updateError) {
          console.error("Error updating existing invitation:", updateError);
          toast.error(`Failed to re-send invitation to ${friendName}.`);
          return false;
        }
        
        // Use the updated invitation
        setSentInvitation(updatedInvitation);
        setInvitationStatus('waiting');
        setGameState('waiting');
        
        toast.success(`Invitation re-sent to ${friendName}!`);
        return true;
      }
      
      // Create a new invitation
      const invitation = {
        sender_id: user.id,
        receiver_id: selectedFriendId,
        status: 'pending',
        game_type: 'flashcard_poker',
        sent_at: new Date().toISOString(),
        sender_name: user.display_name || 'A friend',
        metadata: {
          exam_id: gameExamId
        }
      };
      
      console.log("Creating new invitation:", invitation);
      
      // Save the invitation to the database
      const { data, error } = await supabase
        .from('game_invitations')
        .insert(invitation)
        .select()
        .single();
      
      if (error) {
        console.error("Failed to send invitation:", error);
        toast.error(`Failed to send invitation to ${friendName}.`);
        return false;
      }
      
      console.log("Saved invitation:", data);
      
      // Set the sent invitation
      setSentInvitation(data);
      setInvitationStatus('waiting');
      setGameState('waiting');
      
      // Show toast notification
      toast.success(`Invitation sent to ${friendName}!`);
      
      return true;
    } catch (error) {
      console.error("Error sending invitation:", error);
      toast.error("An error occurred while sending the invitation.");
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
  
  // Handle user marking themselves as ready
  const handleReady = async () => {
    try {
      // Get the invitation ID either from URL or from state
      let invitationId = searchParams.get('invitation') || (sentInvitation?.id);
      
      if (!invitationId) {
        console.error("No invitation ID found for ready status update");
        toast.error("Cannot find game information");
        return;
      }
      
      console.log("Updating ready status for invitation:", invitationId);
      
      // Fetch current invitation state
      const { data: invitation, error: fetchError } = await supabase
        .from('game_invitations')
        .select('*')
        .eq('id', invitationId)
        .single();
        
      if (fetchError || !invitation) {
        console.error("Invitation not found:", fetchError);
        toast.error("Game information not found");
        return;
      }
      
      // Determine if current user is sender or receiver
      const isSender = invitation.sender_id === user?.id;
      const isReceiver = invitation.receiver_id === user?.id;
      
      if (!isSender && !isReceiver) {
        console.error("User is neither sender nor receiver of this invitation");
        toast.error("You are not part of this game");
        return;
      }
      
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
      
      const { error: updateError } = await supabase
        .from('game_invitations')
        .update(updates)
        .eq('id', invitationId);
        
      if (updateError) {
        console.error("Error updating ready status:", updateError);
        toast.error("Failed to update ready status");
        return;
      }
      
      // Update local state - IMPORTANT: mark the correct player as ready
      // Use the correct player flag (player1 for current user, player2 for opponent)
      setReadyStatus(prev => ({
        ...prev,
        player1: true
      }));
      
      console.log("Ready status updated successfully");
      toast.success("You're ready! Waiting for opponent...");
      
    } catch (error) {
      console.error("Error marking as ready:", error);
      toast.error("Failed to update ready status");
    }
  };
  
  // Listen for opponent's ready status
  useEffect(() => {
    if (gameState !== "waiting_room" || !user) return;
    
    // Get invitation ID either from URL (when joining as receiver) or from state (when sending)
    let invitationId = searchParams.get('invitation') || (sentInvitation?.id);
    
    if (!invitationId) return;
    
    console.log("Setting up ready status listener for invitation:", invitationId);
    
    // Subscribe to changes on this invitation
    const channel = supabase
      .channel(`invitation-${invitationId}-${user.id}`)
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
          const isReceiver = invitation.receiver_id === user?.id;
          
          if (!isSender && !isReceiver) {
            console.log("User is not part of this invitation");
            return;
          }
          
          const senderReady = invitation.metadata?.sender_ready || false;
          const receiverReady = invitation.metadata?.receiver_ready || false;
          
          console.log("Ready status:", { senderReady, receiverReady, isSender, isReceiver });
          
          // Update ready status in local state
          // IMPORTANT: player1 is always the current user, player2 is the opponent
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
      .subscribe((status) => {
        console.log(`Ready status subscription status: ${status}`);
      });
      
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
          toast.error("Failed to get game information");
          return;
        }
        
        console.log("Initial invitation state:", invitation);
        
        const isSender = invitation.sender_id === user?.id;
        const isReceiver = invitation.receiver_id === user?.id;
        
        if (!isSender && !isReceiver) {
          console.error("User is not part of this invitation");
          toast.error("You are not part of this game");
          return;
        }
        
        const senderReady = invitation.metadata?.sender_ready || false;
        const receiverReady = invitation.metadata?.receiver_ready || false;
        
        console.log("Initial ready status:", { 
          senderReady, 
          receiverReady, 
          isSender,
          isReceiver,
          currentUserId: user.id,
          senderId: invitation.sender_id,
          receiverId: invitation.receiver_id
        });
        
        // Update ready status in local state
        // IMPORTANT: player1 is always the current user, player2 is the opponent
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
        toast.error("Failed to check game status");
      }
    };
    
    checkInitialStatus();
      
    return () => {
      console.log("Cleaning up ready status listener");
      supabase.removeChannel(channel);
    };
  }, [gameState, user, supabase, sentInvitation, searchParams, toast]);
  
    // Create a game session when both players are ready
  const createGameSession = async () => {
    try {
      // Get invitation ID either from URL or from state
      let invitationId = searchParams.get('invitation') || (sentInvitation?.id);
      
      if (!invitationId) {
        console.error("No invitation ID found for creating game session");
        toast.error("Session creation failed: Missing invitation information");
        return null;
      }
      
      console.log("Creating game session for invitation:", invitationId);
      
      // Get the invitation to determine player IDs and exam info
      const { data: invitation, error: invitationError } = await supabase
        .from('game_invitations')
        .select('*')
        .eq('id', invitationId)
        .single();
        
      if (invitationError || !invitation) {
        console.error("Invitation not found:", invitationError);
        toast.error("Session creation failed: Invitation not found");
        return null;
      }
      
      console.log("Found invitation for game session:", invitation);
      
      // Check if a session already exists for this invitation
      const { data: existingSession, error: sessionError } = await supabase
        .from('poker_game_sessions')
        .select('*')
        .eq('invitation_id', invitationId)
        .maybeSingle();
      
      if (sessionError) {
        console.error("Error checking for existing session:", sessionError);
      }
      
      if (existingSession) {
        console.log("Found existing game session:", existingSession);
        setGameSession(existingSession);
        const isCurrentUserPlayer1 = user.id === existingSession.player1_id;
        setIsPlayer1(isCurrentUserPlayer1);
        
        // Update local state based on session data
        setPlayerHealth({
          player1: isCurrentUserPlayer1 ? existingSession.player1_health : existingSession.player2_health,
          player2: isCurrentUserPlayer1 ? existingSession.player2_health : existingSession.player1_health
        });
        
        setPlayerShields({
          player1: isCurrentUserPlayer1 ? existingSession.player1_shields : existingSession.player2_shields,
          player2: isCurrentUserPlayer1 ? existingSession.player2_shields : existingSession.player1_shields
        });
        
        setPlayerHand(isCurrentUserPlayer1 ? existingSession.player1_hand : existingSession.player2_hand);
        setOpponentHandSize((isCurrentUserPlayer1 ? existingSession.player2_hand : existingSession.player1_hand).length);
        setCurrentTurn(existingSession.current_turn === (isCurrentUserPlayer1 ? existingSession.player1_id : existingSession.player2_id) ? 'player1' : 'player2');
        
        return existingSession;
      }
      
      // Get flashcards to use for the game - first check if we already have them
      let cardsForGame = flashcards;
      
      // If we don't have flashcards yet but have an exam ID in the invitation metadata
      if ((!cardsForGame || cardsForGame.length === 0) && invitation.metadata?.exam_id) {
        console.log("Fetching flashcards from invitation exam ID:", invitation.metadata.exam_id);
        
        const { data: examData, error: examError } = await supabase
          .from("exams")
          .select("flashcards, title")
          .eq("id", invitation.metadata.exam_id)
          .single();
          
        if (examError) {
          console.error("Error fetching flashcards for game:", examError);
          toast.error("Failed to load game content");
          return null;
        }
        
        if (examData?.flashcards?.questions) {
          cardsForGame = examData.flashcards.questions;
          console.log("Loaded flashcards for game:", cardsForGame.length);
        } else {
          console.error("No flashcards found in exam");
          toast.error("No flashcards available for this game");
          return null;
        }
      }
      
      if (!cardsForGame || cardsForGame.length === 0) {
        console.error("No flashcards available for game session");
        toast.error("No flashcards available for this game");
        return null;
      }
      
      // Prepare the game cards
      const gameCards = prepareGameCards(cardsForGame);
      
      // Initial hands for both players
      const player1Deal = dealCards(gameCards, [], MAX_HAND_SIZE);
      const player2Deal = dealCards(player1Deal.updatedDeck, [], MAX_HAND_SIZE);
      
      // Create the game session
      const { data: session, error } = await supabase
        .from('poker_game_sessions')
        .insert({
          invitation_id: invitationId,
          player1_id: invitation.sender_id,
          player2_id: invitation.receiver_id,
          player1_health: 100,
          player2_health: 100,
          player1_shields: 0,
          player2_shields: 0,
          player1_hand: player1Deal.updatedHand,
          player2_hand: player2Deal.updatedHand,
          remaining_deck: player2Deal.updatedDeck,
          current_turn: invitation.sender_id, // Sender goes first
          played_card: null,
          state: 'playing',
          action_log: [],
          created_at: new Date().toISOString()
        })
        .select()
        .single();
        
      if (error) {
        console.error("Error creating game session:", error);
        toast.error("Failed to create game session");
        return null;
      }
      
      console.log("Game session created:", session);
      
      // Store session and determine if current user is player1
      setGameSession(session);
      const isCurrentUserPlayer1 = user.id === session.player1_id;
      setIsPlayer1(isCurrentUserPlayer1);
      
      // Update local state
      setPlayerHealth({
        player1: 100,
        player2: 100
      });
      
      setPlayerShields({
        player1: 0,
        player2: 0
      });
      
      setPlayerHand(isCurrentUserPlayer1 ? session.player1_hand : session.player2_hand);
      setOpponentHandSize(MAX_HAND_SIZE);
      setCurrentTurn(session.current_turn === user.id ? 'player1' : 'player2');
      
      // Add a log entry
      addToActionLog("Game started! " + (isCurrentUserPlayer1 ? "You" : "Your opponent") + " go first.");
      
      return session;
    } catch (error) {
      console.error("Error in createGameSession:", error);
      toast.error("An error occurred while creating the game session");
      return null;
    }
  };
  
  // Get session by invitation ID
  const getSessionByInvitationId = async (invitationId) => {
    if (!invitationId) return null;
    
    try {
      const { data, error } = await supabase
        .from('poker_game_sessions')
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
        .channel(`poker-game-session-${invitationId}`)
        .on(
          'postgres_changes',
          {
            event: '*', // Listen for all events
            schema: 'public',
            table: 'poker_game_sessions',
            filter: `invitation_id=eq.${invitationId}`
          },
          (payload) => {
            if (!payload.new) return;
            console.log("Game session updated:", payload.new);
            
            // Update local state based on session data
            const session = payload.new;
            setGameSession(session);
            
            // Update health
            setPlayerHealth({
              player1: isPlayer1 ? session.player1_health : session.player2_health,
              player2: isPlayer1 ? session.player2_health : session.player1_health
            });
            
            // Update shields
            setPlayerShields({
              player1: isPlayer1 ? session.player1_shields : session.player2_shields,
              player2: isPlayer1 ? session.player2_shields : session.player1_shields
            });
            
            // Update hand
            setPlayerHand(isPlayer1 ? session.player1_hand : session.player2_hand);
            
            // Update opponent hand size
            setOpponentHandSize((isPlayer1 ? session.player2_hand : session.player1_hand).length);
            
            // Update played card
            setPlayedCard(session.played_card);
            
            // Update current turn
            setCurrentTurn(session.current_turn === (isPlayer1 ? session.player1_id : session.player2_id) ? 'player1' : 'player2');
            
            // Update action log
            setActionLog(session.action_log || []);
            
            // Update card being answered if needed
            if (session.card_being_answered) {
              setCardBeingAnswered(session.card_being_answered);
            } else {
              setCardBeingAnswered(null);
            }
            
            // Check for game end
            if (session.state === 'finished') {
              const player1Won = session.player1_health > 0 && session.player2_health <= 0;
              const player2Won = session.player2_health > 0 && session.player1_health <= 0;
              
              if (player1Won) {
                handleGameEnd(isPlayer1 ? "player1win" : "player2win");
              } else if (player2Won) {
                handleGameEnd(isPlayer1 ? "player2win" : "player1win");
              }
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
  
  // Play a card from the player's hand
  const playCard = async (card, targetPlayer = 'player2') => {
    if (!gameSession || !card) return;
    
    try {
      // Check if it's the player's turn
      const isPlayerTurn = gameSession.current_turn === user.id;
      if (!isPlayerTurn) {
        toast.error("It's not your turn yet!");
        return;
      }
      
      // Update the game session with the played card
      const updates = {
        played_card: card,
        card_being_answered: card,
        answer_timeout: new Date(Date.now() + MAX_TIME_TO_ANSWER * 1000).toISOString(),
        updated_at: new Date().toISOString()
      };
      
      console.log("Playing card:", card);
      console.log("Session updates:", updates);
      
      // Update the session
      const { error } = await supabase
        .from('poker_game_sessions')
        .update(updates)
        .eq('id', gameSession.id);
        
      if (error) {
        console.error("Error playing card:", error);
        toast.error("Failed to play card. Please try again.");
        return;
      }
      
      // Add to action log
      addToActionLog(`You played a ${getCardTypeName(card.type)} card.`);
      
      // If player is playing against AI, schedule AI to answer
      if (opponentType === "ai") {
        setTimeout(() => {
          handleAiAnswer();
        }, 3000); // AI answers after 3 seconds
      }
      
      // Update local state
      setPlayedCard(card);
      setCardBeingAnswered(card);
      
      // Remove the card from player's hand
      const updatedHand = playerHand.filter(c => c.id !== card.id);
      setPlayerHand(updatedHand);
      
      // Update hand in database
      if (isPlayer1) {
        await supabase
          .from('poker_game_sessions')
          .update({ player1_hand: updatedHand })
          .eq('id', gameSession.id);
      } else {
        await supabase
          .from('poker_game_sessions')
          .update({ player2_hand: updatedHand })
          .eq('id', gameSession.id);
      }
      
      // Show toast
      toast.success("Card played! Waiting for opponent to answer...");
      
    } catch (error) {
      console.error("Error in playCard:", error);
      toast.error("An error occurred while playing card.");
    }
  };
  
  // Handle player answering a card
  const handleAnswerCard = async () => {
    if (!cardBeingAnswered || !gameSession) return;
    
    try {
      // Compare input with answer
      const userAnswer = answerInput.trim().toLowerCase();
      const correctAnswer = cardBeingAnswered.answer.trim().toLowerCase();
      const isCorrect = userAnswer === correctAnswer;
      
      console.log("Handling answer:", { userAnswer, correctAnswer, isCorrect });
      
      // Process the answer effects
      await processCardAnswer(isCorrect);
      
      // Reset input
      setAnswerInput("");
      
      // Show feedback toast
      if (isCorrect) {
        toast.success("Correct answer!");
      } else {
        toast.error(`Incorrect! The correct answer was: ${cardBeingAnswered.answer}`);
      }
      
    } catch (error) {
      console.error("Error in handleAnswerCard:", error);
      toast.error("An error occurred while processing your answer.");
    }
  };
  
  // Process the effects of answering a card
  const processCardAnswer = async (isCorrect) => {
    if (!gameSession || !cardBeingAnswered) return;
    
    try {
      const updates = {};
      const actionLogEntries = [];
      
      // Determine which player answered (the one whose turn it is NOT)
      const answeringPlayerId = gameSession.current_turn === gameSession.player1_id ? 
        gameSession.player2_id : gameSession.player1_id;
      
      // Determine if the current user is the answerer
      const isCurrentUserAnswerer = user.id === answeringPlayerId;
      
      // Get current health and shields
      let player1Health = gameSession.player1_health;
      let player2Health = gameSession.player2_health;
      let player1Shields = gameSession.player1_shields;
      let player2Shields = gameSession.player2_shields;
      
      // Apply card effects based on card type and answer correctness
      if (isCorrect) {
        // Answerer defended successfully
        actionLogEntries.push(`${isCurrentUserAnswerer ? 'You' : 'Opponent'} answered correctly and defended!`);
        
        // Apply specific effects for card types
        switch (cardBeingAnswered.type) {
          case CARD_TYPES.HEALING:
            // For healing cards, if defender answers correctly, they get healed instead
            if (answeringPlayerId === gameSession.player1_id) {
              player1Health = Math.min(100, player1Health + cardBeingAnswered.healAmount);
              actionLogEntries.push(`${isCurrentUserAnswerer ? 'You' : 'Opponent'} gained ${cardBeingAnswered.healAmount} health!`);
            } else {
              player2Health = Math.min(100, player2Health + cardBeingAnswered.healAmount);
              actionLogEntries.push(`${isCurrentUserAnswerer ? 'You' : 'Opponent'} gained ${cardBeingAnswered.healAmount} health!`);
            }
            break;
            
          case CARD_TYPES.SHIELD:
            // Defender gets the shield
            if (answeringPlayerId === gameSession.player1_id) {
              player1Shields += cardBeingAnswered.shieldAmount;
              actionLogEntries.push(`${isCurrentUserAnswerer ? 'You' : 'Opponent'} gained ${cardBeingAnswered.shieldAmount} shield!`);
            } else {
              player2Shields += cardBeingAnswered.shieldAmount;
              actionLogEntries.push(`${isCurrentUserAnswerer ? 'You' : 'Opponent'} gained ${cardBeingAnswered.shieldAmount} shield!`);
            }
            break;
            
          default:
            // No additional effects for other card types when defended
            break;
        }
      } else {
        // Answerer took damage
        // Apply damage based on card type
        let damageAmount = cardBeingAnswered.damage || BASE_DAMAGE;
        
        if (answeringPlayerId === gameSession.player1_id) {
          // Apply damage to player 1 (first use up shields)
          if (player1Shields > 0) {
            if (player1Shields >= damageAmount) {
              player1Shields -= damageAmount;
              damageAmount = 0;
              actionLogEntries.push(`${isCurrentUserAnswerer ? 'Your' : 'Opponent\'s'} shield absorbed ${cardBeingAnswered.damage} damage!`);
            } else {
              damageAmount -= player1Shields;
              actionLogEntries.push(`${isCurrentUserAnswerer ? 'Your' : 'Opponent\'s'} shield absorbed ${player1Shields} damage!`);
              player1Shields = 0;
            }
          }
          
          if (damageAmount > 0) {
            player1Health = Math.max(0, player1Health - damageAmount);
            actionLogEntries.push(`${isCurrentUserAnswerer ? 'You' : 'Opponent'} took ${damageAmount} damage!`);
          }
          
          // Apply drain effect if applicable
          if (cardBeingAnswered.type === CARD_TYPES.DRAIN && cardBeingAnswered.drainAmount) {
            player2Health = Math.min(100, player2Health + cardBeingAnswered.drainAmount);
            actionLogEntries.push(`${!isCurrentUserAnswerer ? 'You' : 'Opponent'} drained ${cardBeingAnswered.drainAmount} health!`);
          }
        } else {
          // Apply damage to player 2
          if (player2Shields > 0) {
            if (player2Shields >= damageAmount) {
              player2Shields -= damageAmount;
              damageAmount = 0;
              actionLogEntries.push(`${isCurrentUserAnswerer ? 'Your' : 'Opponent\'s'} shield absorbed ${cardBeingAnswered.damage} damage!`);
            } else {
              damageAmount -= player2Shields;
              actionLogEntries.push(`${isCurrentUserAnswerer ? 'Your' : 'Opponent\'s'} shield absorbed ${player2Shields} damage!`);
              player2Shields = 0;
            }
          }
          
          if (damageAmount > 0) {
            player2Health = Math.max(0, player2Health - damageAmount);
            actionLogEntries.push(`${isCurrentUserAnswerer ? 'You' : 'Opponent'} took ${damageAmount} damage!`);
          }
          
          // Apply drain effect if applicable
          if (cardBeingAnswered.type === CARD_TYPES.DRAIN && cardBeingAnswered.drainAmount) {
            player1Health = Math.min(100, player1Health + cardBeingAnswered.drainAmount);
            actionLogEntries.push(`${!isCurrentUserAnswerer ? 'You' : 'Opponent'} drained ${cardBeingAnswered.drainAmount} health!`);
          }
        }
      }
      
      // Update health and shields in updates object
      updates.player1_health = player1Health;
      updates.player2_health = player2Health;
      updates.player1_shields = player1Shields;
      updates.player2_shields = player2Shields;
      
      // Determine next turn (always switch turns after a card is played and answered)
      updates.current_turn = gameSession.current_turn === gameSession.player1_id ? 
        gameSession.player2_id : gameSession.player1_id;
      
      // Draw a new card for the next player if their hand isn't full
      const nextPlayerIsPlayer1 = updates.current_turn === gameSession.player1_id;
      const nextPlayerHand = nextPlayerIsPlayer1 ? gameSession.player1_hand : gameSession.player2_hand;
      
      if (nextPlayerHand.length < MAX_HAND_SIZE && gameSession.remaining_deck.length > 0) {
        const drawResult = dealCards(gameSession.remaining_deck, nextPlayerHand, 1);
        
        if (nextPlayerIsPlayer1) {
          updates.player1_hand = drawResult.updatedHand;
        } else {
          updates.player2_hand = drawResult.updatedHand;
        }
        
        updates.remaining_deck = drawResult.updatedDeck;
        actionLogEntries.push(`${nextPlayerIsPlayer1 === isPlayer1 ? 'You' : 'Opponent'} drew a card.`);
      }
      
      // Clear played card and card being answered
      updates.played_card = null;
      updates.card_being_answered = null;
      updates.answer_timeout = null;
      
      // Update action log
      updates.action_log = [...(gameSession.action_log || []), ...actionLogEntries];
      
      // Check for game end
      if (player1Health <= 0 || player2Health <= 0) {
        updates.state = 'finished';
        
        if (player1Health <= 0 && player2Health <= 0) {
          updates.winner = 'draw';
          actionLogEntries.push("The game ended in a draw!");
        } else if (player1Health <= 0) {
          updates.winner = gameSession.player2_id;
          actionLogEntries.push(`${gameSession.player2_id === user.id ? 'You' : 'Opponent'} won the game!`);
        } else if (player2Health <= 0) {
          updates.winner = gameSession.player1_id;
          actionLogEntries.push(`${gameSession.player1_id === user.id ? 'You' : 'Opponent'} won the game!`);
        }
      }
      
      updates.updated_at = new Date().toISOString();
      
      console.log("Updating session after answer:", updates);
      
      // Update the session in the database
      const { error } = await supabase
        .from('poker_game_sessions')
        .update(updates)
        .eq('id', gameSession.id);
        
      if (error) {
        console.error("Error updating session after answer:", error);
        return;
      }
      
      // Update local state for action log
      setActionLog(updates.action_log);
      
      // Clear local state for the answered card
      setCardBeingAnswered(null);
      setPlayedCard(null);
      
      // Check for game end in local state
      if (updates.state === 'finished') {
        const userWon = updates.winner === user.id;
        handleGameEnd(userWon ? "player1win" : "player2win");
      }
      
    } catch (error) {
      console.error("Error in processCardAnswer:", error);
    }
  };
  
  // Handle AI answering the played card
  const handleAiAnswer = async () => {
    if (opponentType !== "ai" || !cardBeingAnswered) return;
    
    console.log("AI is answering the card");
    
    // Determine if AI answers correctly (70% chance)
    const isCorrect = Math.random() < 0.7;
    
    // Process the card answer as if AI answered
    await processCardAnswer(isCorrect);
    
    // Add to action log
    addToActionLog(`AI ${isCorrect ? 'correctly' : 'incorrectly'} answered the card.`);
    
    // Show toast notification
    if (isCorrect) {
      toast.error("AI answered correctly and defended!");
    } else {
      toast.success("AI answered incorrectly and took damage!");
    }
  };
  
  // Add entry to action log
  const addToActionLog = (entry) => {
    const newEntry = {
      message: entry,
      timestamp: new Date().toISOString()
    };
    
    setActionLog(prev => [...prev, newEntry]);
  };
  
  // Get card type name for display
  const getCardTypeName = (type) => {
    switch (type) {
      case CARD_TYPES.NORMAL: return "Normal";
      case CARD_TYPES.HEALING: return "Healing";
      case CARD_TYPES.DOUBLE_DAMAGE: return "Double Damage";
      case CARD_TYPES.SHIELD: return "Shield";
      case CARD_TYPES.DRAIN: return "Drain";
      case CARD_TYPES.CUSTOM: return "Custom";
      default: return "Unknown";
    }
  };
  
  // Get card icon based on type
  const getCardIcon = (type) => {
    switch (type) {
      case CARD_TYPES.HEALING: return <GiHeartPlus className="text-green-500" size={24} />;
      case CARD_TYPES.DOUBLE_DAMAGE: return <MdWhatshot className="text-red-500" size={24} />;
      case CARD_TYPES.SHIELD: return <MdShield className="text-blue-500" size={24} />;
      case CARD_TYPES.DRAIN: return <GiHeartMinus className="text-purple-500" size={24} />;
      case CARD_TYPES.CUSTOM: return <GiPokerHand className="text-yellow-500" size={24} />;
      default: return <GiPokerHand className="text-gray-500" size={24} />;
    }
  };
  
  // Get card color class based on type
  const getCardColorClass = (type) => {
    switch (type) {
      case CARD_TYPES.HEALING: return "bg-green-50 border-green-200";
      case CARD_TYPES.DOUBLE_DAMAGE: return "bg-red-50 border-red-200";
      case CARD_TYPES.SHIELD: return "bg-blue-50 border-blue-200";
      case CARD_TYPES.DRAIN: return "bg-purple-50 border-purple-200";
      case CARD_TYPES.CUSTOM: return "bg-yellow-50 border-yellow-200";
      default: return "bg-white border-gray-200";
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
    
    // Otherwise, play vs AI
    if (opponentType === "ai") {
      setOpponentName("AI");
      setOpponentAvatar(null);
      startPlayingGame();
    }
  };
  
  // Start the actual gameplay
  const startPlayingGame = async () => {
    console.log("Starting game with opponent type:", opponentType);
    
    // Get invitation ID for multiplayer
    let invitationId = null;
    if (opponentType === "friend") {
      invitationId = searchParams.get('invitation') || (sentInvitation?.id);
      
      if (invitationId) {
        // Create or get game session for multiplayer
        let session = await getSessionByInvitationId(invitationId);
        
        if (!session) {
          session = await createGameSession();
        } else {
          setGameSession(session);
          setIsPlayer1(user.id === session.player1_id);
        }
        
        if (!session) {
          console.error("Failed to create or get game session");
          toast.error("Failed to start game. Please try again.");
          return;
        }
        
        // Subscribe to the session for updates
        subscribeToGameSession(invitationId);
        
        // Update game state
        setGameState("playing");
        
        // Initialize player hand from session
        setPlayerHand(isPlayer1 ? session.player1_hand : session.player2_hand);
        setOpponentHandSize((isPlayer1 ? session.player2_hand : session.player1_hand).length);
        
        // Initialize health
        setPlayerHealth({
          player1: isPlayer1 ? session.player1_health : session.player2_health,
          player2: isPlayer1 ? session.player2_health : session.player1_health
        });
        
        // Initialize shields
        setPlayerShields({
          player1: isPlayer1 ? session.player1_shields : session.player2_shields,
          player2: isPlayer1 ? session.player2_shields : session.player1_shields
        });
        
        // Set current turn
        setCurrentTurn(session.current_turn === (isPlayer1 ? session.player1_id : session.player2_id) ? 'player1' : 'player2');
        
        return;
      }
    }
    
    // For AI mode or if multiplayer setup failed
    // Prepare the game cards
    const gameCards = prepareGameCards(flashcards);
    
    // Deal initial hands
    const playerDeal = dealCards(gameCards, [], MAX_HAND_SIZE);
    const aiDeal = dealCards(playerDeal.updatedDeck, [], MAX_HAND_SIZE);
    
    // Set player hand and AI hand size
    setPlayerHand(playerDeal.updatedHand);
    setOpponentHandSize(MAX_HAND_SIZE);
    
    // Set initial health and shields
    setPlayerHealth({ player1: 100, player2: 100 });
    setPlayerShields({ player1: 0, player2: 0 });
    
    // Player goes first
    setCurrentTurn('player1');
    
    // Update game state
    setGameState("playing");
    
    // Start the timer
    if (timerRef.current) {
      clearInterval(timerRef.current);
    }
    
    timerRef.current = setInterval(() => {
      setTimeElapsed(prev => prev + 1);
    }, 1000);
  };
  
  // Handle game end
  const handleGameEnd = (result) => {
    setGameState(result);
    clearInterval(timerRef.current);
    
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
  const handleRestart = () => {
    // Clean up any active game sessions
    if (gameSession?.id) {
      try {
        // Delete the game session when restarting
        supabase
          .from('poker_game_sessions')
          .delete()
          .eq('id', gameSession.id)
          .then(() => console.log("Game session deleted on restart"))
          .catch(error => console.error("Error cleaning up game session on restart:", error));
      } catch (error) {
        console.error("Error cleaning up game session on restart:", error);
      }
    }
    
    // Go back to setup screen
    setGameState("setup");
    setTimeElapsed(0);
    setActionLog([]);
    setGameSession(null);
    
    // Clear timers
    clearInterval(timerRef.current);
  };
  
  // Format time for display
  const formatTime = (seconds) => {
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${mins.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
  };
  
  // Handle going back
  const handleBack = async () => {
    // Clean up any active game sessions
    if (gameSession) {
      try {
        // If we're in an active multiplayer session, delete it
        if (gameSession.state === 'playing') {
          await supabase
            .from('poker_game_sessions')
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
  
  // Accept an invitation (for the receiver)
  const acceptInvitation = async () => {
    if (!receivedInvitation) {
      console.error("No received invitation to accept");
      toast.error("No invitation available");
      return;
    }
    
    try {
      console.log("Accepting invitation:", receivedInvitation);
      
      // CRITICAL: Store invitation ID before updating
      const invitationId = receivedInvitation.id;
      
      // Update the invitation status in the database
      // Add a timestamp to track when it was accepted
      const { data: updatedInvitation, error } = await supabase
        .from('game_invitations')
        .update({ 
          status: 'accepted',
          updated_at: new Date().toISOString()
        })
        .eq('id', invitationId)
        .select()
        .single();
        
      if (error || !updatedInvitation) {
        console.error("Failed to accept invitation:", error);
        toast.error("Failed to accept invitation.");
        return;
      }
      
      console.log("Invitation accepted successfully in database:", updatedInvitation);
      
      // Update local state
      setInvitationStatus('accepted');
      
      // Set up the game with the friend who sent the invitation
      const invitingSender = contextFriends.find(f => f.id === receivedInvitation.sender_id);
      
      setOpponentName(invitingSender?.display_name || receivedInvitation.sender_name || "Friend");
      setOpponentAvatar(invitingSender?.avatar || null);
      setOpponentType("friend");
      
      // Ensure we're storing the updated invitation in state
      setSentInvitation(updatedInvitation);
      
      // IMPORTANT: Set gameState to waiting_room first before redirecting
      // This ensures the state is immediately updated for the current session
      setGameState("waiting_room");
      
      // If we need to fetch flashcards from the invitation metadata
      let examIdForUrl = examId;
      if (receivedInvitation.metadata?.exam_id && !examId) {
        examIdForUrl = receivedInvitation.metadata.exam_id;
        try {
          const { data: examData, error: examError } = await supabase
            .from("exams")
            .select("flashcards, title")
            .eq("id", receivedInvitation.metadata.exam_id)
            .single();
            
          if (examError) throw examError;
          
          if (examData?.flashcards?.questions) {
            // This will be used later in createGameSession
            console.log("Successfully loaded flashcards from invitation exam:", examData.flashcards.questions.length);
          }
        } catch (err) {
          console.error("Error fetching flashcards from invitation:", err);
          toast.error("Failed to load game content. Please try again.");
        }
      }
      
      // IMPORTANT: Store this acceptance in localStorage to persist across page reload
      try {
        localStorage.setItem('flashcard_poker_accepted_invitation', invitationId);
        localStorage.setItem('flashcard_poker_last_accepted', new Date().toISOString());
        console.log("Stored acceptance in localStorage for persistence");
      } catch (e) {
        console.error("Could not store in localStorage:", e);
      }
      
      // Force redirect to game URL with invitation parameter to ensure proper state
      let gameUrl = `/flashcard-poker?invitation=${invitationId}`;
      
      // Also include exam_id if available in the invitation metadata
      if (examIdForUrl) {
        gameUrl += `&exam_id=${examIdForUrl}`;
      }
      
      console.log("REDIRECTING to game page:", gameUrl);
      
      // Clear notification before redirect
      setReceivedInvitation(null);
      
      // Show toast message
      toast.success("You've joined the game! Entering waiting room...", {
        duration: 3000
      });
      
      // Short delay before redirect to allow the toast to be visible
      // and for the state changes to take effect
      setTimeout(() => {
        // Force a full page redirect to the flashcard-poker page with the invitation ID
        window.location.href = gameUrl;
      }, 1500);
      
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
  
  // Card component for displaying a playable card
  const Card = ({ card, onClick, isDisabled }) => {
    return (
      <div 
        className={`relative w-full max-w-[150px] h-[200px] rounded-lg border-2 p-2 flex flex-col shadow-md 
          ${getCardColorClass(card.type)} ${isDisabled ? 'opacity-60 cursor-not-allowed' : 'cursor-pointer hover:shadow-lg transform hover:-translate-y-1 transition-all'}`}
        onClick={isDisabled ? undefined : () => onClick(card)}
      >
        <div className="flex justify-between items-center mb-2">
          <span className="text-xs font-semibold">{getCardTypeName(card.type)}</span>
          {getCardIcon(card.type)}
        </div>
        
        <div className="flex-1 overflow-y-auto text-sm">
          <p className="font-medium mb-1">Question:</p>
          <p className="mb-2">{card.question}</p>
        </div>
        
        {card.type !== CARD_TYPES.NORMAL && (
          <div className="mt-auto pt-2 border-t border-gray-200 text-xs">
            {card.type === CARD_TYPES.HEALING && (
              <div className="flex items-center text-green-600">
                <GiHeartPlus className="mr-1" /> +{card.healAmount} HP
              </div>
            )}
            {card.type === CARD_TYPES.DOUBLE_DAMAGE && (
              <div className="flex items-center text-red-600">
                <MdWhatshot className="mr-1" /> {card.damage} Damage
              </div>
            )}
            {card.type === CARD_TYPES.SHIELD && (
              <div className="flex items-center text-blue-600">
                <MdShield className="mr-1" /> +{card.shieldAmount} Shield
              </div>
            )}
            {card.type === CARD_TYPES.DRAIN && (
              <div className="flex items-center text-purple-600">
                <GiHeartMinus className="mr-1" /> Drain {card.drainAmount} HP
              </div>
            )}
          </div>
        )}
      </div>
    );
  };
  
  // Listen for game invitations and status changes
  useEffect(() => {
    if (!user) return;
    
    console.log("Setting up invitation listener for user:", user.id);
    
    // Create a unique channel name for this user to avoid conflicts
    const channelName = `poker_invitations_${user.id}_${Date.now()}`;
    
    // Listen for new invitations sent to this user
    const invitationChannel = supabase
      .channel(channelName)
      .on(
        'postgres_changes',
        { 
          event: 'INSERT', 
          schema: 'public', 
          table: 'game_invitations',
          filter: `receiver_id=eq.${user.id} AND game_type=eq.flashcard_poker` 
        },
        (payload) => {
          console.log("Received new invitation:", payload.new);
          // Show notification for new invitation
          setReceivedInvitation({
            ...payload.new,
            senderName: payload.new.sender_name || 'A friend'
          });
          
          // Show toast notification as an additional alert
          toast.success(`${payload.new.sender_name || 'A friend'} invited you to play Flashcard Poker!`, {
            duration: 5000
          });
        }
      )
      .subscribe((status) => {
        console.log(`Invitation channel status for user ${user.id}:`, status);
      });
      
    // Also check for any pending invitations that may have been missed
    const checkPendingInvitations = async () => {
      try {
        const { data, error } = await supabase
          .from('game_invitations')
          .select('*')
          .eq('receiver_id', user.id)
          .eq('game_type', 'flashcard_poker')
          .eq('status', 'pending')
          .order('sent_at', { ascending: false })
          .limit(1);
          
        if (error) {
          console.error("Error checking pending invitations:", error);
          return;
        }
        
        if (data && data.length > 0) {
          console.log("Found pending invitation:", data[0]);
          setReceivedInvitation({
            ...data[0],
            senderName: data[0].sender_name || 'A friend'
          });
        }
      } catch (error) {
        console.error("Error checking pending invitations:", error);
      }
    };
    
    checkPendingInvitations();
      
    // Cleanup subscription
    return () => {
      console.log("Cleaning up invitation channel for user:", user.id);
      supabase.removeChannel(invitationChannel);
    };
  }, [user, supabase, toast]);
  
  // Effect to setup game session subscription
  useEffect(() => {
    let sessionChannel = null;
    
    const setupSessionSubscription = async () => {
      // Get invitation ID for subscription
      let invitationId = searchParams.get('invitation') || (sentInvitation?.id);
      
      if (!invitationId || gameState !== "playing" || opponentType !== "friend") {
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
  }, [gameState, opponentType, sentInvitation, user, searchParams]);
  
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
          <h1 className="text-xl font-bold">Waiting Room - Flashcard Poker</h1>
          <div className="w-10"></div> {/* Empty div for balance */}
        </div>
        
        {/* Waiting Room Content */}
        <div className="flex-1 flex flex-col md:flex-row p-4 gap-4">
          {/* Game Rules Section */}
          <div className="flex-1 flex flex-col">
            <div className="mb-4 p-4 bg-white rounded-lg shadow-md">
              <h2 className="text-xl font-bold mb-2">Game Rules</h2>
              <div className="space-y-3 text-gray-700">
                <p>Welcome to <span className="font-bold">Flashcard Poker</span>, a battle game where knowledge is your weapon!</p>
                
                <div className="ml-4 space-y-2">
                  <p><span className="font-semibold">1.</span> Each player starts with 100 health points and 5 cards.</p>
                  <p><span className="font-semibold">2.</span> On your turn, play a card to attack your opponent.</p>
                  <p><span className="font-semibold">3.</span> The opponent must answer the question correctly to defend.</p>
                  <p><span className="font-semibold">4.</span> If they answer incorrectly, they take damage.</p>
                  <p><span className="font-semibold">5.</span> Special cards have unique effects:</p>
                  
                  <div className="ml-6 space-y-1 text-sm">
                    <p className="flex items-center"><GiHeartPlus className="text-green-500 mr-2" /> <span className="font-medium text-green-700">Healing cards</span> restore your health if played, or the opponent's if they defend correctly.</p>
                    <p className="flex items-center"><MdWhatshot className="text-red-500 mr-2" /> <span className="font-medium text-red-700">Double Damage cards</span> deal twice the normal damage.</p>
                    <p className="flex items-center"><MdShield className="text-blue-500 mr-2" /> <span className="font-medium text-blue-700">Shield cards</span> provide protection that absorbs damage.</p>
                    <p className="flex items-center"><GiHeartMinus className="text-purple-500 mr-2" /> <span className="font-medium text-purple-700">Drain cards</span> deal damage and heal you for a portion of it.</p>
                  </div>
                  
                  <p><span className="font-semibold">6.</span> The first player to reduce their opponent's health to zero wins!</p>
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
          <h1 className="text-xl font-bold">Flashcard Poker Setup</h1>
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
                    <p className="text-gray-600">No friends found. You can still play with the AI opponent.</p>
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
  
  // Game UI for gameplay
  return (
    <div className="flex flex-col h-full">
      {/* Header bar */}
      <div className="bg-gray-800 text-white p-4 flex justify-between items-center">
        <button 
          onClick={handleBack}
          className="flex items-center hover:bg-gray-700 p-2 rounded"
        >
          <MdArrowBack className="mr-1" /> Back
        </button>
        <h1 className="text-xl font-bold">
          Flashcard Poker {opponentType === "friend" ? "(Multiplayer)" : ""}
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
          {/* Health bars */}
          <div className="mb-4 bg-gray-100 p-4 rounded-lg">
            <div className="mb-3">
              <div className="flex justify-between mb-1 items-center">
                <div className="font-medium flex items-center">
                  <span className="mr-2">Your Health</span>
                  {playerShields.player1 > 0 && (
                    <span className="text-blue-600 text-sm flex items-center">
                      <MdShield className="mr-0.5" /> {playerShields.player1}
                    </span>
                  )}
                </div>
                <div className="flex items-center">
                  <FaHeart className="text-red-500 mr-1" />
                  <span>{playerHealth.player1}</span>
                </div>
              </div>
              <div className="w-full bg-gray-200 h-4 rounded-full overflow-hidden">
                <div 
                  className="bg-red-500 h-full transition-all duration-500 ease-out"
                  style={{ width: `${playerHealth.player1}%` }}
                ></div>
              </div>
            </div>
            
            <div>
              <div className="flex justify-between mb-1 items-center">
                <div className="font-medium flex items-center">
                  <span className="mr-2">{opponentName}'s Health</span>
                  {playerShields.player2 > 0 && (
                    <span className="text-blue-600 text-sm flex items-center">
                      <MdShield className="mr-0.5" /> {playerShields.player2}
                    </span>
                  )}
                </div>
                <div className="flex items-center">
                  <FaHeart className="text-red-500 mr-1" />
                  <span>{playerHealth.player2}</span>
                </div>
              </div>
              <div className="w-full bg-gray-200 h-4 rounded-full overflow-hidden">
                <div 
                  className="bg-red-500 h-full transition-all duration-500 ease-out"
                  style={{ width: `${playerHealth.player2}%` }}
                ></div>
              </div>
            </div>
            
            {/* Current turn indicator */}
            <div className="mt-3 text-center">
              <span className={`inline-block px-3 py-1 rounded-full text-sm font-medium
                ${currentTurn === 'player1' ? 'bg-green-100 text-green-800' : 'bg-amber-100 text-amber-800'}`}>
                {currentTurn === 'player1' ? 'Your Turn' : `${opponentName}'s Turn`}
              </span>
            </div>
          </div>
          
          {/* Played card and answer section */}
          {cardBeingAnswered && (
            <div className="bg-white rounded-lg shadow-md p-6 mb-4">
              <h3 className="text-lg font-bold mb-4 text-center">Answer This Card</h3>
              
              <div className="flex flex-col md:flex-row gap-4 mb-4">
                <div className="md:w-1/2">
                  <div className={`p-4 rounded-lg ${getCardColorClass(cardBeingAnswered.type)}`}>
                    <div className="flex justify-between items-center mb-2">
                      <span className="text-sm font-semibold">{getCardTypeName(cardBeingAnswered.type)}</span>
                      {getCardIcon(cardBeingAnswered.type)}
                    </div>
                    
                    <p className="font-medium mb-1">Question:</p>
                    <p className="text-xl mb-4">{cardBeingAnswered.question}</p>
                  </div>
                </div>
                
                <div className="md:w-1/2">
                  <p className="font-medium mb-2">Your Answer:</p>
                  <input
                    ref={inputRef}
                    type="text"
                    value={answerInput}
                    onChange={(e) => setAnswerInput(e.target.value)}
                    placeholder="Type your answer here"
                    className="w-full p-3 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 mb-4"
                    autoFocus
                  />
                  
                  <button
                    onClick={handleAnswerCard}
                    className="w-full py-3 bg-blue-500 hover:bg-blue-600 text-white rounded-lg transition font-medium"
                  >
                    Submit Answer
                  </button>
                </div>
              </div>
            </div>
          )}
          
          {/* Player's hand */}
          <div className="bg-white rounded-lg shadow-md p-6 mb-4">
            <h3 className="text-lg font-bold mb-4">Your Hand ({playerHand.length}/5)</h3>
            
            <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-5 gap-4">
              {playerHand.map(card => (
                <Card 
                  key={card.id} 
                  card={card} 
                  onClick={playCard}
                  isDisabled={currentTurn !== 'player1' || cardBeingAnswered !== null} 
                />
              ))}
              
              {playerHand.length === 0 && (
                <div className="col-span-full text-center py-8 text-gray-500">
                  <p>No cards in your hand.</p>
                </div>
              )}
            </div>
          </div>
        </div>
        
        {/* Sidebar with game info */}
        <div className="md:w-64 bg-white rounded-lg shadow-md p-4">
          {/* Opponent info */}
          <div className="mb-4">
            <h3 className="font-bold mb-2">Opponent</h3>
            <div className="flex items-center">
              <div className="relative w-10 h-10 mr-3">
                {opponentAvatar ? (
                  <Image
                    src={opponentAvatar}
                    alt={opponentName}
                    fill
                    className="rounded-full object-cover"
                  />
                ) : (
                  <div className="w-10 h-10 rounded-full bg-red-100 flex items-center justify-center">
                    <span className="text-red-600 font-bold">
                      {opponentName.charAt(0)}
                    </span>
                  </div>
                )}
              </div>
              <div>
                <div className="font-medium">{opponentName}</div>
                <div className="text-sm text-gray-500">Cards: {opponentHandSize}</div>
              </div>
            </div>
          </div>
          
          {/* Action log */}
          <h3 className="font-bold mb-2">Action Log</h3>
          <div className="bg-gray-50 rounded-lg p-2 h-60 overflow-y-auto">
            {actionLog.length > 0 ? (
              <ul className="space-y-2">
                {actionLog.map((entry, index) => (
                  <li key={index} className="text-sm border-b border-gray-200 pb-1">
                    <div className="text-gray-700">{entry.message}</div>
                    <div className="text-xs text-gray-500">
                      {new Date(entry.timestamp).toLocaleTimeString()}
                    </div>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-gray-500 text-sm text-center py-4">No actions yet</p>
            )}
          </div>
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
                : `${opponentName} Wins!`}
            </h2>
            
            <p className="text-gray-600 mb-6">
              {gameState === "player1win" 
                ? "Congratulations! You've defeated your opponent!" 
                : `${opponentName} has defeated you!`}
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