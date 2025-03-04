"use client";
import { createContext, useContext, useState, useEffect, useRef } from 'react';
import { supabase } from '../utils/supabase/client';
import { usePathname } from 'next/navigation';
import { useUser } from './UserContext';

const CollaborationContext = createContext();

export const useCollaboration = () => useContext(CollaborationContext);

export function CollaborationProvider({ children }) {
  const { user } = useUser();
  const pathname = usePathname();
  const [activeCursors, setActiveCursors] = useState({});
  const [activeMice, setActiveMice] = useState({});
  const [onlineUsers, setOnlineUsers] = useState({});
  const cursorIntervalRef = useRef(null);
  const cursorRef = useRef(null);
  const mouseRef = useRef(null);
  const channelRef = useRef(null);
  const throttleRef = useRef(false);
  const [focusedBlock, setFocusedBlock] = useState(null);
  const [currentBlockId, setCurrentBlockId] = useState(null);
  const [isCollaborationEnabled, setIsCollaborationEnabled] = useState(false);
  const [blockContents, setBlockContents] = useState({});
  const isTypingRef = useRef(false);
  const [canEdit, setCanEdit] = useState(true);
  const [notePermissions, setNotePermissions] = useState(null);
  const [noteOwner, setNoteOwner] = useState(null);

  const THROTTLE_MS = 50; // Throttle updates to reduce network traffic

  // Check if we're on a notes page that should have collaboration
  useEffect(() => {
    // Only enable collaboration on notes pages
    const isNotesPage = pathname?.includes('/notes/');
    setIsCollaborationEnabled(isNotesPage);
    
    // Clear state when changing pages
    if (!isNotesPage) {
      setActiveCursors({});
      setActiveMice({});
      setFocusedBlock(null);
      setBlockContents({});
      setCanEdit(true);
      setNotePermissions(null);
      setNoteOwner(null);
    } else if (isNotesPage && user) {
      // If we're on a notes page, fetch the note permissions
      const noteId = pathname.split('/').pop();
      if (noteId) {
        fetchNotePermissions(noteId);
      }
    }
  }, [pathname, user]);

  const fetchNotePermissions = async (noteId) => {
    try {
      const { data, error } = await supabase
        .from('lessons')
        .select('uid, permissions')
        .eq('id', noteId)
        .single();
        
      if (error) {
        console.error('Error fetching note permissions:', error);
        return;
      }
      
      setNotePermissions(data.permissions || {});
      setNoteOwner(data.uid);
      
      // Check if user is owner or has edit permission
      const isOwner = data.uid === user?.id;
      const userPermission = data.permissions?.[user?.id] || 'view';
      setCanEdit(isOwner || userPermission === 'edit');
    } catch (error) {
      console.error('Error checking note permissions:', error);
    }
  };

  useEffect(() => {
    if (!user || !isCollaborationEnabled) return;

    // Clean up previous subscriptions when pathname changes
    return () => {
      if (channelRef.current) {
        supabase.removeChannel(channelRef.current);
        channelRef.current = null;
      }
      if (cursorIntervalRef.current) {
        clearInterval(cursorIntervalRef.current);
        cursorIntervalRef.current = null;
      }
    };
  }, [pathname, user, isCollaborationEnabled]);

  useEffect(() => {
    if (!user || !pathname || !isCollaborationEnabled) return;
    
    // Connect to real-time channel for current page
    const channel = supabase.channel(`cursor-${pathname}`, {
      config: {
        presence: {
          key: user.id,
        },
      },
    });

    // Track online state with presence
    channel
      .on('presence', { event: 'sync' }, () => {
        const newState = channel.presenceState();
        setOnlineUsers(newState);
      })
      .on('presence', { event: 'join' }, ({ key, newPresences }) => {
        console.log('User joined:', key, newPresences);
      })
      .on('presence', { event: 'leave' }, ({ key, leftPresences }) => {
        console.log('User left:', key, leftPresences);
        
        // Remove cursors and mice of users who left
        setActiveCursors(prev => {
          const newState = { ...prev };
          delete newState[key];
          return newState;
        });
        
        setActiveMice(prev => {
          const newState = { ...prev };
          delete newState[key];
          return newState;
        });
        
        // Remove block contents from users who left
        setBlockContents(prev => {
          const newState = { ...prev };
          Object.keys(newState).forEach(blockId => {
            if (newState[blockId]?.userId === key) {
              delete newState[blockId];
            }
          });
          return newState;
        });
      })
      .on('broadcast', { event: 'cursor-move' }, ({ payload }) => {
        // Don't show cursor movements for users who are typing
        if (payload.isTyping) return;
        
        setActiveCursors(prev => ({
          ...prev,
          [payload.userId]: {
            x: payload.x,
            y: payload.y,
            displayName: payload.displayName,
            color: payload.color,
            timestamp: Date.now()
          }
        }));
      })
      .on('broadcast', { event: 'mouse-move' }, ({ payload }) => {
        setActiveMice(prev => ({
          ...prev,
          [payload.userId]: {
            x: payload.x,
            y: payload.y,
            displayName: payload.displayName,
            color: payload.color,
            timestamp: Date.now()
          }
        }));
      })
      .on('broadcast', { event: 'block-focus' }, ({ payload }) => {
        if (payload.userId !== user.id) {
          setFocusedBlock({
            blockId: payload.blockId,
            userId: payload.userId,
            displayName: payload.displayName,
            color: payload.color,
            timestamp: Date.now()
          });
        }
      })
      .on('broadcast', { event: 'content-change' }, ({ payload }) => {
        if (payload.userId !== user.id) {
          setBlockContents(prev => ({
            ...prev,
            [payload.blockId]: {
              content: payload.content,
              userId: payload.userId,
              displayName: payload.displayName,
              timestamp: Date.now()
            }
          }));
        }
      })
      .subscribe();

    // Track user's cursor position
    const trackCursorPosition = () => {
      // Don't track cursor position if user can't edit
      if (!canEdit) return;
      
      if (document.activeElement && 
         (document.activeElement.tagName === 'INPUT' ||
          document.activeElement.tagName === 'TEXTAREA')) {
        
        // Mark as typing to hide cursor
        isTypingRef.current = true;
        
        const element = document.activeElement;
        const rect = element.getBoundingClientRect();
        
        // Get cursor position within input
        let cursorX, cursorY;
        
        if (element.selectionStart !== undefined) {
          // For inputs and textareas
          const textBeforeCursor = element.value.substring(0, element.selectionStart);
          const textWidth = getTextWidth(textBeforeCursor, getComputedStyle(element).font);
          
          cursorX = rect.left + textWidth + window.scrollX;
          cursorY = rect.top + (rect.height / 2) + window.scrollY;
        } else {
          // Fallback to element position
          cursorX = rect.left + (rect.width / 2) + window.scrollX;
          cursorY = rect.top + (rect.height / 2) + window.scrollY;
        }
        
        // Only update if position changed
        if (cursorRef.current?.x !== cursorX || cursorRef.current?.y !== cursorY) {
          cursorRef.current = { x: cursorX, y: cursorY };
          
          if (!throttleRef.current) {
            throttleRef.current = true;
            
            // Generate a consistent color based on user ID
            const color = getUserColor(user?.id);
            
            // Send the cursor position to the channel
            if (channelRef.current && user) {
              channelRef.current.send({
                type: 'broadcast',
                event: 'cursor-move',
                payload: {
                  x: cursorX,
                  y: cursorY,
                  blockId: currentBlockId,
                  userId: user.id,
                  displayName: user.display_name || 'User',
                  color
                }
              });
            }
            
            setTimeout(() => {
              throttleRef.current = false;
            }, THROTTLE_MS);
          }
        }
      } else {
        // Not typing anymore
        isTypingRef.current = false;
      }
    };

    // Track mouse position
    const handleMouseMove = (e) => {
      const mouseX = e.clientX + window.scrollX;
      const mouseY = e.clientY + window.scrollY;
      
      mouseRef.current = { x: mouseX, y: mouseY };
      
      if (!throttleRef.current) {
        throttleRef.current = true;
        
        // Generate a consistent color based on user ID
        const color = getUserColor(user.id);
        
        channel.send({
          type: 'broadcast',
          event: 'mouse-move',
          payload: {
            userId: user.id,
            displayName: user.display_name || user.email,
            x: mouseX,
            y: mouseY,
            color
          }
        });
        
        setTimeout(() => {
          throttleRef.current = false;
        }, THROTTLE_MS);
      }
    };

    // Track block focus
    const updateBlockFocus = (blockId) => {
      if (blockId && blockId !== currentBlockId) {
        setCurrentBlockId(blockId);
        
        const color = getUserColor(user.id);
        
        channel.send({
          type: 'broadcast',
          event: 'block-focus',
          payload: {
            userId: user.id,
            displayName: user.display_name || user.email,
            blockId,
            color
          }
        });
      }
    };

    // Remove stale cursors (inactive for more than 10 seconds)
    const cleanupStaleData = () => {
      const now = Date.now();
      const STALE_TIME = 10000; // 10 seconds
      
      setActiveCursors(prev => {
        const newState = { ...prev };
        Object.entries(newState).forEach(([userId, data]) => {
          if (now - data.timestamp > STALE_TIME) {
            delete newState[userId];
          }
        });
        return newState;
      });
      
      setActiveMice(prev => {
        const newState = { ...prev };
        Object.entries(newState).forEach(([userId, data]) => {
          if (now - data.timestamp > STALE_TIME) {
            delete newState[userId];
          }
        });
        return newState;
      });
    };

    // Start tracking
    window.addEventListener('mousemove', handleMouseMove);
    cursorIntervalRef.current = setInterval(() => {
      trackCursorPosition();
      cleanupStaleData();
    }, 100);
    
    // Store channel reference for cleanup
    channelRef.current = channel;

    return () => {
      window.removeEventListener('mousemove', handleMouseMove);
      if (cursorIntervalRef.current) {
        clearInterval(cursorIntervalRef.current);
      }
      supabase.removeChannel(channel);
    };
  }, [pathname, user, isCollaborationEnabled]);

  // Utility function to get text width
  const getTextWidth = (text, font) => {
    const canvas = document.createElement('canvas');
    const context = canvas.getContext('2d');
    context.font = font;
    return context.measureText(text).width;
  };

  // Generate a consistent color based on user ID
  const getUserColor = (userId) => {
    // Create a hash from the user ID
    let hash = 0;
    for (let i = 0; i < userId.length; i++) {
      hash = userId.charCodeAt(i) + ((hash << 5) - hash);
    }
    
    // Generate a vibrant HSL color with consistent hue but good saturation and lightness
    const hue = Math.abs(hash % 360);
    return `hsl(${hue}, 85%, 60%)`;
  };

  // Track when a block gets focus
  const trackBlockFocus = (blockId) => {
    if (blockId && blockId !== currentBlockId) {
      setCurrentBlockId(blockId);
      
      if (channelRef.current) {
        const color = getUserColor(user?.id);
        
        channelRef.current.send({
          type: 'broadcast',
          event: 'block-focus',
          payload: {
            userId: user?.id,
            displayName: user?.display_name || user?.email,
            blockId,
            color
          }
        });
      }
    }
  };
  
  // Track content changes - only allow if user has edit permission
  const trackContentChange = (blockId, content) => {
    // Don't track content changes if user can't edit
    if (!canEdit) return;
    
    if (!isCollaborationEnabled || !user || !channelRef.current) return;
    
    const color = getUserColor(user?.id);
    
    channelRef.current.send({
      type: 'broadcast',
      event: 'content-change',
      payload: {
        userId: user?.id,
        displayName: user?.display_name || user?.email,
        blockId,
        content,
        color
      }
    });
  };

  return (
    <CollaborationContext.Provider
      value={{
        activeCursors,
        activeMice,
        onlineUsers,
        focusedBlock,
        trackBlockFocus,
        getUserColor,
        isCollaborationEnabled,
        blockContents,
        trackContentChange,
        canEdit,
        notePermissions,
        noteOwner
      }}
    >
      {children}
    </CollaborationContext.Provider>
  );
} 