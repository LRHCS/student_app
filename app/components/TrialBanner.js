'use client'

import { useState, useEffect } from 'react'
import { createClientComponentClient } from '@supabase/auth-helpers-nextjs'
import { FaInfoCircle, FaCreditCard, FaTimes, FaExclamationTriangle } from 'react-icons/fa'
import { useRouter } from 'next/navigation'

export default function TrialBanner() {
  const [daysLeft, setDaysLeft] = useState(null)
  const [isVisible, setIsVisible] = useState(true)
  const [loading, setLoading] = useState(true)
  const [isExpired, setIsExpired] = useState(false)
  const [isExpiring, setIsExpiring] = useState(false)
  const supabase = createClientComponentClient()
  const router = useRouter()

  useEffect(() => {
    const checkTrialStatus = async () => {
      setLoading(true)
      try {
        const { data: { user } } = await supabase.auth.getUser()
        
        if (!user) {
          setIsVisible(false)
          return
        }

        const { data: profile } = await supabase
          .from('profiles')
          .select('subscription_status, trial_end_date')
          .eq('id', user.id)
          .single()

        if (profile?.subscription_status !== 'trial' || !profile?.trial_end_date) {
          setIsVisible(false)
          return
        }

        // Calculate days left in trial
        const trialEndDate = new Date(profile.trial_end_date)
        const today = new Date()
        const timeDiff = trialEndDate.getTime() - today.getTime()
        const daysDiff = Math.ceil(timeDiff / (1000 * 3600 * 24))
        
        if (daysDiff <= 0) {
          setIsExpired(true)
          setIsVisible(true)
          
          // Update status to none if expired
          await supabase
            .from('profiles')
            .update({ subscription_status: 'none' })
            .eq('id', user.id)
            
          // No need to redirect here as middleware will handle it
        } else {
          setDaysLeft(daysDiff)
          setIsVisible(true)
          setIsExpiring(daysDiff <= 2) // Mark as expiring soon if 2 or fewer days left
        }
      } catch (error) {
        console.error('Error checking trial status:', error)
        setIsVisible(false)
      } finally {
        setLoading(false)
      }
    }

    checkTrialStatus()
    
    // Recheck trial status every 12 hours
    const intervalId = setInterval(checkTrialStatus, 12 * 60 * 60 * 1000)
    return () => clearInterval(intervalId)
  }, [supabase])

  if (loading || !isVisible) {
    return null
  }

  const handleUpgradeClick = async () => {
    try {
      // Navigate to upgrade page
      router.push('/upgrade')
    } catch (error) {
      console.error('Error handling upgrade click:', error)
    }
  }

  return (
    <div className={`${isExpiring ? 'bg-gradient-to-r from-amber-600 to-amber-800' : 'bg-gradient-to-r from-violet-700 to-violet-900'} text-white py-2 px-4 relative`}>
      <div className="container mx-auto flex items-center justify-between">
        <div className="flex items-center">
          {isExpiring ? (
            <FaExclamationTriangle className="mr-2 text-amber-200" />
          ) : (
            <FaInfoCircle className="mr-2" />
          )}
          {isExpired ? (
            <p>Your free trial has ended. Upgrade now to continue using all features.</p>
          ) : isExpiring ? (
            <p>
              <span className="font-bold text-amber-200">Only {daysLeft} {daysLeft === 1 ? 'day' : 'days'}</span> left in your trial!
              Upgrade now to avoid losing access.
            </p>
          ) : (
            <p>
              <span className="font-bold">{daysLeft} {daysLeft === 1 ? 'day' : 'days'}</span> left in your free trial.
              Upgrade now to keep access to all features.
            </p>
          )}
        </div>
        <div className="flex items-center">
          <button
            onClick={handleUpgradeClick}
            className={`${isExpiring ? 'bg-amber-50 text-amber-900 hover:bg-amber-100' : 'bg-white text-violet-900 hover:bg-violet-100'} px-4 py-1 rounded-md text-sm font-medium flex items-center mr-4 transition`}
          >
            <FaCreditCard className="mr-1" />
            Upgrade Now
          </button>
          {!isExpired && (
            <button
              onClick={() => setIsVisible(false)}
              className="text-white hover:text-violet-200 focus:outline-none"
              aria-label="Close trial notification"
            >
              <FaTimes />
            </button>
          )}
        </div>
      </div>
    </div>
  )
} 