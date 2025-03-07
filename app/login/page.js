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

// Import the Login component and necessary dependencies
import Login from '../components/Login/Login'; 
import { createServerComponentClient } from '@supabase/auth-helpers-nextjs';
import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';

export default async function LoginPage() {
    const supabase = createServerComponentClient({ cookies });
    
    // Check session on server
    const { data: { session } } = await supabase.auth.getSession();
    
    if (session) {
        // Redirect to dashboard if already authenticated
        redirect('/dashboard');
    }

    return <Login />;
} 