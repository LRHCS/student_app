"use client";

import { createContext, useState, useContext, useEffect, useRef } from "react";

// Create the context
export const TimerContext = createContext({
  isActive: false,
  setIsActive: () => {},
  timeLeft: 0,
  setTimeLeft: () => {},
  isWorkSession: true,
  setIsWorkSession: () => {}
});

// Export timerState for compatibility with existing code
export const timerState = {
  isActive: false,
  setIsActive: null
};

export function TimerProvider({ children }) {
  const [isActive, setIsActive] = useState(false);
  const [timeLeft, setTimeLeft] = useState(() => {
    // Initialize with stored work time
    if (typeof window !== 'undefined') {
      const stored = localStorage.getItem('work_time');
      return stored ? parseInt(stored, 10) : 25 * 60;
    }
    return 25 * 60;
  });
  const [isWorkSession, setIsWorkSession] = useState(true);
  const timerRef = useRef(null);

  // Update global timerState object for backward compatibility
  useEffect(() => {
    timerState.isActive = isActive;
    timerState.setIsActive = (active) => {
      setIsActive(active);
    };
    
    return () => {
      // Cleanup
      if (timerState.setIsActive === setIsActive) {
        timerState.setIsActive = null;
      }
    };
  }, [isActive]);

  // Ensure timer continues ticking when active
  useEffect(() => {
    if (timerRef.current) {
      clearInterval(timerRef.current);
      timerRef.current = null;
    }
    
    if (isActive) {
      timerRef.current = setInterval(() => {
        setTimeLeft((prev) => {
          if (prev <= 0) {
            // Handle session switching when timer reaches zero
            const newIsWorkSession = !isWorkSession;
            setIsWorkSession(newIsWorkSession);
            
            // Get the appropriate time for the next session
            if (typeof window !== 'undefined') {
              const nextTimer = newIsWorkSession
                ? localStorage.getItem('work_time')
                : localStorage.getItem('rest_time');
              
              return nextTimer 
                ? parseInt(nextTimer, 10) 
                : (newIsWorkSession ? 25 * 60 : 5 * 60);
            }
            
            return newIsWorkSession ? 25 * 60 : 5 * 60;
          }
          return prev - 1;
        });
      }, 1000);
    }
    
    return () => {
      if (timerRef.current) {
        clearInterval(timerRef.current);
        timerRef.current = null;
      }
    };
  }, [isActive, isWorkSession]);

  return (
    <TimerContext.Provider 
      value={{ 
        isActive, 
        setIsActive, 
        timeLeft, 
        setTimeLeft,
        isWorkSession,
        setIsWorkSession
      }}
    >
      {children}
    </TimerContext.Provider>
  );
}

// Hook to use the timer context
export function useTimerContext() {
  return useContext(TimerContext);
} 