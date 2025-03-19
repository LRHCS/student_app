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
      console.error('Error fetching user data:', userError);
      return NextResponse.json({ error: 'Failed to fetch user data' }, { status: 500 });
    }
    
    const currentFriends = userData.friends || [];
    
    // Search for users by display name or email with improved pattern matching
    const { data: searchResults, error: searchError } = await supabase
      .from('profiles')
      .select('id, display_name, avatar, email, xp')
      .or(`display_name.ilike.%${query}%,email.ilike.%${query}%`)
      .neq('id', session.user.id) // Exclude current user
      .order('xp', { ascending: false }) // Order by XP (highest first)
      .limit(20); // Increase limit for more results
    
    if (searchError) {
      console.error('Error searching users:', searchError);
      return NextResponse.json({ error: 'Failed to search users' }, { status: 500 });
    }
    
    if (!searchResults || searchResults.length === 0) {
      return NextResponse.json({ users: [], message: 'No users found matching your search' });
    }
    
    // Add isFriend and isPending flags to each result
    const resultsWithFriendStatus = searchResults.map(user => {
      // Find this user in the friends list
      const friendship = Array.isArray(currentFriends) 
        ? currentFriends.find(f => typeof f === 'object' && f.uid === user.id)
        : null;
      
      // Check if there's a confirmed friendship
      const isFriend = friendship && friendship.confirmed;
      
      // Check if there's a pending outgoing request (user is the sender)
      const isPending = friendship && !friendship.confirmed && friendship.sender;
      
      return {
        ...user,
        isFriend: !!isFriend,
        isPending: !!isPending
      };
    });
    
    console.log(`Found ${resultsWithFriendStatus.length} users matching query "${query}"`);
    
    return NextResponse.json({ users: resultsWithFriendStatus || [] });
  } catch (error) {
    console.error('Error searching users:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
} 