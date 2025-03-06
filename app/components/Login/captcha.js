'use client'

import { useEffect, useRef, useState } from 'react'

export default function Captcha({ setCaptchaToken }) {
  const captchaRef = useRef(null)
  const scriptRef = useRef(null)
  const widgetId = useRef(null)
  const [isLoading, setIsLoading] = useState(true)
  const [error, setError] = useState(null)

  useEffect(() => {
    // Load Turnstile only once when component mounts
    const loadTurnstile = async () => {
      try {
        setIsLoading(true)
        setError(null)

        if (typeof window !== 'undefined' && !window.turnstile) {
          // Remove any existing script to avoid duplicates
          const existingScript = document.querySelector('script[src*="turnstile/v0/api.js"]')
          if (existingScript) {
            existingScript.remove()
          }

          // Create and append the script
          scriptRef.current = document.createElement('script')
          scriptRef.current.src = 'https://challenges.cloudflare.com/turnstile/v0/api.js'
          scriptRef.current.async = true
          scriptRef.current.defer = true
          scriptRef.current.onerror = () => {
            setError('Failed to load captcha. Please refresh the page.')
            setIsLoading(false)
          }
          document.body.appendChild(scriptRef.current)
        }

        // Wait for Turnstile to be loaded with a timeout
        let attempts = 0
        const maxAttempts = 50 // 5 seconds max wait time
        
        while (!window.turnstile && attempts < maxAttempts) {
          await new Promise(resolve => setTimeout(resolve, 100))
          attempts++
        }

        if (!window.turnstile) {
          throw new Error('Turnstile failed to load after timeout')
        }

        // Only render if not already rendered
        if (captchaRef.current && !widgetId.current) {
          widgetId.current = window.turnstile.render(captchaRef.current, {
            sitekey: process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY,
            callback: function(token) {
              setCaptchaToken(token)
            },
            'expired-callback': function() {
              setCaptchaToken(null)
            },
            'error-callback': function() {
              setError('Captcha error occurred. Please try again.')
              setCaptchaToken(null)
            }
          })
        }

        setIsLoading(false)
      } catch (err) {
        console.error('Captcha loading error:', err)
        setError('Failed to initialize captcha. Please refresh the page.')
        setIsLoading(false)
      }
    }

    loadTurnstile()

    // Cleanup function
    return () => {
      if (widgetId.current) {
        try {
          window.turnstile?.remove(widgetId.current)
        } catch (err) {
          console.error('Error removing turnstile widget:', err)
        }
        widgetId.current = null
      }
      
      if (scriptRef.current) {
        scriptRef.current.remove()
        scriptRef.current = null
      }
      
      // Reset the token when component unmounts
      setCaptchaToken(null)
    }
  }, [setCaptchaToken])

  return (
    <div className="mt-4">
      {isLoading && (
        <div className="flex justify-center items-center h-[65px] bg-gray-50 rounded border border-gray-200">
          <div className="animate-spin rounded-full h-6 w-6 border-t-2 border-b-2 border-indigo-600"></div>
        </div>
      )}
      
      {error && (
        <div className="text-red-500 text-sm text-center mb-2">
          {error}
        </div>
      )}
      
      <div 
        ref={captchaRef} 
        className={`flex justify-center ${isLoading ? 'hidden' : 'block'}`} 
      />
    </div>
  )
}
