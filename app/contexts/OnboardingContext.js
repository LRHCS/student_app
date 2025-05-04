'use client';

import { createContext, useContext, useState, useEffect } from 'react';
import { createClientComponentClient } from '@supabase/auth-helpers-nextjs';
import { useRouter, usePathname } from 'next/navigation';
import { flushSync } from 'react-dom';

const OnboardingContext = createContext();

export const ONBOARDING_STEPS = {
  THEME: 'theme',
  PROFILE: 'profile',
  COURSES: 'courses',
  RECENT_EXAM: 'recent_exam',
  COMPLETED: 'completed'
};

export const OnboardingProvider = ({ children }) => {
  const [currentStep, setCurrentStep] = useState(ONBOARDING_STEPS.THEME);
  const [onboardingData, setOnboardingData] = useState({
    theme: null, // 'light' or 'dark'
    courses: [], // array of selected courses
    recentExam: {
      date: null,
      subject: null,
      courseId: null,
      grade: null,
      topics: []
    }
  });
  const [isOnboardingComplete, setIsOnboardingComplete] = useState(false);
  const supabase = createClientComponentClient();
  const router = useRouter();
  const pathname = usePathname();

  // Load onboarding status from Supabase
  useEffect(() => {
    const checkOnboardingStatus = async () => {
      const { data: { user } } = await supabase.auth.getUser();
      
      if (!user) return;

      const { data: profile } = await supabase
        .from('profiles')
        .select('onboarding_completed, onboarding_data')
        .eq('id', user.id)
        .single();
        
      if (profile?.onboarding_completed) {
        setIsOnboardingComplete(true);
      }

      if (profile?.onboarding_data) {
        setOnboardingData(prevData => ({
          ...prevData,
          ...profile.onboarding_data
        }));
        
        // Determine which step to start with based on path and progress
        const path = pathname || '';
        
        if (path.includes('/onboarding/theme')) {
          setCurrentStep(ONBOARDING_STEPS.THEME);
        } else if (path.includes('/onboarding/profile')) {
          setCurrentStep(ONBOARDING_STEPS.PROFILE);
        } else if (path.includes('/onboarding/courses')) {
          setCurrentStep(ONBOARDING_STEPS.COURSES);
        } else if (path.includes('/onboarding/recent-exam')) {
          setCurrentStep(ONBOARDING_STEPS.RECENT_EXAM);
        } else {
          // Set step based on progress in onboarding_data
          if (profile.onboarding_data.theme) {
            if (profile.onboarding_data.courses && profile.onboarding_data.courses.length > 0) {
              if (profile.onboarding_data.recentExam && profile.onboarding_data.recentExam.subject) {
                setCurrentStep(ONBOARDING_STEPS.COMPLETED);
              } else {
                setCurrentStep(ONBOARDING_STEPS.RECENT_EXAM);
              }
            } else {
              setCurrentStep(ONBOARDING_STEPS.COURSES);
            }
          }
        }
      }
    };

    checkOnboardingStatus();
  }, [supabase, pathname]);

  const updateOnboardingData = async (step, data) => {
    const updatedData = {
      ...onboardingData,
      [step]: data
    };
    
    setOnboardingData(updatedData);
    
    // Save to Supabase
    const { data: { user } } = await supabase.auth.getUser();
    if (user) {
      await supabase
        .from('profiles')
        .update({ onboarding_data: updatedData })
        .eq('id', user.id);
    }

    return updatedData;
  };

  const completeOnboarding = async () => {
    const { data: { user } } = await supabase.auth.getUser();
    
    if (user) {
      await supabase
        .from('profiles')
        .update({ 
          onboarding_completed: true,
          onboarding_data: onboardingData 
        })
        .eq('id', user.id);
    }
    
    setIsOnboardingComplete(true);
    router.push('/dashboard');
  };

  const nextStep = () => {
    // Log current step for debugging
    console.log("Current step before navigation:", currentStep);
    
    switch (currentStep) {
      case ONBOARDING_STEPS.THEME:
        flushSync(() => {
          setCurrentStep(ONBOARDING_STEPS.PROFILE);
        });
        router.push('/onboarding/profile');
        setTimeout(() => {
          window.location.reload();
        }, 1000);
        break;
      case ONBOARDING_STEPS.PROFILE:
        flushSync(() => {
          setCurrentStep(ONBOARDING_STEPS.COURSES);
        });
        router.push('/onboarding/courses');
        setTimeout(() => {
          window.location.reload();
        }, 1000);
        break;
      case ONBOARDING_STEPS.COURSES:
        flushSync(() => {
          setCurrentStep(ONBOARDING_STEPS.RECENT_EXAM);
        });
        router.push('/onboarding/recent-exam');
        setTimeout(() => {
          window.location.reload();
        }, 1000);
        break;
      case ONBOARDING_STEPS.RECENT_EXAM:
        flushSync(() => {
          setCurrentStep(ONBOARDING_STEPS.COMPLETED);
        });
        completeOnboarding();
        setTimeout(() => {
          window.location.reload();
        }, 1000);
        break;
      default:
        router.push('/dashboard');
    }
  };


  return (
    <OnboardingContext.Provider
      value={{
        currentStep,
        setCurrentStep,
        onboardingData,
        updateOnboardingData,
        nextStep,
        isOnboardingComplete,
        completeOnboarding
      }}
    >
      {children}
    </OnboardingContext.Provider>
  );
};

export const useOnboarding = () => useContext(OnboardingContext); 