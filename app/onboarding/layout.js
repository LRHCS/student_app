'use client';

import { useEffect } from 'react';
import { useRouter, usePathname } from 'next/navigation';
import { useOnboarding, ONBOARDING_STEPS } from '../contexts/OnboardingContext';
import { flushSync } from 'react-dom';

export default function OnboardingLayout({ children }) {
  const router = useRouter();
  const pathname = usePathname();
  const { currentStep, isOnboardingComplete, setCurrentStep } = useOnboarding();



  return (
    <div className="min-h-screen bg-gray-50">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        <div className="mb-8">
          {/* Onboarding Progress Indicator */}
          <div className="max-w-3xl mx-auto">
            <div className="relative">
              <div className="absolute inset-0 flex items-center" aria-hidden="true">
                <div className="w-full border-t border-gray-300"></div>
              </div>
              <div className="relative flex justify-between">
                <div className={`flex items-center ${currentStep === ONBOARDING_STEPS.THEME || 
                                                     currentStep === ONBOARDING_STEPS.PROFILE || 
                                                     currentStep === ONBOARDING_STEPS.COURSES || 
                                                     currentStep === ONBOARDING_STEPS.RECENT_EXAM || 
                                                     currentStep === ONBOARDING_STEPS.COMPLETED 
                                                     ? 'text-indigo-600' : 'text-gray-500'}`}>
                  <span className={`px-3 py-1 rounded-full text-xs font-semibold ${
                    (currentStep === ONBOARDING_STEPS.THEME || 
                     currentStep === ONBOARDING_STEPS.PROFILE || 
                     currentStep === ONBOARDING_STEPS.COURSES || 
                     currentStep === ONBOARDING_STEPS.RECENT_EXAM || 
                     currentStep === ONBOARDING_STEPS.COMPLETED)
                     ? 'bg-indigo-100 text-indigo-800' : 'bg-gray-100 text-gray-800'
                  }`}>
                    1
                  </span>
                  <span className="ml-2 text-sm">Theme</span>
                </div>
                
                <div className={`flex items-center ${
                  currentStep === ONBOARDING_STEPS.PROFILE || 
                  currentStep === ONBOARDING_STEPS.COURSES || 
                  currentStep === ONBOARDING_STEPS.RECENT_EXAM || 
                  currentStep === ONBOARDING_STEPS.COMPLETED 
                  ? 'text-indigo-600' : 'text-gray-500'}`}>
                  <span className={`px-3 py-1 rounded-full text-xs font-semibold ${
                    (currentStep === ONBOARDING_STEPS.PROFILE || 
                     currentStep === ONBOARDING_STEPS.COURSES || 
                     currentStep === ONBOARDING_STEPS.RECENT_EXAM || 
                     currentStep === ONBOARDING_STEPS.COMPLETED)
                     ? 'bg-indigo-100 text-indigo-800' : 'bg-gray-100 text-gray-800'
                  }`}>
                    2
                  </span>
                  <span className="ml-2 text-sm">Profile</span>
                </div>
                
                <div className={`flex items-center ${
                  currentStep === ONBOARDING_STEPS.COURSES || 
                  currentStep === ONBOARDING_STEPS.RECENT_EXAM || 
                  currentStep === ONBOARDING_STEPS.COMPLETED 
                  ? 'text-indigo-600' : 'text-gray-500'}`}>
                  <span className={`px-3 py-1 rounded-full text-xs font-semibold ${
                    (currentStep === ONBOARDING_STEPS.COURSES || 
                     currentStep === ONBOARDING_STEPS.RECENT_EXAM || 
                     currentStep === ONBOARDING_STEPS.COMPLETED)
                     ? 'bg-indigo-100 text-indigo-800' : 'bg-gray-100 text-gray-800'
                  }`}>
                    3
                  </span>
                  <span className="ml-2 text-sm">Courses</span>
                </div>
                
                <div className={`flex items-center ${
                  currentStep === ONBOARDING_STEPS.RECENT_EXAM || 
                  currentStep === ONBOARDING_STEPS.COMPLETED 
                  ? 'text-indigo-600' : 'text-gray-500'}`}>
                  <span className={`px-3 py-1 rounded-full text-xs font-semibold ${
                    (currentStep === ONBOARDING_STEPS.RECENT_EXAM || 
                     currentStep === ONBOARDING_STEPS.COMPLETED)
                     ? 'bg-indigo-100 text-indigo-800' : 'bg-gray-100 text-gray-800'
                  }`}>
                    4
                  </span>
                  <span className="ml-2 text-sm">Exam</span>
                </div>
              </div>
            </div>
          </div>
        </div>
        
        {children}
      </div>
    </div>
  );
} 