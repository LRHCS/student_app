import Link from 'next/link'
import { FaLeftLong } from 'react-icons/fa6'

export default function NotFound() {
  return (
    <div className="min-h-screen flex items-center justify-center bg-gradient-to-b from-gray-50 to-gray-100 dark:from-gray-900 dark:to-gray-800">
      <div className="text-center px-6">
        <h1 className="text-9xl font-bold text-gray-800 dark:text-gray-100 mb-4">404</h1>
        <div className="w-24 h-1 bg-indigo-600 mx-auto mb-8 rounded-full"></div>
        
        <h2 className="text-3xl font-semibold text-gray-700 dark:text-gray-200 mb-4">
          Page Not Found
        </h2>
        
        <p className="text-gray-600 dark:text-gray-300 mb-8 max-w-md mx-auto">
          Oops! The page you're looking for seems to have gone on a study break. 
          Let's get you back to where you need to be.
        </p>

        <Link 
          href="/" 
          className="inline-flex items-center px-6 py-3 text-base font-medium text-white bg-indigo-600 hover:bg-indigo-700 rounded-lg transition duration-150 ease-in-out shadow-md hover:shadow-lg"
        >
          <FaLeftLong className="w-5 h-5 mr-2" />
          Back to Home
        </Link>
      </div>
    </div>
  )
} 