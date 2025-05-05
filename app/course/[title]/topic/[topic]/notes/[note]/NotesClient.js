"use client";
import { useState, useCallback, useRef, useEffect } from "react";
import { v4 as uuidv4 } from 'uuid';
import dynamic from 'next/dynamic';
import { supabase } from "../../../../../../utils/supabase/client";
import { addXP, XP_ACTIONS } from "../../../../../../utils/xpTracker";
import { 
    MdTitle, 
    MdFormatListBulleted, 
    MdCode, 
    MdImage, 
    MdLink,
    MdDragIndicator,
    MdFormatListNumbered,
    MdFormatQuote,
    MdOutlineTableChart,
    MdInfo,
    MdHorizontalRule,
    MdVideoLibrary,
    MdTextFields,
    MdKeyboardArrowRight,
    MdEdit,
    MdShare,
    MdFileDownload,
    MdPictureAsPdf,
    MdImage as MdImageIcon,
    MdCode as MdMarkdown,
    MdArticle,
    MdFunctions,
    MdArrowDropDown,
    MdOutlineFileUpload,
    MdMoreVert,
    MdContentCopy,
    MdOutlineLibraryBooks,
    MdOutlineAI, // Added for AI generation icon
    MdOutlineLightbulb,
    MdClose,
    MdDelete,
    MdAutorenew,
    MdCheckCircle,
} from 'react-icons/md';
import Link from 'next/link';
import BlockRenderer from './BlockRenderer';
import DrawingLayer from './components/DrawingLayer';
import { isValidImageUrl } from '../../../../../../utils/imageUtils';
import { useDrag } from '../../../../../../contexts/DragContext';
import MindMap from './components/MindMap';
import NoteFooter from './components/NoteFooter';
import LoadingCard from '../../../../../../components/LoadingCard';
import {  RiMindMap,
    MdNotes,
    FaArrowLeftLong} from '../../../../../../config/icons';
import ShareNoteDialog from '../../../../../../components/ShareNoteDialog';
import { useUser } from '../../../../../../contexts/UserContext';
import { useCollaboration } from '../../../../../../contexts/CollaborationContext';
import { jsPDF } from 'jspdf';
import html2canvas from 'html2canvas';
import { toast } from 'react-hot-toast';
import NoteHeader from './components/NoteHeader';

// Add this import for custom resizer styles
import './resizer.css';

// Dynamically import CodeMirror
const CodeMirror = dynamic(
    () => import('@uiw/react-codemirror').then(mod => mod.default),
    { ssr: false }
);


const BLOCK_TYPES = {
    TEXT: 'text',       
    HEADING: 'heading',
    BULLET_LIST: 'bullet-list',
    NUMBERED_LIST: 'numbered-list',
    CHECKLIST: 'checklist',
    CODE: 'code',
    IMAGE: 'image',
    LINK: 'link',
    QUOTE: 'quote',
    TABLE: 'table',
    CALLOUT: 'callout',
    DIVIDER: 'divider',
    TOGGLE: 'toggle',
    EMBED: 'embed',
    MATH: 'math',
    LESSON_LINK: 'lesson-link'
};

const BLOCK_OPTIONS = [
    { type: 'text', icon: MdTextFields, label: 'Text' },
    { type: 'heading', icon: MdTitle, label: 'Heading 1' },
    { type: 'heading', icon: MdTitle, label: 'Heading 2', properties: { level: 'h2' } },
    { type: 'heading', icon: MdTitle, label: 'Heading 3', properties: { level: 'h3' } },
    { type: 'toggle', icon: MdKeyboardArrowRight, label: 'Toggle List' },
    { type: 'bullet-list', icon: MdFormatListBulleted, label: 'Bullet List' },
    { type: 'numbered-list', icon: MdFormatListNumbered, label: 'Numbered List' },
    { type: 'checklist', icon: MdFormatListBulleted, label: 'Checklist' },
    { type: 'quote', icon: MdFormatQuote, label: 'Quote' },
    { type: 'code', icon: MdCode, label: 'Code' },
    { type: 'table', icon: MdOutlineTableChart , label: 'Table' },
    { type: 'callout', icon: MdInfo, label: 'Callout' },
    { type: 'divider', icon: MdHorizontalRule, label: 'Divider' },
    { type: 'image', icon: MdImage, label: 'Image' },
    { type: 'embed', icon: MdVideoLibrary, label: 'Embed' },
    { type: 'math', icon: MdFunctions, label: 'Math' },
    { type: 'lesson-link', icon: MdOutlineLibraryBooks, label: 'Lesson Link' },
    { type: 'link', icon: MdLink, label: 'Bookmark' },
];

// Add a utility function to check if a string is a valid URL
const isValidUrl = (string) => {
    try {
        new URL(string);
        return true;
    } catch (_) {
        return false;
    }
};



export default function NotesClient({ initialData }) {
    
    const [blocks, setBlocks] = useState(() => {
        // Ensure content is properly parsed if it's a string
        if (typeof initialData.content === 'string') {
            try {
                return JSON.parse(initialData.content);
            } catch (e) {
                console.error('Error parsing content in NotesClient:', e);
                return [];
            }
        }
        return initialData.content;
    });
    
    // Debug log for initialData
    useEffect(() => {
        console.log('NotesClient initialData:', initialData);
    }, []); // Empty dependency array ensures this runs only once on mount
    
    const [showBlockMenu, setShowBlockMenu] = useState(false);
    const [menuPosition, setMenuPosition] = useState({ x: 0, y: 0 });
    const [title, setTitle] = useState(initialData.title);
    const [isDrawingMode, setIsDrawingMode] = useState(false);
    const [pendingImageUrl, setPendingImageUrl] = useState(null);
    const [pasteIndex, setPasteIndex] = useState(null);
    const [isNoteLoaded, setIsNoteLoaded] = useState(true);
    const { 
        draggedBlock, 
        setDropTarget, 
        setDropPosition, 
        dropTarget,
        selectedBlocks,
        setSelectedBlocks,
        isSelectionMode,
        setIsSelectionMode,
        selectionStart,
        setSelectionStart,
        selectionBox,
        setSelectionBox
    } = useDrag();
    const [showMindMap, setShowMindMap] = useState(true);
    const [isSmallScreen, setIsSmallScreen] = useState(false);
    const mindMapRef = useRef(null);
    const [showShareDialog, setShowShareDialog] = useState(false);
    const [shareUrl, setShareUrl] = useState('');
    const [isSharing, setIsSharing] = useState(false);
    const { 
        trackBlockFocus, 
        isCollaborationEnabled, 
        trackContentChange, 
        blockContents, 
        canEdit: collaborationCanEdit 
    } = useCollaboration();
    const titleInputRef = useRef(null);
    const noteContainerRef = useRef(null);
    const { user } = useUser();
    const [permissions, setPermissions] = useState(null);
    const [canEdit, setCanEdit] = useState(true);
    const [showExportMenu, setShowExportMenu] = useState(false);
    const [isExporting, setIsExporting] = useState(false);
    const exportButtonRef = useRef(null);
    const exportContainerRef = useRef(null);
    const [exportPreviewData, setExportPreviewData] = useState(null);
    const [showExportPreview, setShowExportPreview] = useState(false);
    const mouseDownPosRef = useRef(null);
    
    // Add state for resizable panels
    const [notePanelWidth, setNotePanelWidth] = useState(50); // Default to 50% for server-side rendering
    const [isResizing, setIsResizing] = useState(false);
    const resizerRef = useRef(null);

    // Load saved width from localStorage after initial render
    useEffect(() => {
        // Only run in the browser, not during SSR
        if (typeof window !== 'undefined') {
            const savedWidth = localStorage.getItem('notePanelWidth');
            if (savedWidth) {
                setNotePanelWidth(parseInt(savedWidth));
            }
        }
    }, []);

    // Add resizer tooltip state
    const [showResizerTooltip, setShowResizerTooltip] = useState(false);
    const [tooltipPosition, setTooltipPosition] = useState({ x: 0, y: 0 });

    // Add state for maximized panels
    const [maximizedPanel, setMaximizedPanel] = useState(null); // 'notes' or 'mindmap' or null

    // Handler for mouse enter on resizer
    const handleResizerMouseEnter = () => {
        setShowResizerTooltip(true);
    };

    // Handler for mouse leave on resizer
    const handleResizerMouseLeave = () => {
        if (!isResizing) {
            setShowResizerTooltip(false);
        }
    };

    // Handler for mouse move on resizer
    const handleResizerMouseMove = (e) => {
        setTooltipPosition({ x: e.clientX, y: e.clientY });
    };

    // Update tooltip visibility when resizing starts/ends
    useEffect(() => {
        if (isResizing) {
            setShowResizerTooltip(true);
        } else {
            setShowResizerTooltip(false);
        }
    }, [isResizing]);

    // Fetch permissions when component mounts
    useEffect(() => {
        if (!initialData.lessonId) return;
        
        const fetchPermissions = async () => {
            const { data, error } = await supabase
                .from('lessons')
                .select('uid, permissions')
                .eq('id', initialData.lessonId)
                .single();
                
            if (error) {
                console.error('Error fetching note permissions:', error);
                return;
            }
            
            setPermissions(data.permissions || {});
            
            // Check if user is owner or has edit permission
            const isOwner = data.uid === user?.id;
            const userPermission = data.permissions?.[user?.id] || 'view';
            setCanEdit(isOwner || userPermission === 'edit');
        };
        
        fetchPermissions();
    }, [initialData.lessonId, user?.id]);

    const createDefaultBlock = () => ({
        id: uuidv4(),
        type: BLOCK_TYPES.TEXT,
        content: '',
        properties: {}
    });

    const saveNote = async (updatedBlocks) => {
        if (!initialData || !initialData.id) {
            console.error("Cannot save note: initialData or initialData.id is missing", initialData);
            return;
        }

        try {
            console.log("Saving note with ID:", initialData.id);
            
            // Update the note in the lessons table
            const { error: notesError } = await supabase
                .from('lessons')
                .update({ 
                    content: JSON.stringify(updatedBlocks || blocks),
                    updated_at: new Date().toISOString()
                })
                .eq('id', initialData.id);

            if (notesError) {
                console.error("Error saving note:", notesError);
                throw notesError;
            } else {
                console.log("Note saved successfully");
            }
            
            // If this note is associated with a parent lesson (different from the note itself)
            if (initialData.lessonId && initialData.lessonId !== initialData.id) {
                const { error: lessonError } = await supabase
                    .from('lessons')
                    .update({ 
                        updated_at: new Date().toISOString()
                    })
                    .eq('id', initialData.lessonId);
                    
                if (lessonError) {
                    console.error("Error updating lesson with note info:", lessonError);
                }
            }
            
            // If this is a new note (created in this session), award XP
            // Check for isNew flag or if the blocks are very few (indicating a new note)
            const isNewNote = initialData.isNew || 
                              (updatedBlocks?.length <= 2 && !initialData.xpAwarded);
            
            console.log('Saving note:', { 
                noteId: initialData.id, 
                isNew: initialData.isNew, 
                xpAwarded: initialData.xpAwarded,
                isNewNote
            });
            
            if (isNewNote && (!initialData.xpAwarded)) {
                console.log('This appears to be a new note, awarding XP');
                
                // Get the user ID
                const { data: { user } } = await supabase.auth.getUser();
                if (user?.id) {
                    console.log(`Awarding XP to user ${user.id} for creating note ${initialData.id}`);
                    
                    try {
                        await addXP(user.id, 'CREATE_NOTE', { noteId: initialData.id });
                        console.log('XP awarded successfully for new note');
                        
                        // Mark this note as having awarded XP to prevent duplicate awards
                        initialData.xpAwarded = true;
                    } catch (xpError) {
                        console.error('Error awarding XP for note creation:', xpError);
                    }
                } else {
                    console.log('No user ID available, cannot award XP');
                }
            } else {
                console.log('Not a new note or XP already awarded, skipping XP award');
            }
        } catch (err) {
            console.error("Error saving note:", err);
        }
    };

    const fetchLessons = async () => {
        try {
            // Extract the course title from the URL path instead of router.query
            const pathname = window.location.pathname;
            const pathSegments = pathname.split('/');
            // The URL format is /course/[title]/topic/[topic]/notes/[note]
            // So the course title is at index 2
            let courseTitle = pathSegments[2];
            
            if (!courseTitle) {
                console.error("Cannot fetch lessons: courseTitle is missing");
                return [];
            }
            
            // Decode the course title correctly
            courseTitle = decodeURIComponent(courseTitle);
            console.log("Fetching lessons for course:", courseTitle);

            // Fetch the course ID first using ILIKE for case-insensitive matching
            const { data: courseData, error: courseError } = await supabase
                .from("courses")
                .select("id")
                .ilike("title", courseTitle)
                .single();

            if (courseError || !courseData) {
                console.error("Error fetching course:", courseError);
                
                // Try a more flexible search if exact match fails
                const { data: flexCourseData, error: flexError } = await supabase
                    .from("courses")
                    .select("id, title")
                    .limit(5);
                
                if (!flexError && flexCourseData?.length > 0) {
                    console.log("Available courses:", flexCourseData.map(c => c.title));
                }
                
                return [];
            }

            // Now fetch all topics and lessons for this course
            const { data: topicsData, error: topicsError } = await supabase
                .from("topics")
                .select(`
                    id, 
                    title,
                    lessons (
                        id,
                        title,
                        topic_id
                    )
                `)
                .eq("course_id", courseData.id);

            if (topicsError) {
                console.error("Error fetching topics:", topicsError);
                return [];
            }

            // Flatten the structure to get all lessons with their topic info
            const allLessons = topicsData.flatMap(topic => 
                topic.lessons.map(lesson => ({
                    id: lesson.id,
                    title: lesson.title,
                    topicId: topic.id,
                    topicTitle: topic.title
                }))
            );

            console.log(`Found ${allLessons.length} lessons for course: ${courseTitle}`);
            return allLessons;
        } catch (error) {
            console.error("Error in fetchLessons:", error);
            return [];
        }
    };

    const handleBlockChange = (id, content, properties = {}) => {
        if (!canEdit) return;
        
        const updatedBlocks = blocks.map(block => 
            block.id === id ? { ...block, content, properties } : block
        );
        setBlocks(updatedBlocks);
        saveNote(updatedBlocks);

        // Track content change for collaboration
        if (isCollaborationEnabled && canEdit) {
            trackContentChange(id, content);
        }
    };

    const addBlock = (type, index) => {
        const newBlock = {
            id: uuidv4(),
            type,
            content: '',
            properties: {}
        };
        const updatedBlocks = [
            ...blocks.slice(0, index + 1),
            newBlock,
            ...blocks.slice(index + 1)
        ];
        setBlocks(updatedBlocks);
        saveNote(updatedBlocks);
        setShowBlockMenu(false);
    };

    const removeBlock = async (index) => {
        const removedBlock = blocks[index];

        if (
            removedBlock.type === 'image' &&
            removedBlock.content &&
            removedBlock.content.includes('storage/v1/object/public/screenshot/')
        ) {
            try {
                const parts = removedBlock.content.split('storage/v1/object/public/screenshot/');
                if (parts.length > 1) {
                    const filePath = decodeURIComponent(parts[1].split('?')[0]);
                    const { error } = await supabase.storage
                        .from('screenshot')
                        .remove([filePath]);
                    if (error) {
                        console.error("Error deleting screenshot from Supabase:", error.message);
                    }
                }
            } catch (error) {
                console.error("Error processing file deletion:", error);
            }
        }

        const updatedBlocks = blocks.length === 1 
            ? [createDefaultBlock()]
            : blocks.filter((_, i) => i !== index);
        
        setBlocks(updatedBlocks);
        saveNote(updatedBlocks);
    };

    const handleDragEnd = (result) => {
        if (!result.destination) return;

        const items = Array.from(blocks);
        const [reorderedItem] = items.splice(result.source.index, 1);
        items.splice(result.destination.index, 0, {
            ...reorderedItem,
            id: String(reorderedItem.id)
        });

        setBlocks(items);
        saveNote(items);
    };

    const handleEnterPress = (index) => {
        const currentBlock = blocks[index];

        if (['bullet-list', 'numbered-list', 'checklist'].includes(currentBlock.type) &&
            currentBlock.content.trim() === '') {
            if (index === blocks.length - 1) {
                const updatedBlocks = blocks.filter((_, i) => i !== index);
                updatedBlocks.push({
                    ...createDefaultBlock(),
                    type: currentBlock.type,
                    properties: { ...currentBlock.properties }
                });
                setBlocks(updatedBlocks);
                saveNote(updatedBlocks);
                return;
            }
        }

        const newBlock = {
            ...createDefaultBlock(),
            ...((['bullet-list', 'numbered-list', 'checklist'].includes(currentBlock.type)) && {
                type: currentBlock.type,
                properties: {
                    ...currentBlock.properties,
                    indent: currentBlock.properties?.indent || 0
                }
            })
        };

        const updatedBlocks = [
            ...blocks.slice(0, index + 1),
            newBlock,
            ...blocks.slice(index + 1)
        ];
        setBlocks(updatedBlocks);
        saveNote(updatedBlocks);
    };

    const handleBackspacePress = (index) => {
        const currentBlock = blocks[index];
        const isListType = ['bullet-list', 'numbered-list', 'checklist'].includes(currentBlock.type);

        if (isListType && currentBlock.properties?.indent > 0) {
            const newProperties = {
                ...currentBlock.properties,
                indent: currentBlock.properties.indent - 1
            };
            handleBlockChange(currentBlock.id, currentBlock.content, newProperties);
            return;
        }

        if (isListType && currentBlock.content.trim() === '') {
            const updatedBlocks = blocks.filter((_, i) => i !== index);
            if (index === blocks.length - 1 && updatedBlocks.length === 0) {
                updatedBlocks.push(createDefaultBlock());
            }
            setBlocks(updatedBlocks);
            saveNote(updatedBlocks);
            setTimeout(() => {
                const newLastIndex = updatedBlocks.length - 1;
                const lastBlock = document.querySelector(`[data-block-index="${newLastIndex}"]`);
                if (lastBlock) {
                    const input = lastBlock.querySelector('input[type="text"], textarea');
                    if (input) {
                        input.focus();
                        if (input.setSelectionRange) {
                            const length = input.value.length;
                            input.setSelectionRange(length, length);
                        }
                    }
                }
            }, 0);
            return;
        }

        if (currentBlock.content === '' && blocks.length > 1) {
            const updatedBlocks = blocks.filter((_, i) => i !== index);
            setBlocks(updatedBlocks);
            saveNote(updatedBlocks);
            setTimeout(() => {
                const newLastIndex = updatedBlocks.length - 1;
                const lastBlock = document.querySelector(`[data-block-index="${newLastIndex}"]`);
                if (lastBlock) {
                    const input = lastBlock.querySelector('input[type="text"], textarea');
                    if (input) {
                        input.focus();
                        if (input.setSelectionRange) {
                            const length = input.value.length;
                            input.setSelectionRange(length, length);
                        }
                    }
                }
            }, 0);
        }
    };

    const handleSlashCommand = (index) => {
        console.log('Slash command triggered at index:', index);
    };

    const transformBlock = (index, newType, properties = {}) => {
        const updatedBlocks = blocks.map((block, i) => {
            if (i === index) {
                // Extract content from properties if it exists
                const { content, ...otherProperties } = properties;
                return {
                    ...block,
                    type: newType,
                    // Update content if it's provided in properties
                    content: content !== undefined ? content : block.content,
                    properties: otherProperties
                };
            }
            return block;
        });
        setBlocks(updatedBlocks);
        saveNote(updatedBlocks);

        if (newType === 'divider' && index === blocks.length - 1) {
            const newBlock = createDefaultBlock();
            const blocksWithNew = [...updatedBlocks, newBlock];
            setBlocks(blocksWithNew);
            saveNote(blocksWithNew);
        }
    };

    const focusNextBlock = (currentIndex) => {
        setTimeout(() => {
            const nextBlock = document.querySelector(`[data-block-index="${currentIndex + 1}"]`);
            if (nextBlock) {
                const input = nextBlock.querySelector('input[type="text"], textarea');
                if (input) {
                    const length = input.value.length;
                    input.focus();
                    if (input.type !== 'checkbox' && input.setSelectionRange) {
                        input.setSelectionRange(length, length);
                    }
                }
            } else {
                const newBlock = createDefaultBlock();
                const updatedBlocks = [...blocks, newBlock];
                setBlocks(updatedBlocks);
                saveNote(updatedBlocks);
                
                setTimeout(() => {
                    const newBlockElement = document.querySelector(`[data-block-index="${blocks.length}"]`);
                    if (newBlockElement) {
                        const input = newBlockElement.querySelector('input[type="text"], textarea');
                        if (input) {
                            const length = input.value.length;
                            input.focus();
                            if (input.type !== 'checkbox' && input.setSelectionRange) {
                                input.setSelectionRange(length, length);
                            }
                        }
                    }
                }, 0);
            }
        }, 0);
    };

    const focusPreviousBlock = (currentIndex) => {
        if (currentIndex === 0) return;
        
        setTimeout(() => {
            const previousBlock = document.querySelector(`[data-block-index="${currentIndex - 1}"]`);
            if (previousBlock) {
                const input = previousBlock.querySelector('input[type="text"], textarea');
                if (input) {
                    const length = input.value.length;
                    input.focus();
                    if (input.type !== 'checkbox' && input.setSelectionRange) {
                        input.setSelectionRange(length, length);
                    }
                }
            }
        }, 0);
    };

    // Selection mouse events
    const handleMouseDown = (e) => {
        // Only handle if clicking the container directly (not on a specific element)
        // This allows clicks in the area outside the max-w-3xl container
        if (e.target !== noteContainerRef.current && 
            !e.target.classList?.contains('note-bottom-area') &&
            // Allow selection from the full width
            e.target.className.indexOf('flex-1 overflow-y-auto p-4 relative') === -1) {
            return;
        }
        
        // Ignore if right-click
        if (e.button !== 0) return;
        
        // Keep track of where the mouse down event started
        const mouseDownPos = {
            x: e.clientX,
            y: e.clientY,
            time: Date.now()
        };
        // Store this in a ref so it can be accessed by click handler
        mouseDownPosRef.current = mouseDownPos;
        
        // Start selection box - DON'T clear existing selection if modifier keys are pressed
        if (!e.shiftKey && !e.ctrlKey && !e.metaKey) {
            // We'll delay clearing the selection until we know if this is a click or drag
            // Don't clear immediately: setSelectedBlocks([]);
        }
        
        const containerRect = noteContainerRef.current.getBoundingClientRect();
        const startX = e.clientX - containerRect.left;
        const startY = e.clientY - containerRect.top;
        
        setSelectionStart({ x: startX, y: startY });
        setSelectionBox({ 
            left: startX, 
            top: startY, 
            width: 0, 
            height: 0 
        });
        setIsSelectionMode(true);
    };

    const handleMouseMove = (e) => {
        if (!isSelectionMode || !selectionStart) return;
        
        const containerRect = noteContainerRef.current.getBoundingClientRect();
        const currentX = e.clientX - containerRect.left;
        const currentY = e.clientY - containerRect.top;
        
        // Calculate the selection box dimensions
        const left = Math.min(selectionStart.x, currentX);
        const top = Math.min(selectionStart.y, currentY);
        const width = Math.abs(currentX - selectionStart.x);
        const height = Math.abs(currentY - selectionStart.y);
        
        // If the mouse has moved enough to consider it a drag (not just a click)
        const isDragging = width > 5 || height > 5;
        
        if (isDragging) {
            // Only clear previous selection if we're not using modifier keys
            // and this is the first significant mouse movement (real drag operation)
            if (!e.shiftKey && !e.ctrlKey && !e.metaKey && width <= 10 && height <= 10) {
                setSelectedBlocks([]);
            }
        }
        
        setSelectionBox({ left, top, width, height });
        
        // Find blocks that intersect with the selection box
        const blockElements = noteContainerRef.current.querySelectorAll('[data-block-index]');
        const newSelectedBlocks = [];
        
        blockElements.forEach(blockEl => {
            const blockRect = blockEl.getBoundingClientRect();
            const blockIndex = parseInt(blockEl.getAttribute('data-block-index'), 10);
            
            // Check if block intersects with selection box
            const blockLeft = blockRect.left - containerRect.left;
            const blockTop = blockRect.top - containerRect.top;
            const blockRight = blockLeft + blockRect.width;
            const blockBottom = blockTop + blockRect.height;
            
            // Check intersection
            if (
                blockRight >= left && 
                blockLeft <= left + width && 
                blockBottom >= top && 
                blockTop <= top + height
            ) {
                // Add block to selection if not already selected
                if (!newSelectedBlocks.includes(blockIndex)) {
                    newSelectedBlocks.push(blockIndex);
                }
            }
        });
        
        // Update selection based on modifier keys
        if (e.shiftKey || e.ctrlKey || e.metaKey) {
            // Add to existing selection with modifier keys
            setSelectedBlocks(prev => {
                const combined = [...prev, ...newSelectedBlocks];
                return [...new Set(combined)]; // Remove duplicates
            });
        } else {
            // Replace selection otherwise
            setSelectedBlocks(newSelectedBlocks);
        }
    };

    const handleMouseUp = () => {
        // Only end the selection box drawing mode but keep blocks selected
        setIsSelectionMode(false);
        setSelectionStart(null);
        // Do NOT clear selectedBlocks here - they should remain selected
    };

    // Handle Shift and Ctrl selection
    const handleBlockClick = (e, index) => {
        // Don't handle selection if we're in other interactive elements
        if (e.target.tagName === 'INPUT' || 
            e.target.tagName === 'TEXTAREA' ||
            e.target.tagName === 'BUTTON' ||
            e.target.closest('.input-container')) {
            return;
        }
      
        // Prevent default to stop any text selection
        e.preventDefault();
        
        if (!e.shiftKey && !e.ctrlKey && !e.metaKey) {
            setSelectedBlocks([index]);
            return;
        }
        
        if (e.ctrlKey || e.metaKey) {
            // Toggle selection of clicked block
            if (selectedBlocks.includes(index)) {
                setSelectedBlocks(selectedBlocks.filter(i => i !== index));
            } else {
                setSelectedBlocks([...selectedBlocks, index]);
            }
        } else if (e.shiftKey && selectedBlocks.length > 0) {
            // Select range from last selected block to current block
            const lastSelected = selectedBlocks[selectedBlocks.length - 1];
            const start = Math.min(lastSelected, index);
            const end = Math.max(lastSelected, index);
            const rangeSelection = Array.from(
                { length: end - start + 1 },
                (_, i) => start + i
            );
            
            // Append to existing selection if ctrl is also pressed, otherwise replace
            if (e.ctrlKey || e.metaKey) {
                setSelectedBlocks([...new Set([...selectedBlocks, ...rangeSelection])]);
            } else {
                setSelectedBlocks([...new Set(rangeSelection)]);
            }
        }
    };

    // Handle container click - update to not clear selection when clicking on selected blocks
    const handleContainerClick = (e) => {
        // If we're in selection mode, don't handle as a regular click
        if (isSelectionMode) return;
        
        // Check if this was a drag (by comparing with mousedown position)
        const mouseDownPos = mouseDownPosRef.current;
        if (mouseDownPos) {
            const deltaX = Math.abs(e.clientX - mouseDownPos.x);
            const deltaY = Math.abs(e.clientY - mouseDownPos.y);
            const deltaTime = Date.now() - mouseDownPos.time;
            
            // If this was a drag or too much time passed, don't treat as a clear-selection click
            if (deltaX > 5 || deltaY > 5 || deltaTime > 300) {
                // Reset the ref
                mouseDownPosRef.current = null;
                return;
            }
        }

        // If it's a direct click on the container (not a child element) or on the note-bottom-area
        // This ensures we only clear selection when clicking on the empty areas
        if (e.target === noteContainerRef.current || 
            e.target.classList?.contains('flex-1') || 
            (e.target.classList && e.target.classList.contains('note-bottom-area'))) {
            
            // Clear selection if click on empty area (unless modifier keys pressed)
            if (!e.shiftKey && !e.ctrlKey && !e.metaKey) {
                setSelectedBlocks([]);
            }
            
            if (blocks.length === 0) {
                const newBlock = createDefaultBlock();
                const updatedBlocks = [newBlock];
                setBlocks(updatedBlocks);
                saveNote(updatedBlocks);
                setTimeout(() => focusLastBlock(), 0);
                return;
            }

            const lastBlock = blocks[blocks.length - 1];
            
            if (lastBlock && lastBlock.content.trim() === '') {
                focusLastBlock();
                return;
            }

            const newBlock = createDefaultBlock();
            const updatedBlocks = [...blocks, newBlock];
            setBlocks(updatedBlocks);
            saveNote(updatedBlocks);
            setTimeout(() => focusLastBlock(), 0);
        }
    };

    const focusLastBlock = () => {
        const lastIndex = blocks.length - 1;
        const lastBlockElement = document.querySelector(`[data-block-index="${lastIndex}"]`);
        if (lastBlockElement) {
            const input = lastBlockElement.querySelector('input[type="text"], textarea');
            if (input) {
                input.focus();
                const length = input.value.length;
                if (input.setSelectionRange) {
                    input.setSelectionRange(length, length);
                }
            }
        }
    };

    const handleContainerPaste = async (e) => {
        const targetElement = e.target;
        const blockElement = targetElement.closest('[data-block-index]');
        const index = blockElement ? parseInt(blockElement.getAttribute('data-block-index')) : blocks.length;
        
        // Handle file pastes (primarily images)
        if (e.clipboardData.files.length > 0) {
            const file = e.clipboardData.files[0];
            if (file.type.startsWith('image/')) {
                e.preventDefault();
                await handleImageUpload(file, index);
                return;
            }
        }

        // Handle text pastes
        const text = e.clipboardData.getData('text');
        if (text) {
            // First check if it's a valid image URL
            if (await isValidImageUrl(text)) {
                e.preventDefault();
                setPendingImageUrl(text);
                setPasteIndex(index);
                return;
            }

            // Then check if it's a valid URL (for link block)
            if (isValidUrl(text) && !text.match(/\s/)) {
                // If pasting into an empty block or the container itself
                const isEmptyBlock = blockElement && 
                    blocks[index] && 
                    blocks[index].type === 'text' && 
                    blocks[index].content.trim() === '';

                if (isEmptyBlock || !blockElement) {
                    e.preventDefault();
                    
                    // Create a new link block
                    const newBlock = {
                        id: uuidv4(),
                        type: BLOCK_TYPES.LINK,
                        content: text,
                        properties: {}
                    };
                    
                    if (isEmptyBlock) {
                        // Replace the empty block with a link block
                        const updatedBlocks = [...blocks];
                        updatedBlocks[index] = newBlock;
                        setBlocks(updatedBlocks);
                        saveNote(updatedBlocks);
                    } else {
                        // Add a new link block at the end
                        const updatedBlocks = [...blocks, newBlock];
                        setBlocks(updatedBlocks);
                        saveNote(updatedBlocks);
                    }
                    return;
                }
            }
        }
    };

    const handleImageUpload = async (file, index) => {
        try {
            if (!file) return;

            const { data: { user } } = await supabase.auth.getUser();
            if (!user?.id) {
                throw new Error('Please sign in to upload images');
            }

            const fileExt = file.name.split(".").pop();
            const fileName = `${Date.now()}.${fileExt}`;
            const filePath = `${user.id}/${fileName}`;

            const { error: uploadError } = await supabase.storage
                .from("screenshot")
                .upload(filePath, file);

            if (uploadError) throw uploadError;

            const { data: urlData } = supabase.storage
                .from("screenshot")
                .getPublicUrl(filePath);

            const newBlock = {
                id: uuidv4(),
                type: 'image',
                content: urlData.publicUrl,
                properties: {}
            };

            const updatedBlocks = [
                ...blocks.slice(0, index + 1),
                newBlock,
                ...blocks.slice(index + 1)
            ];
            setBlocks(updatedBlocks);
            saveNote(updatedBlocks);

        } catch (error) {
            console.error('Error uploading image:', error);
            alert(error.message || 'Error uploading image');
        }
    };

    const handleMoveBlock = (fromIndex, toIndex) => {
        const updatedBlocks = [...blocks];
        const [movedBlock] = updatedBlocks.splice(fromIndex, 1);
        updatedBlocks.splice(toIndex, 0, movedBlock);
        setBlocks(updatedBlocks);
        saveNote(updatedBlocks);
    };

    const computeListNumber = (block, index, blocks) => {
        if (block.type !== 'numbered-list') return undefined;
        
        if (index === 0 || blocks[index - 1].type !== 'numbered-list') {
            return 1;
        }
        
        let count = 1;
        let j = index - 1;
        while (j >= 0 && blocks[j].type === 'numbered-list') {
            count++;
            j--;
        }
        return count;
    };

    const copyToClipboard = async () => {
        try {
            await navigator.clipboard.writeText(shareUrl);
            alert('Share link copied to clipboard!');
        } catch (err) {
            console.error('Failed to copy:', err);
            alert('Failed to copy link');
        }
    };

    const handleShareClick = () => {
        setShowShareDialog(true);
    };

    useEffect(() => {
        const checkScreenSize = () => {
            setIsSmallScreen(window.innerWidth < 1200);
        };
        checkScreenSize();
        window.addEventListener('resize', checkScreenSize);
        return () => window.removeEventListener('resize', checkScreenSize);
    }, []);

    // Track focus on title input
    const handleTitleFocus = () => {
        if (isCollaborationEnabled && canEdit) {
            trackBlockFocus('note-title-' + initialData.lessonId);
        }
    };

    const handleTitleChange = async (e) => {
        if (!canEdit) return;
        
        const newTitle = e.target.value;
        setTitle(newTitle);
        
        if (!initialData.lessonId) return;
        
        // Track content change for collaboration
        if (isCollaborationEnabled && canEdit) {
            trackContentChange('note-title-' + initialData.lessonId, newTitle);
        }
        
        const { error } = await supabase
            .from('lessons')
            .update({ 
                title: newTitle,
                updated_at: new Date().toISOString()
            })
            .eq('id', initialData.lessonId);
            
        if (error) {
            console.error('Error updating title:', error.message);
        }
    };

    // Add useEffect to handle remote title changes
    useEffect(() => {
        if (isCollaborationEnabled && blockContents['note-title-' + initialData.lessonId] && canEdit) {
            // Only update if we're not currently editing the title
            if (document.activeElement !== titleInputRef.current) {
                setTitle(blockContents['note-title-' + initialData.lessonId].content);
            }
        }
    }, [blockContents, initialData.lessonId, isCollaborationEnabled, canEdit]);

    const handleExportClick = () => {
        setShowExportMenu(!showExportMenu);
    };

    // Add a function to fetch complete lesson data
    const fetchCompleteLesson = async (lessonId) => {
        try {
            console.log("Fetching complete lesson data for ID:", lessonId);
            const { data, error } = await supabase
                .from('lessons')
                .select('*')
                .eq('id', lessonId)
                .single();
                
            if (error) {
                throw error;
            }
            
            console.log("Complete lesson data fetched:", data);
            return data;
        } catch (error) {
            console.error("Error fetching complete lesson data:", error);
            return null;
        }
    };

    // Update the practice question and mindmap handling in prepareExportData
    const prepareExportData = async () => {
        // Fetch complete lesson data first
        const completeLesson = await fetchCompleteLesson(initialData.lessonId);
        
        // Use completeLesson if available, otherwise fall back to initialData
        const lessonData = completeLesson || initialData;
        
        console.log("Initial data for export:", initialData);
        console.log("Complete lesson data for export:", lessonData);
        console.log("Available fields in lessonData:", Object.keys(lessonData));
        
        // Extract summary
        let summaryText = 'No summary available.';
        
        // Try different approaches to find summary
        if (lessonData.summary) {
            console.log("Found summary field:", lessonData.summary);
            summaryText = lessonData.summary;
        } else {
            // Try to find a summary block in the content
            const summaryBlock = blocks.find(block => 
                block.type === 'summary' || 
                (block.type === 'heading' && block.content.toLowerCase().includes('summary'))
            );
            
            if (summaryBlock) {
                console.log("Found summary block:", summaryBlock);
                summaryText = summaryBlock.content;
            } else {
                // Look for the first text block as a fallback
                const firstTextBlock = blocks.find(block => block.type === 'text');
                if (firstTextBlock) {
                    console.log("Using first text block as summary:", firstTextBlock);
                    summaryText = firstTextBlock.content;
                }
            }
        }
        
        console.log("Final summary data:", summaryText);
        
        // Extract practice questions - match the specific structure
        let questions = [];
        try {
            if (lessonData.practice_question) {
                console.log("Found practice_question field:", lessonData.practice_question);
                let practiceData;
                
                // Parse if it's a string
                if (typeof lessonData.practice_question === 'string') {
                    practiceData = JSON.parse(lessonData.practice_question);
                } else {
                    practiceData = lessonData.practice_question;
                }
                
                // Check if the data has a questions array (based on your example structure)
                if (practiceData.questions && Array.isArray(practiceData.questions)) {
                    console.log("Found questions array in practice_question", practiceData.questions);
                    questions = practiceData.questions;
                } else if (Array.isArray(practiceData)) {
                    console.log("Practice_question is directly an array", practiceData);
                    questions = practiceData;
                } else {
                    console.log("Unknown practice_question structure, trying to convert to array");
                    questions = Object.values(practiceData);
                }
            }
            
            console.log("Final practice questions:", questions);
        } catch (error) {
            console.error('Error parsing practice questions:', error);
        }
        
        // Extract mindmap data - match the specific structure with nodes and connections
        let mindmapData = null;
        try {
            if (lessonData.mindmap) {
                console.log("Found mindmap field:", lessonData.mindmap);
                let parsedMindmap;
                
                if (typeof lessonData.mindmap === 'string') {
                    parsedMindmap = JSON.parse(lessonData.mindmap);
                } else {
                    parsedMindmap = lessonData.mindmap;
                }
                
                // Check if it has the expected structure with nodes and connections
                if (parsedMindmap.nodes && parsedMindmap.connections) {
                    console.log("Found valid mindmap structure with nodes and connections");
                    mindmapData = parsedMindmap;
                }
            }
            console.log("Final mindmap data:", mindmapData);
        } catch (error) {
            console.error('Error parsing mindmap data:', error);
        }
        
        return {
            summary: summaryText,
            practiceQuestions: questions,
            mindmap: mindmapData
        };
    };

    // Update the generateExportContent function to handle practice questions correctly
    const generateExportContent = async () => {
        const exportData = await prepareExportData();
        
        let content = `# ${title}\n\n`;
        
        // Add Summary Section
        content += '## Summary\n';
        content += exportData.summary + '\n\n';
        
        // Add Notes Section
        content += '## Notes\n';
        blocks.forEach(block => {
            switch (block.type) {
                case 'heading':
                    content += `\n### ${block.content}\n`;
                    break;
                case 'text':
                    content += `${block.content}\n`;
                    break;
                case 'bullet-list':
                    content += `- ${block.content}\n`;
                    break;
                case 'numbered-list':
                    content += `1. ${block.content}\n`;
                    break;
                case 'code':
                    content += `\`\`\`\n${block.content}\n\`\`\`\n`;
                    break;
                case 'quote':
                    content += `> ${block.content}\n`;
                    break;
                // Add other block types as needed
            }
        });

        // Add Practice Questions Section - only show question and answer
        content += '\n## Practice Questions\n';
        if (exportData.practiceQuestions && exportData.practiceQuestions.length > 0) {
            exportData.practiceQuestions.forEach((q, index) => {
                content += `\n${index + 1}. ${q.question || ''}\n`;
                if (q.answer) {
                    content += `   Answer: ${q.answer}\n`;
                }
            });
        } else {
            content += 'No practice questions available.\n';
        }

        // Add Mind Map Section
        content += '\n## Mind Map\n';
        content += 'Mind map visualization is available in the PDF and image exports.\n';

        return content;
    };

    // Improve the mindmap visualization in handleExport
    const handleExport = async (format) => {
        setIsExporting(true);
        setShowExportMenu(false);
        
        try {
            const exportData = await prepareExportData();
            console.log("Export data prepared:", exportData);
            const content = await generateExportContent();
            
            if (format === 'markdown') {
                // Direct markdown download
                const blob = new Blob([content], { type: 'text/markdown' });
                const url = window.URL.createObjectURL(blob);
                const a = document.createElement('a');
                a.href = url;
                a.download = `${title.replace(/[^a-z0-9]/gi, '_').toLowerCase()}_notes.md`;
                document.body.appendChild(a);
                a.click();
                window.URL.revokeObjectURL(url);
                document.body.removeChild(a);
            } 
            else if (format === 'pdf' || format === 'image') {
                // Generate HTML for mindmap based on actual data if available
                let mindmapHtml = '';
                
                if (exportData.mindmap && exportData.mindmap.nodes && exportData.mindmap.nodes.length > 0) {
                    // Create a more robust SVG representation of the mindmap
                    const svgWidth = 800;
                    const svgHeight = 400;
                    const padding = 50; // Padding around the edges
                    
                    console.log("Rendering mindmap with nodes:", exportData.mindmap.nodes.length);
                    
                    // Extract node positions
                    const nodePositions = exportData.mindmap.nodes.map(n => ({
                        x: n.position?.x || 0,
                        y: n.position?.y || 0
                    }));
                    
                    // Calculate bounds to determine scaling
                    const minX = Math.min(...nodePositions.map(p => p.x));
                    const maxX = Math.max(...nodePositions.map(p => p.x));
                    const minY = Math.min(...nodePositions.map(p => p.y));
                    const maxY = Math.max(...nodePositions.map(p => p.y));
                    
                    console.log("Mindmap bounds:", { minX, maxX, minY, maxY });
                    
                    // Calculate dimensions and scale to fit all nodes
                    const graphWidth = Math.max(maxX - minX, 200);
                    const graphHeight = Math.max(maxY - minY, 200);
                    
                    // Calculate scale to fit the graph in the SVG with padding
                    const scaleX = (svgWidth - padding * 2) / graphWidth;
                    const scaleY = (svgHeight - padding * 2) / graphHeight;
                    const scale = Math.min(scaleX, scaleY, 1.5); // Limit max scale
                    
                    console.log("Calculated scale for mindmap:", scale);
                    
                    // Function to translate node coordinates to SVG coordinates
                    const translateX = (x) => (x - minX) * scale + padding;
                    const translateY = (y) => (y - minY) * scale + padding;
                    
                    // Generate SVG with light theme colors
                    mindmapHtml = `
                        <div style="height: ${svgHeight + 20}px; border: 1px solid #e2e8f0; border-radius: 5px; padding: 10px; background-color: #f8fafc; overflow: hidden;">
                            <svg width="${svgWidth}" height="${svgHeight}" viewBox="0 0 ${svgWidth} ${svgHeight}" style="margin: 0 auto; display: block;">
                                <!-- Draw connections first so they appear behind nodes -->
                                ${exportData.mindmap.connections.map(conn => {
                                    const startNode = exportData.mindmap.nodes.find(n => n.id === conn.start);
                                    const endNode = exportData.mindmap.nodes.find(n => n.id === conn.end);
                                    
                                    if (!startNode || !endNode) return '';
                                    
                                    // Convert node positions to SVG coordinates
                                    const startX = translateX(startNode.position?.x || 0);
                                    const startY = translateY(startNode.position?.y || 0);
                                    const endX = translateX(endNode.position?.x || 0);
                                    const endY = translateY(endNode.position?.y || 0);
                                    
                                    return `<line x1="${startX}" y1="${startY}" x2="${endX}" y2="${endY}" stroke="#3b82f6" stroke-width="2" />`;
                                }).join('')}
                                
                                <!-- Draw the nodes on top of connections -->
                                ${exportData.mindmap.nodes.map(node => {
                                    // Convert node position to SVG coordinates
                                    const x = translateX(node.position?.x || 0);
                                    const y = translateY(node.position?.y || 0);
                                    
                                    // Adjust node width based on label length (with minimum width)
                                    const nodeLabel = node.label || '';
                                    const width = Math.max(nodeLabel.length * 8, 80);
                                    
                                    return `
                                        <rect x="${x - width/2}" y="${y - 15}" width="${width}" height="30" 
                                            rx="5" fill="${node.isCenter ? '#2563eb' : '#cbd5e1'}" />
                                        <text x="${x}" y="${y + 5}" fill="#ffffff" text-anchor="middle" font-size="12px" style="pointer-events: none;">
                                            ${nodeLabel}
                                        </text>
                                    `;
                                }).join('')}
                            </svg>
                            <div style="text-align: center; margin-top: 10px;">
                                <p style="color: #64748b; margin: 0;">Mind Map: ${exportData.mindmap.nodes.length} nodes, ${exportData.mindmap.connections.length} connections</p>
                            </div>
                        </div>
                    `;
                } else {
                    // Fallback basic mindmap representation with light theme
                    mindmapHtml = `
                        <div id="mindmap-placeholder" style="height: 300px; border: 1px solid #e2e8f0; border-radius: 5px; display: flex; align-items: center; justify-content: center; background-color: #f8fafc;">
                            <div style="text-align: center;">
                                <svg width="150" height="100" viewBox="0 0 150 100" style="stroke: #64748b; fill: none;">
                                    <rect x="40" y="20" width="70" height="25" rx="5" style="fill: #cbd5e1;"/>
                                    <text x="75" y="35" style="fill: #1e293b; stroke: none; text-anchor: middle; font-size: 12px;">${title}</text>
                                    <line x1="75" y1="45" x2="75" y2="55" style="stroke-width: 1;"/>
                                    <line x1="75" y1="55" x2="40" y2="70" style="stroke-width: 1;"/>
                                    <line x1="75" y1="55" x2="110" y2="70" style="stroke-width: 1;"/>
                                    <rect x="15" y="60" width="50" height="20" rx="5" style="fill: #cbd5e1;"/>
                                    <rect x="85" y="60" width="50" height="20" rx="5" style="fill: #cbd5e1;"/>
                                    <text x="40" y="75" style="fill: #1e293b; stroke: none; text-anchor: middle; font-size: 10px;">Concept 1</text>
                                    <text x="110" y="75" style="fill: #1e293b; stroke: none; text-anchor: middle; font-size: 10px;">Concept 2</text>
                                </svg>
                                <p style="color: #64748b; margin-top: 10px;">Mind Map Visual Representation</p>
                            </div>
                        </div>
                    `;
                }
                
                // For PDF or image, generate HTML for export preview with light theme
                const htmlContent = `
                    <div class="export-preview" style="font-family: Arial, sans-serif; line-height: 1.6; color: #333; background-color: #ffffff; padding: 20px; border-radius: 8px; box-shadow: 0 2px 10px rgba(0,0,0,0.1);">
                        <h1 style="color: #2563eb; margin-bottom: 1em; text-align: center; padding-bottom: 15px; border-bottom: 2px solid #e5e7eb; font-size: 28px;">${title}</h1>
                        
                        <div style="margin-bottom: 2em;">
                            <h2 style="color: #1e40af; border-bottom: 1px solid #e5e7eb; padding-bottom: 5px; font-size: 22px;">Summary</h2>
                            <div style="padding: 15px; background-color: #f8fafc; border-radius: 5px; border-left: 4px solid #3b82f6;">
                                ${exportData.summary}
                            </div>
                        </div>
                        
                        <div style="margin-bottom: 2em;">
                            <h2 style="color: #1e40af; border-bottom: 1px solid #e5e7eb; padding-bottom: 5px; font-size: 22px;">Notes</h2>
                            <div style="padding: 15px;">
                                ${blocks.map(block => {
                                    switch (block.type) {
                                        case 'heading':
                                            return `<h3 style="color: #2563eb; margin-top: 1em; font-size: 18px;">${block.content}</h3>`;
                                        case 'text':
                                            return `<p style="margin-bottom: 0.8em;">${block.content}</p>`;
                                        case 'bullet-list':
                                            return `<ul style="list-style-type: disc; margin-left: 1.5em; margin-bottom: 0.8em;"><li>${block.content}</li></ul>`;
                                        case 'numbered-list':
                                            return `<ol style="list-style-type: decimal; margin-left: 1.5em; margin-bottom: 0.8em;"><li>${block.content}</li></ol>`;
                                        case 'code':
                                            return `<pre style="background-color: #f1f5f9; padding: 1em; border-radius: 4px; font-family: monospace; overflow-x: auto; margin-bottom: 1em;"><code style="color: #334155;">${block.content}</code></pre>`;
                                        case 'quote':
                                            return `<blockquote style="border-left: 4px solid #cbd5e1; margin-left: 0; padding-left: 1em; color: #475569; margin-bottom: 1em;">${block.content}</blockquote>`;
                                        default:
                                            return `<p style="margin-bottom: 0.8em;">${block.content}</p>`;
                                    }
                                }).join('')}
                            </div>
                        </div>
                        
                        <div style="margin-bottom: 2em;">
                            <h2 style="color: #1e40af; border-bottom: 1px solid #e5e7eb; padding-bottom: 5px; font-size: 22px;">Practice Questions</h2>
                            <div style="padding: 15px; background-color: #f8fafc; border-radius: 5px;">
                                ${(() => {
                                    if (exportData.practiceQuestions && exportData.practiceQuestions.length > 0) {
                                        return `<ol style="margin-left: 1.5em;">
                                            ${exportData.practiceQuestions.map((q, index) => `
                                                <li style="margin-bottom: 1em;">
                                                    <div style="font-weight: bold;">${q.question || ''}</div>
                                                    ${q.answer ? `<div style="margin-top: 0.5em; color: #047857; font-style: italic;"><strong>Answer:</strong> ${q.answer}</div>` : ''}
                                                </li>
                                            `).join('')}
                                        </ol>`;
                                    }
                                    return '<p>No practice questions available.</p>';
                                })()}
                            </div>
                        </div>
                        
                        <div style="margin-bottom: 2em;">
                            <h2 style="color: #1e40af; border-bottom: 1px solid #e5e7eb; padding-bottom: 5px; font-size: 22px;">Mind Map</h2>
                            ${mindmapHtml}
                        </div>
                    </div>
                `;
                
                setExportPreviewData({ 
                    html: htmlContent, 
                    format,
                    title
                });
                setShowExportPreview(true);
            }
        } catch (error) {
            console.error('Export error:', error);
            alert('Failed to export notes. Please try again.');
        } finally {
            setIsExporting(false);
        }
    };

    // Update the handleExportComplete function for light theme background
    const handleExportComplete = async () => {
        if (!exportPreviewData) return;
        
        try {
            const { format, title } = exportPreviewData;
            const element = document.getElementById('export-preview-container');
            
            if (format === 'pdf') {
                const canvas = await html2canvas(element, {
                    scale: 2,
                    useCORS: true,
                    logging: false,
                    backgroundColor: '#ffffff'
                });
                
                const imgData = canvas.toDataURL('image/png');
                const pdf = new jsPDF({
                    orientation: 'portrait',
                    unit: 'mm',
                    format: 'a4'
                });
                
                const pdfWidth = pdf.internal.pageSize.getWidth();
                const pdfHeight = pdf.internal.pageSize.getHeight();
                const imgWidth = canvas.width;
                const imgHeight = canvas.height;
                const ratio = Math.min(pdfWidth / imgWidth, pdfHeight / imgHeight);
                const imgX = (pdfWidth - imgWidth * ratio) / 2;
                
                pdf.addImage(imgData, 'PNG', imgX, 0, imgWidth * ratio, imgHeight * ratio);
                pdf.save(`${title.replace(/[^a-z0-9]/gi, '_').toLowerCase()}_notes.pdf`);
            } 
            else if (format === 'image') {
                const canvas = await html2canvas(element, {
                    scale: 2,
                    useCORS: true,
                    logging: false,
                    backgroundColor: '#ffffff'
                });
                
                const imgData = canvas.toDataURL('image/png');
                const a = document.createElement('a');
                a.href = imgData;
                a.download = `${title.replace(/[^a-z0-9]/gi, '_').toLowerCase()}_notes.png`;
                document.body.appendChild(a);
                a.click();
                document.body.removeChild(a);
            }
        } catch (error) {
            console.error('Export completion error:', error);
            alert('Failed to complete export. Please try again.');
        } finally {
            setShowExportPreview(false);
            setExportPreviewData(null);
        }
    };

    // Handle multi-selection operations
    const handleMultipleBlocksOperation = (operation) => {
        if (selectedBlocks.length === 0) return;
        
        let updatedBlocks = [...blocks];
        
        switch (operation) {
            case 'delete':
                updatedBlocks = blocks.filter((_, index) => !selectedBlocks.includes(index));
                if (updatedBlocks.length === 0) {
                    updatedBlocks = [createDefaultBlock()];
                }
                break;
            // Add more operations as needed - copy, paste, transform, etc.
            default:
                break;
        }
        
        setBlocks(updatedBlocks);
        saveNote(updatedBlocks);
        setSelectedBlocks([]);
    };

    // Copy selected blocks to clipboard
    const copySelectedBlocks = () => {
        // Get content from selected blocks
        const selectedContent = selectedBlocks
            .sort((a, b) => a - b) // Ensure blocks are in order
            .map(index => {
                const block = blocks[index];
                
                // Format content based on block type
                switch(block.type) {
                    case 'heading':
                        const level = block.properties?.level || 'h1';
                        const hashes = level === 'h1' ? '# ' : level === 'h2' ? '## ' : '### ';
                        return `${hashes}${block.content}`;
                    
                    case 'bullet-list':
                        const indentation = '  '.repeat(block.properties?.indent || 0);
                        return `${indentation}- ${block.content}`;
                        
                    case 'numbered-list':
                        const numIndentation = '  '.repeat(block.properties?.indent || 0);
                        return `${numIndentation}1. ${block.content}`;
                        
                    case 'checklist':
                        const checkIndentation = '  '.repeat(block.properties?.indent || 0);
                        return `${checkIndentation}- [ ] ${block.content}`;
                        
                    case 'quote':
                        return `> ${block.content}`;
                        
                    case 'code':
                        return `\`\`\`\n${block.content}\n\`\`\``;
                        
                    case 'divider':
                        return '---';
                        
                    default:
                        return block.content;
                }
            })
            .join('\n\n');
            
        // Copy to clipboard
        if (selectedContent) {
            navigator.clipboard.writeText(selectedContent)
                .then(() => {
                    // Show a temporary toast message (optional)
                    toast.success('Content copied to clipboard');
                })
                .catch(err => {
                    console.error('Failed to copy content: ', err);
                    toast.error('Failed to copy content');
                });
        }
    };

    // Add global keyboard event listener for delete operations
    useEffect(() => {
        const keyDownHandler = (e) => {
            // Delete selected blocks
            if ((e.key === 'Delete' || e.key === 'Backspace') && selectedBlocks.length > 0) {
                // Only handle if we're not in an input field
                if (e.target.tagName !== 'INPUT' && e.target.tagName !== 'TEXTAREA') {
                    e.preventDefault();
                    handleMultipleBlocksOperation('delete');
                }
            }
            
            // Select all blocks with Ctrl+A
            if (e.key === 'a' && (e.ctrlKey || e.metaKey)) {
                // If not focused in input field
                if (e.target.tagName !== 'INPUT' && e.target.tagName !== 'TEXTAREA') {
                    e.preventDefault();
                    setSelectedBlocks(blocks.map((_, index) => index));
                }
            }
            
            // Copy selected blocks with Ctrl+C
            if (e.key === 'c' && (e.ctrlKey || e.metaKey) && selectedBlocks.length > 0) {
                // If not focused in an input field or there are multiple blocks selected
                if ((e.target.tagName !== 'INPUT' && e.target.tagName !== 'TEXTAREA') || selectedBlocks.length > 1) {
                    e.preventDefault();
                    copySelectedBlocks();
                }
            }

            // Add support for Escape key to clear selection
            if (e.key === 'Escape') {
                setSelectedBlocks([]);
                setIsSelectionMode(false);
            }
        };

        // Add global keyboard event listener
        document.addEventListener('keydown', keyDownHandler);
        
        // Cleanup function
        return () => {
            document.removeEventListener('keydown', keyDownHandler);
        };
    }, [selectedBlocks, blocks]);

    // Add resize handler functions
    const startResize = useCallback((e) => {
        // Only handle left mouse button
        if (e.button !== 0) return;
        
        e.preventDefault();
        setIsResizing(true);
        
        // Add resizing class to body to maintain resize cursor
        document.body.classList.add('resizing');
        
        // Store starting values at the beginning of drag
        const startX = e.clientX;
        const containerWidth = document.querySelector('.flex.flex-1.overflow-hidden').offsetWidth;
        const startPanelWidth = notePanelWidth;
        
        const onMouseMove = (moveEvent) => {
            // Calculate movement as percentage of container width
            const deltaX = moveEvent.clientX - startX;
            const deltaPercentage = (deltaX / containerWidth) * 100;
            
            // Calculate new width percentage within bounds (10% to 90%)
            const newWidthPercentage = Math.min(
                Math.max(10, startPanelWidth + deltaPercentage),
                90
            );
            
            // Update the panel width state
            setNotePanelWidth(newWidthPercentage);
            
            // Update tooltip position during movement
            setTooltipPosition({ x: moveEvent.clientX, y: moveEvent.clientY });
        };
        
        const onMouseUp = () => {
            setIsResizing(false);
            document.body.classList.remove('resizing');
            document.removeEventListener('mousemove', onMouseMove);
            document.removeEventListener('mouseup', onMouseUp);
            
            // Save to localStorage
            localStorage.setItem('notePanelWidth', notePanelWidth.toString());
        };
        
        document.addEventListener('mousemove', onMouseMove);
        document.addEventListener('mouseup', onMouseUp);
    }, [notePanelWidth]);

    // Add double-click handler to reset to 50/50 split
    const handleResizerDoubleClick = () => {
        setNotePanelWidth(50);
        localStorage.setItem('notePanelWidth', '50');
    };
    
    // Save panel width when it changes
    useEffect(() => {
        if (!isResizing) {
            localStorage.setItem('notePanelWidth', notePanelWidth.toString());
        }
    }, [notePanelWidth, isResizing]);

    // Handle panel maximizing/restoring
    const toggleMaximizePanel = (panel) => {
        if (maximizedPanel === panel) {
            // Restore to previous size
            setMaximizedPanel(null);
        } else {
            // Maximize panel
            setMaximizedPanel(panel);
            
            // Store current width before maximizing if not already maximized
            if (maximizedPanel === null) {
                localStorage.setItem('lastNotePanelWidth', notePanelWidth.toString());
            }
        }
    };
    
    // Handle keyboard shortcuts for resizing
    useEffect(() => {
        const handleKeyDown = (e) => {
            // Only respond if not in an input field
            if (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA') {
                return;
            }
            
            // Alt + Left/Right arrows for resizing
            if (e.altKey && !isSmallScreen) {
                if (e.key === 'ArrowLeft') {
                    // Decrease notes panel width by 5%
                    const newWidth = Math.max(10, notePanelWidth - 5);
                    setNotePanelWidth(newWidth);
                    localStorage.setItem('notePanelWidth', newWidth.toString());
                    e.preventDefault();
                } else if (e.key === 'ArrowRight') {
                    // Increase notes panel width by 5%
                    const newWidth = Math.min(90, notePanelWidth + 5);
                    setNotePanelWidth(newWidth);
                    localStorage.setItem('notePanelWidth', newWidth.toString());
                    e.preventDefault();
                } else if (e.key === 'm') {
                    // Toggle maximize mindmap
                    toggleMaximizePanel(maximizedPanel === 'mindmap' ? null : 'mindmap');
                    e.preventDefault();
                } else if (e.key === 'n') {
                    // Toggle maximize notes
                    toggleMaximizePanel(maximizedPanel === 'notes' ? null : 'notes');
                    e.preventDefault();
                } else if (e.key === 'r') {
                    // Reset to 50/50
                    setNotePanelWidth(50);
                    setMaximizedPanel(null);
                    localStorage.setItem('notePanelWidth', '50');
                    e.preventDefault();
                }
            }
        };
        
        window.addEventListener('keydown', handleKeyDown);
        return () => window.removeEventListener('keydown', handleKeyDown);
    }, [notePanelWidth, maximizedPanel, isSmallScreen]);
    
    // Add new state variables for AI note generation
    const [showAIModal, setShowAIModal] = useState(false);
    const [aiGenerationParams, setAIGenerationParams] = useState({
        topic: '',
        subject: '',
        complexity: 'medium',
        style: 'balanced',
        additionalInstructions: '',
        fileContent: null
    });
    const [isGeneratingNotes, setIsGeneratingNotes] = useState(false);
    const [uploadedFileName, setUploadedFileName] = useState('');
    const [isProcessingFile, setIsProcessingFile] = useState(false);

    // Add function to handle file upload
    const handleFileUpload = async (e) => {
        const file = e.target.files[0];
        if (!file) return;
        
        setIsProcessingFile(true);
        setUploadedFileName(file.name);
        
        try {
            // Check file type and size
            if (file.size > 10 * 1024 * 1024) { // 10MB limit
                throw new Error('File size must be less than 10MB');
            }

            let fileContent;
            if (file.type === 'application/pdf') {
                // For PDFs, we'll send the raw file data
                const buffer = await file.arrayBuffer();
                const base64 = btoa(String.fromCharCode(...new Uint8Array(buffer)));
                fileContent = base64;
            } else {
                // For text files, read as text
                fileContent = await file.text();
            }

            setAIGenerationParams(prev => ({
                ...prev,
                fileContent: fileContent,
                // If no topic is set, use the filename without extension as topic
                topic: prev.topic || file.name.replace(/\.[^/.]+$/, '')
            }));

            toast.success('File processed successfully');
        } catch (error) {
            console.error('Error reading file:', error);
            toast.error(error.message || 'Error reading file. Please try again.');
            handleRemoveFile();
        } finally {
            setIsProcessingFile(false);
        }
    };

    // Add function to remove uploaded file
    const handleRemoveFile = () => {
        setAIGenerationParams(prev => ({
            ...prev,
            fileContent: null
        }));
        setUploadedFileName('');
    };
    
    // Add function to handle opening the AI modal
    const handleOpenAIModal = () => {
        setAIGenerationParams({
            ...aiGenerationParams,
            topic: title || '' // Pre-fill with the current note title
        });
        setShowAIModal(true);
    };
    
    // Add function to handle AI note generation
    const handleGenerateNotes = async () => {
        if (!canEdit) return;
        
        try {
            setIsGeneratingNotes(true);
            
            // If file content is too large, show warning
            if (aiGenerationParams.fileContent && aiGenerationParams.fileContent.length > 50000) {
                toast('File content is too large. Only the first 50,000 characters will be processed.', {
                    icon: '⚠️',
                    duration: 4000,
                    style: {
                        background: '#FEF3C7',
                        color: '#92400E',
                        border: '1px solid #F59E0B'
                    }
                });
                aiGenerationParams.fileContent = aiGenerationParams.fileContent.substring(0, 50000);
            }
            
            const response = await fetch('/api/generate-notes', {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                },
                body: JSON.stringify(aiGenerationParams),
            });
            
            if (!response.ok) {
                const error = await response.json();
                throw new Error(error.error || 'Failed to generate notes');
            }
            
            const data = await response.json();
           setBlocks(data.blocks);
           saveNote(data.blocks);
            // Close the modal
            setShowAIModal(false);
            
        } catch (error) {
            console.error('Error generating notes:', error);
            toast.error(error.message || 'Failed to generate notes');
        } finally {
            setIsGeneratingNotes(false);
        }
    };
    
    // Helper function to map API block types to our block types
    const mapBlockType = (apiBlockType) => {
        const typeMap = {
            'heading1': 'heading',
            'heading2': 'heading',
            'heading3': 'heading',
            'bulletList': 'bullet-list',
            'numberedList': 'numbered-list',
            'paragraph': 'text'
        };
        
        return typeMap[apiBlockType] || 'text';
    };
    
    return (
        <div className="flex flex-col bg-white h-screen overflow-hidden">
            <div className="sticky top-0 z-50 bg-gray-100 shadow-sm">
                <div className="flex items-center justify-between p-4 border-b border-gray-300">
                    <div>
                        <Link href={`/course/${encodeURIComponent(initialData.courseTitle || '')}/topic/${encodeURIComponent(initialData.topicTitle || '')}`} className="hover:underline flex gap-2 items-center cursor-pointer">
                            <FaArrowLeftLong className="text-xl" /> Back
                        </Link>
                    </div>

                    {!canEdit && (
                        <div className="text-yellow-600 bg-yellow-50 px-3 py-1 rounded-md border border-yellow-200 text-sm flex items-center gap-1">
                            <MdInfo className="text-lg" /> View-only mode
                        </div>
                    )}

                    <div className="flex items-center gap-3">
                        {isSmallScreen && (
                            <button
                                onClick={() => setShowMindMap(!showMindMap)}
                                className="px-3 py-1 rounded bg-gray-200 hover:bg-gray-300"
                            >
                                {showMindMap ?   <MdNotes className="text-xl" />:<RiMindMap className="text-xl" />}
                            </button>
                        )}
                        {/* Add AI generation button */}
                        {canEdit && (
                            <button
                                onClick={handleOpenAIModal}
                                className="flex items-center px-3 py-1 text-sm bg-purple-600 text-white rounded-md hover:bg-purple-700 transition-colors"
                                title="Generate notes with AI"
                            >
                                <MdOutlineLightbulb className="mr-1" />
                                AI Notes
                            </button>
                        )}
                        <button
                            onClick={() => setIsDrawingMode(!isDrawingMode)}
                            className={`p-2 rounded-full ${isDrawingMode ? 'bg-blue-500 text-white' : 'bg-gray-200'}`}
                            title="Toggle drawing mode"
                        >
                            <MdEdit className="text-xl" />
                        </button>
                        <div className="relative">
                            <button
                                ref={exportButtonRef}
                                onClick={handleExportClick}
                                className="flex items-center px-3 py-1 text-sm bg-gray-200 text-gray-700 rounded-md hover:bg-gray-300 transition-colors"
                                disabled={isExporting}
                            >
                                <MdFileDownload className="mr-1" />
                                {isExporting ? 'Exporting...' : 'Export'}
                            </button>
                            {showExportMenu && (
                                <div className="absolute right-0 mt-2 w-48 bg-white rounded-md shadow-lg z-50 border border-gray-200">
                                    <div className="py-1">
                                        <button
                                            onClick={() => handleExport('pdf')}
                                            className="flex items-center w-full px-4 py-2 text-sm text-gray-700 hover:bg-gray-100"
                                        >
                                            <MdPictureAsPdf className="mr-2" />
                                            Export as PDF
                                        </button>
                                        <button
                                            onClick={() => handleExport('image')}
                                            className="flex items-center w-full px-4 py-2 text-sm text-gray-700 hover:bg-gray-100"
                                        >
                                            <MdImageIcon className="mr-2" />
                                            Export as Image
                                        </button>
                                        <button
                                            onClick={() => handleExport('markdown')}
                                            className="flex items-center w-full px-4 py-2 text-sm text-gray-700 hover:bg-gray-100"
                                        >
                                            <MdMarkdown className="mr-2" />
                                            Export as Markdown
                                        </button>
                                    </div>
                                </div>
                            )}
                        </div>
                        <button
                            onClick={handleShareClick}
                            className="flex items-center px-3 py-1 text-sm bg-blue-600 text-white rounded-md hover:bg-blue-700 transition-colors"
                        >
                            <MdShare className="mr-1" />
                            Share
                        </button>
                    </div>
                </div>
                

            </div>

            {/* Main Content Area */}
            <div className="flex flex-1 overflow-hidden">
                {/* Note Content */}
                <div 
                    className={`${
                        isSmallScreen   
                            ? showMindMap ? 'hidden' : 'w-full' 
                            : maximizedPanel === 'mindmap' ? 'w-0 overflow-hidden' : ''
                    } border-r border-gray-200 z-30 bg-white flex flex-col h-full transition-all duration-300`}
                    style={!isSmallScreen && !maximizedPanel ? { width: `${notePanelWidth}%` } : 
                           maximizedPanel === 'notes' ? { width: '100%' } : undefined}
                >


                    {/* Add NoteHeader component here */}
                    <NoteHeader 
                        lessonId={initialData.lessonId} 
                        title={title} 
                        canEdit={canEdit}
                        topicTitle={initialData.topicTitle || initialData.topic}
                        courseTitle={initialData.courseTitle || initialData.course}
                    />

                    <div className="note-content-container flex-1 overflow-y-auto" id="note-content-container">
                        {/* Drawing Layer */}
                        <div 
                            className="absolute inset-0 z-10"
                            style={{ 
                                pointerEvents: isDrawingMode ? 'auto' : 'none',
                                // Remove the opacity that hides drawings when not in drawing mode
                                transition: 'opacity 0.2s ease-in-out'
                            }}
                        >
                            <DrawingLayer 
                                isActive={isDrawingMode} 
                                lessonId={initialData.lessonId} 
                                scrollContainerId="note-content-container" 
                            />
                        </div>
                        
                        {/* Note Content */}
                        {isNoteLoaded ? (
                            <div className="flex-1 overflow-y-auto p-4 relative">
                                {/* Selection Actions Floating Menu */}
                                {selectedBlocks.length > 0 && (
                                    <div className="fixed bottom-4 left-1/2 transform -translate-x-1/2 z-50 bg-white shadow-lg rounded-full px-4 py-2 flex items-center space-x-2 border border-gray-200">
                                        <div className="text-sm text-gray-500">
                                            {selectedBlocks.length} selected
                                        </div>
                                        <button
                                            className="p-2 hover:bg-gray-100 rounded-full flex items-center text-gray-700 transition-colors"
                                            onClick={copySelectedBlocks}
                                            title="Copy selected blocks (Ctrl+C)"
                                        >
                                            <MdContentCopy className="w-5 h-5" />
                                        </button>
                                    </div>
                                )}
                                
                                <div 
                                    ref={noteContainerRef}
                                    className="flex-1 overflow-y-auto p-4 relative"
                                    onMouseDown={handleMouseDown}
                                    onMouseMove={handleMouseMove}
                                    onMouseUp={handleMouseUp}
                                    onMouseLeave={handleMouseUp}
                                    onClick={handleContainerClick}
                                    onPaste={handleContainerPaste}
                                >
                                    {/* Selection Actions Floating Menu */}
                                    {selectedBlocks.length > 0 && (
                                        <div className="fixed bottom-4 left-1/2 transform -translate-x-1/2 z-50 bg-white shadow-lg rounded-full px-4 py-2 flex items-center space-x-2 border border-gray-200">
                                            <div className="text-sm text-gray-500">
                                                {selectedBlocks.length} selected
                                            </div>
                                            <button
                                                className="p-2 hover:bg-gray-100 rounded-full flex items-center text-gray-700 transition-colors"
                                                onClick={copySelectedBlocks}
                                                title="Copy selected blocks (Ctrl+C)"
                                            >
                                                <MdContentCopy className="w-5 h-5" />
                                            </button>
                                        </div>
                                    )}
                                    
                                    <div className="max-w-3xl mx-auto relative"
                                        /* Ensure there's always plenty of area to select */
                                    >
                                        {blocks.map((block, index) => (
                                            <div
                                                key={`block-wrapper-${block.id || uuidv4()}`}
                                                className={`relative ${selectedBlocks.includes(index) 
                                                    ? 'bg-blue-50 rounded-md ring-2 ring-blue-300' 
                                                    : ''}`}
                                                onClick={(e) => handleBlockClick(e, index)}
                                            >
                                                <BlockRenderer
                                                    key={`block-${block.id || uuidv4()}`}
                                                    block={block}
                                                    index={index}
                                                    onChange={(content, properties) => 
                                                        handleBlockChange(block.id, content, properties)
                                                    }
                                                    onRemove={() => removeBlock(index)}
                                                    onEnterPress={handleEnterPress}
                                                    onBackspacePress={handleBackspacePress}
                                                    onSlashCommand={handleSlashCommand}
                                                    onTransformBlock={transformBlock}
                                                    isLastBlock={index === blocks.length - 1}
                                                    onFocusNext={focusNextBlock}
                                                    onFocusPrevious={focusPreviousBlock}
                                                    listNumber={block.type === 'numbered-list' ? computeListNumber(block, index, blocks) : undefined}
                                                    allowDelete={blocks.length > 1}
                                                    isNoteLoaded={isNoteLoaded}
                                                    onMoveBlock={handleMoveBlock}
                                                    canEdit={canEdit}
                                                    fetchLessons={fetchLessons}
                                                    currentLessonId={initialData.lessonId}
                                                />
                                            </div>
                                        ))}
                                        {/* Clickable area below last block */}
                                        <div 
                                            className="note-bottom-area min-h-[50vh] w-full cursor-text"
                                            onClick={handleContainerClick}
                                        />
                                    </div>
                                    
                                    {/* Selection Box */}
                                    {isSelectionMode && selectionBox && (
                                        <div
                                            className="absolute border-2 border-blue-500 bg-blue-100 bg-opacity-20 pointer-events-none z-10"
                                            style={{
                                                left: `${selectionBox.left}px`,
                                                top: `${selectionBox.top}px`,
                                                width: `${selectionBox.width}px`,
                                                height: `${selectionBox.height}px`,
                                            }}
                                        />
                                    )}
                                </div>
                            </div>
                        ) : (
                            <div className="flex items-center justify-center h-screen">
                                <LoadingCard className="min-w-[300px]" />
                            </div>
                        )}
                    </div>
                    <NoteFooter lessonId={initialData.lessonId} title={title} canEdit={canEdit} />
                </div>

                {/* Resizer Handle - only show if neither panel is maximized */}
                {!isSmallScreen && !maximizedPanel && (
                    <div 
                        ref={resizerRef}
                        className={`panel-resizer ${isResizing ? 'active' : ''}`}
                        onMouseDown={startResize}
                        onDoubleClick={handleResizerDoubleClick}
                        onMouseEnter={handleResizerMouseEnter}
                        onMouseLeave={handleResizerMouseLeave}
                        onMouseMove={handleResizerMouseMove}
                        title="Drag to resize | Double-click to reset | Alt+Arrows to adjust"
                    >
                        <div className="resizer-handle"></div>
                    </div>
                )}

                {/* Resizer Tooltip */}
                {!isSmallScreen && showResizerTooltip && !maximizedPanel && (
                    <div 
                        className="fixed bg-gray-800 text-white text-xs px-2 py-1 rounded pointer-events-none z-50 opacity-80"
                        style={{ 
                            left: tooltipPosition.x + 15, 
                            top: tooltipPosition.y - 20
                        }}
                    >
                        {Math.round(notePanelWidth)}% | {Math.round(100 - notePanelWidth)}%
                    </div>
                )}

                {/* Mind Map */}
                <div 
                    className={`${
                        isSmallScreen
                            ? showMindMap ? 'w-full' : 'hidden'
                            : maximizedPanel === 'notes' ? 'w-0 overflow-hidden' : ''
                    } border-l border-gray-200 bg-white z-10 overflow-hidden transition-all duration-300`}
                    style={!isSmallScreen && !maximizedPanel ? { width: `${100 - notePanelWidth}%` } : 
                           maximizedPanel === 'mindmap' ? { width: '100%' } : undefined}
                >

                    
                    <div className="h-full">
                        <MindMap 
                            lessonId={initialData.lessonId} 
                            title={title} 
                        />
                    </div>
                </div>
            </div>

            {/* Block Menu */}
            {showBlockMenu !== false && (
                <div
                    className="fixed bg-white shadow-lg rounded-lg p-2 z-50"
                    style={{
                        top: menuPosition.y,
                        left: menuPosition.x
                    }}
                >
                    <div className="flex flex-col gap-1">
                        {BLOCK_OPTIONS.map((option, index) => (
                            <button
                                key={index}
                                onClick={() => addBlock(option.type, showBlockMenu)}
                                className="flex items-center gap-2 p-2 hover:bg-gray-100 rounded"
                            >
                                <option.icon /> {option.label}
                            </button>
                        ))}
                    </div>
                </div>
            )}

            {/* URL Confirmation Dialog */}
            {pendingImageUrl && (
                <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
                    <div className="bg-white p-4 rounded-lg shadow-lg max-w-md w-full">
                        <h3 className="text-lg font-semibold mb-2">Convert to Image?</h3>
                        <p className="text-gray-600 mb-4">
                            This looks like an image URL. Would you like to convert it to an image block?
                        </p>
                        <div className="flex justify-end gap-2">
                            <button
                                onClick={() => {
                                    setPendingImageUrl(null);
                                    setPasteIndex(null);
                                }}
                                className="px-4 py-2 text-gray-600 hover:bg-gray-100 rounded"
                            >
                                Cancel
                            </button>
                            <button
                                onClick={() => {
                                    const newBlock = {
                                        id: uuidv4(),
                                        type: 'image',
                                        content: pendingImageUrl,
                                        properties: {}
                                    };
                                    const updatedBlocks = [
                                        ...blocks.slice(0, pasteIndex + 1),
                                        newBlock,
                                        ...blocks.slice(pasteIndex + 1)
                                    ];
                                    setBlocks(updatedBlocks);
                                    saveNote(updatedBlocks);
                                    setPendingImageUrl(null);
                                    setPasteIndex(null);
                                }}
                                className="px-4 py-2 bg-blue-500 text-white rounded hover:bg-blue-600"
                            >
                                Convert to Image
                            </button>
                        </div>
                    </div>
                </div>
            )}

            {/* Share Dialog */}
            <ShareNoteDialog 
                lessonId={initialData.lessonId}
                isOpen={showShareDialog}
                onClose={() => setShowShareDialog(false)}
            />

            {/* Export Preview Modal - Light Theme */}
            {showExportPreview && (
                <div className="fixed inset-0 bg-black bg-opacity-50 z-50 flex items-center justify-center p-4">
                    <div className="bg-white rounded-lg max-w-4xl w-full max-h-[90vh] flex flex-col shadow-xl">
                        <div className="p-4 border-b border-gray-200 flex justify-between items-center">
                            <h2 className="text-xl font-semibold text-gray-800">Export Preview</h2>
                            <button 
                                onClick={() => setShowExportPreview(false)}
                                className="text-gray-500 hover:text-gray-700"
                            >
                                ✕
                            </button>
                        </div>
                        <div className="p-4 overflow-auto flex-grow">
                            <div 
                                id="export-preview-container"
                                ref={exportContainerRef} 
                                className="mx-auto"
                                dangerouslySetInnerHTML={{ 
                                    __html: exportPreviewData?.html || '' 
                                }}
                            />
                        </div>
                        <div className="p-4 border-t border-gray-200 flex justify-end gap-2">
                            <button
                                onClick={() => setShowExportPreview(false)}
                                className="px-4 py-2 border border-gray-300 text-gray-700 rounded-md hover:bg-gray-50"
                            >
                                Cancel
                            </button>
                            <button
                                onClick={handleExportComplete}
                                className="px-4 py-2 bg-blue-600 text-white rounded-md hover:bg-blue-700"
                            >
                                Export
                            </button>
                        </div>
                    </div>
                </div>
            )}

            {/* AI Note Generation Modal */}
            {showAIModal && (
                <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
                    <div className="bg-white rounded-lg max-w-md w-full max-h-[90vh] flex flex-col shadow-xl">
                        <div className="p-4 border-b border-gray-200 flex justify-between items-center">
                            <h2 className="text-xl font-semibold text-gray-800 flex items-center">
                                <MdOutlineLightbulb className="text-purple-600 mr-2" /> Generate Study Notes
                            </h2>
                            <button 
                                onClick={() => setShowAIModal(false)}
                                className="text-gray-500 hover:text-gray-700"
                                disabled={isGeneratingNotes}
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
                                        value={aiGenerationParams.topic}
                                        onChange={(e) => setAIGenerationParams({
                                            ...aiGenerationParams,
                                            topic: e.target.value
                                        })}
                                        placeholder="e.g., Photosynthesis, French Revolution"
                                        className="w-full p-2 border rounded"
                                        disabled={isGeneratingNotes}
                                        required
                                    />
                                </div>
                                
                                <div>
                                    <label className="block text-sm font-medium mb-1 text-gray-700">
                                        Subject (optional)
                                    </label>
                                    <input
                                        type="text"
                                        value={aiGenerationParams.subject}
                                        onChange={(e) => setAIGenerationParams({
                                            ...aiGenerationParams,
                                            subject: e.target.value
                                        })}
                                        placeholder="e.g., Biology, History"
                                        className="w-full p-2 border rounded"
                                        disabled={isGeneratingNotes}
                                    />
                                </div>
                                
                                <div>
                                    <label className="block text-sm font-medium mb-1 text-gray-700">
                                        Complexity
                                    </label>
                                    <select
                                        value={aiGenerationParams.complexity}
                                        onChange={(e) => setAIGenerationParams({
                                            ...aiGenerationParams,
                                            complexity: e.target.value
                                        })}
                                        className="w-full p-2 border rounded"
                                        disabled={isGeneratingNotes}
                                    >
                                        <option value="beginner">Beginner</option>
                                        <option value="medium">Intermediate</option>
                                        <option value="advanced">Advanced</option>
                                    </select>
                                </div>
                                
                                <div>
                                    <label className="block text-sm font-medium mb-1 text-gray-700">
                                        Style
                                    </label>
                                    <select
                                        value={aiGenerationParams.style}
                                        onChange={(e) => setAIGenerationParams({
                                            ...aiGenerationParams,
                                            style: e.target.value
                                        })}
                                        className="w-full p-2 border rounded"
                                        disabled={isGeneratingNotes}
                                    >
                                        <option value="balanced">Balanced</option>
                                        <option value="concise">Concise</option>
                                        <option value="comprehensive">Comprehensive</option>
                                        <option value="visual">Visual/Diagrams</option>
                                        <option value="examples">Example-focused</option>
                                    </select>
                                </div>
                                
                                <div>
                                    <label className="block text-sm font-medium mb-1 text-gray-700">
                                        Additional Instructions (optional)
                                    </label>
                                    <textarea
                                        value={aiGenerationParams.additionalInstructions}
                                        onChange={(e) => setAIGenerationParams({
                                            ...aiGenerationParams,
                                            additionalInstructions: e.target.value
                                        })}
                                        placeholder="E.g., Include mathematical formulas, focus on historical context, etc."
                                        className="w-full p-2 border rounded h-24"
                                        disabled={isGeneratingNotes}
                                    />
                                </div>
                                
                                <div>
                                    <label className="block text-sm font-medium mb-1 text-gray-700">
                                        Upload File (optional)
                                    </label>
                                    <div className="flex items-center">
                                        <input
                                            type="file"
                                            onChange={handleFileUpload}
                                            accept=".txt,.pdf,.doc,.docx"
                                            className="w-full p-2 border rounded"
                                            disabled={isGeneratingNotes || isProcessingFile}
                                        />
                                        {uploadedFileName && (
                                            <button
                                                onClick={handleRemoveFile}
                                                className="ml-2 text-red-500 hover:text-red-700"
                                                disabled={isGeneratingNotes || isProcessingFile}
                                            >
                                                <MdDelete />
                                            </button>
                                        )}
                                    </div>
                                    {isProcessingFile && (
                                        <div className="mt-2 text-gray-500">
                                            <MdAutorenew className="animate-spin mr-1 inline-block" />
                                            Processing file...
                                        </div>
                                    )}
                                    {uploadedFileName && (
                                        <div className="mt-2 text-gray-500">
                                            <MdCheckCircle className="text-green-500 mr-1 inline-block" />
                                            {uploadedFileName}
                                        </div>
                                    )}
                                </div>
                            </div>
                        </div>
                        
                        <div className="p-4 border-t border-gray-200 flex justify-end gap-2">
                            <button
                                onClick={() => setShowAIModal(false)}
                                className="px-4 py-2 border border-gray-300 text-gray-700 rounded-md hover:bg-gray-50"
                                disabled={isGeneratingNotes}
                            >
                                Cancel
                            </button>
                            <button
                                onClick={handleGenerateNotes}
                                disabled={!aiGenerationParams.topic || isGeneratingNotes}
                                className={`px-4 py-2 bg-purple-600 text-white rounded-md hover:bg-purple-700 flex items-center gap-2 ${
                                    !aiGenerationParams.topic || isGeneratingNotes ? 'opacity-50 cursor-not-allowed' : ''
                                }`}
                            >
                                {isGeneratingNotes ? (
                                    <>
                                        <svg className="animate-spin -ml-1 mr-2 h-4 w-4 text-white" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
                                            <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                                            <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                                        </svg>
                                        Generating...
                                    </>
                                ) : (
                                    <>
                                        <MdOutlineLightbulb />
                                        Generate Notes
                                    </>
                                )}
                            </button>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
} 