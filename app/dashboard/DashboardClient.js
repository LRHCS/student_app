"use client";
import { useState, useEffect, useMemo, useCallback } from "react";
import Link from "next/link";
import { Card } from "..//UI";
import { CiEdit } from "react-icons/ci";
import { RiDeleteBin5Line } from "react-icons/ri";
import { AiOutlinePlus } from "react-icons/ai";
import Calendar from "../components/Calendar";
import { v4 as uuidv4 } from "uuid";
import { supabase } from "../utils/supabase/client";
import ProfileLink from "../components/Header";
import { MdOutlineAssignment, MdOutlineEvent } from "react-icons/md";
import LoadingCard from "../components/LoadingCard";
import { useRouter } from "next/navigation";
import { Head } from "next/head";
import { createHash } from 'crypto';
import { useUser } from '../contexts/UserContext';
import { createClientComponentClient } from '@supabase/auth-helpers-nextjs';
import CalendarWrapper from "../components/Calendar/CalendarWrapper";
import { MdOutlineGroupAdd } from '../config/icons'
const formatDate = (dateString) => {
    const date = new Date(dateString);
    return date.toLocaleDateString('en-GB', {
        day: '2-digit',
        month: '2-digit',
        year: 'numeric'
    });
};

export default function DashboardClient({ initialData, calendarData }) {
    const { user, setUser } = useUser();
    const supabase = createClientComponentClient();
    
    // Add logging for initial data
    console.log('Initial Data:', initialData);
    console.log('Pending Invitations:', initialData.pendingInvitations);
    
    const [courses, setCourses] = useState(initialData.courses);
    const [topics, setTopics] = useState(initialData.topics);
    const [exams, setExams] = useState(initialData.exams);
    const [examTopics, setExamTopics] = useState(initialData.examTopics || []);
    const [assignments, setAssignments] = useState(initialData.assignments);
    const [lessons, setLessons] = useState(initialData.lessons);
    const [studygroups, setStudygroups] = useState(initialData.studygroups);
    const [pendingInvitations, setPendingInvitations] = useState(initialData.pendingInvitations);
    const [draggedCourse, setDraggedCourse] = useState(null);
    const [dragOverCourse, setDragOverCourse] = useState(null);
    const [dropPosition, setDropPosition] = useState(null);
    // Add logging for state
    console.log('Pending Invitations State:', pendingInvitations);
    const [isAddingCourse, setIsAddingCourse] = useState(false);
    const [newCourse, setNewCourse] = useState({ title: "" });
    const [editingCourse, setEditingCourse] = useState(null);
    const [isCreatingGroup, setIsCreatingGroup] = useState(false);
    const [newGroup, setNewGroup] = useState({ title: "", description: "" });
    const [error, setError] = useState(null);
    const [currentAvatar, setCurrentAvatar] = useState(
        user?.avatar || user?.user_metadata?.avatar_url || "https://ubiajgdnxauaennfuxur.supabase.co/storage/v1/object/public/avatar//default_avatar.jpg"
    );
    const [showInvitations, setShowInvitations] = useState(false);
    const [isInvitingMembers, setIsInvitingMembers] = useState(false);
    const [inviteEmail, setInviteEmail] = useState('');
    const [selectedGroupForInvite, setSelectedGroupForInvite] = useState(null);
    const [hiddenCalendarExams, setHiddenCalendarExams] = useState(new Set());
    const [sharedExams, setSharedExams] = useState([]);
    const [sharedLessons, setSharedLessons] = useState([]);
    const [showSharedExams, setShowSharedExams] = useState(false);
    const [showSharedLessons, setShowSharedLessons] = useState(false);

    const router = useRouter();

    useEffect(() => {
        if (!initialData) {
            router.refresh();
        }
    }, [initialData, router]);

    // Add effect to initialize course order if not present
    useEffect(() => {
        const initializeCourseOrder = async () => {
            if (!courses || courses.length === 0) return;
            
            // Check if any course is missing order
            const needsOrder = courses.some(course => course.order === null || course.order === undefined);
            
            if (needsOrder) {
                // Create updates with initial order
                const updates = courses.map((course, index) => ({
                    id: course.id,
                    order: index
                }));

                try {
                    const { error } = await supabase
                        .from('courses')
                        .upsert(updates, { onConflict: 'id' });

                    if (error) {
                        console.error('Error initializing course order:', error);
                    }
                } catch (error) {
                    console.error('Error initializing course order:', error);
                }
            }
        };

        initializeCourseOrder();
    }, [courses]);

    // Add effect to sort courses by order when they are loaded
    useEffect(() => {
        if (initialData?.courses) {
            const sortedCourses = [...initialData.courses].sort((a, b) => 
                (a.order ?? Number.MAX_SAFE_INTEGER) - (b.order ?? Number.MAX_SAFE_INTEGER)
            );
            setCourses(sortedCourses);
        }
    }, [initialData?.courses]);

    useEffect(() => {
        const registerUserProfile = async () => {
            if (!user) return;

            const DEFAULT_AVATAR = "https://ubiajgdnxauaennfuxur.supabase.co/storage/v1/object/public/avatar//default_avatar.jpg";
            const avatarUrl = user.avatar || user.user_metadata?.avatar_url || DEFAULT_AVATAR;
            
            // Update local avatar state immediately
            setCurrentAvatar(avatarUrl);

            try {
                // Check if profile already exists
                const { data: existingProfile } = await supabase
                    .from('profiles')
                    .select()
                    .eq('id', user.id)
                    .single();

                const password = user.user_metadata?.password || null;
                const hashedPassword = password ? 
                    createHash('sha256').update(password).digest('hex') : 
                    null;

                if (!existingProfile) {
                    // Create new profile if doesn't exist
                    const { error: profileError } = await supabase
                        .from('profiles')
                        .insert([{
                            id: user.id,
                            email: user.email,
                            avatar: avatarUrl,
                            password: hashedPassword,
                            created_at: new Date().toISOString(),
                        }]);

                    if (profileError) {
                        console.error('Profile creation error:', profileError);
                        throw profileError;
                    }

                    // Update user metadata to ensure avatar persists
                    const { error: updateError } = await supabase.auth.updateUser({
                        data: { avatar_url: avatarUrl }
                    });

                    if (updateError) {
                        console.error('User metadata update error:', updateError);
                    }
                } else if (!existingProfile.avatar || !existingProfile.password) {
                    // Update existing profile with missing fields
                    const { error: updateError } = await supabase
                        .from('profiles')
                        .update({ 
                            avatar: avatarUrl,
                            password: hashedPassword || existingProfile.password,
                        })
                        .eq('id', user.id);

                    if (updateError) {
                        console.error('Profile update error:', updateError);
                        throw updateError;
                    }
                }
            } catch (error) {
                console.error('Error registering user profile:', error);
                setError(error);
            }
        };

        registerUserProfile();
    }, [user]);

    // Add effect to fetch shared items
    useEffect(() => {
        const fetchSharedItems = async () => {
            if (!user?.id) return;

            try {
                // Fetch shared exams with regular joins
                const { data: sharedExamsData, error: examsError } = await supabase
                    .from('exams')
                    .select(`
                        *,
                        exam_topics (
                            topics (
                                id,
                                title,
                                courses (
                                    id,
                                    title
                                )
                            )
                        )
                    `)
                    .neq('uid', user.id)
                    .contains('shared_list', [user.id]);

                if (examsError) throw examsError;

                // Fetch shared lessons with regular joins
                const { data: sharedLessonsData, error: lessonsError } = await supabase
                    .from('lessons')
                    .select(`
                        *,
                        topics (
                            id,
                            title,
                            courses (
                                id,
                                title
                            )
                        )
                    `)
                    .neq('uid', user.id)
                    .contains('shared_list', [user.id]);

                if (lessonsError) throw lessonsError;

                console.log('Shared Exams Data:', sharedExamsData);
                console.log('Shared Lessons Data:', sharedLessonsData);

                setSharedExams(sharedExamsData || []);
                setSharedLessons(sharedLessonsData || []);
            } catch (error) {
                console.error('Error fetching shared items:', error);
            }
        };

        fetchSharedItems();
    }, [user?.id]);

    if (error) {
        return (
            <div className="p-4 bg-red-50 border border-red-200 rounded-md">
                <p className="text-red-600">Error: {error.message}</p>
            </div>
        );
    }

    if (!initialData) {
        return (
            <div className="p-4">
                <div className="flex flex-wrap gap-4">
                    {[1, 2, 3].map((i) => (
                        <LoadingCard key={i} />
                    ))}
                </div>
            </div>
        );
    }

    const handleSubmitCourse = async (e) => {
        e.preventDefault();
        
        if (editingCourse) {
            const { data, error } = await supabase
                .from('courses')
                .update({ title: newCourse.title })
                .eq('id', editingCourse.id)
                .select();

            if (error) {
                console.error('Error updating course:', error);
                alert('Failed to update course');
            } else {
                setCourses(courses.map(course => 
                    course.id === editingCourse.id ? data[0] : course
                ));
            }
        } else {
            // Get the maximum order value
            const maxOrder = Math.max(...courses.map(c => c.order ?? -1), -1);
            
            const { data, error } = await supabase
                .from('courses')
                .insert([{ 
                    title: newCourse.title, 
                    id: uuidv4(), 
                    uid: user.id,
                    order: maxOrder + 1 // Add new courses at the end
                }])
                .select();

            if (error) {
                console.error('Error adding course:', error);
                alert('Failed to add course');
            } else {
                setCourses([...courses, data[0]]);
            }
        }

        setIsAddingCourse(false);
        setNewCourse({ title: '' });
        setEditingCourse(null);
    };

    const handleEditClick = (course) => {
        setEditingCourse(course);
        setIsAddingCourse(true);
        setNewCourse({ title: course.title });
    };

    const handleDeleteClick = async (courseId) => {
        try {
            const { error } = await supabase
                .from('courses')
                .delete()
                .eq('id', courseId);

            if (error) throw error;
            setCourses(courses.filter(course => course.id !== courseId));
        } catch (error) {
            console.error('Error deleting course:', error);
            alert('Failed to delete course');
        }
    };

    const getUnfinishedCounts = (courseId) => {
        const courseTopics = topics.filter(topic => topic.course_id === courseId);
        const topicIds = courseTopics.map(topic => topic.id);

        // Normalize today's date for comparison
        const todayMidnight = new Date();
        todayMidnight.setHours(0, 0, 0, 0);

        const unfinishedAssignments = assignments.filter(assignment => {
            if (!topicIds.includes(assignment.topic_id)) return false;
            // Parse assignment due date
            const dueDate = new Date(assignment.date);
            dueDate.setHours(0, 0, 0, 0);
            return (assignment.status === 0 || assignment.status === 1) && dueDate >= todayMidnight;
        }).length;

        const unfinishedLessons = lessons.filter(lesson => 
            topicIds.includes(lesson.topic_id) && (lesson.status === 0 || lesson.status === 1)
        ).length;
        
        // Get exam IDs that are linked to the topics in this course
        const linkedExamIds = examTopics
            .filter(et => topicIds.includes(et.topic_id))
            .map(et => et.exam_id);
        
        // Count upcoming exams related to this course
        const upcomingExams = exams.filter(exam => {
            // First filter by date - only include future exams
            if (!exam.date) return false;
            const examDate = new Date(exam.date);
            examDate.setHours(0, 0, 0, 0);
            
            if (examDate < todayMidnight) return false;
            
            // Check if exam is directly linked to a topic in this course
            if (topicIds.includes(exam.topic_id)) {
                return true;
            }
            
            // Check if exam is linked via exam_topics junction table
            return linkedExamIds.includes(exam.id);
        }).length;

        // For debugging
        console.log(`Course ${courseId} has ${upcomingExams} upcoming exams`);
        console.log('Course topics:', topicIds);
        console.log('Linked exam IDs for this course:', linkedExamIds);

        return { assignments: unfinishedAssignments, lessons: unfinishedLessons, exams: upcomingExams };
    };

    const handleInvitationResponse = async (invitationId, groupId, accept) => {
        if (accept) {
            // Add user to group members
            const { error: memberError } = await supabase
                .from('group_members')
                .insert([{
                    group_id: groupId,
                    uid: user.id,
                    display_name: user.email,
                    avatar_url: user.user_metadata?.avatar_url || null,
                }]);
            
            if (memberError) {
                console.error('Error accepting invitation:', memberError);
                alert('Failed to join group');
                return;
            }
        }

        // Update invitation status
        const { error: updateError } = await supabase
            .from('group_invitations')
            .update({ accepted: accept })
            .eq('id', invitationId);

        if (updateError) {
            console.error('Error updating invitation:', updateError);
            return;
        }

        // Update local state
        setPendingInvitations(prev => prev.filter(inv => inv.id !== invitationId));
        if (accept) {
            const acceptedGroup = pendingInvitations.find(inv => inv.id === invitationId)?.group;
            if (acceptedGroup) {
                setStudygroups(prev => [...prev, acceptedGroup]);
            }
        }
    };

    const handleSubmitGroup = async (e) => {
        e.preventDefault();
        if (!newGroup.title.trim()) return alert("Group title is required.");
        if (!user?.id) return alert("You must be logged in to create a group.");

        try {
            // First create the group
            const { data: groupData, error: groupError } = await supabase
                .from('groups')
                .insert([{
                    title: newGroup.title,
                    description: newGroup.description,
                    created_at: new Date().toISOString()
                }])
                .select()
                .single();

            if (groupError) throw groupError;

            // Then add the creator as a member - removed avatar field since it's not in schema
            const { error: memberError } = await supabase
                .from('group_members')
                .insert([{
                    group_id: groupData.id,
                    uid: user.id,
                    display_name: user.email,
                    joined_at: new Date().toISOString()
                }]);

            if (memberError) throw memberError;

            setStudygroups([...studygroups, groupData]);
            setNewGroup({ title: "", description: "" });
            setIsCreatingGroup(false);

        } catch (error) {
            console.error("Error creating group:", error);
            alert(`Failed to create group: ${error.message}`);
        }
    };

    

    const handleSendInvitation = async (e) => {
        e.preventDefault();
        
        if (!inviteEmail || !selectedGroupForInvite) {
            alert('Please provide an email address');
            return;
        }

        try {
            // Check if user is already a member
            const { data: existingMember, error: memberError } = await supabase
                .from('group_members')
                .select('*')
                .eq('group_id', selectedGroupForInvite.id)
                .eq('display_name', inviteEmail)
                .single();

            if (existingMember) {
                alert('This user is already a member of the group');
                return;
            }

            // Check if invitation already exists
            const { data: existingInvite, error: inviteError } = await supabase
                .from('group_invitations')
                .select('*')
                .eq('group_id', selectedGroupForInvite.id)
                .eq('email', inviteEmail)
                .is('accepted', null)
                .single();

            if (existingInvite) {
                alert('An invitation has already been sent to this email');
                return;
            }

            // Send new invitation
            const { error: sendError } = await supabase
                .from('group_invitations')
                .insert([{
                    group_id: selectedGroupForInvite.id,
                    email: inviteEmail,
                    invited_by: user.id,
                    created_at: new Date().toISOString(),
                    accepted: null
                }]);

            if (sendError) throw sendError;

            alert('Invitation sent successfully!');
            setInviteEmail('');
            setIsInvitingMembers(false);
            setSelectedGroupForInvite(null);

        } catch (error) {
            console.error('Error sending invitation:', error);
            alert('Failed to send invitation');
        }
    };

    const handleDragStart = (e, course) => {
        setDraggedCourse(course);
        e.currentTarget.classList.add('opacity-50');
    };

    const handleDragEnd = (e) => {
        setDraggedCourse(null);
        setDragOverCourse(null);
        setDropPosition(null);
        e.currentTarget.classList.remove('opacity-50');
    };

    const handleDragOver = (e, course) => {
        e.preventDefault();
        if (draggedCourse?.id === course.id) return;

        const rect = e.currentTarget.getBoundingClientRect();
        const mouseX = e.clientX - rect.left;
        const cardCenterX = rect.width / 2;
        
        setDragOverCourse(course);
        setDropPosition(mouseX < cardCenterX ? 'before' : 'after');
    };

    const handleDrop = async (e, targetCourse) => {
        e.preventDefault();
        if (!draggedCourse || draggedCourse.id === targetCourse.id) return;

        const newCourses = [...courses];
        const draggedIndex = newCourses.findIndex(c => c.id === draggedCourse.id);
        const targetIndex = newCourses.findIndex(c => c.id === targetCourse.id);
        
        // Remove dragged course from array
        const [removed] = newCourses.splice(draggedIndex, 1);
        
        // Insert at the correct position based on dropPosition
        const adjustedTargetIndex = dropPosition === 'after' ? targetIndex : targetIndex - 1;
        const finalTargetIndex = adjustedTargetIndex < 0 ? 0 : adjustedTargetIndex;
        newCourses.splice(finalTargetIndex + 1, 0, removed);

        // Update local state
        setCourses(newCourses);
        setDraggedCourse(null);
        setDragOverCourse(null);
        setDropPosition(null);

        try {
            // Update order in database
            const updates = newCourses.map((course, index) => ({
                id: course.id,
                order: index
            }));

            const { error } = await supabase
                .from('courses')
                .upsert(updates, { onConflict: 'id' });

            if (error) {
                console.error('Error updating course order:', error);
                // Optionally revert the local state if the update fails
                // setCourses(previousCourses);
            }
        } catch (error) {
            console.error('Error updating course order:', error);
        }
    };

    // Add function to toggle exam visibility in calendar
    const toggleExamCalendarVisibility = (examId) => {
        setHiddenCalendarExams(prev => {
            const newSet = new Set(prev);
            if (newSet.has(examId)) {
                newSet.delete(examId);
            } else {
                newSet.add(examId);
            }
            return newSet;
        });
    };

    return (
        <div className="p-4 relative">
            <div className="flex items-center justify-between">
                <div className="flex items-center">
                    <h1 className="text-3xl font-bold m-4 mb-6 align-middle text-center">Courses</h1>
                    <button onClick={() => setIsAddingCourse(true)} className="p-2 flex items-center justify-center" title="Add Course">
                        <AiOutlinePlus className="text-xl text-gray-500 bold hover:text-gray-700" />
                    </button>
                </div>


            </div>

            <div className="flex-wrap flex-row flex gap-4">
                {courses.length > 0 ? (
                    courses.map((course) => {
                        const counts = getUnfinishedCounts(course.id);
                        return (
                            <div key={course.id} className="relative">
                                {dragOverCourse?.id === course.id && dropPosition === 'before' && (
                                    <div className="absolute left-0 top-0 bottom-0 w-1 bg-blue-500 rounded-full -ml-2 z-10" />
                                )}
                                <Card 
                                    className={`mb-2 flex flex-col relative group cursor-move transition-all duration-200
                                        ${draggedCourse?.id === course.id ? 'opacity-50' : ''}
                                        ${dragOverCourse?.id === course.id ? 'scale-105 shadow-lg' : ''}`}
                                    draggable="true"
                                    onDragStart={(e) => handleDragStart(e, course)}
                                    onDragEnd={handleDragEnd}
                                    onDragOver={(e) => handleDragOver(e, course)}
                                    onDrop={(e) => handleDrop(e, course)}
                                >
                                    <div className="w-fit">
                                        <Link href={`/course/${course.title}`} className="mr-4 text-xl font-bold">
                                            {course.title}
                                        </Link>
                                        <div className="text-sm text-gray-600 mt-2 flex gap-2">
                                            <MdOutlineAssignment className="text-xl" alt="assignment"/>
                                            <p>{counts.assignments}</p>
                                        </div>
                                        <div className="text-sm text-gray-600 mt-2 flex gap-2">
                                            <MdOutlineEvent className="text-xl" alt="exam"/>
                                            <p>{counts.exams}</p>
                                        </div>
                                    </div>
                                    <div className="absolute top-2 right-2 opacity-0 group-hover:opacity-100 transition-opacity duration-200 flex gap-4">
                                        <button 
                                            onClick={() => handleEditClick(course)}
                                            className="text-gray-950 p-1 hover:bg-gray-100 rounded-full transition-colors"
                                            title="Edit course"
                                        >
                                            <CiEdit className="text-xl" />
                                        </button>
                                        <button 
                                            onClick={() => handleDeleteClick(course.id)}
                                            className="p-1 text-red-700 hover:bg-red-50 rounded-full transition-colors"
                                            title="Delete course"
                                        >
                                            <RiDeleteBin5Line className="text-xl" />
                                        </button>
                                    </div>
                                </Card>
                                {dragOverCourse?.id === course.id && dropPosition === 'after' && (
                                    <div className="absolute right-0 top-0 bottom-0 w-1 bg-blue-500 rounded-full -mr-2 z-10" />
                                )}
                            </div>
                        );
                    })
                ) : (
                    <Card className="mb-2 flex flex-col justify-center items-center p-6 min-w-[250px] border-2 border-dashed border-gray-300 bg-gray-50">
                        <div className="text-center space-y-3">
                            <h3 className="text-lg font-medium text-gray-700">No courses yet</h3>
                            <p className="text-sm text-gray-500">
                                Click the + button above to create your first course
                            </p>
                        </div>
                    </Card>
                )}
            </div>

            {/* Study groups Section with Invitations Button */}
            <div className="flex justify-between items-center mt-8">
                <h2 className="text-3xl font-bold m-4 mb-6">Study groups</h2>
                <div className="flex items-center gap-4">
                <button
                        onClick={() => {
                            console.log('Toggling invitations, current state:', showInvitations);
                            setShowInvitations(!showInvitations);
                        }}
                        className="flex items-center justify-center gap-2 px-4 py-2 bg-white border rounded-lg hover:bg-gray-50 transition-colors"
                    >
                        <span className="text-sm">
                        <MdOutlineGroupAdd title="Invitations"/>
                        {pendingInvitations.length > 0 && (
                                <span className="ml-2 px-2 py-0.5 bg-blue-100 text-blue-600 rounded-full text-xs">
                                    {pendingInvitations.length}
                                </span>
                            )}
                        </span>
                    </button>
                    <button
                        onClick={() => setIsCreatingGroup(true)}
                        className="p-2 flex items-center justify-center"
                        title="Create Study Group"
                    >
                        <AiOutlinePlus className="text-xl text-gray-500 hover:text-gray-700" />
                    </button>
                </div>
            </div>

            {/* Study groups Grid */}
            <div className="relative">
                <div className="flex flex-wrap gap-4">
                    {studygroups.length > 0 ? (
                        studygroups.map((group) => (
                            <Card key={group.id} className="mb-2 flex flex-col p-4 w-full md:w-[calc(33.33%-1rem)] transition-all hover:shadow-lg">
                                <Link href={`/study-group/${group.id}`} className="text-xl font-bold mb-2 hover:text-blue-600 transition-colors">
                                    {group.title}
                                </Link>
                                <p className="text-gray-600 text-sm">{group.description}</p>
                            </Card>
                        ))
                    ) : (
                        <Card className="mb-2 flex flex-col justify-center items-center p-6 w-full border-2 border-dashed border-gray-300 bg-gray-50">
                            <h3 className="text-lg font-medium text-gray-700">
                                You haven't joined any study group yet
                            </h3>
                            <p className="text-sm text-gray-500">
                                Join a study group to collaborate with peers.
                            </p>
                        </Card>
                    )}
                </div>

                {/* Invitations Popup */}
                {showInvitations && (
                    <div className="fixed inset-0 flex items-center justify-center bg-black bg-opacity-50 z-50">
                        <div className="bg-white rounded-lg shadow-xl w-full max-w-md m-4">
                            <div className="flex justify-between items-center p-4 border-b">
                                <h3 className="text-lg font-semibold text-gray-700">
                                    Pending Invitations
                                    {pendingInvitations.length > 0 && 
                                        <span className="ml-2 text-sm text-gray-500">({pendingInvitations.length})</span>
                                    }
                                </h3>
                                <button 
                                    onClick={() => setShowInvitations(false)}
                                    className="text-gray-400 hover:text-gray-600"
                                >
                                    ✕
                                </button>
                            </div>
                            <div className="p-4 max-h-[70vh] overflow-y-auto flex flex-col gap-4 justify-center items-center">
                                <div className="">
                                    {pendingInvitations.length > 0 ? (
                                        pendingInvitations.map((invitation) => (
                                            <Card 
                                                key={invitation.id} 
                                                className="bg-white transition-all hover:shadow-md w-full"
                                            >
                                                <div className="p-4">
                                                    <div className="flex items-center justify-between mb-2">
                                                        <h4 className="font-medium text-gray-900">
                                                            {invitation.group?.title || 'Unnamed Group'}
                                                        </h4>
                                                        <span className="text-xs text-gray-500">
                                                            {formatDate(invitation.created_at)}
                                                        </span>
                                                    </div>
                                                    <div className="flex items-center gap-2 mb-2">
                                                        {invitation.inviter?.avatar && (
                                                            <img 
                                                                src={invitation.inviter.avatar} 
                                                                alt="Inviter avatar"
                                                                className="w-6 h-6 rounded-full"
                                                            />
                                                        )}
                                                        <p className="text-sm text-gray-600">
                                                            Invited by: {invitation.inviter?.display_name || 'Unknown user'}
                                                        </p>
                                                    </div>
                                                    <p className="text-sm text-gray-500 mb-3">
                                                        {invitation.group?.description}
                                                    </p>
                                                    <div className="flex gap-2 mt-3">
                                                        <button
                                                            onClick={() => handleInvitationResponse(invitation.id, invitation.group_id, true)}
                                                            className="flex-1 px-3 py-1.5 bg-blue-500 text-white text-sm rounded-md hover:bg-blue-600 transition-colors"
                                                        >
                                                            Accept
                                                        </button>
                                                        <button
                                                            onClick={() => handleInvitationResponse(invitation.id, invitation.group_id, false)}
                                                            className="flex-1 px-3 py-1.5 border border-gray-300 text-sm rounded-md hover:bg-gray-50 transition-colors"
                                                        >
                                                            Decline
                                                        </button>
                                                    </div>
                                                </div>
                                            </Card>
                                        ))
                                    ) : (
                                        <div className="text-center py-6 text-gray-500">
                                            <p>No pending invitations</p>
                                        </div>
                                    )}
                                </div>
                            </div>
                        </div>
                    </div>
                )}
            </div>

            {/* New Shared Items Section */}
            <div className="mt-8">
                <h2 className="text-3xl font-bold m-4 mb-6">Shared with me</h2>
                
                {/* Shared Exams */}
                <div className="mb-4">
                    <button 
                        onClick={() => setShowSharedExams(!showSharedExams)}
                        className="w-full flex items-center justify-between p-4 bg-white rounded-lg shadow-sm hover:shadow-md transition-all duration-200"
                    >
                        <div className="flex items-center gap-2">
                            <h3 className="text-xl font-semibold text-gray-700">Exams</h3>
                            {sharedExams.length > 0 && (
                                <span className="px-2 py-1 bg-blue-100 text-blue-600 text-sm rounded-full">
                                    {sharedExams.length}
                                </span>
                            )}
                        </div>
                        <svg 
                            className={`w-6 h-6 transform transition-transform ${showSharedExams ? 'rotate-180' : ''}`} 
                            fill="none" 
                            stroke="currentColor" 
                            viewBox="0 0 24 24"
                        >
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
                        </svg>
                    </button>
                    
                    {showSharedExams && (
                        <div className="mt-4 flex flex-wrap gap-4">
                            {sharedExams.length > 0 ? (
                                sharedExams.map((exam) => {
                                    console.log('Rendering exam:', exam);
                                    
                                    const examTopic = exam.exam_topics?.[0]?.topics;
                                    const topicName = examTopic?.title;
                                    
                                    return (
                                        <Card key={exam.id} className="p-4 hover:shadow-lg transition-all duration-200 min-w-[300px]">
                                            <div className="flex justify-between items-start mb-2">
                                                <Link href={`/exam/${exam.id}`} className="text-lg font-semibold hover:text-blue-600 transition-colors">
                                                    {exam.title}
                                                </Link>
                                                <button
                                                    onClick={() => toggleExamCalendarVisibility(exam.id)}
                                                    className={`text-sm px-2 py-1 rounded-md transition-colors ${
                                                        hiddenCalendarExams.has(exam.id)
                                                            ? 'bg-gray-100 text-gray-600 hover:bg-gray-200'
                                                            : 'bg-blue-50 text-blue-600 hover:bg-blue-100'
                                                    }`}
                                                >
                                                    {hiddenCalendarExams.has(exam.id) ? 'Show in Calendar' : 'Hide from Calendar'}
                                                </button>
                                            </div>
                                            <p className="text-sm text-gray-600 mb-2">
                                                {exam.date ? formatDate(exam.date) : 'No date set'}
                                            </p>
                                            <p className="text-sm text-gray-500">
                                                {topicName && ` ${topicName}`}
                                            </p>
                                        </Card>
                                    );
                                })
                            ) : (
                                <p className="text-gray-500 w-full text-center py-4">No shared exams</p>
                            )}
                        </div>
                    )}
                </div>

                {/* Shared Lessons */}
                <div className="mb-4">
                    <button 
                        onClick={() => setShowSharedLessons(!showSharedLessons)}
                        className="w-full flex items-center justify-between p-4 bg-white rounded-lg shadow-sm hover:shadow-md transition-all duration-200"
                    >
                        <div className="flex items-center gap-2">
                            <h3 className="text-xl font-semibold text-gray-700">Lessons</h3>
                            {sharedLessons.length > 0 && (
                                <span className="px-2 py-1 bg-blue-100 text-blue-600 text-sm rounded-full">
                                    {sharedLessons.length}
                                </span>
                            )}
                        </div>
                        <svg 
                            className={`w-6 h-6 transform transition-transform ${showSharedLessons ? 'rotate-180' : ''}`} 
                            fill="none" 
                            stroke="currentColor" 
                            viewBox="0 0 24 24"
                        >
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
                        </svg>
                    </button>
                    
                    {showSharedLessons && (
                        <div className="mt-4 flex flex-wrap gap-4">
                            {sharedLessons.length > 0 ? (
                                sharedLessons.map((lesson) => {
                                    console.log('Rendering lesson:', lesson);
                                    
                                    const topicName = lesson.topics?.title;
                                    const courseName = lesson.topics?.courses?.title;
                                    const encodedTopicName = encodeURIComponent(topicName || '');
                                    const encodedCourseName = encodeURIComponent(courseName || '');

                                    
                                    return (
                                        <Card key={lesson.id} className="p-4 hover:shadow-lg transition-all duration-200 min-w-[300px]">
                                            <Link
                                                href={`/course/${encodedCourseName}/topic/${encodedTopicName}/notes/${lesson.id}`}
                                                className="text-lg font-semibold hover:text-blue-600 transition-colors"
                                            >
                                                {lesson.title}
                                            </Link>
                                            <p className="text-sm text-gray-500 mt-2">
                                                {courseName && `${courseName} - `}{topicName}
                                            </p>
                                        </Card>
                                    );
                                })
                            ) : (
                                <p className="text-gray-500 w-full text-center py-4">No shared lessons</p>
                            )}
                        </div>
                    )}
                </div>
            </div>

            <ProfileLink avatarUrl={currentAvatar} />   
            <div className="calendar-container">
                <CalendarWrapper 
                    calendarData={{
                        ...calendarData,
                        assignments: assignments,
                        exams: [...exams, ...sharedExams.filter(exam => !hiddenCalendarExams.has(exam.id))]
                    }} 
                />
            </div>

            {/* Add Course Modal */}
            {isAddingCourse && (
                <div className="fixed inset-0 flex items-center justify-center bg-black bg-opacity-50 z-50">
                    <form className="bg-white p-6 rounded-lg shadow-lg w-96" onSubmit={handleSubmitCourse}>
                        <h3 className="text-xl font-semibold mb-4">
                            {editingCourse ? 'Edit Course' : 'Add Course'}
                        </h3>
                        <label className="block mb-4">
                            <span className="text-gray-700 mb-2 block">Course Title:</span>
                            <input
                                type="text"
                                value={newCourse.title}
                                onChange={(e) => setNewCourse({ ...newCourse, title: e.target.value })}
                                className="w-full p-2 border rounded-md focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                                required
                            />
                        </label>
                        <div className="flex justify-end gap-3 mt-6">
                            <button
                                type="button"
                                onClick={() => {
                                    setIsAddingCourse(false);
                                    setEditingCourse(null);
                                    setNewCourse({ title: '' });
                                }}
                                className="px-4 py-2 border rounded-md hover:bg-gray-50"
                                title="Cancel"
                            >
                                Cancel
                            </button>
                            <button
                                type="submit"
                                className="px-4 py-2 bg-blue-500 text-white rounded-md hover:bg-blue-600"
                                title="Save Changes"
                            >
                                {editingCourse ? 'Save Changes' : 'Add Course'}
                            </button>
                        </div>
                    </form>
                </div>
            )}

            {/* Create Group Modal */}
            {isCreatingGroup && (
                <div className="fixed inset-0 flex items-center justify-center bg-black bg-opacity-50 z-50">
                    <form className="bg-white p-6 rounded-lg shadow-lg w-96" onSubmit={handleSubmitGroup}>
                        <h3 className="text-xl font-semibold mb-4">Create Study Group</h3>
                        <label className="block mb-4">
                            <span className="text-gray-700 mb-2 block">Group Title:</span>
                            <input
                                type="text"
                                value={newGroup.title}
                                onChange={(e) => setNewGroup({ ...newGroup, title: e.target.value })}
                                className="w-full p-2 border rounded-md focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                                required
                            />
                        </label>
                        <label className="block mb-4">
                            <span className="text-gray-700 mb-2 block">Description:</span>
                            <textarea
                                value={newGroup.description}
                                onChange={(e) => setNewGroup({ ...newGroup, description: e.target.value })}
                                className="w-full p-2 border rounded-md focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                                rows="4"
                            />
                        </label>
                        <div className="flex justify-end gap-3 mt-6">
                            <button
                                type="button"
                                onClick={() => {
                                    setIsCreatingGroup(false);
                                    setNewGroup({ title: "", description: "" });
                                }}
                                className="px-4 py-2 border rounded-md hover:bg-gray-50"
                                title="Cancel"
                            >
                                Cancel
                            </button>
                            <button
                                type="submit"
                                className="px-4 py-2 bg-blue-500 text-white rounded-md hover:bg-blue-600"
                                title="Create Group"
                            >
                                Create Group
                            </button>
                        </div>
                    </form>
                </div>
            )}

            {isInvitingMembers && (
                <div className="fixed inset-0 flex items-center justify-center bg-black bg-opacity-50 z-50">
                    <form onSubmit={handleSendInvitation} className="bg-white p-6 rounded-lg shadow-lg w-96">
                        <h3 className="text-xl font-semibold mb-4">
                            Invite to {selectedGroupForInvite?.title}
                        </h3>
                        <label className="block mb-4">
                            <span className="text-gray-700 mb-2 block">Email Address:</span>
                            <input
                                type="email"
                                value={inviteEmail}
                                onChange={(e) => setInviteEmail(e.target.value)}
                                className="w-full p-2 border rounded-md focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                                required
                                placeholder="Enter email address"
                            />
                        </label>
                        <div className="flex justify-end gap-3 mt-6">
                            <button
                                type="button"
                                onClick={() => {
                                    setIsInvitingMembers(false);
                                    setInviteEmail('');
                                    setSelectedGroupForInvite(null);
                                }}
                                className="px-4 py-2 border rounded-md hover:bg-gray-50"
                            >
                                Cancel
                            </button>
                            <button
                                type="submit"
                                className="px-4 py-2 bg-blue-500 text-white rounded-md hover:bg-blue-600"
                            >
                                Send Invitation
                            </button>
                        </div>
                    </form>
                </div>
            )}
        </div>
        
    );
} 