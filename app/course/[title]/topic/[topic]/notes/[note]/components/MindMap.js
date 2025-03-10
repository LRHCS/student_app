"use client";
import { useState, useEffect, useRef, useCallback, forwardRef, useImperativeHandle } from 'react';
import { supabase } from '../../../../../../../utils/supabase/client';
import { RiAiGenerate } from "react-icons/ri";
import { toast } from "react-hot-toast";

const Node = ({ node, onDragStart, onDragEnd, onDrag, selected, onClick, onDoubleClick, onConnectionStart, onConnectionEnd, isConnecting, panOffset, onDelete, style }) => {
    const nodeRef = useRef(null);
    const [isDragging, setIsDragging] = useState(false);
    const [dragOffset, setDragOffset] = useState({ x: 0, y: 0 });
    const [isHovered, setIsHovered] = useState(false);

    const handleMouseDown = (e) => {
        // Prevent event bubbling to container when clicking on nodes
        e.stopPropagation();
        
        if (node.isCenter) return; // Prevent dragging center node
        
        if (nodeRef.current) {
            const rect = nodeRef.current.getBoundingClientRect();
            const containerRect = nodeRef.current.parentElement.getBoundingClientRect();
            
            setDragOffset({
                x: e.clientX - ((node.x + (panOffset?.x || 0)) - containerRect.left),
                y: e.clientY - ((node.y + (panOffset?.y || 0)) - containerRect.top)
            });
        }
        setIsDragging(true);
        onDragStart?.(node.id);
    };

    const handleMouseMove = (e) => {
        if (isDragging && nodeRef.current) {
            const containerRect = nodeRef.current.parentElement.getBoundingClientRect();
            const computedX = e.clientX - dragOffset.x + containerRect.left;
            const computedY = e.clientY - dragOffset.y + containerRect.top;
            onDrag?.(node.id, computedX - (panOffset?.x || 0), computedY - (panOffset?.y || 0));
        }
    };

    const handleMouseUp = () => {
        if (isDragging) {
            setIsDragging(false);
            onDragEnd?.(node.id);
        }
    };

    useEffect(() => {
        if (isDragging) {
            window.addEventListener('mousemove', handleMouseMove);
            window.addEventListener('mouseup', handleMouseUp);
            return () => {
                window.removeEventListener('mousemove', handleMouseMove);
                window.removeEventListener('mouseup', handleMouseUp);
            };
        }
    }, [isDragging]);

    return (
        <div
            id={`node-${node.id}`}
            ref={nodeRef}
            className={`absolute p-4 rounded-lg shadow-lg z-0 transform -translate-x-1/2 -translate-y-1/2
                ${node.isCenter ? 'bg-gray-900 text-white' : 'bg-white'} 
                ${selected ? 'ring-4 ring-blue-500 shadow-xl scale-110' : 'ring-1 ring-gray-200 hover:ring-2 hover:ring-gray-300'} 
                ${isConnecting ? 'cursor-crosshair' : 'cursor-pointer'}
                transition-all duration-200`}
            style={{
                left: node.x + (panOffset?.x || 0),
                top: node.y + (panOffset?.y || 0),
                minWidth: node.isCenter ? '200px' : '150px',
                minHeight: node.isCenter ? '80px' : '60px',
                zIndex: selected ? 10 : node.isCenter ? 5 : 0,
                opacity: node.isCollapsed ? 0.7 : 1,
                ...style
            }}
            onMouseEnter={() => setIsHovered(true)}
            onMouseLeave={() => setIsHovered(false)}
            onMouseDown={node.isCenter ? null : handleMouseDown}
            onContextMenu={(e) => e.preventDefault()}
            onClick={(e) => {
                e.stopPropagation();
                if (isConnecting) {
                    onConnectionEnd?.(node.id);
                } else {
                    onClick?.(node.id);
                }
            }}
            onDoubleClick={(e) => {
                e.stopPropagation();
                onDoubleClick?.(node.id);
            }}
        >
            {isHovered && !node.isCenter && (
                <div className="absolute -top-2 -right-2 flex gap-1">
                    <button
                        className="w-6 h-6 bg-blue-500 text-white rounded-full flex items-center justify-center hover:bg-blue-600 transition-colors"
                        onClick={(e) => {
                            e.stopPropagation();
                            node.onToggleCollapse?.();
                        }}
                    >
                        {node.isCollapsed ? '+' : '-'}
                    </button>
                    <button
                        className="w-6 h-6 bg-gray-100 text-gray-600 rounded-full flex items-center justify-center hover:bg-gray-200 transition-colors"
                        onClick={(e) => {
                            e.stopPropagation();
                            onDelete?.();
                        }}
                    >
                        ×
                    </button>
                </div>
            )}
            <div className={`text-center ${selected ? 'font-semibold' : ''}`}>
                {node.isEditing ? (
                    <input
                        type="text"
                        value={node.label}
                        onChange={(e) => node.onLabelChange?.(e.target.value)}
                        onBlur={() => node.onEditComplete?.()}
                        onKeyDown={(e) => {
                            if (e.key === 'Enter') {
                                e.preventDefault();
                                node.onEditComplete?.();
                            }
                        }}
                        className="w-full text-center bg-transparent border-b border-gray-300 focus:outline-none focus:border-blue-500"
                        autoFocus
                    />
                ) : (
                    <span className="select-none">{node.label}</span>
                )}
            </div>
        </div>
    );
};

const Connection = ({ start, end, isTemp = false, panOffset, isCollapsed }) => {
    // Adjust the end point so that the arrow stops at the edge of an elliptical node.
    let adjustedEnd = end;
    if (end && end.id) {
        const dx = end.x - start.x;
        const dy = end.y - start.y;
        const angle = Math.atan2(dy, dx);

        // Define horizontal and vertical radii for the ellipse.
        const a = end.isCenter ? 100 : 60;
        const b = end.isCenter ? 50 : 40;

        let t = 1 / Math.sqrt((Math.pow(Math.cos(angle), 2) / (a * a)) + (Math.pow(Math.sin(angle), 2) / (b * b)));
        if (end.isCenter) {
            t = t * 1.15;
        }

        adjustedEnd = {
            x: end.x - Math.cos(angle) * t,
            y: end.y - Math.sin(angle) * t,
        };
    }

    // Calculate the midpoint for the collapse arrow
    const midX = (start.x + adjustedEnd.x) / 2;
    const midY = (start.y + adjustedEnd.y) / 2;

    return (
        <svg
            className="absolute top-0 left-0 w-full h-full pointer-events-none"
            style={{ zIndex: 0 }}
        >
            <defs>
                <marker
                    id="arrowhead"
                    markerWidth="10"
                    markerHeight="7"
                    refX="10"
                    refY="3.5"
                    orient="auto"
                    markerUnits="strokeWidth"
                >
                    <polygon
                        points="0 0, 10 3.5, 0 7"
                        fill={isTemp ? "#93C5FD" : "#000000"}
                    />
                </marker>
            </defs>
            <line
                x1={start.x + (panOffset?.x || 0)}
                y1={start.y + (panOffset?.y || 0)}
                x2={adjustedEnd.x + (panOffset?.x || 0)}
                y2={adjustedEnd.y + (panOffset?.y || 0)}
                stroke={isTemp ? "#93C5FD" : "#000000"}
                strokeWidth="2"
                strokeDasharray={isTemp ? "5,5" : "none"}
                markerEnd="url(#arrowhead)"
            />
            {!isTemp && isCollapsed && (
                <circle
                    cx={midX + (panOffset?.x || 0)}
                    cy={midY + (panOffset?.y || 0)}
                    r="8"
                    fill="white"
                    stroke="#000000"
                    strokeWidth="1"
                />
            )}
            {!isTemp && isCollapsed && (
                <text
                    x={midX + (panOffset?.x || 0)}
                    y={midY + (panOffset?.y || 0)}
                    textAnchor="middle"
                    dominantBaseline="middle"
                    fontSize="12"
                    fill="#000000"
                >
                    +
                </text>
            )}
        </svg>
    );
};

// Add these utility functions at the top level
const HORIZONTAL_SPACING = 200;  // Space between nodes horizontally
const VERTICAL_SPACING = 100;   // Space between nodes vertically
const ANIMATION_DURATION = 300; // Duration for smooth transitions

const calculateTreeLayout = (nodes, connections) => {
    if (!nodes.length) return nodes;

    const centerNode = nodes.find(n => n.isCenter);
    if (!centerNode) return nodes;

    // Create adjacency lists for both directions
    const childrenMap = new Map();
    const parentMap = new Map();
    nodes.forEach(node => {
        childrenMap.set(node.id, []);
        parentMap.set(node.id, []);
    });
    
    connections.forEach(conn => {
        childrenMap.get(conn.start).push(conn.end);
        parentMap.get(conn.end).push(conn.start);
    });

    // Calculate levels using BFS
    const levels = new Map();
    const queue = [{id: centerNode.id, level: 0}];
    const visited = new Set();
    let minLevel = 0;
    let maxLevel = 0;
    
    levels.set(0, [centerNode.id]);
    visited.add(centerNode.id);

    while (queue.length > 0) {
        const {id, level} = queue.shift();
        
        // Process children (right side)
        const children = childrenMap.get(id) || [];
        if (!levels.has(level + 1)) {
            levels.set(level + 1, []);
        }
        children.forEach(childId => {
            if (!visited.has(childId)) {
                visited.add(childId);
                levels.get(level + 1).push(childId);
                queue.push({id: childId, level: level + 1});
                maxLevel = Math.max(maxLevel, level + 1);
            }
        });

        // Process parents (left side)
        const parents = parentMap.get(id) || [];
        if (!levels.has(level - 1)) {
            levels.set(level - 1, []);
        }
        parents.forEach(parentId => {
            if (!visited.has(parentId)) {
                visited.add(parentId);
                levels.get(level - 1).push(parentId);
                queue.push({id: parentId, level: level - 1});
                minLevel = Math.min(minLevel, level - 1);
            }
        });
    }

    // Calculate positions for each node
    const positions = new Map();
    levels.forEach((nodeIds, level) => {
        const levelWidth = nodeIds.length;
        nodeIds.forEach((id, index) => {
            const x = level * HORIZONTAL_SPACING; // Level can be negative for left side
            const y = ((index - (levelWidth - 1) / 2) * VERTICAL_SPACING);
            positions.set(id, {x, y});
        });
    });

    // Update node positions
    return nodes.map(node => {
        if (positions.has(node.id)) {
            return {
                ...node,
                position: positions.get(node.id)
            };
        }
        return node;
    });
};

const MindMap = ({ lessonId, title }, ref) => {
    const [nodes, setNodes] = useState([]);
    const [connections, setConnections] = useState([]);
    const [selectedNode, setSelectedNode] = useState(null);
    const [collapsedNodes, setCollapsedNodes] = useState(new Set());
    const containerRef = useRef(null);
    const [isConnecting, setIsConnecting] = useState(false);
    const [connectionStart, setConnectionStart] = useState(null);
    const [tempConnection, setTempConnection] = useState(null);
    const [panOffset, setPanOffset] = useState({ x: 0, y: 0 });
    const [isPanning, setIsPanning] = useState(false);
    const [panStart, setPanStart] = useState(null);
    const [centerPosition, setCenterPosition] = useState({ x: 0, y: 0 });
    const [scale, setScale] = useState(1);
    const [isAnimating, setIsAnimating] = useState(false);
    const [isGenerating, setIsGenerating] = useState(false);

    useEffect(() => {
        loadMindMap();
    }, [lessonId]);

    useEffect(() => {
        if (nodes.length > 0 && nodes[0].isCenter) {
            const updatedNodes = [{ ...nodes[0], label: title }, ...nodes.slice(1)];
            setNodes(updatedNodes);
            // Optionally, persist the update to the backend:
            // saveMindMap(updatedNodes, connections);
        }
    }, [title]);

    useEffect(() => {
        if (containerRef.current) {
            const rect = containerRef.current.getBoundingClientRect();
            setCenterPosition({
                x: rect.width / 2,
                y: rect.height / 2
            });
        }
    }, []);

    useEffect(() => {
        if (nodes.length > 0) {
            const updatedNodes = nodes.map(node => 
                node.isCenter ? { ...node, label: title } : node
            );
            setNodes(updatedNodes);
        }
    }, [title]);

    const loadMindMap = async () => {
        if (!lessonId || !containerRef.current) return;

        const { data, error } = await supabase
            .from('lessons')
            .select('mindmap')
            .eq('id', lessonId)
            .single();

        if (error) {
            console.error('Error loading mindmap:', error);
            return;
        }

        if (data?.mindmap?.nodes?.length > 0) {
            const initialNodes = data.mindmap.nodes.map((node, index) => ({
                ...node,
                isCenter: index === 0,
                label: index === 0 ? title : node.label
            }));

            const layoutedNodes = calculateTreeLayout(initialNodes, data.mindmap.connections || []);
            setNodes(layoutedNodes);
            setConnections(data.mindmap.connections || []);
        } else {
            const centerNode = {
                id: '1',
                label: title,
                position: { x: 0, y: 0 },
                isCenter: true,
            };
            setNodes([centerNode]);
            saveMindMap([centerNode], []);
        }
    };

    const saveMindMap = async (updatedNodes, updatedConnections) => {
        const { error } = await supabase
            .from('lessons')
            .update({
                mindmap: {
                    nodes: updatedNodes,
                    connections: updatedConnections,
                },
            })
            .eq('id', lessonId);

        if (error) {
            console.error('Error saving mindmap:', error);
        }
    };

    const generateMindMap = async () => {
        if (!lessonId) return;
        
        try {
            setIsGenerating(true);
            
            const response = await fetch("/api/generateMindMap", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ lessonId }),
            });
            
            const contentType = response.headers.get("content-type");
            if (!contentType || !contentType.includes("application/json")) {
                throw new Error("Server error: Received non-JSON response");
            }
            
            const data = await response.json();
            
            if (!response.ok) {
                throw new Error(data.error || `Error: ${response.status}`);
            }
            
            if (data.nodes && data.connections) {
                // Update the mindmap with the generated data
                setIsAnimating(true);
                setNodes(data.nodes);
                setConnections(data.connections);
                
                // Save the generated mindmap
                setTimeout(() => {
                    setIsAnimating(false);
                    saveMindMap(data.nodes, data.connections);
                    toast.success("Mind map generated successfully!");
                }, ANIMATION_DURATION);
            } else {
                throw new Error("Generated mind map data is incomplete");
            }
        } catch (error) {
            console.error("Error generating mind map:", error);
            toast.error(error.message || "Failed to generate mind map. Please try again.");
        } finally {
            setIsGenerating(false);
        }
    };

    const handleNodeDrag = (nodeId, x, y) => {
        const node = nodes.find(n => n.id === nodeId);
        if (node?.isCenter) return; // Prevent dragging center node

        const containerRect = containerRef.current.getBoundingClientRect();
        const centerX = containerRect.width / 2;
        const centerY = containerRect.height / 2;
        
        // Convert to relative position
        const relativeX = x - centerX;
        const relativeY = y - centerY;

        setNodes(nodes.map(node =>
            node.id === nodeId ? { ...node, position: { x: relativeX, y: relativeY } } : node
        ));
    };

    const handleNodeDragEnd = () => {
        saveMindMap(nodes, connections);
    };

    const addNode = (parentId) => {
        if (!containerRef.current) return;

        const newNode = {
            id: Date.now().toString(),
            label: 'New Node',
            position: { x: 0, y: 0 }, // Initial position will be calculated by layout
        };

        const newNodes = [...nodes, newNode];
        const newConnection = {
            id: Date.now().toString(),
            start: parentId,
            end: newNode.id,
        };
        const newConnections = [...connections, newConnection];

        // Calculate new layout
        const layoutedNodes = calculateTreeLayout(newNodes, newConnections);
        
        setIsAnimating(true);
        setNodes(layoutedNodes);
        setConnections(newConnections);
        setSelectedNode(newNode.id);
        
        setTimeout(() => {
            setIsAnimating(false);
            saveMindMap(layoutedNodes, newConnections);
        }, ANIMATION_DURATION);
    };

    const handleNodeClick = (nodeId) => {
        setSelectedNode(nodeId);
    };

    const handleNodeDoubleClick = (nodeId) => {
        setNodes(nodes.map(node =>
            node.id === nodeId ? { ...node, isEditing: true } : node
        ));
    };

    const handleLabelChange = (nodeId, newLabel) => {
        setNodes(nodes.map(node =>
            node.id === nodeId ? { ...node, label: newLabel } : node
        ));
    };

    const handleEditComplete = (nodeId) => {
        const updatedNodes = nodes.map(node =>
            node.id === nodeId ? { ...node, isEditing: false } : node
        );
        setNodes(updatedNodes);
        saveMindMap(updatedNodes, connections);
    };

    const handleConnectionStart = (nodeId, x, y) => {
        setIsConnecting(true);
        setConnectionStart({ id: nodeId, x, y });
    };

    const handleConnectionEnd = (endNodeId) => {
        if (isConnecting && connectionStart && connectionStart.id !== endNodeId) {
            const newConnection = {
                id: Date.now().toString(),
                start: connectionStart.id,
                end: endNodeId,
            };
            const newConnections = [...connections, newConnection];
            setConnections(newConnections);
            saveMindMap(nodes, newConnections);
        }
        setIsConnecting(false);
        setConnectionStart(null);
        setTempConnection(null);
    };

    const handleMouseMove = (e) => {
        if (isConnecting && connectionStart) {
            const rect = containerRef.current.getBoundingClientRect();
            setTempConnection({
                x: e.clientX - rect.left,
                y: e.clientY - rect.top
            });
        }
    };

    const deleteNode = (nodeId) => {
        // Use a Set to collect all node IDs to remove
        const nodesToDelete = new Set();

        const traverse = (id) => {
            nodesToDelete.add(id);
            // Find children nodes that are connected from this node
            connections.forEach(conn => {
                if (conn.start === id && !nodesToDelete.has(conn.end)) {
                    traverse(conn.end);
                }
            });
        };

        traverse(nodeId);

        // Filter out nodes to remove
        const newNodes = nodes.filter(n => !nodesToDelete.has(n.id));
        // Filter out any connections that involve deleted nodes
        const newConnections = connections.filter(conn => !nodesToDelete.has(conn.start) && !nodesToDelete.has(conn.end));

        setNodes(newNodes);
        setConnections(newConnections);
        saveMindMap(newNodes, newConnections);

        // If the selected node was among the deleted, clear selection
        if (selectedNode && nodesToDelete.has(selectedNode)) {
            setSelectedNode(null);
        }
    };

    useEffect(() => {
        const handleResize = () => {
            loadMindMap();
        };

        window.addEventListener('resize', handleResize);
        return () => window.removeEventListener('resize', handleResize);
    }, []);

    // Function to calculate relative position from center
    const getRelativePosition = (node) => {
        if (!node.position) return { x: 0, y: 0 };
        return {
            x: node.position.x - centerPosition.x,
            y: node.position.y - centerPosition.y
        };
    };

    // Function to calculate absolute position from relative
    const getAbsolutePosition = (node) => {
        if (!containerRef.current) return { x: 0, y: 0 };
        
        const rect = containerRef.current.getBoundingClientRect();
        const centerX = rect.width / 2;
        const centerY = rect.height / 2;

        // For center node, always return center position
        if (node.isCenter) {
            return { x: centerX, y: centerY };
        }

        return {
            x: (node.position?.x || 0) + centerX,
            y: (node.position?.y || 0) + centerY
        };
    };

    // Add wheel handler for zooming
    useEffect(() => {
        const container = containerRef.current;
        if (!container) return;

        const handleWheelEvent = (e) => {
            e.preventDefault();
            const delta = e.deltaY;
            setScale(prevScale => {
                const newScale = delta > 0 
                    ? Math.max(0.5, prevScale - 0.1)
                    : Math.min(2, prevScale + 0.1);
                return newScale;
            });
        };

        container.addEventListener('wheel', handleWheelEvent, { passive: false });
        return () => container.removeEventListener('wheel', handleWheelEvent);
    }, []);

    // Update keyboard handlers
    useEffect(() => {
        const handleKeyDown = (e) => {
            if (selectedNode) {
                const node = nodes.find(n => n.id === selectedNode);
                if (!node) return;

                switch (e.key) {
                    case 'Tab':
                        e.preventDefault();
                        addNode(selectedNode);
                        break;
                    case 'Enter':
                        e.preventDefault();
                        if (node.isEditing) {
                            handleEditComplete(selectedNode);
                        } else {
                            setNodes(nodes.map(n =>
                                n.id === selectedNode ? { ...n, isEditing: true } : n
                            ));
                        }
                        break;
                    case 'Space':
                        e.preventDefault();
                        toggleNodeCollapse(selectedNode);
                        break;
                    case 'Delete':
                    case 'Backspace':
                        if (!node.isEditing) {
                            e.preventDefault();
                            deleteNode(selectedNode);
                        }
                        break;
                    case 'ArrowLeft':
                    case 'ArrowRight':
                    case 'ArrowUp':
                    case 'ArrowDown':
                        e.preventDefault();
                        navigateNodes(e.key);
                        break;
                }
            }
        };

        window.addEventListener('keydown', handleKeyDown);
        return () => window.removeEventListener('keydown', handleKeyDown);
    }, [selectedNode, nodes, connections]);

    // Add navigation function
    const navigateNodes = (direction) => {
        const currentNode = nodes.find(n => n.id === selectedNode);
        if (!currentNode) return;

        const currentPos = getAbsolutePosition(currentNode);
        let closestNode = null;
        let closestDistance = Infinity;

        nodes.forEach(node => {
            if (node.id === selectedNode) return;
            const nodePos = getAbsolutePosition(node);
            const dx = nodePos.x - currentPos.x;
            const dy = nodePos.y - currentPos.y;

            // Check if node is in the correct direction
            const isCorrectDirection = 
                (direction === 'ArrowLeft' && dx < 0) ||
                (direction === 'ArrowRight' && dx > 0) ||
                (direction === 'ArrowUp' && dy < 0) ||
                (direction === 'ArrowDown' && dy > 0);

            if (isCorrectDirection) {
                const distance = Math.sqrt(dx * dx + dy * dy);
                if (distance < closestDistance) {
                    closestDistance = distance;
                    closestNode = node;
                }
            }
        });

        if (closestNode) {
            setSelectedNode(closestNode.id);
        }
    };

    // Add this function to handle panning
    const handlePan = (e) => {
        if (isPanning && panStart) {
            const dx = e.clientX - panStart.x;
            const dy = e.clientY - panStart.y;
            setPanOffset({
                x: panStart.offset.x + dx,
                y: panStart.offset.y + dy
            });
        }
    };

    // Add the centerMindMap function
    const centerMindMap = () => {
        const centerNode = nodes.find(n => n.isCenter);

        
        // Calculate the offset needed to center the root node
        const newPanOffset = {
            x: centerNode.position.x,
            y: centerNode.position.y
        };
        
        setPanOffset(newPanOffset);
        setScale(1);
    };

    const toggleNodeCollapse = (nodeId) => {
        setCollapsedNodes(prev => {
            const newCollapsed = new Set(prev);
            if (newCollapsed.has(nodeId)) {
                newCollapsed.delete(nodeId);
            } else {
                newCollapsed.add(nodeId);
            }
            return newCollapsed;
        });
    };

    const getVisibleNodes = useCallback(() => {
        const visibleNodes = new Set();
        
        const traverse = (nodeId, isVisible) => {
            if (!isVisible) return;
            
            visibleNodes.add(nodeId);
            
            // Only traverse children if the node is not collapsed
            if (!collapsedNodes.has(nodeId)) {
                // Find all child connections
                connections.forEach(conn => {
                    if (conn.start === nodeId) {
                        traverse(conn.end, true);
                    }
                });
            }
        };

        // Find all nodes that are not descendants of any collapsed node
        const isDescendantOfCollapsed = (nodeId) => {
            let current = nodeId;
            while (current) {
                // Find parent connection
                const parentConn = connections.find(conn => conn.end === current);
                if (!parentConn) break;
                
                // If any ancestor is collapsed, this node should be hidden
                if (collapsedNodes.has(parentConn.start)) {
                    return true;
                }
                current = parentConn.start;
            }
            return false;
        };

        // Start from center node
        const centerNode = nodes.find(n => n.isCenter);
        if (centerNode) {
            traverse(centerNode.id, true);
        }

        // Filter out nodes that are descendants of collapsed nodes
        return nodes.filter(node => 
            visibleNodes.has(node.id) && !isDescendantOfCollapsed(node.id)
        );
    }, [nodes, connections, collapsedNodes]);

    const getVisibleConnections = useCallback(() => {
        const visibleNodes = new Set(getVisibleNodes().map(n => n.id));
        
        return connections.filter(conn => 
            visibleNodes.has(conn.start) && 
            visibleNodes.has(conn.end) && 
            !collapsedNodes.has(conn.start)
        );
    }, [connections, nodes, collapsedNodes, getVisibleNodes]);

    // Add a prop to expose the center function
    useImperativeHandle(ref, () => ({
        centerMindMap
    }));

    const handleContainerClick = (e) => {
        // If the click target is the container (empty space), confirm editing on the selected node
        const editingNode = nodes.find(n => n.id === selectedNode && n.isEditing);
        if (editingNode) {
            handleEditComplete(selectedNode);
        }
    };

    return (
        <div 
            ref={containerRef} 
            className="relative w-[100vw] h-full bg-gray-50 overflow-hidden"
            onClick={handleContainerClick}
            onMouseDown={(e) => {
                // Change to left mouse button (button 0)
                if (e.button === 0) {
                    e.preventDefault();
                    setIsPanning(true);
                    setPanStart({ 
                        x: e.clientX, 
                        y: e.clientY, 
                        offset: { ...panOffset } 
                    });
                    document.body.style.cursor = 'grabbing';
                }
            }}
            onMouseMove={(e) => {
                handlePan(e);
                if (isConnecting && connectionStart) {
                    const rect = containerRef.current.getBoundingClientRect();
                    setTempConnection({
                        x: e.clientX - rect.left,
                        y: e.clientY - rect.top
                    });
                }
            }}
            onMouseUp={() => {
                if (isPanning) {
                    setIsPanning(false);
                    setPanStart(null);
                    document.body.style.cursor = 'default';
                }
            }}
            onMouseLeave={() => {
                if (isPanning) {
                    setIsPanning(false);
                    setPanStart(null);
                    document.body.style.cursor = 'default';
                }
            }}
            style={{ cursor: isPanning ? 'grabbing' : 'grab' }}
        >
            <div style={{
                transform: `scale(${scale}) translate(${panOffset.x}px, ${panOffset.y}px)`,
                transformOrigin: 'center',
                width: '100%',
                height: '100%',
                position: 'relative',
                transition: isPanning ? 'none' : 'transform 0.1s ease-out'
            }}>
                {getVisibleConnections().map(connection => {
                    const startNode = nodes.find(n => n.id === connection.start);
                    const endNode = nodes.find(n => n.id === connection.end);
                    if (!startNode || !endNode) return null;

                    const startPos = getAbsolutePosition(startNode);
                    const endPos = getAbsolutePosition(endNode);

                    return (
                        <Connection
                            key={connection.id}
                            start={{ ...startNode, x: startPos.x, y: startPos.y }}
                            end={{ ...endNode, x: endPos.x, y: endPos.y }}
                            panOffset={panOffset}
                            isCollapsed={collapsedNodes.has(connection.start)}
                        />
                    );
                })}

                {isConnecting && connectionStart && tempConnection && (
                    <Connection
                        start={connectionStart}
                        end={tempConnection}
                        isTemp={true}
                        panOffset={panOffset}
                        isCollapsed={collapsedNodes.has(connectionStart.id)}
                    />
                )}

                {getVisibleNodes().map(node => {
                    const absPos = getAbsolutePosition(node);
                    return (
                        <Node
                            key={node.id}
                            node={{
                                ...node,
                                x: absPos.x,
                                y: absPos.y,
                                label: node.isCenter ? title : node.label,
                                onLabelChange: (label) => handleLabelChange(node.id, label),
                                onEditComplete: () => handleEditComplete(node.id),
                                isCollapsed: collapsedNodes.has(node.id),
                                onToggleCollapse: () => toggleNodeCollapse(node.id)
                            }}
                            selected={selectedNode === node.id}
                            onDrag={handleNodeDrag}
                            onDragEnd={handleNodeDragEnd}
                            onClick={handleNodeClick}
                            onDoubleClick={handleNodeDoubleClick}
                            onConnectionStart={handleConnectionStart}
                            onConnectionEnd={handleConnectionEnd}
                            isConnecting={isConnecting}
                            panOffset={panOffset}
                            onDelete={() => deleteNode(node.id)}
                            style={{
                                transition: isAnimating ? `all ${ANIMATION_DURATION}ms ease-in-out` : 'none'
                            }}
                        />
                    );
                })}
            </div>
            
            {/* Controls */}
            <div className="absolute top-4 left-4 z-10 flex flex-col gap-2">
                <button
                    className="bg-blue-500 text-white p-2 rounded-lg hover:bg-blue-600 w-10 h-10 flex items-center justify-center"
                    onClick={() => setScale(prev => Math.min(prev + 0.1, 2))}
                >
                    <svg width="24" height="24" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
                        <path d="M12 4V20M4 12H20" stroke="currentColor" strokeWidth="2" strokeLinecap="round"/>
                    </svg>
                </button>
                <button
                    className="bg-blue-500 text-white p-2 rounded-lg hover:bg-blue-600 w-10 h-10 flex items-center justify-center"
                    onClick={() => setScale(prev => Math.max(prev - 0.1, 0.5))}
                >
                    <svg width="24" height="24" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
                        <path d="M4 12H20" stroke="currentColor" strokeWidth="2" strokeLinecap="round"/>
                    </svg>
                </button>
                <button
                    className="bg-blue-500 text-white p-2 rounded-lg hover:bg-blue-600 w-10 h-10 flex items-center justify-center"
                    onClick={() => {
                        centerMindMap();
                    }}
                >
                    <svg width="24" height="24" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
                        <path d="M12 4L12 20M4 12L20 12" stroke="currentColor" strokeWidth="2" strokeLinecap="round"/>
                        <circle cx="12" cy="12" r="9" stroke="currentColor" strokeWidth="2"/>
                    </svg>
                </button>
                <button
                    className="bg-violet-500 text-white p-2 rounded-lg hover:bg-violet-600 flex items-center justify-center gap-1"
                    onClick={generateMindMap}
                    disabled={isGenerating || isAnimating}
                >
                    {isGenerating ? (
                        <div className="w-5 h-5 border-2 border-white border-t-transparent rounded-full animate-spin"></div>
                    ) : (
                        <RiAiGenerate size={18} />
                    )}
                </button>
            </div>
        </div>
    );
};

export default MindMap; 