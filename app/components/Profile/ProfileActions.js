"use client";

import { useState, useEffect } from "react";
import { supabase } from "../../utils/supabase/client";
import { useRouter } from "next/navigation";
import { FaEdit, FaCamera } from "react-icons/fa";
import Image from "next/image";

export default function ProfileActions({ userId, currentAvatar }) {
    const router = useRouter();
    const [isEditModalOpen, setIsEditModalOpen] = useState(false);
    const [newDisplayName, setNewDisplayName] = useState("");
    const [isUpdating, setIsUpdating] = useState(false);
    const [isAvatarUploading, setIsAvatarUploading] = useState(false);
    const [avatarPreview, setAvatarPreview] = useState(null);
    const [avatarUrl, setAvatarUrl] = useState(currentAvatar || '/default-avatar.png');
    
    // Update avatar URL if prop changes
    useEffect(() => {
        if (currentAvatar) {
            setAvatarUrl(currentAvatar);
        }
    }, [currentAvatar]);
    
    async function signOut() {
        await supabase.auth.signOut();
        // First try to push to the root path
        router.push('/');
        // Then force a complete page reload to ensure all state is reset
        setTimeout(() => {
            window.location.href = '/';
        }, 100);
    }
    
    async function updateDisplayName(e) {
        e.preventDefault();
        
        if (!newDisplayName.trim()) {
            alert("Display name cannot be empty");
            return;
        }
        
        try {
            setIsUpdating(true);
            
            const { error } = await supabase
                .from('profiles')
                .update({ display_name: newDisplayName })
                .eq('id', userId);

            if (error) throw error;
            
            setIsEditModalOpen(false);
            // Use router.refresh() instead of page reload
            router.refresh();
            
        } catch (error) {
            alert('Error updating display name: ' + error.message);
        } finally {
            setIsUpdating(false);
        }
    }

    async function uploadAvatar(e) {
        const file = e.target.files[0];
        if (!file) return;

        // Preview the selected image
        const reader = new FileReader();
        reader.onload = (e) => {
            setAvatarPreview(e.target.result);
        };
        reader.readAsDataURL(file);

        try {
            setIsAvatarUploading(true);

            // Upload file to Supabase Storage
            const fileExt = file.name.split('.').pop();
            const fileName = `${Math.random().toString(36).substring(2)}.${fileExt}`;
            const filePath = `${userId}/${fileName}`;

            const { error: uploadError } = await supabase.storage
                .from('avatar')
                .upload(filePath, file);

            if (uploadError) throw uploadError;

            // Get public URL for the uploaded file
            const { data } = await supabase.storage
                .from('avatar')
                .getPublicUrl(filePath);

            // Update profile with new avatar URL
            const { error: updateError } = await supabase
                .from('profiles')
                .update({ avatar: data.publicUrl })
                .eq('id', userId);

            if (updateError) throw updateError;

            // Update local state
            setAvatarUrl(data.publicUrl);
            setAvatarPreview(null);
            
            // Refresh the page to show the new avatar
            router.refresh();
            
        } catch (error) {
            console.error('Error uploading avatar:', error);
            alert('Error uploading avatar: ' + error.message);
        } finally {
            setIsAvatarUploading(false);
        }
    }
    
    return (
        <>
            <div className="flex flex-col items-center gap-2">
                {/* Avatar Upload Button */}
                <div className="relative mb-2 group">
                    <label htmlFor="avatar-upload" className="cursor-pointer">
                        <div className="absolute inset-0 bg-black bg-opacity-0 group-hover:bg-opacity-30 rounded-full flex items-center justify-center transition-all duration-200 z-10">
                            <FaCamera className="text-white opacity-0 group-hover:opacity-100 text-xl" />
                        </div>
                        <div className="h-32 w-32 relative">
                            <Image
                                src={avatarPreview || avatarUrl}
                                alt="Profile"
                                fill
                                className="rounded-full object-cover border-4 border-white shadow-lg"
                            />
                        </div>
                    </label>
                    <input
                        id="avatar-upload"
                        type="file"
                        accept="image/*"
                        onChange={uploadAvatar}
                        className="hidden"
                        disabled={isAvatarUploading}
                    />
                    {isAvatarUploading && (
                        <div className="absolute inset-0 bg-black bg-opacity-30 rounded-full flex items-center justify-center">
                            <div className="animate-spin rounded-full h-6 w-6 border-b-2 border-white"></div>
                        </div>
                    )}
                </div>
                <div className="text-sm text-gray-500 mb-3">Click photo to change</div>

                <div className="flex gap-2 justify-center">
                    <button
                        onClick={() => {
                            setNewDisplayName("");
                            setIsEditModalOpen(true);
                        }}
                        className="py-2 px-4 border border-transparent rounded-md shadow-sm text-sm font-medium text-white bg-blue-600 hover:bg-blue-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-blue-500 flex items-center gap-2"
                    >
                        <FaEdit /> Edit Profile
                    </button>
                    <button
                        onClick={signOut}
                        className="py-2 px-4 border border-transparent rounded-md shadow-sm text-sm font-medium text-white bg-red-600 hover:bg-red-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-red-500"
                    >
                        Sign Out
                    </button>
                </div>
            </div>
            
            {/* Edit Display Name Modal */}
            {isEditModalOpen && (
                <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center p-4 z-50">
                    <div className="bg-white rounded-lg p-6 w-full max-w-md">
                        <div className="flex justify-between items-center mb-4">
                            <h3 className="text-lg font-semibold text-gray-900">
                                Edit Display Name
                            </h3>
                            <button
                                onClick={() => setIsEditModalOpen(false)}
                                className="text-gray-400 hover:text-gray-500"
                            >
                                <svg xmlns="http://www.w3.org/2000/svg" className="h-6 w-6" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                                </svg>
                            </button>
                        </div>

                        <form onSubmit={updateDisplayName} className="space-y-4">
                            <div>
                                <label htmlFor="displayName" className="block text-sm font-medium text-gray-700">
                                    Display Name
                                </label>
                                <input
                                    type="text"
                                    id="displayName"
                                    value={newDisplayName}
                                    onChange={(e) => setNewDisplayName(e.target.value)}
                                    className="mt-1 block w-full rounded-md border-gray-300 shadow-sm focus:border-blue-500 focus:ring-blue-500"
                                    placeholder="Enter new display name"
                                    required
                                />
                            </div>

                            <div className="flex gap-3">
                                <button
                                    type="button"
                                    onClick={() => setIsEditModalOpen(false)}
                                    className="flex-1 py-2 px-4 border border-gray-300 rounded-md text-sm font-medium text-gray-700 hover:bg-gray-50 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-blue-500"
                                >
                                    Cancel
                                </button>
                                <button
                                    type="submit"
                                    disabled={isUpdating}
                                    className="flex-1 py-2 px-4 border border-transparent rounded-md shadow-sm text-sm font-medium text-white bg-blue-600 hover:bg-blue-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-blue-500"
                                >
                                    {isUpdating ? "Updating..." : "Save"}
                                </button>
                            </div>
                        </form>
                    </div>
                </div>
            )}
        </>
    );
} 