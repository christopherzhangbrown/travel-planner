import { graphCache, TILE_SIZE } from "../globalVariables.js";
import { haversineDistance } from "./tileUtils.js";

/**
 * Stitches adjacent tiles together by connecting nodes that are very close
 * to each other across tile boundaries.
 * 
 * This is CRITICAL for pathfinding across tiles - without stitching, each tile
 * is an isolated island and paths cannot cross tile boundaries.
 * 
 * Algorithm:
 * 1. For each tile, identify boundary nodes (within BOUNDARY_MARGIN of edge)
 * 2. For adjacent tiles, check boundary nodes only
 * 3. If nodes are within STITCH_THRESHOLD meters, connect them
 */

const STITCH_THRESHOLD = 1.0; // Nodes within 1 meter are considered the same point
const BOUNDARY_MARGIN = 0.0001; // Degrees (~11 meters) from tile edge to be considered boundary

// Track which tile pairs have been stitched to avoid redundant work
const stitchedPairs = new Set<string>();

/**
 * Get boundary nodes for a tile (nodes near the edges)
 */
function getBoundaryNodes(tileKey: string): Array<{ id: string; lat: number; lon: number }> {
  const tile = graphCache[tileKey];
  if (!tile) return [];
  
  const [latIdx, lonIdx] = tileKey.split(",").map(Number);
  const minLat = latIdx * TILE_SIZE;
  const maxLat = (latIdx + 1) * TILE_SIZE;
  const minLon = lonIdx * TILE_SIZE;
  const maxLon = (lonIdx + 1) * TILE_SIZE;
  
  return tile.nodes.filter(node => {
    const nearLatEdge = (node.lat - minLat < BOUNDARY_MARGIN) || (maxLat - node.lat < BOUNDARY_MARGIN);
    const nearLonEdge = (node.lon - minLon < BOUNDARY_MARGIN) || (maxLon - node.lon < BOUNDARY_MARGIN);
    return nearLatEdge || nearLonEdge;
  });
}

/**
 * Stitches NEW tiles together (only unstitched pairs).
 * Much faster than re-stitching everything.
 */
export function stitchLoadedTiles(): void {
  const tileKeys = Object.keys(graphCache);
  
  if (tileKeys.length < 2) {
    return; // Nothing to stitch
  }
  
  let stitchCount = 0;
  
  // For each pair of ADJACENT tiles, stitch if not already done
  for (let i = 0; i < tileKeys.length; i++) {
    for (let j = i + 1; j < tileKeys.length; j++) {
      // Check if already stitched
      const pairKey = [tileKeys[i], tileKeys[j]].sort().join("|");
      if (stitchedPairs.has(pairKey)) continue;
      
      const tileA = graphCache[tileKeys[i]];
      const tileB = graphCache[tileKeys[j]];
      
      if (!tileA || !tileB) continue;
      
      // Check if tiles are adjacent (within 1 tile distance)
      const [latIdxA, lonIdxA] = tileKeys[i].split(",").map(Number);
      const [latIdxB, lonIdxB] = tileKeys[j].split(",").map(Number);
      
      const latDiff = Math.abs(latIdxA - latIdxB);
      const lonDiff = Math.abs(lonIdxA - lonIdxB);
      
      // Only stitch if tiles are adjacent (includes diagonals)
      if (latDiff > 1 || lonDiff > 1) continue;
      
      // Get boundary nodes only (much faster than checking all nodes!)
      const boundaryNodesA = getBoundaryNodes(tileKeys[i]);
      const boundaryNodesB = getBoundaryNodes(tileKeys[j]);
      
      let pairStitchCount = 0;
      
      // Find nodes that are very close to each other
      for (const nodeA of boundaryNodesA) {
        for (const nodeB of boundaryNodesB) {
          const distance = haversineDistance(
            nodeA.lat,
            nodeA.lon,
            nodeB.lat,
            nodeB.lon
          );
          
          // If nodes are within threshold, they're likely the same intersection
          if (distance < STITCH_THRESHOLD) {
            // Add edges in both directions if they don't already exist
            const neighborsA = tileA.neighbors[nodeA.id] || [];
            const neighborsB = tileB.neighbors[nodeB.id] || [];
            
            const hasEdgeAtoB = neighborsA.some(n => n.id === nodeB.id);
            const hasEdgeBtoA = neighborsB.some(n => n.id === nodeA.id);
            
            if (!hasEdgeAtoB) {
              if (!tileA.neighbors[nodeA.id]) {
                tileA.neighbors[nodeA.id] = [];
              }
              tileA.neighbors[nodeA.id].push({
                id: nodeB.id,
                weight: distance
              });
              pairStitchCount++;
            }
            
            if (!hasEdgeBtoA) {
              if (!tileB.neighbors[nodeB.id]) {
                tileB.neighbors[nodeB.id] = [];
              }
              tileB.neighbors[nodeB.id].push({
                id: nodeA.id,
                weight: distance
              });
              pairStitchCount++;
            }
          }
        }
      }
      
      // Mark this pair as stitched
      stitchedPairs.add(pairKey);
      stitchCount += pairStitchCount;
    }
  }
  
  if (stitchCount > 0) {
    console.log(`🔗 Stitched ${stitchCount} new boundary connections`);
  }
}
