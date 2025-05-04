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
      
      const friends = data?.friends || [];
      
      if (friends.length === 0) {
        setFriends([]);
        return;
      }
      
      // Extract IDs properly from the complex object structure
      const friendIds = friends
        .filter(friend => typeof friend === 'object' && friend !== null && 'uid' in friend)
        .map(friend => friend.uid)
        .filter(id => id && typeof id === 'string');
      
      if (friendIds.length === 0) {
        setFriends([]);
        return;
      }
      
      const { data: friendsData, error: friendsError } = await supabase
        .from('profiles')
        .select('id, display_name, avatar, xp')
        .in('id', friendIds);
      
      if (friendsError) throw friendsError;
      
      setFriends(friendsData || []);
    } catch (error) {
      console.error('Error fetching friends:', error);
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
        .select('friends')
        .eq('id', user.id)
        .single();
      
      if (userError) throw userError;
      
      const currentFriends = userData.friends || [];
      
      // Check if already friends or pending request exists
      const existingFriendship = currentFriends.find(f => 
        typeof f === 'object' && f.uid === friendId
      );
      
      if (existingFriendship) {
        return { 
          success: false, 
          error: existingFriendship.confirmed 
            ? 'Already friends with this user' 
            : 'Friend request already pending'
        };
      }
      
      // Add friend to list as outgoing request
      const newFriendship = {
        uid: friendId,
        sender: true,    // Current user is the sender
        confirmed: false // Not confirmed yet
      };
      
      const updatedFriends = [...currentFriends, newFriendship];
      
      const { error: updateError } = await supabase
        .from('profiles')
        .update({ friends: updatedFriends })
        .eq('id', user.id);
      
      if (updateError) throw updateError;
      
      // Also add current user to friend's list as incoming request
      const { data: friendData, error: friendDataError } = await supabase
        .from('profiles')
        .select('friends')
        .eq('id', friendId)
        .single();
      
      if (!friendDataError) {
        const friendCurrentFriends = friendData.friends || [];
        
        // Check if the other user already has a relationship with current user
        const existingRelationship = friendCurrentFriends.find(f => 
          typeof f === 'object' && f.uid === user.id
        );
        
        if (!existingRelationship) {
          const incomingRequest = {
            uid: user.id,
            sender: false,    // Current user is NOT the sender for them
            confirmed: false  // Not confirmed yet
          };
          
          const friendUpdatedFriends = [...friendCurrentFriends, incomingRequest];
          
          await supabase
            .from('profiles')
            .update({ friends: friendUpdatedFriends })
            .eq('id', friendId);
        }
      }
      
      // Refresh friends list
      await fetchFriends(user.id);
      
      return { success: true };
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
      
      const currentFriends = userData.friends || [];
      
      // Check if they have any relationship
      const existingFriendship = currentFriends.find(f => 
        typeof f === 'object' && f.uid === friendId
      );
      
      if (!existingFriendship) {
        return { success: false, error: 'No relationship with this user' };
      }
      
      // Remove friend from list
      const updatedFriends = currentFriends.filter(f => 
        !(typeof f === 'object' && f.uid === friendId)
      );
      
      const { error: updateError } = await supabase
        .from('profiles')
        .update({ friends: updatedFriends })
        .eq('id', user.id);
      
      if (updateError) throw updateError;
      
      // Also remove current user from friend's list
      const { data: friendData, error: friendDataError } = await supabase
        .from('profiles')
        .select('friends')
        .eq('id', friendId)
        .single();
      
      if (!friendDataError) {
        const friendCurrentFriends = friendData.friends || [];
        
        const existingRelationship = friendCurrentFriends.find(f => 
          typeof f === 'object' && f.uid === user.id
        );
        
        if (existingRelationship) {
          const friendUpdatedFriends = friendCurrentFriends.filter(f => 
            !(typeof f === 'object' && f.uid === user.id)
          );
          
          await supabase
            .from('profiles')
            .update({ friends: friendUpdatedFriends })
            .eq('id', friendId);
        }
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
                  friends: [], // Initialize empty friends array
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