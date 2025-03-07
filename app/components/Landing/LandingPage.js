'use client'

import { useEffect, useRef, useState } from 'react'
import { motion, useScroll, useTransform, useAnimation, useInView, AnimatePresence } from 'framer-motion'
import Link from 'next/link'
import Image from 'next/image'
import { useRouter } from 'next/navigation'
import { createClientComponentClient } from '@supabase/auth-helpers-nextjs'
import LandingHeader from '../LandingHeader'
import { 
  RiMindMap, 
  MdNotes, 
  FaLaptop, 
  FaLightbulbOutline,
  RiFocus2Line
} from '../../config/icons'

// Fade in animation for sections
const FadeInSection = ({ children, delay = 0, direction = null }) => {
  const controls = useAnimation()
  const ref = useRef(null)
  const isInView = useInView(ref, { once: true, amount: 0.3 })
  
  useEffect(() => {
    if (isInView) {
      controls.start('visible')
    }
  }, [controls, isInView])
  
  let initial = { opacity: 0, y: 30 }
  if (direction === 'left') initial = { opacity: 0, x: -50 }
  if (direction === 'right') initial = { opacity: 0, x: 50 }
  
  return (
    <motion.div
      ref={ref}
      initial="hidden"
      animate={controls}
      variants={{
        hidden: initial,
        visible: { 
          opacity: 1, 
          y: 0, 
          x: 0,
          transition: { 
            duration: 0.6, 
            ease: "easeOut", 
            delay 
          } 
        }
      }}
    >
      {children}
    </motion.div>
  )
}

// Feature card component with hover effects
const FeatureCard = ({ icon: Icon, title, description, delay, iconColor }) => {
  return (
    <FadeInSection delay={delay}>
      <motion.div
        className="bg-white border border-gray-200 rounded-xl p-6 h-full"
        whileHover={{ y: -10, boxShadow: "0 20px 25px -5px rgba(0, 0, 0, 0.1), 0 10px 10px -5px rgba(0, 0, 0, 0.04)" }}
        transition={{ type: "spring", stiffness: 400, damping: 17 }}
      >
        <div className={`w-12 h-12 rounded-full flex items-center justify-center mb-4 ${iconColor}`}>
          <Icon className="w-6 h-6  " />
        </div>
        <h3 className="text-xl font-bold mb-3 text-gray-900">{title}</h3>
        <p className="text-gray-700">{description}</p>
      </motion.div>
    </FadeInSection>
  )
}

// Method card component for modern study methods
const MethodCard = ({ title, description, icon: Icon, delay }) => {
  return (
    <FadeInSection delay={delay}>
      <motion.div
        className="bg-white border border-gray-200 rounded-xl p-6"
        whileHover={{ scale: 1.05 }}
        transition={{ type: "spring", stiffness: 400, damping: 17 }}
      >
        <div className="flex items-start gap-4">
          <div className="p-3 bg-primary-100 rounded-lg text-primary-600">
            <Icon className="w-6 h-6" />
          </div>
          <div>
            <h3 className="text-lg font-bold mb-2 text-gray-900">{title}</h3>
            <p className="text-gray-700 text-sm">{description}</p>
          </div>
        </div>
      </motion.div>
    </FadeInSection>
  )
}

export default function LandingPage() {
  const router = useRouter()
  const supabase = createClientComponentClient()
  
  useEffect(() => {
    // Check authentication status on client-side as well
    const checkUser = async () => {
      const { data: { user } } = await supabase.auth.getUser()
      
      if (user) {
        // Redirect authenticated users to dashboard
        router.push('/dashboard')
      }
    }
    
    checkUser()
  }, [router, supabase])

  // Parallax effect for hero section
  const { scrollYProgress } = useScroll()
  const heroY = useTransform(scrollYProgress, [0, 0.3], [0, 100])
  
  // Tab state for hero component
  const [activeTab, setActiveTab] = useState(0);
  
  // Flashcard states
  const [isFlipped, setIsFlipped] = useState(false);
  const [currentCard, setCurrentCard] = useState(0);
  
  // Sample flashcards data
  const flashcards = [
    { question: "What is the atomic number of Oxygen?", answer: "8" },
    { question: "What is the chemical symbol for Gold?", answer: "Au" },
    { question: "What element has the chemical symbol 'Na'?", answer: "Sodium" }
  ];
  
  // Function to handle flashcard navigation
  const navigateFlashcard = (direction) => {
    setIsFlipped(false);
    setTimeout(() => {
      if (direction === 'next') {
        setCurrentCard((prev) => (prev === flashcards.length - 1 ? 0 : prev + 1));
      } else {
        setCurrentCard((prev) => (prev === 0 ? flashcards.length - 1 : prev - 1));
      }
    }, 200); // Wait for flip animation to complete before changing card
  };
  
  // Blob animations
  const blobVariants = {
    initial: { scale: 0.8, opacity: 0.8 },
    animate: { 
      scale: 1, 
      opacity: 1,
      transition: {
        duration: 5,
        repeat: Infinity,
        repeatType: "reverse"
      }
    }
  }
  
  // Handle smooth scrolling
  const handleSmoothScroll = (e, targetId) => {
    e.preventDefault();
    const targetElement = document.getElementById(targetId);
    
    if (targetElement) {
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
  
  return (
    <div className="min-h-screen bg-white overflow-hidden">
      <LandingHeader />
      
      {/* Hero Section with Parallax */}
      <section className="pt-24 lg:pt-32 px-4 md:px-0 relative overflow-hidden">
        {/* Animated blobs in background */}
        <motion.div 
          className="absolute -top-20 -left-20 w-72 md:w-96 h-72 md:h-96 bg-primary-200 rounded-full filter blur-3xl opacity-30 z-0"
          variants={blobVariants}
          initial="initial"
          animate="animate"
        />
        <motion.div 
          className="absolute top-40 -right-20 w-72 md:w-96 h-72 md:h-96 bg-secondary-200 rounded-full filter blur-3xl opacity-30 z-0"
          variants={blobVariants}
          initial="initial"
          animate="animate"
          transition={{ delay: 1 }}
        />
        
        <div className="container mx-auto relative z-10">
          <div className="flex flex-col lg:flex-row items-center gap-8 lg:gap-12 py-8 lg:py-12">
            {/* Hero Text */}
            <motion.div 
              className="w-full lg:w-1/2 text-center lg:text-left"
              style={{ y: heroY }}
            >
              <FadeInSection>
                <h1 className="text-5xl sm:text-6xl md:text-7xl lg:text-8xl font-extrabold text-primary-600 mb-4 leading-tight tracking-tight">
                  Learnindoo
                </h1>
              </FadeInSection>
              
              <FadeInSection delay={0.1}>
                <h2 className="text-3xl sm:text-4xl md:text-5xl font-bold text-gray-900 mb-4 md:mb-6 leading-tight">
                  <span className="bg-clip-text bg-gradient-to-r from-primary-600 to-secondary-500">
                    Modernize
                  </span> Your Learning Experience
                </h2>
              </FadeInSection>
              
              <FadeInSection delay={0.2}>
                <p className="text-lg md:text-xl text-gray-700 mb-6 md:mb-8">
                  Transform how you study with advanced note-taking methods, interactive study routines, and scientifically-proven memory techniques.
                </p>
              </FadeInSection>
              
              <FadeInSection delay={0.3}>
                <div className="flex flex-col sm:flex-row gap-4 justify-center lg:justify-start">
                  <Link 
                    href="/login" 
                    className="px-6 md:px-8 py-3 bg-primary-600 hover:bg-primary-700   rounded-full font-medium transition-all transform hover:scale-105 text-center border-2 border-primary-600 hover:border-primary-700"
                  >
                    Get Started for Free
                  </Link>
                  <a 
                    href="#features" 
                    onClick={(e) => handleSmoothScroll(e, 'features')}
                    className="px-6 md:px-8 py-3 bg-transparent text-primary-600 border-2 border-primary-600 hover:border-primary-700 rounded-full font-medium transition-colors text-center cursor-pointer"
                  >
                    See Features
                  </a>
                </div>
              </FadeInSection>
              
              <FadeInSection delay={0.4}>
                <p className="mt-8 mb-10 md:mt-10 text-lg md:text-xl font-semibold italic text-gray-800 border-l-4 border-primary-500 pl-4">
                  "Modernizing the Learning System"
                </p>
              </FadeInSection>
            </motion.div>
            
            {/* Hero Image/Animation */}
            <div className="w-full lg:w-1/2 mt-6 lg:mt-0 ">
              <FadeInSection delay={0.3} direction="right">
                <div className="relative h-[500px] sm:h-[450px] md:h-[500px] w-full">
                  <motion.div 
                    className="absolute inset-0 flex items-center justify-center"
                    initial={{ opacity: 0, y: 20 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ 
                      delay: 0.5,
                      duration: 0.8,
                      ease: "easeOut" 
                    }}
                  >
                    {/* Realistic app UI component */}
                    <div className="w-full max-w-lg mx-auto bg-white border border-gray-200 rounded-xl shadow-2xl pb-1">
                      {/* App header */}
                      <div className="p-2 sm:p-3 border-b border-gray-200 flex items-center justify-between bg-gradient-to-r from-primary-50 to-primary-100">
                        <div className="flex items-center gap-1 sm:gap-2">
                          <div className="text-base sm:text-lg font-bold text-primary-600">Learnindoo</div>
                          <div className="px-1 sm:px-2 py-0.5 sm:py-1 bg-primary-600 text-xs   rounded">Notes</div>
                        </div>
                        <div className="flex items-center gap-1 sm:gap-2">
                          <div className="w-6 h-6 sm:w-8 sm:h-8 rounded-full bg-primary-100 flex items-center justify-center text-primary-600">
                            <RiFocus2Line className="w-3 h-3 sm:w-4 sm:h-4" />
                          </div>
                          <div className="w-6 h-6 sm:w-8 sm:h-8 rounded-full bg-secondary-100 flex items-center justify-center text-secondary-600">
                            <MdNotes className="w-3 h-3 sm:w-4 sm:h-4" />
                          </div>
                          <div className="h-6 w-6 sm:h-8 sm:w-8 bg-gray-100 rounded-full flex items-center justify-center">
                            <div className="w-3 h-3 sm:w-4 sm:h-4 rounded-full bg-primary-400"></div>
                          </div>
                        </div>
                      </div>

                      {/* Note content with interactive elements */}
                      <div className="p-4 sm:p-6">
                        {/* Title and toolbar */}
                        <div className="flex justify-between items-center mb-3 sm:mb-4">
                          <h3 className="text-lg sm:text-xl font-bold text-gray-900">Chemistry Mid-Term Notes</h3>
                          <div className="flex gap-1 sm:gap-2">
                            <motion.button 
                              whileHover={{ scale: 1.05 }}
                              className="p-1 rounded text-gray-500 hover:bg-gray-100"
                            >
                              <svg className="w-3 h-3 sm:w-4 sm:h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8.684 13.342C8.886 12.938 9 12.482 9 12c0-.482-.114-.938-.316-1.342m0 2.684a3 3 0 110-2.684m0 2.684l6.632 3.316m-6.632-6l6.632-3.316m0 0a3 3 0 105.367-2.684 3 3 0 00-5.367 2.684zm0 9.316a3 3 0 105.368 2.684 3 3 0 00-5.368-2.684z" />
                              </svg>
                            </motion.button>
                            <motion.button 
                              whileHover={{ scale: 1.05 }}
                              className="p-1 rounded text-gray-500 hover:bg-gray-100"
                            >
                              <svg className="w-3 h-3 sm:w-4 sm:h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z" />
                              </svg>
                            </motion.button>
                          </div>
                        </div>

                        {/* Interactive Note taking tabs */}
                        <motion.div layout className="relative mb-3 sm:mb-4">
                          <div className="flex gap-1 border-b">
                            {['Markdown', 'Handwritten', 'Audio', 'Mind Map'].map((tab, index) => (
                              <motion.div
                                key={tab}
                                className={`px-2 sm:px-3 py-1 text-xs sm:text-sm cursor-pointer ${index === activeTab ? 'text-primary-600 font-medium' : 'text-gray-500'}`}
                                whileHover={{ scale: 1.05 }}
                                onClick={() => setActiveTab(index)}
                              >
                                {tab}
                              </motion.div>
                            ))}
                          </div>
                          {/* Animated tab indicator */}
                          <motion.div 
                            className="absolute bottom-0 left-0 h-0.5 w-1/4 bg-primary-500"
                            animate={{ x: `${activeTab * 25}%` }}
                            transition={{ type: "spring", stiffness: 300, damping: 30 }}
                          />
                        </motion.div>

                        {/* Tab content panels */}
                        <div className="relative h-[150px] sm:h-[180px] md:h-[200px] overflow-hidden">
                          {/* Markdown Tab Content */}
                          <AnimatePresence mode="wait">
                            {activeTab === 0 && (
                              <motion.div 
                                className="absolute inset-0 space-y-2 sm:space-y-3 text-xs sm:text-sm text-gray-700"
                                initial={{ opacity: 0, x: 20 }}
                                animate={{ opacity: 1, x: 0 }}
                                exit={{ opacity: 0, x: -20 }}
                                transition={{ duration: 0.3 }}
                                key="markdown-tab"
                              >
                                <h4 className="font-bold text-gray-900 text-sm sm:text-base">Periodic Table Elements</h4>
                                <p>Chemical elements are organized in the periodic table based on:</p>
                                <ul className="list-disc pl-5 space-y-1">
                                  <li>Atomic number</li>
                                  <li>Electron configuration</li>
                                  <li>Chemical properties</li>
                                </ul>
                                <div className="border-l-4 border-primary-300 pl-2 sm:pl-3 py-1 italic bg-primary-50 text-gray-600 rounded-r-md text-xs">
                                  Important: Memorize first 20 elements for exam!
                                </div>
                              </motion.div>
                            )}

                            {/* Handwritten Tab Content */}
                            {activeTab === 1 && (
                              <motion.div 
                                className="absolute inset-0 flex items-center justify-center"
                                initial={{ opacity: 0, x: 20 }}
                                animate={{ opacity: 1, x: 0 }}
                                exit={{ opacity: 0, x: -20 }}
                                transition={{ duration: 0.3 }}
                                key="handwritten-tab"
                              >
                                <div className="w-full h-full flex flex-col">
                                  <div className="flex-1 relative">
                                    {/* Handwriting canvas background */}
                                    <div className="absolute inset-0 bg-blue-50 rounded border border-gray-200">
                                      {/* Handwritten content */}
                                      <svg className="w-full h-full" viewBox="0 0 300 150">
                                        <path 
                                          d="M20,50 C40,30 50,70 70,50 C90,30 100,70 120,50 C140,30 150,70 170,50 C190,30 200,70 220,50" 
                                          fill="none" 
                                          stroke="#4F46E5" 
                                          strokeWidth="2"
                                          strokeLinecap="round"
                                        />
                                        <path 
                                          d="M30,90 C50,70 60,110 80,90 C100,70 110,110 130,90 C150,70 160,110 180,90" 
                                          fill="none" 
                                          stroke="#4F46E5" 
                                          strokeWidth="2"
                                          strokeLinecap="round"
                                        />
                                        <path 
                                          d="M50,130 C70,110 80,150 100,130 C120,110 130,150 150,130" 
                                          fill="none" 
                                          stroke="#4F46E5" 
                                          strokeWidth="2"
                                          strokeLinecap="round"
                                        />
                                      </svg>
                                    </div>
                                  </div>
                                  <div className="mt-2 flex justify-between">
                                    <div className="flex gap-1">
                                      <div className="w-4 h-4 sm:w-5 sm:h-5 rounded-full bg-blue-600"></div>
                                      <div className="w-4 h-4 sm:w-5 sm:h-5 rounded-full bg-red-600"></div>
                                      <div className="w-4 h-4 sm:w-5 sm:h-5 rounded-full bg-green-600"></div>
                                    </div>
                                    <div className="flex gap-1">
                                      <button className="px-1 sm:px-2 py-0.5 text-xs border border-gray-300 rounded">Eraser</button>
                                      <button className="px-1 sm:px-2 py-0.5 text-xs border border-gray-300 rounded">Undo</button>
                                    </div>
                                  </div>
                                </div>
                              </motion.div>
                            )}

                            {/* Audio Tab Content */}
                            {activeTab === 2 && (
                              <motion.div 
                                className="absolute inset-0 flex flex-col"
                                initial={{ opacity: 0, x: 20 }}
                                animate={{ opacity: 1, x: 0 }}
                                exit={{ opacity: 0, x: -20 }}
                                transition={{ duration: 0.3 }}
                                key="audio-tab"
                              >
                                <div className="flex items-center gap-2 sm:gap-4 mb-3 sm:mb-4">
                                  <div className="w-8 h-8 sm:w-10 sm:h-10 rounded-full bg-red-100 flex items-center justify-center text-red-600">
                                    <svg className="w-4 h-4 sm:w-6 sm:h-6" fill="currentColor" viewBox="0 0 20 20">
                                      <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zM9.555 7.168A1 1 0 008 8v4a1 1 0 001.555.832l3-2a1 1 0 000-1.664l-3-2z" clipRule="evenodd" />
                                    </svg>
                                  </div>
                                  <div className="flex-1">
                                    <div className="text-xs sm:text-sm font-medium">Chemistry Lecture 3.2</div>
                                    <div className="text-xs text-gray-500">Recorded yesterday, 18:43</div>
                                  </div>
                                  <div className="text-xs sm:text-sm font-medium">12:47</div>
                                </div>
                                
                                {/* Audio waveform */}
                                <div className="relative h-12 sm:h-16 bg-gray-100 rounded flex items-center px-3">
                                  <div className="absolute inset-0 flex items-center justify-between px-4 sm:px-8">
                                    {Array(20).fill(0).map((_, i) => (
                                      <motion.div 
                                        key={i}
                                        className="w-1 sm:w-1.5 bg-primary-400 rounded-full"
                                        style={{ 
                                          height: `${15 + Math.sin(i * 0.5) * 10}px`,
                                          opacity: i > 8 && i < 12 ? 1 : 0.4
                                        }}
                                      />
                                    ))}
                                  </div>
                                  <div className="absolute left-1/2 w-0.5 h-full bg-red-500 transform -translate-x-1/2"></div>
                                </div>
                                
                                <div className="mt-3 flex justify-between items-center">
                                  <button className="px-2 py-0.5 text-xs bg-gray-100 rounded-full hover:bg-gray-200">
                                    Transcribe
                                  </button>
                                  <div className="flex gap-2">
                                    <button className="p-1 rounded-full bg-gray-100">⏪</button>
                                    <button className="p-1 rounded-full bg-primary-50 text-primary-600">⏸️</button>
                                    <button className="p-1 rounded-full bg-gray-100">⏩</button>
                                  </div>
                                  <button className="px-2 py-0.5 text-xs bg-gray-100 rounded-full hover:bg-gray-200">
                                    1.0x
                                  </button>
                                </div>
                              </motion.div>
                            )}

                            {/* Mind Map Tab Content */}
                            {activeTab === 3 && (
                              <motion.div 
                                className="absolute inset-0"
                                initial={{ opacity: 0, x: 20 }}
                                animate={{ opacity: 1, x: 0 }}
                                exit={{ opacity: 0, x: -20 }}
                                transition={{ duration: 0.3 }}
                                key="mindmap-tab"
                              >
                                <div className="relative h-full w-full flex items-center justify-center">
                                  {/* Mind map with nodes and connections */}
                                  <div className="w-24 sm:w-32 h-10 sm:h-12 bg-primary-100 border border-primary-300 rounded-lg flex items-center justify-center text-xs font-medium text-primary-700 absolute top-1/2 left-1/2 transform -translate-x-1/2 -translate-y-1/2">
                                    Periodic Table
                                  </div>
                                  
                                  <div className="w-20 sm:w-24 h-8 sm:h-10 bg-accent-100 border border-accent-300 rounded-lg flex items-center justify-center text-xs font-medium text-accent-700 absolute top-[30%] left-[25%] transform -translate-x-1/2 -translate-y-1/2">
                                    Metals
                                  </div>
                                  
                                  <div className="w-20 sm:w-24 h-8 sm:h-10 bg-secondary-100 border border-secondary-300 rounded-lg flex items-center justify-center text-xs font-medium text-secondary-700 absolute top-[30%] right-[25%] transform translate-x-1/2 -translate-y-1/2">
                                    Non-metals
                                  </div>
                                  
                                  <div className="w-20 sm:w-24 h-8 sm:h-10 bg-blue-100 border border-blue-300 rounded-lg flex items-center justify-center text-xs font-medium text-blue-700 absolute bottom-[20%] left-[35%] transform -translate-x-1/2 translate-y-1/2">
                                    Elements
                                  </div>
                                  
                                  <svg className="absolute inset-0 w-full h-full pointer-events-none" style={{ zIndex: -1 }}>
                                    <line x1="50%" y1="50%" x2="25%" y2="30%" stroke="#ccc" strokeWidth="1" />
                                    <line x1="50%" y1="50%" x2="75%" y2="30%" stroke="#ccc" strokeWidth="1" />
                                    <line x1="50%" y1="50%" x2="35%" y2="80%" stroke="#ccc" strokeWidth="1" />
                                    
                                    <circle cx="50%" cy="50%" r="3" fill="#333" />
                                    <circle cx="25%" cy="30%" r="3" fill="#333" />
                                    <circle cx="75%" cy="30%" r="3" fill="#333" />
                                    <circle cx="35%" cy="80%" r="3" fill="#333" />
                                  </svg>
                                  
                                  <div className="absolute bottom-2 right-2 flex gap-1">
                                    <button className="p-1 rounded-full bg-gray-100">
                                      <svg className="w-3 h-3 sm:w-4 sm:h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
                                      </svg>
                                    </button>
                                    <button className="p-1 rounded-full bg-gray-100">
                                      <svg className="w-3 h-3 sm:w-4 sm:h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
                                      </svg>
                                    </button>
                                  </div>
                                </div>
                              </motion.div>
                            )}
                          </AnimatePresence>
                        </div>

                        {/* Active recall flashcard preview */}
                        <div className="mt-4 sm:mt-6 relative">
                          <motion.div 
                            className="perspective-1000 w-full"
                            whileHover={{ y: -5, boxShadow: "0 4px 6px rgba(0, 0, 0, 0.1)" }}
                          >
                            {/* Card container with 3D perspective */}
                            <motion.div 
                              className="relative w-full h-[110px] sm:h-[140px] preserve-3d transition-all duration-500"
                              animate={{ rotateY: isFlipped ? 180 : 0 }}
                              style={{ transformStyle: "preserve-3d" }}
                            >
                              {/* Front of card (Question) */}
                              <div 
                                className="absolute w-full h-full backface-hidden rounded-lg border border-gray-200 bg-secondary-50 p-3 sm:p-4"
                                style={{ 
                                  WebkitBackfaceVisibility: "hidden",
                                  backfaceVisibility: "hidden" 
                                }}
                              >
                                <div className="flex justify-between items-center mb-1 sm:mb-2">
                                  <div className="text-xs font-medium text-secondary-600">Flashcard</div>
                                  <div className="text-xs text-gray-500">{currentCard + 1} of {flashcards.length}</div>
                                </div>
                                <div className="text-center p-2 sm:p-3 font-medium min-h-[30px] sm:min-h-[40px] flex items-center justify-center text-sm sm:text-base">
                                  {flashcards[currentCard].question}
                                </div>
                                <div className="mt-1 sm:mt-2 flex justify-center">
                                  <motion.button 
                                    className="px-2 sm:px-3 py-1 bg-secondary-600   rounded text-xs"
                                    whileHover={{ scale: 1.05 }}
                                    whileTap={{ scale: 0.95 }}
                                    onClick={() => setIsFlipped(true)}
                                  >
                                    Reveal Answer
                                  </motion.button>
                                </div>
                              </div>
                              
                              {/* Back of card (Answer) */}
                              <div 
                                className="absolute w-full h-full backface-hidden rounded-lg border border-gray-200 bg-primary-50 p-3 sm:p-4"
                                style={{ 
                                  WebkitBackfaceVisibility: "hidden",
                                  backfaceVisibility: "hidden",
                                  transform: "rotateY(180deg)" 
                                }}
                              >
                                <div className="flex justify-between items-center mb-1 sm:mb-2">
                                  <div className="text-xs font-medium text-primary-600">Answer</div>
                                  <div className="text-xs text-gray-500">{currentCard + 1} of {flashcards.length}</div>
                                </div>
                                <div className="text-center p-2 sm:p-3 font-bold text-lg sm:text-xl min-h-[30px] sm:min-h-[40px] flex items-center justify-center text-primary-700">
                                  {flashcards[currentCard].answer}
                                </div>
                                <div className="mt-1 sm:mt-2 flex justify-center">
                                  <motion.button 
                                    className="px-2 sm:px-3 py-1 bg-primary-600   rounded text-xs"
                                    whileHover={{ scale: 1.05 }}
                                    whileTap={{ scale: 0.95 }}
                                    onClick={() => setIsFlipped(false)}
                                  >
                                    Back to Question
                                  </motion.button>
                                </div>
                              </div>
                            </motion.div>
                          </motion.div>
                          
                          {/* Card navigation */}
                          <div className="flex justify-between mt-2 sm:mt-3 px-2">
                            <motion.button
                              className="text-xs text-gray-500 flex items-center gap-1 hover:text-secondary-600"
                              whileHover={{ scale: 1.05, x: -2 }}
                              whileTap={{ scale: 0.95 }}
                              onClick={() => navigateFlashcard('prev')}
                            >
                              <svg className="w-3 h-3 sm:w-4 sm:h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" />
                              </svg>
                              Previous
                            </motion.button>
                            
                            <motion.button
                              className="text-xs text-gray-500 flex items-center gap-1 hover:text-secondary-600"
                              whileHover={{ scale: 1.05, x: 2 }}
                              whileTap={{ scale: 0.95 }}
                              onClick={() => navigateFlashcard('next')}
                            >
                              Next
                              <svg className="w-3 h-3 sm:w-4 sm:h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
                              </svg>
                            </motion.button>
                          </div>
                        </div>

                        {/* Pomodoro mini-widget */}
                        <div className="mt-3 sm:mt-4 flex justify-between items-center border-t border-gray-200 pt-3 sm:pt-4">
                          <div className="flex items-center gap-1 sm:gap-2">
                            <RiFocus2Line className="text-primary-500 w-3 h-3 sm:w-4 sm:h-4" />
                            <span className="text-xs sm:text-sm font-medium text-gray-700">Study Session:</span>
                            <span className="text-xs sm:text-sm font-bold text-primary-600">18:45</span>
                          </div>
                          <div className="flex gap-1">
                            <motion.button 
                              className="p-1 rounded text-primary-600 hover:bg-primary-50"
                              whileHover={{ scale: 1.05 }}
                            >
                              <svg className="w-4 h-4 sm:w-5 sm:h-5" fill="currentColor" viewBox="0 0 20 20">
                                <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zM9.555 7.168A1 1 0 008 8v4a1 1 0 001.555.832l3-2a1 1 0 000-1.664l-3-2z" clipRule="evenodd" />
                              </svg>
                            </motion.button>
                            <motion.button 
                              className="p-1 rounded text-gray-500 hover:bg-gray-50"
                              whileHover={{ scale: 1.05 }}
                            >
                              <svg className="w-4 h-4 sm:w-5 sm:h-5" fill="currentColor" viewBox="0 0 20 20">
                                <path fillRule="evenodd" d="M18 10a8 8 0 11-16 0 8 8 0 0116 0zM7 8a1 1 0 012 0v4a1 1 0 11-2 0V8zm5-1a1 1 0 00-1 1v4a1 1 0 102 0V8a1 1 0 00-1-1z" clipRule="evenodd" />
                              </svg>
                            </motion.button>
                          </div>
                        </div>
                      </div>
                    </div>
                  </motion.div>
                  
                  {/* Floating element decorations that animate */}
                  <motion.div 
                    className="absolute -top-10 -right-10 w-20 h-20 rounded-lg bg-primary-200 opacity-70"
                    animate={{ 
                      y: [0, 15, 0],
                      rotate: [0, 10, 0]
                    }}
                    transition={{
                      duration: 6,
                      repeat: Infinity,
                      ease: "easeInOut"
                    }}
                  />
                  <motion.div 
                    className="absolute -bottom-5 -left-5 w-16 h-16 rounded-full bg-secondary-200 opacity-70"
                    animate={{ 
                      y: [0, -15, 0],
                      x: [0, 10, 0]
                    }}
                    transition={{
                      duration: 5,
                      repeat: Infinity,
                      ease: "easeInOut",
                      delay: 1
                    }}
                  />
                </div>
              </FadeInSection>
            </div>
          </div>
        </div>
      </section>
      
      {/* Active Recall Techniques Section (Moved to first position) */}
      <section id="methods" className="py-12 sm:py-16 md:py-20 px-4 md:px-0 bg-gray-50">
        <div className="container mx-auto">
          <div className="text-center mb-10 md:mb-16">
            <FadeInSection>
              <h2 className="text-2xl sm:text-3xl md:text-4xl font-bold mb-3 md:mb-4 text-gray-900">
                <span className="text-primary-600">Active Recall</span> Techniques
              </h2>
            </FadeInSection>
            <FadeInSection delay={0.1}>
              <p className="text-base sm:text-lg md:text-xl text-gray-700 max-w-2xl mx-auto">
                Leverage scientifically-proven techniques to optimize your learning and retention.
              </p>
            </FadeInSection>
          </div>
          
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4 sm:gap-6 mb-10 md:mb-16">
            <MethodCard
              icon={FaLightbulbOutline}
              title="Practice Questions"
              description="Generate smart questions based on your notes to test your understanding and identify knowledge gaps."
              delay={0.1}
            />
            
            <MethodCard
              icon={MdNotes}
              title="Flashcards"
              description="Create digital flashcards with spaced repetition scheduling to maximize memory retention."
              delay={0.2}
            />
            
            <MethodCard
              icon={RiFocus2Line}
              title="Time Spacing"
              description="Optimize your review schedule with scientifically-proven spacing intervals for better long-term memory."
              delay={0.3}
            />
          </div>
          
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6 md:gap-8">
            <FadeInSection direction="left">
              <div className="bg-gradient-to-r from-primary-50 to-secondary-50 rounded-2xl p-5 sm:p-6 md:p-8 border border-gray-200">
                <h3 className="text-xl sm:text-2xl font-bold mb-4 md:mb-6 text-gray-900">Expert-Crafted Study Routine</h3>
                <p className="text-gray-700 mb-4 sm:mb-6">
                  Our app features a professionally designed study schedule system created by educational experts to minimize your study time while maximizing retention and understanding.
                </p>
                
                {/* Routine visualization */}
                <div className="space-y-2 sm:space-y-3 mb-4">
                  {[
                    { time: "09:00 - 10:30", subject: "Mathematics", progress: "w-4/5" },
                    { time: "11:00 - 12:00", subject: "Science", progress: "w-3/5" },
                    { time: "13:30 - 15:00", subject: "History", progress: "w-2/3" }
                  ].map((item, i) => (
                    <motion.div 
                      key={i}
                      initial={{ opacity: 0, y: 20 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={{ delay: 0.3 + (i * 0.1) }}
                      className="flex items-center gap-2 sm:gap-4 bg-white rounded-lg p-2 sm:p-3 shadow-sm"
                    >
                      <div className="text-xs sm:text-sm font-medium text-gray-500 w-20 sm:w-28">
                        {item.time}
                      </div>
                      <div className="flex-1">
                        <div className="text-xs sm:text-sm font-medium text-gray-900 mb-1">
                          {item.subject}
                        </div>
                        <div className="h-1.5 sm:h-2 bg-gray-200 rounded-full overflow-hidden">
                          <motion.div 
                            className={`h-full bg-primary-500 ${item.progress}`}
                            initial={{ width: 0 }}
                            animate={{ width: item.progress }}
                            transition={{ duration: 1, delay: 0.5 + (i * 0.1) }}
                          ></motion.div>
                        </div>
                      </div>
                    </motion.div>
                  ))}
                </div>
              </div>
            </FadeInSection>
            
            <FadeInSection direction="right" delay={0.1}>
              <div className="bg-gradient-to-r from-accent-50 to-primary-50 rounded-2xl p-5 sm:p-6 md:p-8 border border-gray-200">
                <h3 className="text-xl sm:text-2xl font-bold mb-4 md:mb-6 text-gray-900">Pomodoro Technique</h3>
                <p className="text-gray-700 mb-4 sm:mb-6">
                  Boost productivity with timed focus sessions and structured breaks. Our enhanced Pomodoro timer adapts to your energy levels and concentration patterns.
                </p>
                
                {/* Pomodoro timer visualization */}
                <div className="flex justify-center mb-4 sm:mb-6">
                  <motion.div 
                    className="relative w-32 h-32 sm:w-40 sm:h-40 md:w-48 md:h-48"
                    initial={{ scale: 0.8, opacity: 0 }}
                    animate={{ scale: 1, opacity: 1 }}
                    transition={{ duration: 0.5, delay: 0.3 }}
                  >
                    <div className="absolute inset-0 rounded-full border-6 sm:border-8 border-gray-200"></div>
                    <motion.div 
                      className="absolute inset-0 rounded-full border-6 sm:border-8 border-transparent border-t-primary-500 border-r-primary-500"
                      animate={{ rotate: 360 }}
                      transition={{ duration: 60, repeat: Infinity, ease: "linear" }}
                    ></motion.div>
                    <div className="absolute inset-0 flex items-center justify-center">
                      <div className="text-xl sm:text-2xl md:text-3xl font-bold text-gray-900">25:00</div>
                    </div>
                  </motion.div>
                </div>
                
                <div className="flex justify-center gap-4">
                  <motion.button 
                    className="px-3 sm:px-5 py-1 sm:py-2 bg-primary-600 hover:bg-primary-700   rounded-lg transition-colors border border-primary-600 text-sm"
                    whileHover={{ scale: 1.05 }}
                    whileTap={{ scale: 0.95 }}
                  >
                    Start
                  </motion.button>
                  <motion.button 
                    className="px-3 sm:px-5 py-1 sm:py-2 bg-gray-200 hover:bg-gray-300 text-gray-700 rounded-lg transition-colors border border-gray-300 text-sm"
                    whileHover={{ scale: 1.05 }}
                    whileTap={{ scale: 0.95 }}
                  >
                    Reset
                  </motion.button>
                </div>
              </div>
            </FadeInSection>
          </div>
        </div>
      </section>
      
      {/* Note Taking Methods Section (Moved to second position) */}
      <section id="features" className="py-12 sm:py-16 md:py-20 px-4 md:px-0 bg-white relative">
        <div className="container mx-auto">
          <div className="text-center mb-10 md:mb-16">
            <FadeInSection>
              <h2 className="text-2xl sm:text-3xl md:text-4xl font-bold mb-3 md:mb-4 text-gray-900">
                <span className="text-primary-600">Powerful</span> Note Taking Methods
              </h2>
            </FadeInSection>
            <FadeInSection delay={0.1}>
              <p className="text-base sm:text-lg md:text-xl text-gray-700 max-w-2xl mx-auto">
                Capture and organize your thoughts in multiple formats to enhance learning and retention.
              </p>
            </FadeInSection>
          </div>
          
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 sm:gap-6 md:gap-8">
            <FeatureCard
              icon={MdNotes}
              title="Markdown Notes"
              description="Create beautifully formatted notes with Markdown syntax for quick and efficient documentation."
              delay={0.1}
              iconColor="bg-primary-600"
            />
            
            <FeatureCard
              icon={FaLaptop}
              title="Handwritten Notes"
              description="Take natural handwritten notes with our digital pen tool, just like writing on paper."
              delay={0.2}
              iconColor="bg-secondary-500"
            />
            
            <FeatureCard
              icon={RiFocus2Line}
              title="Audio Recording"
              description="Record lectures and discussions to reference later, with automatic transcription."
              delay={0.3}
              iconColor="bg-accent-500"
            />
            
            <FeatureCard
              icon={RiMindMap}
              title="Mind Mapping"
              description="Visualize connections between concepts with interactive and collaborative mind maps."
              delay={0.4}
              iconColor="bg-primary-700"
            />
          </div>
          
          {/* Feature Showcase - Interactive Demo */}
          <div className="mt-12 sm:mt-16 md:mt-24">
            <div className="bg-white rounded-2xl border border-gray-200 shadow-xl overflow-hidden">
              <div className="grid grid-cols-1 md:grid-cols-2 items-center">
                <FadeInSection direction="left">
                  <div className="p-6 sm:p-8 md:p-12">
                    <h3 className="text-xl sm:text-2xl md:text-3xl font-bold mb-3 sm:mb-4 text-gray-900">
                      Seamlessly Switch Between Methods
                    </h3>
                    <p className="text-gray-700 mb-4 sm:mb-6">
                      Your thoughts don't follow a single format, and neither should your notes. Easily switch between writing, typing, recording, and mind mapping in a single interface.
                    </p>
                    <ul className="space-y-2 sm:space-y-3">
                      {[
                        "All note formats in one unified workspace",
                        "Intelligent syncing across all your devices",
                        "AI-powered suggestions to improve your notes",
                        "Export in multiple formats (PDF, HTML, etc.)"
                      ].map((item, i) => (
                        <motion.li 
                          key={i}
                          initial={{ opacity: 0, x: -20 }}
                          animate={{ opacity: 1, x: 0 }}
                          transition={{ delay: 0.5 + (i * 0.1) }}
                          className="flex items-start"
                        >
                          <span className="flex-shrink-0 w-4 h-4 sm:w-5 sm:h-5 rounded-full bg-primary-500 flex items-center justify-center mr-2 sm:mr-3 mt-0.5">
                            <svg className="w-2 h-2 sm:w-3 sm:h-3  " fill="none" stroke="currentColor" viewBox="0 0 24 24">
                              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
                            </svg>
                          </span>
                          <span className="text-sm sm:text-base text-gray-700">{item}</span>
                        </motion.li>
                      ))}
                    </ul>
                  </div>
                </FadeInSection>
                
                <FadeInSection direction="right" delay={0.2}>
                  <div className="relative h-64 sm:h-80 md:h-96 bg-gradient-to-r from-primary-100 to-primary-50 p-4 sm:p-6">
                    {/* Note taking animation/mockup */}
                    <div className="absolute inset-4 sm:inset-6 bg-white rounded-lg shadow-lg overflow-hidden">
                      <div className="p-3 sm:p-4 border-b border-gray-200 flex items-center gap-2 sm:gap-4">
                        <div className="w-6 h-6 sm:w-8 sm:h-8 rounded-full bg-primary-100 flex items-center justify-center text-primary-600">
                          <MdNotes className="w-3 h-3 sm:w-4 sm:h-4" />
                        </div>
                        <div className="w-6 h-6 sm:w-8 sm:h-8 rounded-full bg-secondary-100 flex items-center justify-center text-secondary-600">
                          <FaLaptop className="w-3 h-3 sm:w-4 sm:h-4" />
                        </div>
                        <div className="w-6 h-6 sm:w-8 sm:h-8 rounded-full bg-accent-100 flex items-center justify-center text-accent-600">
                          <RiFocus2Line className="w-3 h-3 sm:w-4 sm:h-4" />
                        </div>
                        <div className="w-6 h-6 sm:w-8 sm:h-8 rounded-full bg-primary-200 flex items-center justify-center text-primary-700">
                          <RiMindMap className="w-3 h-3 sm:w-4 sm:h-4" />
                        </div>
                      </div>
                      <div className="p-4 sm:p-6">
                        <div className="h-4 sm:h-6 w-1/2 bg-gray-200 rounded mb-3 sm:mb-4"></div>
                        <div className="space-y-2">
                          <div className="h-3 sm:h-4 bg-gray-200 rounded"></div>
                          <div className="h-3 sm:h-4 bg-gray-200 rounded"></div>
                          <div className="h-3 sm:h-4 w-4/5 bg-gray-200 rounded"></div>
                        </div>
                        
                        <div className="mt-4 sm:mt-8 grid grid-cols-3 gap-2 sm:gap-3">
                          <div className="col-span-2 h-24 sm:h-32 bg-gray-200 rounded"></div>
                          <div className="h-24 sm:h-32 bg-gray-200 rounded"></div>
                        </div>
                      </div>
                    </div>
                    
                    {/* Animated typing cursor */}
                    <motion.div 
                      className="absolute top-20 sm:top-28 left-16 sm:left-24 w-1 sm:w-2 h-3 sm:h-5 bg-primary-500"
                      animate={{ 
                        opacity: [1, 0, 1], 
                        transition: { 
                          repeat: Infinity, 
                          duration: 1 
                        } 
                      }}
                    />
                  </div>
                </FadeInSection>
              </div>
            </div>
          </div>
        </div>
      </section>
      
      {/* Call to Action */}
      <section className="py-12 sm:py-16 md:py-20 px-4 md:px-0 bg-gradient-to-r from-primary-600 to-primary-800  ">
        <div className="container mx-auto text-center">
          <FadeInSection>
            <h2 className="text-2xl sm:text-3xl md:text-4xl font-bold mb-3 sm:mb-6">
              Ready to Modernize Your Learning?
            </h2>
          </FadeInSection>
          
          <FadeInSection delay={0.1}>
            <p className="text-base sm:text-lg md:text-xl opacity-90 max-w-2xl mx-auto mb-6 sm:mb-8">
              Join thousands of students who have transformed their study experience with Learnindoo.
            </p>
          </FadeInSection>
          
          <FadeInSection delay={0.2}>
            <Link 
              href="/login" 
              className="px-6 sm:px-8 py-3 bg-white text-primary-700 hover:bg-gray-100 rounded-full font-medium transition-all transform hover:scale-105 inline-block border-2 border-white"
            >
              Get Started for Free
            </Link>
          </FadeInSection>
        </div>
      </section>
      
      {/* Footer */}
      <footer className="py-8 sm:py-12 px-4 md:px-0 bg-gray-50">
        <div className="container mx-auto">
          <div className="flex flex-col md:flex-row justify-between items-center">
            <div className="mb-6 md:mb-0">
              <Link href="/" className="flex items-center gap-2 text-lg sm:text-xl font-bold text-primary-600">
                Learnindoo
              </Link>
              <p className="text-sm sm:text-base text-gray-600 mt-2">
                Modernizing the learning system
              </p>
            </div>
            
            <div className="flex flex-wrap justify-center gap-4 sm:gap-8">
              <a 
                href="#features" 
                onClick={(e) => handleSmoothScroll(e, 'features')}
                className="text-sm sm:text-base text-gray-600 hover:text-primary-600 transition-colors cursor-pointer"
              >
                Features
              </a>
              <a 
                href="#methods" 
                onClick={(e) => handleSmoothScroll(e, 'methods')}
                className="text-sm sm:text-base text-gray-600 hover:text-primary-600 transition-colors cursor-pointer"
              >
                Study Methods
              </a>
              <Link href="/login" className="text-sm sm:text-base text-gray-600 hover:text-primary-600 transition-colors">
                Log in
              </Link>
              <Link href="/login" className="text-sm sm:text-base text-gray-600 hover:text-primary-600 transition-colors">
                Sign up
              </Link>
            </div>
          </div>
          
          <div className="border-t border-gray-200 mt-6 sm:mt-8 pt-6 sm:pt-8 text-center text-gray-500 text-xs sm:text-sm">
            © {new Date().getFullYear()} Learnindoo. All rights reserved.
          </div>
        </div>
      </footer>
    </div>
  )
} 