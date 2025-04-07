'use client'

import { useRouter } from 'next/navigation'
import InviteCode from './InviteCode'

export default function InviteCodeWrapper() {
  const router = useRouter()

  const handleVerified = () => {
    router.refresh()
    router.push('/dashboard')
  }

  return <InviteCode onVerified={handleVerified} />
} 