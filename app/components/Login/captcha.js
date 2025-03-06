'use client'

import { useEffect, useRef } from 'react'

export default function Captcha({ setCaptchaToken }) {
  const captchaRef = useRef(null)
  const scriptRef = useRef(null)
  const widgetId = useRef(null)

  useEffect(() => {
    // Load Turnstile only once when component mounts
    const loadTurnstile = async () => {
      if (typeof window !== 'undefined' && !window.turnstile) {
        scriptRef.current = document.createElement('script')
        scriptRef.current.src = 'https://challenges.cloudflare.com/turnstile/v0/api.js'
        scriptRef.current.async = true
        scriptRef.current.defer = true
        document.body.appendChild(scriptRef.current)
      }

      // Wait for Turnstile to be loaded
      while (!window.turnstile) {
        await new Promise(resolve => setTimeout(resolve, 100))
      }

      // Only render if not already rendered
      if (captchaRef.current && !widgetId.current) {
        widgetId.current = window.turnstile.render(captchaRef.current, {
          sitekey: process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY,
          callback: function(token) {
            setCaptchaToken(token)
          },
        })
      }
    }

    loadTurnstile()

    // Cleanup function
    return () => {
      if (widgetId.current) {
        window.turnstile?.remove(widgetId.current)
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

  return <div ref={captchaRef} className="mt-4 flex justify-center" />
}
