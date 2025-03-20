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

    // Use the node's color if available, otherwise use defaults - more vibrant colors for Buzan style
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

    // Apply more rounded styles for Buzan method
    return (
        <div
            ref={nodeRef}
            data-node-id={node.id}
            className={`absolute transform -translate-x-1/2 -translate-y-1/2 px-3 py-2 ${
                node.isCenter ? 'rounded-full' : 'rounded-xl'
            } ${
                bgColor
            } ${textColor} ${
                node.isCenter 
                    ? 'font-semibold shadow-lg min-w-[160px] min-h-[80px] flex items-center justify-center' 
                    : selected 
                        ? 'shadow-md min-w-[100px] max-w-[150px]' 
                        : 'shadow-sm hover:shadow-md min-w-[100px] max-w-[150px]'
            } transition-all duration-300 ease-in-out z-20 ${
                node.isCollapsed ? 'border-2 border-dashed border-gray-400' : ''
            } ${isDragging ? 'cursor-grabbing' : 'cursor-grab'}`}
            style={{
                left: node.position?.x,
                top: node.position?.y,
                opacity: node.isVisible === false ? 0 : 1,
                backgroundColor: node.color?.bg && !selected ? node.color.bg : undefined,
                color: node.color?.text ? node.color.text : undefined,
                border: node.isCenter ? 'none' : `2px solid ${node.color?.bg || '#ddd'}`,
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
    
    // Calculate connection points at the middle of the sides
    // For the start node - always use right side if node is on left, left side if node is on right
    let startX = isStartLeftOfEnd 
        ? start.position?.x + startNodeWidth/2      // Right side of node
        : start.position?.x - startNodeWidth/2;     // Left side of node
    let startY = start.position?.y;  // Middle height
    
    // For the end node - always use left side if node is on right, right side if node is on left
    let endX = isStartLeftOfEnd 
        ? end.position?.x - endNodeWidth/2     // Left side of node
        : end.position?.x + endNodeWidth/2;    // Right side of node
    let endY = end.position?.y;  // Middle height
    
    // Calculate distance and angle between nodes for better curve control
    const dx = endX - startX;
    const dy = endY - startY;
    const distance = Math.sqrt(dx * dx + dy * dy);
    const angle = Math.atan2(dy, dx);
    
    // Calculate branch depth to adjust curve characteristics
    const startIsCenter = start.isCenter;
    const endDepth = start.isCenter ? 1 : 2;
    
    // Increase curvature for more organic, flowing branches
    // Shorter branches get more curvature for visual appeal
    const baseCurveFactor = 0.4;
    const distanceAdjustment = Math.min(1, distance / 200);
    const curveOffset = distance * (baseCurveFactor + (0.2 * (1 - distanceAdjustment)));
    
    // Create Bezier curve control points with natural asymmetry
    let cx1, cy1, cx2, cy2;
    
    // Determine branch thickness based on hierarchy and depth (thicker for main branches)
    const baseThickness = isTemp ? 1 : startIsCenter ? 4 : 3.5 - (endDepth * 0.4);
    const strokeWidth = Math.max(1.5, baseThickness);
    
    // Improved curve control point calculation for more organic flow
    // This creates a more asymmetric, natural-looking curve
    if (isStartLeftOfEnd) {
        // Going right - upward curve at start, leveling toward end
        const perpAngle = angle - (Math.PI / 2);
        const perpFactor = 0.1;
        
        cx1 = startX + curveOffset * 0.7;
        cy1 = startY + Math.sin(perpAngle) * curveOffset * perpFactor;
        
        cx2 = endX - curveOffset * 0.5;
        cy2 = endY + Math.sin(perpAngle) * curveOffset * perpFactor * 0.7;
    } else {
        // Going left - mirrored but still asymmetric
        const perpAngle = angle + (Math.PI / 2);
        const perpFactor = 0.1;
        
        cx1 = startX - curveOffset * 0.7;
        cy1 = startY + Math.sin(perpAngle) * curveOffset * perpFactor;
        
        cx2 = endX + curveOffset * 0.5;
        cy2 = endY + Math.sin(perpAngle) * curveOffset * perpFactor * 0.7;
    }

    // Determine stroke color from the node colors with improved brightness
    const strokeColor = isTemp 
        ? "#aaa" 
        : start.color?.bg || end.color?.bg 
            ? start.color?.bg || end.color?.bg 
            : "#666";

    return (
        <svg
            className="absolute top-0 left-0 w-full h-full pointer-events-none"
            style={{ 
                zIndex: 5,
                overflow: 'visible' // Allow SVG content to exceed container boundaries
            }}
        >
            <path
                d={`M ${startX} ${startY} C ${cx1} ${cy1}, ${cx2} ${cy2}, ${endX} ${endY}`}
                fill="none"
                stroke={strokeColor}
                strokeWidth={strokeWidth}
                strokeDasharray={isTemp ? "5,5" : isCollapsed ? "5,5" : "none"}
                style={{ 
                    transition: 'all 0.3s ease-in-out',
                    strokeLinecap: 'round', // Rounded ends for more organic look
                    strokeLinejoin: 'round' // Rounded joins for more organic look
                }}
            />
        </svg>
    );
};

// Constants for layout - adjusted for Buzan method
const ANGLE_SPREAD = 180; // Only use left/right sides (horizontal layout)
const HORIZONTAL_SPACING = 260; // Reduced spacing for more compact layout
const VERTICAL_SPACING = 120;   // Increased spacing between nodes in the same branch
const GROUP_ANGLE_SPACING = 30; // Angle spacing between different branch groups
const ANIMATION_DURATION = 500;
const BRANCH_SPACING_FACTOR = 1.5; // Increased factor to create more space between branches
const MIN_VERTICAL_NODE_SPACING = 80; // Minimum vertical space between nodes in the same branch

// More vibrant colors for Buzan method with higher contrast
const BRANCH_COLORS = [
    { bg: "#FF3366", text: "white" },      // Vibrant red
    { bg: "#FF9500", text: "white" },      // Vibrant orange
    { bg: "#FFCC00", text: "white" },      // Vibrant yellow
    { bg: "#33CC66", text: "white" },      // Vibrant green
    { bg: "#00CCFF", text: "white" },      // Vibrant blue
    { bg: "#9966FF", text: "white" },      // Vibrant purple
    { bg: "#FF6699", text: "white" },      // Pink
    { bg: "#00CC99", text: "white" },      // Teal
];

const calculateTreeLayout = (nodes, connections) => {

        // Helper function to get all child nodes of a branch
        const getAllChildNodes = (rootId, childrenMap) => {
            const result = [];
            const queue = [rootId];
            
            while (queue.length > 0) {
                const nodeId = queue.shift();
                const children = childrenMap.get(nodeId) || [];
                result.push(...children);
                queue.push(...children);
            }
            
            return result;
        };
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
    
    // Count nodes in each branch to determine spacing
    const countBranchNodes = (branchId) => {
        const result = new Set([branchId]);
        const queue = [branchId];
        
        while (queue.length > 0) {
            const id = queue.shift();
            const children = childrenMap.get(id) || [];
            children.forEach(childId => {
                result.add(childId);
                queue.push(childId);
            });
        }
        
        return result.size;
    };
    
    // Identify main branches from center node
    const mainBranches = childrenMap.get(centerNode.id) || [];
    const totalBranches = mainBranches.length;
    
    // Calculate branch sizes for better angle distribution
    const branchSizes = new Map();
    mainBranches.forEach(branchId => {
        branchSizes.set(branchId, countBranchNodes(branchId));
    });
    
    // Total size of all branches to calculate proportional angles
    const totalBranchSize = [...branchSizes.values()].reduce((sum, size) => sum + size, 0);
    
    // Store branch colors for nodes
    const branchColors = new Map();
    
    // Assign colors to main branches
    mainBranches.forEach((branchId, index) => {
        const colorIndex = index % BRANCH_COLORS.length;
        branchColors.set(branchId, BRANCH_COLORS[colorIndex]);
    });
    
    // Track which hemisphere (left/right) each branch belongs to
    const branchHemisphere = new Map();
    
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
    
    // Mark each node with its branch for coloring
    const nodeBranches = new Map();
    mainBranches.forEach(branchId => {
        const branchNodes = getBranchNodes(branchId);
        branchNodes.forEach(nodeId => {
            nodeBranches.set(nodeId, branchId);
        });
    });
    
    // Calculate positions using a horizontal layout (left-right only)
    const positions = new Map();
    const nodeColors = new Map();
    
    // Position center node
    positions.set(centerNode.id, { x: 0, y: 0 });
    nodeColors.set(centerNode.id, { bg: "#171741", text: "white" }); // Dark blue for central topic
    
    // Calculate horizontal positions (left and right sides only)
    if (totalBranches > 0) {
        // Divide branches into left and right hemispheres
        const leftBranches = [];
        const rightBranches = [];
        
        // Distribute branches evenly between left and right sides
        mainBranches.forEach((branchId, index) => {
            if (index % 2 === 0) {
                rightBranches.push(branchId);
                branchHemisphere.set(branchId, 'right');
            } else {
                leftBranches.push(branchId);
                branchHemisphere.set(branchId, 'left');
            }
        });
        
        // Calculate the maximum height required for a node at any level
        const NODE_HEIGHT = 60; // Base height for a node
        const NODE_PADDING = 30; // Padding between nodes

        // Calculate height needed for a subtree rooted at nodeId
        const calculateSubtreeHeight = (nodeId) => {
            const children = childrenMap.get(nodeId) || [];
            
            if (children.length === 0) {
                return NODE_HEIGHT; // Height of a leaf node
            }
            
            // Calculate height needed for each child's subtree
            const childrenHeights = children.map(calculateSubtreeHeight);
            
            // Total height is the sum of all children's heights plus padding between them
            const totalChildrenHeight = childrenHeights.reduce((sum, height) => sum + height, 0) + 
                                     (children.length - 1) * NODE_PADDING;
            
            // Return the maximum of node's own height and total children height
            return Math.max(NODE_HEIGHT, totalChildrenHeight);
        };
        
        // Calculate vertical space needed for each branch
        const calculateBranchVerticalSpace = (branchId) => {
            return calculateSubtreeHeight(branchId) + NODE_PADDING * 2; // Add padding around the branch
        };
        
        // Calculate total vertical space needed for each hemisphere
        const leftSpaceNeeded = leftBranches.reduce((sum, branchId) => 
            sum + calculateBranchVerticalSpace(branchId), 0);
        
        const rightSpaceNeeded = rightBranches.reduce((sum, branchId) => 
            sum + calculateBranchVerticalSpace(branchId), 0);
        
        // Position branches on the left side
        let leftCurrentY = -leftSpaceNeeded / 2;
        leftBranches.forEach((branchId) => {
            const branchHeight = calculateBranchVerticalSpace(branchId);
            const childNodes = getAllChildNodes(branchId, childrenMap);
            const maxDepth = Math.max(0, ...childNodes.map(id => depths.get(id) || 0));
            
            // Calculate branch spacing based on size and maximum nesting depth
            const sizeBasedSpacingFactor = Math.max(1, Math.log10(branchSizes.get(branchId) || 1) * BRANCH_SPACING_FACTOR);
            const depthBasedSpacing = Math.max(1, Math.log10(maxDepth + 1) * 0.5);
            const branchSpacing = HORIZONTAL_SPACING * sizeBasedSpacingFactor * depthBasedSpacing;
            
            // Position branch root on the left side
            const x = -branchSpacing;
            // Position at the center of this branch's allocated vertical space
            const y = leftCurrentY + (branchHeight / 2);
            
            positions.set(branchId, { x, y });
            nodeColors.set(branchId, branchColors.get(branchId));
            
            // Update vertical position for next branch
            leftCurrentY += branchHeight;
            
            // Position child nodes for this branch
            positionBranchNodes(branchId, 'left', x, y, branchSpacing);
        });
        
        // Position branches on the right side with similar logic
        let rightCurrentY = -rightSpaceNeeded / 2;
        rightBranches.forEach((branchId) => {
            const branchHeight = calculateBranchVerticalSpace(branchId);
            const childNodes = getAllChildNodes(branchId, childrenMap);
            const maxDepth = Math.max(0, ...childNodes.map(id => depths.get(id) || 0));
            
            // Calculate branch spacing based on size and maximum nesting depth
            const sizeBasedSpacingFactor = Math.max(1, Math.log10(branchSizes.get(branchId) || 1) * BRANCH_SPACING_FACTOR);
            const depthBasedSpacing = Math.max(1, Math.log10(maxDepth + 1) * 0.5);
            const branchSpacing = HORIZONTAL_SPACING * sizeBasedSpacingFactor * depthBasedSpacing;
            
            // Position branch root on the right side
            const x = branchSpacing;
            // Position at the center of this branch's allocated vertical space
            const y = rightCurrentY + (branchHeight / 2);
            
            positions.set(branchId, { x, y });
            nodeColors.set(branchId, branchColors.get(branchId));
            
            // Update vertical position for next branch
            rightCurrentY += branchHeight;
            
            // Position child nodes for this branch
            positionBranchNodes(branchId, 'right', x, y, branchSpacing);
        });
    }
    
    // Helper function to position all nodes in a branch
    function positionBranchNodes(branchId, hemisphere, parentX, parentY, branchSpacing) {
        // Get all child nodes except the branch root itself
        const branchNodes = getBranchNodes(branchId).filter(id => id !== branchId);
        const branchDepths = Array.from(new Set(branchNodes.map(id => depths.get(id)))).sort();
        
        // Calculate nodes per parent for better vertical distribution
        const parentChildMap = new Map();
        branchNodes.forEach(nodeId => {
            const parent = parentMap.get(nodeId);
            if (!parentChildMap.has(parent)) {
                parentChildMap.set(parent, []);
            }
            parentChildMap.get(parent).push(nodeId);
        });
        
        // Store height allocations for each node to maintain consistent spacing
        const nodeHeightAllocations = new Map();
        
        // Calculate the height allocation for each subtree recursively
        const calculateNodeHeightAllocation = (nodeId) => {
            const children = childrenMap.get(nodeId) || [];
            
            if (children.length === 0) {
                // Leaf nodes get a fixed height
                nodeHeightAllocations.set(nodeId, MIN_VERTICAL_NODE_SPACING);
                return MIN_VERTICAL_NODE_SPACING;
            }
            
            // Calculate height for each child
            let totalChildrenHeight = 0;
            children.forEach(childId => {
                const childHeight = calculateNodeHeightAllocation(childId);
                totalChildrenHeight += childHeight;
            });
            
            // Add padding between children
            if (children.length > 1) {
                totalChildrenHeight += (children.length - 1) * (MIN_VERTICAL_NODE_SPACING * 0.5);
            }
            
            // Ensure minimum height
            const allocationHeight = Math.max(MIN_VERTICAL_NODE_SPACING, totalChildrenHeight);
            nodeHeightAllocations.set(nodeId, allocationHeight);
            return allocationHeight;
        };
        
        // Calculate height allocations for the branch root
        if (!nodeHeightAllocations.has(branchId)) {
            calculateNodeHeightAllocation(branchId);
        }
        
        // Process each depth level
        branchDepths.forEach(depth => {
            const nodesAtDepth = branchNodes.filter(id => depths.get(id) === depth);
            
            // Group nodes by their parent
            const nodesByParent = new Map();
            nodesAtDepth.forEach(nodeId => {
                const parentId = parentMap.get(nodeId);
                if (!nodesByParent.has(parentId)) {
                    nodesByParent.set(parentId, []);
                }
                nodesByParent.get(parentId).push(nodeId);
            });
            
            // Position each group of siblings
            nodesByParent.forEach((children, parentId) => {
                const parentPos = positions.get(parentId);
                if (!parentPos) return;
                
                const totalChildren = children.length;
                // Get the total height allocated for this parent
                const parentAllocation = nodeHeightAllocations.get(parentId) || (MIN_VERTICAL_NODE_SPACING * totalChildren);
                
                // Calculate horizontal position based on depth
                const depthFactor = 0.9 - (0.1 * (depth - 1));
                const horizontalStep = HORIZONTAL_SPACING * depthFactor;
                let nodeX;
                
                if (hemisphere === 'left') {
                    nodeX = parentPos.x - horizontalStep;
                } else {
                    nodeX = parentPos.x + horizontalStep;
                }
                
                // Calculate total height for all children based on their allocations
                const childrenAllocations = children.map(id => nodeHeightAllocations.get(id) || MIN_VERTICAL_NODE_SPACING);
                const totalAllocation = childrenAllocations.reduce((sum, height) => sum + height, 0);
                
                // Position each child node
                let startY = parentPos.y - (totalAllocation / 2);
                
                children.forEach((nodeId, index) => {
                    const nodeAllocation = nodeHeightAllocations.get(nodeId) || MIN_VERTICAL_NODE_SPACING;
                    
                    // Center this node within its allocated space
                    const nodeY = startY + (nodeAllocation / 2);
                    positions.set(nodeId, { x: nodeX, y: nodeY });
                    
                    // Update startY for next node
                    startY += nodeAllocation;
                });
            });
        });
    }
    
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
    const [isPanMode, setIsPanMode] = useState(false);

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

    // Function to center the mind map
    const centerMindMap = useCallback(() => {
        resetView();
    }, [resetView]);

    // Enhanced pan functions
    const startPan = useCallback((clientX, clientY) => {
        setIsPanning(true);
        setPanStart({
            x: clientX,
            y: clientY,
            offset: { ...panOffset }
        });
        document.body.style.cursor = 'grabbing';
    }, [panOffset]);

    const doPan = useCallback((clientX, clientY) => {
        if (isPanning && panStart) {
            const dx = clientX - panStart.x;
            const dy = clientY - panStart.y;
            setPanOffset({
                x: panStart.offset.x + dx,
                y: panStart.offset.y + dy
            });
        }
    }, [isPanning, panStart]);
    
    const endPan = useCallback(() => {
        if (isPanning) {
            setIsPanning(false);
            setPanStart(null);
            document.body.style.cursor = 'default';
        }
    }, [isPanning]);
    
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
    
    // Add keyboard navigation for panning and node selection
    useEffect(() => {
        const handleKeyDown = (e) => {
            // Only handle keyboard shortcuts when not in edit mode
            if (isEditing) return;
            
            const panDistance = 50;
            
            // If a node is selected, use arrow keys to navigate between nodes
            if (selectedNode) {
                switch (e.key) {
                    case 'ArrowUp':
                    case 'ArrowDown':
                    case 'ArrowLeft':
                    case 'ArrowRight':
                        e.preventDefault();
                        navigateToNearestNode(e.key);
                        break;
                        
                    case 'Tab':
                        // Add a new child node to the selected node
                        e.preventDefault();
                        addNode(selectedNode);
                        break;
                    case 'Backspace':
                    case 'Delete':
                        // Delete the selected node
                        if (!nodes.find(n => n.id === selectedNode)?.isCenter) {
                            e.preventDefault();
                            deleteNode(selectedNode);
                        }
                        break;
                    case 'Enter':
                        // Start editing the selected node
                        e.preventDefault();
                        setIsEditing(true);
                        break;
                    case 'Escape':
                        // Deselect the node
                        e.preventDefault();
                        setSelectedNode(null);
                        break;
                }
            } else {
                // No node selected, use arrow keys for panning
                switch (e.key) {
                    case 'ArrowUp':
                        e.preventDefault();
                        setPanOffset(prev => ({ ...prev, y: prev.y + panDistance }));
                        break;
                    case 'ArrowDown':
                        e.preventDefault();
                        setPanOffset(prev => ({ ...prev, y: prev.y - panDistance }));
                        break;
                    case 'ArrowLeft':
                        e.preventDefault();
                        setPanOffset(prev => ({ ...prev, x: prev.x + panDistance }));
                        break;
                    case 'ArrowRight':
                        e.preventDefault();
                        setPanOffset(prev => ({ ...prev, x: prev.x - panDistance }));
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
            }
        };
        
        window.addEventListener('keydown', handleKeyDown);
        return () => window.removeEventListener('keydown', handleKeyDown);
    }, [selectedNode, isEditing, isConnecting, nodes, connections]);

    // Function to find and navigate to the nearest node in a given direction
    const navigateToNearestNode = (direction) => {
        if (!selectedNode) return;
        
        const currentNode = nodes.find(n => n.id === selectedNode);
        if (!currentNode || !currentNode.position) return;
        
        // Filter to only visible nodes
        const visibleNodes = getVisibleNodes();
        
        // Find the nearest node in the specified direction
        let nearestNode = null;
        let minDistance = Infinity;
        
        visibleNodes.forEach(node => {
            if (node.id === selectedNode || !node.position) return;
            
            const dx = node.position.x - currentNode.position.x;
            const dy = node.position.y - currentNode.position.y;
            const distance = Math.sqrt(dx * dx + dy * dy);
            
            // Check if the node is in the correct direction
            let isInDirection = false;
            switch (direction) {
                case 'ArrowUp':
                    isInDirection = dy < 0 && Math.abs(dy) > Math.abs(dx);
                    break;
                case 'ArrowDown':
                    isInDirection = dy > 0 && Math.abs(dy) > Math.abs(dx);
                    break;
                case 'ArrowLeft':
                    isInDirection = dx < 0 && Math.abs(dx) > Math.abs(dy);
                    break;
                case 'ArrowRight':
                    isInDirection = dx > 0 && Math.abs(dx) > Math.abs(dy);
                    break;
            }
            
            if (isInDirection && distance < minDistance) {
                minDistance = distance;
                nearestNode = node;
            }
        });
        
        if (nearestNode) {
            setSelectedNode(nearestNode.id);
            
            // Ensure the selected node is visible in the viewport
            ensureNodeVisible(nearestNode);
        }
    };
    
    // Function to ensure a node is visible by panning if necessary
    const ensureNodeVisible = (node) => {
        if (!containerRef.current || !node.position) return;
        
        const viewportWidth = viewportDimensions.width;
        const viewportHeight = viewportDimensions.height;
        
        // Calculate node position in viewport coordinates
        const nodeViewportX = node.position.x * scale + panOffset.x + centerPosition.x;
        const nodeViewportY = node.position.y * scale + panOffset.y + centerPosition.y;
        
        // Define margins from the edges
        const margin = 100;
        
        // Check if the node is out of view
        let newPanX = panOffset.x;
        let newPanY = panOffset.y;
        
        if (nodeViewportX < margin) {
            newPanX += (margin - nodeViewportX);
        } else if (nodeViewportX > viewportWidth - margin) {
            newPanX -= (nodeViewportX - (viewportWidth - margin));
        }
        
        if (nodeViewportY < margin) {
            newPanY += (margin - nodeViewportY);
        } else if (nodeViewportY > viewportHeight - margin) {
            newPanY -= (nodeViewportY - (viewportHeight - margin));
        }
        
        // Update pan offset if needed
        if (newPanX !== panOffset.x || newPanY !== panOffset.y) {
            setPanOffset({ x: newPanX, y: newPanY });
        }
    };

    // Toggle pan mode
    const togglePanMode = useCallback(() => {
        setIsPanMode(prev => !prev);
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
                <button 
                    className={`p-2 hover:bg-gray-100 rounded-md mt-1 ${isPanMode ? 'bg-blue-100' : ''}`} 
                    onClick={togglePanMode}
                    title={isPanMode ? "Turn off Pan Mode" : "Turn on Pan Mode"}
                >
                    <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 15l-2 5L9 9l11 4-5 2zm0 0l5 5M7.188 2.239l.777 2.897M5.136 7.965l-2.898-.777M13.95 4.05l-2.122 2.122m-5.657 5.656l-2.12 2.122" />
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
            

            
            {/* Pan mode indicator */}
            {isPanMode && (
                <div className="absolute top-4 left-4 z-50 bg-blue-500 text-white px-3 py-1 rounded-full text-sm font-medium shadow-md animate-pulse">
                    Pan Mode Active
                </div>
            )}
            
            <div 
                ref={containerRef} 
                className="w-full h-full"
                onClick={(e) => {
                    if (e.target === containerRef.current) {
                        handleContainerClick(e);
                    }
                }}
                onMouseDown={(e) => {
                    // Enable panning with middle mouse button (button 1) or left button in pan mode
                    // or left button (0) on empty space
                    if (e.button === 1 || 
                        (e.button === 0 && isPanMode) || 
                        (e.button === 0 && e.target === containerRef.current)) {
                        e.preventDefault();
                        startPan(e.clientX, e.clientY);
                    }
                }}
                onTouchStart={(e) => {
                    if (e.touches.length === 1) {
                        // Single touch for panning
                        e.preventDefault();
                        startPan(e.touches[0].clientX, e.touches[0].clientY);
                    }
                }}
                onMouseMove={(e) => {
                    doPan(e.clientX, e.clientY);
                    if (isConnecting && connectionStart) {
                        const rect = containerRef.current.getBoundingClientRect();
                        setTempConnection({
                            x: e.clientX - rect.left,
                            y: e.clientY - rect.top
                        });
                    }
                }}
                onTouchMove={(e) => {
                    if (e.touches.length === 1 && isPanning) {
                        e.preventDefault();
                        doPan(e.touches[0].clientX, e.touches[0].clientY);
                    }
                }}
                onMouseUp={endPan}
                onTouchEnd={endPan}
                onMouseLeave={endPan}
                style={{ cursor: isPanning ? 'grabbing' : isPanMode ? 'move' : 'grab' }}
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