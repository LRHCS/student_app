import { useState, useRef, useEffect } from 'react';
import CodeMirror from '@uiw/react-codemirror';
import { javascript } from '@codemirror/lang-javascript';
import Image from 'next/image';
import { 
    MdTitle, 
    MdFormatListBulleted, 
    MdCode, 
    MdImage, 
    MdLink,
    MdTextFields,
    MdFormatListNumbered,
    MdFormatQuote,
    MdOutlineTableChart,
    MdInfo,
    MdHorizontalRule,
    MdVideoLibrary,
    MdDragHandle,
    MdKeyboardArrowRight,
    MdAttachFile,
    MdFileDownload,
    MdEdit,
    MdDelete,
    MdClose,
    MdOutlineLibraryBooks
} from 'react-icons/md';
import { supabase } from '../../../../../../utils/supabase/client';
import { v4 as uuidv4 } from 'uuid';
import { useDrag } from '../../../../../../contexts/DragContext';
import { useCollaboration } from '../../../../../../contexts/CollaborationContext';
import { Button } from '../../../../../../components/ui/Button';
import MathBlock from './components/MathBlock';
import LessonLinkPicker from './components/LessonLinkPicker';
import { BiMath } from "react-icons/bi";
import { BsTable, BsFileEarmark, BsEmojiSmile } from 'react-icons/bs';
import { FaChalkboard } from "react-icons/fa";
import { AiOutlineFunction } from 'react-icons/ai';
import Link from 'next/link';

// Block options organized by categories to match the image
const BLOCK_CATEGORIES = [
    {
        name: "Headings",
        options: [
            { type: 'heading', icon: MdTitle, label: 'Heading 1', description: 'Top-level heading' },
            { type: 'heading', icon: MdTitle, label: 'Heading 2', properties: { level: 'h2' }, description: 'Key section heading' },
            { type: 'heading', icon: MdTitle, label: 'Heading 3', properties: { level: 'h3' }, description: 'Subsection and group heading' },
        ]
    },
    {
        name: "Basic blocks",
        options: [
            { type: 'numbered-list', icon: MdFormatListNumbered, label: 'Numbered List', description: 'List with ordered items' },
            { type: 'bullet-list', icon: MdFormatListBulleted, label: 'Bullet List', description: 'List with unordered items' },
            { type: 'checklist', icon: MdFormatListBulleted, label: 'Check List', description: 'List with checkboxes' },
            { type: 'text', icon: MdTextFields, label: 'Paragraph', description: 'The body of your document' },
            { type: 'code', icon: MdCode, label: 'Code Block', description: 'Code block with syntax highlighting' },
            { type: 'table', icon: BsTable, label: 'Table', description: 'Table with editable cells' },
        ]
    },
    {
        name: "Media",
        options: [
            { type: 'image', icon: MdImage, label: 'Image', description: 'Resizable image with caption' },
            { type: 'embed', icon: MdVideoLibrary, label: 'Video', description: 'Resizable video with caption' },
            { type: 'file', icon: BsFileEarmark, label: 'File', description: 'Embedded file' },
            { type: 'math', icon: AiOutlineFunction, label: 'LaTeX Equation', description: 'Mathematical equations' },
            { type: 'lesson-link', icon: MdOutlineLibraryBooks, label: 'Lesson Link', description: 'Link to another lesson' },
        ]
    },
    {
        name: "Others",
        options: [
            { type: 'callout', icon: BsEmojiSmile, label: 'Emoji', description: 'Search for and insert an emoji' },
        ]
    }
];

// Flatten options for filtering
const BLOCK_OPTIONS = BLOCK_CATEGORIES.flatMap(category => 
    category.options.map(option => ({
        ...option,
        category: category.name
    }))
);

const calculateAspectRatio = (width, height) => {
    return (height / width) * 100;
};

const BlockRenderer = ({ 
    block, 
    onChange, 
    onRemove,
    onEnterPress,
    onBackspacePress,
    onSlashCommand,
    index,
    isLastBlock,
    onTransformBlock,
    onFocusNext,
    onFocusPrevious,
    listNumber,
    allowDelete,
    isNoteLoaded,
    onMoveBlock,
    canEdit = true,
    fetchLessons = async () => [],
    currentLessonId = null
}) => {
    const [isEditing, setIsEditing] = useState(false);
    const [filePreviewContent, setFilePreviewContent] = useState(null);
    const [isPreviewLoading, setIsPreviewLoading] = useState(false);
    const [showCommandPalette, setShowCommandPalette] = useState(false);
    const [isImageModalOpen, setIsImageModalOpen] = useState(false);
    const [imageSize, setImageSize] = useState({ width: '80%', height: 'auto' });
    const imageModalRef = useRef(null);
    const inputRef = useRef(null);
    const [selectedOptionIndex, setSelectedOptionIndex] = useState(0);
    const paletteRef = useRef(null);
    const [aspectRatio, setAspectRatio] = useState(null);
    const containerRef = useRef(null);
    const [user, setUser] = useState(null);
    const [loading, setLoading] = useState(true);
    const [commandQuery, setCommandQuery] = useState('');
    const [isLessonPickerOpen, setIsLessonPickerOpen] = useState(false);
    const [availableLessons, setAvailableLessons] = useState([]);
    const { 
        draggedBlock,
        setDraggedBlock,
        draggedIndex,
        setDraggedIndex,
        dropTarget,
        setDropTarget,
        dropPosition,
        setDropPosition
    } = useDrag();
    const { trackBlockFocus, isCollaborationEnabled, trackContentChange, blockContents } = useCollaboration();
    const [isToggleOpen, setIsToggleOpen] = useState(false);
    const [localContent, setLocalContent] = useState(block.content);
    const [isMathEditing, setIsMathEditing] = useState(false);
    const textareaRef = useRef(null);

    const filteredOptions = BLOCK_OPTIONS.filter(option =>
        option.label.toLowerCase().includes(commandQuery.toLowerCase())
    );

    // Prevent event propagation to parent when interacting with block content
    const handleContentClick = (e) => {
        // Stop propagation to prevent triggering the parent's onClick handler
        // when interacting with the actual block content
        e.stopPropagation();
    };

    useEffect(() => {
        getProfile();
    }, []);
    useEffect(() => {
        if (inputRef.current && block.content === '') {
            inputRef.current.focus();
        }
    }, [block.type]);

    useEffect(() => {
        if (showCommandPalette) {
            setSelectedOptionIndex(0);
        }
    }, [showCommandPalette]);

    useEffect(() => {
        const handleResize = () => {
            if (containerRef.current) {
                const container = containerRef.current;
                const originalWidth = container.offsetWidth;
                const originalHeight = container.offsetHeight;
                setAspectRatio(calculateAspectRatio(originalWidth, originalHeight));
            }
        };

        handleResize();
        window.addEventListener('resize', handleResize);
        return () => window.removeEventListener('resize', handleResize);
    }, []);

    useEffect(() => {
        if (block.type === 'toggle') {
            setIsToggleOpen(block.properties?.isOpen || false);
        }
    }, [block.type, block.properties?.isOpen]);

    useEffect(() => {
        if (inputRef.current) {
            adjustTextareaHeight(inputRef.current);
        }
    }, [block.content]);

    useEffect(() => {
        const handleResize = () => {
            if (inputRef.current) {
                adjustTextareaHeight(inputRef.current);
            }
        };

        window.addEventListener('resize', handleResize);
        
        handleResize();
        
        return () => window.removeEventListener('resize', handleResize);
    }, []);

    useEffect(() => {
        if (isCollaborationEnabled && blockContents[block.id]) {
            if (document.activeElement !== inputRef.current) {
                onChange(blockContents[block.id].content, block.properties);
            }
        }
    }, [blockContents, block.id]);

    const adjustTextareaHeight = (element) => {
        if (element) {
            // Store the current scroll position
            const scrollPos = window.scrollY;
            
            // Reset the height first
            element.style.height = 'auto';
            
            // Set a minimum height
            const minHeight = 24; // Roughly one line of text
            
            // Calculate the scroll height and add a small buffer
            const newHeight = Math.max(element.scrollHeight, minHeight);
            
            // Set the new height
            element.style.height = `${newHeight}px`;
            
            // Restore scroll position
            window.scrollTo(0, scrollPos);
        }
    };

    const handleKeyDown = (e) => {
        const isListType = ['bullet-list', 'numbered-list', 'checklist'].includes(block.type);

        // Handle Enter key for file blocks
        if (block.type === 'file' && e.key === 'Enter') {
            e.preventDefault();
            onEnterPress(index);
            return;
        }

        // Handle Notion-like shortcuts
        if (block.type === 'text' && block.content) {
            const shortcuts = {
                '>': { type: 'quote' },
                '-': { type: 'bullet-list' },
                '#': { type: 'heading' },
                '##': { type: 'heading', properties: { level: 'h2' } },
                '###': { type: 'heading', properties: { level: 'h3' } },
                '---': { type: 'divider' },
                '```': { type: 'code' },
                '$': { type: 'math' }
            };

            // Check for shortcuts at the start of the line
            for (const [shortcut, blockType] of Object.entries(shortcuts)) {
                if (block.content === shortcut || block.content.startsWith(`${shortcut} `)) {
                    e.preventDefault();
                    // Extract content without the shortcut
                    const newContent = block.content.slice(shortcut.length).trim();
                    
                    // Transform the block type and update content in one step
                    // Pass the cleaned content without the shortcut character
                    onTransformBlock(index, blockType.type, {
                        ...blockType.properties,
                        content: newContent // Pass the cleaned content to transformBlock
                    });
                    
                    // Focus on the input after transformation
                    setTimeout(() => {
                        if (inputRef.current) {
                            inputRef.current.focus();
                            // Place cursor at the end of content
                            const length = inputRef.current.value.length;
                            inputRef.current.setSelectionRange(length, length);
                        }
                    }, 0);
                    return;
                }
            }
        }

        // Handle Tab for list items
        if (isListType && e.key === 'Tab') {
            e.preventDefault();
            
            // Get the current block's properties
            const currentIndent = block.properties?.indent || 0;
            
            // Shift + Tab decreases indent, Tab increases indent
            const newIndent = e.shiftKey 
                ? Math.max(0, currentIndent - 1) 
                : Math.min(2, currentIndent + 1);
            
            // Update the block's properties with new indent level
            onChange(block.content, { 
                ...block.properties, 
                indent: newIndent 
            });
            return;
        }

        if (showCommandPalette) {
            switch (e.key) {
                case 'ArrowDown':
                    e.preventDefault();
                    setSelectedOptionIndex((prev) =>
                        prev < filteredOptions.length - 1 ? prev + 1 : prev
                    );
                    break;
                case 'ArrowUp':
                    e.preventDefault();
                    setSelectedOptionIndex((prev) =>
                        prev > 0 ? prev - 1 : prev
                    );
                    break;
                case 'Enter':
                    e.preventDefault();
                    if (filteredOptions.length > 0) {
                        handleOptionClick(filteredOptions[selectedOptionIndex]);
                    }
                    break;
                case 'Escape':
                    e.preventDefault();
                    setShowCommandPalette(false);
                    setCommandQuery('');
                    break;
                case 'Backspace':
                    e.preventDefault();
                    setCommandQuery(prev => prev.slice(0, -1));
                    break;
                default:
                    if (e.key.length === 1 && !e.ctrlKey && !e.metaKey) {
                        e.preventDefault();
                        setCommandQuery(prev => prev + e.key);
                    }
                    break;
            }
            return;
        }

        if (block.type === 'checklist') {
            if (e.key === 'Enter' && !e.shiftKey) {
                e.preventDefault();
                if (block.content === '') {
                    onBackspacePress(index);
                } else {
                    onEnterPress(index, {
                        type: 'checklist',
                        content: '',
                        properties: { checked: false }
                    });
                }
                return;
            }
        }

        if (['bullet-list', 'numbered-list', 'checklist'].includes(block.type)) {
            if (e.key === 'Enter' && !e.shiftKey) {
                e.preventDefault();
                if (block.content === '') {
                    onBackspacePress(index);
                    setTimeout(() => onFocusNext(index), 0);
                } else {
                    onEnterPress(index, {
                        type: block.type,
                        content: '',
                        properties: block.type === 'checklist' ? { checked: false } : {}
                    });
                }
                return;
            }
        }

        if (e.key === 'Enter' && !e.shiftKey) {
            e.preventDefault();
            onEnterPress(index);
        }

        if (e.key === 'Backspace' && block.content === '' && allowDelete) {
            e.preventDefault();
            onBackspacePress(index);
        }

        if (e.key === '/' && block.content === '') {
            e.preventDefault();
            setShowCommandPalette(true);
            onSlashCommand(index);
        }

        if (e.key === 'ArrowUp' && !e.shiftKey) {
            e.preventDefault();
            onFocusPrevious(index);
            return;
        }

        if (e.key === 'ArrowDown' && !e.shiftKey) {
            e.preventDefault();
            onFocusNext(index);
            return;
        }
    };

    const handleOptionClick = (option) => {
        setShowCommandPalette(false);
        setCommandQuery('');
        onTransformBlock(index, option.type, option.properties);
        
        if (option.type === 'divider') {
            setTimeout(() => {
                onFocusNext(index);
            }, 0);
        }
    };

    useEffect(() => {
        if (showCommandPalette && paletteRef.current) {
            const selectedElement = paletteRef.current.children[selectedOptionIndex];
            if (selectedElement) {
                selectedElement.scrollIntoView({
                    block: 'nearest',
                    behavior: 'smooth'
                });
            }
        }
    }, [selectedOptionIndex, showCommandPalette]);

    useEffect(() => {
        if (inputRef.current && block.type !== 'code') {
            adjustTextareaHeight(inputRef.current);
        }
    }, [block.content, block.type]);

    async function getProfile() {
        try {
            const { data: { user } } = await supabase.auth.getUser();

            if (user) {
                let { data, error, status } = await supabase
                    .from("profiles")
                    .select(`id, display_name, avatar`)
                    .eq("id", user.id)
                    .single();

                if (error && status !== 406) {
                    throw error;
                }

                if (data) {
                    setUser({...data, id: user.id});
                }
            }
        } catch (error) {
            console.error('Error loading profile:', error.message);
        } finally {
            setLoading(false);
        }
    }

    const handleImageUpload = async (file) => {
        try {
            if (!file) return;
            if (!user?.id) {
                throw new Error('Please sign in to upload images');
            }

            // Generate unique file path
            const fileExt = file.name.split(".").pop();
            const fileName = `${Date.now()}.${fileExt}`;
            const filePath = `${user.id}/${fileName}`;

            // Upload file to Supabase
            const { error: uploadError } = await supabase.storage
                .from("screenshot")
                .upload(filePath, file);

            if (uploadError) {
                throw uploadError;
            }

            // Get public URL
            const { data: urlData } = supabase.storage
                .from("screenshot")
                .getPublicUrl(filePath);

            // Update block content with the public URL
            onChange(urlData.publicUrl);
            setIsEditing(false);

        } catch (error) {
            console.error('Error uploading image:', error);
            alert(error.message || 'Error uploading image');
        }
    };

    const handleFileUpload = async (file) => {
        try {
            if (!file) return;
            if (!user?.id) {
                throw new Error('Please sign in to upload files');
            }

            // Validate file size (e.g., 100MB limit)
            const MAX_FILE_SIZE = 100 * 1024 * 1024; // 100MB in bytes
            if (file.size > MAX_FILE_SIZE) {
                throw new Error('File size exceeds 100MB limit');
            }

            // Generate unique file path with original file extension
            const fileExt = file.name.split('.').pop().toLowerCase();
            const uniqueId = uuidv4();
            const fileName = `${uniqueId}-${file.name.replace(/[^a-zA-Z0-9.-]/g, '_')}`;
            const filePath = `${user.id}/${fileName}`;

            // Show upload progress (you can add a progress indicator in the UI)
            const { error: uploadError, data } = await supabase.storage
                .from("file")
                .upload(filePath, file);

            if (uploadError) {
                throw uploadError;
            }

            // Get public URL with custom cache settings
            const { data: urlData } = supabase.storage
                .from("file")
                .getPublicUrl(filePath);

            // Update block with comprehensive file metadata
            onChange('', {
                ...block.properties,
                fileUrl: urlData.publicUrl,
                fileName: file.name,
                fileSize: file.size,
                fileType: file.type,
                uploadDate: new Date().toISOString(),
                filePath: filePath, // Store for deletion reference
                mimeCategory: file.type.split('/')[0], // 'image', 'video', 'audio', etc.
            });

        } catch (error) {
            console.error('Error uploading file:', error);
            alert(error.message || 'Error uploading file');
        }
    };

    const handleFilePreview = async () => {
        try {
            setIsPreviewLoading(true);
            if (isPdfFile(block.properties.fileName)) {
                window.open(block.properties.fileUrl, '_blank');
                setIsPreviewLoading(false);
                return;
            } else if (isAudioFile(block.properties.fileName) || isVideoFile(block.properties.fileName)) {
                setFilePreviewContent('media');
                setIsPreviewLoading(false);
                return;
            }

            const response = await fetch(block.properties.fileUrl);
            const text = await response.text();
            setFilePreviewContent(text);
        } catch (error) {
            console.error('Error previewing file:', error);
            alert('Unable to preview this file');
        } finally {
            setIsPreviewLoading(false);
        }
    };

    const isTextFile = (fileName) => {
        const textExtensions = [
            'txt', 'md', 'markdown', 'js', 'jsx', 'ts', 'tsx', 
            'html', 'css', 'json', 'yml', 'yaml', 'xml', 'csv',
            'py', 'java', 'rb', 'c', 'cpp', 'h', 'hpp', 'sql'
        ];
        const extension = fileName?.split('.').pop()?.toLowerCase();
        return textExtensions.includes(extension);
    };

    const isPdfFile = (fileName) => {
        return fileName?.toLowerCase().endsWith('.pdf');
    };

    const isAudioFile = (fileName) => {
        const audioExtensions = ['mp3', 'wav', 'ogg', 'm4a', 'aac'];
        const extension = fileName?.split('.').pop()?.toLowerCase();
        return audioExtensions.includes(extension);
    };

    const isVideoFile = (fileName) => {
        const videoExtensions = ['mp4', 'webm', 'mov', 'avi', 'mkv'];
        const extension = fileName?.split('.').pop()?.toLowerCase();
        return videoExtensions.includes(extension);
    };

    const isValidFileType = (file) => {
        const allowedTypes = [
            'image/',
            'video/',
            'audio/',
            'application/pdf',
            'text/',
            'application/json',
            'application/javascript',
            'application/xml'
        ];
        return allowedTypes.some(type => file.type.startsWith(type));
    };

    // First, add a utility function for validating URLs
    const isValidUrl = (string) => {
        try {
            new URL(string);
            return true;
        } catch (_) {
            return false;
        }
    };

    // Add a function to extract domain name from URL
    const extractDomain = (url) => {
        try {
            const hostname = new URL(url).hostname;
            return hostname.replace('www.', '');
        } catch (_) {
            return '';
        }
    };

    const renderInput = () => {
        const commonProps = {
            ref: inputRef,
            value: block.content,
            onChange: (e) => {
                handleContentChange(e.target.value);
                adjustTextareaHeight(e.target);
            },
            onKeyDown: handleKeyDown,
            onClick: handleContentClick,
            onPaste: handlePaste,
            className: `w-full p-2 border-none focus:ring-0 resize-none min-h-[24px] whitespace-pre-wrap break-words ${!canEdit ? 'cursor-not-allowed bg-gray-50' : ''}`,
            style: { overflow: 'hidden' },
            rows: 1,
            readOnly: !canEdit,
            disabled: !canEdit
        };

        switch (block.type) {   
            case 'text':
                return <textarea {...commonProps} className={`${commonProps.className} bg-transparent`} />;
            case 'heading':
                return (
                    <textarea
                        {...commonProps}
                        className={`${commonProps.className} ${
                            block.properties.level === 'h2' ? 'text-2xl font-bold' :
                            block.properties.level === 'h3' ? 'text-xl font-bold' :
                            'text-3xl font-bold'
                        }`}
                    />
                );
            case 'code':
                return (
                    <div className="relative group">
                        <CodeMirror
                            value={block.content}
                            height="200px"
                            extensions={[javascript()]}
                            onChange={(value) => handleContentChange(value)}
                            className="border rounded"
                        />
                        <button
                            onClick={(e) => {
                                e.preventDefault();
                                onRemove();
                            }}
                            className="absolute right-2 top-2 opacity-0 group-hover:opacity-100"
                        >
                            ×
                        </button>
                    </div>
                );
            case 'image':
                return (
                    <div className="relative group">
                        <div className="p-2">
                            {isEditing ? (
                                <div className="grid place-items-center">
                                    <div className="w-full max-w-md p-4 bg-white rounded-lg shadow">
                                        <h3 className="text-lg font-semibold mb-2">Add Image</h3>
                                        <input
                                            type="text"
                                            value={block.content}
                                            onChange={(e) => handleContentChange(e.target.value)}
                                            onPaste={handlePaste}
                                            onKeyDown={(e) => {
                                                if (e.key === 'Enter') {
                                                    e.preventDefault();
                                                    setIsEditing(false);
                                                }
                                            }}
                                            className="w-full p-2 border rounded"
                                            placeholder="Paste image URL..."
                                        />
                                        <div className="text-center text-gray-500">- or -</div>
                                        <div className="flex flex-col gap-2">
                                            {loading ? (
                                                <div className="flex items-center justify-center">
                                                    <div className="w-16 h-16 border-8 border-blue-500 border-t-transparent rounded-full animate-spin"></div>
                                                </div>
                                            ) : user ? (
                                                <input
                                                    type="file"
                                                    accept="image/*"
                                                    onChange={(e) => handleImageUpload(e.target.files[0])}
                                                    className="w-full p-2 border rounded"
                                                />
                                            ) : (
                                                <div className="text-center text-red-500">
                                                    Please sign in to upload images
                                                </div>
                                            )}
                                        </div>
                                        <div className="flex justify-end gap-2">
                                            <button
                                                onClick={() => setIsEditing(false)}
                                                className="px-4 py-2 text-sm bg-blue-500 text-white rounded hover:bg-blue-600"
                                            >
                                                Add Image
                                            </button>
                                        </div>
                                    </div>
                                </div>
                            ) : (
                                <div>
                                    {block.content ? (
                                        <div 
                                            className="flex justify-center items-center py-4 !bg-transparent mx-auto"
                                            ref={containerRef}
                                        >
                                            <div 
                                                className="relative cursor-pointer"
                                                style={{
                                                    maxWidth: '100%',
                                                    height: 'auto',
                                                }}
                                            >
                                                <img
                                                    src={block.content}
                                                    alt="Block image"
                                                    className="max-w-full h-auto mx-auto"
                                                    onClick={handleImageClick}
                                                    onError={() => {
                                                        handleContentChange('');
                                                        setIsEditing(true);
                                                    }}
                                                />
                                                <div className="absolute inset-0 bg-opacity-0 hover:bg-opacity-10 transition-all">
                                                    <div className="absolute inset-0 flex items-center justify-center opacity-0 hover:opacity-100">
                                                        <span className="text-white bg-black bg-opacity-50 px-3 py-1 rounded">
                                                            Click to enlarge
                                                        </span>
                                                    </div>
                                                </div>
                                            </div>
                                        </div>
                                    ) : (
                                        <button
                                            onClick={() => setIsEditing(true)}
                                            className="w-full p-8 border-2 border-dashed rounded hover:bg-gray-50 transition-colors"
                                        >
                                            <div className="flex flex-col items-center gap-2 text-gray-500">
                                                <MdImage className="text-3xl" />
                                                <span>Click to add image URL</span>
                                            </div>
                                        </button>
                                    )}
                                </div>
                            )}
                        </div>
                        <button
                            onClick={(e) => {
                                e.preventDefault();
                                onRemove();
                            }}
                            className="absolute right-2 top-2 opacity-0 group-hover:opacity-100 bg-black bg-opacity-50 text-white rounded-full w-6 h-6 flex items-center justify-center"
                        >
                            ×
                        </button>
                        {isImageModalOpen && (
                            <div 
                                className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50"
                                onClick={() => setIsImageModalOpen(false)}
                            >
                                <div 
                                    ref={imageModalRef}
                                    className="relative bg-white p-4 rounded-lg"
                                    onClick={(e) => e.stopPropagation()}
                                    style={{
                                        width: imageSize.width,
                                        height: imageSize.height,
                                        resize: 'both',
                                        overflow: 'hidden'
                                    }}
                                >
                                    <img
                                        src={block.content}
                                        alt="Enlarged image"
                                        className="w-full h-full object-contain"
                                    />
                                    <button
                                        onClick={() => setIsImageModalOpen(false)}
                                        className="absolute top-2 right-2 text-white bg-black bg-opacity-50 rounded-full w-8 h-8 flex items-center justify-center hover:bg-opacity-70"
                                    >
                                        ×
                                    </button>
                                    <div 
                                        className="absolute bottom-2 right-2 w-4 h-4 cursor-se-resize"
                                        onMouseDown={(e) => {
                                            const handleMouseMove = (moveEvent) => {
                                                handleImageResize(moveEvent);
                                            };
                                            
                                            const handleMouseUp = () => {
                                                document.removeEventListener('mousemove', handleMouseMove);
                                                document.removeEventListener('mouseup', handleMouseUp);
                                            };
                                            
                                            document.addEventListener('mousemove', handleMouseMove);
                                            document.addEventListener('mouseup', handleMouseUp);
                                        }}
                                    >
                                        <div className="w-0 h-0 border-t-8 border-r-8 border-transparent border-r-gray-400" />
                                    </div>
                                </div>
                            </div>
                        )}
                    </div>
                );
            case 'link':
                // URL validation
                const url = block.content;
                const isValid = isValidUrl(url);
                const domain = isValid ? extractDomain(url) : '';
                const title = block.properties?.title || domain;
                const description = block.properties?.description || '';
                const favicon = `https://www.google.com/s2/favicons?domain=${domain}&sz=32`;
                
                return (
                    <div className="relative group">
                        <div className={`p-4 ${isValid ? 'border border-gray-200' : 'border border-red-200 bg-red-50'} rounded-lg hover:shadow-md transition-shadow duration-200`}>
                            {!isValid && url.trim() !== '' && (
                                <div className="text-red-500 text-sm mb-2">
                                    Please enter a valid URL (include https://)
                                </div>
                            )}
                            <div className="flex gap-3">
                                {isValid && (
                                    <div className="flex-shrink-0">
                                        <img src={favicon} alt="" className="w-5 h-5" />
                                    </div>
                                )}
                                <div className="flex-grow space-y-2">
                                    <div className="flex items-start justify-between">
                                        <input
                                            type="text"
                                            value={block.properties?.title || ''}
                                            onChange={(e) => handleContentChange(url, { ...block.properties, title: e.target.value })}
                                            className="font-medium text-blue-600 border-none focus:ring-0 bg-transparent w-full"
                                            placeholder="Website title..."
                                        />
                                        {isValid && (
                                            <a 
                                                href={url} 
                                                target="_blank" 
                                                rel="noopener noreferrer" 
                                                className="ml-2 p-1 text-gray-500 hover:text-gray-800 rounded hover:bg-gray-100"
                                                onClick={(e) => e.stopPropagation()}
                                            >
                                                <MdLink className="text-lg" />
                                            </a>
                                        )}
                                    </div>
                                    <input
                                        type="text"
                                        value={block.properties?.description || ''}
                                        onChange={(e) => handleContentChange(url, { ...block.properties, description: e.target.value })}
                                        className="text-sm text-gray-500 border-none focus:ring-0 bg-transparent w-full"
                                        placeholder="Add a description..."
                                    />
                                    <input
                                        ref={inputRef}
                                        type="text"
                                        value={url}
                                        onChange={(e) => handleContentChange(e.target.value, block.properties)}
                                        onKeyDown={handleKeyDown}
                                        onPaste={handlePasteUrl}
                                        className="text-sm text-gray-500 border-none focus:ring-0 bg-transparent w-full"
                                        placeholder="Paste or type URL... (e.g. https://example.com)"
                                    />
                                </div>
                            </div>
                        </div>
                    </div>
                );
            case 'embed':
                return (
                    <div className="relative group">
                        <div className="p-2">
                            {isEditing ? (
                                <div className="flex flex-col gap-2">
                                    <input
                                        ref={inputRef}
                                        type="text"
                                        value={block.content}
                                        onChange={(e) => handleContentChange(e.target.value)}
                                        onKeyDown={(e) => {
                                            if (e.key === 'Enter') {
                                                e.preventDefault();
                                                setIsEditing(false);
                                            }
                                        }}
                                        className="w-full p-2 border rounded"
                                        placeholder="Paste YouTube URL (e.g., https://www.youtube.com/watch?v=...)"
                                        autoFocus
                                    />
                                    <button
                                        onClick={() => setIsEditing(false)}
                                        className="self-end px-4 py-2 bg-blue-500 text-white rounded hover:bg-blue-600"
                                    >
                                        Embed
                                    </button>
                                </div>
                            ) : (
                                <div 
                                    className="relative flex justify-center w-full"
                                    style={{
                                        paddingBottom: '56.25%', // 16:9 aspect ratio
                                    }}
                                    onClick={() => !block.content && setIsEditing(true)}
                                >
                                    {block.content ? (
                                        <iframe
                                            src={getEmbedUrl(block.content)}
                                            className="absolute top-0 left-0 w-full h-full rounded"
                                            frameBorder="0"
                                            allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                                            allowFullScreen
                                        />
                                    ) : (
                                        <div className="absolute top-0 left-0 w-full h-full flex items-center justify-center bg-gray-100 text-gray-500">
                                            <div className="flex flex-col items-center gap-2">
                                                <MdVideoLibrary className="text-3xl" />
                                                <span>Click to add YouTube URL</span>
                                            </div>
                                        </div>
                                    )}
                                </div>
                            )}
                        </div>
                        <button
                            onClick={(e) => {
                                e.preventDefault();
                                onRemove();
                            }}
                            className="absolute right-2 top-2 opacity-0 group-hover:opacity-100 bg-black bg-opacity-50 text-white rounded-full w-6 h-6 flex items-center justify-center"
                        >
                            ×
                        </button>
                    </div>
                );
            case 'callout':
                return (
                    <div className="relative group">
                        <div className="p-4 bg-blue-50 rounded-lg flex gap-3">
                            <MdInfo className="text-blue-500 text-xl flex-shrink-0" />
                            <textarea
                                ref={inputRef}
                                value={block.content}
                                onChange={(e) => {
                                    handleContentChange(e.target.value);
                                    adjustTextareaHeight(e.target);
                                }}
                                onKeyDown={handleKeyDown}
                                className="w-full border-none focus:ring-0 bg-transparent resize-none overflow-hidden"
                                placeholder="Add a callout..."
                            />
                        </div>
                        <button 
                            onClick={(e) => {
                                e.preventDefault();
                                onRemove();
                            }}
                            className="absolute right-2 top-2 opacity-0 group-hover:opacity-100 bg-black bg-opacity-50 text-white rounded-full w-6 h-6 flex items-center justify-center"
                        >
                            ×
                        </button>
                    </div>
                );
            case 'divider':
                return (
                    <div className="relative group py-4">
                        <hr className="border-gray-300" />
                        <input
                            type="text"
                            className="w-0 h-0 opacity-0 absolute"
                            ref={inputRef}
                            onKeyDown={handleKeyDown}
                            autoFocus
                        />
                    </div>
                );
            case 'bullet-list':
                return (
                    <div className="flex items-start gap-2 w-full">
                        <div 
                            style={{ 
                                paddingLeft: `${(block.properties?.indent || 0) * 16}px` 
                            }} 
                            className="flex items-start gap-2 w-full"
                        >
                            <span className="text-gray-400 leading-[1.5] flex-shrink-0">•</span>
                            <textarea
                                ref={inputRef}
                                value={block.content}
                                onChange={(e) => {
                                    handleContentChange(e.target.value, block.properties);
                                    adjustTextareaHeight(e.target);
                                }}
                                onInput={(e) => adjustTextareaHeight(e.target)}
                                onKeyDown={handleKeyDown}
                                className="w-full resize-none overflow-hidden border-none focus:ring-0 p-0 leading-[1.5] min-h-[1.5em] bg-transparent"
                                placeholder="List item..."
                            />
                        </div>
                    </div>
                );
            case 'numbered-list':
                return (
                    <div className="flex items-start gap-2 w-full">
                        <div 
                            style={{ 
                                paddingLeft: `${(block.properties?.indent || 0) * 16}px` 
                            }} 
                            className="flex items-start gap-2 w-full"
                        >
                            <span className="text-gray-400 leading-[1.5] min-w-[1.5em] flex-shrink-0">{listNumber}.</span>
                            <textarea
                                ref={inputRef}
                                value={block.content}
                                onChange={(e) => {
                                    handleContentChange(e.target.value, block.properties);
                                    adjustTextareaHeight(e.target);
                                }}
                                onInput={(e) => adjustTextareaHeight(e.target)}
                                onKeyDown={handleKeyDown}
                                className="w-full resize-none overflow-hidden border-none focus:ring-0 p-0 leading-[1.5] min-h-[1.5em] bg-transparent"
                                placeholder="List item..."
                            />
                        </div>
                    </div>
                );
            case 'checklist':
                return (
                    <div className="relative group w-full">
                        <div className="flex items-start gap-2 w-full">
                            <input
                                type="checkbox"
                                checked={block.properties.checked || false}
                                onChange={(e) =>
                                    handleContentChange(block.content, { ...block.properties, checked: e.target.checked })
                                }
                                className="h-4 w-4 cursor-pointer mt-[0.25em] border-gray-400"
                                onClick={(e) => e.stopPropagation()}
                                tabIndex="-1"
                            />
                            <textarea
                                ref={inputRef}
                                value={block.content}
                                onChange={(e) => {
                                    handleContentChange(e.target.value, block.properties);
                                    adjustTextareaHeight(e.target);
                                }}
                                onInput={(e) => adjustTextareaHeight(e.target)}
                                onKeyDown={handleKeyDown}
                                className="w-full resize-none border-none focus:ring-0 bg-transparent p-0 leading-[1.5] min-h-[1em]"
                                placeholder="List item..."
                            />
                        </div>
                    </div>
                );
            case 'quote':
                return (
                    <div className="relative group">
                        <div className="pl-4 border-l-4 border-gray-300">
                            <textarea
                                ref={inputRef}
                                value={block.content}
                                onChange={(e) => {
                                    handleContentChange(e.target.value);
                                    adjustTextareaHeight(e.target);
                                }}
                                onKeyDown={handleKeyDown}
                                className="w-full border-none focus:ring-0 bg-transparent italic resize-none overflow-hidden"
                                placeholder="Enter quote..."
                            />
                        </div>
                    </div>
                );
            case 'table':
                return (
                    <div className="relative group">
                        <div className="overflow-x-auto max-w-full">
                            <table className="w-full border-collapse">
                                <tbody>
                                    {(block.properties.rows || [[]]).map((row, rowIndex) => (
                                        <tr key={rowIndex}>
                                            {row.map((cell, cellIndex) => (
                                                <td 
                                                    key={cellIndex} 
                                                    className="p-2 border border-gray-200"
                                                >
                                                    <input
                                                        data-row={rowIndex}
                                                        data-cell={cellIndex}
                                                        type="text"
                                                        value={cell}
                                                        onChange={(e) => {
                                                            const newRows = [...block.properties.rows];
                                                            newRows[rowIndex][cellIndex] = e.target.value;
                                                            handleContentChange(block.content, { ...block.properties, rows: newRows });
                                                        }}
                                                        onKeyDown={(e) => handleTableKeyDown(e, rowIndex, cellIndex, e.target)}
                                                        className="w-full border-none focus:ring-0 bg-transparent"
                                                    />
                                                </td>
                                            ))}
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                            <div className="flex justify-end gap-2 p-2 border-t">
                                <button
                                    onClick={() => {
                                        const newRows = [...(block.properties.rows || [['']])];
                                        newRows.push(new Array(newRows[0].length).fill(''));
                                        handleContentChange(block.content, { ...block.properties, rows: newRows });
                                    }}
                                    className="px-2 py-1 text-sm bg-gray-100 rounded hover:bg-gray-200"
                                >
                                    Add Row
                                </button>
                                <button
                                    onClick={() => {
                                        const newRows = block.properties.rows || [['']];
                                        newRows.forEach(row => row.push(''));
                                        handleContentChange(block.content, { ...block.properties, rows: newRows });
                                    }}
                                    className="px-2 py-1 text-sm bg-gray-100 rounded hover:bg-gray-200"
                                >
                                    Add Column
                                </button>
                            </div>
                        </div>
                    </div>
                );
            case 'toggle':
                return (
                    <div className="group relative">
                        <div className="flex items-start gap-2">
                            <button
                                onClick={handleToggleClick}
                                className="mt-[0.2em] p-1 rounded hover:bg-gray-100 transition-colors"
                            >
                                <MdKeyboardArrowRight 
                                    className={`transform transition-transform ${
                                        isToggleOpen ? 'rotate-90' : ''
                                    }`}
                                />
                            </button>
                            <textarea
                                ref={inputRef}
                                value={block.content}
                                onChange={(e) => {
                                    handleContentChange(e.target.value, block.properties);
                                    adjustTextareaHeight(e.target);
                                }}
                                onInput={(e) => adjustTextareaHeight(e.target)}
                                onKeyDown={handleKeyDown}
                                className="w-full resize-none overflow-hidden bg-transparent  border-none focus:ring-0 p-0 leading-[1.5] min-h-[1em]"
                                placeholder="Toggle header..."
                            />
                        </div>
                        {isToggleOpen && (
                            <div className="pl-7 mt-1 border-l-2 border-gray-200">
                                <textarea
                                    value={block.properties?.content || ''}
                                    onChange={(e) => {
                                        handleContentChange(block.content, {
                                            ...block.properties,
                                            content: e.target.value
                                        });
                                        adjustTextareaHeight(e.target);
                                    }}
                                    onInput={(e) => adjustTextareaHeight(e.target)}
                                    className="w-full resize-none overflow-hidden bg-transparent border-none focus:ring-0 p-0 leading-[1.5] min-h-[1em]"
                                    placeholder="Toggle content..."
                                />
                            </div>
                        )}
                    </div>
                );
            case 'file':
                return (
                    <div className="group relative mb-2">
                        {/* Add delete button that shows on hover */}
                        <button
                            onClick={(e) => {
                                e.preventDefault();
                                onRemove();
                            }}
                            className="absolute -right-6 top-0 opacity-0 group-hover:opacity-100 p-1 text-red-500 hover:text-red-700"
                        >
                            ×
                        </button>
                        
                        <input
                            ref={inputRef}
                            type="text"
                            className="w-0 h-0 opacity-0 absolute"
                            onKeyDown={handleKeyDown}
                            autoFocus={!block.properties?.fileUrl}
                        />
                        {!block.properties?.fileUrl ? (
                            <div className="relative border-2 border-dashed border-gray-300 rounded-lg p-4 hover:border-gray-400 transition-colors">
                                <input
                                    type="file"
                                    onChange={(e) => {
                                        const file = e.target.files[0];
                                        if (file && !isValidFileType(file)) {
                                            alert('Invalid file type. Please upload a supported file format.');
                                            return;
                                        }
                                        handleFileUpload(e.target.files[0]);
                                    }}
                                    className="absolute inset-0 w-full h-full opacity-0 cursor-pointer"
                                />
                                <div className="text-center pointer-events-none">
                                    <MdAttachFile className="mx-auto h-8 w-8 text-gray-400" />
                                    <p className="mt-1 text-sm text-gray-500">
                                        Click or drag file to upload
                                    </p>
                                    <p className="mt-1 text-xs text-gray-400">
                                        Supported formats: Images, Videos, Audio, PDF, Text files
                                    </p>
                                    <p className="text-xs text-gray-400">
                                        Max size: 100MB
                                    </p>
                                </div>
                            </div>
                        ) : (
                            <div className="border rounded-lg bg-gray-50">
                                {/* File Header */}
                                <div className="flex items-center justify-between p-4">
                                    <div className="flex items-center space-x-3">
                                        <MdAttachFile className="h-6 w-6 text-gray-400" />
                                        <div>
                                            <p className="text-sm font-medium text-gray-900">
                                                {block.properties.fileName}
                                            </p>
                                            <p className="text-sm text-gray-500">
                                                {formatFileSize(block.properties.fileSize)}
                                            </p>
                                        </div>
                                    </div>
                                    <div className="flex items-center gap-2">
                                        {(isTextFile(block.properties.fileName) || 
                                          isPdfFile(block.properties.fileName) || 
                                          isAudioFile(block.properties.fileName) ||
                                          isVideoFile(block.properties.fileName)) && (
                                            <button
                                                onClick={handleFilePreview}
                                                className="p-2 text-gray-500 hover:text-gray-700 rounded-full hover:bg-gray-200 transition-colors"
                                            >
                                                {isPreviewLoading ? (
                                                    <div className="w-5 h-5 border-2 border-gray-300 border-t-gray-600 rounded-full animate-spin" />
                                                ) : (
                                                    <span title={
                                                        isPdfFile(block.properties.fileName) ? "Open PDF" : 
                                                        isAudioFile(block.properties.fileName) ? "Play Audio" :
                                                        isVideoFile(block.properties.fileName) ? "Play Video" : 
                                                        "Preview"
                                                    }>
                                                        <MdEdit className="h-5 w-5" />
                                                    </span>
                                                )}
                                            </button>
                                        )}
                                        <a
                                            href={block.properties.fileUrl}
                                            download={block.properties.fileName}
                                            className="p-2 text-gray-500 hover:text-gray-700 rounded-full hover:bg-gray-200 transition-colors"
                                        >
                                            <MdFileDownload className="h-5 w-5" />
                                        </a>
                                        {canEdit && (
                                            <button
                                                onClick={(e) => {
                                                    e.preventDefault();
                                                    onRemove();
                                                }}
                                                className="p-2 text-red-500 hover:text-red-700 rounded-full hover:bg-red-50 transition-colors"
                                            >
                                                ×
                                            </button>
                                        )}
                                    </div>
                                </div>
                                {/* File Preview */}
                                {filePreviewContent !== null && (
                                    <div className="border-t">
                                        {filePreviewContent === 'media' ? (
                                            <div className="p-4 bg-white">
                                                {isVideoFile(block.properties.fileName) ? (
                                                    <video 
                                                        controls 
                                                        className="w-full max-h-[500px]"
                                                        controlsList="nodownload"
                                                    >
                                                        <source src={block.properties.fileUrl} type={block.properties.fileType} />
                                                        Your browser does not support the video tag.
                                                    </video>
                                                ) : (
                                                    <audio 
                                                        controls 
                                                        className="w-full" 
                                                        controlsList="nodownload"
                                                    >
                                                        <source src={block.properties.fileUrl} type={block.properties.fileType} />
                                                        Your browser does not support the audio tag.
                                                    </audio>
                                                )}
                                            </div>
                                        ) : (
                                            <div className="max-h-[500px] overflow-auto p-4 bg-white">
                                                <pre className="text-sm whitespace-pre-wrap font-mono">
                                                    {filePreviewContent}
                                                </pre>  
                                            </div>
                                        )}
                                    </div>
                                )}
                            </div>
                        )}
                    </div>
                );
            case 'math':
                return (
                    <div 
                        className={`math-block p-3 rounded-md ${isMathEditing ? 'bg-gray-50 border border-blue-400' : 'hover:bg-gray-50'}`}
                        onClick={() => canEdit && setIsMathEditing(true)}
                    >
                        {canEdit && isMathEditing ? (
                            <MathBlock 
                                expression={block.content} 
                                onChange={(value) => onChange(value)} 
                                canEdit={true} 
                                onClose={() => setIsMathEditing(false)}
                            />
                        ) : (
                            <div className="py-1">
                                {block.content ? (
                                    <MathBlock expression={block.content} />
                                ) : (
                                    <div className="text-gray-400 italic">Click to add math expression</div>
                                )}
                            </div>
                        )}
                    </div>
                );
            case 'lesson-link':
                return (
                    <div className="relative group">
                        {isEditing || !block.properties?.lessonId ? (
                            <div className="p-4 bg-blue-50 rounded-lg">
                                {loading ? (
                                    <div className="flex justify-center items-center py-4">
                                        <div className="animate-spin rounded-full h-6 w-6 border-b-2 border-blue-500"></div>
                                    </div>
                                ) : (
                                    <button 
                                        onClick={openLessonPicker}
                                        className="w-full p-4 border-2 border-dashed border-blue-300 rounded-lg hover:bg-blue-100 transition-colors"
                                    >
                                        <div className="flex flex-col items-center gap-2 text-blue-500">
                                            <MdOutlineLibraryBooks className="text-3xl" />
                                            <span>Click to select a lesson</span>
                                        </div>
                                    </button>
                                )}
                            </div>
                        ) : (
                            <div onClick={() => canEdit && setIsEditing(true)} className="p-4 bg-blue-50 rounded-lg transition-colors hover:bg-blue-100">
                                <div className="flex items-start gap-3">
                                    <MdOutlineLibraryBooks className="text-blue-500 text-xl flex-shrink-0 mt-1" />
                                    <div>
                                        <Link 
                                            href={generateLessonLink(block.properties)}
                                            className="font-medium text-blue-600 hover:underline"
                                        >
                                            {block.properties.lessonTitle}
                                        </Link>
                                        <div className="text-sm text-gray-500">
                                            Topic: {block.properties.topicTitle}
                                        </div>
                                    </div>
                                </div>
                            </div>
                        )}
                        {canEdit && (
                            <button 
                                onClick={(e) => {
                                    e.preventDefault();
                                    onRemove();
                                }}
                                className="absolute right-2 top-2 opacity-0 group-hover:opacity-100 bg-black bg-opacity-50 text-white rounded-full w-6 h-6 flex items-center justify-center"
                            >
                                ×
                            </button>
                        )}
                        {isLessonPickerOpen && (
                            <LessonLinkPicker 
                                isOpen={isLessonPickerOpen}
                                onClose={() => setIsLessonPickerOpen(false)}
                                onSelect={handleLessonSelect}
                                lessons={availableLessons}
                                currentLessonId={currentLessonId}
                            />
                        )}
                    </div>
                );
            default:
                return renderInput();
        }
    };

    const renderBlock = () => {
        switch (block.type) {
            case 'text':
            case 'heading':
                return (
                    <div className="relative group" key={`block-${index}`}>
                        <div className="relative group">
                            <textarea
                                ref={inputRef}
                                value={block.content}
                                onChange={(e) => {
                                    handleContentChange(e.target.value);
                                    adjustTextareaHeight(e.target);
                                }}
                                onClick={handleContentClick}
                                onKeyDown={handleKeyDown}
                                className={`w-full p-2 border-none focus:ring-0 resize-none overflow-hidden bg-transparent ${
                                    block.type === 'heading' 
                                        ? block.properties?.level === 'h2' 
                                            ? 'text-2xl font-bold' 
                                            : block.properties?.level === 'h3' 
                                                ? 'text-xl font-bold' 
                                                : 'text-3xl font-bold'
                                        : ''
                                }`}
                                rows={1}
                                style={{ minHeight: '1.5rem' }}
                            />
                        </div>
                    </div>
                );
            case 'checklist':
                return (
                    <div className="relative group">
                        <div className="flex items-center gap-2">
                            <input
                                type="checkbox"
                                checked={block.properties.checked || false}
                                onChange={(e) => handleContentChange(block.content, { ...block.properties, checked: e.target.checked })}
                                className="h-4 w-4 cursor-pointer"
                                onClick={(e) => e.stopPropagation()}
                                tabIndex="-1"
                            />
                            <textarea
                                ref={inputRef}
                                value={block.content}
                                onChange={(e) => {
                                    handleContentChange(e.target.value, block.properties);
                                    adjustTextareaHeight(e.target);
                                }}
                                onInput={(e) => adjustTextareaHeight(e.target)}
                                onKeyDown={handleKeyDown}
                                className="flex-grow border-none focus:ring-0 bg-transparent"
                                placeholder="List item..."
                            />
                        </div>
                    </div>
                );
            case 'bullet-list':
                return (
                    <div className="flex items-start gap-2 w-full">
                        <div 
                            style={{ 
                                paddingLeft: `${(block.properties?.indent || 0) * 16}px` 
                            }} 
                            className="flex items-start gap-2 w-full"
                        >
                            <span className="text-gray-400 leading-[1.5] flex-shrink-0">•</span>
                            <textarea
                                ref={inputRef}
                                value={block.content}
                                onChange={(e) => {
                                    handleContentChange(e.target.value, block.properties);
                                    adjustTextareaHeight(e.target);
                                }}
                                onInput={(e) => adjustTextareaHeight(e.target)}
                                onKeyDown={handleKeyDown}
                                className="w-full resize-none overflow-hidden border-none focus:ring-0 p-0 leading-[1.5] min-h-[1.5em] bg-transparent"
                                placeholder="List item..."
                            />
                        </div>
                    </div>
                );
            case 'quote':
                return (
                    <div className="relative group">
                        <div className="pl-4 border-l-4 border-gray-300">
                            <textarea
                                ref={inputRef}
                                value={block.content}
                                onChange={(e) => {
                                    handleContentChange(e.target.value);
                                    adjustTextareaHeight(e.target);
                                }}
                                onKeyDown={handleKeyDown}
                                className="w-full border-none focus:ring-0 bg-transparent italic resize-none overflow-hidden"
                                placeholder="Enter quote..."
                            />
                        </div>
                    </div>
                );
            case 'table':
                return (
                    <div className="relative group">
                        <div className="overflow-x-auto max-w-full">
                            <table className="w-full border-collapse">
                                <tbody>
                                    {(block.properties.rows || [[]]).map((row, rowIndex) => (
                                        <tr key={rowIndex}>
                                            {row.map((cell, cellIndex) => (
                                                <td 
                                                    key={cellIndex} 
                                                    className="p-2 border border-gray-200"
                                                >
                                                    <input
                                                        data-row={rowIndex}
                                                        data-cell={cellIndex}
                                                        type="text"
                                                        value={cell}
                                                        onChange={(e) => {
                                                            const newRows = [...block.properties.rows];
                                                            newRows[rowIndex][cellIndex] = e.target.value;
                                                            handleContentChange(block.content, { ...block.properties, rows: newRows });
                                                        }}
                                                        onKeyDown={(e) => handleTableKeyDown(e, rowIndex, cellIndex, e.target)}
                                                        className="w-full border-none focus:ring-0 bg-transparent"
                                                    />
                                                </td>
                                            ))}
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                            <div className="flex justify-end gap-2 p-2 border-t">
                                <button
                                    onClick={() => {
                                        const newRows = [...(block.properties.rows || [['']])];
                                        newRows.push(new Array(newRows[0].length).fill(''));
                                        handleContentChange(block.content, { ...block.properties, rows: newRows });
                                    }}
                                    className="px-2 py-1 text-sm bg-gray-100 rounded hover:bg-gray-200"
                                >
                                    Add Row
                                </button>
                                <button
                                    onClick={() => {
                                        const newRows = block.properties.rows || [['']];
                                        newRows.forEach(row => row.push(''));
                                        handleContentChange(block.content, { ...block.properties, rows: newRows });
                                    }}
                                    className="px-2 py-1 text-sm bg-gray-100 rounded hover:bg-gray-200"
                                >
                                    Add Column
                                </button>
                            </div>
                        </div>
                    </div>
                );
            case 'callout':
                return (
                    <div className="relative group">
                        <div className="p-4 bg-blue-50 rounded-lg flex gap-3">
                            <MdInfo className="text-blue-500 text-xl flex-shrink-0" />
                            <textarea
                                ref={inputRef}
                                value={block.content}
                                onChange={(e) => {
                                    handleContentChange(e.target.value);
                                    adjustTextareaHeight(e.target);
                                }}
                                onKeyDown={handleKeyDown}
                                className="w-full border-none focus:ring-0 bg-transparent resize-none overflow-hidden"
                                placeholder="Add a callout..."
                            />
                        </div>
                        <button 
                            onClick={(e) => {
                                e.preventDefault();
                                onRemove();
                            }}
                            className="absolute right-2 top-2 opacity-0 group-hover:opacity-100 bg-black bg-opacity-50 text-white rounded-full w-6 h-6 flex items-center justify-center"
                        >
                            ×
                        </button>
                    </div>
                );
            case 'divider':
                return (
                    <div className="relative group py-4">
                        <hr className="border-gray-300" />
                        <input
                            type="text"
                            className="w-0 h-0 opacity-0 absolute"
                            ref={inputRef}
                            onKeyDown={handleKeyDown}
                            autoFocus
                        />
                    </div>
                );
            case 'toggle':
                return (
                    <div className="group relative">
                        <div className="flex items-start gap-2">
                            <button
                                onClick={handleToggleClick}
                                className="mt-[0.2em] p-1 rounded hover:bg-gray-100 transition-colors"
                            >
                                <MdKeyboardArrowRight 
                                    className={`transform transition-transform ${
                                        isToggleOpen ? 'rotate-90' : ''
                                    }`}
                                />
                            </button>
                            <textarea
                                ref={inputRef}
                                value={block.content}
                                onChange={(e) => {
                                    handleContentChange(e.target.value, block.properties);
                                    adjustTextareaHeight(e.target);
                                }}
                                onInput={(e) => adjustTextareaHeight(e.target)}
                                onKeyDown={handleKeyDown}
                                className="w-full resize-none overflow-hidden bg-transparent  border-none focus:ring-0 p-0 leading-[1.5] min-h-[1em]"
                                placeholder="Toggle header..."
                            />
                        </div>
                        {isToggleOpen && (
                            <div className="pl-7 mt-1 border-l-2 border-gray-200">
                                <textarea
                                    value={block.properties?.content || ''}
                                    onChange={(e) => {
                                        handleContentChange(block.content, {
                                            ...block.properties,
                                            content: e.target.value
                                        });
                                        adjustTextareaHeight(e.target);
                                    }}
                                    onInput={(e) => adjustTextareaHeight(e.target)}
                                    className="w-full resize-none overflow-hidden bg-transparent border-none focus:ring-0 p-0 leading-[1.5] min-h-[1em]"
                                    placeholder="Toggle content..."
                                />
                            </div>
                        )}
                    </div>
                );
            case 'file':
                return (
                    <div className="group relative mb-2">
                        {/* Add delete button that shows on hover */}
                        <button
                            onClick={(e) => {
                                e.preventDefault();
                                onRemove();
                            }}
                            className="absolute -right-6 top-0 opacity-0 group-hover:opacity-100 p-1 text-red-500 hover:text-red-700"
                        >
                            ×
                        </button>
                        
                        <input
                            ref={inputRef}
                            type="text"
                            className="w-0 h-0 opacity-0 absolute"
                            onKeyDown={handleKeyDown}
                            autoFocus={!block.properties?.fileUrl}
                        />
                        {!block.properties?.fileUrl ? (
                            <div className="relative border-2 border-dashed border-gray-300 rounded-lg p-4 hover:border-gray-400 transition-colors">
                                <input
                                    type="file"
                                    onChange={(e) => {
                                        const file = e.target.files[0];
                                        if (file && !isValidFileType(file)) {
                                            alert('Invalid file type. Please upload a supported file format.');
                                            return;
                                        }
                                        handleFileUpload(e.target.files[0]);
                                    }}
                                    className="absolute inset-0 w-full h-full opacity-0 cursor-pointer"
                                />
                                <div className="text-center pointer-events-none">
                                    <MdAttachFile className="mx-auto h-8 w-8 text-gray-400" />
                                    <p className="mt-1 text-sm text-gray-500">
                                        Click or drag file to upload
                                    </p>
                                    <p className="mt-1 text-xs text-gray-400">
                                        Supported formats: Images, Videos, Audio, PDF, Text files
                                    </p>
                                    <p className="text-xs text-gray-400">
                                        Max size: 100MB
                                    </p>
                                </div>
                            </div>
                        ) : (
                            <div className="border rounded-lg bg-gray-50">
                                {/* File Header */}
                                <div className="flex items-center justify-between p-4">
                                    <div className="flex items-center space-x-3">
                                        <MdAttachFile className="h-6 w-6 text-gray-400" />
                                        <div>
                                            <p className="text-sm font-medium text-gray-900">
                                                {block.properties.fileName}
                                            </p>
                                            <p className="text-sm text-gray-500">
                                                {formatFileSize(block.properties.fileSize)}
                                            </p>
                                        </div>
                                    </div>
                                    <div className="flex items-center gap-2">
                                        {(isTextFile(block.properties.fileName) || 
                                          isPdfFile(block.properties.fileName) || 
                                          isAudioFile(block.properties.fileName) ||
                                          isVideoFile(block.properties.fileName)) && (
                                            <button
                                                onClick={handleFilePreview}
                                                className="p-2 text-gray-500 hover:text-gray-700 rounded-full hover:bg-gray-200 transition-colors"
                                            >
                                                {isPreviewLoading ? (
                                                    <div className="w-5 h-5 border-2 border-gray-300 border-t-gray-600 rounded-full animate-spin" />
                                                ) : (
                                                    <span title={
                                                        isPdfFile(block.properties.fileName) ? "Open PDF" : 
                                                        isAudioFile(block.properties.fileName) ? "Play Audio" :
                                                        isVideoFile(block.properties.fileName) ? "Play Video" : 
                                                        "Preview"
                                                    }>
                                                        <MdEdit className="h-5 w-5" />
                                                    </span>
                                                )}
                                            </button>
                                        )}
                                        <a
                                            href={block.properties.fileUrl}
                                            download={block.properties.fileName}
                                            className="p-2 text-gray-500 hover:text-gray-700 rounded-full hover:bg-gray-200 transition-colors"
                                        >
                                            <MdFileDownload className="h-5 w-5" />
                                        </a>
                                        {canEdit && (
                                            <button
                                                onClick={(e) => {
                                                    e.preventDefault();
                                                    onRemove();
                                                }}
                                                className="p-2 text-red-500 hover:text-red-700 rounded-full hover:bg-red-50 transition-colors"
                                            >
                                                ×
                                            </button>
                                        )}
                                    </div>
                                </div>
                                {/* File Preview */}
                                {filePreviewContent !== null && (
                                    <div className="border-t">
                                        {filePreviewContent === 'media' ? (
                                            <div className="p-4 bg-white">
                                                {isVideoFile(block.properties.fileName) ? (
                                                    <video 
                                                        controls 
                                                        className="w-full max-h-[500px]"
                                                        controlsList="nodownload"
                                                    >
                                                        <source src={block.properties.fileUrl} type={block.properties.fileType} />
                                                        Your browser does not support the video tag.
                                                    </video>
                                                ) : (
                                                    <audio 
                                                        controls 
                                                        className="w-full" 
                                                        controlsList="nodownload"
                                                    >
                                                        <source src={block.properties.fileUrl} type={block.properties.fileType} />
                                                        Your browser does not support the audio tag.
                                                    </audio>
                                                )}
                                            </div>
                                        ) : (
                                            <div className="max-h-[500px] overflow-auto p-4 bg-white">
                                                <pre className="text-sm whitespace-pre-wrap font-mono">
                                                    {filePreviewContent}
                                                </pre>  
                                            </div>
                                        )}
                                    </div>
                                )}
                            </div>
                        )}
                    </div>
                );
            case 'math':
                return (
                    <div 
                        className={`math-block p-3 rounded-md ${isMathEditing ? 'bg-gray-50 border border-blue-400' : 'hover:bg-gray-50'}`}
                        onClick={() => canEdit && setIsMathEditing(true)}
                    >
                        {canEdit && isMathEditing ? (
                            <MathBlock 
                                expression={block.content} 
                                onChange={(value) => onChange(value)} 
                                canEdit={true} 
                                onClose={() => setIsMathEditing(false)}
                            />
                        ) : (
                            <div className="py-1">
                                {block.content ? (
                                    <MathBlock expression={block.content} />
                                ) : (
                                    <div className="text-gray-400 italic">Click to add math expression</div>
                                )}
                            </div>
                        )}
                    </div>
                );
            case 'lesson-link':
                return (
                    <div className="relative group">
                        {isEditing || !block.properties?.lessonId ? (
                            <div className="p-4 bg-blue-50 rounded-lg">
                                {loading ? (
                                    <div className="flex justify-center items-center py-4">
                                        <div className="animate-spin rounded-full h-6 w-6 border-b-2 border-blue-500"></div>
                                    </div>
                                ) : (
                                    <button 
                                        onClick={openLessonPicker}
                                        className="w-full p-4 border-2 border-dashed border-blue-300 rounded-lg hover:bg-blue-100 transition-colors"
                                    >
                                        <div className="flex flex-col items-center gap-2 text-blue-500">
                                            <MdOutlineLibraryBooks className="text-3xl" />
                                            <span>Click to select a lesson</span>
                                        </div>
                                    </button>
                                )}
                            </div>
                        ) : (
                            <div onClick={() => canEdit && setIsEditing(true)} className="p-4 bg-blue-50 rounded-lg transition-colors hover:bg-blue-100">
                                <div className="flex items-start gap-3">
                                    <MdOutlineLibraryBooks className="text-blue-500 text-xl flex-shrink-0 mt-1" />
                                    <div>
                                        <Link 
                                            href={generateLessonLink(block.properties)}
                                            className="font-medium text-blue-600 hover:underline"
                                        >
                                            {block.properties.lessonTitle}
                                        </Link>
                                        <div className="text-sm text-gray-500">
                                            Topic: {block.properties.topicTitle}
                                        </div>
                                    </div>
                                </div>
                            </div>
                        )}
                        {canEdit && (
                            <button 
                                onClick={(e) => {
                                    e.preventDefault();
                                    onRemove();
                                }}
                                className="absolute right-2 top-2 opacity-0 group-hover:opacity-100 bg-black bg-opacity-50 text-white rounded-full w-6 h-6 flex items-center justify-center"
                            >
                                ×
                            </button>
                        )}
                        {isLessonPickerOpen && (
                            <LessonLinkPicker 
                                isOpen={isLessonPickerOpen}
                                onClose={() => setIsLessonPickerOpen(false)}
                                onSelect={handleLessonSelect}
                                lessons={availableLessons}
                                currentLessonId={currentLessonId}
                            />
                        )}
                    </div>
                );
            default:
                return renderInput();
        }
    };

    const formatFileSize = (bytes) => {
        if (bytes === 0) return '0 Bytes';
        const k = 1024;
        const sizes = ['Bytes', 'KB', 'MB', 'GB'];
        const i = Math.floor(Math.log(bytes) / Math.log(k));
        return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i];
    };

    const getEmbedUrl = (url) => {
        try {
            // Handle YouTube URLs
            if (url.includes('youtube.com') || url.includes('youtu.be')) {
                const videoId = url.includes('youtube.com') 
                    ? url.split('v=')[1]?.split('&')[0]
                    : url.split('youtu.be/')[1]?.split('?')[0];
                if (videoId) {
                    return `https://www.youtube.com/embed/${videoId}`;
                }
            }
            // Handle other embed types here if needed
            return url;
        } catch (e) {
            return url;
        }
    };

    const handlePaste = (e) => {
        if (e.clipboardData && e.clipboardData.items) {
            for (let i = 0; i < e.clipboardData.items.length; i++) {
                const item = e.clipboardData.items[i];
                if (item.type.startsWith("image/")) {
                    e.preventDefault();
                    const file = item.getAsFile();
                    if (file) {
                        handleImageUpload(file);
                    }
                return;
            }
            }
        }
    };

    const handleDragStart = (e) => {
        setDraggedBlock(block);
        setDraggedIndex(index);
        e.currentTarget.classList.add('opacity-50');
    };

    const handleDragEnd = (e) => {
        e.currentTarget.classList.remove('opacity-50');
        if (dropTarget !== null && draggedIndex !== null) {
            const finalPosition = dropPosition === 'after' ? dropTarget + 1 : dropTarget;
            onMoveBlock(draggedIndex, finalPosition);
        }
        setDraggedBlock(null);
        setDraggedIndex(null);
        setDropTarget(null);
        setDropPosition(null);
    };

    const handleDragOver = (e) => {
        e.preventDefault();
        if (draggedBlock && draggedIndex !== index) {
            const rect = e.currentTarget.getBoundingClientRect();
            const mouseY = e.clientY;
            const threshold = rect.top + (rect.height / 2);
            
            setDropTarget(index);
            setDropPosition(mouseY < threshold ? 'before' : 'after');
        }
    };

    const handleDragLeave = () => {
        if (dropTarget === index) {
            setDropTarget(null);
        }
    };

    const handleToggleClick = () => {
        const newIsOpen = !isToggleOpen;
        setIsToggleOpen(newIsOpen);
        onChange(block.content, {
            ...block.properties,
            isOpen: newIsOpen
        });
    };

    const handleTableKeyDown = (e, rowIndex, cellIndex, currentInput) => {
        const rows = block.properties.rows || [['']];
        const currentRow = rows[rowIndex];
        
        // Only move when cursor is at the end or start of the text
        const cursorAtEnd = currentInput.selectionStart === currentInput.value.length;
        const cursorAtStart = currentInput.selectionStart === 0;

        switch (e.key) {
            case 'ArrowRight':
                if (cursorAtEnd && cellIndex < currentRow.length - 1) {
                    e.preventDefault();
                    const nextCell = document.querySelector(
                        `[data-row="${rowIndex}"][data-cell="${cellIndex + 1}"]`
                    );
                    nextCell?.focus();
                }
                break;
            case 'ArrowLeft':
                if (cursorAtStart && cellIndex > 0) {
                    e.preventDefault();
                    const prevCell = document.querySelector(
                        `[data-row="${rowIndex}"][data-cell="${cellIndex - 1}"]`
                    );
                    prevCell?.focus();
                }
                break;
            case 'ArrowUp':
                if (rowIndex > 0) {
                    e.preventDefault();
                    const upCell = document.querySelector(
                        `[data-row="${rowIndex - 1}"][data-cell="${cellIndex}"]`
                    );
                    upCell?.focus();
                }
                break;
            case 'ArrowDown':
                if (rowIndex < rows.length - 1) {
                    e.preventDefault();
                    const downCell = document.querySelector(
                        `[data-row="${rowIndex + 1}"][data-cell="${cellIndex}"]`
                    );
                    downCell?.focus();
                }
                break;
        }
    };

    const handleBlockFocus = () => {
        if (block?.id && isCollaborationEnabled && canEdit) {
            trackBlockFocus(block.id);
        }
    };

    const handleContentChange = (content, properties = {}) => {
        setLocalContent(content);
        onChange(content, properties);
        
        if (isCollaborationEnabled && canEdit) {
            trackContentChange(block.id, content);
        }
    };

    const openLessonPicker = async () => {
        setLoading(true);
        try {
            const lessons = await fetchLessons();
            setAvailableLessons(lessons);
            setIsLessonPickerOpen(true);
        } catch (error) {
            console.error("Error loading lessons:", error);
        } finally {
            setLoading(false);
        }
    };

    const handleLessonSelect = (lesson) => {
        onChange('', {
            ...block.properties,
            lessonId: lesson.id,
            lessonTitle: lesson.title,
            topicId: lesson.topicId,
            topicTitle: lesson.topicTitle
        });
    };

    const generateLessonLink = (properties) => {
        // Extract the course title from the URL path
        const pathname = window.location.pathname;
        const pathSegments = pathname.split('/');
        // The URL format is /course/[title]/topic/[topic]/notes/[note]
        // So the course title is at index 2
        const encodedCourseTitle = pathSegments[2];
        
        // Keep the course title encoded as it is in the URL
        return `/course/${encodedCourseTitle}/topic/${encodeURIComponent(properties.topicId)}/lesson/${encodeURIComponent(properties.lessonId)}`;
    };

    const handleImageClick = (e) => {
        e.stopPropagation();
        setIsImageModalOpen(true);
        setImageSize({ width: '80%', height: 'auto' });
    };

    const handleImageResize = (e) => {
        if (!imageModalRef.current) return;
        
        const rect = imageModalRef.current.getBoundingClientRect();
        const newWidth = Math.max(200, Math.min(window.innerWidth * 0.95, e.clientX - rect.left));
        const newHeight = Math.max(200, Math.min(window.innerHeight * 0.95, e.clientY - rect.top));
        
        setImageSize({
            width: `${newWidth}px`,
            height: `${newHeight}px`
        });
    };

    // Add a function to fetch metadata from URLs
    const fetchUrlMetadata = async (url) => {
        if (!isValidUrl(url)) return null;
        
        try {
            // This is a simple implementation - in a production app, you might want to use
            // a server-side proxy or a service like OpenGraph.io, Microlink, etc.
            const response = await fetch(`/api/url-metadata?url=${encodeURIComponent(url)}`);
            if (!response.ok) throw new Error('Failed to fetch metadata');
            return await response.json();
        } catch (error) {
            console.error('Error fetching URL metadata:', error);
            return null;
        }
    };

    // Add handlePasteUrl function
    const handlePasteUrl = async (e) => {
        const pastedText = e.clipboardData.getData('text');
        
        // Check if pasted content is a URL
        if (isValidUrl(pastedText)) {
            e.preventDefault();
            
            // Update the content with the pasted URL first
            handleContentChange(pastedText, block.properties);
            
            // Then try to fetch metadata
            try {
                const metadata = await fetchUrlMetadata(pastedText);
                if (metadata) {
                    // If metadata is successfully fetched, update the properties
                    handleContentChange(pastedText, {
                        ...block.properties,
                        title: metadata.title || extractDomain(pastedText),
                        description: metadata.description || ''
                    });
                }
            } catch (error) {
                console.error('Error fetching metadata:', error);
            }
        }
    };

    return (
        <>
            <div
                ref={containerRef}
                draggable
                onDragStart={handleDragStart}
                onDragEnd={handleDragEnd}
                onDragOver={handleDragOver}
                onDragLeave={handleDragLeave}
                className={`group relative mb-2 ${
                    dropTarget === index 
                        ? dropPosition === 'before'
                            ? 'border-t-2 border-blue-500'
                            : 'border-b-2 border-blue-500'
                        : ''
                }`}
                data-block-index={index}
                data-block-id={block.id}
                onFocus={handleBlockFocus}
                onClick={handleBlockFocus}
            >
                <div
                    className="absolute left-0 top-1/2 -translate-x-full -translate-y-1/2 opacity-0 group-hover:opacity-100 cursor-move p-2"
                    onClick={(e) => e.stopPropagation()}
                >
                    <MdDragHandle />
                </div>
                {renderBlock()}
            </div>
            
            {showCommandPalette && (
                <div
                    className="fixed left-0 mt-1 w-72 bg-white shadow-lg rounded-lg overflow-hidden z-[100] border"
                    style={{
                        top: inputRef.current?.getBoundingClientRect().bottom ?? 0,
                        left: inputRef.current?.getBoundingClientRect().left ?? 0,
                    }}
                >
                    <div className="p-2 border-b">
                        <span>/{commandQuery}</span>
                    </div>
                    <div ref={paletteRef} className="py-2  overflow-y-auto">
                        {filteredOptions.length > 0 ? (
                            BLOCK_CATEGORIES.map(category => {
                                // Filter options by category and search query
                                const categoryOptions = category.options.filter(option =>
                                    option.label.toLowerCase().includes(commandQuery.toLowerCase())
                                );
                                
                                // Only render categories that have matching options
                                if (categoryOptions.length === 0) return null;
                                
                                return (
                                    <div key={category.name} className="mb-2">
                                        <div className="px-4 py-1 bg-gray-100 text-xs font-semibold text-gray-500">
                                            {category.name}
                                        </div>
                                        {categoryOptions.map((option, idx) => {
                                const Icon = option.icon;
                                            // Find the index in the flattened filtered options array
                                            const flatIdx = filteredOptions.findIndex(
                                                o => o.label === option.label && o.type === option.type
                                            );
                                            
                                return (
                                    <button
                                        key={`${option.type}-${idx}`}
                                        className={`w-full px-4 py-2 flex items-center gap-3 text-left ${
                                                        selectedOptionIndex === flatIdx
                                                ? 'bg-blue-50 text-blue-600'
                                                : 'hover:bg-gray-100'
                                        }`}
                                        onClick={() => handleOptionClick(option)}
                                                    onMouseEnter={() => setSelectedOptionIndex(flatIdx)}
                                                >
                                                    <div className="flex items-center justify-center w-6 h-6  rounded-md ">
                                                        <Icon className="text-lg" />
                                                    </div>
                                                    <div className="flex flex-col">
                                                        <span className="font-medium">{option.label}</span>
                                                        {option.description && (
                                                            <span className="text-xs text-gray-500">
                                                                {option.description}
                                                            </span>
                                                        )}
                                                    </div>
                                    </button>
                                            );
                                        })}
                                    </div>
                                );
                            })
                        ) : (
                            <div className="px-4 py-2 text-sm text-gray-500">
                                No options found
                            </div>
                        )}
                    </div>
                </div>
            )}
        </>
    );
};

export default BlockRenderer;