'use client'

import { createContext, useContext, useEffect, useState } from 'react'
import { usePathname } from 'next/navigation'

// Removed static import of darkreader to prevent SSR errors
// import { enable, disable } from 'darkreader'

const DarkModeContext = createContext()

// Configuration for dark mode appearance
const DARK_MODE_CONFIG = {
  brightness: 100,
  contrast: 90,
  sepia: 10,
  immediate: true,
  css: `
    *:not(span):not(a):not(img):not(svg):not(path) {
      transition: color 0.1s ease, background-color 0.1s ease !important;
    }
    .dark-preview {
      background-color: #1f2937 !important;
      color: #f3f4f6 !important;
    }
  `
}

export const DarkModeProvider = ({ children }) => {
  const [isDarkMode, setIsDarkMode] = useState(false)
  const [isInitialized, setIsInitialized] = useState(false)
  const pathname = usePathname()
  
  // Check if we're on the landing page
  const isLandingPage = pathname === '/' || pathname === '/landing'

  // Initialize dark mode preference only once
  useEffect(() => {
    if (typeof window === 'undefined' || isInitialized) return;
    
    // Check initial preference
    const savedPreference = localStorage.getItem('darkMode')
    const prefersDark = window.matchMedia('(prefers-color-scheme: dark)').matches
    
    setIsDarkMode(savedPreference ? savedPreference === 'true' : prefersDark)
    setIsInitialized(true)
  }, [isInitialized])

  // Apply dark mode changes
  useEffect(() => {
    // Skip if not initialized or not in browser
    if (!isInitialized || typeof window === 'undefined') return;
    
    const applyDarkMode = async () => {
      try {
        // If we're on the landing page, always use light mode and return early
        if (isLandingPage) {
          document.documentElement.classList.remove('dark');
          document.documentElement.setAttribute('data-darkreader-mode', 'off');
          document.documentElement.setAttribute('data-darkreader-scheme', 'light');
          return;
        }
        
        // Apply class to html element for CSS-based theming first for immediate effect
        if (isDarkMode) {
          document.documentElement.classList.add('dark');
        } else {
          document.documentElement.classList.remove('dark');
        }
        
        // Remove any conflicting attributes that might interfere with dark mode
        document.documentElement.removeAttribute('data-darkreader-mode');
        document.documentElement.removeAttribute('data-darkreader-scheme');
        
        // Try to load darkreader dynamically
        try {
          const darkreader = await import('darkreader');
          
          if (isDarkMode) {
            darkreader.enable(DARK_MODE_CONFIG);
            console.log('Dark mode enabled with DarkReader');
          } else {
            darkreader.disable();
            console.log('Dark mode disabled with DarkReader');
          }
        } catch (darkreaderError) {
          console.warn('Using CSS-only dark mode, DarkReader not available:', darkreaderError);
        }
        
        // Save preference to localStorage
        localStorage.setItem('darkMode', isDarkMode);
      } catch (err) {
        console.error('Failed to apply dark mode:', err);
        // Fallback to just CSS class-based dark mode
        if (isDarkMode) {
          document.documentElement.classList.add('dark');
        } else {
          document.documentElement.classList.remove('dark');
        }
      }
    };
    
    applyDarkMode();
  }, [isDarkMode, isInitialized, isLandingPage]);

  // Function to toggle dark mode
  const toggleDarkMode = () => {
    // Don't allow toggling dark mode on landing page
    if (isLandingPage) return;
    
    setIsDarkMode(prev => !prev)
  }

  // Function to explicitly set dark mode (useful for onboarding)
  const setDarkMode = (isDark) => {
    // Don't allow setting dark mode on landing page
    if (isLandingPage) return;
    
    setIsDarkMode(!!isDark)
  }

  return (
    <DarkModeContext.Provider value={{ isDarkMode, toggleDarkMode, setDarkMode }}>
      {children}
    </DarkModeContext.Provider>
  )
}

export const useDarkMode = () => useContext(DarkModeContext) 