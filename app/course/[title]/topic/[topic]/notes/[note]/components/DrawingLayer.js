"use client";
import { useState, useRef, useEffect } from 'react';
import { supabase } from "../../../../../../../utils/supabase/client";
import { MdBrush, MdOutlineColorize, MdOutlineFormatColorReset } from 'react-icons/md';
import { BsEraser } from 'react-icons/bs';
import { ImUndo2 } from 'react-icons/im';

const DrawingLayer = ({ isActive, lessonId }) => {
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
        
        const updateCanvasSize = () => {
            // Get the container dimensions
            const { width, height } = container.getBoundingClientRect();
            
            // Account for device pixel ratio for higher quality on high DPI screens
            const dpr = window.devicePixelRatio || 1;
            
            // Save the current image data before resizing
            let imageData = null;
            if (canvas.width > 0 && canvas.height > 0) {
                try {
                    imageData = ctx.getImageData(0, 0, canvas.width / dpr, canvas.height / dpr);
                } catch (error) {
                    console.error("Error getting image data:", error);
                }
            }
            
            // Update canvas size with DPR
            canvas.width = width * dpr;
            canvas.height = height * dpr;
            
            // Set CSS size
            canvas.style.width = `${width}px`;
            canvas.style.height = `${height}px`;
            
            // Scale the context
            ctx.scale(dpr, dpr);
            
            // Restore context quality settings after resizing
            ctx.lineCap = 'round';
            ctx.lineJoin = 'round';
            ctx.imageSmoothingEnabled = true;
            ctx.imageSmoothingQuality = 'high';
            
            // Restore the saved image data or redraw
            if (imageData && width > 0 && height > 0) {
                try {
                    ctx.putImageData(imageData, 0, 0);
                } catch (error) {
                    console.error("Error restoring image data:", error);
                    redrawCanvas(drawings);
                }
            } else {
                redrawCanvas(drawings);
            }
        };
        
        // Create a resize observer for responsive canvas
        const resizeObserver = new ResizeObserver(() => {
            requestAnimationFrame(updateCanvasSize);
        });
        
        resizeObserver.observe(container);
        updateCanvasSize();
        
        return () => {
            resizeObserver.disconnect();
            if (saveTimeoutRef.current) {
                clearTimeout(saveTimeoutRef.current);
            }
        };
    }, [drawings]);
    
    // Load drawings when component mounts or lessonId changes
    useEffect(() => {
        if (lessonId) {
            loadDrawings();
        }
    }, [lessonId]);
    
    // Redraw when context changes
    useEffect(() => {
        if (context && drawings.length > 0) {
            redrawCanvas(drawings);
        }
    }, [context]);
    
    // Add/remove drawing-active class to body when isActive changes
    useEffect(() => {
        if (isActive) {
            document.body.classList.add('drawing-active');
        } else {
            document.body.classList.remove('drawing-active');
        }
        
        return () => {
            document.body.classList.remove('drawing-active');
        };
    }, [isActive]);
    
    // Load drawings from Supabase
    const loadDrawings = async () => {
        if (!lessonId) return;
        
        try {
            const { data, error } = await supabase
                .from('lessons')
                .select('drawings')
                .eq('id', lessonId)
                .single();
                
            if (error) throw error;
            
            if (data?.drawings) {
                setDrawings(data.drawings);
                
                // If we have a context, redraw immediately
                if (context) {
                    redrawCanvas(data.drawings);
                }
                
                // Clear undo stack when loading new drawings
                setUndoStack([]);
            }
        } catch (error) {
            console.error('Error loading drawings:', error);
        } finally {
            setIsLoading(false);
        }
    };
    
    // Redraw all strokes on the canvas
    const redrawCanvas = (drawingData) => {
        if (!context || !canvasRef.current) return;
        
        const canvas = canvasRef.current;
        const dpr = window.devicePixelRatio || 1;
        
        // Clear canvas
        context.clearRect(0, 0, canvas.width / dpr, canvas.height / dpr);
        
        // Draw all strokes
        drawingData.forEach(stroke => {
            if (!stroke.points || stroke.points.length < 2) return;
            
            context.beginPath();
            context.strokeStyle = stroke.color;
            context.lineWidth = stroke.brushSize;
            context.lineCap = 'round';
            context.lineJoin = 'round';
            
            // Draw using quadratic curves for smoother lines
            context.moveTo(stroke.points[0].x, stroke.points[0].y);
            
            if (stroke.points.length === 2) {
                // If only two points, draw a line
                context.lineTo(stroke.points[1].x, stroke.points[1].y);
            } else {
                // Use quadratic curves for smoother lines with many points
                for (let i = 1; i < stroke.points.length - 1; i++) {
                    const p1 = stroke.points[i];
                    const p2 = stroke.points[i + 1];
                    
                    // Calculate midpoint
                    const midX = (p1.x + p2.x) / 2;
                    const midY = (p1.y + p2.y) / 2;
                    
                    // Draw quadratic curve to midpoint using current point as control
                    context.quadraticCurveTo(p1.x, p1.y, midX, midY);
                }
                
                // Draw the last segment
                const lastIndex = stroke.points.length - 1;
                context.lineTo(stroke.points[lastIndex].x, stroke.points[lastIndex].y);
            }
            
            context.stroke();
        });
    };
    
    // Get the current pointer position
    const getPoint = (e) => {
        if (!canvasRef.current) return null;
        
        // Get canvas position
        const rect = canvasRef.current.getBoundingClientRect();
        
        // Get pointer position (handle both mouse and touch)
        const clientX = e.touches ? e.touches[0].clientX : e.clientX;
        const clientY = e.touches ? e.touches[0].clientY : e.clientY;
        
        // Calculate position relative to canvas
        return {
            x: clientX - rect.left,
            y: clientY - rect.top
        };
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
                const { error } = await supabase
                    .from('lessons')
                    .update({ drawings: updatedDrawings })
                    .eq('id', lessonId);
                    
                if (error) throw error;
            } catch (error) {
                console.error('Error saving drawings:', error);
            }
        }, 1000); // Save after 1 second of inactivity
        
        saveTimeoutRef.current = timeoutId;
    };
    
    // Start drawing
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
            const newStroke = { color, brushSize, points: [point] };
            const newDrawings = [...drawings, newStroke];
            setDrawings(newDrawings);
            
            // Draw the initial point
            context.beginPath();
            context.fillStyle = color;
            context.arc(point.x, point.y, brushSize / 2, 0, Math.PI * 2);
            context.fill();
        }
    };
    
    // Continue drawing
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
                setDrawings(updatedDrawings);
                redrawCanvas(updatedDrawings);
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
                
                // Update drawings state
                setDrawings(newDrawings);
                
                // Save the updated drawings
                debouncedSaveDrawings(newDrawings);
            }
        }
        
        // Update last point
        lastPoint.current = point;
    };
    
    // Stop drawing
    const stopDrawing = (e) => {
        // Prevent event propagation
        if (e) e.stopPropagation();
        
        // Reset drawing state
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
                
            if (error) throw error;
        } catch (error) {
            console.error('Error clearing drawings:', error);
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
    
    return (
        <div
            ref={containerRef}
            className={`absolute top-0 left-0 right-0 bottom-0 w-full h-full z-20 ${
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
                    <div className="text-sm font-medium text-gray-700 mb-1">Drawing Tools</div>
                    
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