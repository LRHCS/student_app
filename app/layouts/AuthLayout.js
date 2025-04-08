"use client";
import { createClientComponentClient } from '@supabase/auth-helpers-nextjs';
import { useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import dynamic from 'next/dynamic';

// Dynamically import the TrialBanner component
const TrialBanner = dynamic(() => import('../components/TrialBanner'), {
  ssr: false,
  loading: () => null
});

export default function AuthLayout({ children }) {
    const router = useRouter();
    const supabase = createClientComponentClient();
    const [isTrialUser, setIsTrialUser] = useState(false);
    const [loading, setLoading] = useState(true);

    useEffect(() => {
        const { data: { subscription } } = supabase.auth.onAuthStateChange((event, session) => {
            if (event === 'SIGNED_OUT') {
                router.push('/');
            }
        });

        // Check if user is on trial
        const checkTrialStatus = async () => {
            try {
                const { data: { user } } = await supabase.auth.getUser();
                
                if (user) {
                    const { data: profile } = await supabase
                        .from('profiles')
                        .select('subscription_status')
                        .eq('id', user.id)
                        .single();
                    
                    setIsTrialUser(profile?.subscription_status === 'trial');
                }
            } catch (error) {
                console.error('Error checking trial status:', error);
            } finally {
                setLoading(false);
            }
        };

        checkTrialStatus();

        return () => subscription.unsubscribe();
    }, [router, supabase]);

    return (
        <>
            {!loading && isTrialUser && <TrialBanner />}
            {children}
        </>
    );
} 