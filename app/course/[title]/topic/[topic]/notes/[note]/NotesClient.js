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
    MdShare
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
                return {
                    ...block,
                    type: newType,
                    properties: properties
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
                        <button
                            onClick={handleShareClick}
                            className="flex items-center px-3 py-1 text-sm bg-blue-600 text-white rounded-md hover:bg-blue-700 transition-colors"
                        >
                            <MdShare className="mr-1" />
                            Share
                        </button>
                    </div>
                </div>
                
                {/* Title input with collaboration tracking */}
                <div className="px-4 py-2 border-b border-gray-300 bg-transparent">
                    <input
                        ref={titleInputRef}
                        type="text"
                        value={title}
                        onChange={handleTitleChange}
                        className="text-2xl font-bold border-none outline-none w-full bg-transparent"
                        placeholder="Untitled"
                        data-block-id={`note-title-${initialData.lessonId}`}
                        onFocus={handleTitleFocus}
                    />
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
        </div>
    );
} 