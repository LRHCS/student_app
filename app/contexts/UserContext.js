'use client'

import { createContext, useContext, useState, useEffect } from 'react'
import { createClientComponentClient } from '@supabase/auth-helpers-nextjs'
import { useRouter, usePathname } from 'next/navigation'

const UserContext = createContext()

export function UserProvider({ children }) {
  const [user, setUser] = useState(null)
  const [loading, setLoading] = useState(true)
  const [authChecked, setAuthChecked] = useState(false)
  const [friends, setFriends] = useState([])
  const [friendsLoading, setFriendsLoading] = useState(false)
  const supabase = createClientComponentClient()
  const router = useRouter()
  const pathname = usePathname()

  // Fetch friends data
  const fetchFriends = async (userId) => {
    if (!userId) return;
    
    setFriendsLoading(true);
    try {
      const { data, error } = await supabase
        .from('profiles')
        .select('friends')
        .eq('id', userId)
        .single();
      
      if (error) throw error;
      
      console.log('Fetched friends data:', data?.friends);
      
      // If friends data is missing or empty, return empty array
      if (!data?.friends) {
        setFriends([]);
        return;
      }
      
      // Check if friends data uses the new format with a list property
      if (data.friends.list && Array.isArray(data.friends.list)) {
        // New format: friends is a JSONB object with a list property
        const friendIds = data.friends.list;
        
        if (friendIds.length === 0) {
          setFriends([]);
          return;
        }
        
        // Fetch friend profiles
        const { data: friendsData, error: friendsError } = await supabase
          .from('profiles')
          .select('id, display_name, avatar, xp')
          .in('id', friendIds);
        
        if (friendsError) throw friendsError;
        
        setFriends(friendsData || []);
      } 
      // Check if friends data is itself an array (old format)
      else if (Array.isArray(data.friends)) {
        // Old format: friends is an array of objects with uid property
        const friendIds = data.friends
          .filter(friend => typeof friend === 'object' && friend !== null && 'uid' in friend)
          .map(friend => friend.uid)
          .filter(id => id && typeof id === 'string');
        
        if (friendIds.length === 0) {
          setFriends([]);
          return;
        }
        
        // Fetch friend profiles
        const { data: friendsData, error: friendsError } = await supabase
          .from('profiles')
          .select('id, display_name, avatar, xp')
          .in('id', friendIds);
        
        if (friendsError) throw friendsError;
        
        setFriends(friendsData || []);
      } else {
        // Invalid or unexpected format, log it and set empty array
        console.error('Unexpected friends data format:', data.friends);
        setFriends([]);
      }
    } catch (error) {
      console.error('Error fetching friends:', error);
      setFriends([]);
    } finally {
      setFriendsLoading(false);
    }
  };

  // Add friend function
  const addFriend = async (friendId) => {
    if (!user?.id || !friendId) return { success: false, error: 'Invalid user or friend ID' };
    
    try {
      // Get current friends list
      const { data: userData, error: userError } = await supabase
        .from('profiles')
        .select('friends, friend_requests')
        .eq('id', user.id)
        .single();
      
      if (userError) throw userError;
      
      // Initialize friends using the new structure
      let friendsData = userData.friends || { list: [] };
      if (!friendsData.list || !Array.isArray(friendsData.list)) {
        friendsData.list = [];
      }
      
      // Initialize friend_requests
      let friendRequests = userData.friend_requests || { incoming: [], outgoing: [] };
      if (!friendRequests.incoming || !Array.isArray(friendRequests.incoming)) {
        friendRequests.incoming = [];
      }
      if (!friendRequests.outgoing || !Array.isArray(friendRequests.outgoing)) {
        friendRequests.outgoing = [];
      }
      
      // Check if already friends
      if (friendsData.list.includes(friendId)) {
        return { 
          success: false, 
          error: 'Already friends with this user'
        };
      }
      
      // Check if outgoing request already exists
      if (friendRequests.outgoing.includes(friendId)) {
        return {
          success: false,
          error: 'Friend request already sent'
        };
      }
      
      // Check if incoming request exists - if so, accept it instead of sending new one
      if (friendRequests.incoming.includes(friendId)) {
        // Move from incoming requests to friends list
        friendRequests.incoming = friendRequests.incoming.filter(id => id !== friendId);
        friendsData.list.push(friendId);
        
        // Update current user's profile
        const { error: updateError } = await supabase
          .from('profiles')
          .update({ 
            friends: friendsData,
            friend_requests: friendRequests 
          })
          .eq('id', user.id);
        
        if (updateError) throw updateError;
        
        // Update friend's profile
        const { data: friendData, error: friendDataError } = await supabase
          .from('profiles')
          .select('friends, friend_requests')
          .eq('id', friendId)
          .single();
        
        if (!friendDataError) {
          // Initialize friend's data structures
          let friendFriendsData = friendData.friends || { list: [] };
          if (!friendFriendsData.list || !Array.isArray(friendFriendsData.list)) {
            friendFriendsData.list = [];
          }
          
          let friendRequestsData = friendData.friend_requests || { incoming: [], outgoing: [] };
          if (!friendRequestsData.incoming || !Array.isArray(friendRequestsData.incoming)) {
            friendRequestsData.incoming = [];
          }
          if (!friendRequestsData.outgoing || !Array.isArray(friendRequestsData.outgoing)) {
            friendRequestsData.outgoing = [];
          }
          
          // Add to friend's friends list and remove from outgoing requests
          friendFriendsData.list.push(user.id);
          friendRequestsData.outgoing = friendRequestsData.outgoing.filter(id => id !== user.id);
          
          await supabase
            .from('profiles')
            .update({ 
              friends: friendFriendsData,
              friend_requests: friendRequestsData 
            })
            .eq('id', friendId);
        }
        
        // Refresh friends list
        await fetchFriends(user.id);
        
        return { success: true, message: 'Friend request accepted' };
      }
      
      // Add to outgoing requests
      friendRequests.outgoing.push(friendId);
      
      // Update current user's profile
      const { error: updateError } = await supabase
        .from('profiles')
        .update({ friend_requests: friendRequests })
        .eq('id', user.id);
      
      if (updateError) throw updateError;
      
      // Add to friend's incoming requests
      const { data: friendData, error: friendDataError } = await supabase
        .from('profiles')
        .select('friend_requests')
        .eq('id', friendId)
        .single();
      
      if (!friendDataError) {
        let friendRequestsData = friendData.friend_requests || { incoming: [], outgoing: [] };
        if (!friendRequestsData.incoming || !Array.isArray(friendRequestsData.incoming)) {
          friendRequestsData.incoming = [];
        }
        if (!friendRequestsData.outgoing || !Array.isArray(friendRequestsData.outgoing)) {
          friendRequestsData.outgoing = [];
        }
        
        friendRequestsData.incoming.push(user.id);
        
        await supabase
          .from('profiles')
          .update({ friend_requests: friendRequestsData })
          .eq('id', friendId);
      }
      
      return { success: true, message: 'Friend request sent' };
    } catch (error) {
      console.error('Error adding friend:', error);
      return { success: false, error: 'Failed to add friend' };
    }
  };

  // Remove friend function
  const removeFriend = async (friendId) => {
    if (!user?.id || !friendId) return { success: false, error: 'Invalid user or friend ID' };
    
    try {
      // Get current friends list
      const { data: userData, error: userError } = await supabase
        .from('profiles')
        .select('friends')
        .eq('id', user.id)
        .single();
      
      if (userError) throw userError;
      
      // Initialize friends using the new structure
      let friendsData = userData.friends || { list: [] };
      if (!friendsData.list || !Array.isArray(friendsData.list)) {
        friendsData.list = [];
      }
      
      // Check if they are friends
      if (!friendsData.list.includes(friendId)) {
        return { success: false, error: 'Not friends with this user' };
      }
      
      // Remove from friends list
      friendsData.list = friendsData.list.filter(id => id !== friendId);
      
      // Update current user's profile
      const { error: updateError } = await supabase
        .from('profiles')
        .update({ friends: friendsData })
        .eq('id', user.id);
      
      if (updateError) throw updateError;
      
      // Also remove current user from friend's list
      const { data: friendData, error: friendDataError } = await supabase
        .from('profiles')
        .select('friends')
        .eq('id', friendId)
        .single();
      
      if (!friendDataError) {
        // Initialize friend's data structure
        let friendFriendsData = friendData.friends || { list: [] };
        if (!friendFriendsData.list || !Array.isArray(friendFriendsData.list)) {
          friendFriendsData.list = [];
        }
        
        // Remove current user from friend's list
        friendFriendsData.list = friendFriendsData.list.filter(id => id !== user.id);
        
        await supabase
          .from('profiles')
          .update({ friends: friendFriendsData })
          .eq('id', friendId);
      }
      
      // Refresh friends list
      await fetchFriends(user.id);
      
      return { success: true };
    } catch (error) {
      console.error('Error removing friend:', error);
      return { success: false, error: 'Failed to remove friend' };
    }
  };

  useEffect(() => {
    const fetchUserProfile = async () => {
      try {
        setLoading(true)
        // Get current session
        const { data: { session }, error: sessionError } = await supabase.auth.getSession()
        
        if (sessionError) throw sessionError
        
        if (session?.user) {
          // Try to fetch existing profile by user ID first
          let { data: profile, error: profileError } = await supabase
            .from('profiles')
            .select('*')
            .eq('id', session.user.id)
            .single()

          // If no profile found by ID, try finding by email
          if (profileError && profileError.code === 'PGRST116') {
            const { data: emailProfile, error: emailError } = await supabase
              .from('profiles')
              .select('*')
              .eq('email', session.user.email)
              .single()

            if (!emailError && emailProfile) {
              // Update the profile's ID to match the current user's ID
              const { error: updateError } = await supabase
                .from('profiles')
                .update({ id: session.user.id })
                .eq('email', session.user.email)

              if (!updateError) {
                profile = { ...emailProfile, id: session.user.id }
              }
            } else {
              // No profile exists at all, create new one
              const { data: newProfile, error: createError } = await supabase
                .from('profiles')
                .insert({
                  id: session.user.id,
                  email: session.user.email,
                  created_at: new Date().toISOString(),
                  display_name: session.user.email.split('@')[0],
                  avatar: session.user.user_metadata?.avatar_url || 
                         'https://ubiajgdnxauaennfuxur.supabase.co/storage/v1/object/public/avatar//default_avatar.jpg',
                  friends: { list: [] }, // Initialize with new structure
                  friend_requests: { incoming: [], outgoing: [] }, // Initialize with new structure
                  user_basic_info: {} // Initialize empty user_basic_info object
                })
                .select()
                .single()

              if (createError) {
                console.error('Error creating profile:', createError)
              } else {
                profile = newProfile
              }
            }
          } else if (profileError) {
            console.error('Error fetching profile:', profileError)
          }

          // Set user with profile data if we have it
          if (profile) {
            setUser({
              ...session.user,
              ...profile,
              avatar: profile.avatar, // Ensure we're using the profile avatar
              user_basic_info: profile.user_basic_info || {} // Ensure user_basic_info is available
            })
            
            // Fetch friends data
            await fetchFriends(profile.id)
            
            // Check if user needs to complete profile setup
            if (pathname === '/login' && (!profile.user_basic_info || !Object.values(profile.user_basic_info).some(value => value))) {
              router.push('/profile-setup')
            } else if (pathname === '/login') {
              router.push('/dashboard')
            }
          } else {
            // Fallback to just session user data if we couldn't get/create profile
            setUser({
              ...session.user,
              user_basic_info: {} // Add empty user_basic_info even in fallback
            })
            
            // If we're on login page, redirect to profile setup since user has no profile
            if (pathname === '/login') {
              router.push('/profile-setup')
           }
          }
        } else {
          setUser(null)
          setFriends([])
          
          // If we're on a protected route, redirect to login
          if (pathname !== '/login' && 
              pathname !== '/' && 
              !pathname.startsWith('/auth/') && 
              !pathname.startsWith('/blog/') && // Exclude blog pages from protection
              !pathname.startsWith('/blog') &&
              !pathname.includes('privacy') && 
              !pathname.includes('terms')) {
            router.replace('/login')
          }
        }

        setAuthChecked(true)
      } catch (error) {
        console.error('Error in user context:', error)
        setUser(null)
        setFriends([])
      } finally {
        setLoading(false)
      }
    }

    fetchUserProfile()

    // Subscribe to auth changes
    const { data: { subscription } } = supabase.auth.onAuthStateChange((event, session) => {
      if (event === 'SIGNED_IN') {
        fetchUserProfile()
      } else if (event === 'SIGNED_OUT') {
        setUser(null)
        setFriends([])
        if (pathname !== '/login' && 
            !pathname.startsWith('/auth/') && 
            !pathname.startsWith('/blog/') && // Exclude blog pages from protection
            pathname !== '/') {
          router.push('/login')
        }
      } else if (event === 'USER_UPDATED') {
        fetchUserProfile()
      }
    })

    return () => {
      subscription?.unsubscribe()
    }
  }, [pathname])

  const value = {
    user,
    setUser,
    loading,
    authChecked,
    friends,
    friendsLoading,
    fetchFriends,
    addFriend,
    removeFriend,
    signOut: async () => {
      await supabase.auth.signOut()
      setUser(null)
      setFriends([])
      router.push('/')
      // Force a complete page reload to ensure all state is reset
      setTimeout(() => {
        window.location.href = '/'
      }, 100)
    }
  }

  return (
    <UserContext.Provider value={value}>
      {children}
    </UserContext.Provider>
  )
}

export function useUser() {
  const context = useContext(UserContext)
  if (!context) {
    throw new Error('useUser must be used within a UserProvider')
  }
  return context
} 