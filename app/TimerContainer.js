"use client";

import { usePathname } from 'next/navigation';
import PomodoroTimer from './components/Pomodoro/PomodoroTimer';
import { timerState, useTimerContext } from './contexts/TimerContext';

const TimerContainer = () => {
  const pathname = usePathname();
  const timerContext = useTimerContext();
  
  // Don't show the floating timer on the learning session page
  // since it's already inline there
  const isLearningSessionPage = pathname?.includes('/learning-session');
  
  // Get the active state from context if available
  const isActive = timerContext?.isActive !== undefined ? timerContext.isActive : timerState.isActive;

  // Check if timer is active using the context or global state
  if (isActive && !isLearningSessionPage) {
    return <PomodoroTimer initiallyMinimized={true} />;
  }
  
  return null;
};

export default TimerContainer;
