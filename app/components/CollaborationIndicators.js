"use client";
import { useCollaboration } from '../contexts/CollaborationContext';
import { useEffect, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { usePathname } from 'next/navigation';
import { supabase } from '../utils/supabase/client';

const CursorIndicator = ({ x, y, displayName, color }) => {
  return (
    <motion.div
      className="absolute pointer-events-none z-50"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1, x, y, transition: { type: 'spring', damping: 20 } }}
      exit={{ opacity: 0 }}
      style={{ left: 0, top: 0, transform: `translate(${x}px, ${y}px)` }}
    >
      <div className="relative">
        <svg
          width="24"
          height="36"
          viewBox="0 0 24 36"
          fill="none"
          xmlns="http://www.w3.org/2000/svg"
          style={{ 
            filter: `drop-shadow(0 2px 4px rgba(0,0,0,0.2))`,
            color: color 
          }}
        >
          <path
            d="M5.65376 12.3271L5.46758 31.8453L10.2022 25.3631L16.4576 30.5917L18.856 7.37104L5.65376 12.3271Z"
            fill="white"
            stroke="currentColor"
            strokeWidth="2"
          />
        </svg>
        <div 
          className="absolute whitespace-nowrap px-2 py-1 rounded text-xs font-medium"
          style={{ 
            backgroundColor: color,
            color: 'white',
            left: '24px',
            top: '-4px',
            boxShadow: '0 2px 4px rgba(0,0,0,0.1)'
          }}
        >
          {displayName}
        </div>
      </div>
    </motion.div>
  );
};

const MouseIndicator = ({ x, y, displayName, color }) => {
  return (
    <motion.div
      className="absolute pointer-events-none z-40"
      initial={{ opacity: 0, scale: 0 }}
      animate={{ 
        opacity: 0.75, 
        scale: 1,
        x, 
        y, 
        transition: { type: 'spring', damping: 20 } 
      }}
      exit={{ opacity: 0, scale: 0 }}
      style={{ left: 0, top: 0, transform: `translate(${x}px, ${y}px)` }}
    >
      <div 
        className="relative w-5 h-5 rounded-full"
        style={{ 
          backgroundColor: color,
          boxShadow: '0 0 0 2px white, 0 0 0 3px rgba(0,0,0,0.2)'
        }}
      >
        <div 
          className="absolute whitespace-nowrap px-2 py-1 rounded text-xs font-medium"
          style={{ 
            backgroundColor: color,
            color: 'white',
            left: '20px',
            top: '-4px',
            boxShadow: '0 2px 4px rgba(0,0,0,0.1)',
            opacity: 0.9
          }}
        >
          {displayName}
        </div>
      </div>
    </motion.div>
  );
};

const BlockHighlight = ({ blockId, color, displayName }) => {
  const [element, setElement] = useState(null);
  const [rect, setRect] = useState(null);

  useEffect(() => {
    if (!blockId) return;
    
    // Find the element with the data-block-id attribute
    const blockElement = document.querySelector(`[data-block-id="${blockId}"]`);
    if (blockElement) {
      setElement(blockElement);
      
      // Get exact element position relative to viewport
      const updateRect = () => {
        const clientRect = blockElement.getBoundingClientRect();
        setRect({
          left: clientRect.left + window.scrollX,
          top: clientRect.top + window.scrollY,
          width: clientRect.width,
          height: clientRect.height
        });
      };
      
      updateRect();
      
      // Update position when window resizes
      window.addEventListener('resize', updateRect);
      // Update position when scrolling
      window.addEventListener('scroll', updateRect);
      
      return () => {
        window.removeEventListener('resize', updateRect);
        window.removeEventListener('scroll', updateRect);
      };
    }
  }, [blockId]);

  if (!element || !rect) return null;

  return (
    <motion.div
      className="absolute pointer-events-none z-30"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1, transition: { duration: 0.3 } }}
      exit={{ opacity: 0 }}
      style={{
        left: `${rect.left}px`,
        top: `${rect.top}px`,
        width: `${rect.width}px`,
        height: `${rect.height}px`,
        border: `2px solid ${color}`,
        borderRadius: '0.25rem',
        boxShadow: `0 0 0 1px rgba(255,255,255,0.5), 0 0 8px ${color}80`
      }}
    >
      <div 
        className="absolute px-2 py-1 rounded text-xs font-medium"
        style={{ 
          backgroundColor: color,
          color: 'white',
          right: '0',
          top: '-24px',
          boxShadow: '0 2px 4px rgba(0,0,0,0.1)'
        }}
      >
        {displayName}
      </div>
    </motion.div>
  );
};

// Add this helper function before the CollaborationIndicators component
const shouldShowUserIndicator = (userId, noteOwner, notePermissions) => {
  // If the user is the note owner, always show their indicators
  if (userId === noteOwner) return true;
  
  // Check if the user has edit permission
  const userPermission = notePermissions?.[userId];
  return userPermission === 'edit';
};

export default function CollaborationIndicators() {
  const { 
    activeCursors, 
    activeMice, 
    focusedBlock, 
    isCollaborationEnabled, 
    blockContents,
    notePermissions,
    noteOwner
  } = useCollaboration();
  const pathname = usePathname();
  const [userId, setUserId] = useState(null);

  useEffect(() => {
    // Get user ID to exclude self from indicators
    const getUserId = async () => {
      const { data } = await supabase.auth.getUser();
      if (data?.user) {
        setUserId(data.user.id);
      }
    };
    
    getUserId();
  }, []);

  // If collaboration is not enabled for this page (not a notes page), don't render anything
  if (!userId || !isCollaborationEnabled) return null;

  const otherUsersCursors = Object.entries(activeCursors).filter(
    ([cursorUserId]) => cursorUserId !== userId
  );

  // Update the other users' mice filter to use the helper function
  const otherUsersMice = Object.entries(activeMice).filter(
    ([mouseUserId]) => {
      // If it's not the current user
      if (mouseUserId === userId) return false;
      
      return shouldShowUserIndicator(mouseUserId, noteOwner, notePermissions);
    }
  );

  return (
    <>
      {/* Cursors */}
      {/*}
      <AnimatePresence>
        {otherUsersCursors.map(([cursorUserId, cursor]) => (
          <CursorIndicator
            key={`cursor-${cursorUserId}`}
            x={cursor.x}
            y={cursor.y}
            displayName={cursor.displayName}
            color={cursor.color}
          />
        ))}
      </AnimatePresence>
      */}

      {/* Mice */}
      <AnimatePresence>
        {otherUsersMice.map(([mouseUserId, mouse]) => (
          <MouseIndicator
            key={`mouse-${mouseUserId}`}
            x={mouse.x}
            y={mouse.y}
            displayName={mouse.displayName}
            color={mouse.color}
          />
        ))}
      </AnimatePresence>

      {/* Block highlights */}
      <AnimatePresence>
        {focusedBlock && 
          focusedBlock.userId && // Make sure userId exists
          userId !== focusedBlock.userId && // Don't show own highlights
          shouldShowUserIndicator(focusedBlock.userId, noteOwner, notePermissions) && (
          <BlockHighlight
            key={`block-highlight-${focusedBlock.blockId}`}
            blockId={focusedBlock.blockId}
            color={focusedBlock.color}
            displayName={focusedBlock.displayName}
          />
        )}
      </AnimatePresence>
    </>
  );
} 