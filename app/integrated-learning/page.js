"use client";

import { useState, useEffect, useRef, useCallback } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { supabase } from "../utils/supabase/client";
import toast from "react-hot-toast";
import { MdArrowBack, MdRefresh, MdCheck, MdClose, MdChevronLeft, MdChevronRight, MdOutlineTimer, MdOutlineFlag } from "react-icons/md";
import { BiShuffle, BiCrown } from 'react-icons/bi';
import { FaStar, FaRegStar } from 'react-icons/fa';
import { calculateNextReview } from "../utils/spacedRepetition";
import { useUser } from '../contexts/UserContext';
import Link from "next/link";
import styles from './styles.module.css';

export default function IntegratedLearningPage() {
  const searchParams = useSearchParams();
  const router = useRouter();
  const { user } = useUser();
  
  // Card state
  const [cards, setCards] = useState([]);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [showAnswer, setShowAnswer] = useState(false);
  const [loading, setLoading] = useState(true);
  
  // Session stats
  const [sessionStats, setSessionStats] = useState({
    again: 0,
    hard: 0,
    good: 0,
    easy: 0,
    totalReviewed: 0,
    correctAnswers: 0,
    incorrectAnswers: 0
  });
  
  // Mastery tracking
  const [mastery, setMastery] = useState({});
  const [resurrectedCards, setResurrectedCards] = useState([]);
  
  // Mode tracking
  const [currentMode, setCurrentMode] = useState("learning"); // learning, testing, sentence, fill-blank
  const [userAnswer, setUserAnswer] = useState('');
  const [isCorrect, setIsCorrect] = useState(null);
  const answerInputRef = useRef(null);
  
  // Sentence building
  const [userSentence, setUserSentence] = useState('');
  const [sentenceFeedback, setSetenceFeedback] = useState(null);
  const [savedSentences, setSavedSentences] = useState({});
  const sentenceInputRef = useRef(null);
  
  // Fill in the blank
  const [blankSentence, setBlankSentence] = useState('');
  const [blankAnswer, setBlankAnswer] = useState('');
  const [blankResult, setBlankResult] = useState(null);
  const blankInputRef = useRef(null);
  
  // Counter for mastery level needed to introduce new cards
  const [masteryCounter, setMasteryCounter] = useState(0);
  const [lastResurrectionCheck, setLastResurrectionCheck] = useState(Date.now());
  
  // Card transition animation
  const cardRef = useRef(null);
  const [cardAnimation, setCardAnimation] = useState('');
  
  // Track card progression through modes
  const [cardModeHistory, setCardModeHistory] = useState({});
  
  // Add a new state for filtering starred cards
  const [showOnlyStarred, setShowOnlyStarred] = useState(false);
  
  // Add a state for expanded feedback
  const [expandedFeedback, setExpandedFeedback] = useState(false);
  
  // Add states for expanded corrections and improved sections
  const [expandedCorrections, setExpandedCorrections] = useState(false);
  const [expandedImproved, setExpandedImproved] = useState(false);
  
  // Add state for keyboard shortcut help panel
  const [showShortcutsHelp, setShowShortcutsHelp] = useState(false);
  
  useEffect(() => {
    const examId = searchParams.get("exam_id");
    const topicId = searchParams.get("topic_id");
    const courseId = searchParams.get("course_id");
    
    if (examId || topicId) {
      fetchCards(examId, topicId);
    } else {
      setLoading(false);
    }
    
    // Load saved sentences from localStorage
    const loadSavedSentences = () => {
      try {
        const saved = localStorage.getItem('savedSentences');
        if (saved) {
          setSavedSentences(JSON.parse(saved));
        }
      } catch (error) {
        console.error("Error loading saved sentences:", error);
      }
    };
    
    loadSavedSentences();
  }, [searchParams]);
  
  const fetchCards = async (examId, topicId) => {
    try {
      setLoading(true);
      let allCards = [];
      
      if (examId) {
        // Fetch from a specific exam
        const { data: examData, error: examError } = await supabase
          .from("exams")
          .select("flashcards, title")
          .eq("id", examId)
          .single();
          
        if (examError) throw examError;
        
        if (examData?.flashcards?.questions) {
          allCards = examData.flashcards.questions.map(card => ({
            ...card,
            source: "exam",
            sourceId: examId,
            examTitle: examData.title
          }));
        }
      } else if (topicId) {
        // Fetch from a topic (multiple exams)
        const { data: topicExams, error: topicExamsError } = await supabase
          .from("topic_exams")
          .select(`
            exam:exam_id (
              id,
              title,
              flashcards
            )
          `)
          .eq("topic_id", topicId);
          
        if (topicExamsError) throw topicExamsError;
        
        if (topicExams?.length > 0) {
          topicExams.forEach(te => {
            if (te.exam?.flashcards?.questions) {
              allCards.push(...te.exam.flashcards.questions.map(card => ({
                ...card,
                source: "exam",
                sourceId: te.exam.id,
                examTitle: te.exam.title
              })));
            }
          });
        }
      }
      
      if (allCards.length > 0) {
        // Load mastery data from localStorage
        let masterySave = {};
        try {
          const saved = localStorage.getItem(`mastery_${examId || topicId}`);
          if (saved) {
            masterySave = JSON.parse(saved);
          }
        } catch (error) {
          console.error("Error loading mastery data:", error);
        }
        
        setMastery(masterySave);
        
        // Initialize mode history for all cards
        const initialModeHistory = {};
        allCards.forEach(card => {
          // Always start in learning mode for cards with no mastery
          // Use testing mode for cards with mastery level 2 or higher
          let initialMode = "learning";
          if (masterySave[card.id] && masterySave[card.id].level >= 2) {
            initialMode = "testing";
          }
          
          initialModeHistory[card.id] = { 
            lastMode: null,
            currentMode: initialMode
          };
        });
        setCardModeHistory(initialModeHistory);
        
        // Prepare cards with prioritization
        prepareCards(allCards, masterySave);
      } else {
        toast.error("No flashcards found");
        setCards([]);
      }
      
      setLoading(false);
    } catch (error) {
      console.error("Error fetching cards:", error);
      toast.error("Failed to load flashcards");
      setLoading(false);
    }
  };
  
  const prepareCards = (allCards, masterySave = {}) => {
    // Normalize cards
    const normalizedCards = allCards.map(card => ({
      id: card.id || `${Date.now()}_${Math.random().toString(36).substr(2, 9)}`,
      question: card.question || "",
      answer: card.answer || "",
      rating: card.rating || "New",
      interval: card.interval || 0,
      easeFactor: card.easeFactor || 2.5,
      repetitions: card.repetitions || 0,
      lapses: card.lapses || 0,
      lastReviewed: card.lastReviewed || card.lastRated || null,
      nextReview: card.nextReview || new Date().toISOString(),
      starred: card.starred || false,
      source: card.source || "unknown",
      sourceId: card.sourceId || null,
      examTitle: card.examTitle || "",
      // Add mastery level if available
      mastery: masterySave[card.id]?.level || 0,
      userSentence: masterySave[card.id]?.sentence || ""
    }));
    
    // Split cards into categories for prioritization
    const newCards = normalizedCards.filter(card => 
      !masterySave[card.id] || masterySave[card.id].level === 0
    );
    
    const strugglingCards = normalizedCards.filter(card => 
      masterySave[card.id] && 
      masterySave[card.id].level > 0 && 
      masterySave[card.id].level < 3
    );
    
    const masteredCards = normalizedCards.filter(card => 
      masterySave[card.id] && 
      masterySave[card.id].level >= 3
    );
    
    // Start with a few new cards and prioritize struggling cards
    let initialCards = [];
    // First add struggling cards (need most attention)
    initialCards.push(...strugglingCards);
    
      // Add a smaller batch of new cards to start (up to 2)
  const newCardsToAdd = Math.min(2, newCards.length);
  if (newCardsToAdd > 0) {
    initialCards.push(...newCards.slice(0, newCardsToAdd));
  }
    
    // Use the improved shuffle method for better distribution
    initialCards = shuffleCards(initialCards);
    
    setCards(initialCards);
    
    // Store the remaining new cards for later introduction
    sessionStorage.setItem('remainingNewCards', JSON.stringify(newCards.slice(newCardsToAdd)));
    
    // Store mastered cards for potential resurrection
    sessionStorage.setItem('masteredCards', JSON.stringify(masteredCards));
    
    setCurrentIndex(0);
    setShowAnswer(false);
  };
  
  const checkForResurrection = () => {
    const now = Date.now();
    
    // Only check for resurrection every 2 minutes
    if (now - lastResurrectionCheck < 120000) return;
    
    setLastResurrectionCheck(now);
    
    try {
      const masteredCardsString = sessionStorage.getItem('masteredCards');
      if (!masteredCardsString) return;
      
      const masteredCards = JSON.parse(masteredCardsString);
      if (masteredCards.length === 0) return;
      
      // Random chance to resurrect a mastered card
      if (Math.random() < 0.3) { // 30% chance
        const randomIndex = Math.floor(Math.random() * masteredCards.length);
        const cardToResurrect = masteredCards[randomIndex];
        
        // Remove from mastered and add to current deck
        masteredCards.splice(randomIndex, 1);
        sessionStorage.setItem('masteredCards', JSON.stringify(masteredCards));
        
        // Add to resurrection list for UI indication
        setResurrectedCards(prev => [...prev, cardToResurrect.id]);
        
        // Add resurrected card to the queue
        setCards(prevCards => [...prevCards, cardToResurrect]);
        
        toast("A previously mastered card has returned!", {
          icon: '🧠',
          duration: 3000,
        });
      }
    } catch (error) {
      console.error("Error in resurrection check:", error);
    }
  };
  
  const introduceNewCardIfReady = () => {
    try {
      const remainingNewCardsString = sessionStorage.getItem('remainingNewCards');
      if (!remainingNewCardsString) return;
      
      const remainingNewCards = JSON.parse(remainingNewCardsString);
      if (remainingNewCards.length === 0) return;
      
      // Count new cards that are currently in the deck (mastery level 0)
      const newCardsInDeck = cards.filter(card => !mastery[card.id] || mastery[card.id].level === 0);
      
        // If there are more than 2 new cards already in deck, don't add more
  if (newCardsInDeck.length >= 2) {
    return;
  }

  // Check if we recently answered a new card correctly in test mode
  const currentCard = getCurrentCard();
  const isNewCardSuccessfullyTested = 
    currentCard && 
    (!mastery[currentCard.id] || mastery[currentCard.id].level <= 1) && 
    (isCorrect === "correct" || (blankResult && blankResult.correct)) &&
    (currentMode === "testing" || currentMode === "fill-blank");
  
  // If mastery counter is high enough or we just successfully tested a new card
  // Increased threshold from 2 to 4 to slow down new card introduction rate
  if (masteryCounter >= 4 || isNewCardSuccessfullyTested) {
        // Get a new card
        const newCard = remainingNewCards.shift();
        sessionStorage.setItem('remainingNewCards', JSON.stringify(remainingNewCards));
        
        // Add to current deck (but not directly after current card)
        setCards(prevCards => {
          // Create a copy of the current cards
          const updatedCards = [...prevCards];
          
          // Pick a random position after the current card
          // This ensures new cards aren't introduced back-to-back
          if (currentIndex + 1 < updatedCards.length) {
            const randomPosition = Math.floor(Math.random() * 
              (updatedCards.length - currentIndex - 1)) + currentIndex + 1;
            
            // Insert the new card at the random position
            updatedCards.splice(randomPosition, 0, newCard);
          } else {
            // If we're at the end, just add it
            updatedCards.push(newCard);
          }
          
          return updatedCards;
        });
        
        // Reset mastery counter
        setMasteryCounter(0);
        
        toast("New card introduced!", {
          icon: '🎓',
          duration: 2000,
        });
      }
    } catch (error) {
      console.error("Error introducing new card:", error);
    }
  };
  
  const getCurrentCard = () => {
    if (showOnlyStarred) {
      // Get only starred cards
      const starredCards = cards.filter(card => card.starred);
      if (starredCards.length === 0) {
        return null; // No starred cards
      }
      // Make sure currentIndex is within bounds of starred cards
      const safeIndex = Math.min(currentIndex, starredCards.length - 1);
      return starredCards[safeIndex] || null;
    }
    return cards[currentIndex] || null;
  };
  
  const nextCard = () => {
    // Apply card exit animation
    setCardAnimation('slide-out-right');
    
    // After animation, move to next card
    setTimeout(() => {
      if (showOnlyStarred) {
        // When filtering for starred cards only
        const starredCards = cards.filter(card => card.starred);
        if (starredCards.length === 0) {
          toast.error("No starred cards available");
          setShowOnlyStarred(false);
          setCurrentIndex(0);
        } else {
          if (currentIndex >= starredCards.length - 1) {
            // Shuffle starred cards when reaching the end
            setCurrentIndex(0);
          } else {
            setCurrentIndex(prevIndex => prevIndex + 1);
          }
        }
      } else {
        // Normal card progression
        if (currentIndex >= cards.length - 1) {
          // Shuffle the cards when reaching the end - use our new shuffle
          setCards(prevCards => shuffleCards([...prevCards]));
          setCurrentIndex(0);
        } else {
          setCurrentIndex(prevIndex => prevIndex + 1);
        }
      }
      
      // Reset states
      setShowAnswer(false);
      setUserAnswer('');
      setIsCorrect(null);
      setUserSentence('');
      setSetenceFeedback(null);
      setBlankSentence('');
      setBlankAnswer('');
      setBlankResult(null);
      setExpandedFeedback(false);
      setExpandedCorrections(false);
      setExpandedImproved(false);
      
      // Set the mode based on card history
      let nextCardId;
      if (showOnlyStarred) {
        const starredCards = cards.filter(card => card.starred);
        const nextIndex = currentIndex >= starredCards.length - 1 ? 0 : currentIndex + 1;
        nextCardId = starredCards[nextIndex]?.id;
      } else {
        nextCardId = cards[currentIndex >= cards.length - 1 ? 0 : currentIndex + 1]?.id;
      }
      
      if (nextCardId && cardModeHistory[nextCardId]) {
        setCurrentMode(cardModeHistory[nextCardId].currentMode || "learning");
      } else {
        setCurrentMode("learning");
      }
      
      // Reset animation state
      setCardAnimation('');
      
      // Check for resurrection or introduction of new cards
      if (!showOnlyStarred) {
        checkForResurrection();
        introduceNewCardIfReady();
      }
    }, 300);
  };
  
  const handleModeChange = (mode, cardId = getCurrentCard()?.id) => {
    if (!cardId) return;
    
    // For testing mode, ensure card has sufficient mastery level
    let effectiveMode = mode;
    if (mode === "testing") {
      const cardMasteryLevel = mastery[cardId]?.level || 0;
      // Completely prevent testing mode for cards with zero mastery
      if (cardMasteryLevel === 0) {
        // Override to learning mode if mastery is zero
        effectiveMode = "learning";
        // Show a notification explaining why
        toast.error("Cannot test on new cards. Learn this card first.", { duration: 2500 });
      }
      // For low mastery (but not zero) cards, just show a warning
      else if (cardMasteryLevel < 1.5) {
        // Override to learning mode if mastery is too low
        effectiveMode = "learning";
        // Show a notification explaining why
        toast.info("This card needs more practice before testing", { duration: 2000 });
      }
    }
    
    setCurrentMode(effectiveMode);
    setShowAnswer(false);
    setUserAnswer('');
    setIsCorrect(null);
    setUserSentence('');
    setSetenceFeedback(null);
    setBlankSentence('');
    setBlankAnswer('');
    setBlankResult(null);
    
    // Update card mode history
    setCardModeHistory(prev => ({
      ...prev,
      [cardId]: {
        lastMode: prev[cardId]?.currentMode || null,
        currentMode: effectiveMode
      }
    }));
    
    // Focus the relevant input when switching modes
    setTimeout(() => {
      if (mode === "testing" && answerInputRef.current) {
        answerInputRef.current.focus();
      } else if (mode === "sentence" && sentenceInputRef.current) {
        sentenceInputRef.current.focus();
      } else if (mode === "fill-blank" && blankInputRef.current) {
        blankInputRef.current.focus();
      }
    }, 100);
  };
  
  const checkAnswer = () => {
    if (!userAnswer.trim()) return;
    
    const currentCard = getCurrentCard();
    if (!currentCard) return;
    
    // Normalize the user answer normally
    const normalizedUserAnswer = normalizeText(userAnswer);
    
    // Normalize the card answer, but also strip parentheses
    const normalizedCardAnswer = normalizeText(currentCard.answer, true);
    
    // For display purposes, keep a version with parentheses but otherwise normalized
    const displayCardAnswer = normalizeText(currentCard.answer);
    
    // Check for exact or close match
    const isExactMatch = normalizedUserAnswer === normalizedCardAnswer;
    const isCloseMatch = !isExactMatch && (
      normalizedUserAnswer.includes(normalizedCardAnswer) || 
      normalizedCardAnswer.includes(normalizedUserAnswer)
    );
    
    const resultType = isExactMatch ? "correct" : isCloseMatch ? "close" : "incorrect";
    setIsCorrect(resultType);
    
    // Update session stats
    setSessionStats(prev => ({
      ...prev,
      [resultType === "correct" || resultType === "close" ? "correctAnswers" : "incorrectAnswers"]: 
        prev[resultType === "correct" || resultType === "close" ? "correctAnswers" : "incorrectAnswers"] + 1,
      totalReviewed: prev.totalReviewed + 1
    }));
    
    // Show answer
    setShowAnswer(true);
    
    // Update the card in the local state
    const updatedCard = {
      ...currentCard,
      lastRated: new Date().toISOString()
    };
    
    if (resultType === "correct" || resultType === "close") {
      // Update card for successful recall
      updatedCard.repetitions = (currentCard.repetitions || 0) + 1;
      updatedCard.state = "review";
      updatedCard.rating = "Review";
      
      // Simple interval increase logic (can be refined)
      if (updatedCard.repetitions <= 1) {
        updatedCard.interval = 1; // 1 day
      } else if (updatedCard.repetitions === 2) {
        updatedCard.interval = 3; // 3 days
      } else {
        updatedCard.interval = Math.round((updatedCard.interval || 1) * (updatedCard.easeFactor || 2.5));
      }
      
      // Calculate next review date
      const nextReviewDate = new Date();
      nextReviewDate.setDate(nextReviewDate.getDate() + updatedCard.interval);
      updatedCard.nextReview = nextReviewDate.toISOString();
    } else {
      // Update card for failed recall
      updatedCard.lapses = (currentCard.lapses || 0) + 1;
      updatedCard.state = "learning";
      updatedCard.rating = "Learning";
      updatedCard.interval = 0; // Reset interval
      updatedCard.repetitions = 0; // Reset repetitions
      updatedCard.easeFactor = Math.max(1.3, (currentCard.easeFactor || 2.5) - 0.2); // Decrease ease factor
      
      // Set next review for today
      updatedCard.nextReview = new Date().toISOString();
    }
    
    // Update the card in the local state
    setCards(prevCards => 
      prevCards.map(card => 
        card.id === currentCard.id ? updatedCard : card
      )
    );
    
    // Save to database
    saveProgressToDatabase(updatedCard);
    
    // Update mastery based on test result
    updateMastery(currentCard.id, resultType === "correct" ? 1 : resultType === "close" ? 0.5 : -1);
    
    // Update card's next mode but require a manual click to continue
    const hasSavedSentence = savedSentences[currentCard.id];
    
    // Only proceed to more advanced modes if there's some mastery
    const cardMasteryLevel = mastery[currentCard.id]?.level || 0;
    
    // For cards with very low mastery, stay in learning mode after testing
    if (cardMasteryLevel < 1.5) {
      setCardModeHistory(prev => ({
        ...prev,
        [currentCard.id]: {
          lastMode: "testing",
          currentMode: "learning"
        }
      }));
    } else {
      // For cards with higher mastery, proceed to sentence building
      setCardModeHistory(prev => ({
        ...prev,
        [currentCard.id]: {
          lastMode: "testing",
          currentMode: hasSavedSentence ? "fill-blank" : "sentence"
        }
      }));
    }
    
    // No auto-progression timer here
  };
  
  const analyzeSentence = async () => {
    if (!userSentence.trim()) return;
    
    const currentCard = getCurrentCard();
    if (!currentCard) return;
    
    // Check that the sentence isn't just the word itself
    const wordNormalized = normalizeText(currentCard.answer);
    const sentenceNormalized = normalizeText(userSentence);
    
    if (sentenceNormalized === wordNormalized || 
        sentenceNormalized.split(/\s+/).length < 2) {
      // If it's just the word or less than 2 words, show error
      toast.error("Please write a complete sentence using the word", {
        duration: 3000,
      });
      return;
    }
    
    // Set loading state
    setSetenceFeedback({
      loading: true,
      feedback: null,
      score: null
    });
    
    try {
      // Call our sentence analysis API with the answer word instead of the question
      const response = await fetch('/api/analyze-sentence', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          sentence: userSentence,
          word: wordNormalized, // Changed from question to answer
          language: 'german' // This could be dynamic based on the deck
        }),
      });
      
      if (!response.ok) {
        throw new Error('API request failed');
      }
      
      const result = await response.json();
      
      // Determine if the sentence is extremely poor quality (score < 0.2)
      const isVeryPoorSentence = result.score < 0.2;
      
      setSetenceFeedback({
        loading: false,
        feedback: result.feedback,
        score: result.score,
        corrections: result.corrections,
        improved: result.improved,
        isVeryPoor: isVeryPoorSentence
      });
      
      // For very poor sentences, don't save or update mastery yet
      // User will get a chance to rewrite
      if (!isVeryPoorSentence) {
        // Save sentence and update mastery
        saveSentence(currentCard.id, userSentence);
        updateMastery(currentCard.id, result.score);
        
        // Set next mode but require a manual click to continue
        // Only proceed to fill-blank if the score was good enough
        if (result.score >= 0.5) {
          setCardModeHistory(prev => ({
            ...prev,
            [currentCard.id]: {
              lastMode: "sentence",
              currentMode: "fill-blank"
            }
          }));
        } else {
          // If sentence wasn't good enough, go back to learning mode
          setCardModeHistory(prev => ({
            ...prev,
            [currentCard.id]: {
              lastMode: "sentence",
              currentMode: "learning"
            }
          }));
        }
      }
      // No mode change for very poor sentences - user will try again
      
      // No auto-progression timer here
    } catch (error) {
      console.error("Error analyzing sentence:", error);
      setSetenceFeedback({
        loading: false,
        feedback: "Failed to analyze sentence. Please try again.",
        score: 0
      });
    }
  };
  
  const normalizeText = (text, stripParentheses = false) => {
    if (!text) return "";
    
    let normalizedText = text.trim().toLowerCase();
    
    // If stripParentheses is true, remove content within parentheses
    if (stripParentheses) {
      normalizedText = normalizedText.replace(/\([^)]*\)/g, '');
    }
    
    // Continue with other normalizations
    return normalizedText
      .replace(/\s+/g, ' ')
      .replace(/[.,;:!?"']/g, '')
      .trim();
  };
  
  const saveSentence = (cardId, sentence) => {
    setSavedSentences(prev => {
      const updated = { ...prev, [cardId]: sentence };
      // Save to localStorage
      try {
        localStorage.setItem('savedSentences', JSON.stringify(updated));
      } catch (error) {
        console.error("Error saving sentence:", error);
      }
      return updated;
    });
    
    // Update mastery data with sentence
    setMastery(prev => {
      const updated = { 
        ...prev, 
        [cardId]: { 
          ...prev[cardId], 
          sentence 
        } 
      };
      
      try {
        const examId = searchParams.get("exam_id") || searchParams.get("topic_id");
        localStorage.setItem(`mastery_${examId}`, JSON.stringify(updated));
      } catch (error) {
        console.error("Error saving mastery with sentence:", error);
      }
      
      return updated;
    });
  };
  
  const updateMastery = (cardId, change) => {
    setMastery(prev => {
      // Calculate new mastery level
      const currentLevel = prev[cardId]?.level || 0;
      const newLevel = Math.max(0, Math.min(5, currentLevel + change));
      
      // If mastery increased, increment counter
      if (newLevel > currentLevel) {
        // Cap the mastery counter at 5 maximum (increased from 3)
        setMasteryCounter(prev => Math.min(5, prev + 1));
      }
      
      // Create updated mastery object
      const updated = { 
        ...prev, 
        [cardId]: { 
          ...prev[cardId],
          level: newLevel,
          lastUpdated: new Date().toISOString()
        } 
      };
      
      // Save to localStorage
      try {
        const examId = searchParams.get("exam_id") || searchParams.get("topic_id");
        localStorage.setItem(`mastery_${examId}`, JSON.stringify(updated));
      } catch (error) {
        console.error("Error saving mastery:", error);
      }
      
      return updated;
    });
  };
  
  const handleAnswer = (rating) => {
    const currentCard = getCurrentCard();
    if (!currentCard) return;
    
    // Update session stats
    setSessionStats(prev => ({
      ...prev,
      [rating.toLowerCase()]: prev[rating.toLowerCase()] + 1,
      totalReviewed: prev.totalReviewed + 1
    }));
    
    // Update card state using spaced repetition algorithm
    const updatedCard = calculateNextReview(currentCard, rating);
    
    // Update the card in the local state
    setCards(prevCards => 
      prevCards.map(card => 
        card.id === currentCard.id ? updatedCard : card
      )
    );
    
    // Update mastery based on rating, but DON'T count Hard as mastery gain
    const masteryChange = rating === 'Again' ? -1 : 
                          rating === 'Hard' ? 0 : // No change for Hard 
                          rating === 'Good' ? 0.5 : 1;
    
    updateMastery(currentCard.id, masteryChange);
    
    // Save progress to database
    saveProgressToDatabase(updatedCard, rating);
    
    // Move to next card
    nextCard();
  };
  
  // Determine mastery badge color
  const getMasteryBadge = (masteryLevel = 0) => {
    // Round the mastery level to one decimal place
    const roundedMastery = Math.round(masteryLevel * 10) / 10;
    
    if (roundedMastery >= 5) return "bg-green-500 text-white";
    if (roundedMastery >= 4) return "bg-green-300 text-green-900";
    if (roundedMastery >= 3) return "bg-teal-300 text-teal-900";
    if (roundedMastery >= 2) return "bg-blue-300 text-blue-900";
    if (roundedMastery >= 1) return "bg-indigo-300 text-indigo-900";
    return "bg-gray-200 text-gray-700";
  };
  
  const currentCard = getCurrentCard();
  const cardMastery = currentCard ? mastery[currentCard.id]?.level || 0 : 0;
  const savedSentence = currentCard ? savedSentences[currentCard.id] || "" : "";
  const isResurrected = currentCard ? resurrectedCards.includes(currentCard.id) : false;
  
  // Function to create a fill-in-blank sentence
  const createBlankSentence = (cardId, sentence) => {
    const currentCard = cards.find(c => c.id === cardId);
    if (!currentCard || !sentence) return;
    
    const word = normalizeText(currentCard.answer);
    
    // Create the fill-in-blank by replacing the word with a blank
    // Use regex to match the word case-insensitively
    const regex = new RegExp(`\\b${word}\\b`, 'i');
    const blankedSentence = sentence.replace(regex, '_______');
    
    setBlankSentence(blankedSentence);
  };
  
  // Function to check the fill-in-blank answer
  const checkBlankAnswer = () => {
    if (!blankAnswer.trim()) return;
    
    const currentCard = getCurrentCard();
    if (!currentCard) return;
    
    const userInput = normalizeText(blankAnswer);
    // Use the updated normalizeText function to strip parentheses
    const correctAnswer = normalizeText(currentCard.answer, true);
    
    const isCorrect = userInput === correctAnswer;
    
    setBlankResult({
      correct: isCorrect,
      answer: currentCard.answer
    });
    
    // Update mastery
    updateMastery(currentCard.id, isCorrect ? 1 : -0.5);
    
    // Set next mode but require a manual click to continue
    setCardModeHistory(prev => ({
      ...prev,
      [currentCard.id]: {
        lastMode: "fill-blank",
        currentMode: "learning",  // Reset to learning for the next cycle
        completedFullCycle: true  // Mark that this card completed a full learning cycle
      }
    }));
  };
  
  // Remove the auto-progression useEffect that shows answers automatically
  useEffect(() => {
    // Focus the appropriate input when mode changes
    if (currentMode === "testing" && answerInputRef.current) {
      answerInputRef.current.focus();
    } else if (currentMode === "sentence" && sentenceInputRef.current) {
      sentenceInputRef.current.focus();
    } else if (currentMode === "fill-blank" && blankInputRef.current) {
      blankInputRef.current.focus();
    }
  }, [currentMode]);
  
  // Add keyboard shortcuts
  useEffect(() => {
    const handleKeyDown = (e) => {
      // Skip shortcuts when user is typing in an input field
      if (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA') {
        return;
      }
      
      // Toggle shortcuts help with ? key
      if (e.key === '?') {
        setShowShortcutsHelp(prev => !prev);
        return;
      }
      
      const currentCard = getCurrentCard();
      if (!currentCard) return;
      
      switch (e.key) {
        // Next card: spacebar or right arrow
        case ' ':
        case 'ArrowRight':
          if ((currentMode === 'testing' && showAnswer) || 
              (currentMode === 'sentence' && sentenceFeedback !== null && !sentenceFeedback.loading) ||
              (currentMode === 'fill-blank' && blankResult !== null)) {
            nextCard();
          } else if (currentMode === 'learning' && !showAnswer) {
            setShowAnswer(true);
          }
          break;
        
        // Show answer in learning mode
        case 's':
          if (currentMode === 'learning' && !showAnswer) {
            setShowAnswer(true);
          }
          break;
        
        // Difficulty ratings in learning mode (when answer is shown)
        case '1':
          if (currentMode === 'learning' && showAnswer) {
            handleAnswer('Again');
          }
          break;
        case '2':
          if (currentMode === 'learning' && showAnswer) {
            handleAnswer('Hard');
          }
          break;
        case '3':
          if (currentMode === 'learning' && showAnswer) {
            handleAnswer('Good');
          }
          break;
        case '4':
          if (currentMode === 'learning' && showAnswer) {
            handleAnswer('Easy');
          }
          break;
          
        // Star/unstar card with 'f' key
        case 'f':
          toggleStarred();
          break;
          
        // Switch modes
        case 'l':
          handleModeChange('learning', currentCard.id);
          break;
        case 't':
          // Only try to switch to testing if card has some mastery
          const currentMastery = mastery[currentCard.id]?.level || 0;
          if (currentMastery > 0) {
            handleModeChange('testing', currentCard.id);
          } else {
            toast.error("Cannot test on new cards. Learn this card first.", { duration: 2500 });
          }
          break;
        default:
          break;
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [
    currentMode, 
    showAnswer, 
    sentenceFeedback, 
    blankResult, 
    // Include these functions in the dependency array to avoid stale closures
    nextCard, 
    handleAnswer,
    handleModeChange
  ]);
  
  // Function to toggle starred status of a card
  const toggleStarred = async () => {
    const currentCard = getCurrentCard();
    if (!currentCard) return;
    
    // Toggle the starred status
    const updatedCard = {
      ...currentCard,
      starred: !currentCard.starred
    };
    
    // Update in local state
    setCards(prevCards => 
      prevCards.map(card => 
        card.id === currentCard.id ? updatedCard : card
      )
    );
    
    // Show toast notification
    toast(updatedCard.starred ? "Card starred" : "Card unstarred", {
      icon: updatedCard.starred ? '⭐' : '✓',
      duration: 1500,
    });
    
    // Save to database
    saveProgressToDatabase(updatedCard);
  };
  
  // Add function to save card progress to database after handleAnswer
  const saveProgressToDatabase = async (card, rating) => {
    if (!card || !card.sourceId) return;
    
    try {
      // First get the current flashcards data
      const { data: examData, error: examError } = await supabase
        .from("exams")
        .select("flashcards")
        .eq("id", card.sourceId)
        .single();
        
      if (examError) throw examError;
      
      if (!examData?.flashcards?.questions) {
        console.error("No flashcards data found");
        return;
      }
      
      // Find and update the specific card
      const updatedQuestions = examData.flashcards.questions.map(q => {
        if (q.id === card.id) {
          // Return the updated card with spaced repetition data and starred status
          return {
            ...q,
            state: card.state,
            rating: card.rating,
            interval: card.interval,
            easeFactor: card.easeFactor,
            lapses: card.lapses,
            repetitions: card.repetitions,
            lastRated: new Date().toISOString(),
            nextReview: card.nextReview,
            starred: card.starred // Include starred status
          };
        }
        return q;
      });
      
      // Update the database
      const { error: updateError } = await supabase
        .from("exams")
        .update({
          flashcards: {
            ...examData.flashcards,
            questions: updatedQuestions
          },
          updated_at: new Date().toISOString()
        })
        .eq("id", card.sourceId);
        
      if (updateError) throw updateError;
      
      console.log("Card progress saved to database");
    } catch (error) {
      console.error("Error saving progress to database:", error);
      toast.error("Failed to save progress to database");
    }
  };
  
  // Handle the toggle for starred cards filter
  const toggleShowOnlyStarred = () => {
    setShowOnlyStarred(prev => {
      const newValue = !prev;
      if (newValue) {
        // If turning on the filter, check if there are any starred cards
        const starredCards = cards.filter(card => card.starred);
        if (starredCards.length === 0) {
          toast.error("No starred cards found");
          return false; // Don't toggle if no starred cards
        }
        setCurrentIndex(0); // Reset to first card when filtering
      }
      return newValue;
    });
  };
  
  // Helper function to highlight parenthetical content in displayed answers
  const formatAnswerWithParentheses = (text) => {
    if (!text) return "";
    // Replace text in parentheses with styled spans
    return text.replace(/(\([^)]*\))/g, '<span class="text-gray-500 italic">$1</span>');
  };
  
  // Add function to mark wrong answer as correct
  const markAsCorrect = () => {
    const currentCard = getCurrentCard();
    if (!currentCard) return;
    
    // Update isCorrect state
    setIsCorrect("correct");
    
    // Update session stats (decrease incorrect, increase correct)
    setSessionStats(prev => ({
      ...prev,
      correctAnswers: prev.correctAnswers + 1,
      incorrectAnswers: Math.max(0, prev.incorrectAnswers - 1)
    }));
    
    // Update the card as if it was answered correctly
    const updatedCard = {
      ...currentCard,
      repetitions: (currentCard.repetitions || 0) + 1,
      state: "review",
      rating: "Review",
      lastRated: new Date().toISOString()
    };
    
    // Simple interval increase logic
    if (updatedCard.repetitions <= 1) {
      updatedCard.interval = 1; // 1 day
    } else if (updatedCard.repetitions === 2) {
      updatedCard.interval = 3; // 3 days
    } else {
      updatedCard.interval = Math.round((updatedCard.interval || 1) * (updatedCard.easeFactor || 2.5));
    }
    
    // Calculate next review date
    const nextReviewDate = new Date();
    nextReviewDate.setDate(nextReviewDate.getDate() + updatedCard.interval);
    updatedCard.nextReview = nextReviewDate.toISOString();
    
    // Update the card in local state
    setCards(prevCards => 
      prevCards.map(card => 
        card.id === currentCard.id ? updatedCard : card
      )
    );
    
    // Save to database
    saveProgressToDatabase(updatedCard);
    
    // Update mastery positively
    updateMastery(currentCard.id, 1);
    
    // Show success message
    toast.success("Answer marked as correct");
  };
  
  // Add function to mark fill-in-blank answer as correct
  const markBlankAsCorrect = () => {
    const currentCard = getCurrentCard();
    if (!currentCard) return;
    
    // Update blank result state
    setBlankResult({
      ...blankResult,
      correct: true
    });
    
    // Update mastery positively
    updateMastery(currentCard.id, 1);
    
    // Show success message
    toast.success("Answer marked as correct");
  };
  
  // Add a more thorough shuffle function for better card distribution
  const shuffleCards = (cardsToShuffle) => {
    // Fisher-Yates shuffle algorithm
    const shuffled = [...cardsToShuffle];
    for (let i = shuffled.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
    }
    
    // Ensure new cards aren't clumped together
    const newCards = shuffled.filter(card => !mastery[card.id] || mastery[card.id].level === 0);
    const existingCards = shuffled.filter(card => mastery[card.id] && mastery[card.id].level > 0);
    
    if (newCards.length > 0 && existingCards.length > 0) {
      // Calculate spacing between new cards
      const spacing = Math.max(2, Math.floor(existingCards.length / newCards.length));
      
      // Start with existing cards
      const result = [...existingCards];
      
      // Insert new cards with spacing
      newCards.forEach((card, index) => {
        const position = Math.min(index * spacing, result.length);
        result.splice(position, 0, card);
      });
      
      return result;
    }
    
    return shuffled;
  };
  
  // Handle Enter/Shift+Enter in sentence textarea
  const handleSentenceKeyDown = (e) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      if (!sentenceFeedback && userSentence.trim()) {
        analyzeSentence();
      }
    }
    // Shift+Enter: allow default (newline)
  };
  
  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="animate-spin rounded-full h-12 w-12 border-t-2 border-b-2 border-blue-500"></div>
      </div>
    );
  }
  
  if (cards.length === 0) {
    return (
      <div className="container mx-auto px-4 py-8 max-w-3xl"> 
        <div className="bg-white rounded-lg shadow-lg p-8 text-center">
          <h1 className="text-2xl font-bold mb-4">No Flashcards Available</h1>
          <p className="mb-6">There are no flashcards available for this study session.</p>
          <Link
            href="/"
            className="inline-flex items-center px-4 py-2 bg-blue-600 text-white rounded-md hover:bg-blue-700"
          >
            <MdArrowBack className="mr-2" /> Return to Dashboard
          </Link>
        </div>
      </div>
    );
  }
  
  return (
    <div className="flex flex-col items-center justify-center min-h-screen bg-gray-50 py-4 px-4">
      {/* Minimal header with just title and back button */}
      <div className="w-full max-w-2xl flex items-center justify-between mb-4">
        <Link
          href={`/exam/${searchParams.get("exam_id")}`}
          className="text-blue-600 hover:text-blue-800 flex items-center"
        >
          <MdArrowBack className="mr-1" size={18} />
          <span className="text-sm">Back</span>
        </Link>
        <h1 className="text-lg font-medium">Infinite Learning</h1>
        <button
          onClick={toggleShowOnlyStarred}
          className={`flex items-center text-sm ${showOnlyStarred ? 'text-yellow-500' : 'text-gray-500'}`}
          title={showOnlyStarred ? "Show all cards" : "Show only starred cards"}
        >
          {showOnlyStarred ? <FaStar className="mr-1" /> : <FaRegStar className="mr-1" />}
          <span>{showOnlyStarred ? "Starred" : "All"}</span>
        </button>
      </div>
      
      {/* Shortcuts help panel */}
      <div className={`${styles.shortcutsHelpPanel} ${!showShortcutsHelp ? styles.shortcutsHelpPanelHidden : ''}`}>
        <div className="flex justify-between items-center mb-3">
          <h3 className="font-medium">Keyboard Shortcuts</h3>
          <button 
            onClick={() => setShowShortcutsHelp(false)}
            className="text-gray-500 hover:text-gray-700"
          >
            <MdClose size={18} />
          </button>
        </div>
        
        <div>
          <div className={styles.shortcutRow}>
            <span>Show Answer</span>
            <span className={styles.shortcutKey}>S</span>
          </div>
          <div className={styles.shortcutRow}>
            <span>Next Card</span>
            <span className={styles.shortcutKey}>Space</span>
          </div>
          <div className={styles.shortcutRow}>
            <span>Again</span>
            <span className={styles.shortcutKey}>1</span>
          </div>
          <div className={styles.shortcutRow}>
            <span>Hard</span>
            <span className={styles.shortcutKey}>2</span>
          </div>
          <div className={styles.shortcutRow}>
            <span>Good</span>
            <span className={styles.shortcutKey}>3</span>
          </div>
          <div className={styles.shortcutRow}>
            <span>Easy</span>
            <span className={styles.shortcutKey}>4</span>
          </div>
          <div className={styles.shortcutRow}>
            <span>Star/Unstar</span>
            <span className={styles.shortcutKey}>F</span>
          </div>
          <div className={styles.shortcutRow}>
            <span>Learning Mode</span>
            <span className={styles.shortcutKey}>L</span>
          </div>
          <div className={styles.shortcutRow}>
            <span>Testing Mode</span>
            <span className={styles.shortcutKey}>T</span>
          </div>
          <div className={styles.shortcutRow}>
            <span>Toggle Help</span>
            <span className={styles.shortcutKey}>?</span>
          </div>
        </div>
      </div>
      
      {/* Centered main card container */}
      <div 
        ref={cardRef}
        className={`bg-white rounded-lg shadow-lg p-6 mb-4 w-full max-w-2xl min-h-[450px] relative overflow-hidden ${styles.card} ${cardAnimation === 'slide-out-right' ? styles.slideOutRight : ''}`}
      >
        {isResurrected && (
          <div className={styles.resurrectedBadge}>
            <BiCrown className="mr-1" /> Resurrected
          </div>
        )}
        
        {/* Mastery badge */}
        <div className={`${styles.masteryBadge} ${getMasteryBadge(cardMastery)}`}>
          Mastery: {cardMastery ? (Math.round(cardMastery * 10) / 10).toFixed(1) : '0'}/5
        </div>
        
        {/* Star button */}
        <button 
          onClick={toggleStarred}
          className={`${styles.starButton} ${currentCard?.starred ? styles.starButtonActive : ''}`}
          aria-label={currentCard?.starred ? "Unstar card" : "Star card"}
        >
          {currentCard?.starred ? (
            <FaStar size={22} />
          ) : (
            <FaRegStar size={22} />
          )}
        </button>
        
        {/* Card content - centered */}
        <div className="flex flex-col items-center justify-start h-full py-4">
          <h2 className="text-2xl md:text-3xl font-medium mb-6 text-center">
            {currentCard?.question}
          </h2>
          
          {/* Learning mode content */}
          {currentMode === 'learning' && (
            <div className="w-full text-center">
              {showAnswer ? (
                <div className="mt-4">
                  <div className="bg-blue-50 rounded-lg p-4 text-center">
                    <p className="text-xl text-blue-800">{currentCard?.answer}</p>
                  </div>
                </div>
              ) : (
                <button
                  onClick={() => setShowAnswer(true)}
                  className={styles.answerButton}
                >
                  Show Answer <span className={styles.keyboardShortcut}>S</span>
                </button>
              )}
            </div>
          )}
          
          {/* Testing mode content */}
          {currentMode === 'testing' && (
            <div className="mt-2 w-full max-w-md">
              <input
                ref={answerInputRef}
                type="text"
                value={userAnswer}
                onChange={(e) => setUserAnswer(e.target.value)}
                placeholder="Type your answer..."
                className="w-full px-4 py-3 text-lg border rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                onKeyDown={(e) => e.key === 'Enter' && checkAnswer()}
                disabled={showAnswer}
              />
              
              {!showAnswer ? (
                <button
                  onClick={checkAnswer}
                  className="mt-4 bg-blue-600 text-white w-full px-6 py-3 rounded-md hover:bg-blue-700 disabled:opacity-50"
                  disabled={!userAnswer.trim()}
                >
                  Check Answer
                </button>
              ) : (
                <div className="mt-4">
                  <div className={`rounded-lg p-4 text-center ${
                    isCorrect === "correct" ? "bg-green-100 text-green-800" :
                    isCorrect === "close" ? "bg-yellow-100 text-yellow-800" :
                    "bg-red-100 text-red-800"
                  }`}>
                    <p className="font-medium">
                      {isCorrect === "correct" ? "Correct!" :
                       isCorrect === "close" ? "Close! The exact answer is:" :
                       "Incorrect. The answer is:"}
                    </p>
                    <p className="mt-2 text-xl" 
                       dangerouslySetInnerHTML={{ __html: formatAnswerWithParentheses(currentCard?.answer) }}>
                    </p>
                    
                    {/* Add "Mark as correct" button for incorrect answers */}
                    {(isCorrect === "incorrect" || isCorrect === "close") && (
                      <button
                        onClick={markAsCorrect}
                        className="mt-3 text-sm bg-white text-green-700 border border-green-500 rounded-md px-3 py-1 hover:bg-green-50"
                      >
                        Mark as correct
                      </button>
                    )}
                  </div>
                </div>
              )}
            </div>
          )}
          
          {/* Sentence building mode content */}
          {currentMode === 'sentence' && (
            <div className="mt-2 w-full max-w-md">
              {savedSentence && (
                <div className={styles.sentenceMemory}>
                  <p className="text-sm text-gray-600">Your previous sentence:</p>
                  <p className="text-gray-800">{savedSentence}</p>
                </div>
              )}
              
              <textarea
                ref={sentenceInputRef}
                value={userSentence}
                onChange={(e) => setUserSentence(e.target.value)}
                onKeyDown={handleSentenceKeyDown}
                placeholder={`Create a sentence using "${currentCard?.answer}"...`}
                className="w-full px-4 py-3 border rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500 min-h-[100px]"
                disabled={sentenceFeedback !== null}
              />
              
              {sentenceFeedback === null ? (
                <button
                  onClick={analyzeSentence}
                  className="mt-4 bg-indigo-600 text-white w-full px-6 py-3 rounded-md hover:bg-indigo-700 disabled:opacity-50"
                  disabled={!userSentence.trim()}
                >
                  Analyze Sentence
                </button>
              ) : sentenceFeedback.isVeryPoor ? (
                <div className="mt-4 flex flex-col">
                  <p className="text-red-600 text-sm mb-2">This sentence needs improvement. Please try again.</p>
                  <button
                    onClick={() => {
                      setSetenceFeedback(null);
                      setUserSentence('');
                    }}
                    className="bg-orange-500 text-white px-6 py-3 rounded-md hover:bg-orange-600"
                  >
                    Try Again
                  </button>
                </div>
              ) : (
                <div className="mt-4 w-full">
                  {sentenceFeedback.loading ? (
                    <div className="flex justify-center p-4">
                      <div className="animate-spin rounded-full h-6 w-6 border-t-2 border-b-2 border-indigo-500"></div>
                    </div>
                  ) : (
                    <div className={`${styles.scrollableFeedback} rounded-lg`}>
                      <div className={`rounded-lg p-4 text-left ${
                        sentenceFeedback.score > 0.7 ? "bg-green-100 text-green-800" :
                        sentenceFeedback.score > 0.3 ? "bg-yellow-100 text-yellow-800" :
                        "bg-red-100 text-red-800"
                      }`}>
                        <p className="font-medium mb-2">Feedback:</p>
                        {sentenceFeedback.feedback && sentenceFeedback.feedback.length > 100 && !expandedFeedback ? (
                          <div>
                            <p className="mb-3">{sentenceFeedback.feedback.substring(0, 100)}...</p>
                            <button 
                              onClick={() => setExpandedFeedback(true)}
                              className={styles.showMoreButton}
                            >
                              Show more
                            </button>
                          </div>
                        ) : (
                          <div className={expandedFeedback ? styles.feedbackExpand : ''}>
                            <p className="mb-3">{sentenceFeedback.feedback}</p>
                            {sentenceFeedback.feedback && sentenceFeedback.feedback.length > 100 && expandedFeedback && (
                              <button 
                                onClick={() => setExpandedFeedback(false)}
                                className={styles.showMoreButton}
                              >
                                Show less
                              </button>
                            )}
                          </div>
                        )}
                        
                        {sentenceFeedback.corrections && (
                          <div className="mt-2">
                            <p className="font-medium mb-1 text-sm">Corrections:</p>
                            {sentenceFeedback.corrections.length > 80 && !expandedCorrections ? (
                              <div>
                                <p className="text-sm">{sentenceFeedback.corrections.substring(0, 80)}...</p>
                                <button 
                                  onClick={() => setExpandedCorrections(true)}
                                  className={styles.showMoreButton}
                                >
                                  Show more
                                </button>
                              </div>
                            ) : (
                              <div className={expandedCorrections ? styles.feedbackExpand : ''}>
                                <p className="text-sm">{sentenceFeedback.corrections}</p>
                                {sentenceFeedback.corrections.length > 80 && expandedCorrections && (
                                  <button 
                                    onClick={() => setExpandedCorrections(false)}
                                    className={styles.showMoreButton}
                                  >
                                    Show less
                                  </button>
                                )}
                              </div>
                            )}
                          </div>
                        )}
                        
                        {sentenceFeedback.improved && (
                          <div className="mt-2 bg-white bg-opacity-50 p-2 rounded">
                            <p className="font-medium text-sm">Improved version:</p>
                            {sentenceFeedback.improved.length > 80 && !expandedImproved ? (
                              <div>
                                <p className="italic">{sentenceFeedback.improved.substring(0, 80)}...</p>
                                <button 
                                  onClick={() => setExpandedImproved(true)}
                                  className={styles.showMoreButton}
                                >
                                  Show more
                                </button>
                              </div>
                            ) : (
                              <div className={expandedImproved ? styles.feedbackExpand : ''}>
                                <p className="italic">{sentenceFeedback.improved}</p>
                                {sentenceFeedback.improved.length > 80 && expandedImproved && (
                                  <button 
                                    onClick={() => setExpandedImproved(false)}
                                    className={styles.showMoreButton}
                                  >
                                    Show less
                                  </button>
                                )}
                              </div>
                            )}
                          </div>
                        )}
                      </div>
                    </div>
                  )}
                </div>
              )}
            </div>
          )}
          
          {/* Fill in the blank mode content */}
          {currentMode === 'fill-blank' && (
            <div className="mt-2 w-full max-w-md">
              <div className="bg-indigo-50 rounded-lg p-4 text-center mb-4">
                <p className="text-lg text-indigo-800 whitespace-pre-wrap">{blankSentence}</p>
              </div>
              
              <input
                ref={blankInputRef}
                type="text"
                value={blankAnswer}
                onChange={(e) => setBlankAnswer(e.target.value)}
                placeholder="Fill in the blank..."
                className="w-full px-4 py-3 text-lg border rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                onKeyDown={(e) => e.key === 'Enter' && checkBlankAnswer()}
                disabled={blankResult !== null}
              />
              
              {blankResult === null ? (
                <button
                  onClick={checkBlankAnswer}
                  className="mt-4 bg-indigo-600 text-white w-full px-6 py-3 rounded-md hover:bg-indigo-700 disabled:opacity-50"
                  disabled={!blankAnswer.trim()}
                >
                  Check Answer
                </button>
              ) : (
                <div className="mt-4">
                  <div className={`rounded-lg p-4 text-center ${
                    blankResult.correct ? "bg-green-100 text-green-800" : "bg-red-100 text-red-800"
                  }`}>
                    <p className="font-medium">
                      {blankResult.correct ? "Correct!" : "Incorrect. The answer is:"}
                    </p>
                    {!blankResult.correct && (
                      <>
                        <p className="mt-2 text-xl"
                           dangerouslySetInnerHTML={{ __html: formatAnswerWithParentheses(blankResult.answer) }}>
                        </p>
                        
                        {/* Add "Mark as correct" button for fill-in-blank */}
                        <button
                          onClick={markBlankAsCorrect}
                          className="mt-3 text-sm bg-white text-green-700 border border-green-500 rounded-md px-3 py-1 hover:bg-green-50"
                        >
                          Mark as correct
                        </button>
                      </>
                    )}
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      </div>
      
      {/* Next buttons for each mode */}
      {currentMode === 'testing' && showAnswer && (
        <div className="mt-2 text-center">
          <button
            onClick={nextCard}
            className="bg-blue-600 text-white font-medium py-2 px-6 rounded-md hover:bg-blue-700"
          >
            Next Card <span className={styles.keyboardShortcutLight}>Space</span>
          </button>
        </div>
      )}

      {currentMode === 'sentence' && sentenceFeedback !== null && !sentenceFeedback.loading && !sentenceFeedback.isVeryPoor && (
        <div className="mt-2 text-center">
          <button
            onClick={nextCard}
            className="bg-blue-600 text-white font-medium py-2 px-6 rounded-md hover:bg-blue-700"
          >
            Next Card <span className={styles.keyboardShortcutLight}>Space</span>
          </button>
        </div>
      )}

      {currentMode === 'fill-blank' && blankResult !== null && (
        <div className="mt-2 text-center">
          <button
            onClick={nextCard}
            className="bg-blue-600 text-white font-medium py-2 px-6 rounded-md hover:bg-blue-700"
          >
            Next Card <span className={styles.keyboardShortcutLight}>Space</span>
          </button>
        </div>
      )}
      
      {/* Controls based on current mode - only show for learning mode */}
      {currentMode === 'learning' && showAnswer && (
        <div className="w-full max-w-lg">
          <div className={styles.controlGrid}>
            <button
              onClick={() => handleAnswer('Again')}
              className={`${styles.controlButton} ${styles.againButton}`}
            >
              <span className={styles.keyboardShortcut}>1</span> Again
            </button>
            <button
              onClick={() => handleAnswer('Hard')}
              className={`${styles.controlButton} ${styles.hardButton}`}
            >
              <span className={styles.keyboardShortcut}>2</span> Hard
            </button>
            <button
              onClick={() => handleAnswer('Good')}
              className={`${styles.controlButton} ${styles.goodButton}`}
            >
              <span className={styles.keyboardShortcut}>3</span> Good
            </button>
            <button
              onClick={() => handleAnswer('Easy')}
              className={`${styles.controlButton} ${styles.easyButton}`}
            >
              <span className={styles.keyboardShortcut}>4</span> Easy
            </button>
          </div>
        </div>
      )}
      
      {/* Minimal progress indicator */}
      <div className="w-full max-w-lg mt-4">
        <div className={styles.progressBar}>
          <div 
            className={styles.progressFill} 
            style={{ width: `${Math.min(100, (masteryCounter / 5) * 100)}%` }}
          ></div>
        </div>
      </div>
    </div>
  );
}