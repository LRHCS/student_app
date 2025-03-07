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

export default async function Page() {
    const supabase = createServerComponentClient({ cookies });
    
    // Check session on server
    const { data: { session } } = await supabase.auth.getSession();
    
    // User authentication status will be passed to the landing page
    // to conditionally render auth buttons
    return <LandingPage isAuthenticated={!!session} />;
}
