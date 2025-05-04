'use client';

import { useState, useEffect } from 'react';
import { FaSun, FaMoon, FaCheckCircle } from 'react-icons/fa';
import { useDarkMode } from '../../contexts/DarkModeContext';
import { useOnboarding, ONBOARDING_STEPS } from '../../contexts/OnboardingContext';

export default function ThemeSelectionForm() {
  // Get dark mode and onboarding context values
  const { isDarkMode, setDarkMode } = useDarkMode();
  const { updateOnboardingData, nextStep } = useOnboarding();
  
  // Track selected theme, submission state, and whether theme just changed
  const [selectedTheme, setSelectedTheme] = useState(isDarkMode ? 'dark' : 'light');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [themeChanged, setThemeChanged] = useState(false);

  // Update selected theme when isDarkMode changes from context
  useEffect(() => {
    setSelectedTheme(isDarkMode ? 'dark' : 'light');
  }, [isDarkMode]);

  /**
   * Handles theme selection and applies it in real-time
   * - Updates the selected theme state
   * - Directly sets the dark mode in the DarkModeContext
   * - Shows temporary visual feedback after theme changes
   */
  const handleThemeSelect = (theme) => {
    setSelectedTheme(theme);
    setThemeChanged(true);
    
    // Apply theme change in real-time by directly setting dark mode
    const shouldBeDark = theme === 'dark';
    if (shouldBeDark !== isDarkMode) {
      // Use the new setDarkMode function for more direct control
      setDarkMode(shouldBeDark);
      
      // Show visual feedback for 1.5 seconds
      setTimeout(() => {
        setThemeChanged(false);
      }, 1500);
    }
  };

  // Save theme selection and move to next onboarding step
  const handleSubmit = async (e) => {
    e.preventDefault();
    setIsSubmitting(true);
    
    try {
      // Save theme preference to onboarding data
      await updateOnboardingData(ONBOARDING_STEPS.THEME, selectedTheme);
      
      // Move to next step
      nextStep();
    } catch (error) {
      console.error('Error saving theme preference:', error);
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="p-6">
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6 mb-8">
        {/* Light Theme Card */}
        <div 
          className={`flex flex-col items-center p-6 border-2 rounded-lg cursor-pointer transition-all hover:shadow-md relative ${
            selectedTheme === 'light' 
              ? 'border-blue-500 bg-blue-50' 
              : 'border-gray-200'
          }`}
          onClick={() => handleThemeSelect('light')}
        >
          {/* Checkmark for selected theme */}
          {selectedTheme === 'light' && (
            <div className="absolute top-3 right-3">
              <FaCheckCircle className={`text-blue-500 text-xl ${themeChanged && selectedTheme === 'light' ? 'animate-pulse' : ''}`} />
            </div>
          )}
          <div className="w-20 h-20 bg-white rounded-full flex items-center justify-center mb-4 shadow-md">
            <FaSun className="text-4xl text-yellow-500" />
          </div>
          <h3 className="text-xl font-semibold mb-2">Light Theme</h3>
          <p className="text-center text-gray-600">
            Bright and clear interface, perfect for daytime use
          </p>
          {/* Visual feedback when theme is applied */}
          {themeChanged && selectedTheme === 'light' && (
            <div className="mt-3 text-blue-600 font-medium">
              Theme applied!
            </div>
          )}
        </div>
        
        {/* Dark Theme Card - Styled to simulate dark mode appearance */}
        <div 
          className={`flex flex-col items-center p-6 border-2 rounded-lg cursor-pointer transition-all hover:shadow-md relative ${
            selectedTheme === 'dark' 
              ? 'border-purple-500 bg-gray-900' 
              : 'border-gray-200 hover:bg-gray-100'
          } ${selectedTheme === 'dark' ? 'dark-preview' : ''}`}
          onClick={() => handleThemeSelect('dark')}
        >
          {/* Checkmark for selected theme */}
          {selectedTheme === 'dark' && (
            <div className="absolute top-3 right-3">
              <FaCheckCircle className={`text-purple-400 text-xl ${themeChanged && selectedTheme === 'dark' ? 'animate-pulse' : ''}`} />
            </div>
          )}
          <div className="w-20 h-20 bg-gray-800 rounded-full flex items-center justify-center mb-4 shadow-md">
            <FaMoon className="text-4xl text-blue-300" />
          </div>
          <h3 className={`text-xl font-semibold mb-2 ${selectedTheme === 'dark' ? 'text-white' : ''}`}>
            Dark Theme
          </h3>
          <p className={`text-center ${selectedTheme === 'dark' ? 'text-gray-300' : 'text-gray-600'}`}>
            Easier on the eyes, perfect for nighttime studying
          </p>
          {/* Visual feedback when theme is applied */}
          {themeChanged && selectedTheme === 'dark' && (
            <div className="mt-3 text-purple-300 font-medium">
              Theme applied!
            </div>
          )}
        </div>
      </div>
      
      <div className="flex items-center justify-end">
        <button
          type="submit"
          disabled={isSubmitting}
          className="inline-flex items-center px-6 py-3 border border-transparent text-base font-medium rounded-md shadow-sm text-white bg-violet-600 hover:bg-violet-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-violet-500 disabled:opacity-50 disabled:cursor-not-allowed"
        >
          {isSubmitting ? 'Saving...' : 'Continue'}
        </button>
      </div>
    </form>
  );
} 