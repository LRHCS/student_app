'use client';

import { useRouter } from 'next/navigation';
import UserBasicInfoForm from './UserBasicInfoForm';
import { useOnboarding, ONBOARDING_STEPS } from '../../contexts/OnboardingContext';

export default function ProfileSetupForm({ userId, initialData, isOnboarding = false }) {
  const router = useRouter();
  const { updateOnboardingData, nextStep } = useOnboarding();

  const handleComplete = async (updatedData) => {
    try {
      console.log('Profile setup complete');
      
      // If this is part of the onboarding flow, update onboarding context and move to next step
      if (isOnboarding) {
        await updateOnboardingData(ONBOARDING_STEPS.PROFILE, updatedData);
        nextStep();
      } else {
        // Use window.location for a full page reload and navigation
        window.location.href = '/dashboard';
      }
    } catch (error) {
      console.error('Navigation error:', error);
    }
  };

  return (
    <UserBasicInfoForm 
      userId={userId} 
      initialData={initialData}
      onComplete={handleComplete}
      isOnboarding={isOnboarding}
    />
  );
} 