'use client'

import { useState } from 'react'
import { createClientComponentClient } from '@supabase/auth-helpers-nextjs'
import { FaLock, FaArrowRight } from 'react-icons/fa'

export default function InviteCode({ onVerified }) {
  const [code, setCode] = useState('')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState(null)
  const supabase = createClientComponentClient()

  const handleSubmit = async (e) => {
    e.preventDefault()
    if (!code.trim()) {
      setError('Please enter an invite code')
      return
    }

    setLoading(true)
    setError(null)

    try {
      // Query the invite_code table to check if the code exists
      const { data, error } = await supabase
        .from('invite_code')
        .select('code')
        .eq('code', code.trim())
        .single()

      if (error) throw error
      
      if (data) {
        // Store the verified status in localStorage
        localStorage.setItem('inviteVerified', 'true')
        
        // Call the callback function
        onVerified()
      } else {
        setError('Invalid invite code. Please try again.')
      }
    } catch (error) {
      console.error('Error verifying invite code:', error)
      setError('Error verifying code. Please try again.')
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="min-h-screen flex items-center justify-center bg-gray-50 dark:bg-background-900 py-12 px-4 sm:px-6 lg:px-8">
      <div className="max-w-md w-full space-y-8">
        <div>
          <h2 className="mt-6 text-center text-3xl font-extrabold">
            Enter Invite Code
          </h2>
          <p className="mt-2 text-center text-sm text-gray-600 dark:text-gray-400">
            Please enter your invite code to continue
          </p>
        </div>
        
        {error && (
          <div className="bg-red-100 dark:bg-red-900/30 border border-red-400 dark:border-red-700 text-red-700 dark:text-red-400 px-4 py-3 rounded relative" role="alert">
            <span className="block sm:inline">{error}</span>
          </div>
        )}

        <form onSubmit={handleSubmit} className="mt-8 space-y-6">
          <div className="rounded-md shadow-sm">
            <div className="flex items-center border-2 p-2 rounded-md">
              <FaLock className="text-gray-500 mr-2" />
              <input
                id="invite-code"
                name="invite-code"
                type="text"
                required
                className="appearance-none block w-full px-3 py-2 border-0 text-gray-900 placeholder-gray-500 focus:outline-none focus:z-10 sm:text-sm bg-transparent"
                placeholder="Enter your invite code"
                value={code}
                onChange={(e) => setCode(e.target.value)}
              />
            </div>
          </div>

          <div>
            <button
              type="submit"
              disabled={loading}
              className="group relative w-full flex justify-center py-3 px-4 border border-transparent text-sm font-medium rounded-md text-white bg-indigo-600 hover:bg-indigo-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-indigo-500"
            >
              {loading ? (
                <span className="flex items-center">
                  <svg className="animate-spin -ml-1 mr-3 h-5 w-5 text-white" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
                    <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                    <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                  </svg>
                  Verifying...
                </span>
              ) : (
                <span className="flex items-center justify-center">
                  Continue
                  <FaArrowRight className="ml-2" />
                </span>
              )}
            </button>
          </div>
        </form>
      </div>
    </div>
  )
} 