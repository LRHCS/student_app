'use client'

import { createContext, useContext, useEffect, useState } from 'react'

// Removed static import of darkreader to prevent SSR errors
// import { enable, disable } from 'darkreader'

const DarkModeContext = createContext()

export const DarkModeProvider = ({ children }) => {
  const [isDarkMode, setIsDarkMode] = useState(false)
  const [isInitialized, setIsInitialized] = useState(false)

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
        const darkreader = await import('darkreader');
        
        if (isDarkMode) {
          darkreader.enable({
            brightness: 100,
            contrast: 100,
            sepia: 0,
            immediate: true,
            css: `
              *:not(span):not(a):not(img):not(svg):not(path) {
                transition: none !important;
              }
            `
          });
        } else {
          darkreader.disable();
        }
        
        // Save preference to localStorage
        localStorage.setItem('darkMode', isDarkMode);
        
        // Apply class to html element for CSS-based theming
        if (isDarkMode) {
          document.documentElement.classList.add('dark');
        } else {
          document.documentElement.classList.remove('dark');
        }
      } catch (err) {
        console.error('Failed to load or apply darkreader:', err);
      }
    };
    
    applyDarkMode();
  }, [isDarkMode, isInitialized]);

  const toggleDarkMode = () => {
    setIsDarkMode(prev => !prev)
  }

  return (
    <DarkModeContext.Provider value={{ isDarkMode, toggleDarkMode }}>
      {children}
    </DarkModeContext.Provider>
  )
}

export const useDarkMode = () => useContext(DarkModeContext) 