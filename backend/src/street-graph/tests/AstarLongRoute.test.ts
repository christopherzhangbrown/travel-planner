/**
 * Long-Route A* Tests with Mock Tiles
 * 
 * Purpose: Test A* pathfinding across multiple tiles WITHOUT hitting the real API.
 * This tests the CORE challenges of Task A:
 * 1. Laziness - Does A* load tiles on-demand?
 * 2. Caching - Are tiles properly cached in graphCache?
 * 3. Stitching - Do tiles connect at boundaries?
 * 4. Correctness - Does A* find valid paths across many tiles?
 */

import { describe, it, expect, beforeEach, afterEach } from "vitest";
import { aStarWithOnDemandTiles } from "../Astar.js";
import { graphCache } from "../../globalVariables.js";
import { checkPathProperties, calculatePathCost } from "../pathProperties.js";
import {
  MockTileConfig,
  setupMockTileDatabase,
  loadMockTile,
  preloadStartEndTiles,
  findNearestNode,
  resetMockTileSystem,
  getMockTileStats,
  mockTileDatabase
} from "./mockTileLoader.js";

/**
 * NOTE: All mock tile generation and loading logic has been moved to
 * mockTileLoader.ts for reusability across tests.
 */

// ============================================================================
// TESTS
// ============================================================================

describe("Long-Route A* with Mock Tiles", () => {
  const config: MockTileConfig = {
    tileSize: 0.1,      // 0.1 degrees ≈ 11km at equator
    gridSize: 20,       // 20x20 grid = 400 tiles available
    nodesPerTile: 5     // 5x5 nodes per tile = 25 nodes per tile
  };
  
  beforeEach(() => {
    // Set up mock tile database
    setupMockTileDatabase(config);
  });
  
  afterEach(() => {
    // Clean up
    resetMockTileSystem();
  });

  it("Test 1: Should find path within a single tile (baseline)", async () => {
    // Start and end in same tile
    const startLat = 0.05;
    const startLon = 0.05;
    const endLat = 0.08;
    const endLon = 0.08;
    
    preloadStartEndTiles(startLat, startLon, endLat, endLon, config);
    
    const startNode = findNearestNode(startLat, startLon);
    const endNode = findNearestNode(endLat, endLon);
    
    expect(startNode).not.toBeNull();
    expect(endNode).not.toBeNull();
    
    const path = await aStarWithOnDemandTiles([startNode!, endNode!]);
    
    expect(path.length).toBeGreaterThan(0);
    expect(checkPathProperties({
      graph: graphCache,
      startNode: startNode!,
      endNode: endNode!
    }, path)).toBe(true);
    
    const stats = getMockTileStats();
    console.log(`✅ Single-tile path: ${path.length} nodes, ${stats.tilesLoaded} tiles loaded`);
  });

  it("Test 2: Should find path across 2 adjacent tiles (stitching test)", async () => {
    // Start in tile (0,0), end in tile (0,1)
    const startLat = 0.05;
    const startLon = 0.05;
    const endLat = 0.05;
    const endLon = 0.15;  // Crosses into next tile
    
    preloadStartEndTiles(startLat, startLon, endLat, endLon, config);
    
    const startNode = findNearestNode(startLat, startLon);
    const endNode = findNearestNode(endLat, endLon);
    
    expect(startNode).not.toBeNull();
    expect(endNode).not.toBeNull();
    
    const initialTiles = Object.keys(graphCache).length;
    console.log(`🔧 Starting with ${initialTiles} tiles loaded`);
    
    const path = await aStarWithOnDemandTiles([startNode!, endNode!]);
    
    const finalTiles = Object.keys(graphCache).length;
    console.log(`✅ Two-tile path: ${path.length} nodes, ${finalTiles} tiles loaded (started with ${initialTiles})`);
    
    expect(path.length).toBeGreaterThan(0);
    expect(checkPathProperties({
      graph: graphCache,
      startNode: startNode!,
      endNode: endNode!
    }, path)).toBe(true);
    
    // Should have loaded at least 2 tiles
    expect(finalTiles).toBeGreaterThanOrEqual(2);
  });

  it("Test 3: Should find path across 5 tiles (medium route)", async () => {
    // Start at (0,0), end at (0,0.4) - crosses 5 tiles
    const startLat = 0.05;
    const startLon = 0.05;
    const endLat = 0.05;
    const endLon = 0.45;  // 4 tile boundaries away
    
    preloadStartEndTiles(startLat, startLon, endLat, endLon, config);
    
    const startNode = findNearestNode(startLat, startLon);
    const endNode = findNearestNode(endLat, endLon);
    
    expect(startNode).not.toBeNull();
    expect(endNode).not.toBeNull();
    
    const initialTiles = Object.keys(graphCache).length;
    
    const path = await aStarWithOnDemandTiles([startNode!, endNode!]);
    
    const finalTiles = Object.keys(graphCache).length;
    console.log(`✅ Medium route: ${path.length} nodes, ${finalTiles} tiles (started with ${initialTiles})`);
    
    expect(path.length).toBeGreaterThan(0);
    expect(checkPathProperties({
      graph: graphCache,
      startNode: startNode!,
      endNode: endNode!
    }, path)).toBe(true);
    
    // Should have loaded at least 5 tiles
    expect(finalTiles).toBeGreaterThanOrEqual(5);
  });

  it("Test 4: Should find path across 10+ tiles (long route)", async () => {
    // Diagonal route from (0,0) to (0.9,0.9) - crosses many tiles
    const startLat = 0.05;
    const startLon = 0.05;
    const endLat = 0.95;
    const endLon = 0.95;
    
    preloadStartEndTiles(startLat, startLon, endLat, endLon, config);
    
    const startNode = findNearestNode(startLat, startLon);
    const endNode = findNearestNode(endLat, endLon);
    
    expect(startNode).not.toBeNull();
    expect(endNode).not.toBeNull();
    
    const initialTiles = Object.keys(graphCache).length;
    
    const path = await aStarWithOnDemandTiles([startNode!, endNode!]);
    
    const finalTiles = Object.keys(graphCache).length;
    const pathDistance = calculatePathCost(graphCache, path);
    
    console.log(`✅ Long route: ${path.length} nodes, ${finalTiles} tiles (started with ${initialTiles})`);
    console.log(`   Distance: ${(pathDistance / 1000).toFixed(2)} km`);
    
    expect(path.length).toBeGreaterThan(0);
    expect(checkPathProperties({
      graph: graphCache,
      startNode: startNode!,
      endNode: endNode!
    }, path)).toBe(true);
    
    // Should have loaded many tiles for a diagonal route
    expect(finalTiles).toBeGreaterThanOrEqual(10);
  });

  it("Test 5: Laziness - Should NOT load all tiles upfront", async () => {
    // Route from (0,0) to (0.5,0.5)
    const startLat = 0.05;
    const startLon = 0.05;
    const endLat = 0.55;
    const endLon = 0.55;
    
    preloadStartEndTiles(startLat, startLon, endLat, endLon, config);
    
    const startNode = findNearestNode(startLat, startLon);
    const endNode = findNearestNode(endLat, endLon);
    
    const stats = getMockTileStats();
    const totalTilesAvailable = stats.tilesInDatabase;
    const initialTiles = Object.keys(graphCache).length;
    
    await aStarWithOnDemandTiles([startNode!, endNode!]);
    
    const finalTiles = Object.keys(graphCache).length;
    
    console.log(`🧪 Laziness test: ${finalTiles} tiles loaded out of ${totalTilesAvailable} available`);
    
    // Key test: Should load WAY fewer tiles than available
    expect(finalTiles).toBeLessThan(totalTilesAvailable * 0.2); // Less than 20% of tiles
  });

  it("Test 6: Caching - Should reuse tiles for nearby routes", async () => {
    // First route
    const start1Lat = 0.05;
    const start1Lon = 0.05;
    const end1Lat = 0.25;
    const end1Lon = 0.25;
    
    preloadStartEndTiles(start1Lat, start1Lon, end1Lat, end1Lon, config);
    
    const start1 = findNearestNode(start1Lat, start1Lon);
    const end1 = findNearestNode(end1Lat, end1Lon);
    
    await aStarWithOnDemandTiles([start1!, end1!]);
    const tilesAfterRoute1 = Object.keys(graphCache).length;
    
    // Second route in overlapping area
    const start2Lat = 0.15;
    const start2Lon = 0.15;
    const end2Lat = 0.35;
    const end2Lon = 0.35;
    
    // Note: Don't preload new tiles - they should already be in cache or load on-demand
    
    const start2 = findNearestNode(start2Lat, start2Lon);
    const end2 = findNearestNode(end2Lat, end2Lon);
    
    await aStarWithOnDemandTiles([start2!, end2!]);
    const tilesAfterRoute2 = Object.keys(graphCache).length;
    
    console.log(`🧪 Caching test: ${tilesAfterRoute1} tiles after route 1, ${tilesAfterRoute2} after route 2`);
    
    // Should reuse some tiles (not double the number)
    expect(tilesAfterRoute2).toBeLessThan(tilesAfterRoute1 * 1.5);
  });

  it("Test 7: Very long route (250 miles ≈ 400km)", async () => {
    // This tests the actual user story requirement
    // 0.1 degrees ≈ 11km, so we need ~36 tiles for 400km
    
    const startLat = 0.05;
    const startLon = 0.05;
    const endLat = 1.95;  // ~200km north
    const endLon = 1.95;  // ~200km east (diagonal ≈ 280km)
    
    preloadStartEndTiles(startLat, startLon, endLat, endLon, config);
    
    const startNode = findNearestNode(startLat, startLon);
    const endNode = findNearestNode(endLat, endLon);
    
    expect(startNode).not.toBeNull();
    expect(endNode).not.toBeNull();
    
    const startTime = Date.now();
    const path = await aStarWithOnDemandTiles([startNode!, endNode!]);
    const duration = Date.now() - startTime;
    
    const finalTiles = Object.keys(graphCache).length;
    const pathDistance = calculatePathCost(graphCache, path);
    
    console.log(`✅ 250-mile route simulation:`);
    console.log(`   Path: ${path.length} nodes`);
    console.log(`   Tiles: ${finalTiles}`);
    console.log(`   Distance: ${(pathDistance / 1000).toFixed(2)} km`);
    console.log(`   Time: ${duration}ms`);
    
    expect(path.length).toBeGreaterThan(0);
    expect(checkPathProperties({
      graph: graphCache,
      startNode: startNode!,
      endNode: endNode!
    }, path)).toBe(true);
    
    // Should complete in reasonable time (adjust based on your machine)
    expect(duration).toBeLessThan(120000); // 2 minutes max
  });
});
