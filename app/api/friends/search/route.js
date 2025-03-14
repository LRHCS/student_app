import { createRouteHandlerClient } from '@supabase/auth-helpers-nextjs';
import { cookies } from 'next/headers';
import { NextResponse } from 'next/server';

// GET: Search for users by display name or email
export async function GET(request) {
  const supabase = createRouteHandlerClient({ cookies });
  
  try {
    // Get current user session
    const { data: { session } } = await supabase.auth.getSession();
    
    if (!session) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }
    
    // Get search query from URL params
    const url = new URL(request.url);
    const query = url.searchParams.get('query');
    
    if (!query || query.length < 3) {
      return NextResponse.json({ error: 'Search query must be at least 3 characters' }, { status: 400 });
    }
    
    // Get user's current friends
    const { data: userData, error: userError } = await supabase
      .from('profiles')
      .select('friends')
      .eq('id', session.user.id)
      .single();
    
    if (userError) {
      return NextResponse.json({ error: 'Failed to fetch user data' }, { status: 500 });
    }
    
    const currentFriends = userData.friends || [];
    
    // Search for users by display name or email
    const { data: searchResults, error: searchError } = await supabase
      .from('profiles')
      .select('id, display_name, avatar, email, xp')
      .or(`display_name.ilike.%${query}%,email.ilike.%${query}%`)
      .neq('id', session.user.id) // Exclude current user
      .limit(10);
    
    if (searchError) {
      return NextResponse.json({ error: 'Failed to search users' }, { status: 500 });
    }
    
    // Add isFriend flag to each result
    const resultsWithFriendStatus = searchResults.map(user => ({
      ...user,
      isFriend: currentFriends.includes(user.id)
    }));
    
    return NextResponse.json({ users: resultsWithFriendStatus || [] });
  } catch (error) {
    console.error('Error searching users:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
} 