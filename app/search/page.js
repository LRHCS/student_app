'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { FiSearch, FiBook, FiFileText, FiClipboard } from 'react-icons/fi';
import SemanticSearch from '../components/SemanticSearch';

export default function SearchPage() {
  const router = useRouter();
  const [searchType, setSearchType] = useState('lessons');

  // Handle selecting a search result
  const handleResultSelect = (result) => {
    if (searchType === 'lessons') {
      router.push(`/lessons/${result.id}`);
    } else if (searchType === 'exams') {
      router.push(`/exams/${result.id}`);
    }
  };

  return (
    <main className="min-h-screen bg-gradient-to-b from-blue-50 to-white">
      <div className="max-w-6xl mx-auto px-4 py-12">
        <div className="text-center mb-10">
          <h1 className="text-3xl font-bold text-gray-900 mb-4">
            Semantic Search
          </h1>
          <p className="text-lg text-gray-600 max-w-2xl mx-auto">
            Search across your lessons and exams using AI-powered semantic search
            to find exactly what you're looking for.
          </p>
        </div>

        <div className="bg-white rounded-xl shadow-md p-6 mb-8">
          <div className="flex flex-wrap justify-center gap-4 mb-6">
            <button
              onClick={() => setSearchType('lessons')}
              className={`flex items-center px-5 py-3 rounded-lg ${
                searchType === 'lessons'
                  ? 'bg-blue-100 text-blue-700 border-2 border-blue-300'
                  : 'bg-gray-100 text-gray-700 hover:bg-gray-200'
              } transition-colors`}
            >
              <FiFileText className="mr-2" />
              Lessons
            </button>
            
            <button
              onClick={() => setSearchType('exams')}
              className={`flex items-center px-5 py-3 rounded-lg ${
                searchType === 'exams'
                  ? 'bg-green-100 text-green-700 border-2 border-green-300'
                  : 'bg-gray-100 text-gray-700 hover:bg-gray-200'
              } transition-colors`}
            >
              <FiBook className="mr-2" />
              Exams
            </button>
          </div>

          <div className="flex justify-center">
            <SemanticSearch
              searchType={searchType}
              onResultSelect={handleResultSelect}
              placeholder={`Search your ${searchType}...`}
              maxResults={10}
            />
          </div>
        </div>

        <div className="bg-gray-50 rounded-xl p-6 border border-gray-200">
          <h2 className="text-xl font-semibold text-gray-800 mb-4">
            How Semantic Search Works
          </h2>
          
          <div className="grid md:grid-cols-3 gap-6">
            <div className="bg-white p-5 rounded-lg shadow-sm">
              <div className="h-12 w-12 rounded-full bg-blue-100 flex items-center justify-center mb-4">
                <FiSearch className="text-blue-500 text-xl" />
              </div>
              <h3 className="text-lg font-medium text-gray-800 mb-2">
                Natural Language Understanding
              </h3>
              <p className="text-gray-600">
                Our AI understands the meaning behind your search, not just keywords, giving you more accurate results.
              </p>
            </div>
            
            <div className="bg-white p-5 rounded-lg shadow-sm">
              <div className="h-12 w-12 rounded-full bg-green-100 flex items-center justify-center mb-4">
                <FiClipboard className="text-green-500 text-xl" />
              </div>
              <h3 className="text-lg font-medium text-gray-800 mb-2">
                Finds Related Content
              </h3>
              <p className="text-gray-600">
                Search finds conceptually similar content even when words don't exactly match what you're looking for.
              </p>
            </div>
            
            <div className="bg-white p-5 rounded-lg shadow-sm">
              <div className="h-12 w-12 rounded-full bg-purple-100 flex items-center justify-center mb-4">
                <FiFileText className="text-purple-500 text-xl" />
              </div>
              <h3 className="text-lg font-medium text-gray-800 mb-2">
                Deep Content Analysis
              </h3>
              <p className="text-gray-600">
                Advanced AI embeddings allow the search to understand complex relationships in your educational content.
              </p>
            </div>
          </div>
        </div>
      </div>
    </main>
  );
} 