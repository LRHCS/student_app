import { NextResponse } from 'next/server';

export async function GET() {
  // Only check if they exist, don't expose actual values
  const envStatus = {
    NEXT_PUBLIC_SUPABASE_URL: !!process.env.NEXT_PUBLIC_SUPABASE_URL,
    NEXT_PUBLIC_SUPABASE_ANON_KEY: !!process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY,
        NEXT_PUBLIC_ANTHROPIC_API_KEY: !!process.env.NEXT_PUBLIC_ANTHROPIC_API_KEY
  };

  return NextResponse.json({ 
    env_status: envStatus,
    timestamp: new Date().toISOString()
  });
} 