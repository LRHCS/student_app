import { createRouteHandlerClient } from '@supabase/auth-helpers-nextjs';
import { cookies } from 'next/headers';
import { NextResponse } from 'next/server';

export async function POST(request) {
  const cookieStore = cookies();
  const supabase = createRouteHandlerClient({ cookies: () => cookieStore });
  
  try {
    // Check if user is authenticated
    const { data: { session } } = await supabase.auth.getSession();
    if (!session) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    // Parse request body
    const { lessonId, userIds, removeUserIds, permissions } = await request.json();
    
    if (!lessonId) {
      return NextResponse.json({ error: 'Lesson ID is required' }, { status: 400 });
    }

    // Fetch the current lesson to check ownership and get existing shared_list and permissions
    const { data: lesson, error: fetchError } = await supabase
      .from('lessons')
      .select('uid, shared_list, permissions')
      .eq('id', lessonId)
      .single();
    
    if (fetchError) {
      return NextResponse.json({ error: 'Failed to fetch lesson' }, { status: 500 });
    }

    // Verify the current user is the owner of the lesson
    if (lesson.uid !== session.user.id) {
      return NextResponse.json({ error: 'You do not have permission to share this note' }, { status: 403 });
    }

    // Update shared_list based on the request
    let updatedSharedList = lesson.shared_list || [];
    
    // Add new users if provided
    if (userIds && userIds.length > 0) {
      // Filter out duplicates and add new valid users
      userIds.forEach(userId => {
        if (userId && !updatedSharedList.includes(userId)) {
          updatedSharedList.push(userId);
        }
      });
    }
    
    // Remove users if provided
    if (removeUserIds && removeUserIds.length > 0) {
      updatedSharedList = updatedSharedList.filter(id => !removeUserIds.includes(id));
    }
    
    // Update permissions
    let updatedPermissions = lesson.permissions || {};
    
    // Add or update permissions for users
    if (permissions) {
      updatedPermissions = { ...updatedPermissions, ...permissions };
    }
    
    // Remove permissions for users who were removed
    if (removeUserIds && removeUserIds.length > 0) {
      removeUserIds.forEach(id => {
        if (updatedPermissions[id]) {
          delete updatedPermissions[id];
        }
      });
    }
    
    // Clean up permissions for users who are not in the shared_list
    Object.keys(updatedPermissions).forEach(userId => {
      if (!updatedSharedList.includes(userId)) {
        delete updatedPermissions[userId];
      }
    });
    
    // Update the lesson with the new shared_list and permissions
    const { error: updateError } = await supabase
      .from('lessons')
      .update({ 
        shared_list: updatedSharedList,
        permissions: updatedPermissions
      })
      .eq('id', lessonId);
    
    if (updateError) {
      return NextResponse.json({ error: 'Failed to update sharing settings' }, { status: 500 });
    }
    
    return NextResponse.json({ 
      success: true, 
      shared_list: updatedSharedList,
      permissions: updatedPermissions
    });
    
  } catch (error) {
    console.error('Error sharing lesson:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
} 