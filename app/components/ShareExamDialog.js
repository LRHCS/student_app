import { useState, useEffect } from 'react';
import { supabase } from '../utils/supabase/client';
import { 
  Dialog, 
  DialogContent, 
  DialogHeader, 
  DialogTitle, 
  DialogFooter,
  Button,
  Input,
  Avatar,
  Badge,
  Spinner
} from './ui';
import Image from 'next/image';

export default function ShareExamDialog({ examId, isOpen, onClose }) {
  const [searchQuery, setSearchQuery] = useState('');
  const [searchResults, setSearchResults] = useState([]);
  const [sharedWith, setSharedWith] = useState([]);
  const [isLoading, setIsLoading] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [error, setError] = useState(null);

  // Fetch current shared users when dialog opens
  useEffect(() => {
    if (isOpen && examId) {
      fetchCurrentSharedUsers();
    }
  }, [isOpen, examId]);

  const fetchCurrentSharedUsers = async () => {
    setIsLoading(true);
    setError(null);
    
    try {
      // First, get the shared_list from the exam
      const { data: exam, error: examError } = await supabase
        .from('exams')
        .select('shared_list')
        .eq('id', examId)
        .single();

      if (examError) throw examError;
      
      const sharedUserIds = exam.shared_list || [];
      
      if (sharedUserIds.length === 0) {
        setSharedWith([]);
        setIsLoading(false);
        return;
      }
      
      // Then, fetch user details for each shared user ID
      const { data: profiles, error: profilesError } = await supabase
        .from('profiles')
        .select('id, email, display_name, avatar')
        .in('id', sharedUserIds);
        
      if (profilesError) throw profilesError;
      
      setSharedWith(profiles || []);
    } catch (error) {
      console.error('Error fetching shared users:', error);
      setError('Failed to load shared users');
    } finally {
      setIsLoading(false);
    }
  };

  const searchUsers = async (query) => {
    if (!query || query.length < 2) {
      setSearchResults([]);
      return;
    }
    
    try {
      // Search by email or display name
      const { data, error } = await supabase
        .from('profiles')
        .select('id, email, display_name, avatar')
        .or(`email.ilike.%${query}%,display_name.ilike.%${query}%`)
        .limit(5);
        
      if (error) throw error;
      
      // Filter out users already in the shared list
      const filteredResults = data.filter(
        user => !sharedWith.some(sharedUser => sharedUser.id === user.id)
      );
      
      setSearchResults(filteredResults);
    } catch (error) {
      console.error('Error searching users:', error);
    }
  };

  const handleSearchChange = (e) => {
    const query = e.target.value;
    setSearchQuery(query);
    searchUsers(query);
  };

  const addUser = (user) => {
    setSharedWith([...sharedWith, user]);
    setSearchResults(searchResults.filter(result => result.id !== user.id));
    setSearchQuery('');
  };

  const removeUser = (userId) => {
    setSharedWith(sharedWith.filter(user => user.id !== userId));
  };

  const handleSave = async () => {
    setIsSaving(true);
    setError(null);
    
    try {
      // Get the current exam data
      const { data: examData } = await supabase
        .from('exams')
        .select('*')
        .eq('id', examId)
        .single();

      if (!examData) throw new Error('Exam not found');

      // Update the exam's shared_list
      const { error: examError } = await supabase
        .from('exams')
        .update({ shared_list: sharedWith.map(user => user.id) })
        .eq('id', examId);

      if (examError) throw examError;

      // Update all associated lessons' shared_list
      const { error: lessonsError } = await supabase
        .from('lessons')
        .update({ shared_list: sharedWith.map(user => user.id) })
        .eq('exam_id', examId);

      if (lessonsError) throw lessonsError;

      onClose();
    } catch (error) {
      console.error('Error saving shared users:', error);
      setError(error.message || 'Failed to save sharing settings');
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <Dialog open={isOpen} onOpenChange={onClose}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle className="text-xl font-semibold">Share Exam</DialogTitle>
        </DialogHeader>
        
        <div className="py-4">
          <div className="mb-4">
            <label className="block text-sm font-medium mb-1">
              Share with users:
            </label>
            <Input
              type="text"
              placeholder="Search by email or name"
              value={searchQuery}
              onChange={handleSearchChange}
              className="w-full"
            />
            
            {searchResults.length > 0 && (
              <div className="mt-2 border rounded-md max-h-40 overflow-y-auto">
                {searchResults.map(user => (
                  <div 
                    key={user.id}
                    className="p-2 hover:bg-gray-100 cursor-pointer flex items-center"
                    onClick={() => addUser(user)}
                  >
                    <Avatar className="h-6 w-6 mr-2">
                      <img src={user.avatar || '/default-avatar.png'} alt={user.display_name} />
                    </Avatar>
                    <div>
                      <div className="font-medium">{user.display_name || 'User'}</div>
                      <div className="text-xs text-gray-500">{user.email}</div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
          
          <div>
            <label className="block text-sm font-medium mb-2">
              Shared with:
            </label>
            
            {isLoading ? (
              <div className="flex justify-center py-4">
                <Spinner size="md" />
              </div>
            ) : sharedWith.length === 0 ? (
              <div className="text-gray-500 text-sm py-2">
                This exam is not shared with anyone
              </div>
            ) : (
              <div className="space-y-2">
                {sharedWith.map(user => (
                  <div 
                    key={user.id}
                    className="flex items-center justify-between bg-gray-50 p-2 rounded-md"
                  >
                    <div className="flex items-center">
                      <div className="h-6 w-6 mr-2">
                        <Image 
                          src={user.avatar || '/default-avatar.png'} 
                          alt={user.display_name} 
                          width={24} 
                          height={24}
                          className="rounded-full"
                        />
                      </div>
                      <div>
                        <div className="font-medium">{user.display_name || 'User'}</div>
                        <div className="text-xs text-gray-500">{user.email}</div>
                      </div>
                    </div>
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => removeUser(user.id)}
                      className="text-red-500 hover:text-red-700"
                    >
                      Remove
                    </Button>
                  </div>
                ))}
              </div>
            )}
          </div>
          
          {error && (
            <div className="mt-2 text-red-500 text-sm">
              {error}
            </div>
          )}
        </div>
        
        <DialogFooter>
          <Button variant="outline" onClick={onClose}>
            Cancel
          </Button>
          <Button 
            onClick={handleSave} 
            disabled={isSaving}
            className="ml-2"
          >
            {isSaving ? <Spinner size="sm" className="mr-2" /> : null}
            Save
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
} 