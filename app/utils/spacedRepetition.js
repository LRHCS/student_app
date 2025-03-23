/**
 * Spaced Repetition Algorithm based on SuperMemo SM-2
 * Implementation for flashcards and practice questions
 */

/**
 * Calculates the next review date based on user performance
 * @param {Object} card - The card object to update
 * @param {string} rating - The user's rating of how well they remembered ('Again', 'Hard', 'Good', 'Easy')
 * @returns {Object} - Updated card with new ease factor, interval, and next review date
 */
export function calculateNextReview(card, rating) {
  // Initialize card parameters if they don't exist
  const currentCard = { ...card };
  
  // Default settings
  if (currentCard.easeFactor === undefined) currentCard.easeFactor = 2.5; // Initial ease factor
  if (currentCard.interval === undefined) currentCard.interval = 0; // Days
  if (currentCard.repetitions === undefined) currentCard.repetitions = 0; // Number of successful reviews
  if (currentCard.lapses === undefined) currentCard.lapses = 0; // Number of times card was forgotten
  if (currentCard.state === undefined) currentCard.state = 'New'; // Card state (New, Learning, Review, Lapsed)
  
  // Get current date for calculations
  const now = new Date();
  
  // Process based on rating
  switch (rating) {
    case 'Again': // Completely forgot
      currentCard.easeFactor = Math.max(1.3, currentCard.easeFactor - 0.2); // Reduce ease factor but not below 1.3
      currentCard.repetitions = 0; // Reset repetition count
      currentCard.lapses += 1; // Increment lapse count
      currentCard.interval = 1/(24*60); // Set to 1 minute instead of 1 day (days as unit, so 1/1440)
      currentCard.state = 'Lapsed';
      break;
      
    case 'Hard': // Recalled with significant difficulty
      currentCard.easeFactor = Math.max(1.3, currentCard.easeFactor - 0.15);
      // For hard ratings, use a smaller interval multiplier
      if (currentCard.repetitions === 0) {
        currentCard.interval = 1; // 1 day
        currentCard.state = 'Learning';
      } else {
        currentCard.interval = Math.round(currentCard.interval * 1.2); // 1.2x interval
        currentCard.state = 'Review';
      }
      currentCard.repetitions += 1;
      break;
      
    case 'Good': // Recalled correctly with some effort
      if (currentCard.repetitions === 0) { // First time correct
        currentCard.interval = 1; // 1 day
        currentCard.state = 'Learning';
      } else if (currentCard.repetitions === 1) { // Second time correct
        currentCard.interval = 3; // 3 days
        currentCard.state = 'Learning';
      } else { // Subsequent correct answers
        currentCard.interval = Math.round(currentCard.interval * currentCard.easeFactor);
        currentCard.state = 'Review';
      }
      currentCard.repetitions += 1;
      break;
      
    case 'Easy': // Recalled easily
      currentCard.easeFactor = currentCard.easeFactor + 0.15; // Increase ease factor
      if (currentCard.repetitions === 0) { // First time correct
        currentCard.interval = 3; // 3 days for easy first review
        currentCard.state = 'Learning';
      } else if (currentCard.repetitions === 1) { // Second time correct
        currentCard.interval = 7; // 7 days for easy second review
        currentCard.state = 'Learning';
      } else { // Subsequent correct answers
        currentCard.interval = Math.round(currentCard.interval * currentCard.easeFactor * 1.3); // 1.3x bonus for easy
        currentCard.state = 'Review';
      }
      currentCard.repetitions += 1;
      break;
      
    default:
      // For any other rating types, default to 'Good' behavior
      if (currentCard.repetitions === 0) {
        currentCard.interval = 1;
        currentCard.state = 'Learning';
      } else if (currentCard.repetitions === 1) {
        currentCard.interval = 3;
        currentCard.state = 'Learning';
      } else {
        currentCard.interval = Math.round(currentCard.interval * currentCard.easeFactor);
        currentCard.state = 'Review';
      }
      currentCard.repetitions += 1;
  }
  
  // Calculate next review date
  const nextReview = new Date(now);
  nextReview.setDate(nextReview.getDate() + currentCard.interval);
  currentCard.nextReview = nextReview.toISOString();
  currentCard.lastReviewed = now.toISOString();
  
  // Update rating status label
  if (currentCard.state === 'New') {
    currentCard.rating = 'New';
  } else if (currentCard.state === 'Learning') {
    currentCard.rating = 'Learning';
  } else if (currentCard.state === 'Lapsed') {
    currentCard.rating = 'Relearning';
  } else {
    // For review cards, show interval in label
    if (currentCard.interval < 7) {
      currentCard.rating = `${currentCard.interval}d`;
    } else if (currentCard.interval < 30) {
      currentCard.rating = `${Math.round(currentCard.interval / 7)}w`;
    } else {
      currentCard.rating = `${Math.round(currentCard.interval / 30)}m`;
    }
  }
  
  return currentCard;
}

/**
 * Returns due cards from a collection
 * @param {Array} cards - Collection of cards (flashcards or practice questions)
 * @returns {Array} - Only the cards that are due for review
 */
export function getDueCards(cards) {
  const now = new Date();
  
  return cards.filter(card => {
    if (!card.nextReview) return true; // If no next review date, it's a new card and should be reviewed
    const reviewDate = new Date(card.nextReview);
    return reviewDate <= now;
  });
}

/**
 * Process a batch of cards for new session, sorting them by priority
 * @param {Array} cards - Collection of cards
 * @returns {Array} - Sorted cards prioritizing due cards, then new cards, then upcoming reviews
 */
export function prepareLearningSession(cards) {
  const now = new Date();
  
  // Separate cards into categories
  const newCards = cards.filter(card => !card.repetitions || card.repetitions === 0);
  const dueCards = cards.filter(card => {
    if (!card.nextReview) return false;
    if (!card.repetitions || card.repetitions === 0) return false;
    const reviewDate = new Date(card.nextReview);
    return reviewDate <= now;
  });
  const upcomingCards = cards.filter(card => {
    if (!card.nextReview) return false;
    if (!card.repetitions || card.repetitions === 0) return false;
    const reviewDate = new Date(card.nextReview);
    return reviewDate > now;
  });
  
  // Sort due cards by how overdue they are (most overdue first)
  dueCards.sort((a, b) => {
    const dateA = new Date(a.nextReview);
    const dateB = new Date(b.nextReview);
    return dateA - dateB;
  });
  
  // Sort upcoming cards by review date (earliest first)
  upcomingCards.sort((a, b) => {
    const dateA = new Date(a.nextReview);
    const dateB = new Date(b.nextReview);
    return dateA - dateB;
  });
  
  // Combine cards in priority order
  return [...dueCards, ...newCards, ...upcomingCards];
}

/**
 * Calculate statistics for a collection of cards
 * @param {Array} cards - Collection of cards
 * @returns {Object} - Statistics about the cards
 */
export function calculateCardStats(cards) {
  const now = new Date();
  
  const stats = {
    totalCards: cards.length,
    newCards: 0,
    learningCards: 0,
    reviewCards: 0,
    lapsedCards: 0,
    dueCards: 0,
    dueToday: 0,
    dueTomorrow: 0,
    dueThisWeek: 0
  };
  
  cards.forEach(card => {
    // Count by state
    if (!card.state || card.state === 'New') stats.newCards++;
    else if (card.state === 'Learning') stats.learningCards++;
    else if (card.state === 'Lapsed') stats.lapsedCards++;
    else stats.reviewCards++;
    
    // Count by due date
    if (card.nextReview) {
      const reviewDate = new Date(card.nextReview);
      
      // Count cards due today or overdue
      if (reviewDate <= now) {
        stats.dueCards++;
        stats.dueToday++;
      } else {
        // Check if due tomorrow
        const tomorrow = new Date(now);
        tomorrow.setDate(tomorrow.getDate() + 1);
        tomorrow.setHours(23, 59, 59, 999);
        
        if (reviewDate <= tomorrow) {
          stats.dueTomorrow++;
        }
        
        // Check if due this week
        const oneWeek = new Date(now);
        oneWeek.setDate(oneWeek.getDate() + 7);
        
        if (reviewDate <= oneWeek) {
          stats.dueThisWeek++;
        }
      }
    }
  });
  
  return stats;
} 