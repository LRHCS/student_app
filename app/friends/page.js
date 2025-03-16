'use client';

import { useState, useEffect } from 'react';
import { useUser } from '../contexts/UserContext';
import FriendsManager from '../components/Friends/FriendsManager';
import { FiUsers } from 'react-icons/fi';
import Link from 'next/link';
import { FiArrowLeft } from 'react-icons/fi';

export default function FriendsPage() {
  const { user, loading } = useUser();
  const [pageLoading, setPageLoading] = useState(true);

  useEffect(() => {
    if (!loading) {
      setPageLoading(false);
    }
  }, [loading]);

  if (pageLoading) {
    return (
      <div className="flex justify-center items-center min-h-screen">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-500"></div>
      </div>
    );
  }

  if (!user) {
    return (
      <div className="flex flex-col items-center justify-center min-h-screen p-4">
        <div className="text-center">
          <FiUsers className="mx-auto h-16 w-16 text-gray-400 dark:text-gray-500 mb-4" />
          <h2 className="text-2xl font-bold mb-2">Please sign in</h2>
          <p className="text-gray-600 dark:text-gray-400 mb-6">
            You need to be signed in to view and manage your friends.
          </p>
          <a
            href="/login"
            className="inline-flex items-center px-4 py-2 border border-transparent rounded-md shadow-sm text-sm font-medium text-white bg-blue-600 hover:bg-blue-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-blue-500"
          >
            Sign In
          </a>
        </div>
      </div>
    );
  }

  return (
    <div className="container mx-auto px-4 py-8 max-w-4xl">
      <a onClick={() => router.back()} className="fixed top-0 left-0 p-4 flex items-center">
        <FiArrowLeft className="w-5 h-5 mr-2" />
        Back to Dashboard
      </a>
      <div className="mb-8">
        <h1 className="text-3xl font-bold mb-2">Friends</h1>
        <p className="text-gray-600 dark:text-gray-400">
          Connect with other students, share study materials, and learn together.
        </p>
      </div>
      
      <FriendsManager />
      
      <div className="bg-white dark:bg-gray-800 rounded-lg shadow-md p-6">
        <h2 className="text-2xl font-bold mb-4">Benefits of Adding Friends</h2>
        
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <div className="p-4 border border-gray-200 dark:border-gray-700 rounded-lg">
            <div className="flex items-center mb-3">
              <div className="bg-blue-100 dark:bg-blue-900 p-2 rounded-full mr-3">
                <svg className="w-6 h-6 text-blue-500 dark:text-blue-300" fill="none" stroke="currentColor" viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 6v6m0 0v6m0-6h6m-6 0H6" />
                </svg>
              </div>
              <h3 className="text-lg font-medium">Share Study Materials</h3>
            </div>
            <p className="text-gray-600 dark:text-gray-400">
              Easily share your notes, flashcards, and study guides with friends to help each other learn.
            </p>
          </div>
          
          <div className="p-4 border border-gray-200 dark:border-gray-700 rounded-lg">
            <div className="flex items-center mb-3">
              <div className="bg-green-100 dark:bg-green-900 p-2 rounded-full mr-3">
                <svg className="w-6 h-6 text-green-500 dark:text-green-300" fill="none" stroke="currentColor" viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 10V3L4 14h7v7l9-11h-7z" />
                </svg>
              </div>
              <h3 className="text-lg font-medium">Stay Motivated</h3>
            </div>
            <p className="text-gray-600 dark:text-gray-400">
              See your friends' progress and achievements to stay motivated and accountable in your studies.
            </p>
          </div>
          
          <div className="p-4 border border-gray-200 dark:border-gray-700 rounded-lg">
            <div className="flex items-center mb-3">
              <div className="bg-purple-100 dark:bg-purple-900 p-2 rounded-full mr-3">
                <svg className="w-6 h-6 text-purple-500 dark:text-purple-300" fill="none" stroke="currentColor" viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17 20h5v-2a3 3 0 00-5.356-1.857M17 20H7m10 0v-2c0-.656-.126-1.283-.356-1.857M7 20H2v-2a3 3 0 015.356-1.857M7 20v-2c0-.656.126-1.283.356-1.857m0 0a5.002 5.002 0 019.288 0M15 7a3 3 0 11-6 0 3 3 0 016 0zm6 3a2 2 0 11-4 0 2 2 0 014 0zM7 10a2 2 0 11-4 0 2 2 0 014 0z" />
                </svg>
              </div>
              <h3 className="text-lg font-medium">Form Study Groups</h3>
            </div>
            <p className="text-gray-600 dark:text-gray-400">
              Create study groups with your friends to collaborate on difficult topics and prepare for exams together.
            </p>
          </div>
          
          <div className="p-4 border border-gray-200 dark:border-gray-700 rounded-lg">
            <div className="flex items-center mb-3">
              <div className="bg-yellow-100 dark:bg-yellow-900 p-2 rounded-full mr-3">
                <svg className="w-6 h-6 text-yellow-500 dark:text-yellow-300" fill="none" stroke="currentColor" viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
                </svg>
              </div>
              <h3 className="text-lg font-medium">Track Progress Together</h3>
            </div>
            <p className="text-gray-600 dark:text-gray-400">
              Compare learning progress with friends and celebrate achievements together as you advance in your studies.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
} 