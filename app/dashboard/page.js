// Added SEO meta tags using metadata export for Next.js
export const metadata = {
    title: 'Dashboard | LearnInDoo',
    description: 'Access your personalized dashboard and manage your profile on LearnInDoo.',
    openGraph: {
        title: 'Dashboard | LearnInDoo',
        description: 'Access your personalized dashboard and manage your profile on LearnInDoo.',
        url: 'https://yourdomain.com', // Replace with your actual domain
    },
    twitter: {
        card: 'summary_large_image',
        site: '@your_twitter_handle', // Replace with your Twitter handle
        title: 'Dashboard | LearnInDoo',
        description: 'Access your personalized dashboard and manage your profile on LearnInDoo.'
    }
};


import { createServerComponentClient } from '@supabase/auth-helpers-nextjs';
import { cookies } from 'next/headers';
import DashboardClient from './DashboardClient';
import { loadDashboardData } from "../utils/loadDashboardData";
import LoadingCard from '../components/LoadingCard';
import { redirect } from 'next/navigation';


// Marking the component as async allows us to await the cookies API
export default async function DashboardPage() {
    const cookieStore = cookies();
    const supabase = createServerComponentClient({ cookies: () => cookieStore });

    // More secure authentication check
    const {
        data: { user },
        error: userError
    } = await supabase.auth.getUser();

    if (userError || !user) {
        console.error('Auth error:', userError);
        redirect('/');
    }

    const initialData = await loadDashboardData();
    const calendarData = await loadDashboardData();
    
    return (
        <div className="min-h-screen">
                <DashboardClient initialData={initialData} calendarData={calendarData} useFallback={<LoadingCard />} />
        </div>
    )
} 