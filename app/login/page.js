// Added SEO meta tags using metadata export for Next.js
export const metadata = {
    title: 'Login | Learnindoo',
    description: 'Sign in to access your personalized dashboard and manage your profile on Learnindoo.',
    openGraph: {
        title: 'Login | Learnindoo',
        description: 'Sign in to access your personalized dashboard and manage your profile on Learnindoo.',
        url: 'https://learnindoo.com', 
    },
    twitter: {
        card: 'summary_large_image',
        site: '@learnindoo',
        title: 'Login | Learnindoo',
        description: 'Sign in to access your personalized dashboard and manage your profile on Learnindoo.'
    }
};

// Import the AuthFlow component and necessary dependencies
import AuthFlow from '../components/Login/AuthFlow'; 
import { createServerComponentClient } from '@supabase/auth-helpers-nextjs';
import { cookies } from 'next/headers';

export default async function LoginPage() {
    const supabase = createServerComponentClient({ cookies });
    
    // Check session on server
    const { data: { session } } = await supabase.auth.getSession();
    
    // Check if user is invited
    let isInvited = false;
    if (session) {
        // Check invite status on the server
        // This is just a backup check - main logic is handled in client components
        // We'll still render the AuthFlow component to let it handle the invite verification
        try {
            // We could check for cookies or other server-side storage here if needed
            // For now, we'll just check the auth session and let AuthFlow handle the rest
        } catch (error) {
            console.error('Error checking invite status:', error);
        }
    }

    return <AuthFlow />;
} 