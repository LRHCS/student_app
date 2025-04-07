'use client'

import { useState, useEffect } from 'react';
import { motion } from 'framer-motion';
import Link from 'next/link';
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
  FiStar 
} from 'react-icons/fi';
import { BiNetworkChart, BiCheckShield, BiFile } from 'react-icons/bi';
import { LuBrain, LuLightbulb } from 'react-icons/lu';
import { TbChartDots3, TbBulb } from 'react-icons/tb';

const LandingPage = () => {
  const router = useRouter();
  const supabase = createClientComponentClient();
  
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
  
 
  
  return (
    <div className="text-black min-h-screen">
      <LandingHeader />
      
      {/* Hero Section */}
      <section className="relative pt-28 pb-20 md:pt-36 md:pb-32">
        <div className="absolute inset-0 bg-gradient-to-br from-purple-50 to-white z-0"></div>
        <div className="container mx-auto px-4 relative z-10">
          <motion.div 
            className="flex flex-col items-center text-center max-w-6xl mx-auto"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ duration: 0.8 }}
          >
            <motion.h1 
              className="text-4xl md:text-6xl font-bold mb-6 bg-clip-text text-transparent bg-gradient-to-r from-black to-violet-600"
              initial={{ y: -20, opacity: 0 }}
              animate={{ y: 0, opacity: 1 }}
              transition={{ delay: 0.2, duration: 0.6 }}
            >
              AI-Powered Learning Station For  <p className="text-6xl md:text-8xl underline decoration-gradient-to-r from-black to-violet-600">Students</p>
            </motion.h1>
            
            <motion.p 
              className="text-xl md:text-2xl text-gray-700 mb-8 max-w-3xl"
              initial={{ y: 20, opacity: 0 }}
              animate={{ y: 0, opacity: 1 }}
              transition={{ delay: 0.4, duration: 0.6 }}
            >
              Stop juggling between multiple apps. Transform your learning experience with one powerful platform.
            </motion.p>
            
            <motion.div 
              className="flex flex-col sm:flex-row gap-4 mb-12"
              initial={{ y: 20, opacity: 0 }}
              animate={{ y: 0, opacity: 1 }}
              transition={{ delay: 0.6, duration: 0.6 }}
            >
              <Link href="/login" className="bg-violet-600 hover:bg-violet-700 text-white px-8 py-4 rounded-full font-bold text-lg transition-all transform hover:scale-105">
Start Now              </Link>
              <Link href="#features" className="border-2 border-primary-600 text-primary-600 hover:bg-primary-50 px-8 py-4 rounded-full font-bold text-lg transition-all">
                Explore Features
              </Link>
            </motion.div>
            
            <motion.div 
              className="grid grid-cols-1 md:grid-cols-4 gap-8 mx-auto w-full max-w-6xl"
              initial={{ y: 30, opacity: 0 }}
              animate={{ y: 0, opacity: 1 }}
              transition={{ delay: 0.8, duration: 0.6 }}
            >
              <Link href="#features" className="block group">
                <div className="shadow-xl hover:shadow-violet-300 bg-white p-6 rounded-2xl  shadow-md border border-gray-100 h-full transition-all duration-300 hover:shadow-lg hover:border-primary-300 hover:scale-105 cursor-pointer group-hover:bg-primary-50">
                  <div className="flex items-center mb-3">
                    <FiStar className="text-primary-600 text-xl mr-2 transition-all duration-300 group-hover:text-primary-700 group-hover:scale-110" />
                    <h3 className="font-semibold text-lg group-hover:text-primary-700">All-in-One Platform</h3>
                  </div>
                  <p className="text-gray-600 group-hover:text-primary-900">Everything you need for academic success in one place</p>
                </div>
              </Link>
              
              <Link href="#ai-assistant" className="block group">
                <div className="shadow-xl hover:shadow-violet-300 bg-white p-6 rounded-2xl shadow-md border border-gray-100 h-full transition-all duration-300 hover:shadow-lg hover:border-primary-300 hover:scale-105 cursor-pointer group-hover:bg-primary-50">
                  <div className="flex items-center mb-3">
                    <LuBrain className="text-primary-600 text-xl mr-2 transition-all duration-300 group-hover:text-primary-700 group-hover:scale-110" />
                    <h3 className="font-semibold text-lg group-hover:text-primary-700">AI-Powered Learning</h3>
                  </div>
                  <p className="text-gray-600 group-hover:text-primary-900">Smart tools that adapt to your learning style</p>
                </div>
              </Link>
              
              <Link href="#features" className="block group">
                <div className="shadow-xl hover:shadow-violet-300 bg-white p-6 rounded-2xl shadow-md border border-gray-100 h-full transition-all duration-300 hover:shadow-lg hover:border-primary-300 hover:scale-105 cursor-pointer group-hover:bg-primary-50">
                  <div className="flex items-center mb-3">
                    <BiCheckShield className="text-primary-600 text-xl mr-2 transition-all duration-300 group-hover:text-primary-700 group-hover:scale-110" />
                    <h3 className="font-semibold text-lg group-hover:text-primary-700">Proven Methods</h3>
                  </div>
                  <p className="text-gray-600 group-hover:text-primary-900">Built on scientific learning principles</p>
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
      <section className="py-20 bg-white overflow-hidden">
        <div className="container mx-auto px-4">
          <motion.div 
            className="max-w-4xl mx-auto text-center mb-24"
            variants={fadeIn}
            initial="initial"
            whileInView="animate"
            viewport={{ once: true }}
          >
            <h2 className="text-3xl md:text-5xl font-bold mb-6 bg-clip-text text-transparent bg-gradient-to-r from-violet-500 to-violet-800">Too Many Apps, Too Little Learning</h2>
            <p className="text-xl text-gray-700">
              The education app market is fragmented. Students juggle between note-taking apps, flashcard tools, 
              task managers, and calendar apps - wasting valuable study time and creating digital chaos.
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
            <Link href="/login" className="bg-violet-600 hover:bg-violet-700 text-white px-8 py-4 rounded-full font-bold text-lg transition-all inline-block transform hover:scale-105 shadow-lg">
              Solve These Problems Now
            </Link>
          </motion.div>
        </div>
      </section>

      {/* Features Section */}
      <section id="features" className="py-20">
        <div className="container mx-auto px-4">
          <motion.div 
            className="max-w-4xl mx-auto text-center mb-16"
            variants={fadeIn}
            initial="initial"
            whileInView="animate"
            viewport={{ once: true }}
          >
            <h2 className="text-3xl md:text-4xl font-bold mb-6">Organize Your Learning, Amplify Your Results</h2>
            <p className="text-xl text-gray-700">
              Our comprehensive platform integrates all the tools you need for academic success,
              organized with the PARA system and enhanced with AI.
            </p>
          </motion.div>

          {/* Active Learning Section */}
          <motion.div 
            className="max-w-5xl mx-auto mt-20 mb-16 bg-gradient-to-r from-violet-50 to-purple-50 p-8 rounded-2xl shadow-lg border border-violet-100"
            variants={fadeIn}
            initial="initial"
            whileInView="animate"
            viewport={{ once: true }}
          >
            <div className="flex flex-col md:flex-row items-center gap-8">
              <div className="w-full md:w-1/3">
                <div className="h-20 w-20 bg-violet-100 rounded-full flex items-center justify-center mb-6 mx-auto md:mx-0">
                  <LuLightbulb className="text-violet-600 text-4xl" />
                </div>
                <h3 className="text-2xl font-bold mb-4 text-center md:text-left">Active Learning Revolution</h3>
              </div>
              <div className="w-full md:w-2/3">
                <p className="text-gray-700 mb-6">
                  Replace boring passive learning with scientifically proven active learning techniques that make studying fun and effective.
                  Our platform encourages engagement through interactive exercises, spaced repetition, and recall practice.
                </p>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div className="flex items-start bg-white p-4 rounded-lg">
                    <FiCheckCircle className="text-violet-600 text-xl mt-1 mr-3 flex-shrink-0" />
                    <span><strong>Flashcards:</strong> Create interactive cards for quick review</span>
                  </div>
                  <div className="flex items-start bg-white p-4 rounded-lg">
                    <FiCheckCircle className="text-violet-600 text-xl mt-1 mr-3 flex-shrink-0" />
                    <span><strong>Spaced Repetition:</strong> Review at optimal intervals</span>
                  </div>
                  <div className="flex items-start bg-white p-4 rounded-lg">
                    <FiCheckCircle className="text-violet-600 text-xl mt-1 mr-3 flex-shrink-0" />
                    <span><strong>Practice Exams:</strong> Test yourself with custom quizzes</span>
                  </div>
                  <div className="flex items-start bg-white p-4 rounded-lg">
                    <FiCheckCircle className="text-violet-600 text-xl mt-1 mr-3 flex-shrink-0" />
                    <span><strong>Mindmaps:</strong> Visualize connections between concepts</span>
                  </div>
                  <Link href="/login" className="text-primary-600 hover:text-primary-700 font-bold flex items-center">
                    Start Active Learning <FiPlay className="ml-2" />
                  </Link>
                </div>
              </div>
            </div>
          </motion.div>
           {/* Versatile Note-Taking Card */}
           <motion.div 
            className="max-w-5xl mx-auto mb-12 bg-gradient-to-r from-green-50 to-teal-50 p-8 rounded-2xl shadow-lg border border-green-100"
            variants={fadeIn}
            initial="initial"
            whileInView="animate"
            viewport={{ once: true }}
          >
            <div className="flex flex-col md:flex-row items-center gap-8">
              <div className="w-full md:w-1/3">
                <div className="h-20 w-20 bg-primary-100 rounded-full flex items-center justify-center mb-6 mx-auto md:mx-0">
                  <FiFileText className="text-primary-600 text-4xl" />
                </div>
                <h3 className="text-2xl font-bold mb-4 text-center md:text-left">Versatile Note-Taking</h3>
              </div>
              <div className="w-full md:w-2/3">
                <p className="text-gray-700 mb-6">
                  Capture and organize your thoughts in whatever format works best for your learning style,
                  all in one unified platform.
                </p>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div className="bg-white p-4 rounded-xl shadow-sm border border-gray-100 flex items-start">
                    <FiPenTool className="text-primary-600 text-xl mt-1 mr-3 flex-shrink-0" />
                    <div>
                      <h4 className="font-bold mb-1">Markdown Notes</h4>
                      <p className="text-gray-600 text-sm">Format notes elegantly with simple markdown syntax</p>
                    </div>
                  </div>
                  <div className="bg-white p-4 rounded-xl shadow-sm border border-gray-100 flex items-start">
                    <FiMic className="text-primary-600 text-xl mt-1 mr-3 flex-shrink-0" />
                    <div>
                      <h4 className="font-bold mb-1">Audio Notes</h4>
                      <p className="text-gray-600 text-sm">Record lectures and add annotations for easy review</p>
                    </div>
                  </div>
                  <div className="bg-white p-4 rounded-xl shadow-sm border border-gray-100 flex items-start">
                    <BiNetworkChart className="text-primary-600 text-xl mt-1 mr-3 flex-shrink-0" />
                    <div>
                      <h4 className="font-bold mb-1">Mind Maps</h4>
                      <p className="text-gray-600 text-sm">Visualize connections between concepts and ideas</p>
                    </div>
                  </div>
                  <div className="bg-white p-4 rounded-xl shadow-sm border border-gray-100 flex items-start">
                    <BiFile className="text-primary-600 text-xl mt-1 mr-3 flex-shrink-0" />
                    <div>
                      <h4 className="font-bold mb-1">Practice Questions</h4>
                      <p className="text-gray-600 text-sm">Create and solve questions to reinforce learning</p>
                    </div>
                  </div>
                </div>
                <div className="mt-8">
                  <Link href="/login" className="text-primary-600 hover:text-primary-700 font-bold flex items-center">
                    Try All Note Types <FiPlay className="ml-2" />
                  </Link>
                </div>
              </div>
            </div>
          </motion.div>

          {/* PARA System Structure Card */}
          <motion.div 
            className="max-w-5xl mx-auto mb-12 bg-gradient-to-r from-blue-50 to-violet-50 p-8 rounded-2xl shadow-lg border border-blue-100"
            variants={fadeIn}
            initial="initial"
            whileInView="animate"
            viewport={{ once: true }}
          >
            <div className="flex flex-col md:flex-row items-center gap-8">
              <div className="w-full md:w-1/3">
                <div className="h-20 w-20 bg-primary-100 rounded-full flex items-center justify-center mb-6 mx-auto md:mx-0">
                  <FiLayers className="text-primary-600 text-4xl" />
                </div>
                <h3 className="text-2xl font-bold mb-4 text-center md:text-left">PARA System Structure</h3>
              </div>
              <div className="w-full md:w-2/3">
                <p className="text-gray-700 mb-6">
                  Organize all your academic work with the proven PARA method: Projects, Areas, Resources, and Archives.
                  Never lose track of assignments, notes, or resources again.
                </p>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 ">
                  <div className="flex items-start bg-white p-4 rounded-lg">
                    <FiCheckCircle className="text-primary-600 text-xl mt-1 mr-3 flex-shrink-0" />
                    <span ><strong>Projects:</strong> Current courses, assignments, and group work</span>
                  </div>
                  <div className="flex items-start bg-white p-4 rounded-lg">
                    <FiCheckCircle className="text-primary-600 text-xl mt-1 mr-3 flex-shrink-0" />
                    <span ><strong>Areas:</strong> Ongoing subjects and responsibilities</span>
                  </div>
                  <div className="flex items-start bg-white p-4 rounded-lg">
                    <FiCheckCircle className="text-primary-600 text-xl mt-1 mr-3 flex-shrink-0" />
                    <span ><strong>Resources:</strong> Reference materials and knowledge base</span>
                  </div>
                  <div className="flex items-start bg-white p-4 rounded-lg">
                    <FiCheckCircle className="text-primary-600 text-xl mt-1 mr-3 flex-shrink-0" />
                    <span ><strong>Archives:</strong> Completed courses and past materials</span>
                  </div>
                </div>
                <div className="mt-8">
                  <Link href="/login" className="text-primary-600 hover:text-primary-700 font-bold flex items-center">
                    Start Organizing Now <FiPlay className="ml-2" />
                  </Link>
                </div>
              </div>
            </div>
          </motion.div>

         
          
          
          
          <motion.div 
            className="text-center mt-12"
            variants={fadeIn}
            initial="initial"
            whileInView="animate"
            viewport={{ once: true }}
          >
            <Link href="/login" className="bg-violet-600 hover:bg-violet-700 text-white px-8 py-4 rounded-full font-bold text-lg transition-all inline-block">
              Get Organized Today
            </Link>
          </motion.div>
        </div>
      </section>

      {/* AI Features Section */}
      <section id="ai-assistant" className="py-20 bg-black text-white">
        <div className="container mx-auto px-4">
          <motion.div 
            className="max-w-4xl mx-auto text-center mb-16"
            variants={fadeIn}
            initial="initial"
            whileInView="animate"
            viewport={{ once: true }}
          >
            <h2 className="text-3xl md:text-4xl font-bold mb-6">AI-Powered Learning Assistant</h2>
            <p className="text-xl   ">
              Our advanced AI helps you study smarter, not harder. Generate summaries, practice materials,
              and visualizations that adapt to your learning needs.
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
              <h3 className="text-2xl font-bold mb-4">Smart Summaries</h3>
              <p className="   mb-6">
                Struggling to condense lengthy material? Our AI generates concise, personalized summaries
                of your notes and readings, helping you grasp key concepts faster.
              </p>
              <div className="p-4 bg-gray-800 rounded-lg mb-6">
                <p className="   italic">
                  "I used to spend hours creating summaries of my biology textbook. The AI summary tool 
                  does it in seconds and never misses important details."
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
              <h3 className="text-2xl font-bold mb-4">Practice Questions</h3>
              <p className="   mb-6">
                Turn any set of notes into customized practice questions. Our AI analyzes your material
                and creates questions that target key concepts and potential test topics.
              </p>
              <div className="p-4 bg-gray-800 rounded-lg mb-6">
                <p className="   italic">
                  "The AI-generated practice questions helped me identify gaps in my understanding that I 
                  wouldn't have caught otherwise. My exam grades improved dramatically."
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
              <h3 className="text-2xl font-bold mb-4">Practice Exams</h3>
              <p className="   mb-6">
                Prepare for tests with confidence. Our AI creates realistic practice exams based on your course 
                materials, with detailed explanations for every answer.
              </p>
              <div className="p-4 bg-gray-800 rounded-lg mb-6">
                <p className="   italic">
                  "The practice exams were almost identical in style to my actual midterms. I felt so much 
                  more confident going into test day."
                </p>
                <p className="text-gray-400 mt-2">— Sarah, Psychology Student</p>
              </div>
              <Link href="/login" className="text-primary-300 hover:text-primary-200 font-bold flex items-center">
                Generate a Practice Exam <FiPlay className="ml-2" />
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
              <h3 className="text-2xl font-bold mb-4">AI Mind Maps</h3>
              <p className="   mb-6">
                Visualize complex topics easily. Our AI transforms your notes into intuitive mind maps that 
                help you see the big picture and connections between ideas.
              </p>
              <div className="p-4 bg-gray-800 rounded-lg mb-6">
                <p className="   italic">
                  "I'm a visual learner, and the AI mind maps completely changed how I understand complex topics. 
                  I can now see connections I would have missed."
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
              Experience AI-Powered Learning
            </Link>
          </motion.div>
        </div>
      </section>

      {/* Gamification Section */}
      <section id="gamification" className="py-20 bg-gradient-to-br from-yellow-50 to-white">
        <div className="container mx-auto px-4">
          <motion.div 
            className="max-w-4xl mx-auto text-center mb-16"
            variants={fadeIn}
            initial="initial"
            whileInView="animate"
            viewport={{ once: true }}
          >
            <h2 className="text-3xl md:text-4xl font-bold mb-6">Learning Made Fun With Gamification</h2>
            <p className="text-xl text-gray-700">
              Our platform incorporates game elements to keep you motivated and engaged throughout your learning journey.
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
                Unlock achievements as you hit study milestones. From completing your first study session
                to mastering difficult subjects, each achievement marks your growth as a learner.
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
              <h3 className="text-2xl font-bold mb-4">Daily Streaks</h3>
              <p className="text-gray-700 mb-6">
                Build a study habit that sticks with daily streaks. Consecutive study days build your streak, 
                creating a visual reminder of your commitment to learning.
              </p>
              <Link href="/login" className="text-primary-600 hover:text-primary-700 font-bold flex items-center">
                Start Your Streak <FiPlay className="ml-2" />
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
                Challenge your friends or join group competitions. Friendly competition adds
                excitement to your studies and creates accountability.
              </p>
              <Link href="/login" className="text-primary-600 hover:text-primary-700 font-bold flex items-center">
                Join a Challenge <FiPlay className="ml-2" />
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
              Make Learning Fun Today
            </Link>
          </motion.div>
        </div>
      </section>

      {/* Pricing Section */}
      <section className="py-20 bg-gradient-to-br from-violet-50 to-white" id="pricing">
        <div className="container mx-auto px-4">
          <motion.div 
            className="max-w-4xl mx-auto text-center mb-16"
            variants={fadeIn}
            initial="initial"
            whileInView="animate"
            viewport={{ once: true }}
          >
            <h2 className="text-3xl md:text-4xl font-bold mb-6">Simple, Transparent Pricing</h2>
            <p className="text-xl text-gray-700">
              Choose the plan that works best for you. No hidden fees, cancel anytime.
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
                <h3 className="text-2xl font-bold mb-2">Monthly Plan</h3>
                <div className="flex items-center justify-center">
                  <span className="text-4xl font-bold">$10</span>
                  <span className="text-gray-600 ml-2">/month</span>
                </div>
              </div>
              <ul className="space-y-4 mb-8">
                <li className="flex items-center">
                  <FiCheckCircle className="text-violet-600 text-xl mr-3 flex-shrink-0" />
                  <span>Full access to all features</span>
                </li>
                <li className="flex items-center">
                  <FiCheckCircle className="text-violet-600 text-xl mr-3 flex-shrink-0" />
                  <span>Unlimited AI-powered tools</span>
                </li>
                <li className="flex items-center">
                  <FiCheckCircle className="text-violet-600 text-xl mr-3 flex-shrink-0" />
                  <span>Priority support</span>
                </li>
                <li className="flex items-center">
                  <FiCheckCircle className="text-violet-600 text-xl mr-3 flex-shrink-0" />
                  <span>Cancel anytime</span>
                </li>
              </ul>
              <Link href="/login" className="block text-center bg-violet-600 hover:bg-violet-700 text-white px-6 py-3 rounded-full font-bold transition-all w-full">
                Get Started
              </Link>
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
                <h3 className="text-2xl font-bold mb-2">Yearly Plan</h3>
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
                  <span>Everything in monthly plan</span>
                </li>
                <li className="flex items-center">
                  <FiCheckCircle className="text-violet-600 text-xl mr-3 flex-shrink-0" />
                  <span>2 months free</span>
                </li>
                <li className="flex items-center">
                  <FiCheckCircle className="text-violet-600 text-xl mr-3 flex-shrink-0" />
                  <span>Exclusive yearly member benefits</span>
                </li>
                <li className="flex items-center">
                  <FiCheckCircle className="text-violet-600 text-xl mr-3 flex-shrink-0" />
                  <span>Lock in current price</span>
                </li>
              </ul>
              <Link href="/login" className="block text-center bg-violet-600 hover:bg-violet-700 text-white px-6 py-3 rounded-full font-bold transition-all w-full">
                Get Best Value
              </Link>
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
      <section className="py-20 bg-primary-600 ">
        <div className="container mx-auto px-4">
          <motion.div 
            className="max-w-4xl mx-auto text-center"
            variants={fadeIn}
            initial="initial"
            whileInView="animate"
            viewport={{ once: true }}
          >
            <h2 className="text-3xl md:text-4xl font-bold mb-6">Ready to Transform Your Learning Experience?</h2>
            <p className="text-xl mb-8">
              Join thousands of students who've improved their grades, reduced stress, and enhanced their learning 
              with our all-in-one platform.
            </p>
            <div className="flex flex-col sm:flex-row gap-4 justify-center">
              <Link href="/login" className="bg-violet-600 text-white hover:bg-violet-700 px-8 py-4 rounded-full font-bold text-lg transition-all">
                Get Started For Free
              </Link>
              <Link href="#features" className="bg-white hover:bg-gray-100 text-primary-600 px-8 py-4 rounded-full font-bold text-lg transition-all">
                Explore More Features
              </Link>
            </div>
          </motion.div>
        </div>
      </section>

      {/* Testimonials */}
      <section className="py-20 bg-gray-50">
        <div className="container mx-auto px-4">
          <motion.div 
            className="max-w-4xl mx-auto text-center mb-16"
            variants={fadeIn}
            initial="initial"
            whileInView="animate"
            viewport={{ once: true }}
          >
            <h2 className="text-3xl md:text-4xl font-bold mb-6">What Students Are Saying</h2>
            <p className="text-xl text-gray-700">
              Our platform has helped thousands of students improve their grades and study efficiency.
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
                "I was struggling to keep up with all my pre-med courses until I found this app. The PARA system and AI tools 
                completely changed how I study. My GPA improved by 0.8 points in one semester!"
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
                "The AI mind maps and practice questions are game-changers. I used to spend hours creating study materials, 
                but now the AI does it for me in minutes. I can focus on actually learning instead of preparation."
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
                "As a student with ADHD, staying organized was always my biggest challenge. This app's structure and 
                versatile note-taking options have been life-changing. For the first time, I feel in control of my studies."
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

      {/* Final CTA */}
      <section className="py-20">
        <div className="container mx-auto px-4">
          <motion.div 
            className="max-w-4xl mx-auto text-center"
            variants={fadeIn}
            initial="initial"
            whileInView="animate"
            viewport={{ once: true }}
          >
            <h2 className="text-3xl md:text-4xl font-bold mb-6">Stop Using Multiple Apps. Start Using One.</h2>
            <p className="text-xl text-gray-700 mb-8">
              Join our exclusive community of students with an invite code and transform your learning experience
              with our AI-powered learning companion.
            </p>
            <Link href="/login" className="bg-violet-600 hover:bg-violet-700 text-white px-10 py-5 rounded-full font-bold text-xl transition-all transform hover:scale-105 inline-block">
Start Now            </Link>
            <p className="mt-4 text-gray-600">Invite code required • Limited availability</p>
          </motion.div>
        </div>
      </section>
    </div>
  );
};

export default LandingPage; 