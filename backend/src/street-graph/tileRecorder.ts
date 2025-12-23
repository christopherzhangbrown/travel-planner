/**
 * Tile Recording System - Save real API tiles to disk for testing
 * 
 * WORKFLOW:
 * 1. RECORD MODE: Fetch tiles from API once, save to JSON files
 * 2. REPLAY MODE: Load tiles from files instead of hitting API
 * 3. Test real routes (Providence → Boston) without rate limiting
 */

import { GraphTile } from "./graphSchema.js";
import fs from "fs/promises";
import path from "path";
import { fileURLToPath } from "url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Directory to store recorded tiles
const TILE_CACHE_DIR = path.join(__dirname, "../../tile-cache/recorded-tiles");

/**
 * Modes:
 * - "off": Normal mode - always call real API
 * - "record": Record mode - call API AND save tiles to files
 * - "replay": Replay mode - load tiles from files (no API calls)
 */
export type RecordMode = "off" | "record" | "replay";

let currentMode: RecordMode = "off";

export function setRecordMode(mode: RecordMode) {
  currentMode = mode;
  console.log(`🎬 Tile recording mode: ${mode.toUpperCase()}`);
}

export function getRecordMode(): RecordMode {
  return currentMode;
}

/**
 * Save a tile to disk (used in record mode)
 */
export async function saveTileToFile(tileKey: string, tile: GraphTile): Promise<void> {
  try {
    // Ensure directory exists
    await fs.mkdir(TILE_CACHE_DIR, { recursive: true });
    
    // Sanitize tileKey for filename (replace special chars)
    const filename = tileKey.replace(/[^a-zA-Z0-9_-]/g, "_") + ".json";
    const filepath = path.join(TILE_CACHE_DIR, filename);
    
    // Save tile as JSON
    await fs.writeFile(filepath, JSON.stringify(tile, null, 2));
    console.log(`💾 Saved tile ${tileKey} to ${filename}`);
  } catch (err) {
    console.error(`❌ Failed to save tile ${tileKey}:`, err);
  }
}

/**
 * Load a tile from disk (used in replay mode)
 */
export async function loadTileFromFile(tileKey: string): Promise<GraphTile | null> {
  try {
    const filename = tileKey.replace(/[^a-zA-Z0-9_-]/g, "_") + ".json";
    const filepath = path.join(TILE_CACHE_DIR, filename);
    
    const data = await fs.readFile(filepath, "utf-8");
    const tile = JSON.parse(data) as GraphTile;
    console.log(`📂 Loaded tile ${tileKey} from disk (${tile.nodes.length} nodes)`);
    return tile;
  } catch (err) {
    console.warn(`⚠️ Tile ${tileKey} not found in cache`);
    return null;
  }
}

/**
 * List all recorded tiles
 */
export async function listRecordedTiles(): Promise<string[]> {
  try {
    await fs.mkdir(TILE_CACHE_DIR, { recursive: true });
    const files = await fs.readdir(TILE_CACHE_DIR);
    const tileFiles = files.filter(f => f.endsWith(".json"));
    return tileFiles.map(f => f.replace(".json", "").replace(/_/g, ","));
  } catch (err) {
    return [];
  }
}

/**
 * Clear all recorded tiles
 */
export async function clearRecordedTiles(): Promise<void> {
  try {
    const files = await fs.readdir(TILE_CACHE_DIR);
    for (const file of files) {
      if (file.endsWith(".json")) {
        await fs.unlink(path.join(TILE_CACHE_DIR, file));
      }
    }
    console.log("🗑️ Cleared all recorded tiles");
  } catch (err) {
    console.error("❌ Failed to clear tiles:", err);
  }
}
