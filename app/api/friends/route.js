import { createRouteHandlerClient } from '@supabase/auth-helpers-nextjs';
import { cookies } from 'next/headers';
import { NextResponse } from 'next/server';

// GET: Fetch friends list
export async function GET(request) {
  const supabase = createRouteHandlerClient({ cookies });
  
  try {
    // Get current user session
    const { data: { session } } = await supabase.auth.getSession();
    
    if (!session) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }
    
    // Get user's friends list
    const { data: userData, error: userError } = await supabase
      .from('profiles')
      .select('friends')
      .eq('id', session.user.id)
      .single();
    
    if (userError) {
      return NextResponse.json({ error: 'Failed to fetch friends list' }, { status: 500 });
    }
    
    const friendIds = userData.friends || [];
    
    if (friendIds.length === 0) {
      return NextResponse.json({ friends: [] });
    }
    
    // Get friend profiles
    const { data: friendsData, error: friendsError } = await supabase
      .from('profiles')
      .select('id, display_name, avatar, xp')
      .in('id', friendIds);
    
    if (friendsError) {
      return NextResponse.json({ error: 'Failed to fetch friend profiles' }, { status: 500 });
    }
    
    return NextResponse.json({ friends: friendsData || [] });
  } catch (error) {
    console.error('Error fetching friends:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}

// POST: Add a friend
export async function POST(request) {
  const supabase = createRouteHandlerClient({ cookies });
  
  try {
    // Get current user session
    const { data: { session } } = await supabase.auth.getSession();
    
    if (!session) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }
    
    // Get request body
    const { friendId } = await request.json();
    
    if (!friendId) {
      return NextResponse.json({ error: 'Friend ID is required' }, { status: 400 });
    }
    
    // Check if friend exists
    const { data: friendData, error: friendError } = await supabase
      .from('profiles')
      .select('id')
      .eq('id', friendId)
      .single();
    
    if (friendError || !friendData) {
      return NextResponse.json({ error: 'Friend not found' }, { status: 404 });
    }
    
    // Get current friends list
    const { data: userData, error: userError } = await supabase
      .from('profiles')
      .select('friends')
      .eq('id', session.user.id)
      .single();
    
    if (userError) {
      return NextResponse.json({ error: 'Failed to fetch user data' }, { status: 500 });
    }
    
    const currentFriends = userData.friends || [];
    
    // Check if already friends
    if (currentFriends.includes(friendId)) {
      return NextResponse.json({ error: 'Already friends with this user' }, { status: 400 });
    }
    
    // Add friend to list
    const updatedFriends = [...currentFriends, friendId];
    
    const { error: updateError } = await supabase
      .from('profiles')
      .update({ friends: updatedFriends })
      .eq('id', session.user.id);
    
    if (updateError) {
      return NextResponse.json({ error: 'Failed to add friend' }, { status: 500 });
    }
    
    // Also add current user to friend's list (mutual friendship)
    const { data: friendsFriends, error: friendsFriendsError } = await supabase
      .from('profiles')
      .select('friends')
      .eq('id', friendId)
      .single();
    
    if (!friendsFriendsError) {
      const friendsCurrentFriends = friendsFriends.friends || [];
      
      if (!friendsCurrentFriends.includes(session.user.id)) {
        const friendsUpdatedFriends = [...friendsCurrentFriends, session.user.id];
        
        await supabase
          .from('profiles')
          .update({ friends: friendsUpdatedFriends })
          .eq('id', friendId);
      }
    }
    
    return NextResponse.json({ success: true, message: 'Friend added successfully' });
  } catch (error) {
    console.error('Error adding friend:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}

// DELETE: Remove a friend
export async function DELETE(request) {
  const supabase = createRouteHandlerClient({ cookies });
  
  try {
    // Get current user session
    const { data: { session } } = await supabase.auth.getSession();
    
    if (!session) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }
    
    // Get URL params
    const url = new URL(request.url);
    const friendId = url.searchParams.get('friendId');
    
    if (!friendId) {
      return NextResponse.json({ error: 'Friend ID is required' }, { status: 400 });
    }
    
    // Get current friends list
    const { data: userData, error: userError } = await supabase
      .from('profiles')
      .select('friends')
      .eq('id', session.user.id)
      .single();
    
    if (userError) {
      return NextResponse.json({ error: 'Failed to fetch user data' }, { status: 500 });
    }
    
    const currentFriends = userData.friends || [];
    
    // Check if they are friends
    if (!currentFriends.includes(friendId)) {
      return NextResponse.json({ error: 'Not friends with this user' }, { status: 400 });
    }
    
    // Remove friend from list
    const updatedFriends = currentFriends.filter(id => id !== friendId);
    
    const { error: updateError } = await supabase
      .from('profiles')
      .update({ friends: updatedFriends })
      .eq('id', session.user.id);
    
    if (updateError) {
      return NextResponse.json({ error: 'Failed to remove friend' }, { status: 500 });
    }
    
    // Also remove current user from friend's list (mutual unfriending)
    const { data: friendsFriends, error: friendsFriendsError } = await supabase
      .from('profiles')
      .select('friends')
      .eq('id', friendId)
      .single();
    
    if (!friendsFriendsError) {
      const friendsCurrentFriends = friendsFriends.friends || [];
      
      if (friendsCurrentFriends.includes(session.user.id)) {
        const friendsUpdatedFriends = friendsCurrentFriends.filter(id => id !== session.user.id);
        
        await supabase
          .from('profiles')
          .update({ friends: friendsUpdatedFriends })
          .eq('id', friendId);
      }
    }
    
    return NextResponse.json({ success: true, message: 'Friend removed successfully' });
  } catch (error) {
    console.error('Error removing friend:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
} 