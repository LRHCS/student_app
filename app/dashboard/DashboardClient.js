"use client";
import { useState, useEffect, useMemo, useCallback } from "react";
import Link from "next/link";
import { Card, ResponsiveCardGrid } from "../UI";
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
import { useDarkMode } from '../contexts/DarkModeContext';
import { createClientComponentClient } from '@supabase/auth-helpers-nextjs';
import CalendarWrapper from "../components/Calendar/CalendarWrapper";
import { MdOutlineGroupAdd } from '../config/icons'
import { FaTrophy } from 'react-icons/fa';
import { MdEdit, MdClose } from 'react-icons/md';
import { FiSun, FiMoon, FiBookOpen } from 'react-icons/fi';
import StatsWidget from '../components/StatsWidget';
import { toast } from 'react-hot-toast';
import Image from "next/image";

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
    const { isDarkMode, toggleDarkMode } = useDarkMode();
    const supabase = createClientComponentClient();
    
    // Clean up any ongoing authentication processes
    useEffect(() => {
        // Check if this load is from an auth redirect with cleanup parameter
        const params = new URLSearchParams(window.location.search);
        if (params.has('cleanup') || params.has('auth')) {
            // Clear any authentication in progress flags
            sessionStorage.removeItem('auth_in_progress');
            
            // Clear any auth timeouts
            if (window.authTimeoutId) {
                clearTimeout(window.authTimeoutId);
                window.authTimeoutId = null;
            }
            
            // Remove the query parameters to clean up the URL
            // Only if this feature is supported by the browser
            if (window.history && window.history.replaceState) {
                const cleanUrl = window.location.pathname;
                window.history.replaceState({}, document.title, cleanUrl);
            }
        }
    }, []);
    
    // Add logging for initial data
    console.log('Initial Data:', initialData);
    console.log('Pending Invitations:', initialData.pendingInvitations);
    
    const [orderedCourses, setOrderedCourses] = useState(initialData.courses);
    const [topics, setTopics] = useState(initialData.topics);
    const [exams, setExams] = useState(initialData.exams);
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
    // State for shared exams for the calendar
    const [sharedExams, setSharedExams] = useState([]);
    // Add states for confirmation modals
    const [showDeleteConfirmation, setShowDeleteConfirmation] = useState(false);
    const [itemToDelete, setItemToDelete] = useState(null);
    const [deleteType, setDeleteType] = useState(null); // 'course', 'exam', or 'assignment'
    const [loading, setLoading] = useState(true);
    // Add state for tracking mentions in study groups
    const [mentionNotifications, setMentionNotifications] = useState({});

    const router = useRouter();

    // Function to get a daily quote based on the current date
    const getDailyQuote = () => {
        const quotes = [
            "Success is not final, failure is not fatal: It is the courage to continue that counts.",
            "Education is the passport to the future, for tomorrow belongs to those who prepare for it today.",
            "The beautiful thing about learning is that no one can take it away from you.",
            "The only person you should try to be better than is the person you were yesterday.",
            "Believe you can and you're halfway there.",
            "Your attitude, not your aptitude, will determine your altitude.",
            "The expert in anything was once a beginner.",
            "The more that you read, the more things you will know. The more that you learn, the more places you'll go.",
            "Don't let what you cannot do interfere with what you can do.",
            "You don't have to be great to start, but you have to start to be great.",
            "The difference between ordinary and extraordinary is that little extra.",
            "The secret of success is to do the common things uncommonly well.",
            "The only way to do great work is to love what you do.",
            "It always seems impossible until it's done.",
        ];
        
        // Use the day of the year to select a quote
        const now = new Date();
        const start = new Date(now.getFullYear(), 0, 0);
        const diff = now - start;
        const oneDay = 1000 * 60 * 60 * 24;
        const dayOfYear = Math.floor(diff / oneDay);
        
        return quotes[dayOfYear % quotes.length];
    };
    
    // Function to get a daily tip based on the current date
    const getDailyTip = () => {
        const tips = [
            "Review your upcoming exams and plan your study schedule accordingly.",
            "Create flashcards for key concepts you're struggling with.",
            "Try the Pomodoro Technique: 25 minutes of focused study followed by a 5-minute break.",
            "Study in short, regular sessions rather than cramming the night before.",
            "Teach what you've learned to someone else to reinforce your understanding.",
            "Take regular breaks to keep your mind fresh.",
            "Stay hydrated and get enough sleep for optimal brain function.",
            "Create mind maps to visualize connections between different concepts.",
            "Find a study buddy to help keep you accountable.",
            "Organize your study materials by topic and priority.",
            "Eliminate distractions during your study sessions.",
            "Test yourself regularly instead of just re-reading your notes.",
            "Start with the most challenging subjects when your energy is highest.",
            "Use different colored pens for different types of information in your notes.",
        ];
        
        // Use the day of the year to select a tip
        const now = new Date();
        const start = new Date(now.getFullYear(), 0, 0);
        const diff = now - start;
        const oneDay = 1000 * 60 * 60 * 24;
        const dayOfYear = Math.floor(diff / oneDay);
        
        return tips[dayOfYear % tips.length];
    };

    useEffect(() => {
        if (!initialData) {
            router.refresh();
        }
    }, [initialData, router]);

    // Add effect to fetch shared exams for the calendar
    useEffect(() => {
        const fetchSharedExamsForCalendar = async () => {
            // Check if user exists before proceeding
            if (!user) {
                console.log('User not initialized yet, skipping shared exams fetch');
                return;
            }

            try {
                // Get shared exams
                const { data: sharedExams, error: examsError } = await supabase
                    .from('exams')
                    .select(`
                        id,
                        title,
                        date,
                        uid
                    `)
                    .neq('uid', user.id)
                    .contains('shared_list', [user.id]);

                if (examsError) throw examsError;

                // Get topics for these exams
                const { data: topics, error: topicsError } = await supabase
                    .from('topics')
                    .select(`
                        id,
                        title,
                        courses (
                            id,
                            title
                        )
                    `);

                if (topicsError) throw topicsError;

                // Get hidden exams from localStorage
                let hiddenExams = [];
                try {
                    const hiddenExamsString = localStorage.getItem('hiddenCalendarExams');
                    if (hiddenExamsString) {
                        hiddenExams = JSON.parse(hiddenExamsString);
                    }
                } catch (e) {
                    console.error('Error parsing hidden exams:', e);
                }

                // Filter out hidden exams and add topic/course info
                const visibleExams = sharedExams?.map(exam => {
                    const topic = topics.find(t => Array.isArray(t.courses) && t.courses.some(c => c.id === exam.id));
                    return {
                        ...exam,
                        topics: topic ? [topic] : []
                    };
                }).filter(exam => !hiddenExams.includes(exam.id)) || [];

                setSharedExams(visibleExams);

            } catch (error) {
                console.error('Error fetching shared exams:', error);
            }
        };

        fetchSharedExamsForCalendar();
    }, [user?.id]);

    // Add effect to initialize course order if not present
    useEffect(() => {
        const initializeCourseOrder = async () => {
            if (!orderedCourses || orderedCourses.length === 0) return;
            
            // Check if any course is missing order
            const needsOrder = orderedCourses.some(course => course.order === null || course.order === undefined);
            
            if (needsOrder) {
                // Create updates with initial order
                const updates = orderedCourses.map((course, index) => ({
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
    }, [orderedCourses]);

    // Add effect to sort courses by order when they are loaded
    useEffect(() => {
        if (initialData?.courses) {
            const sortedCourses = [...initialData.courses].sort((a, b) => 
                (a.order ?? Number.MAX_SAFE_INTEGER) - (b.order ?? Number.MAX_SAFE_INTEGER)
            );
            setOrderedCourses(sortedCourses);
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

    // Define the getUnfinishedCounts function first
    const getUnfinishedCounts = useCallback((courseId, assignmentsData, lessonsData, examsData) => {
        // Use provided data arrays or fall back to state data
        const assignmentsList = assignmentsData || assignments || [];
        const lessonsList = lessonsData || lessons || [];
        const examsList = examsData || exams || [];
        
        const courseTopics = topics.filter(topic => topic.course_id === courseId);
        const topicIds = courseTopics.map(topic => topic.id);

        // Normalize today's date for comparison
        const todayMidnight = new Date();
        todayMidnight.setHours(0, 0, 0, 0);

        const unfinishedAssignments = assignmentsList.filter(assignment => {
            if (!topicIds.includes(assignment.topic_id)) return false;
            // Parse assignment due date
            const dueDate = new Date(assignment.date);
            dueDate.setHours(0, 0, 0, 0);
            return (assignment.status === 0 || assignment.status === 1) && dueDate >= todayMidnight;
        }).length;

        const unfinishedLessons = lessonsList.filter(lesson => 
            topicIds.includes(lesson.topic_id) && (lesson.status === 0 || lesson.status === 1)
        ).length;
        
        // Get exam IDs that are linked to the topics in this course
        const linkedExamIds = examsList.filter(exam => topicIds.includes(exam.topic_id)).map(exam => exam.id);
        
        // Count upcoming exams related to this course
        const upcomingExams = examsList.filter(exam => {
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

        return { assignments: unfinishedAssignments, lessons: unfinishedLessons, exams: upcomingExams };
    }, [topics, exams, assignments, lessons]);

    // Define refetchCourseCounts using useCallback
    const refetchCourseCounts = useCallback(async () => {
        try {
            const { data: { user } } = await supabase.auth.getUser();
            if (!user) return;
            
            // Get updated assignments
            const { data: assignments } = await supabase
                .from('assignments')
                .select('*')
                .eq('uid', user.id);
                
            // Get updated lessons
            const { data: lessons } = await supabase
                .from('lessons')
                .select('*')
                .eq('uid', user.id);
                
            // Get updated exams
            const { data: exams } = await supabase
                .from('exams')
                .select('*')
                .eq('uid', user.id);
                
            // Update the counts
            setOrderedCourses(prevCourses => prevCourses.map(course => ({
                ...course,
                counts: getUnfinishedCounts(course.id, assignments, lessons, exams)
            })));
        } catch (error) {
            console.error('Error refetching counts:', error);
        }
    }, [supabase, getUnfinishedCounts]);
    
    // Add realtime subscriptions
    useEffect(() => {
        // Only set up if user is available
        if (!user?.id) return;
        
        // Create subscription for courses
        const coursesSubscription = supabase
            .channel('courses-changes')
            .on('postgres_changes', {
                event: '*',
                schema: 'public',
                table: 'courses',
                filter: `uid=eq.${user.id}`
            }, (payload) => {
                const { eventType, new: newRecord, old: oldRecord } = payload;
                
                if (eventType === 'INSERT') {
                    setOrderedCourses(prev => [...prev, newRecord]);
                    toast.success('New course added!');
                } else if (eventType === 'UPDATE') {
                    setOrderedCourses(prev => prev.map(course => 
                        course.id === newRecord.id ? newRecord : course
                    ));
                } else if (eventType === 'DELETE') {
                    setOrderedCourses(prev => prev.filter(course => course.id !== oldRecord.id));
                    toast.success('Course removed');
                }
            })
            .subscribe();
            
        // Create subscription for topics to update counts
        const topicsSubscription = supabase
            .channel('topics-count-changes')
            .on('postgres_changes', {
                event: '*',
                schema: 'public',
                table: 'topics',
                filter: `uid=eq.${user.id}`
            }, () => {
                refetchCourseCounts();
            })
            .subscribe();
            
        // Clean up subscriptions
        return () => {
            supabase.removeChannel(coursesSubscription);
            supabase.removeChannel(topicsSubscription);
        };
    }, [user?.id, supabase, refetchCourseCounts]);
    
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
                setOrderedCourses(orderedCourses.map(course => 
                    course.id === editingCourse.id ? data[0] : course
                ));
            }
        } else {
            // Get the maximum order value
            const maxOrder = Math.max(...orderedCourses.map(c => c.order ?? -1), -1);
            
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
                setOrderedCourses([...orderedCourses, data[0]]);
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
        // Instead of deleting immediately, show confirmation
        setItemToDelete(courseId);
        setDeleteType('course');
        setShowDeleteConfirmation(true);
    };

    // New function to handle the actual deletion after confirmation
    const confirmDelete = async () => {
        try {
            if (deleteType === 'course' && itemToDelete) {
                const { error } = await supabase
                    .from('courses')
                    .delete()
                    .eq('id', itemToDelete);

                if (error) throw error;
                setOrderedCourses(orderedCourses.filter(course => course.id !== itemToDelete));
            } 
            // Handle other delete types if needed for exams/assignments

            // Reset the state
            setShowDeleteConfirmation(false);
            setItemToDelete(null);
            setDeleteType(null);
        } catch (error) {
            console.error(`Error deleting ${deleteType}:`, error);
            alert(`Failed to delete ${deleteType}`);
        }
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

        const newCourses = [...orderedCourses];
        const draggedIndex = newCourses.findIndex(c => c.id === draggedCourse.id);
        const targetIndex = newCourses.findIndex(c => c.id === targetCourse.id);
        
        // Remove dragged course from array
        const [removed] = newCourses.splice(draggedIndex, 1);
        
        // Insert at the correct position based on dropPosition
        const adjustedTargetIndex = dropPosition === 'after' ? targetIndex : targetIndex - 1;
        const finalTargetIndex = adjustedTargetIndex < 0 ? 0 : adjustedTargetIndex;
        newCourses.splice(finalTargetIndex + 1, 0, removed);

        // Update local state
        setOrderedCourses(newCourses);
        setDraggedCourse(null);
        setDragOverCourse(null);
        setDropPosition(null);

        try {
            // Update order in database - update courses one by one to respect RLS
            for (let i = 0; i < newCourses.length; i++) {
                const { error } = await supabase
                    .from('courses')
                    .update({ order: i })
                    .eq('id', newCourses[i].id)
                    .eq('uid', user.id); // Make sure we're only updating the current user's courses
                
                if (error) {
                    console.error(`Error updating course ${newCourses[i].id} order:`, error);
                    // Break on first error
                    throw error;
                }
            }
        } catch (error) {
            console.error('Error updating course order:', error);
            // Revert the local state if the update fails
            fetchCourses(); // Reload the courses from the database to get the correct order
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
            
            // Save to localStorage
            localStorage.setItem('hiddenCalendarExams', JSON.stringify([...newSet]));
            
            return newSet;
        });
    };

    const fetchTopicsAndExams = async () => {
        try {
            // Fetch topics with their courses
            const { data: topics, error: topicsError } = await supabase
                .from('topics')
                .select(`
                    id,
                    title,
                    courses (
                        id,
                        title
                    )
                `);

            if (topicsError) throw topicsError;

            // Fetch all topic-exam relationships
            const { data: topicExams, error: topicExamsError } = await supabase
                .from('topic_exams')
                .select(`
                    topic_id,
                    exam:exam_id (
                        id,
                        title,
                        date,
                        created_at
                    )
                `);

            if (topicExamsError) throw topicExamsError;

            // Group exams by topic
            const topicExamsMap = topicExams.reduce((acc, te) => {
                if (!acc[te.topic_id]) {
                    acc[te.topic_id] = [];
                }
                if (te.exam) {
                    acc[te.topic_id].push(te.exam);
                }
                return acc;
            }, {});

            // Add exams to each topic
            const topicsWithExams = topics.map(topic => ({
                ...topic,
                exams: topicExamsMap[topic.id] || []
            }));

            setTopics(topicsWithExams);
            setLoading(false);

        } catch (error) {
            console.error('Error fetching topics and exams:', error);
            toast.error('Failed to fetch topics and exams');
            setLoading(false);
        }
    };

    const getTopicForExam = (exam) => {
        return topics.find(t => t.exams?.some(e => e.id === exam.id));
    };

    // Add effect to fetch and track mention notifications
    useEffect(() => {
        if (!user?.id || studygroups.length === 0) return;

        // Set up listener for new messages that might contain mentions
        const mentionChannel = supabase.channel('mention-notifications');
        
        // Subscribe to changes in group_messages table for all study groups the user is in
        studygroups.forEach(group => {
            mentionChannel.on(
                'postgres_changes',
                {
                    event: 'INSERT',
                    schema: 'public',
                    table: 'group_messages',
                    filter: `group_id=eq.${group.id}`,
                },
                payload => {
                    // Check if the message mentions the current user
                    if (
                        payload.new?.metadata?.mentions && 
                        Array.isArray(payload.new.metadata.mentions) && 
                        payload.new.metadata.mentions.includes(user.id) &&
                        payload.new.uid !== user.id // Don't notify for self-mentions
                    ) {
                        // Update notification state
                        setMentionNotifications(prev => ({
                            ...prev,
                            [group.id]: (prev[group.id] || 0) + 1
                        }));
                    }
                }
            );
        });

        mentionChannel.subscribe();

        // Fetch existing unread mentions for the user
        const fetchExistingMentions = async () => {
            try {
                const notifications = {};
                
                // For each study group
                for (const group of studygroups) {
                    // Get messages that mention the user and haven't been read
                    const { data, error } = await supabase
                        .from('group_messages')
                        .select('id, metadata, read_by')
                        .eq('group_id', group.id)
                        .contains('metadata', { mentions: [user.id] })
                        .neq('uid', user.id); // Exclude self-mentions
                        
                    if (error) throw error;
                    
                    if (data && data.length > 0) {
                        // Count messages where the user hasn't been added to read_by
                        const unreadCount = data.filter(msg => 
                            !msg.read_by || !Array.isArray(msg.read_by) || !msg.read_by.includes(user.id)
                        ).length;
                        
                        if (unreadCount > 0) {
                            notifications[group.id] = unreadCount;
                        }
                    }
                }
                
                setMentionNotifications(notifications);
                
            } catch (error) {
                console.error('Error fetching mention notifications:', error);
            }
        };
        
        fetchExistingMentions();
        
        return () => {
            supabase.removeChannel(mentionChannel);
        };
    }, [user?.id, studygroups, supabase]);

    // Add function to mark mentions as read when a study group is opened
    const handleStudyGroupClick = async (groupId) => {
        // If there are notifications for this group, mark them as read
        if (mentionNotifications[groupId]) {
            try {
                // Get messages that mention the user in this group
                const { data, error } = await supabase
                    .from('group_messages')
                    .select('id, metadata, read_by')
                    .eq('group_id', groupId)
                    .contains('metadata', { mentions: [user.id] })
                    .neq('uid', user.id);
                    
                if (error) throw error;
                
                // Update each message to mark as read by this user
                for (const message of data) {
                    const readBy = Array.isArray(message.read_by) ? message.read_by : [];
                    
                    if (!readBy.includes(user.id)) {
                        await supabase
                            .from('group_messages')
                            .update({ read_by: [...readBy, user.id] })
                            .eq('id', message.id);
                    }
                }
                
                // Clear notifications for this group
                setMentionNotifications(prev => {
                    const updated = { ...prev };
                    delete updated[groupId];
                    return updated;
                });
                
            } catch (error) {
                console.error('Error marking mentions as read:', error);
            }
        }
        
        // Use window.location.href for a full page navigation instead of router.push
        window.location.href = `/study-group/${groupId}`;
    };

    return (
        <div className="p-4 relative">
            {/* Librarian Welcome Section */}
            <div className="mb-8 rounded-xl p-6 shadow-sm">
                <div className="flex flex-col md:flex-row items-center gap-6">
                    <div className="relative w-32 h-32 flex-shrink-0">
                        <Image 
                            src="/characters/Librarian.png" 
                            alt="Librarian character" 
                            width={128} 
                            height={128}
                            className="object-contain"
                        />
                    </div>
                    <div className="flex-1">
                        <h2 className="text-2xl font-bold text-gray-800 mb-2">
                            Welcome {user?.display_name || user?.email?.split('@')[0] || 'Student'}
                        </h2>
                        <p className="text-gray-700">
                            "{getDailyQuote()}"
                        </p>
                        <div className="mt-4 flex items-center text-blue-600">
                            <FiBookOpen className="mr-2" />
                            <span className="text-sm font-medium">Today's Tip: {getDailyTip()}</span>
                        </div>
                    </div>
                </div>
            </div>

            <div className="flex flex-col gap-4 mb-8">
            {/* Stats Widget - Shows due assignments, exams, and weekly lessons counts */}
            <div className="mb-8">
                <StatsWidget 
                    assignments={assignments} 
                    exams={exams} 
                    lessons={lessons} 
                />
            </div>
            <div className="mb-8">
                
            </div>
            </div>

            <div className="flex items-center justify-between">
                <div className="flex items-center">
                    <h1 className="text-3xl font-bold m-4 mb-6 align-middle text-center ">Courses</h1>
                    <button onClick={() => setIsAddingCourse(true)} className="p-2 flex items-center justify-center" title="Add Course">
                        <AiOutlinePlus className="text-xl text-gray-500 bold hover:text-gray-700" />
                    </button>
                </div>
            </div>

            {/* Courses */}
            <ResponsiveCardGrid>
                {orderedCourses.length > 0 ? (
                    orderedCourses.map((course) => {
                        const counts = getUnfinishedCounts(course.id);
                        return (
                            <div key={course.id} className="relative">
                                {dragOverCourse?.id === course.id && dropPosition === 'before' && (
                                    <div className="absolute left-0 top-0 bottom-0 w-1 bg-blue-500 rounded-full -ml-2 z-10" />
                                )}
                                <Card 
                                    className={`flex flex-col relative group cursor-move transition-all duration-200
                                        ${draggedCourse?.id === course.id ? 'opacity-50' : ''}
                                        ${dragOverCourse?.id === course.id ? 'scale-105 shadow-lg' : ''}`}
                                    draggable="true"
                                    onDragStart={(e) => handleDragStart(e, course)}
                                    onDragEnd={handleDragEnd}
                                    onDragOver={(e) => handleDragOver(e, course)}
                                    onDrop={(e) => handleDrop(e, course)}
                                >
                                    <div className="w-full">
                                        <Link href={`/course/${course.title}`} className="text-xl font-bold block mb-2">
                                            {course.title}
                                        </Link>
                                        <div className="text-sm text-gray-600 mt-2 flex gap-2 items-center">
                                            <MdOutlineAssignment className="text-xl" alt="assignment"/>
                                            <p>{counts.assignments}</p>
                                        </div>
                                        <div className="text-sm text-gray-600 mt-2 flex gap-2 items-center">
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
                                            <MdEdit className="text-xl" />
                                        </button>
                                        <button 
                                            onClick={() => handleDeleteClick(course.id)}
                                            className="text-gray-950 p-1 hover:bg-gray-100 rounded-full transition-colors"
                                            title="Delete course"
                                        >
                                            <MdClose className="text-xl" />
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
                    <p className="text-gray-500">Add your first course to get started!</p>
                )}
            </ResponsiveCardGrid>   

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
                            <Card key={group.id} className="mb-2 flex flex-col p-4 w-full md:w-[calc(33.33%-1rem)] transition-all hover:shadow-lg relative">
                                {/* Add the notification indicator */}
                                {mentionNotifications[group.id] > 0 && (
                                    <span className="absolute -top-2 -right-2 w-5 h-5 bg-red-500 rounded-full flex items-center justify-center text-white text-xs font-bold">
                                        {mentionNotifications[group.id] > 9 ? '9+' : mentionNotifications[group.id]}
                                    </span>
                                )}
                                {/* Replace Link with a div to handle click */}
                                <div 
                                    onClick={() => handleStudyGroupClick(group.id)}
                                    className="text-xl font-bold mb-2 hover:text-blue-600 transition-colors cursor-pointer"
                                >
                                    {group.title}
                                </div>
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
                    <div className="fixed inset-0 flex items-center justify-center bg-black bg-opacity-50 z-50 backdrop-blur-sm">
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

            {/* Delete Confirmation Modal */}
            {showDeleteConfirmation && (
                <div className="fixed inset-0 flex items-center justify-center bg-black bg-opacity-50 z-50 backdrop-blur-sm">
                    <div className="bg-white p-6 rounded-lg shadow-lg w-96">
                        <h3 className="text-xl font-semibold mb-4">Confirm Deletion</h3>
                        <p className="mb-6">
                            {deleteType === 'course' ? 
                                'Are you sure you want to delete this course? This action cannot be undone.' : 
                                `Are you sure you want to delete this ${deleteType}? This action cannot be undone.`}
                        </p>
                        <div className="flex justify-end gap-3">
                            <button
                                onClick={() => setShowDeleteConfirmation(false)}
                                className="px-4 py-2 border rounded-md hover:bg-gray-50"
                            >
                                Cancel
                            </button>
                            <button
                                onClick={confirmDelete}
                                className="px-4 py-2 bg-red-500 text-white rounded-md hover:bg-red-600"
                            >
                                Delete
                            </button>
                        </div>
                    </div>
                </div>
            )}

            {/* Add Course Modal */}
            {isAddingCourse && (
                <div className="fixed inset-0 flex items-center justify-center bg-black bg-opacity-50 z-50 backdrop-blur-sm">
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
                <div className="fixed inset-0 flex items-center justify-center bg-black bg-opacity-50 z-50 backdrop-blur-sm">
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