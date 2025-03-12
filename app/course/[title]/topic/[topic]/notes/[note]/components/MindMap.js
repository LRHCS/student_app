"use client";
import { useState, useEffect, useRef, useCallback, forwardRef, useImperativeHandle } from 'react';
import { supabase } from '../../../../../../../utils/supabase/client';
import { RiAiGenerate } from "react-icons/ri";
import { toast } from "react-hot-toast";

const Node = ({ node, onDragStart, onDragEnd, onDrag, selected, onClick, onDoubleClick, onConnectionStart, onConnectionEnd, isConnecting, panOffset, onDelete, style, ...rest }) => {
    const nodeRef = useRef(null);
    const [isHovered, setIsHovered] = useState(false);
    const [isDragging, setIsDragging] = useState(false);
    const [dragStart, setDragStart] = useState(null);

    const handleMouseDown = (e) => {
        // Prevent event bubbling to container when clicking on nodes
        e.stopPropagation();
        
        // Initialize drag if it's not the center node
        if (!node.isCenter) {
            setIsDragging(true);
            setDragStart({
                x: e.clientX,
                y: e.clientY
            });
        }
        
        // Trigger the click handler
        onClick?.(node.id);
    };

    const handleMouseMove = (e) => {
        if (isDragging && dragStart) {
            const dx = e.clientX - dragStart.x;
            const dy = e.clientY - dragStart.y;
            
            // If movement is significant, trigger drag
            if (Math.abs(dx) > 5 || Math.abs(dy) > 5) {
                onDrag?.(node.id, dx, dy);
            }
        }
    };

    const handleMouseUp = (e) => {
        if (isDragging) {
            setIsDragging(false);
            onDragEnd?.(node.id);
        }
    };

    // Use the node's color if available, otherwise use defaults
    const bgColor = selected 
        ? 'bg-blue-500' 
        : node.color?.bg 
            ? '' 
            : node.isCenter 
                ? 'bg-gray-900' 
                : 'bg-white';
                
    const textColor = node.color?.text 
        ? '' 
        : node.isCenter || selected 
            ? 'text-white' 
            : 'text-gray-800';

    // Function to truncate text if too long
    const truncateText = (text, maxLength = 25) => {
        if (!text) return '';
        if (text.length <= maxLength) return text;
        return text.substring(0, maxLength) + '...';
    };

    // Add global event listeners for mouse move and up when dragging
    useEffect(() => {
        if (isDragging) {
            const handleGlobalMouseMove = (e) => handleMouseMove(e);
            const handleGlobalMouseUp = (e) => handleMouseUp(e);
            
            document.addEventListener('mousemove', handleGlobalMouseMove);
            document.addEventListener('mouseup', handleGlobalMouseUp);
            
            return () => {
                document.removeEventListener('mousemove', handleGlobalMouseMove);
                document.removeEventListener('mouseup', handleGlobalMouseUp);
            };
        }
    }, [isDragging, dragStart]);

    return (
        <div
            ref={nodeRef}
            data-node-id={node.id}
            className={`absolute transform -translate-x-1/2 -translate-y-1/2 px-3 py-2 rounded-md ${
                bgColor
            } ${textColor} ${
                node.isCenter 
                    ? 'font-semibold shadow-lg min-w-[140px] max-w-[180px]' 
                    : selected 
                        ? 'shadow-md min-w-[100px] max-w-[150px]' 
                        : 'shadow-sm hover:shadow-md min-w-[100px] max-w-[150px]'
            } transition-all duration-300 ease-in-out z-10 ${
                node.isCollapsed ? 'border-2 border-dashed border-gray-400' : ''
            } ${isDragging ? 'cursor-grabbing' : 'cursor-grab'}`}
            style={{
                left: node.position?.x,
                top: node.position?.y,
                opacity: node.isVisible === false ? 0 : 1,
                backgroundColor: node.color?.bg && !selected ? node.color.bg : undefined,
                color: node.color?.text ? node.color.text : undefined,
                ...style
            }}
            onClick={(e) => {
                e.stopPropagation();
                onClick?.(node.id);
            }}
            onDoubleClick={() => onDoubleClick?.(node.id)}
            onMouseEnter={() => setIsHovered(true)}
            onMouseLeave={() => setIsHovered(false)}
            onMouseDown={handleMouseDown}
            title={node.label} // Add full text as title for hover tooltip
            {...rest}
        >
            {/* Removed hover buttons - using keyboard shortcuts instead */}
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
                                e.stopPropagation();
                                node.onEditComplete?.();
                            } else if (e.key === 'Escape') {
                                e.preventDefault();
                                e.stopPropagation();
                                // Cancel editing without saving changes
                                node.onEditComplete?.();
                            }
                        }}
                        className="w-full text-center bg-transparent border-b border-gray-300 focus:outline-none focus:border-blue-500 px-2 py-1"
                        autoFocus
                        onClick={(e) => e.stopPropagation()}
                    />
                ) : (
                    <span className="select-none break-words text-sm leading-tight line-clamp-3">{node.label}</span>
                )}
            </div>
        </div>
    );
};

const Connection = ({ start, end, isTemp = false, panOffset, isCollapsed }) => {
    // Determine if the nodes are on left or right side of the center
    const isStartLeftOfEnd = start.position?.x < end.position?.x;
    
    // Define node dimensions - update these to match the new max-width values
    // Using slightly smaller dimensions than the actual max-width to account for padding
    const startNodeWidth = start.isCenter ? 170 : 140;  // Reduced to better match actual visual width
    const startNodeHeight = start.isCenter ? 60 : 50;
    const endNodeWidth = end.isCenter ? 170 : 140;
    const endNodeHeight = end.isCenter ? 60 : 50;
    
    // Add extension to ensure connections properly reach the nodes
    const startExtension = 3;  // Smaller extension to avoid overshooting
    const endExtension = 0;    // No pull-back needed with proper arrowhead positioning
    
    // Calculate connection points at the middle of the sides
    // For the start node - always use right side if node is on left, left side if node is on right
    let startX = isStartLeftOfEnd 
        ? start.position?.x + startNodeWidth/2 + startExtension     // Right side of node
        : start.position?.x - startNodeWidth/2 - startExtension;   // Left side of node
    let startY = start.position?.y;  // Middle height
    
    // For the end node - always use left side if node is on right, right side if node is on left
    let endX = isStartLeftOfEnd 
        ? end.position?.x - endNodeWidth/2 + endExtension    // Left side of node
        : end.position?.x + endNodeWidth/2 - endExtension;   // Right side of node
    let endY = end.position?.y;  // Middle height
    
    // Calculate control points for the curve
    // The distance factor affects the curvature
    const distance = Math.sqrt(
        Math.pow(endX - startX, 2) + 
        Math.pow(endY - startY, 2)
    );
    const curveOffset = distance * 0.25; // Less curvature for more direct lines
    
    const midX = (startX + endX) / 2;
    const midY = (startY + endY) / 2;
    
    // Create Bezier curve control points
    let cx1, cy1, cx2, cy2;
    
    // Direction of the curve depends on whether we're going left or right
    if (isStartLeftOfEnd) {
        // Going right
        cx1 = startX + curveOffset;
        cy1 = startY;
        cx2 = endX - curveOffset;
        cy2 = endY;
    } else {
        // Going left
        cx1 = startX - curveOffset;
        cy1 = startY;
        cx2 = endX + curveOffset;
        cy2 = endY;
    }

    // Determine stroke color from the node colors
    const strokeColor = isTemp 
        ? "#aaa" 
        : start.color?.bg || end.color?.bg 
            ? start.color?.bg || end.color?.bg 
            : "#666";

    // Create a unique marker ID for each connection to support different colors
    const markerId = `arrowhead-${start.id}-${end.id}`;

    return (
        <svg
            className="absolute top-0 left-0 w-full h-full pointer-events-none"
            style={{ 
                zIndex: 0,
                overflow: 'visible' // Allow SVG content to exceed container boundaries
            }}
        >
            <defs>
                <marker
                    id={markerId}
                    markerWidth="8"
                    markerHeight="6"
                    refX="7"
                    refY="3"
                    orient="auto"
                    markerUnits="strokeWidth"
                >
                    <polygon points="0 0, 8 3, 0 6" fill={strokeColor} />
                </marker>
            </defs>
            <path
                d={`M ${startX} ${startY} C ${cx1} ${cy1}, ${cx2} ${cy2}, ${endX} ${endY}`}
                fill="none"
                stroke={strokeColor}
                strokeWidth={isTemp ? 1 : 2.5}
                strokeDasharray={isTemp ? "5,5" : isCollapsed ? "5,5" : "none"}
                markerEnd={isTemp ? "" : `url(#${markerId})`}
            />
        </svg>
    );
};

// Constants for layout
const HORIZONTAL_SPACING = 320; // Increased horizontal spacing between levels
const VERTICAL_SPACING = 100;   // Increased vertical spacing between nodes in the same level
const GROUP_VERTICAL_SPACING = 140; // Increased vertical spacing between different branch groups
const ANIMATION_DURATION = 500;

// Color schemes for different branches
const BRANCH_COLORS = [
    { bg: "#ef4444", text: "white" },      // Red
    { bg: "#f97316", text: "white" },      // Orange
    { bg: "#eab308", text: "white" },      // Yellow
    { bg: "#10b981", text: "white" },      // Green
    { bg: "#0ea5e9", text: "white" },      // Blue
    { bg: "#8b5cf6", text: "white" },      // Purple
];

const calculateTreeLayout = (nodes, connections) => {
    if (!nodes.length) return nodes;

    const centerNode = nodes.find(n => n.isCenter);
    if (!centerNode) return nodes;

    // Create tree structure
    const childrenMap = new Map();
    const parentMap = new Map();
    nodes.forEach(node => {
        childrenMap.set(node.id, []);
        parentMap.set(node.id, null);
    });
    
    connections.forEach(conn => {
        childrenMap.get(conn.start).push(conn.end);
        parentMap.set(conn.end, conn.start);
    });

    // Calculate depth of each node using BFS
    const depths = new Map();
    const queue = [{id: centerNode.id, depth: 0}];
    depths.set(centerNode.id, 0);
    
    while (queue.length > 0) {
        const {id, depth} = queue.shift();
        const children = childrenMap.get(id) || [];
        
        for (const childId of children) {
            if (!depths.has(childId)) {
                depths.set(childId, depth + 1);
                queue.push({id: childId, depth: depth + 1});
            }
        }
    }
    
    // Identify main branches from center node
    const mainBranches = childrenMap.get(centerNode.id) || [];
    
    // Explicitly assign branches to left/right sides (first half to right, second half to left)
    const totalBranches = mainBranches.length;
    const rightBranchCount = Math.ceil(totalBranches / 2);
    
    const rightBranches = mainBranches.slice(0, rightBranchCount);
    const leftBranches = mainBranches.slice(rightBranchCount);
    
    // Store branch colors for nodes
    const branchColors = new Map();
    
    // Assign colors to main branches
    [...rightBranches, ...leftBranches].forEach((branchId, index) => {
        const colorIndex = index % BRANCH_COLORS.length;
        branchColors.set(branchId, BRANCH_COLORS[colorIndex]);
    });
    
    // Get all nodes in each branch (including the branch root)
    const getBranchNodes = (rootId) => {
        const result = [rootId];
        const queue = [rootId];
        
        while (queue.length > 0) {
            const id = queue.shift();
            const children = childrenMap.get(id) || [];
            result.push(...children);
            queue.push(...children);
        }
        
        return result;
    };
    
    // Calculate the tree height for each branch (for vertical positioning)
    const calculateBranchHeight = (branchId) => {
        // Get all nodes in this branch
        const branchNodes = getBranchNodes(branchId);
        
        // Group nodes by level
        const nodesByLevel = new Map();
        branchNodes.forEach(nodeId => {
            const depth = depths.get(nodeId);
            if (!nodesByLevel.has(depth)) {
                nodesByLevel.set(depth, []);
            }
            nodesByLevel.get(depth).push(nodeId);
        });
        
        // Find the level with the most nodes
        let maxNodesInLevel = 0;
        nodesByLevel.forEach(nodesInLevel => {
            maxNodesInLevel = Math.max(maxNodesInLevel, nodesInLevel.length);
        });
        
        // Calculate total height of the branch
        return (maxNodesInLevel - 1) * VERTICAL_SPACING;
    };
    
    // Calculate the height of each branch
    const branchHeights = new Map();
    [...rightBranches, ...leftBranches].forEach(branchId => {
        branchHeights.set(branchId, calculateBranchHeight(branchId));
    });
    
    // Mark each node with its branch for coloring
    const nodeBranches = new Map();
    [...rightBranches, ...leftBranches].forEach(branchId => {
        const branchNodes = getBranchNodes(branchId);
        branchNodes.forEach(nodeId => {
            nodeBranches.set(nodeId, branchId);
        });
    });
    
    // Get all nodes in each side
    const rightNodes = rightBranches.flatMap(getBranchNodes);
    const leftNodes = leftBranches.flatMap(getBranchNodes);
    
    // Organize nodes by level, branch, and side
    const levelBranchMap = new Map();
    
    // Initialize the map
    for (let i = 0; i <= Math.max(...Array.from(depths.values()), 0); i++) {
        levelBranchMap.set(i, new Map());
    }
    
    // Populate the map
    nodes.forEach(node => {
        if (node.id === centerNode.id) return;
        
        const depth = depths.get(node.id);
        const branchId = nodeBranches.get(node.id);
        
        if (depth !== undefined && branchId) {
            if (!levelBranchMap.get(depth).has(branchId)) {
                levelBranchMap.get(depth).set(branchId, []);
            }
            levelBranchMap.get(depth).get(branchId).push(node.id);
        }
    });
    
    // Calculate positions
    const positions = new Map();
    const nodeColors = new Map();
    
    // Position center node
    positions.set(centerNode.id, { x: 0, y: 0 });
    nodeColors.set(centerNode.id, { bg: "#171741", text: "white" }); // Dark blue for central topic
    
    // Calculate vertical spacing for each side
    const rightTotalHeight = rightBranches.reduce((sum, branchId) => 
        sum + branchHeights.get(branchId), 0) + 
        (rightBranches.length - 1) * GROUP_VERTICAL_SPACING;
    
    const leftTotalHeight = leftBranches.reduce((sum, branchId) => 
        sum + branchHeights.get(branchId), 0) + 
        (leftBranches.length - 1) * GROUP_VERTICAL_SPACING;
    
    // Position right branches (top to bottom)
    let rightCurrentY = -rightTotalHeight / 2;
    rightBranches.forEach(branchId => {
        const branchHeight = branchHeights.get(branchId);
        // Position the branch root (first level node)
        const branchRootY = rightCurrentY + branchHeight / 2;
        positions.set(branchId, { x: HORIZONTAL_SPACING, y: branchRootY });
        nodeColors.set(branchId, branchColors.get(branchId));
        
        // Position all nodes in this branch by level
        for (let level = 2; level <= Math.max(...Array.from(depths.values())); level++) {
            if (levelBranchMap.get(level).has(branchId)) {
                const nodesInLevel = levelBranchMap.get(level).get(branchId);
                const levelHeight = (nodesInLevel.length - 1) * VERTICAL_SPACING;
                const levelStartY = branchRootY - levelHeight / 2;
                
                nodesInLevel.forEach((nodeId, index) => {
                    positions.set(nodeId, {
                        x: level * HORIZONTAL_SPACING,
                        y: levelStartY + index * VERTICAL_SPACING
                    });
                    nodeColors.set(nodeId, branchColors.get(branchId));
                });
            }
        }
        
        rightCurrentY += branchHeight + GROUP_VERTICAL_SPACING;
    });
    
    // Position left branches (top to bottom)
    let leftCurrentY = -leftTotalHeight / 2;
    leftBranches.forEach(branchId => {
        const branchHeight = branchHeights.get(branchId);
        // Position the branch root (first level node)
        const branchRootY = leftCurrentY + branchHeight / 2;
        positions.set(branchId, { x: -HORIZONTAL_SPACING, y: branchRootY });
        nodeColors.set(branchId, branchColors.get(branchId));
        
        // Position all nodes in this branch by level
        for (let level = 2; level <= Math.max(...Array.from(depths.values())); level++) {
            if (levelBranchMap.get(level).has(branchId)) {
                const nodesInLevel = levelBranchMap.get(level).get(branchId);
                const levelHeight = (nodesInLevel.length - 1) * VERTICAL_SPACING;
                const levelStartY = branchRootY - levelHeight / 2;
                
                nodesInLevel.forEach((nodeId, index) => {
                    positions.set(nodeId, {
                        x: -level * HORIZONTAL_SPACING,
                        y: levelStartY + index * VERTICAL_SPACING
                    });
                    nodeColors.set(nodeId, branchColors.get(branchId));
                });
            }
        }
        
        leftCurrentY += branchHeight + GROUP_VERTICAL_SPACING;
    });
    
    // Apply positions and colors to nodes
    return nodes.map(node => {
        const result = { ...node };
        
        if (positions.has(node.id)) {
            result.position = positions.get(node.id);
        }
        
        if (nodeColors.has(node.id)) {
            result.color = nodeColors.get(node.id);
        }
        
        return result;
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
    const [isNodeAdded, setIsNodeAdded] = useState(false);
    const [isEditing, setIsEditing] = useState(false);
    const [viewportDimensions, setViewportDimensions] = useState({ width: 0, height: 0 });

    // Apply layout whenever nodes or connections change
    useEffect(() => {
        if (nodes.length > 0 && connections.length > 0) {
            applyLayoutWithAnimation();
        }
    }, [nodes.length, connections.length]);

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
            const updateDimensions = () => {
                const rect = containerRef.current.getBoundingClientRect();
                setCenterPosition({
                    x: rect.width / 2,
                    y: rect.height / 2
                });
                setViewportDimensions({
                    width: rect.width,
                    height: rect.height
                });
            };
            
            updateDimensions();
            window.addEventListener('resize', updateDimensions);
            return () => window.removeEventListener('resize', updateDimensions);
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

    useEffect(() => {
        if (isNodeAdded) {
            // Recalculate layout when a node is added
            const layoutedNodes = calculateTreeLayout(nodes, connections);
            setNodes(layoutedNodes);
            setIsNodeAdded(false);
        }
    }, [isNodeAdded, nodes, connections]);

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

    const handleNodeDrag = (nodeId, dx, dy) => {
        // Update the node position during drag
        setNodes(prevNodes =>
            prevNodes.map(node => {
                if (node.id === nodeId) {
                    // During drag, we just temporarily move the node visually
                    return {
                        ...node,
                        dragOffset: { x: dx, y: dy }
                    };
                }
                return node;
            })
        );
    };

    const handleNodeDragEnd = (nodeId) => {
        // Find the dragged node
        const draggedNode = nodes.find(n => n.id === nodeId);
        if (!draggedNode) return;

        // Check if the node was dropped over another node (to create a connection)
        const draggedNodeElement = document.elementFromPoint(
            draggedNode.position.x + centerPosition.x + (draggedNode.dragOffset?.x || 0),
            draggedNode.position.y + centerPosition.y + (draggedNode.dragOffset?.y || 0)
        );

        // Find the drop target node (if any)
        let dropTargetNodeId = null;
        let currentElement = draggedNodeElement;
        
        // Walk up the DOM to find a Node element (checking for data attributes)
        while (currentElement && !dropTargetNodeId) {
            // Check if this is a node element
            const currentNodeId = currentElement.getAttribute('data-node-id');
            if (currentNodeId && currentNodeId !== nodeId) {
                dropTargetNodeId = currentNodeId;
                break;
            }
            currentElement = currentElement.parentElement;
        }

        if (dropTargetNodeId && dropTargetNodeId !== nodeId) {
            // Create a connection between the nodes
            const existingConnection = connections.find(
                conn => conn.start === dropTargetNodeId && conn.end === nodeId
            );

            if (!existingConnection) {
                // Check if this would create a cycle
                const wouldCreateCycle = checkForCycles(connections, dropTargetNodeId, nodeId);
                
                if (!wouldCreateCycle) {
                    // Find any existing connections where the dragged node is the end
                    const oldConnections = connections.filter(conn => conn.end === nodeId);
                    
                    // Remove old connections
                    const filteredConnections = connections.filter(conn => conn.end !== nodeId);
                    
                    // Add the new connection
                    const newConnection = {
                        id: Date.now().toString(),
                        start: dropTargetNodeId,
                        end: nodeId
                    };
                    
                    const updatedConnections = [...filteredConnections, newConnection];
                    setConnections(updatedConnections);
                    
                    // Reset the dragOffset and re-apply the layout
                    setNodes(prevNodes =>
                        prevNodes.map(node => ({
                            ...node,
                            dragOffset: undefined
                        }))
                    );
                    
                    setTimeout(() => {
                        saveMindMap(nodes, updatedConnections);
                    }, ANIMATION_DURATION);
                    
                    return;
                }
            }
        }
        
        // Just reset the dragOffset if no connection was made
        setNodes(prevNodes =>
            prevNodes.map(node => ({
                ...node,
                dragOffset: undefined
            }))
        );
    };

    // Function to check if adding a connection would create a cycle
    const checkForCycles = (connections, sourceId, targetId) => {
        const visited = new Set();
        
        const dfs = (nodeId) => {
            if (nodeId === sourceId) return true; // Cycle detected
            if (visited.has(nodeId)) return false;
            
            visited.add(nodeId);
            
            // Check all outgoing connections
            for (const conn of connections) {
                if (conn.start === nodeId) {
                    if (dfs(conn.end)) return true;
                }
            }
            
            return false;
        };
        
        return dfs(targetId);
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

        // The layout will be applied automatically by the useEffect
        setNodes(newNodes);
        setConnections(newConnections);
        setSelectedNode(newNode.id);
        
        setTimeout(() => {
            saveMindMap(newNodes, newConnections);
        }, ANIMATION_DURATION);
    };

    const handleNodeClick = (nodeId) => {
        setSelectedNode(nodeId);
    };

    const handleNodeDoubleClick = (nodeId) => {
        // Set the selected node and enable editing mode
        setSelectedNode(nodeId);
        setIsEditing(true);
        // Stop any ongoing connection
        if (isConnecting) {
            setIsConnecting(false);
            setConnectionStart(null);
            setTempConnection(null);
        }
    };

    const handleLabelChange = (nodeId, newLabel) => {
        setNodes(nodes.map(node =>
            node.id === nodeId ? { ...node, label: newLabel } : node
        ));
    };

    const handleEditComplete = (nodeId) => {
        // Save the current state of nodes (including any edits made)
        setIsEditing(false);
        
        // Update the timestamp to trigger a save
        const updatedNodes = nodes.map(node => {
            if (node.id === nodeId) {
                return {
                    ...node,
                    lastUpdated: Date.now()
                };
            }
            return node;
        });
        
        // Save the mindmap with the updated nodes
        setNodes(updatedNodes);
        saveMindMap(updatedNodes, connections);
    };

    const handleConnectionStart = (nodeId, x, y) => {
        if (isEditing) return;
        
        const node = nodes.find(n => n.id === nodeId);
        if (!node) return;
        
        setIsConnecting(true);
        
        // Get container-relative position for the connection start
        const containerRect = containerRef.current.getBoundingClientRect();
        
        setConnectionStart({
            id: nodeId,
            position: {
                x: x,
                y: y
            },
            isCenter: node.isCenter
        });
        
        // Initialize temporary connection end position
        setTempConnection({
            x: x,
            y: y
        });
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

    // Apply layout with animation
    const applyLayoutWithAnimation = () => {
        // Calculate new layout
        const layoutedNodes = calculateTreeLayout(nodes, connections);
        
        setIsAnimating(true);
        setNodes(layoutedNodes);
        
        setTimeout(() => {
            setIsAnimating(false);
        }, ANIMATION_DURATION);
    };

    // Function to check if a node is within the visible viewport plus a margin
    const isNodeVisible = useCallback((node) => {
        if (!containerRef.current || !node.position) return true;
        
        // Add a large margin around the viewport to ensure nodes that are slightly off-screen
        // still have their connections rendered
        const margin = Math.max(viewportDimensions.width, viewportDimensions.height) * 2;
        
        // Get container rect
        const containerRect = containerRef.current.getBoundingClientRect();
        const centerX = containerRect.width / 2;
        const centerY = containerRect.height / 2;
        
        // Calculate absolute position accounting for center offset, panning and scale
        const x = (node.position.x + centerX) * scale + panOffset.x;
        const y = (node.position.y + centerY) * scale + panOffset.y;
        
        // Check if node is within the viewport including the margin
        return x >= -margin && 
               x <= viewportDimensions.width + margin && 
               y >= -margin && 
               y <= viewportDimensions.height + margin;
    }, [viewportDimensions, scale, panOffset]);

    // Function to check if a node is a descendant of a collapsed node
    const isDescendantOfCollapsed = useCallback((nodeId) => {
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
    }, [connections, collapsedNodes]);

    // Get visible connections including those that might be partly off-screen
    const getVisibleConnections = useCallback(() => {
        return connections.filter(connection => {
            const startNode = nodes.find(n => n.id === connection.start);
            const endNode = nodes.find(n => n.id === connection.end);
            
            if (!startNode || !endNode) return false;
            
            // Check if either node is hidden due to being collapsed
            if (isDescendantOfCollapsed(connection.end)) return false;
            
            // Always render all connections regardless of viewport position
            // This ensures connections to nodes outside the initial viewport are still rendered
            return true;
        });
    }, [connections, nodes, collapsedNodes, isDescendantOfCollapsed]);

    // Get visible nodes (not descendants of collapsed nodes)
    const getVisibleNodes = useCallback(() => {
        return nodes.filter(node => !isDescendantOfCollapsed(node.id));
    }, [nodes, isDescendantOfCollapsed]);

    // Add a prop to expose the center function
    useImperativeHandle(ref, () => ({
        centerMindMap
    }));

    const handleContainerClick = (e) => {
        // If the click target is the container (empty space), confirm editing on the selected node
        if (isEditing && selectedNode) {
            e.stopPropagation();
            handleEditComplete(selectedNode);
        }
    };

    // Add mouse wheel handler for zooming
    useEffect(() => {
        const handleWheel = (e) => {
            e.preventDefault();
            
            // Determine zoom direction and factor
            const zoomFactor = e.deltaY < 0 ? 1.1 : 0.9;
            
            // Get current scale and calculate new scale
            const newScale = Math.max(0.3, Math.min(2.5, scale * zoomFactor));
            
            // Update the scale
            setScale(newScale);
        };
        
        // Add wheel event listener to container
        const container = containerRef.current;
        if (container) {
            container.addEventListener('wheel', handleWheel, { passive: false });
        }
        
        // Clean up event listener on unmount
        return () => {
            if (container) {
                container.removeEventListener('wheel', handleWheel);
            }
        };
    }, [scale, containerRef]);

    // Implementation of handlePan - needed for panning functionality
    const handlePan = useCallback((e) => {
        if (isPanning && panStart) {
            const dx = e.clientX - panStart.x;
            const dy = e.clientY - panStart.y;
            setPanOffset({
                x: panStart.offset.x + dx,
                y: panStart.offset.y + dy
            });
        }
    }, [isPanning, panStart]);

    // Toggle node collapse function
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

    // Add keyboard event handlers
    useEffect(() => {
        const handleKeyDown = (e) => {
            // Only handle keyboard shortcuts when not in edit mode
            if (isEditing) return;
            
            switch (e.key) {
                case 'Tab':
                    // Add a new child node to the selected node
                    if (selectedNode) {
                        e.preventDefault();
                        addNode(selectedNode);
                    }
                    break;
                case 'Backspace':
                case 'Delete':
                    // Delete the selected node
                    if (selectedNode && !nodes.find(n => n.id === selectedNode)?.isCenter) {
                        e.preventDefault();
                        deleteNode(selectedNode);
                    }
                    break;
                case 'Enter':
                    // Start editing the selected node
                    if (selectedNode) {
                        e.preventDefault();
                        setIsEditing(true);
                    }
                    break;
                case 'Escape':
                    // Cancel any ongoing action
                    if (isConnecting) {
                        e.preventDefault();
                        setIsConnecting(false);
                        setConnectionStart(null);
                        setTempConnection(null);
                    }
                    break;
            }
        };
        
        window.addEventListener('keydown', handleKeyDown);
        return () => window.removeEventListener('keydown', handleKeyDown);
    }, [selectedNode, isEditing, isConnecting, nodes, connections]);

    // Function to reset view back to default
    const resetView = useCallback(() => {
        setScale(1);
        setPanOffset({ x: 0, y: 0 });
    }, []);

    // Function to zoom in
    const zoomIn = useCallback(() => {
        setScale(prev => Math.min(2.5, prev * 1.2));
    }, []);

    // Function to zoom out
    const zoomOut = useCallback(() => {
        setScale(prev => Math.max(0.3, prev * 0.8));
    }, []);

    return (
        <div className="relative w-full h-full bg-gray-50 overflow-hidden">
            {/* Zoom controls */}
            <div className="absolute bottom-4 left-4 z-50 flex flex-col bg-white shadow-md rounded-lg p-1">
                <button 
                    className="p-2 hover:bg-gray-100 rounded-md" 
                    onClick={zoomIn}
                    title="Zoom In"
                >
                    <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 6v6m0 0v6m0-6h6m-6 0H6" />
                    </svg>
                </button>
                <button 
                    className="p-2 hover:bg-gray-100 rounded-md" 
                    onClick={zoomOut}
                    title="Zoom Out"
                >
                    <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M18 12H6" />
                    </svg>
                </button>
                <button 
                    className="p-2 hover:bg-gray-100 rounded-md mt-1" 
                    onClick={resetView}
                    title="Reset View"
                >
                    <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 4h16v16H4z" />
                    </svg>
                </button>
            </div>
            
            {/* Generate AI button */}
            <button 
                className="absolute bottom-4 right-4 z-50 bg-blue-600 hover:bg-blue-700 text-white p-2 rounded-full shadow-lg flex items-center justify-center transition-all duration-200"
                onClick={generateMindMap} 
                disabled={isGenerating}
                title="Generate Mind Map with AI"
            >
                {isGenerating ? (
                    <div className="w-5 h-5 border-2 border-white border-t-transparent rounded-full animate-spin"></div>
                ) : (
                    <RiAiGenerate size={18} />
                )}
            </button>
            
            <div 
                ref={containerRef} 
                className="w-full h-full"
                onClick={(e) => {
                    if (e.target === containerRef.current) {
                        handleContainerClick(e);
                    }
                }}
                onMouseDown={(e) => {
                    // Enable panning with middle mouse button (button 1) or left button (0) on empty space
                    if ((e.button === 1) || (e.button === 0 && e.target === containerRef.current)) {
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

                {/* Main transform container - handles both scaling and panning */}
                <div className="absolute inset-0 w-full h-full" style={{
                    transform: `scale(${scale}) translate(${panOffset.x / scale}px, ${panOffset.y / scale}px)`,
                    transformOrigin: 'center',
                    transition: isPanning ? 'none' : 'transform 0.1s ease-out',
                    overflow: 'visible' // Allow content to exceed container boundaries
                }}>
                    {getVisibleConnections().map(connection => {
                        const startNode = nodes.find(n => n.id === connection.start);
                        const endNode = nodes.find(n => n.id === connection.end);
                        if (!startNode || !endNode) return null;

                        // Calculate absolute positions for rendering
                        const containerRect = containerRef.current.getBoundingClientRect();
                        const centerX = containerRect.width / 2;
                        const centerY = containerRect.height / 2;
                        
                        // Create position data for the nodes
                        const startNodeWithPosition = {
                            ...startNode,
                            position: {
                                x: (startNode.position?.x || 0) + centerX,
                                y: (startNode.position?.y || 0) + centerY
                            }
                        };
                        
                        const endNodeWithPosition = {
                            ...endNode,
                            position: {
                                x: (endNode.position?.x || 0) + centerX,
                                y: (endNode.position?.y || 0) + centerY
                            }
                        };

                        return (
                            <Connection
                                key={connection.id}
                                start={startNodeWithPosition}
                                end={endNodeWithPosition}
                                panOffset={panOffset}
                                isCollapsed={collapsedNodes.has(connection.start)}
                            />
                        );
                    })}

                    {isConnecting && connectionStart && tempConnection && (
                        <Connection
                            start={{ 
                                ...connectionStart, 
                                position: {
                                    x: connectionStart.position?.x,
                                    y: connectionStart.position?.y
                                },
                                isCenter: nodes.find(n => n.id === connectionStart.id)?.isCenter 
                            }}
                            end={{ 
                                position: {
                                    x: tempConnection.x,
                                    y: tempConnection.y
                                },
                                isCenter: false 
                            }}
                            isTemp={true}
                            panOffset={panOffset}
                        />
                    )}

                    {/* Render all nodes */}
                    {nodes.map(node => {
                        // Skip hidden nodes
                        if (node.isVisible === false) return null;

                        // Calculate position with center offset and drag offset
                        const containerRect = containerRef.current.getBoundingClientRect();
                        const centerX = containerRect.width / 2;
                        const centerY = containerRect.height / 2;
                        
                        const dragX = node.dragOffset?.x || 0;
                        const dragY = node.dragOffset?.y || 0;
                        
                        const x = (node.position?.x || 0) + centerX + dragX;
                        const y = (node.position?.y || 0) + centerY + dragY;

                        // Create the node with all necessary props
                        return (
                            <Node
                                key={node.id}
                                node={{
                                    ...node,
                                    position: { x, y },
                                    isEditing: selectedNode === node.id && isEditing,
                                    onLabelChange: (value) => handleLabelChange(node.id, value),
                                    onEditComplete: () => handleEditComplete(node.id),
                                    onToggleCollapse: () => toggleNodeCollapse(node.id),
                                }}
                                selected={selectedNode === node.id}
                                onClick={handleNodeClick}
                                onDoubleClick={handleNodeDoubleClick}
                                onConnectionStart={(nodeId) => handleConnectionStart(nodeId, x, y)}
                                onConnectionEnd={handleConnectionEnd}
                                onDrag={handleNodeDrag}
                                onDragEnd={handleNodeDragEnd}
                                isConnecting={isConnecting}
                                panOffset={panOffset}
                                onDelete={() => deleteNode(node.id)}
                            />
                        );
                    })}
                </div>
            </div>
        </div>
    );
};

export default MindMap; 