/**
 * Property-Based Testing Predicates for A* Pathfinding
 * 
 * This module contains predicates that check whether a given path satisfies
 * the properties of a correct shortest/cheapest path.
 * 
 * The three key properties are:
 * 1. Path endpoints: The path must start at the start location and end at the end location
 * 2. Path connectivity: The path must consist of points connected on the graph
 * 3. Path optimality: The cost of the path should be minimized (NOT efficiently checkable)
 */

import { graphCache } from "../globalVariables.js";
import { GraphTile } from "./graphSchema.js";

/**
 * Input type for pathfinding queries
 */
export interface PathfindingInput {
  graph: Record<string, GraphTile>;  // The graph (typically graphCache)
  startNode: string;                  // The starting node ID
  endNode: string;                    // The ending node ID
}

/**
 * Property 1: Path Endpoints
 * 
 * Checks whether the path starts at the start location and ends at the end location.
 * This is efficiently checkable in O(1) time.
 * 
 * @param input - The pathfinding input (graph, start, end)
 * @param path - The output path to check
 * @returns true if path starts at startNode and ends at endNode, false otherwise
 */
export function checkPathEndpoints(
  input: PathfindingInput,
  path: string[]
): boolean {
  // Empty path doesn't satisfy the property (unless start == end and path is [start])
  if (path.length === 0) {
    return false;
  }

  // Check if path starts at start and ends at end
  const startsCorrectly = path[0] === input.startNode;
  const endsCorrectly = path[path.length - 1] === input.endNode;

  return startsCorrectly && endsCorrectly;
}

/**
 * Property 2: Path Connectivity
 * 
 * Checks whether the path consists of points that are connected on the graph.
 * For each consecutive pair of nodes (path[i], path[i+1]), there must be an edge
 * in the graph connecting them.
 * 
 * This is efficiently checkable in O(n) time where n is the length of the path.
 * 
 * @param input - The pathfinding input (graph, start, end)
 * @param path - The output path to check
 * @returns true if all consecutive nodes in the path are connected by edges, false otherwise
 */
export function checkPathConnectivity(
  input: PathfindingInput,
  path: string[]
): boolean {
  // A path with 0 or 1 nodes is trivially connected
  if (path.length <= 1) {
    return true;
  }

  // Check each consecutive pair of nodes
  for (let i = 0; i < path.length - 1; i++) {
    const currentNode = path[i];
    const nextNode = path[i + 1];

    // Find the neighbors of currentNode in the graph
    // IMPORTANT: Boundary nodes exist in MULTIPLE tiles, so merge neighbor lists
    const neighborMap = new Map<string, number>();
    
    // Search all tiles for this node's neighbors
    for (const tile of Object.values(input.graph)) {
      if (tile.neighbors[currentNode]) {
        for (const neighbor of tile.neighbors[currentNode]) {
          if (!neighborMap.has(neighbor.id) || neighborMap.get(neighbor.id)! > neighbor.weight) {
            neighborMap.set(neighbor.id, neighbor.weight);
          }
        }
      }
    }

    // Check if nextNode is among the neighbors
    const isConnected = neighborMap.has(nextNode);
    
    if (!isConnected) {
      return false;
    }
  }

  return true;
}

/**
 * Property 3: Path Acyclicity (No Cycles)
 * 
 * Checks whether the path contains no cycles - i.e., every node in the path is unique.
 * A shortest path should never revisit a node, as that would create a cycle and
 * increase the path cost unnecessarily.
 * 
 * This is efficiently checkable in O(n) time where n is the length of the path.
 * 
 * @param input - The pathfinding input (graph, start, end)
 * @param path - The output path to check
 * @returns true if all nodes in the path are unique (no cycles), false otherwise
 */
export function checkPathAcyclic(
  input: PathfindingInput,
  path: string[]
): boolean {
  // Empty or single-node paths are trivially acyclic
  if (path.length <= 1) {
    return true;
  }

  // Use a Set to track seen nodes
  const seenNodes = new Set<string>();
  
  for (const node of path) {
    if (seenNodes.has(node)) {
      // Found a duplicate - path contains a cycle
      return false;
    }
    seenNodes.add(node);
  }

  // All nodes are unique - path is acyclic
  return true;
}

/**
 * Property 4: Path Optimality (Cost Minimization)
 * 
 * NOTE: This property is NOT efficiently checkable!
 * 
 * To verify optimality, we would need to enumerate all possible paths from start to end
 * and compare their costs, which is exponential in the worst case.
 * 
 * In practice, for PBT, we:
 * - Trust that A* finds an optimal path (it's proven correct with an admissible heuristic)
 * - Focus on checking the efficiently-checkable properties (endpoints, connectivity, acyclicity)
 * - Hard-code expected optimal costs in individual test cases
 * 
 * The key insight: while multiple optimal PATHS may exist (relational problem),
 * all optimal paths have the SAME COST. So we can hard-code the expected cost
 * for each specific test case without needing a general predicate.
 * 
 * Use calculatePathCost() helper function to compute actual costs and compare
 * against hard-coded expected values in tests.
 */

/**
 * Helper function: Calculate the total cost of a path
 * 
 * @param graph - The graph containing edge weights
 * @param path - The path as an array of node IDs
 * @returns The total cost of the path, or Infinity if path is invalid
 */
export function calculatePathCost(
  graph: Record<string, GraphTile>,
  path: string[]
): number {
  if (path.length === 0) {
    return Infinity;
  }

  if (path.length === 1) {
    return 0; // No movement, zero cost
  }

  let totalCost = 0;

  // Sum up the edge weights along the path
  for (let i = 0; i < path.length - 1; i++) {
    const currentNode = path[i];
    const nextNode = path[i + 1];

    // Find the edge weight from currentNode to nextNode
    let edgeWeight: number | undefined = undefined;

    for (const tile of Object.values(graph)) {
      if (tile.neighbors[currentNode]) {
        const neighbor = tile.neighbors[currentNode].find(n => n.id === nextNode);
        if (neighbor) {
          edgeWeight = neighbor.weight;
          break;
        }
      }
    }

    if (edgeWeight === undefined) {
      // Edge doesn't exist, path is invalid
      return Infinity;
    }

    totalCost += edgeWeight;
  }

  return totalCost;
}

/**
 * Combined Property Check
 * 
 * Checks all efficiently-checkable properties at once.
 * This combines:
 * - Property 1: Path endpoints (start and end nodes)
 * - Property 2: Path connectivity (all edges exist)
 * - Property 3: Path acyclicity (no repeated nodes)
 * 
 * Property 4 (cost optimality) is excluded because it's not efficiently checkable.
 * Instead, hard-code expected optimal costs in individual test cases.
 * 
 * @param input - The pathfinding input (graph, start, end)
 * @param path - The output path to check
 * @returns true if path satisfies all efficiently-checkable properties
 */
export function checkPathProperties(
  input: PathfindingInput,
  path: string[]
): boolean {
  return (
    checkPathEndpoints(input, path) &&
    checkPathConnectivity(input, path) &&
    checkPathAcyclic(input, path)
  );
}
