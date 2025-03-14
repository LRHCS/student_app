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
      
      const friendIds = data?.friends || [];
      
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
      
      // Check if already friends
      if (currentFriends.includes(friendId)) {
        return { success: false, error: 'Already friends with this user' };
      }
      
      // Add friend to list
      const updatedFriends = [...currentFriends, friendId];
      
      const { error: updateError } = await supabase
        .from('profiles')
        .update({ friends: updatedFriends })
        .eq('id', user.id);
      
      if (updateError) throw updateError;
      
      // Also add current user to friend's list (mutual friendship)
      const { data: friendsFriends, error: friendsFriendsError } = await supabase
        .from('profiles')
        .select('friends')
        .eq('id', friendId)
        .single();
      
      if (!friendsFriendsError) {
        const friendsCurrentFriends = friendsFriends.friends || [];
        
        if (!friendsCurrentFriends.includes(user.id)) {
          const friendsUpdatedFriends = [...friendsCurrentFriends, user.id];
          
          await supabase
            .from('profiles')
            .update({ friends: friendsUpdatedFriends })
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
      
      // Check if they are friends
      if (!currentFriends.includes(friendId)) {
        return { success: false, error: 'Not friends with this user' };
      }
      
      // Remove friend from list
      const updatedFriends = currentFriends.filter(id => id !== friendId);
      
      const { error: updateError } = await supabase
        .from('profiles')
        .update({ friends: updatedFriends })
        .eq('id', user.id);
      
      if (updateError) throw updateError;
      
      // Also remove current user from friend's list (mutual unfriending)
      const { data: friendsFriends, error: friendsFriendsError } = await supabase
        .from('profiles')
        .select('friends')
        .eq('id', friendId)
        .single();
      
      if (!friendsFriendsError) {
        const friendsCurrentFriends = friendsFriends.friends || [];
        
        if (friendsCurrentFriends.includes(user.id)) {
          const friendsUpdatedFriends = friendsCurrentFriends.filter(id => id !== user.id);
          
          await supabase
            .from('profiles')
            .update({ friends: friendsUpdatedFriends })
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
                  friends: [] // Initialize empty friends array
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
              avatar: profile.avatar // Ensure we're using the profile avatar
            })
            
            // Fetch friends data
            await fetchFriends(profile.id)
          } else {
            // Fallback to just session user data if we couldn't get/create profile
            setUser(session.user)
          }
          
          // Only redirect from login page when authenticated, not from the root path (/)
          if (pathname === '/login') {
            router.push('/dashboard')
          }
        } else {
          setUser(null)
          setFriends([])
          
          // If we're on a protected route, redirect to login
          if (pathname !== '/login' && pathname !== '/' && 
              !pathname.startsWith('/auth/') && 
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
        if (pathname !== '/login' && !pathname.startsWith('/auth/') && pathname !== '/') {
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
      router.replace('/login')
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