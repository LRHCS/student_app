import { createClientComponentClient } from '@supabase/auth-helpers-nextjs';

// Create Supabase client with debug logging
console.log('Creating Supabase client component...');
export const supabase = createClientComponentClient({
  supabaseUrl: process.env.NEXT_PUBLIC_SUPABASE_URL,
  supabaseKey: process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY,
  options: {
    realtime: {
      enabled: true,
    },
    db: {
      schema: 'public',
    },
  },
});
console.log('Supabase client created successfully');

// Add a debug method to test the client
export const testSupabaseConnection = async () => {
  try {
    console.log('Testing Supabase connection...');
    const { data, error } = await supabase.from('lessons').select('id').limit(1);
    
    if (error) {
      console.error('Supabase connection test failed:', error);
      return { success: false, error };
    }
    
    console.log('Supabase connection successful:', data);
    return { success: true, data };
  } catch (error) {
    console.error('Supabase connection test exception:', error);
    return { success: false, error };
  }
};