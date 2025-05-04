import { viewport } from './config/viewport';
import { sharedMetadata } from './config/metadata';

export { viewport };

export const metadata = {
    ...sharedMetadata,
    title: 'Learnindoo - The Everything App with AI, For Students',
    description: 'Transform your study experience with Learnindoo, an all-in-one platform with AI-powered notes, study routines, mind maps, and practice materials.',
    openGraph: {
        ...sharedMetadata.openGraph,
        title: 'Learnindoo - The Everything App with AI, For Students',
        description: 'Transform your study experience with Learnindoo, an all-in-one platform with AI-powered notes, study routines, mind maps, and practice materials.',
        url: 'https://learnindoo.com',
    },
    twitter: {
        ...sharedMetadata.twitter,
        card: 'summary_large_image',
        site: '@learnindoo',
        title: 'Learnindoo - The Everything App with AI, For Students',
        description: 'Transform your study experience with Learnindoo, an all-in-one platform with AI-powered notes, study routines, mind maps, and practice materials.'
    },
    // Meta tags to explicitly prevent Dark Reader and similar extensions from affecting the landing page
    other: {
        'darkreader-lock': 'true',
        'darkreader': 'disable',
        'color-scheme': 'light only',
        'theme-color': '#ffffff'
    }
};

import { createServerComponentClient } from '@supabase/auth-helpers-nextjs';
import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';
import dynamic from 'next/dynamic';

// Dynamically import the LandingPage component with SSR disabled
const LandingPage = dynamic(() => import('./components/Landing/LandingPage'), { ssr: true });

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
