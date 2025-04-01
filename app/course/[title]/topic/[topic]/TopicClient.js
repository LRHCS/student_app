"use client";
import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { AiOutlinePlus } from "../../../../config/icons";
import { CiEdit } from "react-icons/ci";
import { RiDeleteBin5Line } from "react-icons/ri";
import { supabase } from "../../../../utils/supabase/client";
import ProfileLink from "../../../../components/Header";
import PracticeQuestionsList from "../../../../exam/[id]/PracticeQuestionsList";
import FlashcardsList from "./FlashcardsList";
import { PiCardsFill, PiExam } from "../../../../config/icons";
import { Card } from "../../../../UI";
import toast from "react-hot-toast";
import { FaFileAlt, FaChevronUp, FaChevronDown } from "react-icons/fa";
import { PiRobot } from "react-icons/pi";
import Header from "../../../../components/Header";
import { MdEdit, MdClose, MdAutoAwesome, MdSchool, MdLightbulbOutline, MdCheck } from "react-icons/md";
import StudyMaterialsSection from "../../../../exam/[id]/StudyMaterialsSection";
import FlashcardList from "../../../../exam/[id]/FlashcardList";
import useRealtimeSubscription from "../../../../hooks/useRealtimeSubscription";
import { v4 as uuidv4 } from 'uuid';

export default function TopicClient({ initialData }) {
    const [lessons, setLessons] = useState(initialData.lessons);
    const [assignments, setAssignments] = useState(initialData.assignments);
    const [relatedExams, setRelatedExams] = useState(initialData.relatedExams || []);
    const router = useRouter();
    const [firstExamId, setFirstExamId] = useState(null);
    const [flashcardCount, setFlashcardCount] = useState(0);

    // New state variables for lesson plan generation
    const [showLessonPlanModal, setShowLessonPlanModal] = useState(false);
    const [lessonPlanParams, setLessonPlanParams] = useState({
        topic: initialData.topicTitle || '',
        subject: initialData.courseTitle || '',
        level: 'intermediate',
        numberOfLessons: 5,
        additionalInstructions: '',
        uploadedFiles: []
    });
    const [generatedLessonPlan, setGeneratedLessonPlan] = useState(null);
    const [isGeneratingLessonPlan, setIsGeneratingLessonPlan] = useState(false);
    const [showLessonPlanResults, setShowLessonPlanResults] = useState(false);
    const [selectedLessons, setSelectedLessons] = useState([]);
    const [creatingLessons, setCreatingLessons] = useState(false);
    const [isUploading, setIsUploading] = useState(false);

    // Effect to find the first exam ID for the flashcards
    useEffect(() => {
        const fetchRelatedExamIds = async () => {
            try {
                // Get exams from topic_exams junction table
                const { data: topicExams, error: topicExamsError } = await supabase
                    .from('topic_exams')
                    .select(`
                        exam:exam_id (
                            id,
                            title,
                            updated_at,
                            flashcards,
                            status
                        )
                    `)
                    .eq('topic_id', initialData.topic.id);

                if (topicExamsError) throw topicExamsError;
                
                if (topicExams.length > 0) {
                    // Set the first exam ID for the flashcard component
                    setFirstExamId(topicExams[0].exam.id);
                    
                    // Format the exams data with dates
                    const formattedExams = topicExams.map(te => ({
                        ...te.exam,
                        formattedDate: te.exam.updated_at ? new Date(te.exam.updated_at).toLocaleDateString() : null,
                        status: te.exam.status || 0
                    }));
                    
                    setRelatedExams(formattedExams);
                    
                    // Count flashcards across all related exams
                    let count = 0;
                    topicExams.forEach(te => {
                        count += te.exam.flashcards?.questions?.length || 0;
                    });
                    
                    setFlashcardCount(count);
                }
            } catch (err) {
                console.error("Error in fetchRelatedExamIds:", err);
                toast.error("Failed to fetch exam data");
            }
        };
        
        fetchRelatedExamIds();
    }, [initialData.topic.id]);
    
    // Setup realtime subscriptions
    useEffect(() => {
        // Only set up realtime subscriptions if topic ID is available
        if (!initialData?.topic?.id) return;
        
        const topicId = initialData.topic.id;
        
        // Create subscription for lessons
        const lessonsSubscription = supabase
            .channel('lessons-changes')
            .on('postgres_changes', {
                event: '*',
                schema: 'public',
                table: 'lessons',
                filter: `topic_id=eq.${topicId}`
            }, (payload) => {
                const { eventType, new: newRecord, old: oldRecord } = payload;
                
                if (eventType === 'INSERT') {
                    setLessons(prev => [...prev, newRecord]);
                    toast.success('New lesson added!');
                } else if (eventType === 'UPDATE') {
                    setLessons(prev => prev.map(lesson => 
                        lesson.id === newRecord.id ? newRecord : lesson
                    ));
                } else if (eventType === 'DELETE') {
                    setLessons(prev => prev.filter(lesson => lesson.id !== oldRecord.id));
                    toast.success('Lesson removed');
                }
            })
            .subscribe();
        
        // Create subscription for assignments
        const assignmentsSubscription = supabase
            .channel('assignments-changes')
            .on('postgres_changes', {
                event: '*',
                schema: 'public',
                table: 'assignments',
                filter: `topic_id=eq.${topicId}`
            }, (payload) => {
                const { eventType, new: newRecord, old: oldRecord } = payload;
                
                if (eventType === 'INSERT') {
                    const formattedAssignment = {
                        ...newRecord,
                        formattedDate: new Date(newRecord.date).toLocaleDateString(),
                        dueDate: newRecord.date || null
                    };
                    setAssignments(prev => [...prev, formattedAssignment]);
                    toast.success('New assignment added!');
                } else if (eventType === 'UPDATE') {
                    const formattedAssignment = {
                        ...newRecord,
                        formattedDate: new Date(newRecord.date).toLocaleDateString(),
                        dueDate: newRecord.date || null
                    };
                    setAssignments(prev => prev.map(assignment => 
                        assignment.id === newRecord.id ? formattedAssignment : assignment
                    ));
                } else if (eventType === 'DELETE') {
                    setAssignments(prev => prev.filter(assignment => assignment.id !== oldRecord.id));
                    toast.success('Assignment removed');
                }
            })
            .subscribe();
        
        // Create subscription for topic_exams to watch exam relationship changes
        const topicExamsSubscription = supabase
            .channel('topic-exams-changes')
            .on('postgres_changes', {
                event: '*',
                schema: 'public',
                table: 'topic_exams',
                filter: `topic_id=eq.${topicId}`
            }, async (payload) => {
                try {
                    // Fetch updated exam data
                    const { data: topicExams, error: topicExamsError } = await supabase
                        .from('topic_exams')
                        .select(`
                            exam:exam_id (
                                id,
                                title,
                                date,
                                created_at,
                                status
                            )
                        `)
                        .eq('topic_id', topicId);

                    if (topicExamsError) throw topicExamsError;

                    // Transform and update exams state
                    const formattedExams = topicExams
                        .map(te => ({
                            id: te.exam.id,
                            title: te.exam.title,
                            date: te.exam.date,
                            created_at: te.exam.created_at,
                            formattedDate: te.exam.created_at ? new Date(te.exam.created_at).toLocaleDateString() : null,
                            status: te.exam.status || 0
                        }))
                        .sort((a, b) => new Date(b.created_at) - new Date(a.created_at));

                    setRelatedExams(formattedExams);
                } catch (error) {
                    console.error('Error updating exams:', error);
                }
            })
            .subscribe();

        return () => {
            supabase.removeChannel(lessonsSubscription);
            supabase.removeChannel(assignmentsSubscription);
            supabase.removeChannel(topicExamsSubscription);
        };
    }, [initialData?.topic?.id]);
    
    // Modal type can now be: "edit", "delete", "addLesson", "addAssignment", "editExam"
    const [modalType, setModalType] = useState(null);
    const [selectedLesson, setSelectedLesson] = useState(null);
    const [editTitle, setEditTitle] = useState("");
    const [selectedExam, setSelectedExam] = useState(null);
    const [editExamTitle, setEditExamTitle] = useState("");

    // New states for adding items:
    const [newLessonTitle, setNewLessonTitle] = useState("");
    const [newAssignmentTitle, setNewAssignmentTitle] = useState("");
    const [newAssignmentDueDate, setNewAssignmentDueDate] = useState("");

    // Define assignment statuses using numbers, as in your KanbanBoard
    const assignmentStatuses = [
        { id: 0, title: "Not Started" },
        { id: 1, title: "In Progress" },
        { id: 2, title: "Finished" },
    ];

    // -----------------------------------------------------------
    // NEW: Compute upcoming assignments by filtering out past due ones
    const todayMidnight = new Date();
    todayMidnight.setHours(0, 0, 0, 0);
    const upcomingAssignments = assignments.filter(a => {
        // If no dueDate is available, skip this assignment
        if (!a.dueDate) return false;
        const dueDate = new Date(a.dueDate);
        dueDate.setHours(0, 0, 0, 0);
        return dueDate >= todayMidnight;
    });
    // -----------------------------------------------------------

    // Removed old addLesson() which used a prompt.
    // New handler for adding lesson via modal:
    const handleAddLessonSubmit = async () => {
        if (!newLessonTitle) return;
        // Get the current user to satisfy the row-level security policy (auth.uid() = uid)
        const { data: { user } } = await supabase.auth.getUser();
        if (!user) return console.error("User is not authenticated");

        const { data, error } = await supabase
            .from('lessons')
            .insert([{ 
                title: newLessonTitle, 
                topic_id: initialData.topic.id,
                uid: user.id,
                status: 0, // Default status "Not Started"
            }])
            .select();

        if (error) {
            console.error('Error adding lesson:', error);
            toast.error('Failed to create lesson. Please try again.');
        } else {
            setLessons([...lessons, data[0]]);
            setModalType(null);
            toast.success('Lesson created successfully!');
        }
    };

    // New handler for adding Assignment via modal:
    const handleAddAssignmentSubmit = async () => {
        if (!newAssignmentTitle || !newAssignmentDueDate) return;
        // Get the current user to satisfy the row-level security policy (auth.uid() = uid)
        const { data: { user } } = await supabase.auth.getUser();
        if (!user) return console.error("User is not authenticated");

        const { data, error } = await supabase
            .from('assignments')
            .insert([{ 
                title: newAssignmentTitle, 
                date: newAssignmentDueDate,
                topic_id: initialData.topic.id,
                uid: user.id, // added uid to satisfy the RLS policy
            }])
            .select();

        if (error) {
            console.error('Error adding assignment:', error);
            toast.error('Failed to create assignment. Please try again.');
        } else {
            // Make sure the new assignment has the same format as the server-provided assignments
            const newAssignment = {
                ...data[0],
                formattedDate: new Date(data[0].date).toLocaleDateString(),
                dueDate: data[0].date || null
            };
            
            setAssignments([...assignments, newAssignment]);
            setModalType(null);
            toast.success('Assignment created successfully!');
        }
    };

    // Modal-based functions for edit and delete actions
    const handleEditSubmit = async (lessonId) => {
        if (!editTitle) return;

        const { error } = await supabase
            .from('lessons')
            .update({ title: editTitle })
            .eq('id', lessonId);

        if (error) {
            console.error('Error updating lesson title:', error);
            toast.error('Failed to update lesson. Please try again.');
        } else {
            setLessons(lessons.map(lesson => 
                lesson.id === lessonId ? { ...lesson, title: editTitle } : lesson
            ));
            setModalType(null);
            setSelectedLesson(null);
            toast.success('Lesson updated successfully!');
        }
    };

    const handleDeleteConfirm = async (lessonId) => {
        const { error } = await supabase
            .from('lessons')
            .delete()
            .eq('id', lessonId);

        if (error) {
            console.error('Error deleting lesson:', error);
            toast.error('Failed to delete lesson. Please try again.');
        } else {
            setLessons(lessons.filter(lesson => lesson.id !== lessonId));
            setModalType(null);
            setSelectedLesson(null);
            toast.success('Lesson deleted successfully!');
        }
    };

    const handleInlineAssignmentStatusChange = async (assignment, newStatus) => {
        const { error } = await supabase
            .from('assignments')
            .update({ 
                status: newStatus,
                updated_at: new Date().toISOString()
            })
            .eq('id', assignment.id);

        if (error) {
            console.error('Error updating assignment status:', error);
            toast.error('Failed to update assignment status. Please try again.');
        } else {
            setAssignments(assignments.map(a =>
                a.id === assignment.id ? { ...a, status: newStatus, updated_at: new Date().toISOString() } : a
            ));
            toast.success('Assignment status updated!');
        }
    };

    // Add this new function after handleInlineAssignmentStatusChange
    const handleDeleteAssignment = async (assignmentId) => {
        const { error } = await supabase
            .from('assignments')
            .delete()
            .eq('id', assignmentId);

        if (error) {
            console.error('Error deleting assignment:', error);
            toast.error('Failed to delete assignment. Please try again.');
        } else {
            setAssignments(assignments.filter(a => a.id !== assignmentId));
            toast.success('Assignment deleted successfully!');
        }
    };

    const handleEditExamSubmit = async (examId) => {
        if (!editExamTitle) return;

        const { error } = await supabase
            .from('exams')
            .update({ title: editExamTitle })
            .eq('id', examId);

        if (error) {
            console.error('Error updating exam title:', error);
            toast.error('Failed to update exam. Please try again.');
        } else {
            setRelatedExams(relatedExams.map(exam => 
                exam.id === examId ? { ...exam, title: editExamTitle } : exam
            ));
            setModalType(null);
            setSelectedExam(null);
            toast.success('Exam updated successfully!');
        }
    };

    // Add this new function to handle file uploads
    const handleFileUpload = async (e) => {
        const files = Array.from(e.target.files);
        if (files.length === 0) return;

        setIsUploading(true);
        try {
            // Create a FormData object to send files
            const formData = new FormData();
            files.forEach(file => {
                formData.append('files', file);
            });

            // Get the current user
            const { data: { user } } = await supabase.auth.getUser();
            if (!user) throw new Error('User not authenticated');

            // Upload each file to Supabase storage using the 'file' bucket
            const uploadedFiles = await Promise.all(
                files.map(async (file) => {
                    const fileExt = file.name.split('.').pop();
                    const fileName = `${user.id}/${uuidv4()}.${fileExt}`;
                    const filePath = fileName; // Remove the 'lesson-resources/' prefix since we're using the 'file' bucket

                    const { error: uploadError } = await supabase.storage
                        .from('file')  // Use the 'file' bucket
                        .upload(filePath, file);

                    if (uploadError) throw uploadError;

                    // Get the public URL for the uploaded file
                    const { data: { publicUrl } } = supabase.storage
                        .from('file')  // Use the 'file' bucket
                        .getPublicUrl(filePath);

                    return {
                        name: file.name,
                        url: publicUrl,
                        type: file.type,
                        path: filePath
                    };
                })
            );

            // Update state with new files
            setLessonPlanParams(prev => ({
                ...prev,
                uploadedFiles: [...prev.uploadedFiles, ...uploadedFiles]
            }));

            toast.success('Files uploaded successfully!');
        } catch (error) {
            console.error('Error uploading files:', error);
            toast.error('Failed to upload files. Please try again.');
        } finally {
            setIsUploading(false);
        }
    };

    // Update the remove file function to use the 'file' bucket
    const handleRemoveFile = async (fileToRemove) => {
        try {
            // Delete the file from Supabase storage
            const { error: deleteError } = await supabase.storage
                .from('file')  // Use the 'file' bucket
                .remove([fileToRemove.path]);

            if (deleteError) throw deleteError;

            // Update state to remove the file
            setLessonPlanParams(prev => ({
                ...prev,
                uploadedFiles: prev.uploadedFiles.filter(file => file.path !== fileToRemove.path)
            }));

            toast.success('File removed successfully!');
        } catch (error) {
            console.error('Error removing file:', error);
            toast.error('Failed to remove file. Please try again.');
        }
    };

    // Function to generate lesson plan
    const handleGenerateLessonPlan = async () => {
        if (!lessonPlanParams.topic) {
            toast.error('Topic is required');
            return;
        }

        try {
            setIsGeneratingLessonPlan(true);
            
            // Get the current user
            const { data: authData, error: authError } = await supabase.auth.getUser();
            
            if (authError || !authData.user) {
                console.error('Authentication error:', authError || 'No user found');
                toast.error('Please make sure you are logged in');
                return;
            }
            
            const response = await fetch('/api/generate-lesson-plan', {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                },
                credentials: 'include',
                body: JSON.stringify({
                    ...lessonPlanParams,
                    userId: authData.user.id,
                    uploadedResources: lessonPlanParams.uploadedFiles.map(file => ({
                        name: file.name,
                        url: file.url,
                        type: file.type
                    }))
                }),
            });
            
            if (!response.ok) {
                const errorData = await response.json();
                if (response.status === 401) {
                    toast.error('Authentication error: Please try logging out and back in');
                    console.error('Authentication error:', errorData);
                    return;
                }
                throw new Error(errorData.error || 'Failed to generate lesson plan');
            }
            
            const data = await response.json();
            
            if (data.success && data.lessonPlan) {
                setGeneratedLessonPlan(data.lessonPlan);
                setShowLessonPlanModal(false);
                setShowLessonPlanResults(true);
                setSelectedLessons(data.lessonPlan.map((_, index) => index));
            } else {
                throw new Error('No lesson plan was generated');
            }
            
        } catch (error) {
            console.error('Error generating lesson plan:', error);
            toast.error(error.message || 'Failed to generate lesson plan');
        } finally {
            setIsGeneratingLessonPlan(false);
        }
    };

    // Function to toggle lesson selection
    const toggleLessonSelection = (index) => {
        setSelectedLessons(prev => {
            if (prev.includes(index)) {
                return prev.filter(i => i !== index);
            } else {
                return [...prev, index];
            }
        });
    };

    // Function to create selected lessons
    const createSelectedLessons = async () => {
        if (selectedLessons.length === 0) {
            toast.error('Please select at least one lesson to create');
            return;
        }

        try {
            setCreatingLessons(true);
            
            // Get the current user
            const { data: { user } } = await supabase.auth.getUser();
            if (!user) {
                throw new Error('User is not authenticated');
            }

            // Create each selected lesson
            const createdLessons = [];
            
            for (const index of selectedLessons) {
                const lesson = generatedLessonPlan[index];
                
                // Create the lesson in the database
                const { data, error } = await supabase
                    .from('lessons')
                    .insert([{ 
                        title: lesson.title, 
                        topic_id: initialData.topic.id,
                        uid: user.id,
                        status: 0, // Default status "Not Started"
                        key_points: lesson.keyPoints || [],
                        activities: lesson.activities || [],
                        resources: lesson.resources || [],
                        // Create a basic content structure for the note
                        content: JSON.stringify([
                            {
                                id: uuidv4(),
                                type: 'heading',
                                content: lesson.title,
                                properties: { level: 'h1' }
                            },
                            {
                                id: uuidv4(),
                                type: 'text',
                                content: lesson.description || '',
                                properties: {}
                            },
                            // Add key points section
                            {
                                id: uuidv4(),
                                type: 'heading',
                                content: 'Key Points',
                                properties: { level: 'h2' }
                            },
                            {
                                id: uuidv4(),
                                type: 'bullet-list',
                                content: lesson.keyPoints?.map(point => ({
                                    id: uuidv4(),
                                    type: 'list-item',
                                    content: point,
                                    properties: {}
                                })) || []
                            },
                            // Add activities section
                            {
                                id: uuidv4(),
                                type: 'heading',
                                content: 'Activities',
                                properties: { level: 'h2' }
                            },
                            {
                                id: uuidv4(),
                                type: 'bullet-list',
                                content: lesson.activities?.map(activity => ({
                                    id: uuidv4(),
                                    type: 'list-item',
                                    content: activity,
                                    properties: {}
                                })) || []
                            },
                            // Add resources section if available
                            {
                                id: uuidv4(),
                                type: 'heading',
                                content: 'Resources',
                                properties: { level: 'h2' }
                            },
                            {
                                id: uuidv4(),
                                type: 'bullet-list',
                                content: lesson.resources?.map(resource => ({
                                    id: uuidv4(),
                                    type: 'list-item',
                                    content: resource,
                                    properties: {}
                                })) || []
                            }
                        ])
                    }])
                    .select();

                if (error) {
                    throw new Error(`Error creating lesson "${lesson.title}": ${error.message}`);
                }
                
                createdLessons.push(data[0]);
            }
            
            // Update the lessons state with the newly created lessons
            setLessons([...lessons, ...createdLessons]);
            
            // Close the modal and show success message
            setShowLessonPlanResults(false);
            setGeneratedLessonPlan(null);
            setSelectedLessons([]);
            
            toast.success(`Successfully created ${createdLessons.length} lessons!`);
            
        } catch (error) {
            console.error('Error creating lessons:', error);
            toast.error(error.message || 'Failed to create lessons');
        } finally {
            setCreatingLessons(false);
        }
    };

    const fetchExams = async () => {
        try {
            // Fetch exams associated with this topic through topic_exams
            const { data: topicExams, error: topicExamsError } = await supabase
                .from('topic_exams')
                .select(`
                    exam:exam_id (
                        id,
                        title,
                        date,
                        created_at
                    )
                `)
                .eq('topic_id', initialData.topic.id);

            if (topicExamsError) throw topicExamsError;

            // Transform the data to match the expected format
            const formattedExams = topicExams
                .map(te => ({
                    id: te.exam.id,
                    title: te.exam.title,
                    date: te.exam.date,
                    created_at: te.exam.created_at
                }))
                .sort((a, b) => new Date(b.created_at) - new Date(a.created_at));

            setRelatedExams(formattedExams);

        } catch (error) {
            console.error('Error fetching exams:', error);
            toast.error('Failed to fetch exams');
        }
    };

    const handleAddExam = async (examData) => {
        try {
            // Create relationship in topic_exams
            const { error: relationError } = await supabase
                .from('topic_exams')
                .insert({
                    topic_id: initialData.topic.id,
                    exam_id: examData.id
                });

            if (relationError) throw relationError;

            // Fetch updated exams
            await fetchExams();
            toast.success('Exam added successfully');

        } catch (error) {
            console.error('Error adding exam:', error);
            toast.error('Failed to add exam');
        }
    };

    const handleRemoveExam = async (examId) => {
        try {
            // Delete relationship from topic_exams
            const { error: deleteError } = await supabase
                .from('topic_exams')
                .delete()
                .eq('topic_id', initialData.topic.id)
                .eq('exam_id', examId);

            if (deleteError) throw deleteError;

            // Fetch updated exams
            await fetchExams();
            toast.success('Exam removed successfully');

        } catch (error) {
            console.error('Error removing exam:', error);
            toast.error('Failed to remove exam');
        }
    };

    useEffect(() => {
        // Format initial exams data
        const formatExams = async () => {
            try {
                // Fetch exams associated with this topic through topic_exams
                const { data: topicExams, error: topicExamsError } = await supabase
                    .from('topic_exams')
                    .select(`
                        exam:exam_id (
                            id,
                            title,
                            date,
                            status
                        )
                    `)
                    .eq('topic_id', initialData.topic.id);

                if (topicExamsError) throw topicExamsError;

                // Transform the data to match the expected format
                const formattedExams = topicExams
                    .map(te => ({
                        id: te.exam.id,
                        title: te.exam.title,
                        date: te.exam.date,
                        created_at: te.exam.created_at
                    }))
                    .sort((a, b) => new Date(b.created_at) - new Date(a.created_at));

                setRelatedExams(formattedExams);

            } catch (error) {
                console.error('Error formatting exams:', error);
                toast.error('Failed to format exams');
            }
        };

        formatExams();
    }, [initialData.topic.id]);

    

    return (
        <div className="mx-auto p-4 sm:p-6 relative">
            <Header />
            <div className="mb-6">
                <Link href="/dashboard" className="hover:underline">
                    Dashboard
                </Link>
                <span> / </span>
                <Link href={`/course/${encodeURIComponent(initialData.courseTitle)}`} className="hover:underline">
                    {initialData.courseTitle}
                </Link>
                <span> /</span>
                <span className="font-bold"> {initialData.topicTitle}</span>
            </div>

            <div className="flex mb-6 items-center justify-between">
                <h1 className="text-3xl font-bold w-fit sm:w-auto">
                    {initialData.topicTitle}
                </h1>


            </div>

            {/* Study Tools Section */}
            <div className="mb-6">
                <StudyMaterialsSection 
                    topicId={initialData.topic.id} 
                    flashcardCount={flashcardCount} 
                />
            </div>

            {/* Related Exams Section */}
            <div className="mb-8">
                <div className="bg-white rounded-lg relative">
                    <div className="flex items-center justify-between">
                    <h2 className="text-2xl font-semibold mb-4 flex items-center">
                        Exams
                    </h2>
                    <Link 
                            href={`/course/${encodeURIComponent(initialData.courseTitle)}/topic/${encodeURIComponent(initialData.topicTitle)}/practice-exam`}
                            className="inline-flex items-center bg-purple-600 hover:bg-purple-700 text-white font-medium py-2 px-4 rounded-md transition-colors whitespace-nowrap"
                        >
                            <MdAutoAwesome className="mr-2" /> Create Practice Exam
                        </Link>
                    </div>

                    {relatedExams.length > 0 ? (
                        <div className="flex flex-wrap gap-4">
                            {relatedExams.map(exam => (
                                <Link 
                                    href={`/exam/${exam.id}`}
                                    key={exam.id}
                                    className="block"
                                >
                                    <Card className="p-4 relative group transition-all duration-300 hover:shadow-lg">
                                        <div className="flex justify-between items-start">
                                            <h3 className="font-medium text-lg group-hover:text-blue-600 transition-colors">
                                                {exam.title}
                                            </h3>
                                            <div className="px-2 py-1 text-xs font-medium rounded-full" 
                                                style={{
                                                    backgroundColor: exam.status === 0 ? "#f3f4f6" : 
                                                                      exam.status === 1 ? "#dbeafe" : 
                                                                      "#dcfce7",
                                                    color: exam.status === 0 ? "#1f2937" : 
                                                           exam.status === 1 ? "#1e40af" : 
                                                           "#166534"
                                                }}>
                                                {exam.status === 0 ? "Not Started" : 
                                                exam.status === 1 ? "In Progress" : 
                                                "Completed"}
                                            </div>
                                        </div>
                                        {exam.formattedDate && (
                                            <p className="text-sm text-gray-500 mt-2">
                                                Date: {exam.formattedDate}
                                            </p>
                                        )}
                                        <div className="absolute top-2 right-2 opacity-0 group-hover:opacity-100 transition-opacity duration-200 flex gap-2">
                                            <button
                                                onClick={(e) => {
                                                    e.preventDefault();
                                                    e.stopPropagation();
                                                    setSelectedExam(exam);
                                                    setEditExamTitle(exam.title);
                                                    setModalType("editExam");
                                                }}
                                                className="p-2 text-gray-950"
                                            >
                                                <MdEdit className="text-sm" />
                                            </button>
                                        </div>
                                    </Card>
                                </Link>
                            ))}
                        </div>
                    ) : (
                        <p className="text-gray-500">No exams are associated with this topic.</p>
                    )}
                </div>
            </div>

            {/* Lessons Section */}
            <div>
                <div className="flex items-center mb-4 gap-4 justify-between">
                    
                    {/* Updated + button for adding a Lesson */}
                    <div className="flex gap-2">
                    <h2 className="text-2xl font-semibold">Lessons</h2>
                        <button
                            onClick={() => {
                                setModalType("addLesson");
                                setNewLessonTitle("");
                            }}
                            className="text-xl text-gray-500 hover:text-gray-700 ml-2"
                        >
                            <AiOutlinePlus className="text-2xl" />
                        </button> 
                    </div>
                    <button
                    onClick={() => setShowLessonPlanModal(true)}
                    className="justify-self-end inline-flex items-center bg-purple-600 hover:bg-purple-700 text-white font-medium py-2 px-4 rounded-md transition-colors whitespace-nowrap"
                >
                    <MdAutoAwesome className="mr-2" /> Generate Lesson Plan
                </button>
                </div>


                <div className="flex gap-4 flex-wrap">
                    {lessons.map((lesson) => (
                        <Card
                            key={lesson.id}
                            className="p-4 relative group flex items-center justify-between w-full"
                        >
                            <Link
                                href={`${initialData.topicTitle}/notes/${lesson.id}`}
                                className="text-lg font-medium hover:text-blue-600 transition-colors"
                            >
                                {lesson.title}
                            </Link>
                            <div className="absolute top-2 right-2 opacity-0 group-hover:opacity-100 transition-opacity duration-200 flex gap-2">
                                <button
                                    onClick={() => {
                                        setSelectedLesson(lesson);
                                        setEditTitle(lesson.title);
                                        setModalType("edit");
                                    }}
                                    className="p-2 text-gray-950"
                                >
                                    <MdEdit className="text-sm" />
                                </button>
                                <button
                                    onClick={() => {
                                        setSelectedLesson(lesson);
                                        setModalType("delete");
                                    }}
                                    className="p-2 text-red-700 rounded"
                                >
                                    <MdClose className="text-sm" />
                                </button>
                            </div>
                        </Card>
                    ))}
                </div>
            </div>

            {/* assignments Section */}
            <div className="mt-8">
                <div className="flex items-center mb-4">
                    <h2 className="text-2xl font-semibold mr-2">Assignments</h2>
                    {/* New + button for adding an Assignment */}
                    <button 
                        onClick={() => {
                            setModalType("addAssignment");
                            setNewAssignmentTitle("");
                            setNewAssignmentDueDate("");
                        }} 
                        className="text-xl text-gray-500 hover:text-gray-700"
                    >
                        <AiOutlinePlus className="text-2xl" />
                    </button>
                </div>
                {upcomingAssignments.length > 0 ? (
                    <div className="flex flex-wrap gap-4">
                        {upcomingAssignments.map(assignment => (
                            <Card 
                                key={assignment.id} 
                                className="p-4 relative group transition-shadow duration-200 hover:shadow-lg w-full sm:w-auto"
                            >
                                <div className="flex flex-col">
                                    <span className="font-medium text-lg hover:text-blue-600 transition-colors">{assignment.title}</span>
                                    <span className="text-sm text-gray-500 mb-2">
                                        {assignment.formattedDate}
                                    </span>
                                    <div className="mt-2">
                                        <select
                                            value={assignment.status ?? 0}
                                            onChange={(e) => handleInlineAssignmentStatusChange(assignment, Number(e.target.value))}
                                            className="text-sm border border-gray-300 p-1 rounded"
                                            style={{
                                                backgroundColor: (assignment.status ?? 0) === 0 ? "#f3f4f6" : 
                                                                 (assignment.status ?? 0) === 1 ? "#dbeafe" : 
                                                                 "#dcfce7"
                                            }}
                                        >
                                            <option value={0} className="bg-gray-100">Not Started</option>
                                            <option value={1} className="bg-blue-100">In Progress</option>
                                            <option value={2} className="bg-green-100">Finished</option>
                                        </select>
                                    </div>
                                </div>
                                <button
                                    onClick={() => handleDeleteAssignment(assignment.id)}
                                    className="absolute top-2 right-2 p-2 text-red-700 opacity-0 group-hover:opacity-100 transition-opacity duration-200"
                                >
                                    <RiDeleteBin5Line />
                                </button>
                            </Card>
                        ))}
                    </div>
                ) : (
                    <p className="text-gray-500">No assignments found.</p>
                )}
            </div>

            {/* Lesson Plan Generation Modal */}
            {showLessonPlanModal && (
                <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
                    <div className="bg-white rounded-lg max-w-md w-full max-h-[90vh] flex flex-col shadow-xl">
                        <div className="p-4 border-b border-gray-200 flex justify-between items-center">
                            <h2 className="text-xl font-semibold text-gray-800 flex items-center">
                                <MdSchool className="text-purple-600 mr-2" /> Generate Lesson Plan
                            </h2>
                            <button 
                                onClick={() => setShowLessonPlanModal(false)}
                                className="text-gray-500 hover:text-gray-700"
                                disabled={isGeneratingLessonPlan}
                            >
                                ✕
                            </button>
                        </div>
                        
                        <div className="p-4 overflow-auto flex-grow">
                            <div className="space-y-4">
                                <div>
                                    <label className="block text-sm font-medium mb-1 text-gray-700">
                                        Topic <span className="text-red-500">*</span>
                                    </label>
                                    <input
                                        type="text"
                                        value={lessonPlanParams.topic}
                                        onChange={(e) => setLessonPlanParams({
                                            ...lessonPlanParams,
                                            topic: e.target.value
                                        })}
                                        placeholder="e.g., Photosynthesis, French Revolution"
                                        className="w-full p-2 border rounded"
                                        disabled={isGeneratingLessonPlan}
                                        required
                                    />
                                </div>
                                
                                <div>
                                    <label className="block text-sm font-medium mb-1 text-gray-700">
                                        Subject
                                    </label>
                                    <input
                                        type="text"
                                        value={lessonPlanParams.subject}
                                        onChange={(e) => setLessonPlanParams({
                                            ...lessonPlanParams,
                                            subject: e.target.value
                                        })}
                                        placeholder="e.g., Biology, History"
                                        className="w-full p-2 border rounded"
                                        disabled={isGeneratingLessonPlan}
                                    />
                                </div>
                                
                                <div>
                                    <label className="block text-sm font-medium mb-1 text-gray-700">
                                        Level
                                    </label>
                                    <select
                                        value={lessonPlanParams.level}
                                        onChange={(e) => setLessonPlanParams({
                                            ...lessonPlanParams,
                                            level: e.target.value
                                        })}
                                        className="w-full p-2 border rounded"
                                        disabled={isGeneratingLessonPlan}
                                    >
                                        <option value="beginner">Beginner</option>
                                        <option value="intermediate">Intermediate</option>
                                        <option value="advanced">Advanced</option>
                                    </select>
                                </div>
                                
                                <div>
                                    <label className="block text-sm font-medium mb-1 text-gray-700">
                                        Number of Lessons
                                    </label>
                                    <input
                                        type="number"
                                        min="1"
                                        max="10"
                                        value={lessonPlanParams.numberOfLessons}
                                        onChange={(e) => setLessonPlanParams({
                                            ...lessonPlanParams,
                                            numberOfLessons: parseInt(e.target.value) || 5
                                        })}
                                        className="w-full p-2 border rounded"
                                        disabled={isGeneratingLessonPlan}
                                    />
                                </div>
                                
                                <div>
                                    <label className="block text-sm font-medium mb-1 text-gray-700">
                                        Additional Instructions (optional)
                                    </label>
                                    <textarea
                                        value={lessonPlanParams.additionalInstructions}
                                        onChange={(e) => setLessonPlanParams({
                                            ...lessonPlanParams,
                                            additionalInstructions: e.target.value
                                        })}
                                        placeholder="E.g., Focus on hands-on activities, include virtual experiments, etc."
                                        className="w-full p-2 border rounded h-24"
                                        disabled={isGeneratingLessonPlan}
                                    />
                                </div>

                                <div>
                                    <label className="block text-sm font-medium mb-1 text-gray-700">
                                        Upload Resources (optional)
                                    </label>
                                    <div className="mt-1 flex justify-center px-6 pt-5 pb-6 border-2 border-gray-300 border-dashed rounded-md">
                                        <div className="space-y-1 text-center">
                                            <svg
                                                className="mx-auto h-12 w-12 text-gray-400"
                                                stroke="currentColor"
                                                fill="none"
                                                viewBox="0 0 48 48"
                                                aria-hidden="true"
                                            >
                                                <path
                                                    d="M28 8H12a4 4 0 00-4 4v20m32-12v8m0 0v8a4 4 0 01-4 4H12a4 4 0 01-4-4v-4m32-4l-3.172-3.172a4 4 0 00-5.656 0L28 28M8 32l9.172-9.172a4 4 0 015.656 0L28 28m0 0l4 4m4-24h8m-4-4v8m-12 4h.02"
                                                    strokeWidth={2}
                                                    strokeLinecap="round"
                                                    strokeLinejoin="round"
                                                />
                                            </svg>
                                            <div className="flex text-sm text-gray-600">
                                                <label
                                                    htmlFor="file-upload"
                                                    className="relative cursor-pointer bg-white rounded-md font-medium text-purple-600 hover:text-purple-500 focus-within:outline-none focus-within:ring-2 focus-within:ring-offset-2 focus-within:ring-purple-500"
                                                >
                                                    <span>Upload files</span>
                                                    <input
                                                        id="file-upload"
                                                        name="file-upload"
                                                        type="file"
                                                        className="sr-only"
                                                        multiple
                                                        onChange={handleFileUpload}
                                                        accept=".pdf,.doc,.docx,.txt,.rtf"
                                                        disabled={isGeneratingLessonPlan || isUploading}
                                                    />
                                                </label>
                                                <p className="pl-1">or drag and drop</p>
                                            </div>
                                            <p className="text-xs text-gray-500">PDF, DOC, DOCX, TXT up to 10MB each</p>
                                        </div>
                                    </div>

                                    {/* Display uploaded files */}
                                    {lessonPlanParams.uploadedFiles.length > 0 && (
                                        <div className="mt-4">
                                            <h4 className="text-sm font-medium text-gray-700 mb-2">Uploaded Files:</h4>
                                            <div className="space-y-2">
                                                {lessonPlanParams.uploadedFiles.map((file, index) => (
                                                    <div key={index} className="flex items-center justify-between p-2 bg-gray-50 rounded-md">
                                                        <div className="flex items-center">
                                                            <svg className="h-5 w-5 text-gray-400 mr-2" fill="currentColor" viewBox="0 0 20 20">
                                                                <path fillRule="evenodd" d="M4 4a2 2 0 012-2h4.586A2 2 0 0112 2.586L15.414 6A2 2 0 0116 7.414V16a2 2 0 01-2 2H6a2 2 0 01-2-2V4zm2 6a1 1 0 011-1h6a1 1 0 110 2H7a1 1 0 01-1-1zm1 3a1 1 0 100 2h6a1 1 0 100-2H7z" clipRule="evenodd" />
                                                            </svg>
                                                            <span className="text-sm text-gray-600">{file.name}</span>
                                                        </div>
                                                        <button
                                                            onClick={() => handleRemoveFile(file)}
                                                            className="text-red-500 hover:text-red-700"
                                                            disabled={isGeneratingLessonPlan || isUploading}
                                                        >
                                                            <svg className="h-5 w-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M6 18L18 6M6 6l12 12" />
                                                            </svg>
                                                        </button>
                                                    </div>
                                                ))}
                                            </div>
                                        </div>
                                    )}
                                </div>
                            </div>
                        </div>
                        
                        <div className="p-4 border-t border-gray-200 flex justify-end gap-2">
                            <button
                                onClick={() => setShowLessonPlanModal(false)}
                                className="px-4 py-2 border border-gray-300 text-gray-700 rounded-md hover:bg-gray-50"
                                disabled={isGeneratingLessonPlan}
                            >
                                Cancel
                            </button>
                            <button
                                onClick={handleGenerateLessonPlan}
                                disabled={!lessonPlanParams.topic || isGeneratingLessonPlan}
                                className={`px-4 py-2 bg-purple-600 text-white rounded-md hover:bg-purple-700 flex items-center gap-2 ${
                                    !lessonPlanParams.topic || isGeneratingLessonPlan ? 'opacity-50 cursor-not-allowed' : ''
                                }`}
                            >
                                {isGeneratingLessonPlan ? (
                                    <>
                                        <svg className="animate-spin -ml-1 mr-2 h-4 w-4 text-white" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
                                            <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                                            <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                                        </svg>
                                        Generating...
                                    </>
                                ) : (
                                    <>
                                        <MdAutoAwesome />
                                        Generate Plan
                                    </>
                                )}
                            </button>
                        </div>
                    </div>
                </div>
            )}

            {/* Lesson Plan Results Modal */}
            {showLessonPlanResults && generatedLessonPlan && (
                <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
                    <div className="bg-white rounded-lg w-full max-w-4xl max-h-[90vh] flex flex-col shadow-xl">
                        <div className="p-4 border-b border-gray-200 flex justify-between items-center">
                            <h2 className="text-xl font-semibold text-gray-800 flex items-center">
                                <MdSchool className="text-purple-600 mr-2" /> 
                                Generated Lesson Plan: {lessonPlanParams.topic}
                            </h2>
                            <button 
                                onClick={() => setShowLessonPlanResults(false)}
                                className="text-gray-500 hover:text-gray-700"
                                disabled={creatingLessons}
                            >
                                ✕
                            </button>
                        </div>
                        
                        <div className="p-4 overflow-auto flex-grow">
                            <p className="mb-4 text-gray-600">
                                Select the lessons you want to create from the generated plan:
                            </p>
                            
                            <div className="space-y-4">
                                {generatedLessonPlan.map((lesson, index) => (
                                    <div 
                                        key={index}
                                        className={`border rounded-lg p-4 transition-colors ${
                                            selectedLessons.includes(index) 
                                                ? 'border-purple-400 bg-purple-50' 
                                                : 'border-gray-200'
                                        }`}
                                    >
                                        <div className="flex items-center justify-between">
                                            <h3 className="text-lg font-medium flex items-center">
                                                <input
                                                    type="checkbox"
                                                    className="mr-3 h-5 w-5 text-purple-600 rounded" 
                                                    checked={selectedLessons.includes(index)}
                                                    onChange={() => toggleLessonSelection(index)}
                                                    disabled={creatingLessons}
                                                />
                                                {lesson.title}
                                            </h3>
                                        </div>
                                        
                                        <p className="mt-2 text-gray-600">{lesson.description}</p>
                                        
                                        {lesson.keyPoints && lesson.keyPoints.length > 0 && (
                                            <div className="mt-3">
                                                <h4 className="font-medium text-sm text-gray-700">Key Points:</h4>
                                                <ul className="list-disc pl-5 mt-1 text-sm text-gray-600">
                                                    {lesson.keyPoints.map((point, i) => (
                                                        <li key={i}>{point}</li>
                                                    ))}
                                                </ul>
                                            </div>
                                        )}
                                        
                                        {lesson.activities && lesson.activities.length > 0 && (
                                            <div className="mt-3">
                                                <h4 className="font-medium text-sm text-gray-700">Activities:</h4>
                                                <ul className="list-disc pl-5 mt-1 text-sm text-gray-600">
                                                    {lesson.activities.map((activity, i) => (
                                                        <li key={i}>{activity}</li>
                                                    ))}
                                                </ul>
                                            </div>
                                        )}
                                        
                                        {lesson.resources && lesson.resources.length > 0 && (
                                            <div className="mt-3">
                                                <h4 className="font-medium text-sm text-gray-700">Resources:</h4>
                                                <ul className="list-disc pl-5 mt-1 text-sm text-gray-600">
                                                    {lesson.resources.map((resource, i) => (
                                                        <li key={i}>{resource}</li>
                                                    ))}
                                                </ul>
                                            </div>
                                        )}
                                    </div>
                                ))}
                            </div>
                        </div>
                        
                        <div className="p-4 border-t border-gray-200 flex justify-between">
                            <div>
                                <button
                                    onClick={() => {
                                        setSelectedLessons(generatedLessonPlan.map((_, i) => i));
                                    }}
                                    className="px-4 py-2 text-purple-600 border border-purple-300 rounded-md hover:bg-purple-50 mr-2"
                                    disabled={creatingLessons}
                                >
                                    Select All
                                </button>
                                <button
                                    onClick={() => setSelectedLessons([])}
                                    className="px-4 py-2 text-gray-600 border border-gray-300 rounded-md hover:bg-gray-50"
                                    disabled={creatingLessons}
                                >
                                    Deselect All
                                </button>
                            </div>
                            
                            <div>
                                <button
                                    onClick={() => setShowLessonPlanResults(false)}
                                    className="px-4 py-2 border border-gray-300 text-gray-700 rounded-md hover:bg-gray-50 mr-2"
                                    disabled={creatingLessons}
                                >
                                    Cancel
                                </button>
                                <button
                                    onClick={createSelectedLessons}
                                    disabled={selectedLessons.length === 0 || creatingLessons}
                                    className={`px-4 py-2 bg-purple-600 text-white rounded-md hover:bg-purple-700 flex items-center gap-2 ${
                                        selectedLessons.length === 0 || creatingLessons ? 'opacity-50 cursor-not-allowed' : ''
                                    }`}
                                >
                                    {creatingLessons ? (
                                        <>
                                            <svg className="animate-spin -ml-1 mr-2 h-4 w-4 text-white" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
                                                <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                                                <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                                            </svg>
                                            Creating...
                                        </>
                                    ) : (
                                        <>
                                            <MdCheck />
                                            Create Selected Lessons
                                        </>
                                    )}
                                </button>
                            </div>
                        </div>
                    </div>
                </div>
            )}

            {/* Modal for Editing Lesson */}
            {modalType === "edit" && selectedLesson && (
                <div className="fixed inset-0 flex items-center justify-center bg-black bg-opacity-50 z-50">
                    <div className="bg-white rounded-lg shadow-lg p-6 w-11/12 max-w-md">
                        <h2 className="text-xl font-semibold mb-4">Edit Lesson Name</h2>
                        <input
                            type="text"
                            value={editTitle}
                            onChange={(e) => setEditTitle(e.target.value)}
                            className="w-full p-2 border border-gray-300 rounded mb-4"
                            placeholder="Enter new lesson name"
                        />
                        <div className="flex justify-end space-x-2">
                            <button
                                onClick={() => setModalType(null)}
                                className="px-4 py-2 bg-gray-300 rounded hover:bg-gray-400"
                            >
                                Cancel
                            </button>
                            <button 
                                onClick={() => handleEditSubmit(selectedLesson.id)}
                                className="px-4 py-2 bg-blue-500 text-white rounded hover:bg-blue-600"
                            >
                                Save
                            </button>
                        </div>
                    </div>
                </div>
            )}

            {/* Modal for Confirming Deletion */}
            {modalType === "delete" && selectedLesson && (
                <div className="fixed inset-0 flex items-center justify-center bg-black bg-opacity-50 z-50">
                    <div className="bg-white rounded-lg shadow-lg p-6 w-11/12 max-w-md">
                        <h2 className="text-xl font-semibold mb-4">Confirm Delete</h2>
                        <p className="mb-4">Are you sure you want to delete the lesson "{selectedLesson.title}"?</p>
                        <div className="flex justify-end space-x-2">
                            <button
                                onClick={() => setModalType(null)}
                                className="px-4 py-2 bg-gray-300 rounded hover:bg-gray-400"
                            >
                                Cancel
                            </button>
                            <button
                                onClick={() => handleDeleteConfirm(selectedLesson.id)}
                                className="px-4 py-2 bg-red-500 text-white rounded hover:bg-red-600"
                            >
                                Delete
                            </button>
                        </div>
                    </div>
                </div>
            )}

            {/* Modal for Adding Lesson */}
            {modalType === "addLesson" && (
                <div className="fixed inset-0 flex items-center justify-center bg-black bg-opacity-50 z-50">
                    <div className="bg-white rounded-lg shadow-lg p-6 w-11/12 max-w-md">
                        <h2 className="text-xl font-semibold mb-4">Add Lesson</h2>
                        <input
                            type="text"
                            value={newLessonTitle}
                            onChange={(e) => setNewLessonTitle(e.target.value)}
                            className="w-full p-2 border border-gray-300 rounded mb-4"
                            placeholder="Enter lesson name"
                        />
                        <div className="flex justify-end space-x-2">
                            <button
                                onClick={() => setModalType(null)}
                                className="px-4 py-2 bg-gray-300 rounded hover:bg-gray-400"
                            >
                                Cancel
                            </button>
                            <button
                                onClick={handleAddLessonSubmit}
                                className="px-4 py-2 bg-blue-500 text-white rounded hover:bg-blue-600"
                            >
                                Save
                            </button>
                        </div>
                    </div>
                </div>
            )}

            {/* Modal for Adding Assignment */}
            {modalType === "addAssignment" && (
                <div className="fixed inset-0 flex items-center justify-center bg-black bg-opacity-50 z-50">
                    <div className="bg-white rounded-lg shadow-lg p-6 w-11/12 max-w-md">
                        <h2 className="text-xl font-semibold mb-4">Add Assignment</h2>
                        <input
                            type="text"
                            value={newAssignmentTitle}
                            onChange={(e) => setNewAssignmentTitle(e.target.value)}
                            className="w-full p-2 border border-gray-300 rounded mb-4"
                            placeholder="Enter assignment name"
                        />
                        <input
                            type="date"
                            value={newAssignmentDueDate}
                            onChange={(e) => setNewAssignmentDueDate(e.target.value)}
                            className="w-full p-2 border border-gray-300 rounded mb-4"
                        />
                        <div className="flex justify-end space-x-2">
                            <button
                                onClick={() => setModalType(null)}
                                className="px-4 py-2 bg-gray-300 rounded hover:bg-gray-400"
                            >
                                Cancel
                            </button>
                            <button
                                onClick={handleAddAssignmentSubmit}
                                className="px-4 py-2 bg-blue-500 text-white rounded hover:bg-blue-600"
                            >
                                Save
                            </button>
                        </div>
                    </div>
                </div>
            )}

            {/* Modal for Editing Exam */}
            {modalType === "editExam" && selectedExam && (
                <div className="fixed inset-0 flex items-center justify-center bg-black bg-opacity-50 z-50">
                    <div className="bg-white rounded-lg shadow-lg p-6 w-11/12 max-w-md">
                        <h2 className="text-xl font-semibold mb-4">Edit Exam Name</h2>
                        <input
                            type="text"
                            value={editExamTitle}
                            onChange={(e) => setEditExamTitle(e.target.value)}
                            className="w-full p-2 border border-gray-300 rounded mb-4"
                            placeholder="Enter new exam name"
                        />
                        <div className="flex justify-end space-x-2">
                            <button
                                onClick={() => setModalType(null)}
                                className="px-4 py-2 bg-gray-300 rounded hover:bg-gray-400"
                            >
                                Cancel
                            </button>
                            <button 
                                onClick={() => handleEditExamSubmit(selectedExam.id)}
                                className="px-4 py-2 bg-blue-500 text-white rounded hover:bg-blue-600"
                            >
                                Save
                            </button>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
} 