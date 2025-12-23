import { RoutingAlgorithm } from "./graphSchema.js";
import { graphCache, TILE_SIZE } from "../globalVariables.js";
import {
  buildNodeIndex,
  ensureTileLoaded,
  haversineDistance,
} from "./tileUtils.js";

export async function handleShortestPathRequest(
  points: { lat: number; lng: number }[],
  algorithm: RoutingAlgorithm
): Promise<{ path: { lat: number; lng: number }[] }> {
  console.log("🎯 handleShortestPathRequest called with points:", points);
  
  // 1. Ensure tiles for start & goal are loaded into the graph cache
  await ensureStartGoalTiles(points);

  // 2. Find the nearest graph nodes to the requested points
  const nodes = points.map((p) => findNearestGraphNode(p));
  
  console.log("🔍 Nearest nodes found:", nodes); // <-- CHECK THIS OUTPUT
  console.log("🔍 Node types:", nodes.map(n => typeof n)); // <-- AND THIS

  // 3. Call the routing algorithm (e.g., your A* implementation or mock)
  const pathIds = await algorithm(nodes as string[]);
  
  console.log("🛤️ Path IDs returned:", pathIds.length, "nodes");
  console.log("🛤️ First few path IDs:", pathIds.slice(0, 5)); // <-- AND THIS

  // 4. Build initial node index
  let nodeIndex = buildNodeIndex();
  
  console.log("📍 Initial node index size:", Object.keys(nodeIndex).length);

  // 5. SMART TILE LOADING: Find missing nodes and load their tiles
  const missingNodes = pathIds.filter(nodeId => !nodeIndex[nodeId]);
  
  if (missingNodes.length > 0) {
    console.log(`⚠️ Found ${missingNodes.length} missing nodes, attempting to load surrounding tiles...`);
    
    // Load tiles in a radius around start and goal points
    const tilesToLoad = new Set<string>();
    
    // Get tiles around start and end points (where the route likely is)
    for (const point of points) {
      const centerTileKey = tileKeyFromCoord(point.lat, point.lng, TILE_SIZE);
      const surroundingTiles = getSurroundingTiles(centerTileKey);
      surroundingTiles.forEach(key => tilesToLoad.add(key));
    }
    
    console.log(`📦 Loading ${tilesToLoad.size} surrounding tiles...`);
    
    // Load all surrounding tiles
    for (const tileKey of tilesToLoad) {
      try {
        await ensureTileLoaded(tileKey);
      } catch (err) {
        console.warn(`Failed to load tile ${tileKey}:`, err);
      }
    }
    
    // Rebuild node index with newly loaded tiles
    nodeIndex = buildNodeIndex();
    console.log("📍 Updated node index size:", Object.keys(nodeIndex).length);
  }

  // 6. Convert the path node IDs to actual lat/lng coords for visualization
  const coords = pathIds.map((nodeId) => {
    const node = nodeIndex[nodeId];
    if (!node) {
      console.warn(`⚠️ Node ${nodeId} still not found after loading tiles`);
      return null;
    }
    return { lat: node.lat, lng: node.lon };
  }).filter(Boolean) as { lat: number; lng: number }[];

  console.log("✅ Final path coordinates:", coords.length);
  
  if (coords.length === 0) {
    throw new Error("Could not convert any nodes to coordinates. Route tiles may not be available.");
  }

  return { path: coords };
}

/**
 * Compute the tile key from a lat/lng pair, given the tile size.
 */
export function tileKeyFromCoord(
  lat: number,
  lng: number,
  tileSize: number
): string {
  const latIdx = Math.floor(lat / tileSize);
  const lngIdx = Math.floor(lng / tileSize);
  return `${latIdx},${lngIdx}`;
}

/**
 * Get all surrounding tiles (3x3 grid) for a given tile key
 */
function getSurroundingTiles(centerKey: string): string[] {
  const [latIdx, lngIdx] = centerKey.split(",").map(Number);
  const tiles: string[] = [];
  
  // 3x3 grid around center tile
  for (let dLat = -1; dLat <= 1; dLat++) {
    for (let dLng = -1; dLng <= 1; dLng++) {
      tiles.push(`${latIdx + dLat},${lngIdx + dLng}`);
    }
  }
  
  return tiles;
}

/**
 * Ensures that both the start and goal tiles are loaded before routing.
 */
async function ensureStartGoalTiles(points: { lat: number; lng: number }[]) {
  const start = points[0];
  const goal = points[points.length - 1];

  const startKey = tileKeyFromCoord(start.lat, start.lng, TILE_SIZE);
  const goalKey = tileKeyFromCoord(goal.lat, goal.lng, TILE_SIZE);

  await ensureTileLoaded(startKey);
  await ensureTileLoaded(goalKey);
}

/**
 * Find the nearest graph node to a given coordinate.
 */
export function findNearestGraphNode(pos: {
  lat: number;
  lng: number;
}): string | null {
  let closestNodeId: string | null = null;
  let minDist = Infinity;

  for (const tileData of Object.values(graphCache)) {
    for (const node of tileData.nodes) {
      const dist = haversineDistance(pos.lat, pos.lng, node.lat, node.lon);
      if (dist < minDist) {
        minDist = dist;
        closestNodeId = node.id;
      }
    }
  }

  return closestNodeId;
}