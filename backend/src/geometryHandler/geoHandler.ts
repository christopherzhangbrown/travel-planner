// backend/src/geometryHandler/geoHandler.ts
import { Express, Request, Response } from "express";
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";
import { GeoFeatureCollectionSchema } from "../types/geojson.js"; // schema to validate geojson data

// Get directory path
const __dirname = path.dirname(fileURLToPath(import.meta.url));
const dataPath = path.join(__dirname, "../../geometry_data");

// Cache GeoJSON data
let statesGeoJSON: any = null;
let countiesGeoJSON: any = null;
let outlineGeoJSON: any = null;

/**
 * Load and cache GeoJSON data
 */
function loadGeoJSON() {
  try {
    if (!statesGeoJSON) { // If statesGeoJSON is null/undefined (first time, not yet loaded then load it from disk)
      const statesData = fs.readFileSync(path.join(dataPath, "us-states.json"), "utf-8"); // Read from disk
      statesGeoJSON = JSON.parse(statesData); // Parse and store in memory
      GeoFeatureCollectionSchema.parse(statesGeoJSON); // Validate with Zod
    }

    if (!countiesGeoJSON) {
      const countiesData = fs.readFileSync(path.join(dataPath, "us-counties.json"), "utf-8");
      countiesGeoJSON = JSON.parse(countiesData);
      GeoFeatureCollectionSchema.parse(countiesGeoJSON);
    }

    if (!outlineGeoJSON) {
      const outlineData = fs.readFileSync(path.join(dataPath, "us-outline.json"), "utf-8");
      outlineGeoJSON = JSON.parse(outlineData);
      GeoFeatureCollectionSchema.parse(outlineGeoJSON);
    }

    return { statesGeoJSON, countiesGeoJSON, outlineGeoJSON };
  } catch (error) {
    console.error("Error loading GeoJSON data:", error);
    return null;
  }
}

/**
 * Check if a point is inside a polygon or multipolygon
 */
function isPointInPolygon(point: [number, number], polygon: number[][][]): boolean { // // see if point is in polygon or multipolygon feature
  // Simple point-in-polygon algorithm
  const [lng, lat] = point;
  
  // For each polygon ring
  for (const ring of polygon) {
    let inside = false;
    
    for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
      const xi = ring[i][0], yi = ring[i][1];
      const xj = ring[j][0], yj = ring[j][1];
      
      const intersect = ((yi > lat) !== (yj > lat)) &&
          (lng < (xj - xi) * (lat - yi) / (yj - yi) + xi);
      
      if (intersect) inside = !inside;
    }
    
    if (inside) return true;
  }
  
  return false;
}

/**
 * Check if a point is inside a feature
 */
function isPointInFeature(point: [number, number], feature: any): boolean { 
  const geometry = feature.geometry;
  
  if (geometry.type === "Polygon") {
    return isPointInPolygon(point, geometry.coordinates);
  } 
  else if (geometry.type === "MultiPolygon") {
    for (const polygon of geometry.coordinates) {
      if (isPointInPolygon(point, polygon)) {
        return true;
      }
    }
  }
  
  return false;
}

/**
 * Handler to get state and county for a location
 */
function getRegionForLocation(req: Request, res: Response) {
  const lat = parseFloat(req.query.lat as string);
  const lng = parseFloat(req.query.lng as string);

  if (isNaN(lat) || isNaN(lng)) {
    return res.status(400).json({ 
      error: "Invalid coordinates. Please provide valid lat and lng query parameters." 
    });
  }

  const data = loadGeoJSON();
  if (!data) {
    return res.status(500).json({ error: "Failed to load GeoJSON data" });
  }

  const { statesGeoJSON, countiesGeoJSON } = data;

  // Point coordinates (GeoJSON uses [longitude, latitude] order)
  const point: [number, number] = [lng, lat];

  // Find state containing the point
  const state = statesGeoJSON.features.find((feature: any) => 
    isPointInFeature(point, feature)
  );

  // Find county containing the point
  const county = countiesGeoJSON.features.find((feature: any) => 
    isPointInFeature(point, feature)
  );

  res.json({
    state: state || null,
    county: county || null
  });
}

/**
 * Register geo endpoints with Express app
 */
export function registerGeoHandler(app: Express) {
  // Get state and county for a location
  app.get("/geo/location", getRegionForLocation);
  
  // Pre-load data
  loadGeoJSON();
  
  console.log("Geo handler registered");
}