
import express, { Express } from "express";
import cors from "cors";
import path from "path";
import dotenv from "dotenv";
import { fileURLToPath } from 'url';


// Define __dirname for ES modules
const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const envPath = path.resolve(__dirname, "../.env");
console.log("Resolved .env path:", envPath);
// Load the .env file
dotenv.config({ path: envPath });
console.log("EMPLOYEE_KEY from .env:", process.env.EMPLOYEE_KEY);
console.log("FBI_API key from .env:", process.env.FBI_API);

import { registerCSVHandler } from "./activity-parser/activityParserHandler.js";
import { registerWeatherCSVHandler } from "./weather-parser/weatherParserHandler.js";
import { fetchWeatherInBoundingBox } from "./weather-parser/fetchWeatherServices.js";
import { fetchActivityDataFromGoogleSheet } from "./activity-parser/activityDataFetcher.js";
import { registerInitLocationHandler } from "./initial-loc-parser/InitialLocParserHandler.js";
import { registerTileManagerHandler } from "./tile-manager/tileManagerHandler.js";
import { registerHighlightRedliningHandler } from "./red-linning/redLinningHandler.js";
import { registerFilterHandler } from "./filter/filterHandler.js";
import { registerFindPathHandler } from "./street-graph/bestRouteHandler.js";
import { aStarWithOnDemandTiles } from "./street-graph/Astar.js";
import { 
  setRecordMode, 
  listRecordedTiles, 
  clearRecordedTiles 
} from "./street-graph/tileRecorder.js";
import { registerSaveTripHandler } from "./firebase/registerSaveTripHandler.js";
import { registerACSProxyHandler } from "./acs-proxy/acsProxyHandler.js";
import { registerParseCsvHandler } from "./getcsv/parseCsvHandler.js";
import {registerArrestProxyHandler} from "./arrest-fbi-proxy/arrestFBIProxyHandler.js"
import { registerEmployeeProxyHandler } from "./law-enforcement-empl-count-proxy/lawEnforcementEmployeeCountProxyHandler.js";
import { registerGeoHandler } from "./geometryHandler/geoHandler.js";
import { registerDataRequestHandler } from "./dataRequestHandler.js";
/**
 * Class representing the backend server application.
 */
export class ServerApp {
  public app: Express;
  private port: number;

  /**
   * Creates a new ServerApp instance.
   *
   * @param port - The port number the server listens on (default: 3001).
   */
  constructor(port: number = 3001) {
    this.app = express();
    this.port = port;
    this.configureMiddleware();
    this.registerHandlers();
  }

  /**
   * Configures global middleware for the Express app.
   */
  private configureMiddleware() {
    this.app.use(cors());
    this.app.use(express.json({ limit: "5mb" }));
  }

  /**
   * Registers all route handlers for the server.
   */
  private registerHandlers() {
    registerCSVHandler(this.app, fetchActivityDataFromGoogleSheet);
    registerWeatherCSVHandler(this.app, fetchWeatherInBoundingBox);
    registerInitLocationHandler(this.app);
    registerTileManagerHandler(this.app);
    registerHighlightRedliningHandler(this.app);
    registerFilterHandler(this.app);
    // Use A* algorithm for pathfinding instead of mock
    // STEP 1: Use TRUE lazy loading - only fetches tiles when A* needs them
    registerFindPathHandler(this.app, aStarWithOnDemandTiles);
    registerSaveTripHandler(this.app);
    registerACSProxyHandler(this.app);
    // Second registerCSVHandler call removed - was causing duplicate registration
    registerParseCsvHandler(this.app); // register the /getcsv endpoint
    registerArrestProxyHandler(this.app)
    registerEmployeeProxyHandler(this.app);

    registerGeoHandler(this.app); // server to deal with the geometry data requests
  // Privacy-safe data export (Task C)
  registerDataRequestHandler(this.app);
    
    // Lightweight health/debug endpoints
    this.app.get("/health", (_req, res) => {
      res.json({ ok: true, service: "backend", time: new Date().toISOString() });
    });

    // Tile Recording System - for testing without API calls
    this.app.post("/tiles/record", (_req, res) => {
      setRecordMode("record");
      res.json({ result: "success", message: "RECORD mode enabled - will fetch from API and save tiles to disk" });
    });

    this.app.post("/tiles/replay", (_req, res) => {
      setRecordMode("replay");
      res.json({ result: "success", message: "REPLAY mode enabled - will load tiles from disk (no API calls)" });
    });

    this.app.post("/tiles/normal", (_req, res) => {
      setRecordMode("off");
      res.json({ result: "success", message: "Normal mode - will call API directly (no recording)" });
    });

    this.app.get("/tiles/list", async (_req, res) => {
      const tiles = await listRecordedTiles();
      res.json({ result: "success", tiles, count: tiles.length });
    });

    this.app.delete("/tiles/clear", async (_req, res) => {
      await clearRecordedTiles();
      res.json({ result: "success", message: "All recorded tiles cleared" });
    });

    // Add more handlers here, maybe have flags to activate certain commands (?)
  }

  /**
   * Starts the Express server on the configured port.
   */
  public start() {
    this.app.listen(this.port, () => {
      console.log(`Backend running at http://localhost:${this.port}`);
    });
  }

  /**
   * Returns the underlying Express app instance.
   *
   * @returns The Express application.
   */
  public getApp(): Express {
    return this.app;
  }
}

/**
 * Always start the server when this file is run.
 */
const isMain = process.argv[1] === fileURLToPath(import.meta.url);
if (isMain) {
  const server = new ServerApp();
  server.start();
}
