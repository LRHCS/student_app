"use client";
import { useState, useCallback, useRef, useEffect } from "react";
import Link from "next/link";
import { v4 as uuidv4 } from 'uuid';
import dynamic from 'next/dynamic';
import { supabase } from "../../../../../../utils/supabase/client";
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
    MdArticle
} from 'react-icons/md';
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
    EMBED: 'embed'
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
    { type: 'link', icon: MdLink, label: 'Link' },
];

export default function NotesClient({ initialData }) {
    const [blocks, setBlocks] = useState(initialData.content);
    const [showBlockMenu, setShowBlockMenu] = useState(false);
    const [menuPosition, setMenuPosition] = useState({ x: 0, y: 0 });
    const [title, setTitle] = useState(initialData.title);
    const [isDrawingMode, setIsDrawingMode] = useState(false);
    const [pendingImageUrl, setPendingImageUrl] = useState(null);
    const [pasteIndex, setPasteIndex] = useState(null);
    const [isNoteLoaded, setIsNoteLoaded] = useState(true);
    const { draggedBlock, setDropTarget, setDropPosition, dropTarget } = useDrag();
    const [showMindMap, setShowMindMap] = useState(true);
    const [isSmallScreen, setIsSmallScreen] = useState(false);
    const mindMapRef = useRef(null);
    const [showShareDialog, setShowShareDialog] = useState(false);
    const [shareUrl, setShareUrl] = useState('');
    const [isSharing, setIsSharing] = useState(false);
    const { trackBlockFocus, isCollaborationEnabled, trackContentChange, blockContents, canEdit: collaborationCanEdit } = useCollaboration();
    const titleInputRef = useRef(null);
    const { user } = useUser();
    const [permissions, setPermissions] = useState(null);
    const [canEdit, setCanEdit] = useState(true);
    const [showExportMenu, setShowExportMenu] = useState(false);
    const [isExporting, setIsExporting] = useState(false);
    const exportButtonRef = useRef(null);
    const exportContainerRef = useRef(null);
    const [exportPreviewData, setExportPreviewData] = useState(null);
    const [showExportPreview, setShowExportPreview] = useState(false);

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
        if (!initialData.lessonId || !canEdit) return;

        const { error } = await supabase
            .from('lessons')
            .update({ content: JSON.stringify(updatedBlocks) })
            .eq('id', initialData.lessonId);

        if (error) {
            console.error('Error saving note:', error.message);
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

    const handleContainerClick = (e) => {
        if (e.target === e.currentTarget || 
            (e.target.classList && e.target.classList.contains('note-bottom-area'))) {
            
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
        
        if (e.clipboardData.files.length > 0) {
            const file = e.clipboardData.files[0];
            if (file.type.startsWith('image/')) {
                e.preventDefault();
                await handleImageUpload(file, index);
                return;
            }
        }

        const text = e.clipboardData.getData('text');
        if (text) {
            if (await isValidImageUrl(text)) {
                e.preventDefault();
                setPendingImageUrl(text);
                setPasteIndex(index);
                return;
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
            .update({ title: newTitle })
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

    return (
        <div className="flex flex-col bg-white h-screen overflow-hidden">
            <div className="sticky top-0 z-50 bg-gray-100 shadow-sm">
                <div className="flex items-center justify-between p-4 border-b border-gray-300">
                    <div>
                        <Link href={`/course/${initialData.courseTitle}/topic/${initialData.topicTitle}`} className="hover:underline flex gap-2 items-center">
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
                            : 'w-1/2'
                    } border-r border-gray-200 z-30 bg-white flex flex-col h-full`}
                >
                    <div className="note-content-container flex-1 overflow-y-auto">
                        {/* Drawing Layer */}
                        <div style={{ visibility: isDrawingMode ? 'visible' : 'hidden' }}>
                            <DrawingLayer isActive={isDrawingMode} lessonId={initialData.lessonId} />
                        </div>
                        
                        {/* Note Content */}
                        {isNoteLoaded ? (
                            <div 
                                className="flex-grow p-4 max-w-4xl mx-auto w-full"
                                onClick={handleContainerClick}
                                onPaste={handleContainerPaste}
                            >
                                <div className="min-h-full relative">
                                    {blocks.map((block, index) => (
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
                                        />
                                    ))}
                                    {/* Clickable area below last block */}
                                    <div 
                                        className="note-bottom-area min-h-[50vh] w-full cursor-text"
                                        onClick={handleContainerClick}
                                    />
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

                {/* Mind Map */}
                <div 
                    className={`${
                        isSmallScreen
                            ? showMindMap ? 'w-full' : 'hidden'
                            : 'w-1/2'
                    } border-l border-gray-200 bg-white z-10 overflow-hidden`}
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
        </div>
    );
} 