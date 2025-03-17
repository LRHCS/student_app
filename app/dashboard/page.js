import { viewport } from '../config/viewport';
import { sharedMetadata } from '../config/metadata';

export { viewport };

export const metadata = {
    ...sharedMetadata,
    title: 'Dashboard | LearnInDoo',
    description: 'Access your personalized dashboard and manage your profile on LearnInDoo.',
    openGraph: {
        ...sharedMetadata.openGraph,
        title: 'Dashboard | LearnInDoo',
        description: 'Access your personalized dashboard and manage your profile on LearnInDoo.',
    },
    twitter: {
        ...sharedMetadata.twitter,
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