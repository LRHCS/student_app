'use client';

import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { FaArrowRight, FaCog, FaBook, FaFileAlt, FaPalette } from 'react-icons/fa';
import { useOnboarding, ONBOARDING_STEPS } from '../../contexts/OnboardingContext';

export default function OnboardingStart({ userId }) {
  const router = useRouter();
  const { setCurrentStep } = useOnboarding();
  const [isLoading, setIsLoading] = useState(false);

  const startOnboarding = () => {
    setIsLoading(true);
    console.log('Starting onboarding flow, setting theme step');
    setCurrentStep(ONBOARDING_STEPS.THEME);
    router.push('/onboarding/theme');
    setTimeout(() => {
      window.location.reload();
    }, 1000);
  };

  return (
    <div className="p-6">
      <h2 className="text-2xl font-semibold text-gray-800 mb-6">Let's Get You Started</h2>
      
      <div className="space-y-6 mb-8">
        <p className="text-gray-600">
          Complete these quick steps to customize your learning experience:
        </p>
        
        <div className="space-y-4">
          <div className="flex items-start">
            <div className="flex-shrink-0 h-10 w-10 rounded-full bg-violet-100 flex items-center justify-center">
              <FaPalette className="text-violet-600 h-5 w-5" />
            </div>
            <div className="ml-4">
              <h3 className="text-lg font-medium text-gray-900">Choose Your Theme</h3>
              <p className="mt-1 text-sm text-gray-500">
                Select between light and dark mode for your studying comfort.
              </p>
            </div>
          </div>
          
          <div className="flex items-start">
            <div className="flex-shrink-0 h-10 w-10 rounded-full bg-violet-100 flex items-center justify-center">
              <FaCog className="text-violet-600 h-5 w-5" />
            </div>
            <div className="ml-4">
              <h3 className="text-lg font-medium text-gray-900">Complete Your Profile</h3>
              <p className="mt-1 text-sm text-gray-500">
                Tell us about your education level and preferences.
              </p>
            </div>
          </div>
          
          <div className="flex items-start">
            <div className="flex-shrink-0 h-10 w-10 rounded-full bg-violet-100 flex items-center justify-center">
              <FaBook className="text-violet-600 h-5 w-5" />
            </div>
            <div className="ml-4">
              <h3 className="text-lg font-medium text-gray-900">Select Your Courses</h3>
              <p className="mt-1 text-sm text-gray-500">
                Choose the courses you're currently taking or interested in.
              </p>
            </div>
          </div>
          
          <div className="flex items-start">
            <div className="flex-shrink-0 h-10 w-10 rounded-full bg-violet-100 flex items-center justify-center">
              <FaFileAlt className="text-violet-600 h-5 w-5" />
            </div>
            <div className="ml-4">
              <h3 className="text-lg font-medium text-gray-900">Recent Exam Details</h3>
              <p className="mt-1 text-sm text-gray-500">
                Share information about your recent exams to help us suggest relevant study materials.
              </p>
            </div>
          </div>
        </div>
      </div>
      
      <div className="flex justify-center">
        <button
          onClick={startOnboarding}
          disabled={isLoading}
          className="inline-flex items-center px-6 py-3 border border-transparent text-base font-medium rounded-md shadow-sm text-white bg-violet-600 hover:bg-violet-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-violet-500 disabled:opacity-50"
        >
          {isLoading ? 'Loading...' : 'Start Onboarding'}
          {!isLoading && <FaArrowRight className="ml-2" />}
        </button>
      </div>
    </div>
  );
} 