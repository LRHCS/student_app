"use client";
import { useState, useRef, useEffect, useCallback } from 'react';
import { supabase, testSupabaseConnection } from "../../../../../../../utils/supabase/client";
import { MdBrush, MdOutlineColorize, MdOutlineFormatColorReset } from 'react-icons/md';
import { BsEraser } from 'react-icons/bs';
import { ImUndo2 } from 'react-icons/im';

const DrawingLayer = ({ isActive, lessonId, scrollContainerId }) => {
    const canvasRef = useRef(null);
    const containerRef = useRef(null);
    const [drawings, setDrawings] = useState([]);
    const [context, setContext] = useState(null);
    const [isDrawing, setIsDrawing] = useState(false);
    const lastPoint = useRef(null);
    const [color, setColor] = useState('#000000');
    const [brushSize, setBrushSize] = useState(2);
    const [isLoading, setIsLoading] = useState(true);
    const [tool, setTool] = useState('brush');
    const [eraserSize, setEraserSize] = useState(20);
    const [undoStack, setUndoStack] = useState([]);
    const [saveTimeout, setSaveTimeout] = useState(null);
    const saveTimeoutRef = useRef(null);
    const [scrollOffset, setScrollOffset] = useState({ x: 0, y: 0 });
    const scrollContainerRef = useRef(null);
    
    // Define redrawCanvas outside useEffect so it's available to updateCanvasSize
    const redrawCanvas = useCallback((drawingData) => {
        if (!context || !canvasRef.current) return;
        
        // Clear the canvas
        const canvas = canvasRef.current;
        const dpr = window.devicePixelRatio || 1;
        context.clearRect(0, 0, canvas.width / dpr, canvas.height / dpr);
        
        // Ensure drawingData is an array
        if (!Array.isArray(drawingData) || drawingData.length === 0) {
            console.log('No drawings to render');
            return;
        }
        
        console.log('Redrawing canvas with', drawingData.length, 'strokes');
        
        // Redraw all strokes
        drawingData.forEach(stroke => {
            if (!stroke || !stroke.points || !Array.isArray(stroke.points) || stroke.points.length < 2) {
                console.log('Invalid stroke data:', stroke);
                return;
            }
            
            context.beginPath();
            context.strokeStyle = stroke.color || '#000000';
            context.lineWidth = stroke.brushSize || 2;
            context.lineCap = 'round';
            context.lineJoin = 'round';
            
            // Move to the first point
            context.moveTo(stroke.points[0].x, stroke.points[0].y);
            
            // Draw lines to each subsequent point
            for (let i = 1; i < stroke.points.length; i++) {
                if (stroke.points[i] && typeof stroke.points[i].x === 'number' && typeof stroke.points[i].y === 'number') {
                    context.lineTo(stroke.points[i].x, stroke.points[i].y);
                }
            }
            
            context.stroke();
        });
    }, [context]);
    
    // Load drawings from database
    const loadDrawings = useCallback(async () => {
        if (!lessonId) return;
        
        setIsLoading(true);
        
        try {
            const { data, error } = await supabase
                .from('lessons')
                .select('drawings')
                .eq('id', lessonId)
                .single();
                
            if (error) {
                if (error.code === 'PGRST116') {
                    // No drawings found, initialize with empty array
                    setDrawings([]);
                } else {
                    console.error('Error loading drawings:', error);
                }
            } else if (data) {
                // Parse the drawings data
                const drawingData = Array.isArray(data.drawings) ? data.drawings : [];
                
                // Ensure all drawing objects have the correct structure
                const validDrawings = drawingData.filter(drawing => {
                    return drawing && drawing.points && Array.isArray(drawing.points) && drawing.points.length > 0;
                }).map(drawing => ({
                    color: drawing.color || '#000000',
                    brushSize: drawing.brushSize || 2,
                    points: drawing.points || []
                }));
                
                console.log('Loaded drawings:', validDrawings);
                setDrawings(validDrawings);
                
                // Redraw the canvas with loaded data
                if (validDrawings.length > 0) {
                    redrawCanvas(validDrawings);
                }
            }
        } catch (error) {
            console.error('Error loading drawings:', error);
        } finally {
            setIsLoading(false);
        }
    }, [lessonId, redrawCanvas]);
    
    // Define updateCanvasSize outside useEffect so it's available to other functions
    const updateCanvasSize = useCallback(() => {
        if (!canvasRef.current || !containerRef.current || !context) return;
        
        const canvas = canvasRef.current;
        const container = containerRef.current;
        
        // Get the container dimensions
        const { width } = container.getBoundingClientRect();
        
        // For height, we need to consider the scrollable height if we have a scroll container
        let height;
        if (scrollContainerRef.current) {
            // Since we're using absolute positioning within the scroll container,
            // we need to set the height to match the scrollable height
            height = scrollContainerRef.current.scrollHeight;
            // Ensure the container also matches this height
            container.style.height = `${height}px`;
        } else {
            // Fallback to container's client height if no scroll container
            height = container.getBoundingClientRect().height;
        }
        
        // Account for device pixel ratio for higher quality on high DPI screens
        const dpr = window.devicePixelRatio || 1;
        
        // Save the current drawing state
        const currentDrawings = [...drawings];
        
        // Update canvas size with DPR
        canvas.width = width * dpr;
        canvas.height = height * dpr;
        
        // Set CSS size
        canvas.style.width = `${width}px`;
        canvas.style.height = `${height}px`;
        
        // Scale the context
        context.scale(dpr, dpr);
        
        // Restore context quality settings after resizing
        context.lineCap = 'round';
        context.lineJoin = 'round';
        context.imageSmoothingEnabled = true;
        context.imageSmoothingQuality = 'high';
        
        // Redraw all strokes with the current drawing data
        if (currentDrawings.length > 0) {
            redrawCanvas(currentDrawings);
        }
    }, [context, drawings, redrawCanvas]);
    
    // Initialize canvas and context
    useEffect(() => {
        if (!canvasRef.current || !containerRef.current) return;
        
        const canvas = canvasRef.current;
        const container = containerRef.current;
        const ctx = canvas.getContext('2d', { willReadFrequently: true });
        
        if (!ctx) return;
        
        // Set high quality rendering
        ctx.imageSmoothingEnabled = true;
        ctx.imageSmoothingQuality = 'high';
        
        setContext(ctx);
        
        // Initialize scroll container reference
        if (scrollContainerId) {
            scrollContainerRef.current = document.getElementById(scrollContainerId);
        }
        
        // Handle scroll events
        const handleScroll = () => {
            if (scrollContainerRef.current) {
                setScrollOffset({
                    x: scrollContainerRef.current.scrollLeft,
                    y: scrollContainerRef.current.scrollTop
                });
                // No need to immediately update canvas size on scroll since we're
                // using absolute positioning now
            }
        };
        
        // Handle window resize
        const handleResize = () => {
            if (context) {
                // Debounce resize to avoid too many updates
                if (window.resizeTimeout) {
                    clearTimeout(window.resizeTimeout);
                }
                window.resizeTimeout = setTimeout(() => {
                    updateCanvasSize();
                }, 200);
            }
        };
        
        // Add scroll event listener
        if (scrollContainerRef.current) {
            scrollContainerRef.current.addEventListener('scroll', handleScroll);
            // Initialize scroll position
            handleScroll();
        }
        
        // Add window resize listener
        window.addEventListener('resize', handleResize);
        
        // Set up resize observer to detect container size changes
        let resizeObserver;
        if (scrollContainerRef.current) {
            resizeObserver = new ResizeObserver(() => {
                if (context) {
                    updateCanvasSize();
                }
            });
            resizeObserver.observe(scrollContainerRef.current);
        }
        
        return () => {
            // Clean up scroll listener
            if (scrollContainerRef.current) {
                scrollContainerRef.current.removeEventListener('scroll', handleScroll);
                if (resizeObserver) {
                    resizeObserver.disconnect();
                }
            }
            if (saveTimeoutRef.current) {
                clearTimeout(saveTimeoutRef.current);
            }
            // Clean up window resize listener
            window.removeEventListener('resize', handleResize);
            // Clear any pending resize timeout
            if (window.resizeTimeout) {
                clearTimeout(window.resizeTimeout);
            }
        };
    }, [scrollContainerId, updateCanvasSize, context]);
    
    // Load drawings when component mounts or lessonId changes
    useEffect(() => {
        if (context) {
            loadDrawings();
        }
    }, [context, lessonId]);
    
    // Update canvas size when context is set
    useEffect(() => {
        if (context && containerRef.current && canvasRef.current) {
            updateCanvasSize();
        }
    }, [context, updateCanvasSize]);
    
    // Update canvas size when scrollOffset changes
    useEffect(() => {
        if (context && containerRef.current && canvasRef.current) {
            updateCanvasSize();
        }
    }, [scrollOffset, updateCanvasSize]);
    
    // Redraw when context changes
    useEffect(() => {
        if (context && drawings.length > 0) {
            redrawCanvas(drawings);
        }
    }, [context]);
    
    // Add/remove drawings-active class to body when isActive changes
    useEffect(() => {
        if (isActive) {
            document.body.classList.add('drawings-active');
        } else {
            document.body.classList.remove('drawings-active');
        }
        
        return () => {
            document.body.classList.remove('drawings-active');
        };
    }, [isActive]);
    
    // Add connection test on component mount
    useEffect(() => {
        const testConnection = async () => {
            console.log('Testing Supabase connection in DrawingLayer component');
            const result = await testSupabaseConnection();
            console.log('Connection test result:', result);
            
            if (lessonId) {
                console.log('Checking if lesson exists with ID:', lessonId);
                try {
                    const { data, error } = await supabase
                        .from('lessons')
                        .select('id, drawings')
                        .eq('id', lessonId)
                        .single();
                        
                    if (error) {
                        console.error('Error checking lesson:', error);
                    } else if (data) {
                        console.log('Lesson found:', data);
                    } else {
                        console.error('Lesson not found with ID:', lessonId);
                    }
                } catch (error) {
                    console.error('Exception checking lesson:', error);
                }
            } else {
                console.error('No lessonId provided to DrawingLayer component');
            }
        };
        
        testConnection();
    }, [lessonId]);
    
    // Adjust the getPoint function to correctly calculate coordinates
    const getPoint = (e) => {
        if (!canvasRef.current) return { x: 0, y: 0 };
        
        const canvas = canvasRef.current;
        const rect = canvas.getBoundingClientRect();
        
        // Get event coordinates
        let clientX, clientY;
        
        if (e.touches && e.touches.length > 0) {
            clientX = e.touches[0].clientX;
            clientY = e.touches[0].clientY;
        } else {
            clientX = e.clientX;
            clientY = e.clientY;
        }
        
        // Calculate position relative to the canvas
        const x = clientX - rect.left;
        const y = clientY - rect.top;
        
        return { x, y };
    };
    
    // Save drawings to Supabase with debounce
    const debouncedSaveDrawings = (updatedDrawings) => {
        // Clear any existing timeout
        if (saveTimeoutRef.current) {
            clearTimeout(saveTimeoutRef.current);
        }
        
        // Set a new timeout
        const timeoutId = setTimeout(async () => {
            try {
                console.log('Saving drawings...', updatedDrawings);
                
                if (!lessonId) {
                    console.error('Cannot save drawings: No lesson ID provided');
                    return;
                }
                
                console.log('Lesson ID for saving:', lessonId);
                
                // Ensure updatedDrawings is a valid array
                if (!Array.isArray(updatedDrawings)) {
                    console.error('Cannot save drawings: Invalid data format');
                    return;
                }
                
                // First check if the lesson exists
                const { data: lessonData, error: lessonError } = await supabase
                    .from('lessons')
                    .select('id')
                    .eq('id', lessonId)
                    .single();
                
                if (lessonError) {
                    console.error('Error checking lesson existence:', lessonError);
                    return;
                }
                
                if (!lessonData) {
                    console.error('Cannot save drawings: Lesson not found');
                    return;
                }
                
                console.log('Lesson found, proceeding with save');
                
                // Format the drawings data correctly
                const formattedDrawings = updatedDrawings.map(drawing => ({
                    color: drawing.color || '#000000',
                    brushSize: drawing.brushSize || 2,
                    points: Array.isArray(drawing.points) ? drawing.points : []
                }));
                
                console.log('Formatted drawings for save:', formattedDrawings);
                
                // Now update the drawings
                const { data, error } = await supabase
                    .from('lessons')
                    .update({ drawings: formattedDrawings })
                    .eq('id', lessonId)
                    .select('drawings');
                    
                if (error) {
                    console.error('Error saving drawings:', error);
                } else {
                    console.log('Drawings saved successfully:', data);
                }
            } catch (error) {
                console.error('Exception saving drawings:', error);
            }
        }, 1000); // Save after 1 second of inactivity
        
        saveTimeoutRef.current = timeoutId;
    };
    
    // Direct save function (no debounce) for critical operations
    const saveDrawingsImmediately = async (drawingsToSave) => {
        try {
            console.log('Saving drawings immediately...', drawingsToSave);
            
            if (!lessonId) {
                console.error('Cannot save drawings: No lesson ID provided');
                return;
            }
            
            console.log('Lesson ID for immediate save:', lessonId);
            
            // Ensure drawingsToSave is a valid array
            if (!Array.isArray(drawingsToSave)) {
                console.error('Cannot save drawings: Invalid data format');
                return;
            }
            
            // Format the drawings data correctly
            const formattedDrawings = drawingsToSave.map(drawing => ({
                color: drawing.color || '#000000',
                brushSize: drawing.brushSize || 2,
                points: Array.isArray(drawing.points) ? drawing.points : []
            }));
            
            console.log('Formatted drawings for immediate save:', formattedDrawings);
            
            // Update the drawings
            const { data, error } = await supabase
                .from('lessons')
                .update({ drawings: formattedDrawings })
                .eq('id', lessonId)
                .select();
                
            if (error) {
                console.error('Error saving drawings immediately:', error);
            } else {
                console.log('Drawings saved immediately with result:', data);
            }
        } catch (error) {
            console.error('Exception saving drawings immediately:', error);
        }
    };
    
    // Start drawings
    const startDrawing = (e) => {
        // Prevent event propagation to stop interference with selection
        e.stopPropagation();
        
        if (!isActive || !context) return;
        
        const point = getPoint(e);
        if (!point) return;
        
        lastPoint.current = point;
        setIsDrawing(true);
        
        if (tool === 'brush') {
            // For brush tool, start a new stroke
            setUndoStack(prev => [...prev, [...drawings]]);
            
            // Create new stroke and add it to drawings
            const newStroke = { 
                color, 
                brushSize, 
                points: [point] 
            };
            
            console.log('Starting new stroke with brushSize:', brushSize);
            const newDrawings = [...drawings, newStroke];
            setDrawings(newDrawings);
            
            // Draw the initial point
            context.beginPath();
            context.fillStyle = color;
            context.arc(point.x, point.y, brushSize / 2, 0, Math.PI * 2);
            context.fill();
        }
    };
    
    // Continue drawings
    const draw = (e) => {
        // Prevent event propagation
        e.stopPropagation();
        
        if (!isDrawing || !isActive || !context || !lastPoint.current) return;
        
        const point = getPoint(e);
        if (!point) return;
        
        if (tool === 'eraser') {
            // OneNote-style erasing: remove entire strokes that intersect with eraser
            const eraserRadius = eraserSize;
            
            // Find strokes that intersect with the eraser
            const updatedDrawings = drawings.filter(stroke => {
                // Check if any point in the stroke intersects with the eraser
                const intersects = stroke.points.some(p => {
                    const dx = p.x - point.x;
                    const dy = p.y - point.y;
                    const distance = Math.sqrt(dx * dx + dy * dy);
                    return distance <= eraserRadius;
                });
                
                // Keep the stroke only if it doesn't intersect
                return !intersects;
            });
            
            // If we erased something, update the drawings
            if (updatedDrawings.length !== drawings.length) {
                // Only redraw once - doing setDrawings and redrawCanvas
                // separately was causing a double update
                setDrawings(updatedDrawings);
                
                // Directly use context to clear and redraw to avoid the setState loop
                if (context && canvasRef.current) {
                    const canvas = canvasRef.current;
                    const dpr = window.devicePixelRatio || 1;
                    context.clearRect(0, 0, canvas.width / dpr, canvas.height / dpr);
                    
                    // Manually redraw all strokes
                    updatedDrawings.forEach(stroke => {
                        if (!stroke.points || stroke.points.length < 2) return;
                        
                        context.beginPath();
                        context.strokeStyle = stroke.color || '#000000';
                        context.lineWidth = stroke.brushSize || 2;
                        context.lineCap = 'round';
                        context.lineJoin = 'round';
                        
                        context.moveTo(stroke.points[0].x, stroke.points[0].y);
                        for (let i = 1; i < stroke.points.length; i++) {
                            context.lineTo(stroke.points[i].x, stroke.points[i].y);
                        }
                        
                        context.stroke();
                    });
                }
                
                // Save the erased drawings
                debouncedSaveDrawings(updatedDrawings);
            }
        } else {
            // Brush tool - add point to current stroke
            const newDrawings = [...drawings];
            const currentStroke = newDrawings[newDrawings.length - 1];
            
            if (currentStroke) {
                // Add point to the current stroke
                currentStroke.points.push(point);
                
                // Draw line from last point to current point
                context.beginPath();
                context.strokeStyle = color;
                context.lineWidth = brushSize;
                context.lineCap = 'round';
                context.lineJoin = 'round';
                context.moveTo(lastPoint.current.x, lastPoint.current.y);
                context.lineTo(point.x, point.y);
                context.stroke();
                
                // Update drawings state without redrawing the whole canvas
                setDrawings(newDrawings);
                
                // Debounce the save to reduce frequency of updates
                debouncedSaveDrawings(newDrawings);
            }
        }
        
        // Update last point
        lastPoint.current = point;
    };
    
    // Stop drawings
    const stopDrawing = (e) => {
        // Prevent event propagation
        if (e) e.stopPropagation();
        
        if (isDrawing && drawings.length > 0) {
            console.log('Drawing stopped, forcing immediate save of:', drawings);
            // Try both save methods to ensure at least one works
            saveDrawingsImmediately(drawings);
            
            // Also try a direct update with minimal processing
            if (lessonId) {
                // Simple update with minimal transformation
                supabase
                    .from('lessons')
                    .update({ 
                        drawings: drawings.map(d => ({
                            color: d.color || '#000000',
                            brushSize: d.brushSize || 2,
                            points: d.points || []
                        }))
                    })
                    .eq('id', lessonId)
                    .then(({ data, error }) => {
                        if (error) {
                            console.error('Direct save error:', error);
                        } else {
                            console.log('Direct save successful');
                        }
                    })
                    .catch(err => {
                        console.error('Direct save exception:', err);
                    });
            }
        }
        
        // Reset drawings state
        setIsDrawing(false);
        lastPoint.current = null;
    };
    
    // Clear canvas
    const clearCanvas = async (e) => {
        if (e) e.stopPropagation();
        if (!context || !canvasRef.current) return;
        
        // Save current drawings to undo stack
        if (drawings.length > 0) {
            setUndoStack(prev => [...prev, [...drawings]]);
        }
        
        // Clear canvas
        const canvas = canvasRef.current;
        const dpr = window.devicePixelRatio || 1;
        context.clearRect(0, 0, canvas.width / dpr, canvas.height / dpr);
        
        // Clear drawings state
        setDrawings([]);
        
        // Save to database
        try {
            const { error } = await supabase
                .from('lessons')
                .update({ drawings: [] })
                .eq('id', lessonId);
                
            if (error) {
                console.error('Error clearing drawings:', error);
            } else {
                console.log('drawings cleared successfully');
            }
        } catch (error) {
            console.error('Exception clearing drawings:', error);
        }
    };
    
    // Undo last action
    const handleUndo = (e) => {
        if (e) e.stopPropagation();
        if (undoStack.length === 0) return;
        
        // Get the last state from the undo stack
        const lastState = undoStack[undoStack.length - 1];
        
        // Update the drawings
        setDrawings(lastState);
        redrawCanvas(lastState);
        
        // Remove the used state from the undo stack
        setUndoStack(prev => prev.slice(0, -1));
        
        // Save to database
        debouncedSaveDrawings(lastState);
    };
    
    // Add a manual save button to the toolbar
    useEffect(() => {
        // Function to forcibly save current drawings
        const forceSaveDrawings = async () => {
            try {
                if (!lessonId || !Array.isArray(drawings)) {
                    console.error('Cannot force-save: missing lessonId or invalid drawings');
                    return;
                }
                
                console.log('Force-saving drawings to lesson ID:', lessonId);
                
                // Super simple direct update with minimal processing
                const { data, error } = await supabase
                    .from('lessons')
                    .update({ 
                        drawings: drawings.map(d => ({
                            color: d.color,
                            brushSize: d.brushSize,
                            points: d.points
                        }))
                    })
                    .eq('id', lessonId);
                
                if (error) {
                    console.error('Force-save failed:', error);
                } else {
                    console.log('Force-save succeeded!');
                }
            } catch (err) {
                console.error('Force-save exception:', err);
            }
        };
        

        
        // Clean up the button on unmount
        return () => {
            const button = document.getElementById('force-save-btn');
            if (button) {
                button.remove();
            }
        };
    }, [lessonId, drawings]);
    
    return (
        <div
            ref={containerRef}
            className={`absolute top-0 left-0 right-0 bottom-0 w-full h-full ${
                isActive ? 'pointer-events-auto' : 'pointer-events-none'
            }`}
            onMouseDown={(e) => isActive && e.stopPropagation()}
            onMouseMove={(e) => isActive && e.stopPropagation()}
            onMouseUp={(e) => isActive && e.stopPropagation()}
        >
            <canvas
                ref={canvasRef}
                className="w-full h-full"
                style={{ touchAction: 'none' }}
                onMouseDown={startDrawing}
                onMouseMove={draw}
                onMouseUp={stopDrawing}
                onMouseOut={stopDrawing}
                onTouchStart={startDrawing}
                onTouchMove={draw}
                onTouchEnd={stopDrawing}
                onTouchCancel={stopDrawing}
            />
            
            {isActive && (
                <div className="fixed top-20 right-4 flex flex-col gap-2 bg-white p-3 rounded-lg shadow-lg z-50 pointer-events-auto border border-gray-200">
                    <div className="text-sm font-medium text-gray-700 mb-1">drawings Tools</div>
                    
                    <div className="flex gap-2 items-center">
                        <button
                            onClick={(e) => { e.stopPropagation(); setTool('brush'); }}
                            className={`p-2 rounded-full ${tool === 'brush' ? 'bg-blue-500 text-white' : 'bg-gray-100 hover:bg-gray-200'}`}
                            title="Brush tool"
                        >
                            <MdBrush className="text-lg" />
                        </button>
                        
                        <button
                            onClick={(e) => { e.stopPropagation(); setTool('eraser'); }}
                            className={`p-2 rounded-full ${tool === 'eraser' ? 'bg-blue-500 text-white' : 'bg-gray-100 hover:bg-gray-200'}`}
                            title="Eraser tool"
                        >
                            <BsEraser className="text-lg" />
                        </button>
                        
                        <button
                            onClick={handleUndo}
                            className={`p-2 rounded-full ${undoStack.length > 0 ? 'bg-gray-100 hover:bg-gray-200' : 'bg-gray-100 text-gray-400 cursor-not-allowed'}`}
                            title="Undo"
                            disabled={undoStack.length === 0}
                        >
                            <ImUndo2 className="text-lg" />
                        </button>
                    </div>
                    
                    {tool === 'brush' ? (
                        <div className="flex flex-col gap-2 mt-1">
                            <div className="flex items-center justify-between">
                                <div className="text-xs text-gray-500">Color</div>
                                <input
                                    type="color"
                                    value={color}
                                    onChange={(e) => { e.stopPropagation(); setColor(e.target.value); }}
                                    className="w-6 h-6 cursor-pointer rounded-full"
                                    style={{ padding: 0, border: '1px solid #ddd' }}
                                />
                            </div>
                            
                            <div className="flex items-center gap-2">
                                <div className="text-xs text-gray-500">Size</div>
                                <input
                                    type="range"
                                    min="1"
                                    max="20"
                                    value={brushSize}
                                    onChange={(e) => { e.stopPropagation(); setBrushSize(parseInt(e.target.value)); }}
                                    className="w-24 h-2 accent-blue-500"
                                />
                                <div className="text-xs font-mono bg-gray-100 rounded px-1">{brushSize}px</div>
                            </div>
                        </div>
                    ) : (
                        <div className="flex items-center gap-2 mt-1">
                            <div className="text-xs text-gray-500">Eraser Size</div>
                            <input
                                type="range"
                                min="10"
                                max="50"
                                value={eraserSize}
                                onChange={(e) => { e.stopPropagation(); setEraserSize(parseInt(e.target.value)); }}
                                className="w-24 h-2 accent-blue-500"
                            />
                            <div className="text-xs font-mono bg-gray-100 rounded px-1">{eraserSize}px</div>
                        </div>
                    )}
                    
                    <button
                        onClick={clearCanvas}
                        className="mt-2 px-3 py-1 bg-red-500 text-white text-sm rounded-full hover:bg-red-600 transition-colors flex items-center justify-center gap-1"
                    >
                        <MdOutlineFormatColorReset className="text-sm" />
                        Clear All
                    </button>
                </div>
            )}
        </div>
    );
};

export default DrawingLayer; 