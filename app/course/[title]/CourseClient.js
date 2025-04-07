"use client";
import { useState, useEffect } from "react";
import Link from "next/link";
import { Card } from "../../UI";
import { CiEdit } from "react-icons/ci";
import { RiDeleteBin5Line } from "react-icons/ri";
import { AiOutlinePlus } from "react-icons/ai";
import { supabase } from "../../utils/supabase/client";
import Header from "../../components/Header";
import { useUser } from "../../contexts/UserContext";
import { MdNoteAdd } from "react-icons/md";
import toast from "react-hot-toast";
import { ResponsiveCardGrid } from "../../UI";
import { MdEdit, MdClose } from "react-icons/md";
import useRealtimeSubscription from "../../hooks/useRealtimeSubscription";
// Helper function for status text
const getStatusText = (status) => {
    switch (status) {
        case 0:
            return { text: 'Not Started', color: 'bg-gray-200' };
        case 1:
            return { text: 'In Progress', color: 'bg-yellow-200' };
        case 2:
            return { text: 'Completed', color: 'bg-green-200' };
        default:
            return { text: 'Unknown', color: 'bg-gray-200' };
    }
};

// Helper function to calculate days until a date
const getDaysUntil = (date) => {
    if (!date) return null;
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const targetDate = new Date(date);
    targetDate.setHours(0, 0, 0, 0);
    const diffTime = targetDate - today;
    const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));
    return diffDays;
};

// Helper function to format days until text
const formatDaysUntil = (daysUntil) => {
    if (daysUntil === null) return 'No date set';
    if (daysUntil < 0) return `${Math.abs(daysUntil)} days ago`;
    if (daysUntil === 0) return 'Today';
    if (daysUntil === 1) return 'Tomorrow';
    return `In ${daysUntil} days`;
};

export default function CourseClient({ initialData }) {
    const [topics, setTopics] = useState(initialData.topics);
    const [courseId] = useState(initialData.courseId);
    const [exams, setExams] = useState(initialData.exams?.map(exam => ({
        ...exam,
        topic_ids: exam.topic_ids || []
    })) || []);
    const [assignments, setAssignments] = useState(initialData.assignments);
    const [examLessons, setExamLessons] = useState(initialData.examLessons);
    const [isModalOpen, setIsModalOpen] = useState(false);
    const [modalMode, setModalMode] = useState(null);
    const [currentTopic, setCurrentTopic] = useState(null);
    const [newTopicTitle, setNewTopicTitle] = useState("");
    const [newExamData, setNewExamData] = useState({ title: '', date: '', topic_ids: [] });
    const [newAssignmentData, setNewAssignmentData] = useState({ title: '', date: '', topic_id: '' });
    const {user: currentUser} = useUser();
    const [isLoading, setIsLoading] = useState(true);
    const [isAddingNote, setIsAddingNote] = useState(false);
    const [newNoteData, setNewNoteData] = useState({ title: '', topic_id: ''});
    const [expandedTopics, setExpandedTopics] = useState({});
    const [currentExam, setCurrentExam] = useState(null);
    const [selectedTopicForExam, setSelectedTopicForExam] = useState("");
    const [editExamTitle, setEditExamTitle] = useState("");
    const [showDeleteConfirmation, setShowDeleteConfirmation] = useState(false);
    const [itemToDelete, setItemToDelete] = useState(null);
    const [deleteType, setDeleteType] = useState(null);

    // Add a useEffect to check user authentication
    useEffect(() => {
        if (currentUser !== undefined) {
            setIsLoading(false);
        }
    }, [currentUser]);



    // Extract fetchUpdatedData function outside useEffect so it can be called from other functions
    const fetchUpdatedData = async () => {
        try {
            if (!currentUser?.id) return;
            
            // First fetch topics for the course
            const { data: topicsData, error: topicsError } = await supabase
                .from('topics')
                .select('*')
                .eq('course_id', courseId);

            if (topicsError) throw topicsError;
            setTopics(topicsData);

            // Get all exams through topic_exams for these topics
            const { data: topicExamsData, error: topicExamsError } = await supabase
                .from('topic_exams')
                .select(`
                    exam:exam_id (
                        id,
                        title,
                        date,
                        uid,
                        status
                    ),
                    topic_id
                `)
                .in('topic_id', topicsData.map(t => t.id));

            if (topicExamsError) throw topicExamsError;

            // Group exams by their ID to avoid duplicates
            const examsMap = new Map();
            topicExamsData.forEach(te => {
                if (te.exam && te.exam.uid === currentUser.id) {
                    const exam = examsMap.get(te.exam.id) || { ...te.exam, topic_ids: [] };
                    exam.topic_ids.push(te.topic_id);
                    examsMap.set(te.exam.id, exam);
                }
            });

            const uniqueExams = Array.from(examsMap.values());
            setExams(uniqueExams);

            // Fetch assignments
            const { data: assignmentData, error: assignmentError } = await supabase
                .from('assignments')
                .select('*')
                .eq('uid', currentUser.id)
                .in('topic_id', topicsData.map(t => t.id));

            if (assignmentError) throw assignmentError;
            setAssignments(assignmentData);

            // Fetch lessons for all topics
            const { data: lessonsData, error: lessonsError } = await supabase
                .from('lessons')
                .select('*')
                .eq('uid', currentUser.id)
                .in('topic_id', topicsData.map(t => t.id));

            if (lessonsError) throw lessonsError;

            // Group lessons by exam
            const groupedLessons = {};
            uniqueExams.forEach(exam => {
                const examLessons = lessonsData.filter(lesson => 
                    exam.topic_ids.includes(lesson.topic_id)
                );
                if (examLessons.length > 0) {
                    groupedLessons[exam.id] = examLessons;
                }
            });

            setExamLessons(groupedLessons);

        } catch (error) {
            console.error('Error fetching updated data:', error);
            toast.error('Failed to fetch updated data');
        }
    };
    
    useEffect(() => {
        if (currentUser?.id) {
            fetchUpdatedData();
        }
    }, [currentUser?.id, topics]); // Added topics as a dependency since we use it in filtering

    // Modify the filtering logic to handle undefined dates and sort by date
    const today = new Date().toISOString().split("T")[0];
    const filteredExams = (exams || [])
        .filter((exam) => {
            if (!exam.date) return true;
            return new Date(exam.date) >= new Date(today);
        })
        .sort((a, b) => {
            // Handle cases where date might be missing
            if (!a.date) return 1;  // Items without dates go last
            if (!b.date) return -1; // Items without dates go last
            
            // Sort by date ascending (nearest first)
            return new Date(a.date) - new Date(b.date);
        });
    
    const filteredAssignments = (assignments || [])
        .filter((assignment) => {
            if (!assignment.date) return true;
            return new Date(assignment.date) >= new Date(today);
        })
        .sort((a, b) => {
            // Handle cases where date might be missing
            if (!a.date) return 1;  // Items without dates go last
            if (!b.date) return -1; // Items without dates go last
            
            // Sort by date ascending (nearest first)
            return new Date(a.date) - new Date(b.date);
        });

    // Helper function to get topics for an exam
    const getExamTopics = (examId) => {
        const exam = exams.find(e => e.id === examId);
        if (!exam || !exam.topic_ids) return [];
        return topics.filter(topic => exam.topic_ids.includes(topic.id));
    };

    const openModal = (mode, topic = null) => {
        setModalMode(mode);
        setCurrentTopic(topic);
        setNewTopicTitle(topic ? topic.title : "");
        setIsModalOpen(true);
    };

    const closeModal = () => {
        setIsModalOpen(false);
        setNewTopicTitle("");
        setCurrentTopic(null);
    };

    const handleSubmit = async (e) => {
        e.preventDefault();
        if (modalMode === "add") {
            await addTopic();
        } else if (modalMode === "edit") {
            await editTopic();
        } else if (modalMode === "delete") {
            await deleteTopic();
        } else if (modalMode === "addExam") {
            await addExam();
        } else if (modalMode === "editExam") {
            await editExam();
        } else if (modalMode === "addAssignment") {
            await addAssignment();
        } else if (modalMode === "addNote") {
            await handleAddNoteSubmit();
        } else if (modalMode === "addTopicToExam") {
            if (currentExam && selectedTopicForExam) {
                await addTopicToExam(currentExam.id, selectedTopicForExam);
                setSelectedTopicForExam("");
            }
        }
        closeModal();
    };

    const addTopic = async () => {
        console.log("Adding topic, current user:", currentUser.id);
        if (isLoading) {
            console.log("Loading user data...");
            return;
        }

        if (!currentUser?.id) {
            console.error("No user logged in. User state:", currentUser.id);
            toast.error('You need to be logged in to add a topic.');
            return;
        }

        if (!newTopicTitle || !courseId) {
            console.error("Missing required fields");
            toast.error('Please provide a topic title.');
            return;
        }

        try {
            const { data, error } = await supabase
                .from("topics")
                .insert([{ 
                    title: newTopicTitle, 
                    course_id: courseId, 
                    uid: currentUser.id,
                }])
                .select();

            if (error) {
                console.error("Error adding topic:", error);
                toast.error('Failed to create topic. Please try again.');
                return;
            }

            if (data && data[0]) {
                setTopics([...topics, data[0]]);
                setNewTopicTitle("");
                toast.success('Topic created successfully!');
            }
        } catch (error) {
            console.error("Error adding topic:", error);
            toast.error('An unexpected error occurred. Please try again.');
        }
    };

    const editTopic = async () => {
        if (newTopicTitle && currentTopic) {
            const { error } = await supabase
                .from("topics")
                .update({ title: newTopicTitle })
                .eq("id", currentTopic.id);

            if (error) {
                console.error("Error updating topic:", error);
                toast.error('Failed to update topic. Please try again.');
                return;
            }

            setTopics(
                topics.map((topic) =>
                    topic.id === currentTopic.id ? { ...topic, title: newTopicTitle } : topic
                )
            );
            toast.success('Topic updated successfully!');
        }
    };

    const deleteTopic = async () => {
        if (currentTopic) {
            const { error } = await supabase
                .from("topics")
                .delete()
                .eq("id", currentTopic.id);

            if (error) {
                console.error("Error deleting topic:", error);
                toast.error('Failed to delete topic. Please try again.');
                return;
            }

            setTopics(topics.filter((topic) => topic.id !== currentTopic.id));
            toast.success('Topic deleted successfully!');
        }
    };

    const addExam = async () => {
        if (!newExamData.title || !newExamData.date || newExamData.topic_ids.length === 0) {
            toast.error('Please provide exam title, date, and select topics.');
            return;
        }

        try {
            // Create exam entry
            const { data: examData, error: examError } = await supabase
                .from("exams")
                .insert([{
                    title: newExamData.title,
                    date: newExamData.date,
                    uid: currentUser.id,
                    status: 0
                }])
                .select()
                .single();

            if (examError) throw examError;

            // Create topic-exam relationships
            const topicExamRelations = newExamData.topic_ids.map(topicId => ({
                topic_id: topicId,
                exam_id: examData.id
            }));

            const { error: relationError } = await supabase
                .from('topic_exams')
                .insert(topicExamRelations);

            if (relationError) throw relationError;

            // Update local state
            const newExam = {
                ...examData,
                topic_ids: newExamData.topic_ids
            };
            setExams([...exams, newExam]);
            setNewExamData({ title: '', date: '', topic_ids: [] });
            toast.success('Exam created successfully!');
        } catch (error) {
            console.error("Error in exam creation:", error);
            toast.error('Failed to create exam. Please try again.');
        }
    };

    const addAssignment = async () => {
        if (!newAssignmentData.title || !newAssignmentData.date || !newAssignmentData.topic_id) {
            toast.error('Please provide assignment title, date, and select a topic.');
            return;
        }

        const { data: { user } } = await supabase.auth.getUser();
        if (!user) {
            toast.error('You need to be logged in to add an assignment.');
            return;
        }

        const { data, error } = await supabase
            .from("assignments")
            .insert([{
                title: newAssignmentData.title,
                date: newAssignmentData.date,
                topic_id: newAssignmentData.topic_id,
                uid: user.id,
                status: 0
            }])
            .select();

        if (error) {
            console.error("Error creating assignment:", error);
            toast.error('Failed to create assignment. Please try again.');
            return;
        }

        if (data && data[0]) {
            setAssignments([...assignments, data[0]]);
            setNewAssignmentData({ title: '', date: '', topic_id: '' });
            toast.success('Assignment created successfully!');
        }
    };

    const updateAssignmentStatus = async (assignmentId, newStatus) => {
        const { error } = await supabase
            .from("assignments")
            .update({ 
                status: newStatus,
                updated_at: new Date().toISOString() 
            })
            .eq("id", assignmentId);

        if (error) {
            console.error("Error updating assignment status:", error);
            toast.error('Failed to update assignment status.');
            return;
        }

        setAssignments(
            assignments.map((assignment) =>
                assignment.id === assignmentId 
                    ? { ...assignment, status: newStatus, updated_at: new Date().toISOString() } 
                    : assignment
            )
        );
        toast.success('Assignment status updated!');
    };

    const updateLessonStatus = async (lessonId, newStatus) => {
        const { error } = await supabase
            .from("lessons")
            .update({ 
                status: newStatus,
                updated_at: new Date().toISOString() 
            })
            .eq("id", lessonId);

        if (error) {
            console.error("Error updating lesson status:", error);
            toast.error('Failed to update lesson status.');
            return;
        }

        setExamLessons(prevLessons => {
            const newLessons = { ...prevLessons };
            Object.keys(newLessons).forEach(examId => {
                newLessons[examId] = newLessons[examId].map(lesson =>
                    lesson.id === lessonId ? { ...lesson, status: newStatus, updated_at: new Date().toISOString() } : lesson
                );
            });
            return newLessons;
        });
        toast.success('Lesson status updated!');
    };

    const deleteLesson = async (lessonId) => {
        // Show confirmation modal instead of using window.confirm
        setItemToDelete(lessonId);
        setDeleteType('lesson');
        setShowDeleteConfirmation(true);
    };

    const updateExamDate = async (examId, newDate) => {
        const { error } = await supabase
            .from("exams")
            .update({ date: newDate })
            .eq("id", examId);

        if (error) {
            console.error("Error updating exam date:", error);
            return;
        }

        setExams(exams.map(exam => 
            exam.id === examId 
                ? { ...exam, date: newDate }
                : exam
        ));
    };

    const updateAssignmentDate = async (assignmentId, newDate) => {
        const { error } = await supabase
            .from("assignments")
            .update({ date: newDate })
            .eq("id", assignmentId);

        if (error) {
            console.error("Error updating assignment date:", error);
            toast.error('Failed to update assignment date. Please try again.');
            return;
        }

        setAssignments(prevAssignments => prevAssignments.map(assignment => 
            assignment.id === assignmentId ? { ...assignment, date: newDate } : assignment
        ));
        toast.success('Assignment date updated successfully!');
    };

    const deleteExam = async (examId) => {
        // Show confirmation modal
        setItemToDelete(examId);
        setDeleteType('exam');
        setShowDeleteConfirmation(true);
    };

    const deleteAssignment = async (assignmentId) => {
        // Show confirmation modal
        setItemToDelete(assignmentId);
        setDeleteType('assignment');
        setShowDeleteConfirmation(true);
    };

    const handleAddNoteSubmit = async () => {
        if (!newNoteData.title || !newNoteData.topic_id) return;
        
        try {
            const { data, error } = await supabase
                .from("lessons")
                .insert([{
                    title: newNoteData.title,
                    topic_id: newNoteData.topic_id,
                    status: 0,
                    uid: currentUser.id
                }])
                .select();

            if (error) throw error;

            // Find all exams that have this topic
            const relevantExamIds = exams
                .filter(exam => (exam.exams || []).some(e => e.id === newNoteData.topic_id))
                .map(exam => exam.id);

            // Update examLessons state for each relevant exam
            setExamLessons(prevLessons => {
                const newLessons = { ...prevLessons };
                relevantExamIds.forEach(examId => {
                    if (!newLessons[examId]) {
                        newLessons[examId] = [];
                    }
                    newLessons[examId] = [...newLessons[examId], data[0]];
                });
                return newLessons;
            });

            setModalMode(null);
            setNewNoteData({ title: '', topic_id: ''});
            toast.success('Note added successfully!');
        } catch (error) {
            console.error("Error adding note:", error);
            toast.error('Failed to add note. Please try again.');
        }
    };

    // Add helper function to group notes by topic
    const getNotesGroupedByTopic = (examId) => {
        const notes = examLessons[examId] || [];
        return notes.reduce((acc, note) => {
            if (!acc[note.topic_id]) {
                acc[note.topic_id] = [];
            }
            acc[note.topic_id].push(note);
            return acc;
        }, {});
    };

    // Add topic to exam
    const addTopicToExam = async (examId, topicId) => {
        try {
            // Create relationship in topic_exams
            const { error: relationError } = await supabase
                .from('topic_exams')
                .insert({
                    topic_id: topicId,
                    exam_id: examId
                });

            if (relationError) throw relationError;

            // Update local state
            setExams(prevExams => 
                prevExams.map(exam => 
                    exam.id === examId
                        ? { ...exam, topic_ids: [...exam.topic_ids, topicId] }
                        : exam
                )
            );

            toast.success('Topic added to exam successfully!');
        } catch (error) {
            console.error('Error adding topic to exam:', error);
            toast.error('Failed to add topic to exam');
        }
    };

    // Remove topic from exam
    const removeTopicFromExam = async (examId, topicId) => {
        try {
            // Remove relationship from topic_exams
            const { error: deleteError } = await supabase
                .from('topic_exams')
                .delete()
                .eq('topic_id', topicId)
                .eq('exam_id', examId);

            if (deleteError) throw deleteError;

            // Update local state
            setExams(prevExams => 
                prevExams.map(exam => 
                    exam.id === examId
                        ? { ...exam, topic_ids: exam.topic_ids.filter(id => id !== topicId) }
                        : exam
                )
            );

            toast.success('Topic removed from exam successfully!');
        } catch (error) {
            console.error('Error removing topic from exam:', error);
            toast.error('Failed to remove topic from exam');
        }
    };

    // Add this new function for editing exam
    const editExam = async () => {
        if (!editExamTitle || !currentExam) return;
        
        try {
            const { error } = await supabase
                .from("exams")
                .update({ title: editExamTitle })
                .eq("id", currentExam.id);

            if (error) throw error;

            setExams(prevExams =>
                prevExams.map(exam =>
                    exam.id === currentExam.id ? { ...exam, title: editExamTitle } : exam
                )
            );
            toast.success('Exam updated successfully!');
        } catch (error) {
            console.error("Error updating exam title:", error);
            toast.error('Failed to update exam. Please try again.');
        }
    };

    // New function to handle the actual deletion after confirmation
    const confirmDelete = async () => {
        try {
            if (deleteType === 'exam' && itemToDelete) {
                // First delete all related topic_exams entries
                const { error: topicExamsError } = await supabase
                    .from("topic_exams")
                    .delete()
                    .eq("exam_id", itemToDelete);
                
                if (topicExamsError) {
                    console.error("Error deleting related topic_exams:", topicExamsError);
                    toast.error('Failed to delete exam relationships. Please try again.');
                    return;
                }
                
                // Then delete all related lessons/notes
                if (examLessons[itemToDelete] && examLessons[itemToDelete].length > 0) {
                    const lessonIds = examLessons[itemToDelete].map(lesson => lesson.id);
                    const { error: lessonsError } = await supabase
                        .from("lessons")
                        .delete()
                        .in("id", lessonIds);
                    
                    if (lessonsError) {
                        console.error("Error deleting related lessons:", lessonsError);
                        toast.error('Failed to delete related notes. Please try again.');
                        return;
                    }
                }

                // Finally delete the exam
                const { error } = await supabase
                    .from("exams")
                    .delete()
                    .eq("id", itemToDelete);

                if (error) {
                    console.error("Error deleting exam:", error);
                    toast.error('Failed to delete exam. Please try again.');
                    return;
                }

                // Update the state to remove the deleted exam
                setExams(prevExams => prevExams.filter(exam => exam.id !== itemToDelete));
                
                // Clean up examLessons state if needed
                setExamLessons(prevLessons => {
                    const newLessons = { ...prevLessons };
                    delete newLessons[itemToDelete];
                    return newLessons;
                });
                
                toast.success('Exam deleted successfully!');
            } else if (deleteType === 'assignment' && itemToDelete) {
                const { error } = await supabase
                    .from("assignments")
                    .delete()
                    .eq("id", itemToDelete);

                if (error) {
                    console.error("Error deleting assignment:", error);
                    toast.error('Failed to delete assignment. Please try again.');
                    return;
                }

                // Update the state to remove the deleted assignment
                setAssignments(prevAssignments => prevAssignments.filter(assignment => assignment.id !== itemToDelete));
                toast.success('Assignment deleted successfully!');
            } else if (deleteType === 'lesson' && itemToDelete) {
                const { error } = await supabase
                    .from("lessons")
                    .delete()
                    .eq("id", itemToDelete);

                if (error) {
                    console.error("Error deleting lesson:", error);
                    toast.error('Failed to delete lesson. Please try again.');
                    return;
                }

                setExamLessons(prevLessons => {
                    const newLessons = { ...prevLessons };
                    Object.keys(newLessons).forEach(examId => {
                        newLessons[examId] = newLessons[examId].filter(lesson => lesson.id !== itemToDelete);
                    });
                    return newLessons;
                });
                toast.success('Lesson deleted successfully!');
            }

            // Reset the state
            setShowDeleteConfirmation(false);
            setItemToDelete(null);
            setDeleteType(null);
        } catch (error) {
            console.error(`Error deleting ${deleteType}:`, error);
            toast.error(`Failed to delete ${deleteType}`);
        }
    };

    // Add realtime subscriptions
    useEffect(() => {
        // Only set up realtime subscriptions if initialData and course are available
        if (!initialData?.course?.id) return;
        
        const courseId = initialData.course.id;
        
        // Create subscription for topics
        const topicsSubscription = supabase
            .channel('topics-changes')
            .on('postgres_changes', {
                event: '*',
                schema: 'public',
                table: 'topics',
                filter: `course_id=eq.${courseId}`
            }, (payload) => {
                const { eventType, new: newRecord, old: oldRecord } = payload;
                
                if (eventType === 'INSERT') {
                    setTopics(prev => [...prev, newRecord]);
                    toast.success('New topic added!');
                } else if (eventType === 'UPDATE') {
                    setTopics(prev => prev.map(topic => 
                        topic.id === newRecord.id ? newRecord : topic
                    ));
                } else if (eventType === 'DELETE') {
                    setTopics(prev => prev.filter(topic => topic.id !== oldRecord.id));
                    toast.success('Topic removed');
                }
            })
            .subscribe();
            
        // Create subscription for exams
        const examsSubscription = supabase
            .channel('exams-changes')
            .on('postgres_changes', {
                event: '*',
                schema: 'public',
                table: 'exams',
                filter: `course_id=eq.${courseId}`
            }, (payload) => {
                const { eventType, new: newRecord, old: oldRecord } = payload;
                
                if (eventType === 'INSERT') {
                    const formattedExam = {
                        ...newRecord,
                        formattedDate: newRecord.date ? new Date(newRecord.date).toLocaleDateString() : null
                    };
                    setExams(prev => [...prev, formattedExam]);
                } else if (eventType === 'UPDATE') {
                    const formattedExam = {
                        ...newRecord,
                        formattedDate: newRecord.date ? new Date(newRecord.date).toLocaleDateString() : null
                    };
                    setExams(prev => prev.map(exam => 
                        exam.id === newRecord.id ? formattedExam : exam
                    ));
                } else if (eventType === 'DELETE') {
                    setExams(prev => prev.filter(exam => exam.id !== oldRecord.id));
                }
            })
            .subscribe();
            
        // Clean up subscriptions
        return () => {
            supabase.removeChannel(topicsSubscription);
            supabase.removeChannel(examsSubscription);
        };
    }, [initialData?.course?.id, supabase]);

    // Add loading state to UI
    if (isLoading) {
        return (
            <div className="flex items-center justify-center min-h-screen">
                <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-gray-900"></div>
            </div>
        );
    }

    return (
        <div className="p-4 relative  mt-2 ml-2">
            <div className="flex items-center justify-between">
                <div >
                    <Link href="../../dashboard" className="hover:underline mb-4 inline-block">
                        Dashboard
                    </Link>
                    <span> /</span>
                    <span className="font-bold"> {initialData.title}</span>
                </div>

                <Header />
            </div>


            <div className="flex items-center">
                <h1 className="text-3xl font-bold m-4 mb-6 ml-0 align-middle text-center">
                    {initialData.title} 
                </h1>
                <button
                    onClick={() => openModal("add")}
                    className="text-xl text-gray-500 bold hover:text-gray-700"
                >
                    <AiOutlinePlus className="text-2xl" />
                </button>
            </div>

            {/* topics List */}
            <div className="mb-8">
                {topics.length > 0 ? (
                    <ResponsiveCardGrid>
                        {topics.map((topic) => (
                            <Card key={topic.id} className="p-4 relative group flex items-center justify-between w-full">
                                <Link href={`/course/${initialData.title}/topic/${topic.title}`} className="text-lg font-medium">
                                    {topic.title}
                                </Link>
                                <div className="absolute top-2 right-2 opacity-0 group-hover:opacity-100 transition-opacity duration-200 flex gap-2">
                                    <button onClick={() => openModal("edit", topic)} className="p-2 text-gray-950">
                                        <MdEdit className="text-sm" />
                                    </button>
                                    <button onClick={() => openModal("delete", topic)} className="p-2 text-gray-950 rounded">
                                        <MdClose className="text-sm text-red-400" />
                                    </button>   
                                </div>
                            </Card>
                        ))}
                    </ResponsiveCardGrid>
                ) : (
                    <p className="text-gray-500 text-center py-4">Add a Topic here</p>
                )}
            </div>

            {/* Revised Exams and assignments Lists Container */}
            <div className="flex flex-col md:flex-row w-full gap-4">
                {/* Exams List */}
                <div className="w-full md:w-1/2">
                    <div className="flex items-center mb-2">
                        <h2 className="text-2xl font-bold">Exams</h2>
                        <button
                            onClick={() => openModal("addExam")}
                            className="ml-2 text-xl text-gray-500 bold hover:text-gray-700"
                        >
                            <AiOutlinePlus className="text-2xl" />
                        </button>
                    </div>
                    <div className="space-y-4">
                        {filteredExams.length > 0 ? (
                            filteredExams.map((exam) => (
                                <div key={exam.id} className="p-4 hover:shadow-lg transition-shadow duration-200 border border-gray-200 rounded-md">
                                    <div className="flex items-center justify-between mb-3">
                                        <div className="space-y-1">
                                            <Link 
                                                href={`/exam/${exam.id}`} 
                                                className="text-lg font-semibold hover:text-blue-600 transition-colors duration-200"
                                            >
                                                {exam.title}
                                            </Link>
                                            <p className="text-sm text-gray-600">
                                                Due: {formatDaysUntil(getDaysUntil(exam.date))}
                                            </p>
                                            <div className="flex flex-col sm:flex-row flex-wrap gap-2 mt-2">
                                                {getExamTopics(exam.id).map(topic => (
                                                    <span 
                                                        key={topic.id}
                                                        className="px-2 py-1 border border-gray-200 text-xs font-medium rounded-full flex items-center group"
                                                    >
                                                        <Link 
                                                            href={`/course/${encodeURIComponent(initialData.title)}/topic/${encodeURIComponent(topic.title)}`}
                                                            className="hover:text-blue-600 transition-colors duration-200"
                                                        >
                                                            {topic.title}
                                                        </Link>
                                                        <button 
                                                            onClick={(e) => {
                                                                e.preventDefault();
                                                                e.stopPropagation();
                                                                if (confirm(`Remove "${topic.title}" from this exam?`)) {
                                                                    removeTopicFromExam(exam.id, topic.id);
                                                                }
                                                            }}
                                                            className="opacity-0 group-hover:opacity-100 ml-1 text-red-500 hover:text-red-700 transition-opacity"
                                                            aria-label="Remove topic"
                                                        >
                                                            <RiDeleteBin5Line className="w-3 h-3" />
                                                        </button>
                                                    </span>
                                                ))}
                                                <button
                                                    onClick={() => {
                                                        setCurrentExam(exam);
                                                        setModalMode("addTopicToExam");
                                                        setIsModalOpen(true);
                                                    }}
                                                    className="px-2 py-1 bg-gray-100 text-gray-700 text-xs font-medium rounded-full flex items-center gap-1 hover:bg-gray-200"
                                                >
                                                    <AiOutlinePlus className="w-3 h-3" /> Add Topic
                                                </button>
                                            </div>
                                        </div>
                                        <div className="flex items-center gap-1.5">
                                            <button
                                                onClick={() => {
                                                    setCurrentExam(exam);
                                                    setEditExamTitle(exam.title);
                                                    setModalMode("editExam");
                                                    setIsModalOpen(true);
                                                }}
                                                className="text-gray-600 hover:text-gray-800 p-1.5 rounded-md hover:bg-gray-50 transition-colors duration-200"
                                                aria-label="Edit exam"
                                            >
                                                <MdEdit className="w-4 h-4" />
                                            </button>
                                            <button
                                                onClick={() => deleteExam(exam.id)}
                                                className="text-red-600 hover:text-red-800 p-1.5 rounded-md hover:bg-red-50 transition-colors duration-200"
                                                aria-label="Delete exam"
                                            >
                                                <RiDeleteBin5Line className="w-4 h-4" />
                                            </button>
                                        </div>
                                    </div>
                                    
                                    {/* Exam Notes listing */}
                                    {examLessons[exam.id]?.length > 0 ? (
                                        <div className="space-y-2 mt-4">
                                            {getExamTopics(exam.id).map(topic => {
                                                const topicNotes = examLessons[exam.id].filter(lesson => lesson.topic_id === topic.id);
                                                const isExpanded = expandedTopics[`${exam.id}-${topic.id}`];
                                                
                                                return topicNotes.length > 0 ? (
                                                    <div key={topic.id} className="border rounded-lg overflow-hidden">
                                                        <button
                                                            onClick={() => setExpandedTopics(prev => ({
                                                                ...prev,
                                                                [`${exam.id}-${topic.id}`]: !prev[`${exam.id}-${topic.id}`]
                                                            }))}
                                                            className="w-full flex items-center justify-between p-3 bg-gray-50 hover:bg-gray-100 transition-colors duration-200"
                                                        >
                                                            <span className="font-medium text-gray-700">{topic.title}</span>
                                                            <span className="transform transition-transform duration-200 text-gray-500">
                                                                {isExpanded ? '▼' : '▶'}
                                                            </span>
                                                        </button>
                                                        
                                                        {isExpanded && (
                                                            <div className="divide-y divide-gray-100">
                                                                {topicNotes.map((note) => (
                                                                    <div 
                                                                        key={note.id} 
                                                                        className="flex items-center justify-between p-3 bg-white hover:bg-gray-50 transition-colors duration-200"
                                                                    >
                                                                        <Link 
                                                                            href={`/course/${encodeURIComponent(initialData.title)}/topic/${encodeURIComponent(topic.title)}/notes/${note.id}`}
                                                                            className="text-sm hover:text-blue-600 transition-colors duration-200 flex-1"
                                                                        >
                                                                            {note.title}
                                                                        </Link>
                                                                        <div className="flex items-center gap-3">
                                                                            <select
                                                                                value={note.status || 0}
                                                                                onChange={(e) => updateLessonStatus(note.id, Number(e.target.value))}
                                                                                className={`text-sm px-2 py-1 rounded-md transition-colors duration-200 ${getStatusText(note.status).color} border border-gray-200 focus:ring-2 focus:ring-blue-500 focus:border-blue-500 outline-none`}
                                                                            >
                                                                                <option value={0}>Not Started</option>
                                                                                <option value={1}>In Progress</option>
                                                                                <option value={2}>Completed</option>
                                                                            </select>
                                                                            <button
                                                                                onClick={() => deleteLesson(note.id)}
                                                                                className="text-red-600 hover:text-red-800 p-1.5 rounded-md hover:bg-red-50 transition-colors duration-200"
                                                                                aria-label="Delete note"
                                                                            >
                                                                                <RiDeleteBin5Line className="w-2 h-2" />
                                                                            </button>
                                                                        </div>
                                                                    </div>
                                                                ))}
                                                            </div>
                                                        )}
                                                    </div>
                                                ) : null;
                                            })}
                                        </div>
                                    ) : (
                                        <p className="text-sm text-gray-500 italic mt-2">No notes available</p>
                                    )}
                                    <div className="flex justify-end mt-2">
                                        <button 
                                            onClick={() => {
                                                setNewNoteData({ ...newNoteData, exam_id: exam.id });
                                                setModalMode("addNote");
                                                setIsModalOpen(true);
                                            }}
                                            className="inline-flex items-center gap-1 text-sm text-blue-600 hover:text-blue-800 transition-colors duration-200"
                                        >
                                            <MdNoteAdd className="w-4 h-4"/>
                                            Add Note
                                        </button>
                                    </div>
                                </div>
                            ))
                        ) : (
                            <div className="text-center py-8 bg-gray-50 rounded-lg">
                                <p className="text-gray-500">No exams found for this course.</p>
                            </div>
                        )}
                    </div>
                </div>

                <div className="w-full md:w-1/2">
                    {/* assignments List */}
                    <div className="flex items-center mb-2">
                        <h2 className="text-2xl font-bold">Assignments</h2>
                        <button
                            onClick={() => openModal("addAssignment")}
                            className="ml-2 text-xl text-gray-500 bold hover:text-gray-700"
                        >
                            <AiOutlinePlus className="text-2xl" />
                        </button>
                    </div>
                    <div className="space-y-4">
                        {filteredAssignments.length > 0 ? (
                            filteredAssignments.map((assignment) => (
                                <div key={assignment.id} className="p-4 hover:shadow-lg transition-shadow duration-200 border border-gray-200 rounded-md">
                                    <div className="flex items-center justify-between">
                                        <Link href={`/assignment/${assignment.id}`} className="text-lg font-semibold hover:text-blue-600">
                                            {assignment.title}
                                        </Link>
                                        <div className="flex items-center gap-4">
                                            <select
                                                value={assignment.status || 0}
                                                onChange={(e) => updateAssignmentStatus(assignment.id, Number(e.target.value))}
                                                className={`text-sm p-2 rounded ${getStatusText(assignment.status).color}`}
                                            >
                                                <option value={0}>Not Started</option>
                                                <option value={1}>In Progress</option>
                                                <option value={2}>Completed</option>
                                            </select>

                                            <p className="text-sm text-gray-600">
                                                {formatDaysUntil(getDaysUntil(assignment.date))}
                                            </p>
                                            
                                            <button
                                                onClick={() => deleteAssignment(assignment.id)}
                                                className="text-red-600 hover:text-red-800 p-1.5 rounded-md hover:bg-red-50 transition-colors duration-200"
                                                aria-label="Delete assignment"
                                            >
                                                <RiDeleteBin5Line className="w-4 h-4" />
                                            </button>
                                        </div>
                                    </div>
                                </div>
                            ))
                        ) : (
                            <div className="text-center py-8 bg-gray-50 rounded-lg">
                                <p className="text-gray-500">No assignments found for this course.</p>
                            </div>
                        )}
                    </div>
                </div>
            </div>

            {/* Modal for Topic/Exam/Assignment CRUD */}
            {isModalOpen && (
                <div className="fixed inset-0 bg-black bg-opacity-50 flex justify-center items-center">
                    <div className="bg-white p-6 rounded-lg">
                        <h2 className="text-xl font-bold mb-4">
                            {modalMode === "add"
                                ? "Add New Topic"
                                : modalMode === "edit"
                                    ? "Edit Topic"
                                    : modalMode === "delete"
                                        ? "Delete Topic"
                                        : modalMode === "addExam"
                                            ? "Add New Exam"
                                            : modalMode === "editExam"
                                                ? "Edit Exam"
                                                : modalMode === "addNote"
                                                    ? "Add New Note"
                                                    : "Add New Assignment"}
                        </h2>
                        <form onSubmit={handleSubmit}>
                            {modalMode === "addExam" && (
                                <>
                                    {topics.length === 0 ? (
                                        <p className="text-red-500 mb-4">Please add a topic first before creating an exam.</p>
                                    ) : (
                                        <>
                                            <input
                                                type="text"
                                                value={newExamData.title}
                                                onChange={(e) => setNewExamData({...newExamData, title: e.target.value})}
                                                className="w-full p-2 border rounded mb-4"
                                                placeholder="Exam title"
                                                required
                                            />
                                            <input
                                                type="date"
                                                value={newExamData.date}
                                                onChange={(e) => setNewExamData({...newExamData, date: e.target.value})}
                                                className="w-full p-2 border rounded mb-4"
                                                required
                                            />
                                            <div className="mb-4">
                                                <label className="block text-sm font-medium text-gray-700 mb-2">Select Topics</label>
                                                <div className="max-h-40 overflow-y-auto border rounded p-2">
                                                    {topics.map(topic => (
                                                        <div key={topic.id} className="flex items-center mb-2">
                                                            <input
                                                                type="checkbox"
                                                                id={`topic-${topic.id}`}
                                                                value={topic.id}
                                                                checked={newExamData.topic_ids.includes(topic.id)}
                                                                onChange={(e) => {
                                                                    const topicId = topic.id;
                                                                    setNewExamData(prev => ({
                                                                        ...prev,
                                                                        topic_ids: e.target.checked
                                                                            ? [...prev.topic_ids, topicId]
                                                                            : prev.topic_ids.filter(id => id !== topicId)
                                                                    }));
                                                                }}
                                                                className="h-4 w-4 text-blue-600 focus:ring-blue-500 border-gray-300 rounded"
                                                            />
                                                            <label htmlFor={`topic-${topic.id}`} className="ml-2 block text-sm text-gray-900">
                                                                {topic.title}
                                                            </label>
                                                        </div>
                                                    ))}
                                                </div>
                                            </div>
                                        </>
                                    )}
                                </>
                            )}
                            {modalMode === "editExam" && (
                                <>
                                    <input
                                        type="text"
                                        value={editExamTitle}
                                        onChange={(e) => setEditExamTitle(e.target.value)}
                                        className="w-full p-2 border rounded mb-4"
                                        placeholder="Exam title"
                                        required
                                    />
                                </>
                            )}
                            {(modalMode === "add" || modalMode === "edit") && (
                                <input
                                    type="text"
                                    value={newTopicTitle}
                                    onChange={(e) => setNewTopicTitle(e.target.value)}
                                    className="w-full p-2 border rounded mb-4"
                                    placeholder="Topic title"
                                    required
                                />
                            )}
                            {modalMode === "addAssignment" && (
                                <>
                                    {topics.length === 0 ? (
                                        <p className="text-red-500 mb-4">Please add a topic first before creating an assignment.</p>
                                    ) : (
                                        <>
                                            <input
                                                type="text"
                                                value={newAssignmentData.title}
                                                onChange={(e) => setNewAssignmentData({...newAssignmentData, title: e.target.value})}
                                                className="w-full p-2 border rounded mb-4"
                                                placeholder="Assignment title"
                                                required
                                            />
                                            <input
                                                type="date"
                                                value={newAssignmentData.date}
                                                onChange={(e) => setNewAssignmentData({...newAssignmentData, date: e.target.value})}
                                                className="w-full p-2 border rounded mb-4"
                                                required
                                            />
                                            <select
                                                value={newAssignmentData.topic_id}
                                                onChange={(e) => setNewAssignmentData({...newAssignmentData, topic_id: e.target.value})}
                                                className="w-full p-2 border rounded mb-4"
                                                required
                                            >
                                                <option value="">Select a topic</option>
                                                {topics.map(topic => (
                                                    <option key={topic.id} value={topic.id}>{topic.title}</option>
                                                ))}
                                            </select>
                                        </>
                                    )}
                                </>
                            )}
                            {modalMode === "delete" && (
                                <p>Are you sure you want to delete this topic?</p>
                            )}
                            {modalMode === "addNote" && (
                                <>
                                    <input
                                        type="text"
                                        value={newNoteData.title}
                                        onChange={(e) => setNewNoteData({...newNoteData, title: e.target.value})}
                                        className="w-full p-2 border rounded mb-4"
                                        placeholder="Lesson title"
                                        required
                                    />
                                    <select
                                        value={newNoteData.topic_id}
                                        onChange={(e) => setNewNoteData({...newNoteData, topic_id: e.target.value})}
                                        className="w-full p-2 border rounded mb-4"
                                        required
                                    >
                                        <option value="">Select a topic</option>
                                        {topics.map(topic => (
                                            <option key={topic.id} value={topic.id}>{topic.title}</option>
                                        ))}
                                    </select>
                                </>
                            )}
                            {modalMode === "addTopicToExam" && (
                                <div className="mb-4">
                                    <label className="block text-sm font-medium text-gray-700 mb-2">
                                        Select Topic to Add to {currentExam?.title}
                                    </label>
                                    <select
                                        value={selectedTopicForExam}
                                        onChange={(e) => setSelectedTopicForExam(e.target.value)}
                                        className="w-full p-2 border rounded mb-4 focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                                        required
                                    >
                                        <option value="">Select a topic</option>
                                        {topics
                                            .filter(topic => !getExamTopics(currentExam?.id).some(t => t.id === topic.id))
                                            .map(topic => (
                                                <option key={topic.id} value={topic.id}>
                                                    {topic.title}
                                                </option>
                                            ))
                                        }
                                    </select>
                                </div>
                            )}
                            <div className="flex justify-end gap-2">
                                <button
                                    type="button"
                                    onClick={closeModal}
                                    className="px-4 py-2 bg-gray-200 rounded"
                                >
                                    Cancel
                                </button>
                                <button
                                    type="submit"
                                    className={`px-4 py-2 rounded text-white ${
                                        modalMode === "delete" ? "bg-red-500 hover:bg-red-600" : "bg-blue-500 hover:bg-blue-600"
                                    } ${((modalMode === 'addExam' || modalMode === 'addAssignment') && topics.length === 0) ? 'bg-gray-400 cursor-not-allowed hover:bg-gray-400' : ''}`}
                                    disabled={
                                        (modalMode === 'addExam' || modalMode === 'addAssignment') && topics.length === 0
                                    }
                                >
                                    {modalMode === "add" ? "Add" : 
                                     modalMode === "edit" || modalMode === "editExam" ? "Save" : 
                                     modalMode === "delete" ? "Delete" :
                                     modalMode === "addTopicToExam" ? "Add Topic" :
                                     "Add"}
                                </button>
                            </div>
                        </form>
                    </div>
                </div>
            )}

            {/* Delete Confirmation Modal */}
            {showDeleteConfirmation && (
                <div className="fixed inset-0 flex items-center justify-center bg-black bg-opacity-50 z-50 backdrop-blur-sm">
                    <div className="bg-white p-6 rounded-lg shadow-lg w-96">
                        <h3 className="text-xl font-semibold mb-4">Confirm Deletion</h3>
                        <p className="mb-6">
                            Are you sure you want to delete this {deleteType}? This action cannot be undone.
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
        </div>
    );
} 