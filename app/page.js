// Modern landing page for Learnindoo
export const metadata = {
    title: 'Learnindoo - Modernize Your Learning Experience',
    description: 'Transform your study experience with Learnindoo, featuring advanced note-taking methods, study routines, pomodoro timers, and active recall techniques.',
    openGraph: {
        title: 'Learnindoo - Modernize Your Learning Experience',
        description: 'Transform your study experience with Learnindoo, featuring advanced note-taking methods, study routines, pomodoro timers, and active recall techniques.',
        url: 'https://learnindoo.com',
    },
    twitter: {
        card: 'summary_large_image',
        site: '@learnindoo',
        title: 'Learnindoo - Modernize Your Learning Experience',
        description: 'Transform your study experience with Learnindoo, featuring advanced note-taking methods, study routines, pomodoro timers, and active recall techniques.'
    }
};

import { createServerComponentClient } from '@supabase/auth-helpers-nextjs';
import { cookies } from 'next/headers';
import LandingPage from './components/Landing/LandingPage';
import { redirect } from 'next/navigation';

export default async function Page() {
    const cookieStore = cookies();
    const supabase = createServerComponentClient({ cookies: () => cookieStore });
    
    // Check user authentication more thoroughly
    const { data: { user }, error } = await supabase.auth.getUser();
    
    // If user is already authenticated, redirect to dashboard
    if (user && !error) {
        redirect('/dashboard');
    }

    // Only show landing page to non-authenticated users
    return <LandingPage />;
}
