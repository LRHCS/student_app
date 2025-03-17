'use client'

import { useState, useEffect } from 'react'
import { createClientComponentClient } from '@supabase/auth-helpers-nextjs'
import { useRouter } from 'next/navigation'
import Login from './Login'
import InviteCode from './InviteCode'

export default function AuthFlow() {
  const [isAuthenticated, setIsAuthenticated] = useState(false)
  const [isInviteVerified, setIsInviteVerified] = useState(false)
  const [loading, setLoading] = useState(true)
  const [user, setUser] = useState(null)
  
  const router = useRouter()
  const supabase = createClientComponentClient()

  useEffect(() => {
    const checkAuth = async () => {
      setLoading(true)
      
      // Check if invite code has been verified before
      const inviteVerified = localStorage.getItem('inviteVerified') === 'true'
      setIsInviteVerified(inviteVerified)
      
      // Check authentication status
      const { data: { session } } = await supabase.auth.getSession()
      if (session) {
        setIsAuthenticated(true)
        setUser(session.user)
        
        // If already authenticated and invite verified, redirect to dashboard
        if (inviteVerified) {
          router.push('/dashboard')
        }
      }
      
      setLoading(false)
    }
    
    checkAuth()
  }, [router, supabase])

  const handleAuthSuccess = (userData) => {
    setIsAuthenticated(true)
    setUser(userData)
  }

  const handleInviteVerified = () => {
    setIsInviteVerified(true)
    router.push('/dashboard')
  }

  // Show loading state
  if (loading) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center bg-gray-50 dark:bg-background-900">
        <div className="animate-spin rounded-full h-12 w-12 border-t-2 border-b-2 border-primary-600 mb-4"></div>
        <h2 className="text-xl font-semibold text-gray-800 dark:text-gray-200">Loading...</h2>
      </div>
    )
  }

  // If not authenticated, show login
  if (!isAuthenticated) {
    return <Login onAuthSuccess={handleAuthSuccess} />
  }
  
  // If authenticated but not invite verified, show invite code verification
  if (isAuthenticated && !isInviteVerified) {
    return <InviteCode onVerified={handleInviteVerified} />
  }
  
  // This should not happen, but just in case
  return (
    <div className="min-h-screen flex flex-col items-center justify-center bg-gray-50 dark:bg-background-900">
      <div className="animate-spin rounded-full h-12 w-12 border-t-2 border-b-2 border-primary-600 mb-4"></div>
      <h2 className="text-xl font-semibold text-gray-800 dark:text-gray-200">Redirecting to dashboard...</h2>
    </div>
  )
} 