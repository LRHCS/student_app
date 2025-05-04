'use client'

import { useState, useEffect } from 'react';
import { motion } from 'framer-motion';
import Link from 'next/link';
import Head from 'next/head';
import { useRouter } from 'next/navigation';
import { createClientComponentClient } from '@supabase/auth-helpers-nextjs';
import LandingHeader from '../LandingHeader';
import { 
  FiBookOpen, 
  FiCheckCircle, 
  FiCpu, 
  FiFileText, 
  FiLayers, 
  FiMic, 
  FiPenTool, 
  FiPlay, 
  FiShare2, 
  FiStar, 
  FiCalendar, // Added for blog date
  FiArrowRight, // Added for "Read More" link
  FiTwitter,
  FiInstagram,
  FiLinkedin
} from 'react-icons/fi';
import { FaTiktok } from 'react-icons/fa';
import { BiNetworkChart, BiCheckShield, BiFile } from 'react-icons/bi';
import { LuBrain, LuLightbulb } from 'react-icons/lu';
import { TbChartDots3, TbBulb } from 'react-icons/tb';
import Script from 'next/script';
import { format } from 'date-fns'; // Added for formatting date

// Blog Card Component (similar to blog/page.js, adapted for landing page)
const BlogCard = ({ post }) => {
  const excerpt = post.content.substring(0, 100) + '...';
  return (
    <Link 
      href={`/blog/${post.id}`} 
      className="block group bg-white rounded-xl shadow-lg hover:shadow-xl transition-shadow duration-300 overflow-hidden border border-gray-100 h-full flex flex-col"
    >
      {post.cover_img && (
        <div className="aspect-w-16 aspect-h-9 overflow-hidden">
          <img 
            src={post.cover_img}
            alt={`Cover image for ${post.title}`}
            className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
          />
        </div>
      )}
      <div className="p-5 flex flex-col flex-grow">
        <h3 className="text-lg font-bold text-gray-900 mb-2 group-hover:text-violet-600 transition-colors duration-200 line-clamp-2">
          {post.title}
        </h3>
        <p className="text-gray-600 mb-3 text-sm line-clamp-3 flex-grow">{excerpt}</p>
        <div className="flex justify-between items-center text-gray-400 text-xs mt-auto pt-3 border-t border-gray-100">
          <div className="flex items-center">
            <FiCalendar className="mr-1.5" />
            <span>{format(new Date(post.created_at), 'MMM dd, yyyy')}</span>
          </div>
          <span className="flex items-center text-violet-500 group-hover:text-violet-700">
            Read More
            <FiArrowRight className="ml-1 group-hover:translate-x-1 transition-transform" />
          </span>
        </div>
      </div>
    </Link>
  );
};

const LandingPage = () => {
  const router = useRouter();
  const supabase = createClientComponentClient();
  const [recentPosts, setRecentPosts] = useState([]);
  const [loadingPosts, setLoadingPosts] = useState(true);
  
  // Force light mode on the landing page
  useEffect(() => {
    // Remove any dark mode classes
    document.documentElement.classList.remove('dark');
    
    // Add darkreader attributes to explicitly disable it on landing page
    document.documentElement.setAttribute('data-darkreader-mode', 'off');
    document.documentElement.setAttribute('data-darkreader-scheme', 'light');
    
    // Clean up when component unmounts
    return () => {
      // Remove the attributes when leaving the landing page
      document.documentElement.removeAttribute('data-darkreader-mode');
      document.documentElement.removeAttribute('data-darkreader-scheme');
    };
  }, []);
  
  // Check if user is authenticated and redirect to dashboard if they are
  useEffect(() => {
    const checkSession = async () => {
      const { data: { session } } = await supabase.auth.getSession();
      if (session) {
        router.push('/dashboard');
      }
    };
    
    checkSession();
  }, [router, supabase]);
  
  // Fetch recent blog posts
  useEffect(() => {
    const fetchRecentPosts = async () => {
      setLoadingPosts(true);
      const { data, error } = await supabase
        .from('blogs')
        .select('*')
        .order('created_at', { ascending: false })
        .limit(3);

      if (error) {
        console.error('Error fetching recent posts:', error);
      } else {
        setRecentPosts(data || []);
      }
      setLoadingPosts(false);
    };

    fetchRecentPosts();
  }, [supabase]);
  
  // Animation variants
  const fadeIn = {
    initial: { opacity: 0, y: 20 },
    animate: { opacity: 1, y: 0, transition: { duration: 0.6 } }
  };

  const staggerChildren = {
    animate: {
      transition: {
        staggerChildren: 0.1
      }
    }
  };
  
  // Structured data for SEO
  const structuredData = {
    "@context": "https://schema.org",
    "@type": "WebApplication",
    "name": "Learnindoo - AI Study Tool for Student Productivity",
    "applicationCategory": "EducationalApplication",
    "operatingSystem": "Web",
    "offers": {
      "@type": "Offer",
      "price": "10.00",
      "priceCurrency": "USD",
      "priceValidUntil": "2025-12-31",
      "availability": "https://schema.org/InStock"
    },
    "description": "Boost your student productivity with Learnindoo—the all-in-one AI study tool that creates personalized flashcards, practice questions, mind maps, and study materials instantly. Save 5-10 hours weekly on study preparation while staying motivated with gamified learning features like achievements, streaks, and rewards.",
    "aggregateRating": {
      "@type": "AggregateRating",
      "ratingValue": "5",
      "reviewCount": "3",
      "bestRating": "5",
      "worstRating": "1"
    },
    "review": [
      {
        "@type": "Review",
        "reviewRating": {
          "@type": "Rating",
          "ratingValue": "5"
        },
        "author": {
          "@type": "Person",
          "name": "James Donovan"
        },
        "reviewBody": "This AI study tool completely transformed my productivity as a student. The gamified learning features kept me motivated and the personalized study materials helped me understand complex topics. My GPA improved by 0.8 points in one semester!"
      },
      {
        "@type": "Review",
        "reviewRating": {
          "@type": "Rating",
          "ratingValue": "5"
        },
        "author": {
          "@type": "Person",
          "name": "Aisha Lee"
        },
        "reviewBody": "Learnindoo's AI study tools and gamified learning features have dramatically increased my productivity. I used to spend hours creating study materials, but now the AI does it for me in minutes, saving me time for actual learning."
      },
      {
        "@type": "Review",
        "reviewRating": {
          "@type": "Rating",
          "ratingValue": "5"
        },
        "author": {
          "@type": "Person",
          "name": "Marcus Rodriguez"
        },
        "reviewBody": "As a student with ADHD, this gamified learning platform with AI study tools has been a game-changer for my productivity. The streaks and achievements keep me coming back every day."
      }
    ],
    "applicationSubCategory": "Student Productivity Tool",
    "featureList": "AI study tools, student productivity features, gamified learning experience, flashcards, practice questions, mind maps, productivity tracking",
    "screenshot": "https://learnindoo.com/screenshots/dashboard.png",
    "softwareVersion": "1.0",
    "keywords": "AI study tool, student productivity, gamified learning, flashcards, practice questions, mind maps",
    "provider": {
      "@type": "Organization",
      "name": "Learnindoo",
      "description": "Creators of AI study tools that boost student productivity through gamified learning",
      "logo": "https://learnindoo.com/logo.png",
      "sameAs": [
        "https://twitter.com/learnindoo",
        "https://www.facebook.com/learnindoo",
        "https://www.linkedin.com/company/learnindoo"
      ]
    }
  };

  // FAQ Schema for common questions
  const faqSchema = {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    "mainEntity": [
      {
        "@type": "Question",
        "name": "How does Learnindoo's AI study tool boost student productivity?",
        "acceptedAnswer": {
          "@type": "Answer",
          "text": "Learnindoo's AI study tool boosts student productivity by instantly creating personalized flashcards, practice questions, mind maps, and study materials based on your notes. This eliminates hours of manual preparation work, allowing you to focus on actual learning and retention."
        }
      },
      {
        "@type": "Question",
        "name": "What gamified learning features does Learnindoo offer?",
        "acceptedAnswer": {
          "@type": "Answer",
          "text": "Learnindoo incorporates gamified learning through achievements, daily streaks, points, rewards, study competitions, and progress tracking. These elements make studying more engaging and motivating, helping you maintain consistent study habits and achieve better academic results."
        }
      },
      {
        "@type": "Question",
        "name": "How much does the Learnindoo AI study tool cost?",
        "acceptedAnswer": {
          "@type": "Answer",
          "text": "Learnindoo's AI study tool for student productivity offers both monthly ($10/month) and yearly ($100/year) subscription plans with a 14-day money-back guarantee, making it affordable for students seeking to boost their academic performance."
        }
      },
      {
        "@type": "Question",
        "name": "What types of study materials can Learnindoo's AI create?",
        "acceptedAnswer": {
          "@type": "Answer",
          "text": "Learnindoo's AI study tool automatically generates flashcards, practice questions, quizzes, mind maps, summaries, and study guides from your notes or learning materials, saving you hours of preparation time and boosting your productivity."
        }
      },
      {
        "@type": "Question",
        "name": "How does gamified learning improve student productivity?",
        "acceptedAnswer": {
          "@type": "Answer",
          "text": "Gamified learning improves student productivity by making studying more engaging and rewarding. Learnindoo's achievements, streaks, and rewards create a sense of progress and accomplishment, which increases motivation, consistency, and ultimately leads to better academic results with less procrastination."
        }
      }
    ]
  };

  return (
    <>
      <Head>
        <title>AI Study Tool - Boost Student Productivity with Learnindoo's Gamified Learning Platform</title>
        <meta name="description" content="Transform your studying with Learnindoo's AI Study Tool that saves 5-10 hours weekly. Get instant flashcards, practice questions, and mind maps while staying motivated with gamified learning features." />
        <meta name="keywords" content="AI study tool, student productivity, gamified learning, student app, AI learning, flashcards, mind maps, practice exams, productivity enhancement, active learning, study efficiency, gamified achievements, education app, learning platform, academic success" />
        
        {/* Preload critical content and fonts */}
        <link rel="preload" href="/fonts/inter.woff2" as="font" type="font/woff2" crossOrigin="anonymous" />
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
        <link rel="preload" as="style" href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700&display=swap" />
        <link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700&display=swap" media="print" onLoad="this.media='all'" />
        
        {/* Open Graph tags */}
        <meta property="og:title" content="AI Study Tool - Boost Student Productivity with Learnindoo" />
        <meta property="og:description" content="Transform your studying with Learnindoo's AI Study Tool that saves 5-10 hours weekly. Get instant flashcards, practice questions, and mind maps while staying motivated with gamified learning features." />
        <meta property="og:type" content="website" />
        <meta property="og:url" content="https://learnindoo.com" />
        <meta property="og:image" content="https://learnindoo.com/og-image.png" />
        <meta property="og:image:width" content="1200" />
        <meta property="og:image:height" content="630" />
        <meta property="og:site_name" content="Learnindoo" />
        <meta property="og:locale" content="en_US" />
        
        {/* Twitter Card tags */}
        <meta name="twitter:card" content="summary_large_image" />
        <meta name="twitter:title" content="AI Study Tool - Boost Student Productivity with Learnindoo" />
        <meta name="twitter:description" content="Transform your studying with Learnindoo's AI Study Tool that saves 5-10 hours weekly. Get instant flashcards, practice questions, and mind maps while staying motivated with gamified learning features." />
        <meta name="twitter:image" content="https://learnindoo.com/og-image.png" />
        <meta name="twitter:site" content="@learnindoo" />
        <meta name="twitter:creator" content="@learnindoo" />
        
        {/* Canonical link */}
        <link rel="canonical" href="https://learnindoo.com" />
        
        {/* Additional SEO tags */}
        <meta name="robots" content="index, follow, max-snippet:-1, max-image-preview:large, max-video-preview:-1" />
        <meta name="author" content="Learnindoo" />
        <meta name="viewport" content="width=device-width, initial-scale=1" />
      </Head>

      <Script id="schema-structured-data" type="application/ld+json">
        {JSON.stringify(structuredData)}
      </Script>
      
      <Script id="faq-schema" type="application/ld+json">
        {JSON.stringify(faqSchema)}
      </Script>
      
      <div className="text-black min-h-screen">
        <LandingHeader />
        
        {/* Hero Section */}
        <section className="relative pt-28 pb-20 md:pt-36 md:pb-32" aria-label="Hero section" id="hero">
          <div className="absolute inset-0 bg-gradient-to-br from-purple-50 to-white z-0"></div>
          <div className="container mx-auto px-4 relative z-10">
            <motion.div 
              className="flex flex-col items-center text-center max-w-6xl mx-auto"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              transition={{ duration: 0.3 }}
            >
              <motion.h1 
                className="text-4xl md:text-6xl font-bold mb-6 bg-clip-text text-transparent bg-gradient-to-r from-black to-violet-600"
                initial={{ y: -20, opacity: 0 }}
                animate={{ y: 0, opacity: 1 }}
                transition={{ duration: 0.3 }}
              >
                Boost Student Productivity with <span className="text-5xl md:text-8xl underline font-bold block decoration-violet-800">AI Study Tools</span>
              </motion.h1>
              
              <motion.p 
                className="text-xl md:text-2xl text-gray-700 mb-8 max-w-3xl"
                initial={{ y: 20, opacity: 0 }}
                animate={{ y: 0, opacity: 1 }}
                transition={{ duration: 0.3 }}
              >
                Learnindoo is your all-in-one AI study companion that creates personalized flashcards, practice questions, mind maps, and study materials instantly. Stay motivated with gamified learning features like achievements, streaks, and rewards.
              </motion.p>
              
              <motion.div 
                className="flex flex-col sm:flex-row gap-4 mb-12"
                initial={{ y: 20, opacity: 0 }}
                animate={{ y: 0, opacity: 1 }}
                transition={{ delay: 0.6, duration: 0.6 }}
              >
                <Link href="/login" className="bg-violet-600 hover:bg-violet-700 text-white px-8 py-4 rounded-full font-bold text-lg transition-all transform hover:scale-105 shadow-lg flex items-center justify-center group" role="button" aria-label="Get started free">
                  <span>Get Started Free</span>
                  <svg className="ml-2 w-5 h-5 group-hover:translate-x-1 transition-transform" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M14 5l7 7m0 0l-7 7m7-7H3" />
                  </svg>             
                </Link>
                <Link href="#features" className="border-2 border-violet-600 text-violet-600 hover:bg-violet-50 px-8 py-4 rounded-full font-bold text-lg transition-all flex items-center justify-center" role="button" aria-label="See how it works">
                  <span>See How It Works</span>
                  <FiPlay className="ml-2 group-hover:ml-3 transition-all" />
                </Link>
              </motion.div>
              
              <div className="flex items-center justify-center mb-8 text-gray-600">
                <FiCheckCircle className="text-green-500 mr-2" />
                <span className="text-sm">Join 5,000+ students saving 5+ hours weekly</span>
              </div>

              <motion.div 
                className="grid grid-cols-1 md:grid-cols-4 gap-8 mx-auto w-full max-w-6xl"
                initial={{ y: 30, opacity: 0 }}
                animate={{ y: 0, opacity: 1 }}
                transition={{ delay: 0.8, duration: 0.6 }}
              >
                <Link href="#features" className="block group">
                  <div className="shadow-xl hover:shadow-violet-300 bg-white p-6 rounded-2xl shadow-md border border-gray-100 h-full transition-all duration-300 hover:shadow-lg hover:border-primary-300 hover:scale-105 cursor-pointer group-hover:bg-primary-50">
                    <div className="flex items-center mb-3">
                      <FiStar className="text-primary-600 text-xl mr-2 transition-all duration-300 group-hover:text-primary-700 group-hover:scale-110" />
                      <h3 className="font-semibold text-lg group-hover:text-primary-700">AI Study Tool</h3>
                    </div>
                    <p className="text-gray-600 group-hover:text-primary-900">Create personalized study materials instantly with advanced AI</p>
                  </div>
                </Link>
                
                <Link href="#ai-assistant" className="block group">
                  <div className="shadow-xl hover:shadow-violet-300 bg-white p-6 rounded-2xl shadow-md border border-gray-100 h-full transition-all duration-300 hover:shadow-lg hover:border-primary-300 hover:scale-105 cursor-pointer group-hover:bg-primary-50">
                    <div className="flex items-center mb-3">
                      <LuBrain className="text-primary-600 text-xl mr-2 transition-all duration-300 group-hover:text-primary-700 group-hover:scale-110" />
                      <h3 className="font-semibold text-lg group-hover:text-primary-700">Student Productivity</h3>
                    </div>
                    <p className="text-gray-600 group-hover:text-primary-900">Boost your academic performance with efficient study tools</p>
                  </div>
                </Link>
                
                <Link href="#features" className="block group">
                  <div className="shadow-xl hover:shadow-violet-300 bg-white p-6 rounded-2xl shadow-md border border-gray-100 h-full transition-all duration-300 hover:shadow-lg hover:border-primary-300 hover:scale-105 cursor-pointer group-hover:bg-primary-50">
                    <div className="flex items-center mb-3">
                      <BiCheckShield className="text-primary-600 text-xl mr-2 transition-all duration-300 group-hover:text-primary-700 group-hover:scale-110" />
                      <h3 className="font-semibold text-lg group-hover:text-primary-700">Gamified Learning</h3>
                    </div>
                    <p className="text-gray-600 group-hover:text-primary-900">Stay motivated with achievements, streaks, and rewards</p>
                  </div>
                </Link>
                
                <Link href="#gamification" className="block group">
                  <div className="shadow-xl hover:shadow-yellow-200 bg-white p-6 rounded-2xl shadow-md border border-gray-100 h-full transition-all duration-300 hover:shadow-lg hover:border-yellow-300 hover:scale-105 cursor-pointer group-hover:bg-yellow-50">
                    <div className="flex items-center mb-3">
                      <FiStar className="text-yellow-500 text-xl mr-2 transition-all duration-300 group-hover:text-yellow-600 group-hover:scale-110" />
                      <h3 className="font-semibold text-lg group-hover:text-yellow-700">Gamification</h3>
                    </div>
                    <p className="text-gray-600 group-hover:text-yellow-900">Makes your learning more fun and engaging</p>
                  </div>
                </Link>
              </motion.div>
            </motion.div>
          </div>
        </section>

        {/* Problem Section */}
        <section className="py-20 bg-white overflow-hidden" aria-labelledby="problem-title" id="problem" style={{ contentVisibility: 'auto', containIntrinsicSize: '1000px' }}>
          <div className="container mx-auto px-4">
            <motion.div 
              className="max-w-4xl mx-auto text-center mb-24"
              variants={fadeIn}
              initial="initial"
              whileInView="animate"
              viewport={{ once: true }}
            >
              <h2 id="problem-title" className="text-3xl md:text-5xl font-bold mb-6 bg-clip-text text-transparent bg-gradient-to-r from-violet-500 to-violet-800">Student Productivity Challenges</h2>
              <p className="text-xl text-gray-700">
                Today's students struggle with inefficient study methods, lack of motivation, and juggling multiple disconnected apps.
                This wastes valuable time and energy that could be spent on actual learning and retention.
              </p>
            </motion.div>

            {/* Scroll Story */}
            <div className="max-w-6xl mx-auto relative">
              {/* Timeline Line */}
              <div className="absolute left-1/2 top-0 bottom-0 w-1 bg-gradient-to-b from-violet-300 via-violet-500 to-violet-700 transform -translate-x-1/2"></div>

              {/* Story Point 1 */}
              <motion.div 
                className="flex flex-col md:flex-row items-center mb-40 relative"
                initial={{ opacity: 0, y: 100 }}
                whileInView={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.8, delay: 0.1 }}
                viewport={{ once: true, margin: "-100px" }}
              >
                {/* Timeline Node */}
                <div className="absolute left-1/2 w-12 h-12 bg-violet-600 rounded-full transform -translate-x-1/2 z-20 hidden md:flex items-center justify-center">
                  <FiLayers className="text-white text-2xl" />
                </div>
                
                {/* Left Content - Visual */}
                <div className="w-full md:w-1/2 mb-8 md:mb-0 md:pr-12 md:text-right order-2 md:order-1">
                  <div className="bg-gray-100 p-6 rounded-2xl shadow-xl border border-gray-200 relative overflow-hidden">
                    <div className="absolute top-0 right-0 w-32 h-32 bg-violet-100 rounded-full opacity-40 transform translate-x-16 -translate-y-16"></div>
                    <h3 className="text-2xl font-bold mb-4 text-violet-700">The App Chaos</h3>
                    <div className="grid grid-cols-3 gap-4 mb-6">
                      <div className="bg-white p-4 rounded-lg flex flex-col items-center justify-center shadow-md">
                        <BiFile className="text-violet-600 text-3xl mb-2" />
                        <span className="text-sm text-gray-700">Notes</span>
                      </div>
                      <div className="bg-white p-4 rounded-lg flex flex-col items-center justify-center shadow-md">
                        <FiCheckCircle className="text-violet-600 text-3xl mb-2" />
                        <span className="text-sm text-gray-700">Tasks</span>
                      </div>
                      <div className="bg-white p-4 rounded-lg flex flex-col items-center justify-center shadow-md">
                        <BiNetworkChart className="text-violet-600 text-3xl mb-2" />
                        <span className="text-sm text-gray-700">Mind Maps</span>
                      </div>
                    </div>
                    <p className="text-gray-600 italic text-sm">It feels like running between different apps constantly...</p>
                  </div>
                </div>
                
                {/* Right Content - Text */}
                <div className="w-full md:w-1/2 md:pl-12 order-1 md:order-2 z-10">
                  <div className="md:hidden flex items-center justify-center mb-6">
                    <div className="w-12 h-12 bg-violet-600 rounded-full flex items-center justify-center">
                      <FiLayers className="text-white text-2xl" />
                    </div>
                  </div>
                  <h3 className="text-2xl font-bold mb-4 text-gray-900">App Overload</h3>
                  <p className="text-gray-700 mb-4">Switching between multiple apps creates cognitive load and wastes valuable study time. Each app requires:</p>
                  <ul className="space-y-2 mb-6">
                    <li className="flex items-start">
                      <FiCheckCircle className="text-violet-600 text-xl mt-1 mr-3 flex-shrink-0" />
                      <span className="text-gray-700">Different login credentials</span>
                    </li>
                    <li className="flex items-start">
                      <FiCheckCircle className="text-violet-600 text-xl mt-1 mr-3 flex-shrink-0" />
                      <span className="text-gray-700">Different user interfaces to learn</span>
                    </li>
                    <li className="flex items-start">
                      <FiCheckCircle className="text-violet-600 text-xl mt-1 mr-3 flex-shrink-0" />
                      <span className="text-gray-700">Context switching that breaks focus</span>
                    </li>
                  </ul>
                  <div className="p-4 bg-gray-900 rounded-lg">
                    <p className="text-white italic">
                      "I used to spend nearly 40% of my study time just organizing between apps and platforms."
                    </p>
                    <p className="text-gray-300 mt-2">— Sarah, Medical Student</p>
                  </div>
                </div>
              </motion.div>
              
              {/* Story Point 2 */}
              <motion.div 
                className="flex flex-col md:flex-row items-center mb-40 relative"
                initial={{ opacity: 0, y: 100 }}
                whileInView={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.8, delay: 0.1 }}
                viewport={{ once: true, margin: "-100px" }}
              >
                {/* Timeline Node */}
                <div className="absolute left-1/2 w-12 h-12 bg-violet-600 rounded-full transform -translate-x-1/2 z-10 hidden md:flex items-center justify-center">
                  <FiShare2 className="text-white text-2xl" />
                </div>
                
                {/* Left Content - Text */}
                <div className="w-full md:w-1/2 mb-8 md:mb-0 md:pr-12 md:text-right">
                  <div className="md:hidden flex items-center justify-center mb-6">
                    <div className="w-12 h-12 bg-violet-600 rounded-full flex items-center justify-center">
                      <FiShare2 className="text-white text-2xl" />
                    </div>
                  </div>
                  <h3 className="text-2xl font-bold mb-4 text-gray-900">Disconnected Data</h3>
                  <p className="text-gray-700 mb-4">Your learning materials are trapped in silos, making it difficult to connect ideas and see the big picture:</p>
                  <ul className="space-y-2 mb-6 md:ml-auto md:mr-0">
                    <li className="flex items-start md:justify-end">
                      <span className="md:order-2 text-gray-700">Notes isolated from task management</span>
                      <FiCheckCircle className="text-violet-600 text-xl mt-1 md:ml-3 mr-3 md:mr-0 flex-shrink-0 md:order-1" />
                    </li>
                    <li className="flex items-start md:justify-end">
                      <span className="md:order-2 text-gray-700">Flashcards disconnected from your notes</span>
                      <FiCheckCircle className="text-violet-600 text-xl mt-1 md:ml-3 mr-3 md:mr-0 flex-shrink-0 md:order-1" />
                    </li>
                    <li className="flex items-start md:justify-end">
                      <span className="md:order-2 text-gray-700">No automatic connections between related concepts</span>
                      <FiCheckCircle className="text-violet-600 text-xl mt-1 md:ml-3 mr-3 md:mr-0 flex-shrink-0 md:order-1" />
                    </li>
                  </ul>
                  <div className="p-4 bg-gray-900 rounded-lg">
                    <p className="text-white italic">
                      "I'd take notes in one app but couldn't easily turn them into flashcards or practice questions."
                    </p>
                    <p className="text-gray-300 mt-2">— Jason, Computer Science Major</p>
                  </div>
                </div>
                
                {/* Right Content - Visual */}
                <div className="w-full md:w-1/2 md:pl-12">
                  <div className="bg-gray-100 p-6 rounded-2xl shadow-xl border border-gray-200 relative overflow-hidden">
                    <div className="absolute top-0 right-0 w-32 h-32 bg-violet-100 rounded-full opacity-40 transform translate-x-16 -translate-y-16"></div>
                    <h3 className="text-2xl font-bold mb-4 text-violet-700">The Data Disconnect</h3>
                    <div className="relative h-48 mb-4">
                      {/* Visual representation of disconnected data */}
                      <div className="absolute top-1/4 left-1/4 w-20 h-20 bg-white rounded-lg flex items-center justify-center shadow-lg">
                        <FiFileText className="text-violet-600 text-3xl" />
                      </div>
                      <div className="absolute top-1/2 right-1/4 w-20 h-20 bg-white rounded-lg flex items-center justify-center shadow-lg">
                        <FiBookOpen className="text-violet-600 text-3xl" />
                      </div>
                      <div className="absolute bottom-1/4 left-1/3 w-20 h-20 bg-white rounded-lg flex items-center justify-center shadow-lg">
                        <BiNetworkChart className="text-violet-600 text-3xl" />
                      </div>
                      {/* Dotted lines showing disconnection */}
                    </div>
                    <p className="text-gray-600 italic text-sm">Islands of information with no bridges between them...</p>
                  </div>
                </div>
              </motion.div>
              
              {/* Story Point 3 */}
              <motion.div 
                className="flex flex-col md:flex-row items-center mb-24 relative"
                initial={{ opacity: 0, y: 100 }}
                whileInView={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.8, delay: 0.1 }}
                viewport={{ once: true, margin: "-100px" }}
              >
                {/* Timeline Node */}
                <div className="absolute left-1/2 w-12 h-12 bg-violet-600 rounded-full transform -translate-x-1/2 z-10 hidden md:flex items-center justify-center">
                  <TbBulb className="text-white text-2xl" />
                </div>
                
                {/* Left Content - Visual */}
                <div className="w-full md:w-1/2 mb-8 md:mb-0 md:pr-12 md:text-right order-2 md:order-1">
                  <div className="bg-gray-100 p-6 rounded-2xl shadow-xl border border-gray-200 relative overflow-hidden">
                    <div className="absolute top-0 right-0 w-32 h-32 bg-violet-100 rounded-full opacity-40 transform translate-x-16 -translate-y-16"></div>
                    <h3 className="text-2xl font-bold mb-4 text-violet-700">Missing Intelligence</h3>
                    <div className="relative h-48 mb-4 flex items-center justify-center">
                      <div className="w-32 h-32 bg-white rounded-full flex items-center justify-center mb-4 relative shadow-lg">
                        <LuBrain className="text-violet-600 text-5xl" />
                        <div className="absolute -top-2 -right-2 w-8 h-8 bg-gray-800 rounded-full flex items-center justify-center shadow-md">
                          <div className="text-white font-bold text-sm">✕</div>
                        </div>
                      </div>

                    </div>
                    <p className="text-gray-600 italic text-sm">Traditional apps don't learn from your study patterns...</p>
                  </div>
                </div>
                
                {/* Right Content - Text */}
                <div className="w-full md:w-1/2 md:pl-12 order-1 md:order-2">
                  <div className="md:hidden flex items-center justify-center mb-6">
                    <div className="w-12 h-12 bg-violet-600 rounded-full flex items-center justify-center">
                      <TbBulb className="text-white text-2xl" />
                    </div>
                  </div>
                  <h3 className="text-2xl font-bold mb-4 text-gray-900">No AI Assistance</h3>
                  <p className="text-gray-700 mb-4">Most study apps don't leverage AI to enhance your learning experience, leaving you to:</p>
                  <ul className="space-y-2 mb-6">
                    <li className="flex items-start">
                      <FiCheckCircle className="text-violet-600 text-xl mt-1 mr-3 flex-shrink-0" />
                      <span className="text-gray-700">Manually create summaries and study guides</span>
                    </li>
                    <li className="flex items-start">
                      <FiCheckCircle className="text-violet-600 text-xl mt-1 mr-3 flex-shrink-0" />
                      <span className="text-gray-700">Spend hours creating your own practice questions</span>
                    </li>
                    <li className="flex items-start">
                      <FiCheckCircle className="text-violet-600 text-xl mt-1 mr-3 flex-shrink-0" />
                      <span className="text-gray-700">Miss personalized insights about your learning patterns</span>
                    </li>
                  </ul>
                  <div className="p-4 bg-gray-900 rounded-lg">
                    <p className="text-white italic">
                      "I wish my apps could analyze my notes and automatically create flashcards and practice tests."
                    </p>
                    <p className="text-gray-300 mt-2">— Maya, Law Student</p>
                  </div>
                </div>
              </motion.div>
            </div>

            <motion.div 
              className="text-center mt-16"
              variants={fadeIn}
              initial="initial"
              whileInView="animate"
              viewport={{ once: true }}
            >
              <h3 className="text-2xl md:text-3xl font-bold mb-8 text-gray-900">There's a better way to learn</h3>
              <Link href="/login" className="bg-gradient-to-r from-violet-600 to-purple-600 text-white px-8 py-4 rounded-full font-bold text-lg transition-all inline-block transform hover:scale-105 shadow-lg group relative overflow-hidden">
                <span className="relative z-10 flex items-center justify-center">
                  Transform Your Study Habits
                  <svg className="ml-2 w-5 h-5 group-hover:translate-x-1 transition-transform" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M14 5l7 7m0 0l-7 7m7-7H3" />
                  </svg>
                </span>
                <div className="absolute inset-0 bg-gradient-to-r from-purple-600 to-violet-600 opacity-0 group-hover:opacity-100 transition-opacity duration-300"></div>
              </Link>
              <div className="mt-4 text-sm text-gray-600 flex items-center justify-center">
                <FiCheckCircle className="text-green-500 mr-2" />
                <span>Students save 5+ hours weekly on average</span>
              </div>
            </motion.div>
          </div>
        </section>

        {/* Features Section */}
        <section id="features" className="py-20" aria-labelledby="features-title">
          <div className="container mx-auto px-4">
            <div className="max-w-4xl mx-auto text-center mb-16">
              <h2 id="features-title" className="text-3xl md:text-4xl font-bold mb-6">Boost Your Productivity with AI and Gamification</h2>
              <p className="text-xl text-gray-700 font-display max-w-3xl mx-auto" style={{ fontDisplay: 'swap' }}>
                Our comprehensive platform combines advanced AI study tools with gamified learning features 
                to dramatically increase your productivity and academic success.
              </p>
            </div>

            {/* Now use motion for the elements below the fold */}
            <motion.div 
              className="max-w-5xl mx-auto mt-20 mb-16 bg-gradient-to-r from-violet-50 to-purple-50 p-8 rounded-2xl shadow-lg border border-violet-100"
              initial={{ opacity: 0.8 }}
              animate={{ opacity: 1 }}
              transition={{ duration: 0.3 }}
              whileInView="animate"
              viewport={{ once: true, amount: 0.1 }}
              style={{ contentVisibility: 'auto', containIntrinsicSize: '600px' }}
            >
              <div className="flex flex-col md:flex-row items-center gap-8">
                <div className="w-full md:w-1/3">
                  <div className="h-20 w-20 bg-violet-100 rounded-full flex items-center justify-center mb-6 mx-auto md:mx-0">
                    <LuLightbulb className="text-violet-600 text-4xl" />
                  </div>
                  <h3 className="text-2xl font-bold mb-4 text-center md:text-left">AI-Powered Study Tools</h3>
                </div>
                <div className="w-full md:w-2/3">
                  <p className="text-gray-700 mb-6">
                    Save hours of preparation time with our AI study tools that instantly create personalized learning materials. 
                    Boost your productivity by focusing on actual learning rather than creating study content.
                  </p>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div className="flex items-start bg-white p-4 rounded-lg">
                      <FiCheckCircle className="text-violet-600 text-xl mt-1 mr-3 flex-shrink-0" />
                      <span><strong>Instant Flashcards:</strong> AI-generated cards from your notes</span>
                    </div>
                    <div className="flex items-start bg-white p-4 rounded-lg">
                      <FiCheckCircle className="text-violet-600 text-xl mt-1 mr-3 flex-shrink-0" />
                      <span><strong>Smart Summaries:</strong> Concise overviews of complex topics</span>
                    </div>
                    <div className="flex items-start bg-white p-4 rounded-lg">
                      <FiCheckCircle className="text-violet-600 text-xl mt-1 mr-3 flex-shrink-0" />
                      <span><strong>Practice Questions:</strong> Custom quizzes based on your material</span>
                    </div>
                    <div className="flex items-start bg-white p-4 rounded-lg">
                      <FiCheckCircle className="text-violet-600 text-xl mt-1 mr-3 flex-shrink-0" />
                      <span><strong>AI Mind Maps:</strong> Visual connections between concepts</span>
                    </div>

                  </div>
                                      <div>
                    <Link href="/login" className="bg-violet-600 text-white hover:bg-violet-700 px-6 py-3 rounded-xl font-bold transition-all shadow-md flex items-center justify-center mt-4 group">
                      <span>Try AI Study Tools Free</span>
                      <svg className="ml-2 w-5 h-5 group-hover:translate-x-1 transition-transform" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M14 5l7 7m0 0l-7 7m7-7H3" />
                      </svg>
                    </Link>
                    </div>
                </div>
              </div>
            </motion.div>
             {/* Versatile Note-Taking Card */}
             <motion.div 
              className="max-w-5xl mx-auto mb-12 bg-gradient-to-r from-green-50 to-teal-50 p-8 rounded-2xl shadow-lg border border-green-100"
              initial={{ opacity: 0.8 }}
              animate={{ opacity: 1 }}
              transition={{ duration: 0.3 }}
              whileInView="animate"
              viewport={{ once: true, amount: 0.1 }}
              style={{ contentVisibility: 'auto', containIntrinsicSize: '600px' }}
            >
              <div className="flex flex-col md:flex-row items-center gap-8">
                <div className="w-full md:w-1/3">
                  <div className="h-20 w-20 bg-primary-100 rounded-full flex items-center justify-center mb-6 mx-auto md:mx-0">
                    <FiFileText className="text-primary-600 text-4xl" />
                  </div>
                  <h3 className="text-2xl font-bold mb-4 text-center md:text-left">Boost Student Productivity</h3>
                </div>
                <div className="w-full md:w-2/3">
                  <p className="text-gray-700 mb-6">
                    Transform the way you study with tools designed specifically to enhance your productivity as a student.
                    Stop wasting time and energy on inefficient study methods.
                  </p>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div className="bg-white p-4 rounded-xl shadow-sm border border-gray-100 flex items-start">
                      <FiPenTool className="text-primary-600 text-xl mt-1 mr-3 flex-shrink-0" />
                      <div>
                        <h4 className="font-bold mb-1">Time-Saving Organization</h4>
                        <p className="text-gray-600 text-sm">Efficient PARA system keeps everything in one place</p>
                      </div>
                    </div>
                    <div className="bg-white p-4 rounded-xl shadow-sm border border-gray-100 flex items-start">
                      <FiMic className="text-primary-600 text-xl mt-1 mr-3 flex-shrink-0" />
                      <div>
                        <h4 className="font-bold mb-1">Focus Enhancers</h4>
                        <p className="text-gray-600 text-sm">Tools to maintain concentration during study sessions</p>
                      </div>
                    </div>
                    <div className="bg-white p-4 rounded-xl shadow-sm border border-gray-100 flex items-start">
                      <BiNetworkChart className="text-primary-600 text-xl mt-1 mr-3 flex-shrink-0" />
                      <div>
                        <h4 className="font-bold mb-1">Progress Tracking</h4>
                        <p className="text-gray-600 text-sm">Monitor your improvement and identify weak areas</p>
                      </div>
                    </div>
                    <div className="bg-white p-4 rounded-xl shadow-sm border border-gray-100 flex items-start">
                      <BiFile className="text-primary-600 text-xl mt-1 mr-3 flex-shrink-0" />
                      <div>
                        <h4 className="font-bold mb-1">Automated Scheduling</h4>
                        <p className="text-gray-600 text-sm">Optimal study plans based on your learning patterns</p>
                      </div>
                    </div>
                  </div>
                  <div className="mt-8">
                    <Link href="/login" className="bg-green-600 text-white hover:bg-green-700 px-6 py-3 rounded-xl font-bold transition-all shadow-md flex items-center justify-center group">
                      <span>Get Productivity Tools Free</span>
                      <svg className="ml-2 w-5 h-5 group-hover:translate-x-1 transition-transform" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M14 5l7 7m0 0l-7 7m7-7H3" />
                      </svg>
                    </Link>
                  </div>
                </div>
              </div>
            </motion.div>

            {/* PARA System Structure Card */}
            <motion.div 
              className="max-w-5xl mx-auto mb-12 bg-gradient-to-r from-blue-50 to-violet-50 p-8 rounded-2xl shadow-lg border border-blue-100"
              initial={{ opacity: 0.8 }}
              animate={{ opacity: 1 }}
              transition={{ duration: 0.3 }}
              whileInView="animate"
              viewport={{ once: true, amount: 0.1 }}
              style={{ contentVisibility: 'auto', containIntrinsicSize: '600px' }}
            >
              <div className="flex flex-col md:flex-row items-center gap-8">
                <div className="w-full md:w-1/3">
                  <div className="h-20 w-20 bg-primary-100 rounded-full flex items-center justify-center mb-6 mx-auto md:mx-0">
                    <FiLayers className="text-primary-600 text-4xl" />
                  </div>
                  <h3 className="text-2xl font-bold mb-4 text-center md:text-left">Gamified Learning</h3>
                </div>
                <div className="w-full md:w-2/3">
                  <p className="text-gray-700 mb-6">
                    Stay motivated and engaged with our gamified learning experience. Earn rewards, track streaks,
                    and unlock achievements as you progress through your studies.
                  </p>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 ">
                    <div className="flex items-start bg-white p-4 rounded-lg">
                      <FiCheckCircle className="text-primary-600 text-xl mt-1 mr-3 flex-shrink-0" />
                      <span ><strong>Achievement System:</strong> Unlock badges as you hit study milestones</span>
                    </div>
                    <div className="flex items-start bg-white p-4 rounded-lg">
                      <FiCheckCircle className="text-primary-600 text-xl mt-1 mr-3 flex-shrink-0" />
                      <span ><strong>Daily Streaks:</strong> Build consistency with streak tracking</span>
                    </div>
                    <div className="flex items-start bg-white p-4 rounded-lg">
                      <FiCheckCircle className="text-primary-600 text-xl mt-1 mr-3 flex-shrink-0" />
                      <span ><strong>Rewards:</strong> Earn points and unlock special features</span>
                    </div>
                    <div className="flex items-start bg-white p-4 rounded-lg">
                      <FiCheckCircle className="text-primary-600 text-xl mt-1 mr-3 flex-shrink-0" />
                      <span ><strong>Competitions:</strong> Challenge friends to study competitions</span>
                    </div>
                  </div>
                  <div className="mt-8">
                    <Link href="/login" className="bg-blue-600 text-white hover:bg-blue-700 px-6 py-3 rounded-xl font-bold transition-all shadow-md flex items-center justify-center group">
                      <span>Experience Gamified Learning</span>
                      <svg className="ml-2 w-5 h-5 group-hover:translate-x-1 transition-transform" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M14 5l7 7m0 0l-7 7m7-7H3" />
                      </svg>
                    </Link>
                  </div>
                </div>
              </div>
            </motion.div>

           
            
            
            
            <motion.div 
              className="text-center mt-12"
              initial={{ opacity: 0.8 }}
              animate={{ opacity: 1 }}
              transition={{ duration: 0.3 }}
              whileInView="animate"
              viewport={{ once: true }}
            >
              <Link href="/login" className="bg-gradient-to-r from-violet-600 to-purple-600 text-white hover:from-violet-700 hover:to-purple-700 px-8 py-4 rounded-full font-bold text-lg transition-all shadow-lg inline-block relative overflow-hidden group">
                <span className="relative z-10 flex items-center justify-center">
                  Start Organizing Today
                  <svg className="ml-2 w-5 h-5 group-hover:translate-x-1 transition-transform" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M14 5l7 7m0 0l-7 7m7-7H3" />
                  </svg>
                </span>
                <div className="absolute inset-0 bg-gradient-to-r from-purple-600 to-violet-600 opacity-0 group-hover:opacity-100 transition-opacity duration-300"></div>
              </Link>
              <div className="mt-4 text-sm text-gray-600 flex items-center justify-center">
                <FiCheckCircle className="text-green-500 mr-2" />
                <span>7-day free trial included</span>
              </div>
            </motion.div>
          </div>
        </section>

        {/* AI Features Section */}
        <section id="ai-assistant" className="py-20 bg-black text-white" aria-labelledby="ai-title" style={{ contentVisibility: 'auto', containIntrinsicSize: '800px' }}>
          <div className="container mx-auto px-4">
            <motion.div 
              className="max-w-4xl mx-auto text-center mb-16"
              variants={fadeIn}
              initial="initial"
              whileInView="animate"
              viewport={{ once: true }}
            >
              <h2 id="ai-title" className="text-3xl md:text-4xl font-bold mb-6">AI-Powered Tools That Boost Student Productivity</h2>
              <p className="text-xl">
                Our advanced AI study tools create personalized learning materials instantly,
                saving you hours of preparation time and dramatically increasing your productivity.
              </p>
            </motion.div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-12 max-w-5xl mx-auto">
              <motion.div 
                className="bg-gray-900 p-8 rounded-2xl border border-gray-800"
                variants={fadeIn}
                initial="initial"
                whileInView="animate"
                viewport={{ once: true }}
              >
                <div className="h-16 w-16 bg-primary-900 rounded-full flex items-center justify-center mb-6">
                  <FiFileText className="text-primary-300 text-3xl" />
                </div>
                <h3 className="text-2xl font-bold mb-4">AI-Generated Summaries</h3>
                <p className="mb-6">
                  Boost your productivity by instantly creating concise, personalized summaries
                  of your notes and readings, helping you grasp key concepts in a fraction of the time.
                </p>
                <div className="p-4 bg-gray-800 rounded-lg mb-6">
                  <p className="italic">
                    "I was struggling to keep up with all my pre-med courses until I found these AI study tools. The gamified features 
                    kept me motivated, and my productivity increased by 40%. My GPA improved by 0.8 points in one semester!"
                  </p>
                  <p className="text-gray-400 mt-2">— Emma, Biology Major</p>
                </div>
                <Link href="/login" className="text-primary-300 hover:text-primary-200 font-bold flex items-center">
                  Generate Your First Summary <FiPlay className="ml-2" />
                </Link>
              </motion.div>

              <motion.div 
                className="bg-gray-900 p-8 rounded-2xl border border-gray-800"
                variants={fadeIn}
                initial="initial"
                whileInView="animate"
                viewport={{ once: true }}
              >
                <div className="h-16 w-16 bg-primary-900 rounded-full flex items-center justify-center mb-6">
                  <FiCheckCircle className="text-primary-300 text-3xl" />
                </div>
                <h3 className="text-2xl font-bold mb-4">Personalized Practice Questions</h3>
                <p className="mb-6">
                  Transform any set of notes into customized practice questions with our AI study tool. 
                  Maximize your productivity by focusing on targeted review of key concepts.
                </p>
                <div className="p-4 bg-gray-800 rounded-lg mb-6">
                  <p className="italic">
                    "The AI study tools and productivity features are revolutionary. I used to spend hours creating study materials, 
                    but now the AI does it for me in minutes. The gamification makes learning enjoyable and keeps me coming back daily."
                  </p>
                  <p className="text-gray-400 mt-2">— Jack, Computer Science Student</p>
                </div>
                <Link href="/login" className="text-primary-300 hover:text-primary-200 font-bold flex items-center">
                  Create Practice Questions <FiPlay className="ml-2" />
                </Link>
              </motion.div>

              <motion.div 
                className="bg-gray-900 p-8 rounded-2xl border border-gray-800"
                variants={fadeIn}
                initial="initial"
                whileInView="animate"
                viewport={{ once: true }}
              >
                <div className="h-16 w-16 bg-primary-900 rounded-full flex items-center justify-center mb-6">
                  <FiBookOpen className="text-primary-300 text-3xl" />
                </div>
                <h3 className="text-2xl font-bold mb-4">Gamified Practice Exams</h3>
                <p className="mb-6">
                  Prepare for tests with confidence using our gamified practice exams. Earn points, track progress,
                  and stay motivated while our AI creates realistic exams tailored to your course material.
                </p>
                <div className="p-4 bg-gray-800 rounded-lg mb-6">
                  <p className="italic">
                    "The gamified practice exams kept me motivated to study regularly. The achievement system 
                    and daily streaks completely transformed my approach to test preparation."
                  </p>
                  <p className="text-gray-400 mt-2">— Sarah, Psychology Student</p>
                </div>
                <Link href="/login" className="text-primary-300 hover:text-primary-200 font-bold flex items-center">
                  Try Gamified Practice Exams <FiPlay className="ml-2" />
                </Link>
              </motion.div>

              <motion.div 
                className="bg-gray-900 p-8 rounded-2xl border border-gray-800"
                variants={fadeIn}
                initial="initial"
                whileInView="animate"
                viewport={{ once: true }}
              >
                <div className="h-16 w-16 bg-primary-900 rounded-full flex items-center justify-center mb-6">
                  <TbChartDots3 className="text-primary-300 text-3xl" />
                </div>
                <h3 className="text-2xl font-bold mb-4">Interactive AI Mind Maps</h3>
                <p className="mb-6">
                  Visualize complex topics easily with our interactive AI mind maps. Boost your productivity
                  by quickly grasping the relationships between concepts and identifying knowledge gaps.
                </p>
                <div className="p-4 bg-gray-800 rounded-lg mb-6">
                  <p className="italic">
                    "As a visual learner, the AI mind maps completely changed how I understand complex topics. 
                    The gamification elements made exploring connections between ideas actually fun."
                  </p>
                  <p className="text-gray-400 mt-2">— Miguel, Engineering Student</p>
                </div>
                <Link href="/login" className="text-primary-300 hover:text-primary-200 font-bold flex items-center">
                  Create Your First Mind Map <FiPlay className="ml-2" />
                </Link>
              </motion.div>
            </div>

            <motion.div 
              className="text-center mt-16"
              variants={fadeIn}
              initial="initial"
              whileInView="animate"
              viewport={{ once: true }}
            >
              <Link href="/login" className="bg-primary-600 hover:bg-primary-700 text-white px-8 py-4 rounded-full font-bold text-lg transition-all inline-block">
                Boost Your Productivity Today
              </Link>
            </motion.div>
          </div>
        </section>

        {/* Gamification Section */}
        <section id="gamification" className="py-20 bg-gradient-to-br from-yellow-50 to-white" aria-labelledby="gamification-title" style={{ contentVisibility: 'auto', containIntrinsicSize: '800px' }}>
          <div className="container mx-auto px-4">
            <motion.div 
              className="max-w-4xl mx-auto text-center mb-16"
              variants={fadeIn}
              initial="initial"
              whileInView="animate"
              viewport={{ once: true }}
            >
              <h2 id="gamification-title" className="text-3xl md:text-4xl font-bold mb-6">Gamified Learning Increases Student Productivity</h2>
              <p className="text-xl text-gray-700">
                Our AI study companion incorporates gamification elements to boost your motivation and productivity.
                Earn points, unlock achievements, and track your progress in a fun and rewarding way.
              </p>
            </motion.div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-12 max-w-5xl mx-auto">
              <motion.div 
                className="bg-white p-8 rounded-2xl shadow-md border border-gray-100"
                variants={fadeIn}
                initial="initial"
                whileInView="animate"
                viewport={{ once: true }}
              >
                <div className="h-16 w-16 bg-yellow-100 rounded-full flex items-center justify-center mb-6">
                  <FiStar className="text-yellow-500 text-3xl" />
                </div>
                <h3 className="text-2xl font-bold mb-4">Achievement System</h3>
                <p className="text-gray-700 mb-6">
                  Unlock achievements as you hit study milestones with our AI tools. Progress tracking
                  creates a sense of accomplishment and boosts your productivity through consistent study habits.
                </p>
                <Link href="/login" className="text-primary-600 hover:text-primary-700 font-bold flex items-center">
                  Start Earning Achievements <FiPlay className="ml-2" />
                </Link>
              </motion.div>

              <motion.div 
                className="bg-white p-8 rounded-2xl shadow-md border border-gray-100"
                variants={fadeIn}
                initial="initial"
                whileInView="animate"
                viewport={{ once: true }}
              >
                <div className="h-16 w-16 bg-yellow-100 rounded-full flex items-center justify-center mb-6">
                  <FiCheckCircle className="text-yellow-500 text-3xl" />
                </div>
                <h3 className="text-2xl font-bold mb-4">Productivity Streaks</h3>
                <p className="text-gray-700 mb-6">
                  Build productive study habits with daily streaks. Our AI study tool tracks your consistency,
                  providing visual progress metrics that motivate you to maintain your learning momentum.
                </p>
                <Link href="/login" className="text-primary-600 hover:text-primary-700 font-bold flex items-center">
                  Build Your Productivity Streak <FiPlay className="ml-2" />
                </Link>
              </motion.div>

              <motion.div 
                className="bg-white p-8 rounded-2xl shadow-md border border-gray-100"
                variants={fadeIn}
                initial="initial"
                whileInView="animate"
                viewport={{ once: true }}
              >
                <div className="h-16 w-16 bg-yellow-100 rounded-full flex items-center justify-center mb-6">
                  <FiShare2 className="text-yellow-500 text-3xl" />
                </div>
                <h3 className="text-2xl font-bold mb-4">Study Competitions</h3>
                <p className="text-gray-700 mb-6">
                  Boost productivity by challenging friends to study competitions with our AI tools. 
                  Friendly competition makes learning more engaging and creates accountability.
                </p>
                <Link href="/login" className="text-primary-600 hover:text-primary-700 font-bold flex items-center">
                  Join a Productivity Challenge <FiPlay className="ml-2" />
                </Link>
              </motion.div>
            </div>

            <motion.div 
              className="text-center mt-16"
              variants={fadeIn}
              initial="initial"
              whileInView="animate"
              viewport={{ once: true }}
            >
              <Link href="/login" className="bg-yellow-500 hover:bg-yellow-600 text-white px-8 py-4 rounded-full font-bold text-lg transition-all inline-block">
                Make Learning Productive and Fun
              </Link>
            </motion.div>
          </div>
        </section>

        {/* Pricing Section */}
        <section className="py-20 bg-gradient-to-br from-violet-50 to-white" id="pricing" aria-labelledby="pricing-title" style={{ contentVisibility: 'auto', containIntrinsicSize: '800px' }}>
          <div className="container mx-auto px-4">
            <motion.div 
              className="max-w-4xl mx-auto text-center mb-16"
              variants={fadeIn}
              initial="initial"
              whileInView="animate"
              viewport={{ once: true }}
            >
              <h2 id="pricing-title" className="text-3xl md:text-4xl font-bold mb-6">Boost Your Productivity Affordably</h2>
              <p className="text-xl text-gray-700">
                Invest in your academic success with our AI study tools and gamified learning features. No hidden fees, cancel anytime.
              </p>
            </motion.div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-8 max-w-4xl mx-auto">
              {/* Monthly Plan */}
              <motion.div 
                className="bg-white p-8 rounded-2xl shadow-lg border-2 border-gray-100 hover:border-violet-300 transition-all"
                variants={fadeIn}
                initial="initial"
                whileInView="animate"
                viewport={{ once: true }}
              >
                <div className="text-center mb-6">
                  <h3 className="text-2xl font-bold mb-2">Monthly Productivity</h3>
                  <div className="flex items-center justify-center">
                    <span className="text-4xl font-bold">$10</span>
                    <span className="text-gray-600 ml-2">/month</span>
                  </div>
                </div>
                <ul className="space-y-4 mb-8">
                  <li className="flex items-center">
                    <FiCheckCircle className="text-violet-600 text-xl mr-3 flex-shrink-0" />
                    <span>Full access to AI study tools</span>
                  </li>
                  <li className="flex items-center">
                    <FiCheckCircle className="text-violet-600 text-xl mr-3 flex-shrink-0" />
                    <span>Complete gamified learning features</span>
                  </li>
                  <li className="flex items-center">
                    <FiCheckCircle className="text-violet-600 text-xl mr-3 flex-shrink-0" />
                    <span>Productivity tracking and analytics</span>
                  </li>
                  <li className="flex items-center">
                    <FiCheckCircle className="text-violet-600 text-xl mr-3 flex-shrink-0" />
                    <span>Cancel anytime</span>
                  </li>
                </ul>
                <Link href="/login" className="block text-center bg-violet-600 hover:bg-violet-700 text-white px-6 py-3 rounded-full font-bold transition-all w-full shadow-lg relative overflow-hidden group" aria-label="Start monthly plan">
                  <span className="relative z-10 flex items-center justify-center">
                    Save 5+ Hours Weekly
                    <svg className="ml-2 w-5 h-5 group-hover:translate-x-1 transition-transform" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M14 5l7 7m0 0l-7 7m7-7H3" />
                    </svg>
                  </span>
                  <div className="absolute inset-0 bg-gradient-to-r from-violet-600 to-purple-600 opacity-0 group-hover:opacity-100 transition-opacity duration-300"></div>
                </Link>
                <p className="text-xs text-center text-gray-500 mt-2">14-day money-back guarantee</p>
              </motion.div>

              {/* Yearly Plan */}
              <motion.div 
                className="bg-white p-8 rounded-2xl shadow-lg border-2 border-violet-300 relative"
                variants={fadeIn}
                initial="initial"
                whileInView="animate"
                viewport={{ once: true }}
              >
                <div className="absolute -top-4 left-1/2 transform -translate-x-1/2">
                  <span className="bg-violet-600 text-white px-4 py-1 rounded-full text-sm font-bold">
                    Save $20
                  </span>
                </div>
                <div className="text-center mb-6">
                  <h3 className="text-2xl font-bold mb-2">Annual Productivity</h3>
                  <div className="flex items-center justify-center">
                    <span className="text-4xl font-bold">$100</span>
                    <span className="text-gray-600 ml-2">/year</span>
                  </div>
                  <p className="text-sm text-gray-600 mt-2">
                    <span className="line-through">$120</span> - Save 17%
                  </p>
                </div>
                <ul className="space-y-4 mb-8">
                  <li className="flex items-center">
                    <FiCheckCircle className="text-violet-600 text-xl mr-3 flex-shrink-0" />
                    <span>All AI study tools and features</span>
                  </li>
                  <li className="flex items-center">
                    <FiCheckCircle className="text-violet-600 text-xl mr-3 flex-shrink-0" />
                    <span>Enhanced productivity analytics</span>
                  </li>
                  <li className="flex items-center">
                    <FiCheckCircle className="text-violet-600 text-xl mr-3 flex-shrink-0" />
                    <span>Exclusive gamified achievements</span>
                  </li>
                  <li className="flex items-center">
                    <FiCheckCircle className="text-violet-600 text-xl mr-3 flex-shrink-0" />
                    <span>Lock in current price</span>
                  </li>
                </ul>
                <Link href="/login" className="block text-center bg-gradient-to-r from-violet-600 to-purple-600 text-white px-6 py-3 rounded-full font-bold transition-all w-full shadow-lg relative overflow-hidden group" aria-label="Start annual plan">
                  <span className="relative z-10 flex items-center justify-center">
                    Get Annual Discount
                    <svg className="ml-2 w-5 h-5 group-hover:translate-x-1 transition-transform" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M14 5l7 7m0 0l-7 7m7-7H3" />
                    </svg>
                  </span>
                  <div className="absolute inset-0 bg-gradient-to-r from-purple-600 to-violet-600 opacity-0 group-hover:opacity-100 transition-opacity duration-300"></div>
                </Link>
                <p className="text-xs text-center text-gray-500 mt-2">Only $8.33/month - billed annually</p>
              </motion.div>
            </div>

            <motion.div 
              className="max-w-2xl mx-auto mt-12 text-center"
              variants={fadeIn}
              initial="initial"
              whileInView="animate"
              viewport={{ once: true }}
            >
              <p className="text-gray-600">
                All plans include a 14-day money-back guarantee. No questions asked.
              </p>
            </motion.div>
          </div>
        </section>

        {/* CTA Section */}
        <section className="py-20 bg-primary-600" aria-labelledby="cta-title" style={{ contentVisibility: 'auto', containIntrinsicSize: '400px' }}>
          <div className="container mx-auto px-4">
            <motion.div 
              className="max-w-4xl mx-auto text-center"
              variants={fadeIn}
              initial="initial"
              whileInView="animate"
              viewport={{ once: true }}
            >
              <h2 id="cta-title" className="text-3xl md:text-4xl font-bold mb-6">Ready to Boost Your Student Productivity?</h2>
              <p className="text-xl mb-8">
                Join thousands of students who've improved their grades, reduced study time, and enhanced their learning 
                with our AI study tools and gamified learning features.
              </p>
              <div className="flex flex-col sm:flex-row gap-4 justify-center">
                <Link href="/login" className="bg-gradient-to-r from-violet-600 to-purple-600 text-white hover:from-violet-700 hover:to-purple-700 px-8 py-4 rounded-full font-bold text-lg transition-all shadow-lg flex items-center justify-center relative overflow-hidden group" role="button" aria-label="Start free trial">
                  <span className="relative z-10 flex items-center">
                    Start Your Free Trial
                    <svg className="ml-2 w-5 h-5 group-hover:translate-x-1 transition-transform" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M14 5l7 7m0 0l-7 7m7-7H3" />
                    </svg>
                  </span>
                  <div className="absolute -right-12 -top-12 w-24 h-24 bg-white/10 rounded-full"></div>
                </Link>
                <Link href="#features" className="bg-white hover:bg-gray-100 text-violet-600 px-8 py-4 rounded-full font-bold text-lg transition-all shadow-lg border border-violet-200 flex items-center justify-center" role="button" aria-label="Watch demo">
                  <span>Watch Demo</span>
                  <FiPlay className="ml-2" />
                </Link>
              </div>
              
              <div className="flex items-center justify-center mt-6 text-white/80">
                <FiCheckCircle className="text-green-400 mr-2" />
                <span className="text-sm text-black">No credit card required to start</span>
              </div>
            </motion.div>
          </div>
        </section>

        {/* Testimonials */}
        <section className="py-20 bg-gray-50" aria-labelledby="testimonials-title" id="testimonials" style={{ contentVisibility: 'auto', containIntrinsicSize: '800px' }}>
          <div className="container mx-auto px-4">
            <motion.div 
              className="max-w-4xl mx-auto text-center mb-16"
              variants={fadeIn}
              initial="initial"
              whileInView="animate"
              viewport={{ once: true }}
            >
              <h2 id="testimonials-title" className="text-3xl md:text-4xl font-bold mb-6">How Students Boosted Their Productivity</h2>
              <p className="text-xl text-gray-700">
                Our AI study tools and gamified learning features have helped thousands of students improve their grades and study efficiency.
              </p>
            </motion.div>

            <motion.div 
              className="grid grid-cols-1 md:grid-cols-3 gap-8 max-w-5xl mx-auto"
              variants={staggerChildren}
              initial="initial"
              whileInView="animate"
              viewport={{ once: true }}
            >
              <motion.div 
                className="bg-white p-8 rounded-2xl shadow-md"
                variants={fadeIn}
              >
                <div className="flex items-center mb-4">
                  {[...Array(5)].map((_, i) => (
                    <FiStar key={i} className="text-yellow-400 text-xl" />
                  ))}
                </div>
                <p className="text-gray-700 mb-6">
                  "I was struggling to keep up with all my pre-med courses until I found these AI study tools. The gamified features 
                  kept me motivated, and my productivity increased by 40%. My GPA improved by 0.8 points in one semester!"
                </p>
                <div className="flex items-center">
                  <div className="w-12 h-12 bg-primary-100 rounded-full flex items-center justify-center mr-4">
                    <span className="font-bold text-primary-600">JD</span>
                  </div>
                  <div>
                    <h4 className="font-bold">James Donovan</h4>
                    <p className="text-gray-600">Pre-Med Student</p>
                  </div>
                </div>
              </motion.div>

              <motion.div 
                className="bg-white p-8 rounded-2xl shadow-md"
                variants={fadeIn}
              >
                <div className="flex items-center mb-4">
                  {[...Array(5)].map((_, i) => (
                    <FiStar key={i} className="text-yellow-400 text-xl" />
                  ))}
                </div>
                <p className="text-gray-700 mb-6">
                  "The AI study tools and productivity features are revolutionary. I used to spend hours creating study materials, 
                  but now the AI does it for me in minutes. The gamification makes learning enjoyable and keeps me coming back daily."
                </p>
                <div className="flex items-center">
                  <div className="w-12 h-12 bg-primary-100 rounded-full flex items-center justify-center mr-4">
                    <span className="font-bold text-primary-600">AL</span>
                  </div>
                  <div>
                    <h4 className="font-bold">Aisha Lee</h4>
                    <p className="text-gray-600">Computer Science Major</p>
                  </div>
                </div>
              </motion.div>

              <motion.div 
                className="bg-white p-8 rounded-2xl shadow-md"
                variants={fadeIn}
              >
                <div className="flex items-center mb-4">
                  {[...Array(5)].map((_, i) => (
                    <FiStar key={i} className="text-yellow-400 text-xl" />
                  ))}
                </div>
                <p className="text-gray-700 mb-6">
                  "As a student with ADHD, the gamified learning aspects and AI study tools have dramatically improved my productivity.
                  The achievement system and productivity streaks keep me motivated and focused like nothing else has before."
                </p>
                <div className="flex items-center">
                  <div className="w-12 h-12 bg-primary-100 rounded-full flex items-center justify-center mr-4">
                    <span className="font-bold text-primary-600">MR</span>
                  </div>
                  <div>
                    <h4 className="font-bold">Marcus Rodriguez</h4>
                    <p className="text-gray-600">Liberal Arts Student</p>
                  </div>
                </div>
              </motion.div>
            </motion.div>

            <motion.div 
              className="text-center mt-16"
              variants={fadeIn}
              initial="initial"
              whileInView="animate"
              viewport={{ once: true }}
            >
              <Link href="/login" className="bg-violet-600 hover:bg-violet-700 text-white px-8 py-4 rounded-full font-bold text-lg transition-all inline-block">
                Join Successful Students
              </Link>
            </motion.div>
          </div>
        </section>

        {/* Recent Blog Posts Section */}
        {recentPosts.length > 0 && (
          <section className="py-20 bg-white" aria-labelledby="recent-posts-title" style={{ contentVisibility: 'auto', containIntrinsicSize: '600px' }}>
            <div className="container mx-auto px-4">
              <motion.div 
                className="max-w-4xl mx-auto text-center mb-16"
                variants={fadeIn}
                initial="initial"
                whileInView="animate"
                viewport={{ once: true }}
              >
                <h2 id="recent-posts-title" className="text-3xl md:text-4xl font-bold mb-6">From the Blog</h2>
                <p className="text-xl text-gray-700">
                  Check out our latest articles on productivity and learning.
                </p>
              </motion.div>

              <motion.div 
                className="grid grid-cols-1 md:grid-cols-3 gap-8 max-w-6xl mx-auto"
                variants={staggerChildren}
                initial="initial"
                whileInView="animate"
                viewport={{ once: true }}
              >
                {loadingPosts ? (
                  // Optional: Add loading skeletons for posts
                  [...Array(3)].map((_, i) => (
                    <div key={i} className="bg-white rounded-xl shadow-lg p-5 border border-gray-100 animate-pulse">
                      <div className="h-40 bg-gray-200 rounded mb-4"></div>
                      <div className="h-6 bg-gray-200 rounded mb-3 w-3/4"></div>
                      <div className="h-4 bg-gray-200 rounded mb-2"></div>
                      <div className="h-4 bg-gray-200 rounded w-5/6 mb-4"></div>
                      <div className="h-3 bg-gray-200 rounded w-1/3"></div>
                    </div>
                  ))
                ) : (
                  recentPosts.map(post => (
                    <motion.div key={post.id} variants={fadeIn}>
                      <BlogCard post={post} />
                    </motion.div>
                  ))
                )}
              </motion.div>

              <motion.div 
                className="text-center mt-12"
                variants={fadeIn}
                initial="initial"
                whileInView="animate"
                viewport={{ once: true }}
              >
                <Link href="/blog" className="bg-violet-100 text-violet-700 hover:bg-violet-200 px-8 py-3 rounded-full font-semibold transition-all inline-flex items-center group">
                  <span>View All Posts</span>
                  <FiArrowRight className="ml-2 group-hover:translate-x-1 transition-transform" />
                </Link>
              </motion.div>
            </div>
          </section>
        )}

        {/* Final CTA */}
        <section className="py-20" aria-labelledby="final-cta-title">
          <div className="container mx-auto px-4">
            <motion.div 
              className="max-w-4xl mx-auto text-center"
              variants={fadeIn}
              initial="initial"
              whileInView="animate"
              viewport={{ once: true }}
            >
              <h2 id="final-cta-title" className="text-3xl md:text-4xl font-bold mb-6">Boost Your Productivity with AI Study Tools</h2>
              <p className="text-xl text-gray-700 mb-8">
                Join our community of productive students and transform your learning experience
                with our AI study companion and gamified learning features.
              </p>
              <Link href="/login" className="bg-violet-600 hover:bg-violet-700 text-white px-10 py-5 rounded-full font-bold text-xl transition-all transform hover:scale-105 inline-block shadow-lg relative overflow-hidden group" role="button" aria-label="Start now">
                <span className="relative z-10 flex items-center">
                  Start Free - No Credit Card
                  <svg className="ml-2 w-5 h-5 group-hover:translate-x-1 transition-transform" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M14 5l7 7m0 0l-7 7m7-7H3" />
                  </svg>
                </span>
                <div className="absolute inset-0 bg-gradient-to-r from-violet-600 to-purple-600 opacity-0 group-hover:opacity-100 transition-opacity duration-300"></div>
              </Link>
              <div className="mt-4 flex items-center justify-center">
                <span className="bg-yellow-400 text-yellow-800 text-xs px-3 py-1 rounded-full font-bold uppercase tracking-wide animate-pulse">Limited Time Offer</span>
              </div>
            </motion.div>
          </div>
        </section>

        <section className="py-20 bg-gray-50" aria-labelledby="social-media-title" id="social-media">
          <div className="container mx-auto px-4">
            <div className="max-w-4xl mx-auto text-center mb-16">
              <h2 id="social-media-title" className="text-3xl md:text-4xl font-bold mb-6">Connect with Us on Social Media</h2>
              <p className="text-xl text-gray-700">
                Follow us on our social media platforms to stay updated with the latest news and features.
              </p>
            </div>
            <div className="flex justify-center space-x-6">
              <a href="https://x.com/learnindoo" target="_blank" rel="noopener noreferrer" className="text-gray-600 hover:text-violet-600">
                <FiTwitter className="w-8 h-8" />
              </a>
              <a href="https://www.tiktok.com/@learnindoo" target="_blank" rel="noopener noreferrer" className="text-gray-600 hover:text-violet-600">
                <FaTiktok className="w-8 h-8" />
              </a>
              <a href="https://www.instagram.com/learnindoo/" target="_blank" rel="noopener noreferrer" className="text-gray-600 hover:text-violet-600">
                <FiInstagram className="w-8 h-8" />
              </a>
              <a href="https://www.linkedin.com/company/learnindoo/?viewAsMember=true" target="_blank" rel="noopener noreferrer" className="text-gray-600 hover:text-violet-600">
                <FiLinkedin className="w-8 h-8" />
              </a>
            </div>
          </div>
        </section>
      </div>
    </>
  );
};

export default LandingPage; 