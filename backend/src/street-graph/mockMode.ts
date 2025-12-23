/**
 * Mock mode for testing pathfinding without hitting Overpass API.
 * Prevents rate limiting during development and testing.
 */

import { GraphTile } from "./graphSchema.js";

/**
 * Enable/disable mock mode.
 * When true, returns fake tile data instead of calling Overpass API.
 */
export let MOCK_MODE = false;

export function enableMockMode() {
  MOCK_MODE = true;
  console.log("🧪 MOCK MODE ENABLED - Will return fake tiles instead of calling API");
}

export function disableMockMode() {
  MOCK_MODE = false;
  console.log("🌐 MOCK MODE DISABLED - Will call real Overpass API");
}

/**
 * Generate a simple grid-connected mock tile for testing.
 * Creates a basic street grid pattern.
 */
export function generateMockTile(
  minLat: number,
  minLon: number,
  maxLat: number,
  maxLon: number
): GraphTile {
  const nodes: Record<string, { lat: number; lon: number }> = {};
  const neighbors: Record<string, Array<{ id: string; weight: number }>> = {};

  // Create a simple 3x3 grid of nodes in the tile
  const gridSize = 3;
  const latStep = (maxLat - minLat) / gridSize;
  const lonStep = (maxLon - minLon) / gridSize;

  let nodeId = 0;

  // Generate grid nodes
  for (let i = 0; i <= gridSize; i++) {
    for (let j = 0; j <= gridSize; j++) {
      const lat = minLat + i * latStep;
      const lon = minLon + j * lonStep;
      const id = `mock_${minLat}_${minLon}_${nodeId++}`;
      
      nodes[id] = { lat, lon };
      neighbors[id] = [];
    }
  }

  // Connect adjacent nodes (horizontal and vertical)
  const nodeIds = Object.keys(nodes);
  const cols = gridSize + 1;
  
  for (let i = 0; i < nodeIds.length; i++) {
    const row = Math.floor(i / cols);
    const col = i % cols;
    const currentId = nodeIds[i];
    const currentNode = nodes[currentId];

    // Connect to right neighbor
    if (col < gridSize) {
      const rightId = nodeIds[i + 1];
      const rightNode = nodes[rightId];
      const weight = haversineDistance(
        currentNode.lat,
        currentNode.lon,
        rightNode.lat,
        rightNode.lon
      );
      neighbors[currentId].push({ id: rightId, weight });
      neighbors[rightId].push({ id: currentId, weight });
    }

    // Connect to bottom neighbor
    if (row < gridSize) {
      const bottomId = nodeIds[i + cols];
      const bottomNode = nodes[bottomId];
      const weight = haversineDistance(
        currentNode.lat,
        currentNode.lon,
        bottomNode.lat,
        bottomNode.lon
      );
      neighbors[currentId].push({ id: bottomId, weight });
      neighbors[bottomId].push({ id: currentId, weight });
    }
  }

  console.log(`🧪 Generated mock tile with ${Object.keys(nodes).length} nodes`);
  
  return { 
    tileKey: `${minLat}_${minLon}_${maxLat}_${maxLon}`,
    nodes: Object.values(nodes).map(node => ({
      id: Object.keys(nodes).find(id => nodes[id] === node)!,
      ...node
    })),
    neighbors 
  };
}

function haversineDistance(
  lat1: number,
  lon1: number,
  lat2: number,
  lon2: number
): number {
  const R = 6371e3;
  const toRadians = (deg: number) => (deg * Math.PI) / 180;
  const φ1 = toRadians(lat1);
  const φ2 = toRadians(lat2);
  const Δφ = toRadians(lat2 - lat1);
  const Δλ = toRadians(lon2 - lon1);
  const a =
    Math.sin(Δφ / 2) * Math.sin(Δφ / 2) +
    Math.cos(φ1) * Math.cos(φ2) * Math.sin(Δλ / 2) * Math.sin(Δλ / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return R * c;
}
