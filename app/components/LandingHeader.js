'use client'

import { useState, useEffect } from 'react';
import Link from 'next/link';
import { createClientComponentClient } from '@supabase/auth-helpers-nextjs';
import { useDarkMode } from '../contexts/DarkModeContext';
import { useUser } from '../contexts/UserContext';
import { motion } from 'framer-motion';

const LandingHeader = () => {
  const [isScrolled, setIsScrolled] = useState(false);
  const [isMenuOpen, setIsMenuOpen] = useState(false);
  const { isDarkMode, toggleDarkMode } = useDarkMode();
  const { user } = useUser();
  const supabase = createClientComponentClient();

  // Handle scroll effect
  useEffect(() => {
    const handleScroll = () => {
      if (window.scrollY > 20) {
        setIsScrolled(true);
      } else {
        setIsScrolled(false);
      }
    };

    window.addEventListener('scroll', handleScroll);
    return () => window.removeEventListener('scroll', handleScroll);
  }, []);

  // Handle smooth scrolling
  const handleSmoothScroll = (e, targetId) => {
    e.preventDefault();
    const targetElement = document.getElementById(targetId);
    
    if (targetElement) {
      // Close mobile menu if open
      if (isMenuOpen) {
        setIsMenuOpen(false);
      }
      
      // Get header height to adjust scroll position
      const headerHeight = document.querySelector('header').offsetHeight;
      
      // Calculate position to scroll to (with offset for header)
      const targetPosition = targetElement.getBoundingClientRect().top + window.pageYOffset - headerHeight;
      
      // Smooth scroll to the target element
      window.scrollTo({
        top: targetPosition,
        behavior: 'smooth'
      });
    }
  };

  const SunIcon = () => (
    <svg className="w-5 h-5" fill="currentColor" viewBox="0 0 20 20">
      <path d="M10 2a1 1 0 011 1v1a1 1 0 11-2 0V3a1 1 0 011-1zm4 8a4 4 0 11-8 0 4 4 0 018 0zm-.464 4.95l.707.707a1 1 0 001.414-1.414l-.707-.707a1 1 0 00-1.414 1.414zm2.12-10.607a1 1 0 010 1.414l-.706.707a1 1 0 11-1.414-1.414l.707-.707a1 1 0 011.414 0zM17 11a1 1 0 100-2h-1a1 1 0 100 2h1zm-7 4a1 1 0 011 1v1a1 1 0 11-2 0v-1a1 1 0 011-1zM5.05 6.464A1 1 0 106.465 5.05l-.708-.707a1 1 0 00-1.414 1.414l.707.707zm1.414 8.486l-.707.707a1 1 0 01-1.414-1.414l.707-.707a1 1 0 011.414 1.414zM4 11a1 1 0 100-2H3a1 1 0 000 2h1z" />
    </svg>
  );

  const MoonIcon = () => (
    <svg className="w-5 h-5" fill="currentColor" viewBox="0 0 20 20">
      <path d="M17.293 13.293A8 8 0 016.707 2.707a8.001 8.001 0 1010.586 10.586z" />
    </svg>
  );

  return (
    <motion.header
      initial={{ y: -100, opacity: 0 }}
      animate={{ y: 0, opacity: 1 }}
      transition={{ type: 'spring', stiffness: 100, damping: 20 }}
      className={`fixed w-full z-50 transition-all duration-300 ${isScrolled ? 'bg-white/90 text-black backdrop-blur-md shadow-md py-2' : 'py-4'}`}
    >
      <div className="container mx-auto px-4 flex justify-between items-center">
        <Link href="/" className="flex items-center gap-2">
          <span className="text-xl md:text-2xl font-bold bg-clip-text text-transparent bg-gradient-to-r from-black to-violet-600 ">Learnindoo</span>
        </Link>


        {/* Desktop Navigation */}
        <div className="hidden md:flex items-center space-x-8">
          <Link href="/blog" className="font-medium text-gray-800  hover:text-primary-600 dark:hover:text-primary-400 transition-colors cursor-pointer">
            Blog
          </Link>
          <a 
            href="#features" 
            className="text-gray-800  hover:text-primary-600 dark:hover:text-primary-400 transition-colors cursor-pointer"
            onClick={(e) => handleSmoothScroll(e, 'features')}
          >
            Features
          </a>
          <a 
            href="#ai-assistant" 
            className="text-gray-800  hover:text-primary-600 dark:hover:text-primary-400 transition-colors cursor-pointer"
            onClick={(e) => handleSmoothScroll(e, 'ai-assistant')}
          >
            AI Assistant
          </a>
          <a 
            href="#pricing" 
            className="text-gray-800  hover:text-primary-600 dark:hover:text-primary-400 transition-colors cursor-pointer"
            onClick={(e) => handleSmoothScroll(e, 'pricing')}
          >
            Pricing
          </a>

          {user ? (
            <Link
              href="/dashboard"
              className="bg-primary-600 hover:bg-primary-700 text-white px-6 py-2 rounded-full font-medium transition-all transform hover:scale-105"
            >
              Dashboard
            </Link>
          ) : (
            <div className="flex items-center gap-4">
              <Link
                href="/login"
                className="text-primary-600 dark:text-primary-400 hover:text-primary-700 dark:hover:text-primary-300 font-medium transition-colors"
              >
                Log in
              </Link>
              <Link
                href="/login"
                className="bg-primary-600 hover:bg-primary-700  px-6 py-2 rounded-full font-medium transition-all transform hover:scale-105"
              >
                Sign up
              </Link>
            </div>
          )}
        </div>

        {/* Mobile Menu Button */}
        <button
          onClick={() => setIsMenuOpen(!isMenuOpen)}
          className="md:hidden text-gray-800  p-2"
          aria-label="Toggle menu"
        >
          {isMenuOpen ? (
            <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
            </svg>
          ) : (
            <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 6h16M4 12h16M4 18h16" />
            </svg>
          )}
        </button>
      </div>

      {/* Mobile Menu */}
      {isMenuOpen && (
        <motion.div
          initial={{ opacity: 0, height: 0 }}
          animate={{ opacity: 1, height: 'auto' }}
          exit={{ opacity: 0, height: 0 }}
          transition={{ duration: 0.3 }}
          className="md:hidden bg-white  px-4 py-2 shadow-lg"
        >
          <div className="flex flex-col space-y-4 py-4">
            <a
              href="#features"
              className="text-gray-800  hover:text-primary-600 dark:hover:text-primary-400 transition-colors"
              onClick={(e) => handleSmoothScroll(e, 'features')}
            >
              Features
            </a>
            <a
              href="#ai-assistant"
              className="text-gray-800  hover:text-primary-600 dark:hover:text-primary-400 transition-colors"
              onClick={(e) => handleSmoothScroll(e, 'ai-assistant')}
            >
              AI Assistant
            </a>
            <a
              href="#pricing"
              className="text-gray-800  hover:text-primary-600 dark:hover:text-primary-400 transition-colors"
              onClick={(e) => handleSmoothScroll(e, 'pricing')}
            >
              Pricing
            </a>

            {user ? (
              <Link
                href="/dashboard"
                className="bg-primary-600 hover:bg-primary-700 text-white px-6 py-2 rounded-full font-medium transition-all transform hover:scale-105 text-center"
                onClick={() => setIsMenuOpen(false)}
              >
                Dashboard
              </Link>
            ) : (
              <div className="flex flex-col gap-4">
                <Link
                  href="/login"
                  className="border-2 border-violet-600 rounded-full px-6 py-2 hover:text-primary-700 dark:hover:text-primary-300 font-medium transition-colors text-center"
                  onClick={() => setIsMenuOpen(false)}
                >
                  Log in
                </Link>
                <Link
                  href="/login"
                  className="bg-violet-600 hover:bg-primary-700  px-6 py-2 rounded-full font-medium transition-all transform hover:scale-105 text-center"
                  onClick={() => setIsMenuOpen(false)}
                >
                  Sign up
                </Link>
              </div>
            )}
          </div>
        </motion.div>
      )}
    </motion.header>
  );
};

export default LandingHeader; 