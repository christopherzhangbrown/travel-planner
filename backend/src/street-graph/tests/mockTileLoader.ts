/**
 * Mock Tile Loader for Testing
 * 
 * This module provides utilities to mock the tile loading system
 * so tests don't hit the real Overpass API.
 */

import { graphCache } from "../../globalVariables.js";
import { GraphTile } from "../graphSchema.js";
import { stitchLoadedTiles } from "../graphStitcher.js";

/**
 * Global mock tile database.
 * Pre-populated with tiles that tests can load on-demand.
 */
export let mockTileDatabase: Record<string, GraphTile> = {};

/**
 * Tracks how many tiles have been loaded during a test.
 */
export let mockTileLoadCount = 0;

/**
 * Configuration for mock tile generation.
 */
export interface MockTileConfig {
  tileSize: number;      // Size of each tile in degrees
  gridSize: number;      // Number of tiles per side (e.g., 10 = 10x10 grid)
  nodesPerTile: number;  // How many nodes per tile edge
}

/**
 * Fast Haversine approximation for testing.
 */
export function haversineApprox(lat1: number, lon1: number, lat2: number, lon2: number): number {
  const R = 6371e3; // Earth radius in meters
  const toRad = (deg: number) => deg * Math.PI / 180;
  
  const dLat = toRad(lat2 - lat1);
  const dLon = toRad(lon2 - lon1);
  
  const a = Math.sin(dLat/2) * Math.sin(dLat/2) +
            Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) *
            Math.sin(dLon/2) * Math.sin(dLon/2);
  
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1-a));
  return R * c;
}

/**
 * Generate a single mock tile with boundary nodes for stitching.
 * 
 * Important: Nodes at tile boundaries have coordinates that exactly match
 * the boundary, so adjacent tiles will share these nodes (enabling stitching).
 */
export function generateMockTile(
  latIdx: number,
  lonIdx: number,
  config: MockTileConfig
): GraphTile {
  const { tileSize, nodesPerTile } = config;
  
  const minLat = latIdx * tileSize;
  const minLon = lonIdx * tileSize;
  
  const nodes: Array<{ id: string; lat: number; lon: number }> = [];
  const neighbors: Record<string, Array<{ id: string; weight: number }>> = {};
  
  // Create a grid of nodes within the tile
  const latStep = tileSize / (nodesPerTile - 1);
  const lonStep = tileSize / (nodesPerTile - 1);
  
  // Generate nodes - INCLUDE boundary nodes (they'll be at tile edges)
  for (let i = 0; i < nodesPerTile; i++) {
    for (let j = 0; j < nodesPerTile; j++) {
      const lat = minLat + i * latStep;
      const lon = minLon + j * lonStep;
      
      // Use coordinate-based ID for easy identification and stitching
      // Format: "node_LAT_LON" with 6 decimal precision
      const id = `node_${lat.toFixed(6)}_${lon.toFixed(6)}`;
      
      nodes.push({ id, lat, lon });
      neighbors[id] = [];
    }
  }
  
  // Connect nodes in a grid pattern (horizontal and vertical only)
  for (let i = 0; i < nodesPerTile; i++) {
    for (let j = 0; j < nodesPerTile; j++) {
      const idx = i * nodesPerTile + j;
      const currentNode = nodes[idx];
      
      // Connect to right neighbor (if not on right edge)
      if (j < nodesPerTile - 1) {
        const rightNode = nodes[idx + 1];
        const weight = haversineApprox(
          currentNode.lat, currentNode.lon,
          rightNode.lat, rightNode.lon
        );
        neighbors[currentNode.id].push({ id: rightNode.id, weight });
        neighbors[rightNode.id].push({ id: currentNode.id, weight });
      }
      
      // Connect to bottom neighbor (if not on bottom edge)
      if (i < nodesPerTile - 1) {
        const bottomNode = nodes[idx + nodesPerTile];
        const weight = haversineApprox(
          currentNode.lat, currentNode.lon,
          bottomNode.lat, bottomNode.lon
        );
        neighbors[currentNode.id].push({ id: bottomNode.id, weight });
        neighbors[bottomNode.id].push({ id: currentNode.id, weight });
      }
      
      // DON'T connect across tile boundaries here - let stitcher handle that!
    }
  }
  
  return {
    tileKey: `${latIdx},${lonIdx}`,
    nodes,
    neighbors
  };
}

/**
 * Initialize the mock tile database with a grid of tiles.
 * 
 * This creates all tiles but doesn't load them into graphCache yet.
 * Tests should load tiles on-demand using loadMockTile().
 */
export function setupMockTileDatabase(config: MockTileConfig): void {
  mockTileDatabase = {};
  mockTileLoadCount = 0;
  
  // Pre-generate all tiles
  for (let i = 0; i < config.gridSize; i++) {
    for (let j = 0; j < config.gridSize; j++) {
      const tile = generateMockTile(i, j, config);
      mockTileDatabase[tile.tileKey] = tile;
    }
  }
  
  console.log(`🧪 Mock tile database initialized: ${Object.keys(mockTileDatabase).length} tiles available`);
}

/**
 * Load a mock tile into graphCache and stitch it.
 * 
 * This simulates the real ensureTileLoaded() function but uses mock data.
 */
export function loadMockTile(tileKey: string): GraphTile | null {
  const tile = mockTileDatabase[tileKey];
  if (!tile) {
    console.warn(`⚠️ Mock tile ${tileKey} not found in database`);
    return null;
  }
  
  if (!graphCache[tileKey]) {
    graphCache[tileKey] = tile;
    mockTileLoadCount++;
    
    // Stitch the new tile with existing tiles
    stitchLoadedTiles();
    
    console.log(`📦 Mock tile ${tileKey} loaded and stitched (${mockTileLoadCount} total)`);
  }
  
  return tile;
}

/**
 * Pre-load tiles containing the start and end points.
 * 
 * This simulates the initial state where the user clicks on a map
 * and the tiles containing those points are already loaded.
 */
export function preloadStartEndTiles(
  startLat: number,
  startLon: number,
  endLat: number,
  endLon: number,
  config: MockTileConfig
): void {
  const startLatIdx = Math.floor(startLat / config.tileSize);
  const startLonIdx = Math.floor(startLon / config.tileSize);
  const endLatIdx = Math.floor(endLat / config.tileSize);
  const endLonIdx = Math.floor(endLon / config.tileSize);
  
  const startTileKey = `${startLatIdx},${startLonIdx}`;
  const endTileKey = `${endLatIdx},${endLonIdx}`;
  
  loadMockTile(startTileKey);
  if (startTileKey !== endTileKey) {
    loadMockTile(endTileKey);
  }
  
  console.log(`🎯 Pre-loaded start tile ${startTileKey} and end tile ${endTileKey}`);
}

/**
 * Find the nearest node to a given coordinate from the loaded tiles.
 */
export function findNearestNode(lat: number, lon: number): string | null {
  let nearest: string | null = null;
  let minDist = Infinity;
  
  for (const tile of Object.values(graphCache)) {
    for (const node of tile.nodes) {
      const dist = haversineApprox(lat, lon, node.lat, node.lon);
      if (dist < minDist) {
        minDist = dist;
        nearest = node.id;
      }
    }
  }
  
  return nearest;
}

/**
 * Clear all mock data and reset counters.
 */
export function resetMockTileSystem(): void {
  Object.keys(graphCache).forEach(key => delete graphCache[key]);
  mockTileDatabase = {};
  mockTileLoadCount = 0;
}

/**
 * Get statistics about the current mock tile system state.
 */
export function getMockTileStats() {
  return {
    tilesInDatabase: Object.keys(mockTileDatabase).length,
    tilesLoaded: Object.keys(graphCache).length,
    loadCount: mockTileLoadCount
  };
}
