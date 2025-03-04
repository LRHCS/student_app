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
  Spinner,
  Select,
  SelectTrigger,
  SelectValue,
  SelectContent,
  SelectItem
} from '../components/ui';
import Image from 'next/image';

export default function ShareNoteDialog({ lessonId, isOpen, onClose }) {
  const [searchQuery, setSearchQuery] = useState('');
  const [searchResults, setSearchResults] = useState([]);
  const [sharedWith, setSharedWith] = useState([]);
  const [isLoading, setIsLoading] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [error, setError] = useState(null);
  const [defaultPermission, setDefaultPermission] = useState('view');

  // Fetch current shared users when dialog opens
  useEffect(() => {
    if (isOpen && lessonId) {
      fetchCurrentSharedUsers();
    }
  }, [isOpen, lessonId]);

  const fetchCurrentSharedUsers = async () => {
    setIsLoading(true);
    setError(null);
    
    try {
      // First, get the shared_list and permissions from the lesson
      const { data: lesson, error: lessonError } = await supabase
        .from('lessons')
        .select('shared_list, permissions')
        .eq('id', lessonId)
        .single();

      if (lessonError) throw lessonError;
      
      const sharedUserIds = lesson.shared_list || [];
      const permissions = lesson.permissions || {};
      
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
      
      // Add permission to each user object
      const usersWithPermissions = profiles.map(profile => ({
        ...profile,
        permission: permissions[profile.id] || 'view' // Default to 'view' if not specified
      }));
      
      setSharedWith(usersWithPermissions || []);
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
    setSharedWith([...sharedWith, { ...user, permission: defaultPermission }]);
    setSearchResults(searchResults.filter(result => result.id !== user.id));
    setSearchQuery('');
  };

  const removeUser = (userId) => {
    setSharedWith(sharedWith.filter(user => user.id !== userId));
  };

  const updateUserPermission = (userId, permission) => {
    setSharedWith(sharedWith.map(user => 
      user.id === userId ? { ...user, permission } : user
    ));
  };

  const handleSave = async () => {
    setIsSaving(true);
    setError(null);
    
    try {
      // Create a permissions object mapping user IDs to their permission level
      const permissions = {};
      sharedWith.forEach(user => {
        permissions[user.id] = user.permission || 'view';
      });
      
      const response = await fetch('/api/lessons/share', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          lessonId,
          userIds: sharedWith.map(user => user.id),
          permissions,
        }),
      });
      
      const data = await response.json();
      
      if (!response.ok) {
        throw new Error(data.error || 'Failed to share note');
      }
      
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
          <DialogTitle className="text-xl font-semibold">Share Note</DialogTitle>
        </DialogHeader>
        
        <div className="py-4">
          <div className="mb-4">
            <label className="block text-sm font-medium mb-1">
              Share with users:
            </label>
            <div className="flex items-center gap-2 mb-2">
              <Input
                type="text"
                placeholder="Search by email or name"
                value={searchQuery}
                onChange={handleSearchChange}
                className="w-full"
              />
              <Select 
                value={defaultPermission} 
                onValueChange={setDefaultPermission}
              >
                <SelectTrigger className="w-[120px]">
                  <SelectValue placeholder="Permission" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="view">View only</SelectItem>
                  <SelectItem value="edit">Can edit</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="text-xs text-gray-500 mb-2">
              Set default permission for new users
            </div>
            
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
                This note is not shared with anyone
              </div>
            ) : (
              <div className="space-y-2">
                {sharedWith.map(user => (
                  <div 
                    key={user.id}
                    className="flex items-center justify-between bg-gray-50 p-2 rounded-md"
                  >
                    <div className="flex items-center">
                      <Image src={user.avatar || '/default-avatar.png'} alt={user.display_name} className="mr-2 rounded-full" height={24} width={24} />
                      <div>
                        <div className="font-medium">{user.display_name || 'User'}</div>
                        <div className="text-xs text-gray-500">{user.email}</div>
                      </div>
                    </div>
                    <div className="flex items-center gap-2">
                      <Select 
                        value={user.permission || 'view'} 
                        onValueChange={(value) => updateUserPermission(user.id, value)}
                      >
                        <SelectTrigger className="w-[120px] h-8 text-sm">
                          <SelectValue placeholder="Permission" />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="view">View only</SelectItem>
                          <SelectItem value="edit">Can edit</SelectItem>
                        </SelectContent>
                      </Select>
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => removeUser(user.id)}
                        className="text-red-500 hover:text-red-700 h-8"
                      >
                        Remove
                      </Button>
                    </div>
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