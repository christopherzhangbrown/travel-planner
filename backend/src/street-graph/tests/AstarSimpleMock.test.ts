/**
 * SIMPLER Mock Test - Pre-load All Needed Tiles
 * 
 * This approach avoids the complexity of mocking ensureTileLoaded().
 * Instead, we:
 * 1. Pre-load all tiles that MIGHT be needed for the route
 * 2. Run A* - it will find them already in graphCache
 * 3. Check if A* found a valid path
 * 
 * This tests your A* ALGORITHM, not the tile loading logic.
 */

import { describe, it, expect, beforeEach, afterEach } from "vitest";
import { aStarWithOnDemandTiles, disableTileLoading, enableTileLoading } from "../Astar.js";
import { graphCache } from "../../globalVariables.js";
import { checkPathProperties, calculatePathCost } from "../pathProperties.js";
import {
  MockTileConfig,
  setupMockTileDatabase,
  loadMockTile,
  findNearestNode,
  resetMockTileSystem,
  getMockTileStats
} from "./mockTileLoader.js";

describe("A* Long Routes - Simplified Mock Tests", () => {
  const config: MockTileConfig = {
    tileSize: 0.1,      // 0.1 degrees ≈ 11km
    gridSize: 30,       // 30x30 grid = 900 tiles available
    nodesPerTile: 5     // 5x5 nodes per tile = 25 nodes per tile
  };

  beforeEach(() => {
    setupMockTileDatabase(config);
    disableTileLoading(); // Disable on-demand loading - use only pre-loaded tiles
  });

  afterEach(() => {
    resetMockTileSystem();
    enableTileLoading(); // Re-enable for production
  });
  
  // Increase timeout for all tests since A* might try to load tiles on-demand
  // Default is 5000ms, we give it 30s to handle tile loading
  const TEST_TIMEOUT = 30000;

  /**
   * Helper: Pre-load a corridor of tiles between start and end.
   * This ensures A* has all tiles it needs already loaded.
   */
  function preloadTileCorridor(
    startLat: number,
    startLon: number,
    endLat: number,
    endLon: number,
    config: MockTileConfig,
    corridorWidth: number = 2
  ): void {
    const startLatIdx = Math.floor(startLat / config.tileSize);
    const startLonIdx = Math.floor(startLon / config.tileSize);
    const endLatIdx = Math.floor(endLat / config.tileSize);
    const endLonIdx = Math.floor(endLon / config.tileSize);

    const minLatIdx = Math.min(startLatIdx, endLatIdx) - corridorWidth;
    const maxLatIdx = Math.max(startLatIdx, endLatIdx) + corridorWidth;
    const minLonIdx = Math.min(startLonIdx, endLonIdx) - corridorWidth;
    const maxLonIdx = Math.max(startLonIdx, endLonIdx) + corridorWidth;

    console.log(`📦 Pre-loading corridor: lat[${minLatIdx}..${maxLatIdx}], lon[${minLonIdx}..${maxLonIdx}]`);

    for (let latIdx = minLatIdx; latIdx <= maxLatIdx; latIdx++) {
      for (let lonIdx = minLonIdx; lonIdx <= maxLonIdx; lonIdx++) {
        if (latIdx >= 0 && latIdx < config.gridSize && lonIdx >= 0 && lonIdx < config.gridSize) {
          const tileKey = `${latIdx},${lonIdx}`;
          loadMockTile(tileKey);
        }
      }
    }

    const stats = getMockTileStats();
    console.log(`✅ Loaded ${stats.tilesLoaded} tiles`);
  }

  it("Simple: 2-tile horizontal route", async () => {
    // Route from tile (5,5) to tile (5,7) - 3 tiles horizontally
    const startLat = 5 * config.tileSize + 0.05;
    const startLon = 5 * config.tileSize + 0.05;
    const endLat = 5 * config.tileSize + 0.05;
    const endLon = 7 * config.tileSize + 0.05;

    // Pre-load ALL tiles in a VERY wide corridor to ensure A* doesn't need to load more
    preloadTileCorridor(startLat, startLon, endLat, endLon, config, 5);

    const startNode = findNearestNode(startLat, startLon);
    const endNode = findNearestNode(endLat, endLon);

    expect(startNode).not.toBeNull();
    expect(endNode).not.toBeNull();

    console.log(`🎯 Start: ${startNode}, End: ${endNode}`);

    const path = await aStarWithOnDemandTiles([startNode!, endNode!]);

    console.log(`📊 Path returned: ${path.length} nodes`);
    if (path.length > 0) {
      console.log(`   First node: ${path[0]}`);
      console.log(`   Last node: ${path[path.length - 1]}`);
      console.log(`   Expected end: ${endNode}`);
    }

    expect(path.length).toBeGreaterThan(0);
    
    // Check properties - this will fail if path doesn't reach the end
    const isValid = checkPathProperties({
      graph: graphCache,
      startNode: startNode!,
      endNode: endNode!
    }, path);
    
    if (!isValid) {
      console.log(`❌ Path validation failed!`);
      console.log(`   Path: ${path.slice(0, 10).join(' -> ')}${path.length > 10 ? '...' : ''}`);
    }
    
    expect(isValid).toBe(true);

    const distance = calculatePathCost(graphCache, path);
    console.log(`✅ Path found: ${path.length} nodes, ${(distance/1000).toFixed(2)}km`);
  }, TEST_TIMEOUT);

  it("Medium: 10-tile diagonal route (~110km)", async () => {
    // Diagonal from (5,5) to (15,15) - crosses ~14 tiles
    const startLat = 5 * config.tileSize + 0.05;
    const startLon = 5 * config.tileSize + 0.05;
    const endLat = 15 * config.tileSize + 0.05;
    const endLon = 15 * config.tileSize + 0.05;

    preloadTileCorridor(startLat, startLon, endLat, endLon, config, 3);

    const startNode = findNearestNode(startLat, startLon);
    const endNode = findNearestNode(endLat, endLon);

    expect(startNode).not.toBeNull();
    expect(endNode).not.toBeNull();

    const startTime = Date.now();
    const path = await aStarWithOnDemandTiles([startNode!, endNode!]);
    const duration = Date.now() - startTime;

    expect(path.length).toBeGreaterThan(0);
    expect(checkPathProperties({
      graph: graphCache,
      startNode: startNode!,
      endNode: endNode!
    }, path)).toBe(true);

    const distance = calculatePathCost(graphCache, path);
    console.log(`✅ Medium route: ${path.length} nodes, ${(distance/1000).toFixed(2)}km, ${duration}ms`);
  }, TEST_TIMEOUT);

  it("Long: 250-mile route (~400km)", async () => {
    // Diagonal from (2,2) to (28,28) - ~360km diagonal
    const startLat = 2 * config.tileSize + 0.05;
    const startLon = 2 * config.tileSize + 0.05;
    const endLat = 28 * config.tileSize + 0.05;
    const endLon = 28 * config.tileSize + 0.05;

    preloadTileCorridor(startLat, startLon, endLat, endLon, config, 3);

    const startNode = findNearestNode(startLat, startLon);
    const endNode = findNearestNode(endLat, endLon);

    expect(startNode).not.toBeNull();
    expect(endNode).not.toBeNull();

    console.log(`🚀 Starting 250-mile route...`);
    const startTime = Date.now();
    const path = await aStarWithOnDemandTiles([startNode!, endNode!]);
    const duration = Date.now() - startTime;

    expect(path.length).toBeGreaterThan(0);
    expect(checkPathProperties({
      graph: graphCache,
      startNode: startNode!,
      endNode: endNode!
    }, path)).toBe(true);

    const distance = calculatePathCost(graphCache, path);
    const stats = getMockTileStats();

    console.log(`✅ 250-mile route COMPLETED:`);
    console.log(`   Path: ${path.length} nodes`);
    console.log(`   Distance: ${(distance/1000).toFixed(2)}km`);
    console.log(`   Time: ${duration}ms`);
    console.log(`   Tiles loaded: ${stats.tilesLoaded}`);

    // Should complete in under 2 minutes (user story requirement)
    expect(duration).toBeLessThan(120000);
  }, 120000); // 2 minute timeout for long routes

  it("Stress test: Very long route (~800km)", async () => {
    // From corner to corner of the grid
    const startLat = 1 * config.tileSize + 0.05;
    const startLon = 1 * config.tileSize + 0.05;
    const endLat = 29 * config.tileSize + 0.05;
    const endLon = 29 * config.tileSize + 0.05;

    preloadTileCorridor(startLat, startLon, endLat, endLon, config, 2);

    const startNode = findNearestNode(startLat, startLon);
    const endNode = findNearestNode(endLat, endLon);

    expect(startNode).not.toBeNull();
    expect(endNode).not.toBeNull();

    console.log(`🔥 Starting stress test (800km)...`);
    const startTime = Date.now();
    const path = await aStarWithOnDemandTiles([startNode!, endNode!]);
    const duration = Date.now() - startTime;

    expect(path.length).toBeGreaterThan(0);

    const distance = calculatePathCost(graphCache, path);
    const stats = getMockTileStats();

    console.log(`✅ Stress test COMPLETED:`);
    console.log(`   Path: ${path.length} nodes`);
    console.log(`   Distance: ${(distance/1000).toFixed(2)}km`);
    console.log(`   Time: ${duration}ms`);
    console.log(`   Tiles loaded: ${stats.tilesLoaded}`);

    // Give more time for very long routes
    expect(duration).toBeLessThan(180000); // 3 minutes
  }, 180000); // 3 minute timeout for stress test

  it("Edge case: Start and end in same tile", async () => {
    const startLat = 10 * config.tileSize + 0.02;
    const startLon = 10 * config.tileSize + 0.02;
    const endLat = 10 * config.tileSize + 0.08;
    const endLon = 10 * config.tileSize + 0.08;

    preloadTileCorridor(startLat, startLon, endLat, endLon, config, 3);

    const startNode = findNearestNode(startLat, startLon);
    const endNode = findNearestNode(endLat, endLon);

    const path = await aStarWithOnDemandTiles([startNode!, endNode!]);

    expect(path.length).toBeGreaterThan(0);
    expect(checkPathProperties({
      graph: graphCache,
      startNode: startNode!,
      endNode: endNode!
    }, path)).toBe(true);

    console.log(`✅ Same-tile route: ${path.length} nodes`);
  }, TEST_TIMEOUT);

  it("Edge case: Straight horizontal route (20 tiles)", async () => {
    const startLat = 10 * config.tileSize + 0.05;
    const startLon = 5 * config.tileSize + 0.05;
    const endLat = 10 * config.tileSize + 0.05;
    const endLon = 25 * config.tileSize + 0.05;

    preloadTileCorridor(startLat, startLon, endLat, endLon, config, 3);

    const startNode = findNearestNode(startLat, startLon);
    const endNode = findNearestNode(endLat, endLon);

    const path = await aStarWithOnDemandTiles([startNode!, endNode!]);

    expect(path.length).toBeGreaterThan(0);

    const distance = calculatePathCost(graphCache, path);
    console.log(`✅ Straight route: ${path.length} nodes, ${(distance/1000).toFixed(2)}km`);
  }, TEST_TIMEOUT);
});
