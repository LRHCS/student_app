import { useEffect, useCallback } from 'react';
import { createClientComponentClient } from '@supabase/auth-helpers-nextjs';

/**
 * Hook to subscribe to realtime changes for a specific table
 * 
 * @param {string} table - The table to subscribe to
 * @param {Function} onInsert - Callback for INSERT events
 * @param {Function} onUpdate - Callback for UPDATE events
 * @param {Function} onDelete - Callback for DELETE events
 * @param {Object} filters - Optional filters for the subscription
 * @returns {Object} The Supabase client
 */
export default function useRealtimeSubscription(
  table, 
  onInsert = null,
  onUpdate = null,
  onDelete = null,
  filters = {}
) {
  const supabase = createClientComponentClient();

  // Wrap callbacks in useCallback
  const handleInsert = useCallback((newRecord) => {
    if (onInsert) onInsert(newRecord);
  }, [onInsert]);

  const handleUpdate = useCallback((newRecord, oldRecord) => {
    if (onUpdate) onUpdate(newRecord, oldRecord);
  }, [onUpdate]);

  const handleDelete = useCallback((oldRecord) => {
    if (onDelete) onDelete(oldRecord);
  }, [onDelete]);

  useEffect(() => {
    if (!table) return;

    // Set up the subscription with filters
    let subscription = supabase
      .channel(`${table}-changes`)
      .on('postgres_changes', {
        event: '*',
        schema: 'public',
        table: table,
        ...filters
      }, (payload) => {
        const { eventType, new: newRecord, old: oldRecord } = payload;
        
        console.log(`Realtime event received for ${table}:`, eventType);
        
        switch (eventType) {
          case 'INSERT':
            handleInsert(newRecord);
            break;
          case 'UPDATE':
            handleUpdate(newRecord, oldRecord);
            break;
          case 'DELETE':
            handleDelete(oldRecord);
            break;
        }
      })
      .subscribe();

    // Clean up the subscription when the component unmounts
    return () => {
      supabase.removeChannel(subscription);
    };
  }, [table, handleInsert, handleUpdate, handleDelete, JSON.stringify(filters), supabase]);

  return supabase;
} 