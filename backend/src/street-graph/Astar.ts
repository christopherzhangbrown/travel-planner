import { graphCache, TILE_SIZE } from "../globalVariables.js";
import { buildNodeIndex, haversineDistance, ensureTileLoaded } from "./tileUtils.js";
import { tileKeyFromCoord } from "./shortestTwoPointPath.js";
import { stitchLoadedTiles } from "./graphStitcher.js";

/**
 * Flag to disable on-demand tile loading (for testing with pre-loaded tiles)
 */
export let DISABLE_TILE_LOADING = false;

export function disableTileLoading() {
  DISABLE_TILE_LOADING = true;
  console.log("🧪 Tile loading DISABLED - using only pre-loaded tiles");
}

export function enableTileLoading() {
  DISABLE_TILE_LOADING = false;
  console.log("🌐 Tile loading ENABLED");
}

/**
 * Type for distance/heuristic functions.
 */
export type DistanceMetric = (
  nodeId1: string,
  nodeId2: string,
  nodeIndex: Record<string, { lat: number; lon: number }>
) => number;

/**
 * Default Euclidean distance heuristic.
 */
export const euclideanHeuristic: DistanceMetric = (
  nodeId1: string,
  nodeId2: string,
  nodeIndex: Record<string, { lat: number; lon: number }>
): number => {
  const node1 = nodeIndex[nodeId1];
  const node2 = nodeIndex[nodeId2];
  if (!node1 || !node2) return Infinity;

  const dx = node2.lon - node1.lon;
  const dy = node2.lat - node1.lat;
  return Math.hypot(dx, dy) * 111_320;
};

/**
 * Haversine distance heuristic.
 */
export const haversineHeuristic: DistanceMetric = (
  nodeId1: string,
  nodeId2: string,
  nodeIndex: Record<string, { lat: number; lon: number }>
): number => {
  const node1 = nodeIndex[nodeId1];
  const node2 = nodeIndex[nodeId2];
  if (!node1 || !node2) return Infinity;

  return haversineDistance(node1.lat, node1.lon, node2.lat, node2.lon);
};

/**
 * Simple priority queue implementation.
 */
class PriorityQueue {
  private items: Array<{ nodeId: string; fScore: number }> = [];

  enqueue(nodeId: string, fScore: number): void {
    this.items.push({ nodeId, fScore });
    this.items.sort((a, b) => a.fScore - b.fScore);
  }

  dequeue(): string | undefined {
    return this.items.shift()?.nodeId;
  }

  isEmpty(): boolean {
    return this.items.length === 0;
  }

  has(nodeId: string): boolean {
    return this.items.some((item) => item.nodeId === nodeId);
  }

  updatePriority(nodeId: string, newFScore: number): void {
    const index = this.items.findIndex((item) => item.nodeId === nodeId);
    if (index !== -1) {
      this.items[index].fScore = newFScore;
      this.items.sort((a, b) => a.fScore - b.fScore);
    }
  }

  size(): number {
    return this.items.length;
  }
}

/**
 * Reconstructs the path from start to goal.
 */
function reconstructPath(
  cameFrom: Record<string, string>,
  current: string
): string[] {
  const path: string[] = [current];
  while (cameFrom[current]) {
    current = cameFrom[current];
    path.unshift(current);
  }
  return path;
}

/**
 * Get all 8 surrounding tiles (including diagonals) for a given tile key.
 */
function getSurroundingTileKeys(centerKey: string): string[] {
  const [latIdx, lngIdx] = centerKey.split(",").map(Number);
  const tiles: string[] = [];
  
  for (let dLat = -1; dLat <= 1; dLat++) {
    for (let dLng = -1; dLng <= 1; dLng++) {
      tiles.push(`${latIdx + dLat},${lngIdx + dLng}`);
    }
  }
  
  return tiles;
}

/**
 * Check if a node is near a tile boundary (within 10% of tile edge).
 * If so, we should preload adjacent tiles.
 */
function isNearTileBoundary(
  lat: number,
  lon: number,
  tileSize: number
): boolean {
  const threshold = tileSize * 0.1; // 10% from edge
  
  const latInTile = lat % tileSize;
  const lonInTile = lon % tileSize;
  
  const latFromEdge = Math.min(latInTile, tileSize - latInTile);
  const lonFromEdge = Math.min(lonInTile, tileSize - lonInTile);
  
  return latFromEdge < threshold || lonFromEdge < threshold;
}

/**
 * Gets neighbors for a node from the graph cache.
 * Also proactively loads adjacent tiles if the node is near a boundary.
 */
async function getNeighborsWithBoundaryAwareness(
  nodeId: string,
  nodeIndex: Record<string, { lat: number; lon: number }>,
  goalNode: string
): Promise<Array<{ id: string; weight: number }>> {
  const node = nodeIndex[nodeId];
  
  if (!node) {
    console.warn(`⚠️ Node ${nodeId} not in index`);
    return [];
  }

  // Determine current tile
  const currentTileKey = tileKeyFromCoord(node.lat, node.lon, TILE_SIZE);
  
  // If node is near tile boundary, load adjacent tiles proactively
  if (isNearTileBoundary(node.lat, node.lon, TILE_SIZE)) {
    const adjacentTiles = getSurroundingTileKeys(currentTileKey);
    
    // Load tiles that aren't already loaded - AWAIT THEM
    const loadPromises = [];
    for (const tileKey of adjacentTiles) {
      if (!graphCache[tileKey] && !DISABLE_TILE_LOADING) {
        console.log(`🔄 Preloading adjacent tile ${tileKey} (boundary node)`);
        loadPromises.push(ensureTileLoaded(tileKey).catch((err) => {
          console.warn(`⚠️ Failed to preload tile ${tileKey}:`, err);
          return null;
        }));
      }
    }
    
    // Wait for all adjacent tiles to load before continuing
    if (loadPromises.length > 0) {
      await Promise.allSettled(loadPromises);
    }
  }

  // Also load tiles in the direction of the goal (heuristic-guided)
  const goalNodeData = nodeIndex[goalNode];
  if (goalNodeData && !DISABLE_TILE_LOADING) {
    const goalTileKey = tileKeyFromCoord(goalNodeData.lat, goalNodeData.lon, TILE_SIZE);
    
    // Load goal tile and its neighbors if not already loaded
    if (!graphCache[goalTileKey]) {
      console.log(`🎯 Preloading goal tile ${goalTileKey}`);
      ensureTileLoaded(goalTileKey).catch((err) =>
        console.warn(`⚠️ Failed to preload goal tile:`, err)
      );
    }
    
    // Load tiles between current and goal (simple interpolation)
    const [currLat, currLon] = currentTileKey.split(",").map(Number);
    const [goalLat, goalLon] = goalTileKey.split(",").map(Number);
    
    // Load next tile in direction of goal
    const latStep = goalLat > currLat ? 1 : goalLat < currLat ? -1 : 0;
    const lonStep = goalLon > currLon ? 1 : goalLon < currLon ? -1 : 0;

    
    if (latStep !== 0 || lonStep !== 0) {
      const nextTileKey = `${currLat + latStep},${currLon + lonStep}`;
      if (!graphCache[nextTileKey]) {
        console.log(`➡️  Preloading next tile ${nextTileKey} (toward goal)`);
        // AWAIT this critical tile
        await ensureTileLoaded(nextTileKey).catch((err) =>
          console.warn(`⚠️ Failed to preload next tile:`, err)
        );
      }
    }
  }

  // Now get neighbors from loaded tiles
  // IMPORTANT: Boundary nodes exist in MULTIPLE tiles, so we need to merge neighbor lists
  const neighborMap = new Map<string, number>(); // id -> weight
  
  for (const tile of Object.values(graphCache)) {
    if (tile.neighbors[nodeId]) {
      for (const neighbor of tile.neighbors[nodeId]) {
        // Keep the minimum weight if we see the same neighbor from multiple tiles
        if (!neighborMap.has(neighbor.id) || neighborMap.get(neighbor.id)! > neighbor.weight) {
          neighborMap.set(neighbor.id, neighbor.weight);
        }
      }
    }
  }

  // Remove self-references (can happen when boundary nodes exist in multiple tiles)
  neighborMap.delete(nodeId);

  return Array.from(neighborMap.entries()).map(([id, weight]) => ({ id, weight }));
}

/**
 * A* pathfinding with aggressive tile preloading.
 * 
 * Strategy:
 * - Preload adjacent tiles when nodes are near boundaries
 * - Preload tiles in the direction of the goal
 * - Let tiles load asynchronously while A* continues
 */
export async function aStarWithOnDemandTiles(
  nodeIds: string[],
  heuristic: DistanceMetric = haversineHeuristic
): Promise<string[]> {
  if (nodeIds.length < 2) {
    console.warn("A*: Need at least 2 nodes (start and goal)");
    return [];
  }

  const startNode = nodeIds[0];
  const goalNode = nodeIds[nodeIds.length - 1];

  // Build initial node index
  let nodeIndex = buildNodeIndex();

  // Verify start and goal nodes exist
  if (!nodeIndex[startNode]) {
    console.error(`A*: Start node ${startNode} not found in graph`);
    return [];
  }
  if (!nodeIndex[goalNode]) {
    console.error(`A*: Goal node ${goalNode} not found in graph`);
    return [];
  }

  console.log(`🚀 A* starting: ${startNode} → ${goalNode}`);
  console.log(`📍 Initial tiles loaded: ${Object.keys(graphCache).length}`);

  const startCoords = nodeIndex[startNode];
  const goalCoords = nodeIndex[goalNode];
  console.log(`📍 Start: (${startCoords.lat}, ${startCoords.lon})`);
  console.log(`📍 Goal: (${goalCoords.lat}, ${goalCoords.lon})`);
  
  // Check if start and goal nodes have neighbors
  let startNeighbors = 0;
  let goalNeighbors = 0;
  for (const tile of Object.values(graphCache)) {
    if (tile.neighbors[startNode]) startNeighbors = tile.neighbors[startNode].length;
    if (tile.neighbors[goalNode]) goalNeighbors = tile.neighbors[goalNode].length;
  }
  console.log(`📊 Start node has ${startNeighbors} neighbors, Goal node has ${goalNeighbors} neighbors`);
  
  if (startNeighbors === 0) {
    console.error(`❌ Start node ${startNode} is isolated (no neighbors)!`);
    return [];
  }
  if (goalNeighbors === 0) {
    console.error(`❌ Goal node ${goalNode} is isolated (no neighbors)!`);
    return [];
  }

  // Initialize A* data structures
  const openSet = new PriorityQueue();
  const closedSet = new Set<string>();
  const cameFrom: Record<string, string> = {};
  const gScore: Record<string, number> = { [startNode]: 0 };
  const fScore: Record<string, number> = {
    [startNode]: heuristic(startNode, goalNode, nodeIndex),
  };

  openSet.enqueue(startNode, fScore[startNode]);

  let iterations = 0;
  let lastTileCount = Object.keys(graphCache).length;
  const MAX_ITERATIONS = 1000000; // Increased for long routes - no hard timeout
  
  // Stuck detection variables (only for long routes >10km)
  const initialDistance = haversineDistance(startCoords.lat, startCoords.lon, goalCoords.lat, goalCoords.lon);
  const isLongRoute = initialDistance > 10000; // 10km
  let bestDistanceToGoal = initialDistance;
  let iterationsSinceProgress = 0;

  // Main A* loop
  let closestNodeToGoal = startNode;
  let closestDistance = initialDistance;
  
  while (!openSet.isEmpty()) {
    iterations++;
    
    if (iterations > MAX_ITERATIONS) {
      console.error(`❌ A*: Exceeded maximum iterations (${MAX_ITERATIONS})`);
      console.warn(`📍 Returning path to closest reachable point (${Math.round(closestDistance/1000)}km from goal)`);
      return reconstructPath(cameFrom, closestNodeToGoal);
    }

    // Rebuild node index periodically when new tiles load
    const currentTileCount = Object.keys(graphCache).length;
    if (currentTileCount > lastTileCount) {
      console.log(`🔄 Rebuilding node index (${lastTileCount} → ${currentTileCount} tiles)`);
      stitchLoadedTiles(); // CRITICAL: Stitch tiles together before rebuilding index
      nodeIndex = buildNodeIndex();
      lastTileCount = currentTileCount;
    }

    // Log progress periodically
    if (iterations % 5000 === 0) {
      console.log(`🔍 A* iteration ${iterations}, tiles: ${currentTileCount}`);
    }

    const current = openSet.dequeue();
    if (!current) break;
    
    // Track closest node we've reached
    const currentNode = nodeIndex[current];
    if (currentNode) {
      const distToGoal = haversineDistance(currentNode.lat, currentNode.lon, goalCoords.lat, goalCoords.lon);
      if (distToGoal < closestDistance) {
        closestDistance = distToGoal;
        closestNodeToGoal = current;
      }
    }
    
    // Check progress every 1000 iterations (only for long routes)
    if (isLongRoute && iterations % 1000 === 0) {
      const currentNode = nodeIndex[current];
      if (currentNode) {
        const distToGoal = haversineDistance(currentNode.lat, currentNode.lon, goalCoords.lat, goalCoords.lon);
        
        // If we're making progress (got 3% closer), reset stuck counter
        if (distToGoal < bestDistanceToGoal * 0.97) {
          bestDistanceToGoal = distToGoal;
          iterationsSinceProgress = 0;
        } else {
          iterationsSinceProgress += 1000;
        }
        
        // If stuck for 5000 iterations, load ALL tiles around current position
        // This ensures we explore alternate routes when the direct path is blocked
        if (iterationsSinceProgress >= 5000) {
          console.log(`⚠️ Stuck at ${Math.round(distToGoal/1000)}km from goal, expanding search area...`);
          console.log(`   Current: (${currentNode.lat.toFixed(4)}, ${currentNode.lon.toFixed(4)})`);
          console.log(`   Goal: (${goalCoords.lat.toFixed(4)}, ${goalCoords.lon.toFixed(4)})`);
          
          // Load all tiles in a 3x3 grid around current position
          const currentTileKey = tileKeyFromCoord(currentNode.lat, currentNode.lon, TILE_SIZE);
          const [currLat, currLon] = currentTileKey.split(",").map(Number);
          
          const tilesToLoad = [];
          // 3x3 grid around current position
          for (let dLat = -1; dLat <= 1; dLat++) {
            for (let dLon = -1; dLon <= 1; dLon++) {
              const tileKey = `${currLat + dLat},${currLon + dLon}`;
              if (!graphCache[tileKey]) {
                tilesToLoad.push(tileKey);
              }
            }
          }
          
          // Also load 3x3 grid around goal
          const goalTileKey = tileKeyFromCoord(goalCoords.lat, goalCoords.lon, TILE_SIZE);
          const [goalLat, goalLon] = goalTileKey.split(",").map(Number);
          
          for (let dLat = -1; dLat <= 1; dLat++) {
            for (let dLon = -1; dLon <= 1; dLon++) {
              const tileKey = `${goalLat + dLat},${goalLon + dLon}`;
              if (!graphCache[tileKey] && !tilesToLoad.includes(tileKey)) {
                tilesToLoad.push(tileKey);
              }
            }
          }
          
          // Load tiles in parallel
          if (tilesToLoad.length > 0 && !DISABLE_TILE_LOADING) {
            console.log(`📦 Loading ${tilesToLoad.length} tiles around current position and goal`);
            await Promise.allSettled(tilesToLoad.map(key => 
              ensureTileLoaded(key).catch(err => {
                console.warn(`Failed to load tile ${key}:`, err);
                return null;
              })
            ));
            stitchLoadedTiles(); // Stitch after emergency loading
            nodeIndex = buildNodeIndex();
          }
          
          iterationsSinceProgress = 0; // Reset after expansion
        }
      }
    }

    // Check if we reached the goal
    if (current === goalNode) {
      console.log(`✅ A*: Path found in ${iterations} iterations, ${currentTileCount} tiles loaded`);
      return reconstructPath(cameFrom, current);
    }

    closedSet.add(current);

    // Get neighbors with boundary-aware tile loading
    const neighbors = await getNeighborsWithBoundaryAwareness(
      current,
      nodeIndex,
      goalNode
    );

    // Explore each neighbor
    for (const neighbor of neighbors) {
      const neighborId = neighbor.id;

      if (closedSet.has(neighborId)) {
        continue;
      }

      const tentativeG = gScore[current] + neighbor.weight;

      if (gScore[neighborId] === undefined || tentativeG < gScore[neighborId]) {
        cameFrom[neighborId] = current;
        gScore[neighborId] = tentativeG;
        fScore[neighborId] = tentativeG + heuristic(neighborId, goalNode, nodeIndex);

        if (!openSet.has(neighborId)) {
          openSet.enqueue(neighborId, fScore[neighborId]);
        } else {
          openSet.updatePriority(neighborId, fScore[neighborId]);
        }
      }
    }
  }

  console.warn(`❌ A*: No path found from ${startNode} to ${goalNode} after ${iterations} iterations`);
  console.warn(`📊 Final stats: ${Object.keys(graphCache).length} tiles loaded, ${Object.keys(nodeIndex).length} nodes indexed`);
  console.warn(`📍 Returning path to closest reachable point (${Math.round(closestDistance/1000)}km from goal)`);
  return reconstructPath(cameFrom, closestNodeToGoal);
}