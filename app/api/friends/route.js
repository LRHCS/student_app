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
    
    // Get URL params to filter by request status
    const url = new URL(request.url);
    const requestType = url.searchParams.get('type'); // 'confirmed', 'incoming', 'outgoing', or 'all'
    
    // Get user's friends list
    const { data: userData, error: userError } = await supabase
      .from('profiles')
      .select('friends')
      .eq('id', session.user.id)
      .single();
    
    if (userError) {
      return NextResponse.json({ error: 'Failed to fetch friends list' }, { status: 500 });
    }
    
    const friendsData = userData.friends || [];
    let filteredFriendIds = [];
    let friendsResponse = { confirmed: [], incoming: [], outgoing: [] };
    
    if (friendsData.length === 0) {
      return NextResponse.json(requestType === 'all' ? friendsResponse : { friends: [] });
    }
    
    // Filter friends based on request type
    if (requestType === 'incoming' || requestType === 'all') {
      // Get incoming friend requests (where user is not the sender and request is not confirmed)
      const incomingIds = friendsData
        .filter(f => typeof f === 'object' && !f.sender && !f.confirmed)
        .map(f => f.uid);
      
      if (incomingIds.length > 0) {
        const { data: incomingData } = await supabase
          .from('profiles')
          .select('id, display_name, avatar, xp')
          .in('id', incomingIds);
        
        friendsResponse.incoming = incomingData || [];
      }
    }
    
    if (requestType === 'outgoing' || requestType === 'all') {
      // Get outgoing friend requests (where user is the sender and request is not confirmed)
      const outgoingIds = friendsData
        .filter(f => typeof f === 'object' && f.sender && !f.confirmed)
        .map(f => f.uid);
      
      if (outgoingIds.length > 0) {
        const { data: outgoingData } = await supabase
          .from('profiles')
          .select('id, display_name, avatar, xp')
          .in('id', outgoingIds);
        
        friendsResponse.outgoing = outgoingData || [];
      }
    }
    
    if (requestType === 'confirmed' || requestType === 'all' || !requestType) {
      // Get confirmed friends (where confirmed is true, regardless of sender)
      const confirmedIds = friendsData
        .filter(f => typeof f === 'object' && f.confirmed === true)
        .map(f => f.uid);
      
      if (confirmedIds.length > 0) {
        const { data: confirmedData } = await supabase
          .from('profiles')
          .select('id, display_name, avatar, xp')
          .in('id', confirmedIds);
        
        friendsResponse.confirmed = confirmedData || [];
      }
    }
    
    // Return appropriate response based on request type
    if (requestType === 'all') {
      return NextResponse.json(friendsResponse);
    } else if (requestType === 'incoming') {
      return NextResponse.json({ friends: friendsResponse.incoming });
    } else if (requestType === 'outgoing') {
      return NextResponse.json({ friends: friendsResponse.outgoing });
    } else {
      // Default to confirmed friends
      return NextResponse.json({ friends: friendsResponse.confirmed });
    }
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
      .select('id, friends')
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
    
    // Initialize friends as a proper JSONB array of objects if it doesn't exist
    const currentFriends = userData.friends || [];
    const friendFriends = friendData.friends || [];
    
    // Check if already friends or has pending request
    const existingFriendship = Array.isArray(currentFriends) 
      ? currentFriends.find(f => typeof f === 'object' && f.uid === friendId)
      : null;
      
    if (existingFriendship) {
      return NextResponse.json({ 
        error: existingFriendship.confirmed 
          ? 'Already friends with this user' 
          : 'Friend request already pending'
      }, { status: 400 });
    }
    
    // Add friend request to the user's list
    const updatedFriends = [
      ...currentFriends,
      { uid: friendId, confirmed: false, sender: true } // Set sender flag to indicate who sent the request
    ];
    
    const { error: updateError } = await supabase
      .from('profiles')
      .update({ friends: updatedFriends })
      .eq('id', session.user.id);
    
    if (updateError) {
      return NextResponse.json({ error: 'Failed to send friend request' }, { status: 500 });
    }
    
    // Add friend request to the target friend's list
    const existingReceivedRequest = Array.isArray(friendFriends) 
      ? friendFriends.find(f => typeof f === 'object' && f.uid === session.user.id)
      : null;
      
    if (!existingReceivedRequest) {
      const friendsUpdatedFriends = [
        ...friendFriends,
        { uid: session.user.id, confirmed: false, sender: false } // Set sender to false to indicate they received the request
      ];
      
      await supabase
        .from('profiles')
        .update({ friends: friendsUpdatedFriends })
        .eq('id', friendId);
    }
    
    return NextResponse.json({ 
      success: true, 
      message: 'Friend request sent successfully' 
    });
  } catch (error) {
    console.error('Error sending friend request:', error);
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
    
    // Find this friend in the friends list
    const friendIndex = Array.isArray(currentFriends)
      ? currentFriends.findIndex(f => typeof f === 'object' && f.uid === friendId)
      : -1;
    
    if (friendIndex === -1) {
      return NextResponse.json({ error: 'Not friends with this user' }, { status: 400 });
    }
    
    // Remove friend from list
    const updatedFriends = currentFriends.filter((_, index) => index !== friendIndex);
    
    const { error: updateError } = await supabase
      .from('profiles')
      .update({ friends: updatedFriends })
      .eq('id', session.user.id);
    
    if (updateError) {
      return NextResponse.json({ error: 'Failed to remove friend' }, { status: 500 });
    }
    
    // Also remove current user from friend's list (mutual unfriending)
    const { data: friendData, error: friendError } = await supabase
      .from('profiles')
      .select('friends')
      .eq('id', friendId)
      .single();
    
    if (!friendError) {
      const friendFriends = friendData.friends || [];
      const currentUserIndex = Array.isArray(friendFriends)
        ? friendFriends.findIndex(f => typeof f === 'object' && f.uid === session.user.id)
        : -1;
      
      if (currentUserIndex !== -1) {
        const friendsUpdatedFriends = friendFriends.filter((_, index) => index !== currentUserIndex);
        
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

// PATCH: Accept a friend request
export async function PATCH(request) {
  const supabase = createRouteHandlerClient({ cookies });
  
  try {
    // Get current user session
    const { data: { session } } = await supabase.auth.getSession();
    
    if (!session) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }
    
    // Get request body
    const { friendId, accept = true } = await request.json();
    
    if (!friendId) {
      return NextResponse.json({ error: 'Friend ID is required' }, { status: 400 });
    }
    
    // Get current user's friends list
    const { data: userData, error: userError } = await supabase
      .from('profiles')
      .select('friends')
      .eq('id', session.user.id)
      .single();
    
    if (userError) {
      return NextResponse.json({ error: 'Failed to fetch user data' }, { status: 500 });
    }
    
    const currentFriends = userData.friends || [];
    
    // Find the pending friend request
    const friendRequestIndex = Array.isArray(currentFriends)
      ? currentFriends.findIndex(f => typeof f === 'object' && f.uid === friendId && !f.confirmed && !f.sender)
      : -1;
    
    if (friendRequestIndex === -1) {
      return NextResponse.json({ error: 'No pending friend request found from this user' }, { status: 404 });
    }
    
    let updatedFriends;
    
    if (accept) {
      // Accept the friend request
      updatedFriends = [...currentFriends];
      updatedFriends[friendRequestIndex] = { ...updatedFriends[friendRequestIndex], confirmed: true };
      
      const { error: updateError } = await supabase
        .from('profiles')
        .update({ friends: updatedFriends })
        .eq('id', session.user.id);
      
      if (updateError) {
        return NextResponse.json({ error: 'Failed to accept friend request' }, { status: 500 });
      }
      
      // Update the friend's record to confirm the friendship
      const { data: friendData, error: friendError } = await supabase
        .from('profiles')
        .select('friends')
        .eq('id', friendId)
        .single();
      
      if (!friendError) {
        const friendFriends = friendData.friends || [];
        const senderRequestIndex = Array.isArray(friendFriends)
          ? friendFriends.findIndex(f => typeof f === 'object' && f.uid === session.user.id && !f.confirmed && f.sender)
          : -1;
        
        if (senderRequestIndex !== -1) {
          const friendsUpdatedFriends = [...friendFriends];
          friendsUpdatedFriends[senderRequestIndex] = { ...friendsUpdatedFriends[senderRequestIndex], confirmed: true };
          
          await supabase
            .from('profiles')
            .update({ friends: friendsUpdatedFriends })
            .eq('id', friendId);
        }
      }
      
      return NextResponse.json({ success: true, message: 'Friend request accepted' });
    } else {
      // Reject the friend request by removing it
      updatedFriends = currentFriends.filter((f, index) => index !== friendRequestIndex);
      
      const { error: updateError } = await supabase
        .from('profiles')
        .update({ friends: updatedFriends })
        .eq('id', session.user.id);
      
      if (updateError) {
        return NextResponse.json({ error: 'Failed to reject friend request' }, { status: 500 });
      }
      
      // Also remove the request from the sender's list
      const { data: friendData, error: friendError } = await supabase
        .from('profiles')
        .select('friends')
        .eq('id', friendId)
        .single();
      
      if (!friendError) {
        const friendFriends = friendData.friends || [];
        const senderRequestIndex = Array.isArray(friendFriends)
          ? friendFriends.findIndex(f => typeof f === 'object' && f.uid === session.user.id && !f.confirmed && f.sender)
          : -1;
        
        if (senderRequestIndex !== -1) {
          const friendsUpdatedFriends = friendFriends.filter((f, index) => index !== senderRequestIndex);
          
          await supabase
            .from('profiles')
            .update({ friends: friendsUpdatedFriends })
            .eq('id', friendId);
        }
      }
      
      return NextResponse.json({ success: true, message: 'Friend request rejected' });
    }
  } catch (error) {
    console.error('Error handling friend request:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
} 