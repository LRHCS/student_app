import Link from 'next/link'
import { FaArrowLeft } from 'react-icons/fa6'
import { PiBookOpenTextLight, PiNotePencilLight } from 'react-icons/pi'
import { LuPencilRuler } from 'react-icons/lu'

export const metadata = {
  title: 'Page Not Found - Learnindoo',
  description: 'Sorry, the page you are looking for does not exist. Return to Learnindoo, your Learnindoo - The Everything App with AI, For Students.',
};

export default function NotFound() {
  return (
    <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-indigo-50 to-purple-500 dark:from-gray-900 dark:to-gray-800">
      <div className="w-full max-w-2xl px-4 py-8 text-center">
        {/* Animated Illustration */}
        <div className="relative w-64 h-64 mx-auto mb-8">
          {/* Floating Books Animation */}
          <div className="absolute inset-0 flex items-center justify-center animate-[float_3s_ease-in-out_infinite]">
            <PiBookOpenTextLight className="w-32 h-32 text-indigo-500 transform -rotate-12" />
          </div>
          <div className="absolute inset-0 flex items-center justify-center animate-[float_3s_ease-in-out_1s_infinite]">
            <PiNotePencilLight className="w-24 h-24 text-purple-500 transform translate-x-16 rotate-12" />
          </div>
          <div className="absolute inset-0 flex items-center justify-center animate-[float_3s_ease-in-out_2s_infinite]">
            <LuPencilRuler className="w-20 h-20 text-pink-500 transform -translate-x-16 -rotate-6" />
          </div>
          
          {/* 404 Text Overlay */}
          <div className="absolute inset-0 flex items-center justify-center">
            <h1 className="text-8xl font-black text-gray-900/10 dark:text-white/10">
              404
            </h1>
          </div>
        </div>

        {/* Content */}
        <h2 className="text-4xl font-bold text-gray-800 dark:text-white mb-4">
          Oops! Study Break?
        </h2>
        
        <div className="w-32 h-1 bg-gradient-to-r from-indigo-500 to-purple-500 mx-auto mb-6 rounded-full" />
        
        <p className="text-lg text-gray-600 dark:text-gray-300 mb-8 max-w-md mx-auto">
          Looks like this page is still in the study hall. Let's head back to your learning dashboard!
        </p>

        <Link 
          href="/" 
          className="inline-flex items-center px-6 py-3 text-base font-medium text-white bg-gradient-to-r from-indigo-500 to-purple-500 rounded-lg transition-all duration-200 hover:scale-105 hover:shadow-lg"
        >
          <FaArrowLeft className="w-4 h-4 mr-2" />
          Back to Dashboard
        </Link>
      </div>
    </div>
  )
} 