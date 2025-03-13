'use client'

import { useState, useEffect } from 'react';
import { motion } from 'framer-motion';
import Link from 'next/link';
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
            className="flex flex-col items-center text-center max-w-4xl mx-auto"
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
              The Everything App with AI, For Students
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
                Get Started For Free
              </Link>
              <Link href="#features" className="border-2 border-primary-600 text-primary-600 hover:bg-primary-50 px-8 py-4 rounded-full font-bold text-lg transition-all">
                Explore Features
              </Link>
            </motion.div>
            
            <motion.div 
              className="grid grid-cols-1 md:grid-cols-3 gap-8 max-w-4xl w-full"
              initial={{ y: 30, opacity: 0 }}
              animate={{ y: 0, opacity: 1 }}
              transition={{ delay: 0.8, duration: 0.6 }}
            >
              <div className="bg-white p-6 rounded-2xl shadow-md border border-gray-100">
                <div className="flex items-center mb-3">
                  <FiStar className="text-primary-600 text-xl mr-2" />
                  <h3 className="font-semibold text-lg">All-in-One Platform</h3>
                </div>
                <p className="text-gray-600">Everything you need for academic success in one place</p>
              </div>
              
              <div className="bg-white p-6 rounded-2xl shadow-md border border-gray-100">
                <div className="flex items-center mb-3">
                  <LuBrain className="text-primary-600 text-xl mr-2" />
                  <h3 className="font-semibold text-lg">AI-Powered Learning</h3>
                </div>
                <p className="text-gray-600">Smart tools that adapt to your learning style</p>
              </div>
              
              <div className="bg-white p-6 rounded-2xl shadow-md border border-gray-100">
                <div className="flex items-center mb-3">
                  <BiCheckShield className="text-primary-600 text-xl mr-2" />
                  <h3 className="font-semibold text-lg">Proven Methods</h3>
                </div>
                <p className="text-gray-600">Built on scientific learning principles</p>
              </div>
            </motion.div>
          </motion.div>
        </div>
      </section>

      {/* Problem Section */}
      <section className="py-20 bg-gray-50">
        <div className="container mx-auto px-4">
          <motion.div 
            className="max-w-4xl mx-auto text-center mb-16"
            {...fadeIn}
          >
            <h2 className="text-3xl md:text-4xl font-bold mb-6">Too Many Apps, Too Little Learning</h2>
            <p className="text-xl text-gray-700">
              The education app market is fragmented. Students juggle between note-taking apps, flashcard tools, 
              task managers, and calendar apps - wasting valuable study time and creating digital chaos.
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
              className="bg-white p-8 rounded-2xl shadow-md border border-gray-100"
              variants={fadeIn}
            >
              <div className="h-12 w-12 bg-red-100 rounded-full flex items-center justify-center mb-6">
                <FiLayers className="text-red-600 text-2xl" />
              </div>
              <h3 className="text-xl font-bold mb-3">App Overload</h3>
              <p className="text-gray-600">Switching between multiple apps creates cognitive load and wastes time</p>
            </motion.div>
            
            <motion.div 
              className="bg-white p-8 rounded-2xl shadow-md border border-gray-100"
              variants={fadeIn}
            >
              <div className="h-12 w-12 bg-orange-100 rounded-full flex items-center justify-center mb-6">
                <FiShare2 className="text-orange-600 text-2xl" />
              </div>
              <h3 className="text-xl font-bold mb-3">Disconnected Data</h3>
              <p className="text-gray-600">Your notes, flashcards, and tasks live in separate silos, making it hard to connect ideas</p>
            </motion.div>
            
            <motion.div 
              className="bg-white p-8 rounded-2xl shadow-md border border-gray-100"
              variants={fadeIn}
            >
              <div className="h-12 w-12 bg-amber-100 rounded-full flex items-center justify-center mb-6">
                <TbBulb className="text-amber-600 text-2xl" />
              </div>
              <h3 className="text-xl font-bold mb-3">No AI Assistance</h3>
              <p className="text-gray-600">Most study apps don't leverage AI to enhance your learning experience</p>
            </motion.div>
          </motion.div>

          <motion.div 
            className="mt-16 text-center"
            variants={fadeIn}
            initial="initial"
            whileInView="animate"
            viewport={{ once: true }}
          >
            <Link href="/login" className="bg-violet-600 hover:bg-violet-700 text-white px-8 py-4 rounded-full font-bold text-lg transition-all inline-block">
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

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-16 mb-16">
            {/* PARA System */}
            <motion.div 
              variants={fadeIn}
              initial="initial"
              whileInView="animate"
              viewport={{ once: true }}
            >
              <div className="flex items-center mb-6">
                <div className="h-12 w-12 bg-primary-100 rounded-full flex items-center justify-center mr-4">
                  <FiLayers className="text-primary-600 text-2xl" />
                </div>
                <h3 className="text-2xl font-bold">PARA System Structure</h3>
              </div>
              <p className="text-gray-700 mb-6">
                Organize all your academic work with the proven PARA method: Projects, Areas, Resources, and Archives.
                Never lose track of assignments, notes, or resources again.
              </p>
              <ul className="space-y-3">
                <li className="flex items-start">
                  <FiCheckCircle className="text-primary-600 text-xl mt-1 mr-3 flex-shrink-0" />
                  <span><strong>Projects:</strong> Current courses, assignments, and group work</span>
                </li>
                <li className="flex items-start">
                  <FiCheckCircle className="text-primary-600 text-xl mt-1 mr-3 flex-shrink-0" />
                  <span><strong>Areas:</strong> Ongoing subjects and responsibilities</span>
                </li>
                <li className="flex items-start">
                  <FiCheckCircle className="text-primary-600 text-xl mt-1 mr-3 flex-shrink-0" />
                  <span><strong>Resources:</strong> Reference materials and knowledge base</span>
                </li>
                <li className="flex items-start">
                  <FiCheckCircle className="text-primary-600 text-xl mt-1 mr-3 flex-shrink-0" />
                  <span><strong>Archives:</strong> Completed courses and past materials</span>
                </li>
              </ul>
              <div className="mt-8">
                <Link href="/login" className="text-primary-600 hover:text-primary-700 font-bold flex items-center">
                  Start Organizing Now <FiPlay className="ml-2" />
                </Link>
              </div>
            </motion.div>

            {/* Note Functions */}
            <motion.div 
              variants={fadeIn}
              initial="initial"
              whileInView="animate"
              viewport={{ once: true }}
            >
              <div className="flex items-center mb-6">
                <div className="h-12 w-12 bg-primary-100 rounded-full flex items-center justify-center mr-4">
                  <FiFileText className="text-primary-600 text-2xl" />
                </div>
                <h3 className="text-2xl font-bold">Versatile Note-Taking</h3>
              </div>
              <p className="text-gray-700 mb-6">
                Capture and organize your thoughts in whatever format works best for your learning style,
                all in one unified platform.
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
                <div className="bg-white p-6 rounded-xl shadow-sm border border-gray-100">
                  <FiPenTool className="text-primary-600 text-2xl mb-3" />
                  <h4 className="font-bold mb-2">Markdown Notes</h4>
                  <p className="text-gray-600">Format notes elegantly with simple markdown syntax</p>
                </div>
                <div className="bg-white p-6 rounded-xl shadow-sm border border-gray-100">
                  <FiMic className="text-primary-600 text-2xl mb-3" />
                  <h4 className="font-bold mb-2">Audio Notes</h4>
                  <p className="text-gray-600">Record lectures and add annotations for easy review</p>
                </div>
                <div className="bg-white p-6 rounded-xl shadow-sm border border-gray-100">
                  <BiNetworkChart className="text-primary-600 text-2xl mb-3" />
                  <h4 className="font-bold mb-2">Mind Maps</h4>
                  <p className="text-gray-600">Visualize connections between concepts and ideas</p>
                </div>
                <div className="bg-white p-6 rounded-xl shadow-sm border border-gray-100">
                  <BiFile className="text-primary-600 text-2xl mb-3" />
                  <h4 className="font-bold mb-2">Practice Questions</h4>
                  <p className="text-gray-600">Create and solve questions to reinforce learning</p>
                </div>
              </div>
              <div className="mt-8">
                <Link href="/login" className="text-primary-600 hover:text-primary-700 font-bold flex items-center">
                  Try All Note Types <FiPlay className="ml-2" />
                </Link>
              </div>
            </motion.div>
          </div>
          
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
            <p className="text-xl text-gray-300">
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
              <p className="text-gray-300 mb-6">
                Struggling to condense lengthy material? Our AI generates concise, personalized summaries
                of your notes and readings, helping you grasp key concepts faster.
              </p>
              <div className="p-4 bg-gray-800 rounded-lg mb-6">
                <p className="text-gray-300 italic">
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
              <p className="text-gray-300 mb-6">
                Turn any set of notes into customized practice questions. Our AI analyzes your material
                and creates questions that target key concepts and potential test topics.
              </p>
              <div className="p-4 bg-gray-800 rounded-lg mb-6">
                <p className="text-gray-300 italic">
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
              <p className="text-gray-300 mb-6">
                Prepare for tests with confidence. Our AI creates realistic practice exams based on your course 
                materials, with detailed explanations for every answer.
              </p>
              <div className="p-4 bg-gray-800 rounded-lg mb-6">
                <p className="text-gray-300 italic">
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
              <p className="text-gray-300 mb-6">
                Visualize complex topics easily. Our AI transforms your notes into intuitive mind maps that 
                help you see the big picture and connections between ideas.
              </p>
              <div className="p-4 bg-gray-800 rounded-lg mb-6">
                <p className="text-gray-300 italic">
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
              Consolidate your academic life in one powerful platform. Save time, stay organized, and 
              achieve better results with our AI-powered learning companion.
            </p>
            <Link href="/login" className="bg-violet-600 hover:bg-violet-700 text-white px-10 py-5 rounded-full font-bold text-xl transition-all transform hover:scale-105 inline-block">
              Start Your Learning Journey
            </Link>
            <p className="mt-4 text-gray-600">No credit card required • Free plan available</p>
          </motion.div>
        </div>
      </section>
    </div>
  );
};

export default LandingPage; 